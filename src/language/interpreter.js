'use strict';

const path = require('node:path');
const { SaralScriptError } = require('./error');
const { parse } = require('./parser');
const { registerBuiltins } = require('../builtins');
const { limitError, isFunction, isTrue, render } = require('./values');

// Stops runaway programs. Counts are for one run (or one website request).
const LIMITS = {
  steps: 10_000_000,
  memory: 20_000_000,
  text: 1_000_000,
  list: 100_000,
  nesting: 100,
  depth: 500,
  imports: 20,
  writes: 100,
  requests: 50,
  videos: 20,
  aiCalls: 50,
  hashes: 10,
  records: 10_000,
  emails: 3,
  payments: 5,
  saved: 5,
  packages: 50,
};

const BREAK = { signal: 'break' };
const CONTINUE = { signal: 'continue' };

class Scope {
  constructor(parent = null) {
    this.parent = parent;
    this.values = new Map();
  }

  find(name) {
    for (let scope = this; scope; scope = scope.parent) {
      if (scope.values.has(name)) return scope;
    }
    return null;
  }
}

// Files, internet, website, video and AI are off unless the caller passes them in
function createInterpreter({
  output = console.log,
  input = () => '',
  files = null,
  net = null,
  video = null,
  web = null,
  ai = null,
  db = null,
  uploads = null,
  email = null,
  payments = null,
  jobs = null,
  packages = null,
  limits: overrides = {},
} = {}) {
  const limits = { ...LIMITS, ...overrides };
  const builtins = new Scope();
  const globals = new Scope(builtins);
  globals.home = true;
  const modules = new Map();
  const loading = new Set();
  const counts = {};
  let depth = 0;
  // when limits.milliseconds is set: the moment the program must be finished
  let deadline = 0;
  let ticks = 0;

  function reset() {
    Object.assign(counts, { steps: 0, memory: 0, writes: 0, requests: 0, videos: 0, hashes: 0, records: 0, emails: 0, payments: 0, saved: 0, packages: 0 });
    depth = 0;
    deadline = limits.milliseconds ? Date.now() + limits.milliseconds : 0;
  }
  reset();

  function work(amount, line) {
    counts.steps += amount;
    // the clock is read only now and then, because reading it costs time too
    const late = deadline && (++ticks & 63) === 0 && Date.now() > deadline;
    if (late || counts.steps > limits.steps) {
      throw limitError('Program ran for too long (is a loop stuck?)', line);
    }
  }

  function use(amount, line) {
    counts.memory += amount;
    if (counts.memory > limits.memory) throw limitError('Program used too much memory', line);
  }

  // Every text a program creates goes through here
  function makeText(value, line) {
    const text = render(value, limits);
    work(text.length / 100, line);
    use(text.length, line);
    return text;
  }

  // Short form of a value for error messages
  const show = (value) => render(value, limits).slice(0, 60);

  const native = (name, arity, fn) =>
    builtins.values.set(name, { native: true, name, arity, fn });

  registerBuiltins({
    native, limits, counts, work, use, makeText, show,
    input, files, net, video, web, ai, db, uploads, email, payments, jobs, packages, invoke,
  });

  // import("file.saral") runs another file once and returns its names as an object
  native('import', 1, ([name], line) => {
    if (!files) throw new SaralScriptError('File access is not available here', line);
    if (typeof name !== 'string' || !name.endsWith('.saral')) {
      throw new SaralScriptError('import() needs the name of a .saral file', line);
    }
    const key = path.posix.normalize(name);
    if (modules.has(key)) return modules.get(key);
    if (loading.has(key)) throw new SaralScriptError(`Files import each other: ${name}`, line);
    if (loading.size >= limits.imports) throw limitError('Too many files importing each other', line);

    let source;
    try {
      source = files.read(name);
    } catch (error) {
      if (error instanceof SaralScriptError) throw new SaralScriptError(error.message, line);
      throw new SaralScriptError(`File not found: ${name}`, line);
    }
    use(source.length, line);
    work(source.length / 100, line);

    const scope = new Scope(builtins);
    scope.home = true;
    loading.add(key);
    try {
      execute(parse(source), scope);
    } catch (error) {
      if (!(error instanceof SaralScriptError)) throw error;
      const wrapped = new SaralScriptError(`${name}${error.line ? ` (line ${error.line})` : ''}: ${error.message}`, line);
      wrapped.fatal = error.fatal;
      throw wrapped;
    } finally {
      loading.delete(key);
    }
    const names = new Map(scope.values);
    modules.set(key, names);
    return names;
  });

  function execute(statements, scope) {
    for (const statement of statements) {
      const result = run(statement, scope);
      if (result) return result;
    }
    return null;
  }

  // One round of a 'for' loop, with its own copy of the loop variable
  function iterate(node, value, scope) {
    work(1, node.line);
    const local = new Scope(scope);
    local.values.set(node.name, value);
    return execute(node.body, local);
  }

  // Returns null, or a signal that stops the enclosing loop or function
  function run(node, scope) {
    work(1, node.line);
    switch (node.type) {
      case 'let':
        if (scope.values.has(node.name)) {
          throw new SaralScriptError(`'${node.name}' already exists`, node.line);
        }
        scope.values.set(node.name, evaluate(node.value, scope));
        return null;
      case 'assign':
        assign(node, scope);
        return null;
      case 'print':
        output(node.values.map((value) => makeText(evaluate(value, scope), node.line)).join(' '));
        return null;
      case 'expression':
        evaluate(node.value, scope);
        return null;
      case 'if': {
        if (isTrue(evaluate(node.condition, scope))) return execute(node.then, new Scope(scope));
        return node.otherwise ? execute(node.otherwise, new Scope(scope)) : null;
      }
      case 'while':
        while (isTrue(evaluate(node.condition, scope))) {
          const result = execute(node.body, new Scope(scope));
          if (result === BREAK) break;
          if (result && result !== CONTINUE) return result;
        }
        return null;
      case 'for': {
        const from = evaluate(node.from, scope);
        const to = evaluate(node.to, scope);
        if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) {
          throw new SaralScriptError("'for' needs whole numbers for its start and end", node.line);
        }
        for (let value = from; value <= to; value++) {
          const result = iterate(node, value, scope);
          if (result === BREAK) break;
          if (result && result !== CONTINUE) return result;
        }
        return null;
      }
      case 'foreach': {
        const items = evaluate(node.list, scope);
        const isObject = items instanceof Map;
        if (!isObject && typeof items !== 'string' && !Array.isArray(items)) {
          throw new SaralScriptError("'for ... in' needs a list, object or text", node.line);
        }
        // a copy, so adding to the list inside the loop cannot make it endless
        const copy = Array.from(isObject ? items.keys() : items);
        work(copy.length, node.line);
        use(copy.length, node.line);
        for (const value of copy) {
          const result = iterate(node, value, scope);
          if (result === BREAK) break;
          if (result && result !== CONTINUE) return result;
        }
        return null;
      }
      case 'try':
        try {
          return execute(node.body, new Scope(scope));
        } catch (error) {
          // limits stay in force: a program cannot catch them and carry on
          if (!(error instanceof SaralScriptError) || error.fatal) throw error;
          const local = new Scope(scope);
          local.values.set(node.name, makeText(error.message, node.line));
          return execute(node.otherwise, local);
        }
      case 'throw':
        throw new SaralScriptError(makeText(evaluate(node.value, scope), node.line), node.line);
      case 'break':
        return BREAK;
      case 'continue':
        return CONTINUE;
      case 'function':
        scope.values.set(node.name, {
          name: node.name,
          params: node.params,
          body: node.body,
          scope,
        });
        return null;
      case 'return':
        return { signal: 'return', value: node.value ? evaluate(node.value, scope) : null };
      default:
        throw new Error(`Unknown statement: ${node.type}`);
    }
  }

  function lookup(name, scope, line) {
    const owner = scope.find(name);
    if (!owner) throw new SaralScriptError(`Nothing is named '${name}'`, line);
    return owner.values.get(name);
  }

  function checkIndex(list, index, line) {
    if (!Number.isInteger(index) || index < 0 || index >= list.length) {
      throw new SaralScriptError(`Index ${show(index)} is outside the list`, line);
    }
  }

  function checkKey(key, line) {
    if (typeof key !== 'string') throw new SaralScriptError('An object name must be text', line);
  }

  // is `scope` the function's own scope or a block within it?
  function inside(scope, home) {
    for (let current = scope; current; current = current.parent) {
      if (current === home) return true;
      if (current.home) return false;
    }
    return false;
  }

  function assign(node, scope) {
    const { target, operator } = node;
    // the new value: for "+=" and friends, worked out from the old one
    const value = (old) => (operator
      ? combine(operator, old(), evaluate(node.value, scope), node.line)
      : evaluate(node.value, scope));
    if (target.type === 'name') {
      // a new name belongs to the function it is written in, not only to one block
      let home = scope;
      while (!home.home) home = home.parent;
      const owner = scope.find(target.name);
      // a function from outside is not replaced by accident; a local name is made instead
      const protect = owner && !operator && isFunction(owner.values.get(target.name)) && !inside(owner, home);
      if (owner && owner !== builtins && !protect) {
        owner.values.set(target.name, value(() => owner.values.get(target.name)));
        return;
      }
      if (operator) throw new SaralScriptError(`Nothing is named '${target.name}'`, node.line);
      const first = evaluate(node.value, scope);
      home.values.set(target.name, first);
      return;
    }
    const container = evaluate(target.object, scope);
    const index = evaluate(target.index, scope);
    if (container instanceof Map) {
      checkKey(index, node.line);
      if (!container.has(index)) {
        if (operator) throw new SaralScriptError(`Name not found: ${show(index)}`, node.line);
        if (container.size >= limits.list) throw limitError('Object became too large', node.line);
        use(1 + index.length, node.line);
      }
      container.set(index, value(() => container.get(index)));
      return;
    }
    if (!Array.isArray(container)) {
      throw new SaralScriptError('Only list or object items can be changed', node.line);
    }
    checkIndex(container, index, node.line);
    container[index] = value(() => container[index]);
  }

  function evaluate(node, scope) {
    work(1, node.line);
    switch (node.type) {
      case 'literal':
        return node.value;
      case 'name':
        return lookup(node.name, scope, node.line);
      case 'list':
        use(node.items.length, node.line);
        return node.items.map((item) => evaluate(item, scope));
      case 'object':
        use(node.entries.length, node.line);
        return new Map(node.entries.map(([key, value]) => [key, evaluate(value, scope)]));
      case 'unary': {
        const value = evaluate(node.value, scope);
        if (node.operator === 'not') return !isTrue(value);
        if (typeof value !== 'number') throw new SaralScriptError("'-' only works on numbers", node.line);
        return -value;
      }
      case 'binary':
        return binary(node, scope);
      case 'index': {
        const object = evaluate(node.object, scope);
        const index = evaluate(node.index, scope);
        if (object instanceof Map) {
          checkKey(index, node.line);
          if (!object.has(index)) throw new SaralScriptError(`Name not found: ${show(index)}`, node.line);
          return object.get(index);
        }
        if (typeof object !== 'string' && !Array.isArray(object)) {
          throw new SaralScriptError('[ ] only works on a list, object or text', node.line);
        }
        checkIndex(object, index, node.line);
        return object[index];
      }
      case 'call':
        return call(node, scope);
      default:
        throw new Error(`Unknown expression: ${node.type}`);
    }
  }

  function binary(node, scope) {
    const { operator, line } = node;
    const left = evaluate(node.left, scope);
    if (operator === 'and') return isTrue(left) && isTrue(evaluate(node.right, scope));
    if (operator === 'or') return isTrue(left) || isTrue(evaluate(node.right, scope));

    return combine(operator, left, evaluate(node.right, scope), line);
  }

  function combine(operator, left, right, line) {
    if (operator === '==') return left === right;
    if (operator === '!=') return left !== right;
    if (operator === '+' && (typeof left === 'string' || typeof right === 'string')) {
      const a = render(left, limits);
      const b = render(right, limits);
      if (a.length + b.length > limits.text) throw limitError('Text became too long', line);
      work((a.length + b.length) / 100, line);
      use(a.length + b.length, line);
      return a + b;
    }

    const comparison = ['<', '>', '<=', '>='].includes(operator);
    const bothNumbers = typeof left === 'number' && typeof right === 'number';
    const bothStrings = typeof left === 'string' && typeof right === 'string';
    if (!bothNumbers && !(comparison && bothStrings)) {
      throw new SaralScriptError(`'${operator}' does not work on these values`, line);
    }
    if ((operator === '/' || operator === '%') && right === 0) {
      throw new SaralScriptError('Cannot divide by zero', line);
    }

    switch (operator) {
      case '+': return left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/': return left / right;
      case '%': return left % right;
      case '<': return left < right;
      case '>': return left > right;
      case '<=': return left <= right;
      default: return left >= right;
    }
  }

  function call(node, scope) {
    const fn = evaluate(node.callee, scope);
    if (!isFunction(fn)) {
      throw new SaralScriptError('This is not a function, so it cannot be called', node.line);
    }
    const args = node.args.map((arg) => evaluate(arg, scope));
    const arity = fn.native ? fn.arity : fn.params.length;
    if (args.length !== arity) {
      throw new SaralScriptError(`${fn.name}() needs ${arity} inputs but got ${args.length}`, node.line);
    }
    return fn.native ? fn.fn(args, node.line) : apply(fn, args, node.line);
  }

  function apply(fn, args, line) {
    if (depth >= limits.depth) throw limitError(`${fn.name}() called itself too many times`, line);
    const local = new Scope(fn.scope);
    local.home = true;
    fn.params.forEach((param, i) => local.values.set(param, args[i]));
    depth++;
    try {
      const result = execute(fn.body, local);
      return result ? result.value : null;
    } finally {
      depth--;
    }
  }

  // Used by the website and jobs: each time the function gets fresh limits
  function invoke(fn, makeArgument) {
    reset();
    return apply(fn, makeArgument ? [makeArgument()] : []);
  }

  return {
    run(source) {
      reset();
      execute(parse(source), globals);
    },
    // Runs a program that reads `data` and may "ret" a value. Both travel as JSON text.
    evaluate(source, data) {
      reset();
      const scope = new Scope(builtins);
      scope.home = true;
      scope.values.set('data', builtins.values.get('parse_json').fn([data]));
      const result = execute(parse(source, { topReturn: true }), scope);
      return render(result?.value ?? null, limits, true);
    },
  };
}

module.exports = { createInterpreter };
