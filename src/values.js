'use strict';

const { SaralScriptError } = require('./error');

// A limit error cannot be caught with try / catch
function limitError(message, line) {
  const error = new SaralScriptError(message, line);
  error.fatal = true;
  return error;
}

// Data is: null, true/false, number, text, list (Array), object (Map) or function
const isFunction = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Map);

// Only false and null count as false
const isTrue = (value) => value !== false && value !== null;

// Turns a value into text (or JSON), stopping before it grows too large
function render(value, limits, json = false) {
  const seen = new Set();
  let length = 0;

  const take = (text) => {
    length += text.length;
    if (length > limits.text) throw limitError('Text became too long');
    return text;
  };

  function walk(item) {
    if (item === null || typeof item === 'boolean') return take(String(item));
    if (typeof item === 'string') return take(json ? JSON.stringify(item) : item);
    if (typeof item === 'number') return take(json && !Number.isFinite(item) ? 'null' : String(item));
    if (isFunction(item)) {
      if (json) throw new SaralScriptError('A function cannot be turned into JSON');
      return take(`<function ${item.name}>`);
    }

    if (seen.has(item)) {
      if (json) throw new SaralScriptError('Data that contains itself cannot be turned into JSON');
      return take('[...]');
    }
    if (seen.size >= limits.nesting) throw limitError('Data is nested too deeply');
    seen.add(item);
    take('[]');
    const parts = Array.isArray(item)
      ? item.map((child) => {
        take(', ');
        return walk(child);
      })
      : Array.from(item, ([key, child]) => {
        take(', : ');
        return `${take(json ? JSON.stringify(key) : key)}: ${walk(child)}`;
      });
    seen.delete(item);
    return Array.isArray(item) ? `[${parts.join(', ')}]` : `{${parts.join(', ')}}`;
  }

  return walk(value);
}

module.exports = { limitError, isFunction, isTrue, render };
