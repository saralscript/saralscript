'use strict';

const { SaralScriptError } = require('./error');
const { tokenize, SHORT } = require('./lexer');
const { layout } = require('./layout');

// Lowest precedence first
const PRECEDENCE = [
  ['or'],
  ['and'],
  ['==', '!='],
  ['<', '>', '<=', '>='],
  ['+', '-'],
  ['*', '/', '%'],
];

// words that cannot be names, with what they stand for
const RESERVED = new Map([...SHORT, ['elif', 'else if']]);

// topReturn allows "ret" outside a function, which ends the program with a value
function parse(source, { topReturn = false } = {}) {
  const tokens = layout(tokenize(source));
  let pos = 0;
  let loopDepth = 0;
  let functionDepth = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const check = (type) => peek().type === type;
  const match = (type) => (check(type) ? next() : null);

  const fail = (message, token = peek()) => {
    throw new SaralScriptError(message, token.line, token.type === 'eof');
  };

  const reserved = (token) =>
    fail(`'${token.value}' is short for '${RESERVED.get(token.value)}', so it cannot be used as a name`, token);

  const expect = (type, what = `'${type}'`) => {
    if (type === 'name' && RESERVED.has(peek().value) && !check('string')) reserved(peek());
    if (!check(type)) fail(`Expected ${what}`);
    return next();
  };

  // 'to' and 'in' are special only inside a 'for' line, so they stay usable as names
  const matchWord = (word) => (check('name') && peek().value === word ? next() : null);

  const atStatementEnd = () =>
    check('eof') || check('}') || check(';') || peek().newlineBefore;

  function statement() {
    const token = peek();
    const { line } = token;
    if (token.type !== 'string' && RESERVED.has(token.value) && ['=', '+=', '-=', '*=', '/='].includes(tokens[pos + 1].type)) {
      reserved(token);
    }
    switch (token.type) {
      case 'let': {
        next();
        const name = expect('name', 'a variable name').value;
        expect('=');
        return { type: 'let', name, value: expression(), line };
      }
      case 'print': {
        next();
        const values = [expression()];
        while (match(',')) values.push(expression());
        return { type: 'print', values, line };
      }
      case 'if':
        return ifStatement();
      case 'while': {
        next();
        const condition = expression();
        return { type: 'while', condition, body: loopBody(), line };
      }
      case 'for':
        return forStatement();
      case 'try':
        return tryStatement();
      case 'throw':
        next();
        return { type: 'throw', value: expression(), line };
      case 'break':
      case 'continue':
        next();
        if (loopDepth === 0) fail(`'${token.type}' only works inside a loop`, token);
        return { type: token.type, line };
      case 'function':
        return functionStatement();
      case 'return': {
        next();
        if (functionDepth === 0 && !topReturn) fail("'return' only works inside a function", token);
        const value = atStatementEnd() ? null : expression();
        return { type: 'return', value, line };
      }
      default: {
        const target = expression();
        const sign = match('=') ?? match('+=') ?? match('-=') ?? match('*=') ?? match('/=');
        if (!sign) return { type: 'expression', value: target, line };
        if (target.type !== 'name' && target.type !== 'index') {
          fail(`Only a variable can be on the left of '${sign.type}'`, token);
        }
        // "x += 1" carries the '+' to be applied to the old value
        const operator = sign.type.slice(0, -1) || null;
        return { type: 'assign', target, operator, value: expression(), line };
      }
    }
  }

  function loopBody() {
    loopDepth++;
    const body = block();
    loopDepth--;
    return body;
  }

  // for i = 1 to 10 { }     for item in list { }
  function forStatement() {
    const { line } = expect('for');
    const name = expect('name', 'a loop variable name').value;
    if (match('=')) {
      const from = expression();
      if (!matchWord('to')) fail("Expected 'to'");
      const to = expression();
      return { type: 'for', name, from, to, body: loopBody(), line };
    }
    if (!matchWord('in')) fail("Expected '=' or 'in' after 'for'");
    const list = expression();
    return { type: 'foreach', name, list, body: loopBody(), line };
  }

  function tryStatement() {
    const { line } = expect('try');
    const body = block();
    expect('catch');
    const name = expect('name', "a name after 'catch'").value;
    return { type: 'try', body, name, otherwise: block(), line };
  }

  function ifStatement(word = 'if') {
    const { line } = expect(word);
    const condition = expression();
    const then = block();
    let otherwise = null;
    if (check('elif')) {
      otherwise = [ifStatement('elif')];
    } else if (match('else')) {
      otherwise = check('if') ? [ifStatement()] : block();
    }
    return { type: 'if', condition, then, otherwise, line };
  }

  function functionStatement() {
    const { line } = expect('function');
    const name = expect('name', 'a function name').value;
    expect('(');
    const params = [];
    if (!check(')')) {
      do {
        const param = expect('name', 'a parameter name');
        if (params.includes(param.value)) fail(`Parameter used twice: ${param.value}`, param);
        params.push(param.value);
      } while (match(','));
    }
    expect(')');

    const outerLoopDepth = loopDepth;
    loopDepth = 0;
    functionDepth++;
    const body = block();
    functionDepth--;
    loopDepth = outerLoopDepth;
    return { type: 'function', name, params, body, line };
  }

  function statements(end) {
    const list = [];
    while (match(';'));
    while (!check(end) && !check('eof')) {
      list.push(statement());
      if (!atStatementEnd()) fail('Put the next statement on a new line');
      while (match(';'));
    }
    return list;
  }

  function block() {
    expect('{', "':' at the end of the line, or '{'");
    const body = statements('}');
    expect('}');
    return body;
  }

  function expression(level = 0) {
    if (level === PRECEDENCE.length) return unary();
    let left = expression(level + 1);
    while (PRECEDENCE[level].includes(peek().type)) {
      // a '-' at the start of a line begins a new statement
      if (check('-') && peek().newlineBefore) break;
      const operator = next();
      const right = expression(level + 1);
      left = { type: 'binary', operator: operator.type, left, right, line: operator.line };
    }
    return left;
  }

  function unary() {
    if (check('-') || check('not')) {
      const operator = next();
      return { type: 'unary', operator: operator.type, value: unary(), line: operator.line };
    }
    return postfix();
  }

  function postfix() {
    let node = primary();
    // '(' or '[' on a new line does not continue the previous expression
    while (check('.') || ((check('(') || check('[')) && !peek().newlineBefore)) {
      const open = next();
      if (open.type === '.') {
        const key = next();
        if (key.type === 'string' || !/^[A-Za-z_]/.test(String(key.value ?? ''))) {
          fail("Expected a name after '.'", key);
        }
        const index = { type: 'literal', value: key.value, line: open.line };
        node = { type: 'index', object: node, index, line: open.line };
      } else if (open.type === '(') {
        node = { type: 'call', callee: node, args: list(')'), line: open.line };
      } else {
        const index = expression();
        expect(']');
        node = { type: 'index', object: node, index, line: open.line };
      }
    }
    return node;
  }

  function list(end) {
    const items = [];
    while (!check(end)) {
      items.push(expression());
      if (!match(',')) break;
    }
    expect(end);
    return items;
  }

  // { name: "Asha", "full name": "Asha K" }
  function entries() {
    const result = [];
    while (!check('}')) {
      const key = next();
      if (key.type !== 'string' && !/^[A-Za-z_]/.test(String(key.value ?? ''))) fail('Expected a name in the object', key);
      expect(':');
      result.push([key.value, expression()]);
      if (!match(',')) break;
    }
    expect('}');
    return result;
  }

  function primary() {
    const token = next();
    const { line } = token;
    switch (token.type) {
      case 'number':
      case 'string':
        return { type: 'literal', value: token.value, line };
      case 'true':
        return { type: 'literal', value: true, line };
      case 'false':
        return { type: 'literal', value: false, line };
      case 'null':
        return { type: 'literal', value: null, line };
      case 'name':
        return { type: 'name', name: token.value, line };
      case '[':
        return { type: 'list', items: list(']'), line };
      case '{':
        return { type: 'object', entries: entries(), line };
      case '(': {
        const inner = expression();
        expect(')');
        return inner;
      }
      default:
        if (RESERVED.has(token.value)) return reserved(token);
        return fail('Expected a value here', token);
    }
  }

  return statements('eof');
}

module.exports = { parse };
