'use strict';

// Adds the built-in functions, one group per file. `runtime` is the interpreter's bookkeeping.
const { SaralScriptError } = require('../language/error');
const { limitError } = require('../language/values');

// short names for the functions used most. A program's own names always come first,
// so these can never clash with anything a program defines.
const SHORT_NAMES = {
  str: 'text', num: 'number', rand: 'random', add: 'push', has: 'contains', json: 'to_json',
  read: 'read_file', write: 'write_file',
  save: 'db_add', all: 'db_all', get: 'db_get', find: 'db_find', update: 'db_update',
  erase: 'db_delete', count: 'db_count',
  hash: 'hash_password', check: 'check_password',
  go: 'redirect', mail: 'send_email',
};

const GROUPS = [
  require('./core'),
  require('./system'),
  require('./web'),
  require('./database'),
  require('./uploads'),
  require('./passwords'),
  require('./services'),
  require('./jobs'),
  require('./packages'),
];

function registerBuiltins(runtime) {
  const { native, limits, use, work, makeText } = runtime;

  const need = (ok, message, line) => {
    if (!ok) throw new SaralScriptError(message, line);
  };
  const needText = (value, who, line) =>
    need(typeof value === 'string', `${who}() needs text`, line);
  const checkSize = (size, line) => {
    if (size > limits.list) throw limitError('List became too large', line);
  };

  // Runs something outside the language and reports its failure as a SaralScript error
  function outside(line, failure, action) {
    try {
      return action();
    } catch (error) {
      if (error instanceof SaralScriptError) {
        error.line ??= line;
        throw error;
      }
      throw new SaralScriptError(failure, line);
    }
  }

  // Turns JavaScript data into SaralScript values
  function fromJson(data, line, depth = 0) {
    use(1, line);
    if (typeof data === 'string') return makeText(data, line);
    if (data === null || typeof data !== 'object') return data;
    if (depth >= limits.nesting) throw limitError('Data is nested too deeply', line);
    const entries = Object.entries(data);
    checkSize(entries.length, line);
    work(entries.length, line);
    if (Array.isArray(data)) return data.map((item) => fromJson(item, line, depth + 1));
    return new Map(entries.map(([key, item]) => {
      use(key.length, line);
      return [key, fromJson(item, line, depth + 1)];
    }));
  }

  // what reply(), redirect() and send_upload() made, as opposed to ordinary objects
  const replies = new WeakMap();
  function makeReply(details) {
    const value = new Map([['status', details.status]]);
    replies.set(value, details);
    return value;
  }

  const tools = {
    ...runtime,
    need,
    needText,
    checkSize,
    outside,
    fromJson,
    replies,
    makeReply,
    // the contents of uploaded files, which a program can save but not read
    received: new WeakMap(),
    // who the current web request or message comes from
    context: { ip: null },
  };
  const added = new Map();
  tools.native = (name, arity, fn) => {
    added.set(name, { arity, fn });
    native(name, arity, fn);
  };
  for (const register of GROUPS) register(tools);
  for (const [short, long] of Object.entries(SHORT_NAMES)) {
    native(short, added.get(long).arity, added.get(long).fn);
  }
}

module.exports = { registerBuiltins };
