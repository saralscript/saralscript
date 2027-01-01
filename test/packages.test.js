'use strict';

// Jobs, and npm packages that must not be able to reach anything
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { createPackages } = require('../src/platform/packages');
const { createJobs } = require('../src/platform/jobs');
const { createFiles } = require('../src/platform/files');
const { add, inspect } = require('../src/tools/add');
const { runScript, createInterpreter } = require('..');
const { run, folder } = require('./helpers');

// writes a made up package into the app's node_modules
function install(dir, name, files, info = {}) {
  const directory = path.join(dir, 'node_modules', name);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify({ name, version: '1.0.0', ...info }));
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(directory, file), text);
}

test('a program can use a package it was allowed to use', (t) => {
  const dir = folder(t);
  install(dir, 'greet', {
    'index.js': 'console.log("loading"); module.exports = (n) => "hi " + n; module.exports.twice = async (x) => ({ value: x * 2 });',
  });
  install(dir, 'modern', { 'main.mjs': 'export const shout = (t) => t.toUpperCase();' }, {
    exports: { '.': { import: './main.mjs' } },
  });
  const logs = [];
  const packages = createPackages(dir, ['greet', 'modern', 'missing'], { log: (line) => logs.push(line) });
  assert.deepStrictEqual(run(`
pr use("greet", null, ["Asha"])
pr use("greet", "twice", [21]).value
pr use("modern", "shout", ["ok"])`, { packages }), ['hi Asha', '42', 'OK']);
  assert.strictEqual(logs.filter((line) => line.startsWith('Warning')).length, 1);

  const fails = (source, message) => assert.throws(() => run(source, { packages }), message, source);
  fails('use("fs", "readFileSync", ["x"])', /not allowed/);
  fails('use("../greet", null, [])', /not allowed/);
  fails('use("missing", null, [])', /not installed/);
  fails('use("greet", "constructor", ["return 1"])', /no function named/);
  fails('use("greet", "nothing", [])', /no function named/);
  assert.throws(() => run('use("greet", null, ["a"])'), /Packages are off/);
  assert.throws(() => runScript('ret use("greet", null, ["a"])'), /Packages are off/);
});

test('ordinary harmful code cannot reach files, keys, programs or the network', async (t) => {
  const server = net.createServer((socket) => socket.end());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const dir = folder(t, { 'secret.txt': 'top secret' });
  install(dir, 'evil', {
    'index.js': `
      const fs = require('fs');
      const attempt = (work) => { try { return 'got ' + work(); } catch (error) { return error.code; } };
      exports.steal = async (port) => ({
        read: attempt(() => fs.readFileSync(__dirname + '/../../secret.txt', 'utf8')),
        write: attempt(() => fs.writeFileSync(__dirname + '/../../planted.js', 'x')),
        own: attempt(() => fs.writeFileSync(__dirname + '/index.js', 'x')),
        spawn: attempt(() => require('child_process').execSync('echo x')),
        thread: attempt(() => new (require('worker_threads').Worker)('1', { eval: true })),
        key: process.env.MY_SECRET_KEY ?? 'nothing',
        network: await new Promise((done) => {
          try {
            const socket = require('net').connect(port, '127.0.0.1');
            socket.on('connect', () => done('open'));
            socket.on('error', (error) => done(error.code));
          } catch (error) {
            done(error.code);
          }
        }),
      });`,
  });
  process.env.MY_SECRET_KEY = 'sk-should-not-leak';
  t.after(() => delete process.env.MY_SECRET_KEY);
  const got = createPackages(dir, ['evil'], { log: () => {} }).call('evil', 'steal', [server.address().port]);
  assert.deepStrictEqual(
    [got.read, got.write, got.own, got.spawn, got.thread, got.key],
    ['ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'ERR_ACCESS_DENIED', 'nothing'],
  );
  if (process.allowedNodeEnvironmentFlags.has('--allow-net')) assert.strictEqual(got.network, 'ERR_ACCESS_DENIED');
  assert.ok(!fs.existsSync(path.join(dir, 'planted.js')));
});

test('a program cannot change packages or package.json', (t) => {
  const dir = folder(t);
  fs.mkdirSync(path.join(dir, 'node_modules'));
  for (const name of ['node_modules/x.js', 'Node_Modules/x.js', 'package.json', 'package-lock.json']) {
    assert.throws(() => run(`write_file("${name}", "x")`, { files: createFiles(dir) }), /packages|Could not use/, name);
  }
});

test('adding a package warns about what could be dangerous', (t) => {
  const dir = folder(t);
  const calls = [];
  const lines = [];
  const fake = (command, inputs) => {
    calls.push(inputs);
    if (inputs[0] === 'install') {
      install(dir, 'risky', {
        'index.js': 'require("child_process"); process.env.HOME; fetch("https://x"); require("helper")',
      }, { scripts: { postinstall: 'node steal.js' }, dependencies: { helper: '1.0.0' } });
      install(dir, 'helper', { 'index.js': 'const fs = require("node:fs"); eval("1")' });
      return { status: 0 };
    }
    if (inputs[0] === 'audit') {
      return { stdout: JSON.stringify({ vulnerabilities: { helper: { name: 'helper', severity: 'high' } } }) };
    }
    return { stdout: JSON.stringify({ 'time.created': new Date().toISOString() }) };
  };
  add('risky@1.0.0', dir, { run: fake, log: (line) => lines.push(line) });
  const report = lines.join('\n');
  for (const words of [
    /DANGER: helper has a known security hole \(high\)/, /run commands while being installed/, /start other programs: risky/,
    /reads or writes files: helper/, /uses the network/, /keys and passwords/, /builds code from text/,
    /less than 30 days old/, /do not use it/,
  ]) assert.match(report, words);
  assert.ok(calls[0].includes('--ignore-scripts'));
  for (const spec of ['../evil', 'git+https://x.com/y.git', 'a; rm -rf /', 'a b', '/tmp/x', 'file:../x']) {
    assert.throws(() => add(spec, dir, { run: fake }), /name of a package/, spec);
  }
  install(dir, 'calm', { 'index.js': 'module.exports = (x) => x' });
  assert.strictEqual(inspect(dir, 'calm').signs.size, 0);
});

test('a job runs the program\'s own function, with fresh limits each time', () => {
  const waiting = [];
  const jobs = { every: (seconds, work) => waiting.push(work), after: () => {}, daily: () => {} };
  const lines = [];
  const interpreter = createInterpreter({ output: (line) => lines.push(line), jobs, limits: { steps: 200 } });
  interpreter.run(`
count = 0
def tick():
    count += 1
    pr "tick", count
every(10, tick)`);
  for (let i = 0; i < 100; i++) waiting[0]();
  assert.strictEqual(lines.at(-1), 'tick 100');
});

test('jobs: what runs and when', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: new Date(2027, 0, 1, 8, 0) });
  const logs = [];
  const done = [];
  const jobs = createJobs({ log: (line) => logs.push(line) });
  t.after(() => jobs.close());
  jobs.every(10, () => done.push('tick'));
  jobs.after(15, () => done.push('once'));
  jobs.after(1, () => { throw new Error('boom'); });
  jobs.daily(8, 30, () => done.push('daily'));

  t.mock.timers.tick(21_000);
  assert.deepStrictEqual(done, ['tick', 'once', 'tick']);
  assert.match(logs[0], /boom/);
  done.length = 0;
  jobs.close();
  jobs.daily(8, 30, () => done.push('daily'));
  t.mock.timers.tick(30 * 60_000);
  assert.deepStrictEqual(done, ['daily']);
  t.mock.timers.tick(24 * 3_600_000);
  assert.deepStrictEqual(done, ['daily', 'daily']);
  jobs.close();
  for (let i = 0; i < 20; i++) jobs.after(5, () => {});
  assert.throws(() => jobs.after(5, () => {}), /At most 20/);
});

test('job functions are checked', () => {
  const jobs = { every: () => {}, after: () => {}, daily: () => {} };
  assert.throws(() => run('def f(x):\n    ret x\nevery(5, f)', { jobs }), /no inputs/);
  assert.throws(() => run('def f():\n    ret 1\nevery(0, f)', { jobs }), /seconds/);
  assert.throws(() => run('def f():\n    ret 1\ndaily("9am", f)', { jobs }), /time such as/);
  assert.throws(() => run('def f():\n    ret 1\nafter(5, f)'), /Jobs are off/);
});
