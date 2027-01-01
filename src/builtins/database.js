'use strict';

const { limitError, render } = require('../language/values');

function register({
  native, limits, counts, work, db, need, outside, checkSize, fromJson,
}) {
  function useTable(line, action) {
    need(db, 'The database is not available here', line);
    return outside(line, 'The database could not be used', action);
  }
  const needRecord = (value, who, line) =>
    need(value instanceof Map, `${who}() needs an object`, line);
  const plain = (value, line) =>
    JSON.parse(outside(line, 'This cannot be saved', () => render(value, limits, true)));
  function changing(line) {
    if (++counts.records > limits.records) throw limitError('Too many database changes', line);
  }
  // at most as many records as a list may hold
  function rows(found, line) {
    checkSize(found.length, line);
    work(found.length, line);
    return fromJson(found, line);
  }
  const record = (row, line) => (row ? fromJson(row, line) : null);

  native('db_add', 2, ([table, value], line) => useTable(line, () => {
    needRecord(value, 'db_add', line);
    changing(line);
    return record(db.add(table, plain(value, line)), line);
  }));
  native('db_all', 1, ([table], line) => useTable(line, () => rows(db.list(table, 0, limits.list + 1), line)));
  native('db_page', 3, ([table, skip, count], line) => useTable(line, () => {
    need(Number.isSafeInteger(skip) && skip >= 0 && Number.isSafeInteger(count) && count >= 0 && count <= 1000,
      'db_page(table, skip, count) shows at most 1000 records', line);
    return rows(db.list(table, skip, count), line);
  }));
  native('db_find', 3, ([table, field, value], line) => useTable(line,
    () => rows(db.find(table, field, value, limits.list + 1), line)));
  native('db_count', 1, ([table], line) => useTable(line, () => db.count(table)));
  native('db_get', 2, ([table, id], line) => useTable(line, () => record(db.get(table, id), line)));
  native('db_update', 3, ([table, id, changes], line) => useTable(line, () => {
    needRecord(changes, 'db_update', line);
    changing(line);
    return record(db.update(table, id, plain(changes, line)), line);
  }));
  native('db_delete', 2, ([table, id], line) => useTable(line, () => {
    changing(line);
    return db.remove(table, id);
  }));
}

module.exports = register;
