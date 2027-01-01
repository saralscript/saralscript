'use strict';

// require('saralscript') in someone else's program, running scripts they do not trust
const test = require('node:test');
const assert = require('node:assert');
const { runScript, createInterpreter, SaralScriptError } = require('..');

test('runScript gives data in and gets the result back', () => {
  const rule = `
if data.total > 1000:
    ret data.total * 0.9
ret data.total`;
  assert.strictEqual(runScript(rule, { total: 1200 }), 1080);
  assert.strictEqual(runScript(rule, { total: 500 }), 500);
  assert.deepStrictEqual(
    runScript('names = []\nfor u in data:\n    add(names, upper(u.name))\nret { names: names, ok: true, none: null }', [{ name: 'asha' }]),
    { names: ['ASHA'], ok: true, none: null },
  );
  assert.strictEqual(runScript('x = 1'), null);
  assert.strictEqual(runScript('ret "नमस्ते " + data', 'Asha'), 'नमस्ते Asha');
  assert.strictEqual(typeof createInterpreter, 'function');
});

test('printed lines go to your function, not to the screen', () => {
  const lines = [];
  runScript('pr "a", data', 5, { output: (line) => lines.push(line) });
  assert.deepStrictEqual(lines, ['a 5']);
});

test('the script cannot change or reach your objects', () => {
  const mine = { total: 5, secret: () => 'no', nested: { list: [1] } };
  runScript('data.total = 99\nadd(data.nested.list, 2)', mine);
  assert.strictEqual(mine.total, 5);
  assert.deepStrictEqual(mine.nested.list, [1]);
  assert.throws(() => runScript('ret data.secret()', mine), /Name not found/);
  // names that are special in JavaScript are only ordinary names here
  assert.strictEqual(runScript('ret keys(data)[0]', JSON.parse('{"__proto__": 1}')), '__proto__');
  assert.throws(() => runScript('ret data.constructor', {}), /Name not found/);
  runScript('ret { __proto__: { polluted: true } }');
  assert.strictEqual({}.polluted, undefined);
});

test('nothing outside the script is available', () => {
  for (const source of [
    'read_file("x")', 'write_file("x", "y")', 'fetch("https://example.com")', 'ask_ai("x")', 'serve(3000, app)',
    'db_all("users")', 'send_email("a@b.com", "s", "t")', 'payment_link(500, "x")', 'import("a.saral")',
    'hash_password("correct horse battery")',
  ]) {
    assert.throws(() => runScript(`def app(r):\n    ret 1\n${source}`), SaralScriptError, source);
  }
});

test('a script that runs too long or too large is stopped', () => {
  assert.throws(() => runScript('while true:\n    x = 1'), /too long/);
  // few steps that each take long are stopped by the clock
  const slow = 'a = "x"\nfor i = 1 to 19:\n    a += a\nb = a + ""\nwhile true:\n    same = a == b + ""';
  const started = Date.now();
  assert.throws(() => runScript(slow, null, { limits: { milliseconds: 300, memory: 1e12, steps: 1e12, text: 1e7 } }), /too long/);
  assert.ok(Date.now() - started < 3000);
  assert.throws(() => runScript('def f():\n    ret f()\nret f()'), /too many times/);
  assert.throws(() => runScript(`ret ${'('.repeat(50_000)}1${')'.repeat(50_000)}`), SaralScriptError);
  assert.throws(() => runScript(' '.repeat(100_001)), /too long/);
  assert.throws(() => runScript('ret 1', 'x'.repeat(1_000_001)), /too large/);
  assert.throws(() => runScript('def f():\n    ret 1\nret f'), /cannot be turned into JSON/);
  // a script cannot catch a limit and carry on
  assert.throws(() => runScript('try:\n    while true:\n        x = 1\ncatch m:\n    ret "caught"'), /too long/);
});

test('mistakes are reported with their line', () => {
  assert.throws(() => runScript('x = 1\nret y'), (error) => error instanceof SaralScriptError && error.line === 2);
});
