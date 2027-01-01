'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createInterpreter } = require('../src/language/interpreter');

// Runs a program and returns the printed lines
function run(source, options = {}) {
  const lines = [];
  createInterpreter({ output: (line) => lines.push(line), ...options }).run(source);
  return lines;
}

// A temporary folder that is removed after the test
function folder(t, contents = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saralscript-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(contents)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}

module.exports = { run, folder };
