'use strict';

// The built-in database: SQLite, which is part of Node.js, in data/app.db
const fs = require('node:fs');
const path = require('node:path');
const { SaralScriptError } = require('../language/error');
const { pack } = require('./rules');

// 262144 pages of 4 KB is 1 GB
const MAX_PAGES = 262_144;

function createSqlite(folder) {
  let database = null;
  const ready = new Set();

  function open() {
    if (database) return database;
    const directory = path.join(folder, 'data');
    const file = path.join(directory, 'app.db');
    fs.mkdirSync(directory, { recursive: true });
    for (const target of [directory, file]) {
      if (fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()) {
        throw new SaralScriptError('The database cannot use a link');
      }
    }
    // loaded only when a program uses the database
    const { DatabaseSync } = require('node:sqlite');
    database = new DatabaseSync(file);
    fs.chmodSync(file, 0o600);
    database.exec(`PRAGMA max_page_count = ${MAX_PAGES}`);
    return database;
  }

  function table(name) {
    const quoted = `"t_${name}"`;
    if (!ready.has(name)) {
      open().exec(`CREATE TABLE IF NOT EXISTS ${quoted} (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL)`);
      ready.add(name);
    }
    return quoted;
  }

  const unpack = (row) => ({ ...JSON.parse(row.data), id: Number(row.id) });
  const sql = (text) => open().prepare(text);
  const get = (name, id) => {
    const row = sql(`SELECT id, data FROM ${table(name)} WHERE id = ?`).get(id);
    return row ? unpack(row) : null;
  };

  // the value must have the same type: true is not 1, and "5" is not 5
  function matching(field, value) {
    const at = `$.${field}`;
    if (value === null) return ['json_extract(data, ?) IS NULL', [at]];
    if (typeof value === 'boolean') return ['json_type(data, ?) = ?', [at, String(value)]];
    const types = typeof value === 'number' ? "('integer', 'real')" : "('text')";
    return [`json_type(data, ?) IN ${types} AND json_extract(data, ?) = ?`, [at, at, value]];
  }

  return {
    get,
    add(name, text) {
      return Number(sql(`INSERT INTO ${table(name)} (data) VALUES (?)`).run(text).lastInsertRowid);
    },
    list(name, skip, count) {
      return sql(`SELECT id, data FROM ${table(name)} ORDER BY id LIMIT ? OFFSET ?`).all(count, skip).map(unpack);
    },
    find(name, field, value, count) {
      const [condition, values] = matching(field, value);
      return sql(`SELECT id, data FROM ${table(name)} WHERE ${condition} ORDER BY id LIMIT ?`)
        .all(...values, count).map(unpack);
    },
    count(name) {
      return Number(sql(`SELECT count(*) AS total FROM ${table(name)}`).get().total);
    },
    update(name, id, changes) {
      const old = get(name, id);
      if (!old) return null;
      const next = { ...old, ...JSON.parse(changes), id };
      sql(`UPDATE ${table(name)} SET data = ? WHERE id = ?`).run(pack(next), id);
      return next;
    },
    remove(name, id) {
      return Number(sql(`DELETE FROM ${table(name)} WHERE id = ?`).run(id).changes) > 0;
    },
    close() {
      database?.close();
      database = null;
      ready.clear();
    },
  };
}

module.exports = { createSqlite };
