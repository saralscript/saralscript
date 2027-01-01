'use strict';

// "saralscript add name": installs an npm package and says what should worry you about it.
// This is a warning system, not a virus scanner: finding nothing proves nothing.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

const SPEC = /^((?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*)(?:@([A-Za-z0-9._^~*-]+))?$/;
const MAX_FILES = 3000;
const MAX_SCANNED_BYTES = 1_000_000;

const loads = (names) => new RegExp(`(require\\(|import\\(|from)\\s*['"](node:)?(${names})(/promises)?['"]`);
const SIGNS = [
  [loads('child_process'), 'can start other programs'],
  [loads('fs|fs-extra|graceful-fs'), 'reads or writes files'],
  [new RegExp(`${loads('net|http|https|http2|tls|dgram').source}|\\bfetch\\(`), 'uses the network'],
  [/process\.env\b/, 'reads environment settings, where keys and passwords are often kept'],
  [/\beval\s*\(|new Function\s*\(/, 'builds code from text and runs it'],
];

// where Node.js would find `name` when `from` asks for it
function findPackage(from, root, name) {
  for (let directory = from; ; directory = path.dirname(directory)) {
    const candidate = path.join(directory, 'node_modules', ...name.split('/'));
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
    if (directory === root || directory === path.dirname(directory)) return null;
  }
}

function filesOf(directory, found = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (found.length >= MAX_FILES) break;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') filesOf(full, found);
    else if (entry.isFile()) found.push(full);
  }
  return found;
}

// Reads the package and everything it brings along
function inspect(folder, name) {
  const root = path.resolve(folder);
  const signs = new Map();
  const note = (sign, owner) => signs.set(sign, (signs.get(sign) ?? new Set()).add(owner));
  const names = new Set();
  const queue = [findPackage(root, root, name)];
  const seen = new Set();

  while (queue.length) {
    const directory = queue.pop();
    if (!directory || seen.has(directory)) continue;
    seen.add(directory);
    const info = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
    const owner = info.name ?? path.basename(directory);
    names.add(owner);
    if (['preinstall', 'install', 'postinstall'].some((step) => info.scripts?.[step])) {
      note('wants to run commands while being installed (this was not allowed)', owner);
    }
    for (const file of filesOf(directory)) {
      if (file.endsWith('.node') || path.basename(file) === 'binding.gyp') note('has compiled code that cannot be read or locked down', owner);
      if (!/\.[cm]?js$/.test(file)) continue;
      if (fs.statSync(file).size > MAX_SCANNED_BYTES) {
        note('has very large files that were not checked', owner);
        continue;
      }
      const text = fs.readFileSync(file, 'utf8');
      for (const [pattern, sign] of SIGNS) if (pattern.test(text)) note(sign, owner);
    }
    for (const dependency of Object.keys({ ...info.dependencies, ...info.optionalDependencies })) {
      queue.push(findPackage(directory, root, dependency));
    }
  }
  return { names, signs };
}

function add(spec, folder, { run = spawnSync, log = console.log } = {}) {
  const match = SPEC.exec(spec);
  if (!match) throw new SaralScriptError('Give the name of a package from npm, such as slugify or slugify@1.6.6');
  const [, name] = match;

  const windows = process.platform === 'win32';
  const npm = (inputs, options = {}) => run(windows ? 'npm.cmd' : 'npm', inputs, {
    cwd: folder, encoding: 'utf8', timeout: 120_000, shell: windows, ...options,
  });
  const json = (inputs) => {
    try {
      return JSON.parse(npm(inputs).stdout);
    } catch {
      return null;
    }
  };

  // without its own package.json, npm would install into a folder higher up
  const manifest = path.join(folder, 'package.json');
  if (!fs.existsSync(manifest)) fs.writeFileSync(manifest, '{\n  "private": true\n}\n');
  // --ignore-scripts: a package must not run anything just by being installed
  const installed = npm(['install', spec, '--ignore-scripts', '--no-fund', '--no-audit'], { stdio: 'inherit' });
  if (installed.status !== 0) throw new SaralScriptError('npm could not install this package');

  const { names, signs } = inspect(folder, name);
  const audit = json(['audit', '--json']);
  const holes = Object.values(audit?.vulnerabilities ?? {}).filter((hole) => names.has(hole.name));
  const info = json(['view', name, 'time.created', 'deprecated', '--json']);
  const age = Date.now() - Date.parse(info?.['time.created']);

  log(`\nSafety check of ${name} (${names.size} package${names.size === 1 ? '' : 's'} with what it brings):`);
  for (const hole of holes) log(`  DANGER: ${hole.name} has a known security hole (${hole.severity})`);
  if (!audit) log('  WARNING: known security holes could not be checked');
  if (info?.deprecated) log('  WARNING: its authors say not to use it any more');
  if (age < 30 * 86_400_000) log('  WARNING: it is less than 30 days old. Check the name for a copy of a popular package.');
  for (const [sign, owners] of signs) log(`  WARNING: ${sign}: ${[...owners].slice(0, 4).join(', ')}`);
  if (!holes.length && !signs.size && audit) log('  No warning signs found. This does not prove that it is safe.');
  if (holes.length) log(`  Advice: do not use it. Remove it with: npm uninstall ${name}`);
  log(`\nWhen your program runs, add --use=${name}. Limits then keep ordinary code away from your`);
  log('files, keys and other programs, but Node.js says they cannot stop code written to break out.');
  log('So install only packages you trust. On Node.js older than 25 they can also use the network.');
  return { names, signs, holes };
}

module.exports = { add, inspect };
