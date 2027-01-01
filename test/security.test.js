'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createInterpreter } = require('../src/language/interpreter');
const { createFiles } = require('../src/platform/files');
const { createNet } = require('../src/platform/net');
const { createVideo } = require('../src/platform/video');
const { createAi } = require('../src/platform/ai');
const { run, folder } = require('./helpers');

const refused = { name: 'SaralScriptError' };

// outer/secret.txt must stay out of reach of a program living in outer/app
function setup(t) {
  const outer = folder(t, { 'secret.txt': 'SECRET' });
  const app = path.join(outer, 'app');
  fs.mkdirSync(path.join(app, 'data'), { recursive: true });
  fs.writeFileSync(path.join(app, '.env'), 'KEY');
  return { outer, app, files: createFiles(app) };
}

test('files work inside the folder', (t) => {
  const { files } = setup(t);
  const code = 'write_file("data/a.txt", "ok")\nprint read_file("data/a.txt"), file_exists("data/b.txt"), file_exists("no/b.txt")';
  assert.deepStrictEqual(run(code, { files }), ['ok false false']);
});

test('no way out of the folder', (t) => {
  const { files, outer } = setup(t);
  const secret = path.join(outer, 'secret.txt').replaceAll('\\', '/');
  for (const name of ['../secret.txt', 'data/../../secret.txt', secret, '.env', 'data/../.env']) {
    for (const code of [`print read_file("${name}")`, `write_file("${name}", "x")`, `print file_exists("${name}")`]) {
      assert.throws(() => run(code, { files }), refused, code);
    }
  }
  assert.strictEqual(fs.readFileSync(path.join(outer, 'secret.txt'), 'utf8'), 'SECRET');
});

test('no way out through links', { skip: process.platform === 'win32' }, (t) => {
  const { files, outer, app } = setup(t);
  fs.symlinkSync(path.join(outer, 'secret.txt'), path.join(app, 'file-link'));
  fs.symlinkSync(outer, path.join(app, 'folder-link'));
  fs.symlinkSync(path.join(outer, 'new.txt'), path.join(app, 'empty-link'));
  for (const code of [
    'read_file("file-link")',
    'write_file("file-link", "x")',
    'read_file("folder-link/secret.txt")',
    'write_file("folder-link/new.txt", "x")',
    'write_file("empty-link", "x")',
  ]) {
    assert.throws(() => run(code, { files }), refused, code);
  }
  assert.strictEqual(fs.existsSync(path.join(outer, 'new.txt')), false);
});

test('a program cannot write code for itself to run', (t) => {
  const { files, app } = setup(t);
  for (const name of ['evil.saral', 'EVIL.SARAL', 'data/x.saral', 'evil.saral.', 'evil.saral ']) {
    assert.throws(() => run(`write_file("${name}", "print 1")`, { files }), { message: /cannot write \.saral/ }, name);
  }
  assert.deepStrictEqual(fs.readdirSync(app).sort(), ['.env', 'data']);
});

test('runaway programs are stopped', () => {
  const attacks = [
    'while true {}',
    'for i = 1 to 1000000000 {}',
    'let s = "aaaaaaaaaa"\nwhile true { s = s + s }',
    'let a = []\nwhile true { push(a, 1) }',
    'let a = [1]\nfor i = 1 to 60 { a = [a, a] }\nprint a',
    'let a = [1]\nfor i = 1 to 100000 { a = [a] }\nprint a',
    'let s = "a"\nfor i = 1 to 19 { s = s + s }\nlet a = []\nwhile true { push(a, s + "x") }',
    'function f() { f() }\nf()',
    'while true { try { while true {} } catch e {} }',
    'function f() { try { f() } catch e { f() } }\nf()',
    'let a = []\nwhile true { try { push(a, 1) } catch e {} }',
  ];
  for (const code of attacks) {
    assert.throws(() => run(code), { name: 'SaralScriptError', fatal: true }, code);
  }
});

test('file writes are limited', () => {
  assert.throws(
    () => run('for i = 1 to 1000 { write_file("a", i) }', { files: { write: () => {} } }),
    { message: /Too many file writes/ },
  );
});

test('no way into JavaScript', () => {
  for (const name of ['process', 'require', 'eval', 'globalThis', 'constructor', '__proto__']) {
    assert.throws(() => run(`print ${name}`), refused, name);
  }
  assert.throws(() => run('let d = {}\nprint d.constructor'), { message: /not found/ });
  assert.deepStrictEqual(run('let d = {}\nd.__proto__ = 1\nprint d, contains(d, "toString")'), ['{__proto__: 1} false']);
  run('let d = parse_json("{\\"__proto__\\": {\\"polluted\\": 1}}")\nprint d');
  assert.strictEqual({}.polluted, undefined);
});

test('files, internet, website, video and AI are off by default', () => {
  const cases = [
    ['read_file("a")', /not available/],
    ['fetch("https://example.com")', /--net/],
    ['function h(r) {}\nserve(3000, h)', /--web/],
    ['video_audio("a.mp4", "a.mp3")', /--video/],
    ['ask_ai("hi")', /--ai/],
  ];
  for (const [code, message] of cases) {
    assert.throws(() => createInterpreter().run(code), { message }, code);
  }
});

test('internet: only allowed https sites', () => {
  const calls = [];
  const net = createNet(['api.example.com'], {
    run: (command, args) => {
      calls.push(args[1]);
      return { status: 0, stdout: 'answer', stderr: '' };
    },
  });
  assert.deepStrictEqual(run('print fetch("https://api.example.com/x?q=1")', { net }), ['answer']);
  for (const url of [
    'http://api.example.com/', 'https://evil.com/', 'https://api.example.com.evil.com/',
    'https://api.example.com@evil.com/', 'https://evil.com@api.example.com/',
    'https://api.example.com:8443/', 'file:///etc/passwd', 'https://127.0.0.1/', 'nonsense',
  ]) {
    assert.throws(() => run(`fetch("${url}")`, { net }), refused, url);
  }
  assert.deepStrictEqual(calls, ['https://api.example.com/x?q=1']);
});

test('AI: the question goes on stdin and the calls are limited', () => {
  const calls = [];
  const ai = createAi({
    run: (command, args, options) => {
      calls.push({ args, input: options.input });
      return { status: 0, stdout: 'an answer', stderr: '' };
    },
  });
  assert.deepStrictEqual(run('print ask_ai("what is 2+2?")', { ai }), ['an answer']);
  assert.strictEqual(calls[0].input, 'what is 2+2?');
  assert.strictEqual(calls[0].args.length, 1);

  const interpreter = createInterpreter({ ai, output: () => {}, limits: { aiCalls: 3 } });
  interpreter.run('for i = 1 to 2 { ask_ai("x") }');
  assert.throws(() => interpreter.run('for i = 1 to 2 { ask_ai("x") }'), { message: /Too many AI/ });
  assert.throws(() => run('ask_ai("   ")', { ai }), { message: /empty/ });
});

test('AI: a failure is reported and can be caught', () => {
  const ai = createAi({ run: () => ({ status: 2, stdout: '', stderr: 'the API key is wrong' }) });
  assert.deepStrictEqual(
    run('try { ask_ai("x") } catch e { print e }', { ai }),
    ['The AI request failed: the API key is wrong'],
  );
});

test('video: a safe FFmpeg command', (t) => {
  const dir = folder(t, { 'in.mp4': 'x', '-i.mp4': 'x' });
  const calls = [];
  const files = createFiles(dir);
  const video = createVideo(files, {
    run: (command, args) => {
      calls.push([command, ...args]);
      return { status: 0 };
    },
  });
  run('video_cut("in.mp4", "out.mp4", 2, 5)\nvideo_resize("in.mp4", "small.mp4", 640)\nvideo_audio("-i.mp4", "a.mp3")', { files, video });

  const real = fs.realpathSync(dir);
  assert.deepStrictEqual(calls[0], [
    'ffmpeg', '-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file',
    '-f', 'mov', '-ss', '2', '-i', `file:${path.join(real, 'in.mp4')}`, '-t', '5',
    `file:${path.join(real, 'out.mp4')}`,
  ]);
  assert.ok(calls[1].includes('scale=640:-2'));
  assert.ok(calls[2].includes(`file:${path.join(real, '-i.mp4')}`));

  for (const code of [
    'video_audio("../in.mp4", "a.mp3")',
    'video_audio("in.mp4", "../a.mp3")',
    'video_audio("in.mp4", "a.sh")',
    'video_audio("list.m3u8", "a.mp3")',
    'video_cut("in.mp4", "in.mp4", 0, 1)',
    'video_cut("no.mp4", "o.mp4", 0, 1)',
    'video_cut("in.mp4", "o.mp4", -1, 1)',
    'video_resize("in.mp4", "o.mp4", 1.5)',
  ]) {
    assert.throws(() => run(code, { files, video }), refused, code);
  }
  assert.strictEqual(calls.length, 3);
});

test('video: a clear message without FFmpeg', (t) => {
  const files = createFiles(folder(t, { 'in.mp4': 'x' }));
  const video = createVideo(files, { run: () => ({ error: { code: 'ENOENT' }, status: null }) });
  assert.throws(() => run('video_audio("in.mp4", "a.mp3")', { files, video }), { message: /not installed/ });
});
