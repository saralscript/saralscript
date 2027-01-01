'use strict';

// Runs one function of an npm package. Started by packages.js inside Node's permission lock.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

// what the package prints must not be mistaken for its answer
const send = process.stdout.write.bind(process.stdout);
process.stdout.write = (...inputs) => process.stderr.write(...inputs);

const answer = (data) => send(JSON.stringify(data), () => process.exit(0));

// the entry file of a package that can only be imported
function importEntry(directory) {
  const info = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  let entry = info.exports?.['.'] ?? info.exports;
  while (entry && typeof entry === 'object') entry = entry.node ?? entry.import ?? entry.default;
  return path.join(directory, entry ?? info.main ?? 'index.js');
}

// names that would reach JavaScript itself instead of the package
const REFUSED = new Set(['constructor', 'prototype', '__proto__', 'call', 'apply', 'bind']);

async function main() {
  const { modules, name, fn, inputs } = JSON.parse(fs.readFileSync(0, 'utf8'));
  let file;
  try {
    file = createRequire(path.join(modules, 'saralscript.js')).resolve(name);
  } catch {
    file = importEntry(path.join(modules, ...name.split('/')));
  }
  const loaded = await import(pathToFileURL(file).href);
  const whole = loaded.default ?? loaded;

  let owner = null;
  let target = whole;
  if (fn) {
    owner = [loaded, whole].find((object) => object && Object.hasOwn(object, fn));
    if (!owner || REFUSED.has(fn)) throw new Error(`it has no function named ${fn}`);
    target = owner[fn];
  }
  if (typeof target !== 'function') {
    if (inputs.length) throw new Error(`${fn ?? name} is not a function`);
    return answer({ value: target ?? null });
  }
  return answer({ value: (await target.apply(owner, inputs)) ?? null });
}

main().catch((error) => answer({ error: `${error.code ? `${error.code}: ` : ''}${String(error.message).split('\n')[0]}`.slice(0, 300) }));
