'use strict';

// One database interface for programs, whichever database is behind it
const { SaralScriptError } = require('../language/error');
const { checkTable, checkSearch, pack } = require('./rules');
const { createSqlite } = require('./sqlite');
const { createRemote } = require('./remote');
const { isSupported } = require('./connect');

function createDb(folder, { url = null, log } = {}) {
  if (url && !isSupported(url)) {
    throw new SaralScriptError('The database address must start with postgres://, mysql://, mongodb:// or mongodb+srv://');
  }
  const store = url ? createRemote(url, { log }) : createSqlite(folder);

  return {
    add(name, record) {
      checkTable(name);
      const id = store.add(name, pack(record));
      return { ...record, id };
    },
    list(name, skip, count) {
      checkTable(name);
      return store.list(name, skip, count);
    },
    find(name, field, value, count) {
      checkTable(name);
      checkSearch(field, value);
      if (field !== 'id') return store.find(name, field, value, count);
      const row = Number.isSafeInteger(value) ? store.get(name, value) : null;
      return row ? [row] : [];
    },
    count(name) {
      checkTable(name);
      return store.count(name);
    },
    get(name, id) {
      checkTable(name);
      return Number.isSafeInteger(id) ? store.get(name, id) : null;
    },
    update(name, id, changes) {
      checkTable(name);
      const text = pack(changes);
      return Number.isSafeInteger(id) ? store.update(name, id, text) : null;
    },
    remove(name, id) {
      checkTable(name);
      return Number.isSafeInteger(id) ? store.remove(name, id) : false;
    },
    close: () => store.close(),
  };
}

module.exports = { createDb };
