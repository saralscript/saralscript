'use strict';

// The same program must behave the same on every database. SQLite always runs.
// To test a real server too, set SARALSCRIPT_TEST_POSTGRES, _MYSQL or _MONGODB to its address.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const { createDb } = require('../src/db');
const { run, folder } = require('./helpers');

const text = 'o\'Neil "; DROP TABLE x; -- हिन्दी 😀';

const program = (table) => `
let t = "${table}"
let pen = db_add(t, { name: "pen", price: 10, ok: true, tags: ["x"] })
let five = db_add(t, { name: "5", price: 5, ok: false, note: null })
print pen.id, five.id
print db_count(t), len(db_all(t))
print db_page(t, 1, 5)[0].name, len(db_page(t, 0, 0)), len(db_page(t, 0, 1))
print len(db_find(t, "name", "pen")), len(db_find(t, "name", 5)), len(db_find(t, "price", 5)), len(db_find(t, "price", "5"))
print len(db_find(t, "ok", true)), len(db_find(t, "ok", 1)), len(db_find(t, "ok", false)), len(db_find(t, "note", null))
print len(db_find(t, "id", five.id)), len(db_find(t, "id", "2")), len(db_find(t, "tags", "x"))
let changed = db_update(t, pen.id, { price: 12, extra: "new", id: 999 })
print changed.id, changed.name, changed.price, changed.extra
let read = db_get(t, pen.id)
print read.price, read.extra, read.ok, read.tags[0]
print db_get(t, 999), db_get(t, "1"), db_update(t, 999, { a: 1 })
print db_delete(t, five.id), db_delete(t, five.id), db_count(t)
let odd = db_add(t, { name: "${text.replace(/"/g, '\\"')}" })
print odd.id, db_find(t, "name", odd.name)[0].name
`;

const expected = [
  '1 2',
  '2 2',
  '5 0 1',
  '1 0 1 0',
  '1 0 1 2',
  '1 0 0',
  '1 pen 12 new',
  '12 new true x',
  'null null null',
  'true false 1',
  `3 ${text}`,
];

const servers = [
  ['SQLite', null],
  ['PostgreSQL', process.env.SARALSCRIPT_TEST_POSTGRES],
  ['MySQL', process.env.SARALSCRIPT_TEST_MYSQL],
  ['MongoDB', process.env.SARALSCRIPT_TEST_MONGODB],
];

for (const [name, url] of servers) {
  test(`database: ${name}`, { skip: url === undefined && 'no server address given' }, (t) => {
    const dir = folder(t);
    const table = `t${crypto.randomBytes(6).toString('hex')}`;
    const db = createDb(dir, { url, log: () => {} });
    t.after(() => db.close());
    assert.deepStrictEqual(run(program(table), { db }), expected);
    // what was saved is still there for the next run
    const again = createDb(dir, { url, log: () => {} });
    t.after(() => again.close());
    assert.deepStrictEqual(run(`print db_count("${table}")`, { db: again }), ['2']);
  });
}

test('database: wrong address and unreachable server give clear errors', (t) => {
  assert.throws(() => createDb(folder(t), { url: 'redis://localhost' }), /must start with/);
  const logs = [];
  const db = createDb(folder(t), { url: 'postgres://user:S3cretPass@127.0.0.1:1/none', log: (line) => logs.push(line) });
  t.after(() => db.close());
  assert.throws(() => run('db_count("items")', { db }), /database could not be used/);
  assert.ok(logs.length > 0 && !logs.join().includes('S3cretPass'));
});
