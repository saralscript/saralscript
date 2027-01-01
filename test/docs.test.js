'use strict';

// Every SaralScript example in the documentation is run, and its shown output compared
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createFiles } = require('../src/platform/files');
const { createDb } = require('../src/db');
const { createUploads } = require('../src/platform/uploads');
const { run, folder } = require('./helpers');

const root = path.join(__dirname, '..');
const pages = ['README.md', ...fs.readdirSync(path.join(root, 'docs')).map((name) => `docs/${name}`)];

// stand-ins, so the examples need no internet, key, FFmpeg or open port
const stubs = {
  input: () => 'Asha',
  net: { get: () => '{"name": "node"}' },
  ai: { ask: () => 'an answer' },
  web: {
    serve: (port, handle) => handle({ path: '/', query: new URLSearchParams('name=x') }),
    onSocket: () => {},
  },
  email: { send: () => 'email-1' },
  payments: {
    create: () => ({ id: 'plink_abc123', url: 'https://rzp.io/i/x', paid: false }),
    status: () => ({ paid: false }),
  },
  video: { cut: () => {}, resize: () => {}, audio: () => {} },
  jobs: { every: () => {}, after: () => {}, daily: () => {} },
  packages: { call: (name) => (name === 'slugify' ? 'Hello-World' : true) },
};

for (const page of pages) {
  const markdown = fs.readFileSync(path.join(root, page), 'utf8');
  const examples = [...markdown.matchAll(/^```saralscript\n([\s\S]*?)^```\n(?:\n```text\n([\s\S]*?)^```\n)?/gm)];
  if (examples.length === 0) continue;

  test(page, (t) => {
    const dir = folder(t);
    for (const [, code, expected] of examples) {
      const file = /^# file: (\S+)/.exec(code)?.[1];
      if (file) {
        fs.writeFileSync(path.join(dir, file), code);
        continue;
      }
      const lines = run(code, { files: createFiles(dir), db: createDb(dir), uploads: createUploads(dir), ...stubs });
      if (expected !== undefined) assert.strictEqual(`${lines.join('\n')}\n`, expected, code);
    }
  });
}
