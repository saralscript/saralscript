'use strict';

// "saralscript build app.saral": checks the program and makes a dist/ folder to put online
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../language/parser');
const { SaralScriptError } = require('../language/error');
const { FILE_TYPES } = require('../web/static');

const MARKER = '.saralscript-build';
const NEVER = new Set(['dist', 'data', 'uploads', 'node_modules']);
const MAX_FILES = 2000;

// every ordinary file below `folder`; dot files (secrets) and links are left out
function walk(folder, prefix = '', found = []) {
  for (const entry of fs.readdirSync(path.join(folder, prefix), { withFileTypes: true })) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.name.startsWith('.') || (!prefix && NEVER.has(entry.name))) continue;
    if (entry.isDirectory()) walk(folder, name, found);
    else if (entry.isFile()) found.push(name);
    if (found.length > MAX_FILES) {
      throw new SaralScriptError('This folder has too many files. Keep the app in a folder of its own.');
    }
  }
  return found;
}

function check(root, name) {
  try {
    parse(fs.readFileSync(path.join(root, name), 'utf8'));
  } catch (error) {
    if (!(error instanceof SaralScriptError)) throw error;
    throw new SaralScriptError(`${name} (line ${error.line}): ${error.message}`);
  }
}

// only a folder that an earlier build made may be emptied
function clear(out) {
  const stats = fs.lstatSync(out, { throwIfNoEntry: false });
  if (!stats) return;
  if (!stats.isDirectory() || !fs.existsSync(path.join(out, MARKER))) {
    throw new SaralScriptError('dist already exists and was not made by SaralScript. Move it away first.');
  }
  fs.rmSync(out, { recursive: true });
}

function serverFiles(main, switches, dependencies) {
  const start = ['saralscript', '--web-host="$APP_HOST"', ...switches, main].join(' ');
  const packageJson = {
    name: 'saralscript-app',
    private: true,
    scripts: { start },
    dependencies,
    engines: { node: '>=24' },
  };
  return {
    'package.json': `${JSON.stringify(packageJson, null, 2)}\n`,
    Dockerfile: [
      'FROM node:24-alpine',
      'WORKDIR /app',
      'COPY package.json .npmrc ./',
      'RUN npm install --omit=dev',
      'COPY . .',
      'RUN mkdir -p data uploads && chown node data uploads',
      'USER node',
      'ENV PORT=3000',
      'EXPOSE 3000',
      'CMD ["npm", "start"]',
      '',
    ].join('\n'),
    // packages must not run commands while being installed
    '.npmrc': 'ignore-scripts=true\n',
    '.dockerignore': 'node_modules\ndata\nuploads\n',
    [MARKER]: 'This folder is made by "saralscript build" and is replaced on every build.\n',
  };
}

// the packages the program uses, in exactly the versions that are installed now
function versions(root, packages) {
  return Object.fromEntries(packages.map((name) => {
    try {
      const file = path.join(root, 'node_modules', ...name.split('/'), 'package.json');
      return [name, JSON.parse(fs.readFileSync(file, 'utf8')).version];
    } catch {
      throw new SaralScriptError(`The package ${name} is not installed. Run: saralscript add ${name}`);
    }
  }));
}

function build(file, { switches = [], version, packages = [] }) {
  const source = path.resolve(file);
  const main = path.basename(source);
  // the name goes into a start command, so only plain characters are allowed
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*\.saral$/.test(main) || !fs.statSync(source, { throwIfNoEntry: false })?.isFile()) {
    throw new SaralScriptError('Give the main .saral file of your app, such as app.saral');
  }
  const root = path.dirname(source);
  const all = walk(root);
  const wanted = (name) => name.endsWith('.saral')
    || (name.startsWith('public/') && Object.hasOwn(FILE_TYPES, path.extname(name).toLowerCase()));
  const files = all.filter(wanted);
  for (const name of files) if (name.endsWith('.saral')) check(root, name);
  const dependencies = { saralscript: version, ...versions(root, packages) };

  const out = path.join(root, 'dist');
  clear(out);
  for (const name of files) {
    fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
    fs.copyFileSync(path.join(root, name), path.join(out, name));
  }
  fs.mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(serverFiles(main, switches, dependencies))) {
    fs.writeFileSync(path.join(out, name), text);
  }
  const made = new Set(['Dockerfile', 'package.json', 'package-lock.json']);
  return { out, files, skipped: all.filter((name) => !wanted(name) && !made.has(name)) };
}

module.exports = { build };
