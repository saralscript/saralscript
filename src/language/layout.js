'use strict';

// Python style blocks: "if x:" followed by indented lines means the same as "if x { }".
// This turns such a ':' into '{' and adds the '}' where the indentation goes back.
const { SaralScriptError } = require('./error');

const BLOCK_WORDS = new Set(['if', 'elif', 'else', 'while', 'for', 'function', 'try', 'catch']);
const OPENERS = new Set(['(', '[', '{']);
const CLOSERS = new Set([')', ']', '}']);
// inside these, a new line never starts a new statement
const HOLDS = new Set(['(', '[']);
// a line ending in one of these goes on to the next line
const CONTINUES = new Set(['+', '-', '*', '/', '%', '=', '==', '!=', '<', '>', '<=', '>=', 'and', 'or', ',']);

function layout(tokens) {
  const result = [];
  // open indented blocks: indentation of the "if x:" line, of its body, and bracket depth
  const blocks = [];
  const open = [];
  // the first word of the statement being read
  let start = null;

  const fail = (message, token) => {
    throw new SaralScriptError(message, token.line, token.type === 'eof');
  };
  const closeBlock = (token) => {
    blocks.pop();
    result.push({ type: '}', value: '}', line: token.line, newlineBefore: false });
  };

  function newLine(token) {
    let block = blocks.at(-1);
    if (!block) return;
    if (block.body === null) {
      const deeper = token.indent?.length > block.header.length && token.indent.startsWith(block.header);
      if (!deeper) fail("Expected an indented line after ':'", token);
      block.body = token.indent;
      return;
    }
    if (open.length !== block.depth) return;
    while (block && block.depth === open.length && token.indent.length <= block.header.length) {
      closeBlock(token);
      block = blocks.at(-1);
    }
    if (!block || block.depth !== open.length || token.indent === block.body || CLOSERS.has(token.type)) return;
    fail('This line is not indented like the other lines of its block', token);
  }

  tokens.forEach((token, i) => {
    if (token.type === 'eof') {
      if (blocks.at(-1)?.body === null) fail("Expected an indented line after ':'", token);
      while (blocks.length) closeBlock(token);
      result.push(token);
      return;
    }
    const goesOn = i > 0 && (CONTINUES.has(tokens[i - 1].type) || HOLDS.has(open.at(-1)));
    if (i === 0 || (token.newlineBefore && !goesOn)) {
      start = { token, depth: open.length };
      newLine(token);
    }

    const next = tokens[i + 1];
    const endsLine = next.newlineBefore || next.type === 'eof';
    if (token.type === ':' && endsLine && open.length === start.depth && BLOCK_WORDS.has(start.token.type)) {
      blocks.push({ header: start.token.indent, body: null, depth: open.length });
      result.push({ ...token, type: '{', value: '{' });
      return;
    }
    if (OPENERS.has(token.type)) open.push(token.type);
    if (CLOSERS.has(token.type)) {
      while (blocks.length && blocks.at(-1).depth >= open.length) closeBlock(token);
      open.pop();
    }
    result.push(token);
  });
  return result;
}

module.exports = { layout };
