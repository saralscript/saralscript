'use strict';

// Runs the example full-stack app and talks to it like a browser (and like an attacker)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createDb } = require('../src/db');
const { createFiles } = require('../src/platform/files');
const { run, folder } = require('./helpers');
const { start, visitor } = require('./helpers-web');

const password = 'correct horse battery';

test('full-stack app: accounts, database, pages and JSON API', async (t) => {
  const { dir, port, logs } = await start(t);
  const asha = visitor(port);

  assert.strictEqual((await asha.get('/')).headers.location, '/login');
  const signup = await asha.form('/signup', { name: 'asha', password });
  assert.strictEqual(signup.status, 303);
  assert.match(signup.headers['set-cookie'][0], /^sid=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax/);

  // the password is not stored, only a salted hash of it
  const [stored] = createDb(dir).list('users', 0, 10);
  assert.ok(!JSON.stringify(stored).includes(password));
  assert.match(stored.password, /^scrypt\$32768\$8\$3\$/);

  await asha.form('/add', { title: '<script>alert(1)</script>' });
  const page = await asha.get('/');
  assert.match(page.body, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.ok(!page.body.includes('<script>alert'));

  const toggled = await asha.json('/api/toggle', { id: 1 });
  assert.strictEqual(JSON.parse(toggled.body).done, true);
  assert.match(toggled.headers['content-type'], /application\/json/);

  // another user can neither see nor change Asha's task
  const bala = visitor(port);
  await bala.form('/signup', { name: 'bala', password });
  assert.deepStrictEqual(JSON.parse((await bala.get('/api/todos')).body), []);
  assert.strictEqual((await bala.json('/api/toggle', { id: 1 })).status, 404);
  await bala.form('/delete', { id: '1' });
  assert.strictEqual(JSON.parse((await asha.get('/api/todos')).body).length, 1);

  // logging out ends the session, even if the old cookie is sent again
  const old = asha.cookie;
  await asha.form('/logout', {});
  asha.cookie = old;
  assert.strictEqual((await asha.get('/api/todos')).status, 401);
  assert.strictEqual((await asha.form('/login', { name: 'asha', password: 'wrong password' })).status, 401);
  assert.strictEqual((await asha.form('/login', { name: 'asha', password })).status, 303);
  assert.deepStrictEqual(logs.filter((line) => line.startsWith('Error')), []);
});

test('full-stack app: attacks are refused', async (t) => {
  const { port } = await start(t);
  const user = visitor(port);
  await user.form('/signup', { name: 'asha', password });

  // another website cannot act for a signed in user
  assert.strictEqual((await user.form('/add', { title: 'x' }, { origin: 'https://evil.com' })).status, 403);
  assert.strictEqual((await user.form('/add', { title: 'x' }, { origin: 'null' })).status, 403);
  assert.strictEqual((await user.send('POST', '/logout')).status, 403);

  // only the public folder is served
  for (const url of ['/secret.txt', '/data/app.db', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/..%2f..%2fsecret.txt']) {
    assert.ok(!(await user.get(url)).body.includes('top secret'), url);
    assert.ok(!(await user.get(url)).body.includes('scrypt$'), url);
  }
  assert.match((await user.get('/style.css')).headers['content-type'], /text\/css/);

  assert.strictEqual((await user.form('/add', { title: 'x'.repeat(70_000) })).status, 413);
  assert.strictEqual((await user.send('POST', '/add', {
    body: 'x', headers: { origin: `http://localhost:${port}`, 'content-type': 'text/plain' },
  })).status, 415);

  // guessing a password stops working after ten wrong tries
  const guesser = visitor(port);
  for (let i = 0; i < 10; i++) {
    assert.strictEqual((await guesser.form('/login', { name: 'asha', password: `guess-${i}xx` })).status, 401);
  }
  assert.strictEqual((await guesser.form('/login', { name: 'asha', password })).status, 401);
});

test('full-stack app: online mode checks the host name and uses secure cookies', async (t) => {
  const { port } = await start(t, { host: 'app.example.com' });
  const user = visitor(port, 'app.example.com', 'https');

  const signup = await user.form('/signup', { name: 'asha', password });
  assert.match(signup.headers['set-cookie'][0], /^__Host-sid=.*; Secure$/);
  assert.match(signup.headers['strict-transport-security'], /max-age/);
  assert.strictEqual((await user.get('/', { host: 'evil.com' })).status, 403);
  assert.strictEqual((await user.form('/add', { title: 'x' }, { origin: 'http://app.example.com' })).status, 403);
  // a link from another website may open a page, but not change anything
  assert.strictEqual((await user.get('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' })).status, 200);
  assert.strictEqual((await user.get('/style.css', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' })).status, 403);
});

test('programs cannot write into the public folder or outside the database', (t) => {
  const dir = folder(t);
  fs.mkdirSync(path.join(dir, 'public'));
  const options = { files: createFiles(dir), db: createDb(dir) };
  for (const name of ['public/evil.js', 'Public/evil.js', './public/a/../evil.js']) {
    assert.throws(() => run(`write_file("${name}", "x")`, options), /public folder|Could not use|own folder/);
  }
  assert.throws(() => run('db_add("../x", { a: 1 })', options), /table name/);
  assert.throws(() => run('redirect("https://evil.com")', options), /page of this website/);
  assert.throws(() => run('redirect("//evil.com")', options), /page of this website/);
});
