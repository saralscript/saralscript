'use strict';

// Short forms and Python style blocks
const test = require('node:test');
const assert = require('node:assert');
const { run } = require('./helpers');

test('short keywords, "x = 1" without let, and "+="', () => {
  assert.deepStrictEqual(run(`
fn double(x) { ret x * 2 }
def half(x) { ret x / 2 }
total = 0
for i = 1 to 4 { total += i }
pr total, double(total), half(total)
items = [1]
items[0] += 5
card = { name: "a" }
card.name += "sha"
total -= 4
total *= 3
total /= 2
pr items[0], card.name, total`), ['10 20 5', '6 asha 9']);
  assert.throws(() => run('x += 1'), /Nothing is named 'x'/);
});

test('inside a function, "=" updates variables but does not replace outer functions', () => {
  assert.deepStrictEqual(run(`
hits = 0
def line(x):
    ret "line " + x
def handle():
    hits += 1
    line = "mine"
    ret line
pr handle(), line(hits)`), ['mine line 1']);
});

test('indented blocks work like braces', () => {
  const lines = run(`
def grade(n):
    if n >= 90:
        ret "A"
    elif n >= 50:
        ret "B"
    else:
        ret "C"

for n in [95, 60, 10]:
    # a comment at any indentation
  # is ignored
    pr grade(n)

i = 0
while i < 2:
    i += 1
    inside = i
pr inside

try:
    throw "oops"
catch message:
    pr "caught", message

list = [
  1,
    2,
]
if len(list) == 2 and
        true:
    data = {
  a: 1,
    }
    pr data.a`);
  assert.deepStrictEqual(lines, ['A', 'B', 'C', '2', 'caught oops', '1']);
});

test('braces and indentation can be mixed', () => {
  assert.deepStrictEqual(run(`
fn f(n) {
  if n > 0:
    ret "plus"
  ret "other"
}
if true:
    for x in [1, -1] {
        pr f(x)
    }
pr "end"`), ['plus', 'other', 'end']);
});

test('wrong indentation is reported, not guessed', () => {
  assert.throws(() => run('if true:\npr 1'), /indented line/);
  assert.throws(() => run('if true:'), /indented line/);
  assert.throws(() => run('if true:\n    pr 1\n  pr 2'), /not indented like/);
  assert.throws(() => run('if true:\n    pr 1\n        pr 2'), /not indented like/);
  assert.throws(() => run('if true\n    pr 1'), /':' at the end of the line/);
});

test('short words cannot silently clash with names', () => {
  for (const source of ['pr = 1', 'let fn = 1', 'def += 2', 'x = ret', 'for elif in [1] { }', 'fn pr() { }']) {
    assert.throws(() => run(source), /cannot be used as a name/, source);
  }
  // they are still fine as names inside data
  assert.deepStrictEqual(run('o = { pr: 1, def: 2 }\npr o.pr, o.def, o["pr"], "fn"'), ['1 2 1 fn']);
});

test('short function names work, and a program\'s own names come first', () => {
  assert.deepStrictEqual(run(`
l = []
add(l, 1)
pr has(l, 1), str(5) + str(5), num("4") + 1, json({ a: 1 })`), ['true 55 5 {"a": 1}']);
  assert.deepStrictEqual(run(`
count = 0
count += 1
def get(x):
    ret "mine " + x
all = "also mine"
pr count, get("one"), all`), ['1 mine one also mine']);
});
