'use strict';

// Lists, objects, text, HTML, JSON and other basics
const crypto = require('node:crypto');
const { limitError, render } = require('../language/values');

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

function register({
  native, limits, work, use, makeText, show, input, need, needText, checkSize, outside, fromJson,
}) {
  // ---- lists, objects, text ----

  native('len', 1, ([value], line) => {
    if (value instanceof Map) return value.size;
    need(typeof value === 'string' || Array.isArray(value), 'len() needs a list, object or text', line);
    return value.length;
  });
  native('push', 2, ([list, item], line) => {
    need(Array.isArray(list), 'The first input of push() must be a list', line);
    checkSize(list.length + 1, line);
    use(1, line);
    list.push(item);
    return list;
  });
  native('remove', 2, ([target, key], line) => {
    if (target instanceof Map) {
      need(target.has(key), `Name not found: ${show(key)}`, line);
      const value = target.get(key);
      target.delete(key);
      return value;
    }
    need(Array.isArray(target), 'remove() needs a list or object', line);
    need(Number.isInteger(key) && key >= 0 && key < target.length, `Index ${show(key)} is outside the list`, line);
    work(target.length, line);
    return target.splice(key, 1)[0];
  });
  native('contains', 2, ([target, item], line) => {
    if (target instanceof Map) return target.has(item);
    if (typeof target === 'string') {
      needText(item, 'contains', line);
      work(target.length / 100, line);
      return target.includes(item);
    }
    need(Array.isArray(target), 'contains() needs a list, object or text', line);
    work(target.length, line);
    return target.includes(item);
  });
  native('keys', 1, ([object], line) => {
    need(object instanceof Map, 'keys() needs an object', line);
    work(object.size, line);
    use(object.size, line);
    return Array.from(object.keys());
  });

  native('split', 2, ([text, separator], line) => {
    needText(text, 'split', line);
    needText(separator, 'split', line);
    const parts = separator === ''
      ? Array.from(text)
      : text.split(separator, limits.list + 1);
    checkSize(parts.length, line);
    work(parts.length, line);
    use(parts.length + text.length, line);
    return parts;
  });
  native('join', 2, ([list, separator], line) => {
    need(Array.isArray(list), 'join() needs a list', line);
    needText(separator, 'join', line);
    work(list.length, line);
    const parts = [];
    let length = 0;
    for (const item of list) {
      const text = render(item, limits);
      length += text.length + separator.length;
      if (length > limits.text) throw limitError('Text became too long', line);
      parts.push(text);
    }
    return makeText(parts.join(separator), line);
  });
  native('replace', 3, ([text, from, to], line) => {
    for (const value of [text, from, to]) needText(value, 'replace', line);
    need(from !== '', 'replace() cannot search for empty text', line);
    const parts = text.split(from);
    const length = text.length + (parts.length - 1) * (to.length - from.length);
    if (length > limits.text) throw limitError('Text became too long', line);
    work(parts.length, line);
    return makeText(parts.join(to), line);
  });
  native('trim', 1, ([text], line) => {
    needText(text, 'trim', line);
    return makeText(text.trim(), line);
  });
  native('lower', 1, ([text], line) => {
    needText(text, 'lower', line);
    return makeText(text.toLowerCase(), line);
  });
  native('upper', 1, ([text], line) => {
    needText(text, 'upper', line);
    return makeText(text.toUpperCase(), line);
  });

  // ---- safe HTML ----

  native('escape_html', 1, ([value], line) => makeText(escapeHtml(render(value, limits)), line));

  // html("<p>{name}</p>", data) fills the blanks and escapes every value
  native('html', 2, ([template, data], line) => {
    needText(template, 'html', line);
    need(data instanceof Map, 'The second input of html() must be an object', line);
    let length = template.length;
    const page = template.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (blank, name) => {
      need(data.has(name), `html() has no value for {${name}}`, line);
      work(1, line);
      const value = escapeHtml(render(data.get(name), limits));
      length += value.length;
      if (length > limits.text) throw limitError('Text became too long', line);
      return value;
    });
    return makeText(page, line);
  });

  // ---- JSON ----

  native('parse_json', 1, ([text], line) => {
    needText(text, 'parse_json', line);
    return fromJson(outside(line, 'This is not valid JSON', () => JSON.parse(text)), line);
  });
  native('to_json', 1, ([value], line) =>
    makeText(outside(line, 'Could not make JSON', () => render(value, limits, true)), line));

  // ---- basics ----

  native('input', 1, ([question], line) => makeText(input(makeText(question, line), line), line));
  native('number', 1, ([value], line) => {
    const result = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    need(typeof result === 'number' && Number.isFinite(result), `This is not a number: ${show(value)}`, line);
    return result;
  });
  native('text', 1, ([value], line) => makeText(value, line));
  native('random', 2, ([min, max], line) => {
    need(Number.isSafeInteger(min) && Number.isSafeInteger(max) && min <= max,
      'random(small, big) needs two whole numbers', line);
    return min + Math.floor(Math.random() * (max - min + 1));
  });
  native('random_token', 0, (inputs, line) => makeText(crypto.randomBytes(32).toString('base64url'), line));
  // seconds since 1970, for things that expire
  native('now', 0, () => Math.floor(Date.now() / 1000));
}

module.exports = register;
