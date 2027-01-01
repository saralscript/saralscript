'use strict';

// Starts an example app on a free port and talks to it like a browser (and like an attacker)
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createWeb } = require('../src/web');
const { createDb } = require('../src/db');
const { createFiles } = require('../src/platform/files');
const { createUploads } = require('../src/platform/uploads');
const { run, folder } = require('./helpers');

function freePort() {
  return new Promise((resolve) => {
    const probe = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

// A copy of an example app, started on a free port
async function start(t, webOptions = {}, example = 'todo-app') {
  const source = path.join(__dirname, '..', 'examples', example);
  const dir = folder(t, { 'secret.txt': 'top secret' });
  fs.cpSync(path.join(source, 'public'), path.join(dir, 'public'), { recursive: true });
  const port = await freePort();
  let started;
  const ready = new Promise((resolve) => { started = resolve; });
  const logs = [];
  const web = createWeb({
    folder: dir,
    port,
    ...webOptions,
    log: (message) => { logs.push(message); if (message.startsWith('Website running')) started(); },
  });
  const db = createDb(dir);
  t.after(() => {
    web.close();
    db.close();
  });
  run(fs.readFileSync(path.join(source, 'app.saral'), 'utf8'), {
    web, db, files: createFiles(dir), uploads: createUploads(dir),
  });
  await ready;
  return { dir, port, logs };
}

// A visitor who keeps cookies
function visitor(port, site = `localhost:${port}`, scheme = 'http') {
  let cookie = '';
  const send = (method, url, { body = '', headers = {} } = {}) => new Promise((resolve, reject) => {
    const all = { host: site, ...(cookie && { cookie }), ...headers };
    const request = http.request({ host: '127.0.0.1', port, path: url, method, headers: all }, (response) => {
      let text = '';
      response.on('data', (chunk) => { text += chunk; });
      response.on('end', () => {
        const set = response.headers['set-cookie']?.[0];
        if (set) cookie = set.split(';')[0];
        resolve({ status: response.statusCode, headers: response.headers, body: text });
      });
    });
    request.on('error', reject);
    request.end(body);
  });
  const origin = `${scheme}://${site}`;
  return {
    get cookie() { return cookie; },
    set cookie(value) { cookie = value; },
    get: (url, headers) => send('GET', url, { headers }),
    form: (url, fields, headers = {}) => send('POST', url, {
      body: new URLSearchParams(fields).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin, ...headers },
    }),
    json: (url, value, headers = {}) => send('POST', url, {
      body: JSON.stringify(value),
      headers: { 'content-type': 'application/json', origin, ...headers },
    }),
    async upload(url, field, filename, bytes) {
      const data = new FormData();
      data.set(field, new Blob([bytes]), filename);
      const packed = new Response(data);
      const body = Buffer.from(await packed.arrayBuffer());
      return send('POST', url, { body, headers: { 'content-type': packed.headers.get('content-type'), origin } });
    },
    send,
  };
}

module.exports = { start, visitor };
