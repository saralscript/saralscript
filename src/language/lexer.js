'use strict';

const { SaralScriptError } = require('./error');

const KEYWORDS = new Set([
  'let', 'print', 'if', 'else', 'while', 'for', 'break', 'continue',
  'function', 'return', 'try', 'catch', 'throw',
  'true', 'false', 'null', 'and', 'or', 'not', 'elif',
]);

// short forms of some keywords
const SHORT = new Map([['pr', 'print'], ['fn', 'function'], ['def', 'function'], ['ret', 'return']]);

const SYMBOLS = [
  '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=',
  '+', '-', '*', '/', '%', '=', '<', '>',
  '(', ')', '{', '}', '[', ']', ',', ';', ':', '.',
];

const ESCAPES = { n: '\n', t: '\t', '"': '"', '\\': '\\' };

// 'y' matches exactly at lastIndex, which keeps large files fast
const NUMBER = /[0-9]+(\.[0-9]+)?/y;
const WORD = /[A-Za-z_][A-Za-z0-9_]*/y;

function tokenize(source) {
  const tokens = [];
  let pos = 0;
  let line = 1;
  let newlineBefore = false;
  let lineStart = 0;
  let indent = null;

  const add = (type, value) => {
    // the spaces before the first word of each line
    const first = indent === null;
    if (first) indent = source.slice(lineStart, pos).match(/^[ \t]*/)[0];
    tokens.push({ type, value, line, newlineBefore, indent: first ? indent : undefined });
    newlineBefore = false;
  };
  const read = (pattern) => {
    pattern.lastIndex = pos;
    return pattern.exec(source)?.[0];
  };

  while (pos < source.length) {
    const ch = source[pos];
    let text;

    if (ch === '\n') {
      line++;
      pos++;
      newlineBefore = true;
      lineStart = pos;
      indent = null;
    } else if (/\s/.test(ch)) {
      pos++;
    } else if (ch === '#') {
      while (pos < source.length && source[pos] !== '\n') pos++;
    } else if ((text = read(NUMBER))) {
      add('number', Number(text));
      pos += text.length;
    } else if ((text = read(WORD))) {
      add(SHORT.get(text) ?? (KEYWORDS.has(text) ? text : 'name'), text);
      pos += text.length;
    } else if (ch === '"') {
      let value = '';
      const opening = pos;
      pos++;
      while (source[pos] !== '"') {
        if (pos >= source.length || source[pos] === '\n') {
          throw new SaralScriptError('Text is missing its closing "', line);
        }
        if (source[pos] === '\\') {
          const next = source[pos + 1];
          if (!Object.hasOwn(ESCAPES, next)) {
            throw new SaralScriptError(`Unknown escape: \\${next ?? ''}`, line);
          }
          value += ESCAPES[next];
          pos += 2;
        } else {
          value += source[pos++];
        }
      }
      const end = pos + 1;
      pos = opening;
      add('string', value);
      pos = end;
    } else {
      const symbol = SYMBOLS.find((s) => source.startsWith(s, pos));
      if (!symbol) throw new SaralScriptError(`Unexpected character: ${ch}`, line);
      add(symbol, symbol);
      pos += symbol.length;
    }
  }

  add('eof', null);
  return tokens;
}

module.exports = { tokenize, SHORT };
