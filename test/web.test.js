'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { createWeb } = require('../src/web');
const { run } = require('./helpers');

function freePort() {
  return new Promise((resolve) => {
    const probe = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function get(port, url, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    http.request({ host: '127.0.0.1', port, path: url, headers, method }, (response) => {
      let body = '';
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
    }).on('error', reject).end();
  });
}

test('website: answers, protections and fresh limits per request', async (t) => {
  const port = await freePort();
  const logs = [];
  let started;
  const ready = new Promise((resolve) => { started = resolve; });
  const web = createWeb({
    log: (message) => {
      logs.push(message);
      if (message.startsWith('Website running')) started();
    },
  });
  t.after(() => web.close());

  run(`
    function page(req) {
      if req.path == "/stuck" { while true {} }
      for i = 1 to 1000 {}
      if contains(req.query, "name") {
        return html("<h1>{name}</h1>", { name: req.query.name })
      }
      return "home"
    }
    serve(${port}, page)
  `, { web, limits: { steps: 20_000 } });
  await ready;

  const page = await get(port, '/?name=%3Cscript%3E');
  assert.strictEqual(page.body, '<h1>&lt;script&gt;</h1>');
  assert.match(page.headers['content-security-policy'], /default-src 'none'/);
  assert.strictEqual(page.headers['x-frame-options'], 'DENY');
  assert.strictEqual(page.headers['x-content-type-options'], 'nosniff');
  for (let i = 0; i < 20; i++) assert.strictEqual((await get(port, '/')).body, 'home');

  const stuck = await get(port, '/stuck');
  assert.strictEqual(stuck.status, 500);
  assert.strictEqual(stuck.body, 'Something went wrong');
  assert.strictEqual((await get(port, '/')).status, 200);

  assert.strictEqual((await get(port, '/', { host: 'evil.com' })).status, 403);
  assert.strictEqual((await get(port, '/', { origin: 'https://evil.com' })).status, 403);
  assert.strictEqual((await get(port, '/', { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.strictEqual((await get(port, '/', { 'sec-fetch-site': 'same-origin' })).status, 200);
  // a change must name this website as its origin
  assert.strictEqual((await get(port, '/', {}, 'POST')).status, 403);
  assert.strictEqual((await get(port, '/', { origin: `http://localhost:${port}`, host: `localhost:${port}` }, 'POST')).status, 200);
  assert.strictEqual((await get(port, '/', {}, 'OPTIONS')).status, 403);
});
