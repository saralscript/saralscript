'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createFiles } = require('../src/platform/files');
const { run, folder } = require('./helpers');

test('math order and text joining', () => {
  assert.deepStrictEqual(run('print 2 + 3 * 4, (2 + 3) * 4\nprint "a" + 1'), ['14 20', 'a1']);
});

test('if / else if / else', () => {
  const code = `
    function check(n) {
      if n > 0 { return "plus" } else if n < 0 { return "minus" } else { return "zero" }
    }
    print check(1), check(-1), check(0)
  `;
  assert.deepStrictEqual(run(code), ['plus minus zero']);
});

test('while with break and continue', () => {
  const code = `
    let i = 0
    while true {
      i = i + 1
      if i == 2 { continue }
      if i == 4 { break }
      print i
    }
  `;
  assert.deepStrictEqual(run(code), ['1', '3']);
});

test('for: range, list and text', () => {
  const code = `
    for i = 1 to 3 { print i }
    for i = 3 to 1 { print "never" }
    let a = [7, 8]
    for x in a { push(a, x) }
    print a
    for c in "hi" { print c }
    let to = 1
    let in = 2
    for i = to to in { print i }
  `;
  assert.deepStrictEqual(run(code), ['1', '2', '3', '[7, 8, 7, 8]', 'h', 'i', '1', '2']);
});

test('functions remember their variables', () => {
  const code = `
    function counter() {
      let n = 0
      function tick() {
        n = n + 1
        return n
      }
      return tick
    }
    let c = counter()
    c()
    print c()
  `;
  assert.deepStrictEqual(run(code), ['2']);
});

test('a ( or - on a new line starts a new statement', () => {
  assert.deepStrictEqual(run('let a = 5\n-a\n(a)\nprint a'), ['5']);
});

test('objects', () => {
  const code = `
    let u = {
      name: "Asha",
      "full name": "Asha K",
    }
    u.age = 20
    u["age"] = u.age + 1
    print u.name, u["full name"], u.age, len(u)
    for k in u { print k }
    print contains(u, "name"), remove(u, "name"), contains(u, "name")
    print keys(u)
    let nested = { list: [{ x: 1 }] }
    nested.list[0].x = 5
    print nested
  `;
  assert.deepStrictEqual(run(code), [
    'Asha Asha K 21 3', 'name', 'full name', 'age', 'true Asha false',
    '[full name, age]', '{list: [{x: 5}]}',
  ]);
});

test('lists and text', () => {
  const code = `
    let parts = split("a,b,c", ",")
    print parts, join(parts, "-")
    print remove(parts, 1), parts
    print trim("  hi  "), replace("a.a", ".", "+"), upper("ab"), lower("AB")
    print contains("hello", "ell"), contains([1, 2], 2)
    let a = [1, 2]
    a[0] = 10
    push(a, a)
    print a
  `;
  assert.deepStrictEqual(run(code), [
    '[a, b, c] a-b-c', 'b [a, c]', 'hi a+a AB ab', 'true true', '[10, 2, [...]]',
  ]);
});

test('safe HTML', () => {
  const code = `
    print escape_html("<b a='1'>&\\"</b>")
    print html("<p>{name} {name}</p><style>b { color: red }</style>", { name: "<script>" })
  `;
  assert.deepStrictEqual(run(code), [
    '&lt;b a=&#39;1&#39;&gt;&amp;&quot;&lt;/b&gt;',
    '<p>&lt;script&gt; &lt;script&gt;</p><style>b { color: red }</style>',
  ]);
});

test('JSON', () => {
  const code = `
    let d = parse_json("{\\"a\\": [1, true, null, \\"x\\"]}")
    print d.a
    print to_json(d)
  `;
  assert.deepStrictEqual(run(code), ['[1, true, null, x]', '{"a": [1, true, null, "x"]}']);
  assert.throws(() => run('parse_json("{oops")'), { message: /not valid JSON/ });
  assert.throws(() => run('let a = []\npush(a, a)\nto_json(a)'), { name: 'SaralScriptError' });
});

test('input, number and random', () => {
  assert.deepStrictEqual(run('print number(input("age? ")) + 1', { input: () => '20' }), ['21']);
  const code = `
    for i = 1 to 500 {
      let n = random(1, 3)
      if n < 1 or n > 3 or n % 1 != 0 { print "outside", n }
    }
    print random(5, 5)
  `;
  assert.deepStrictEqual(run(code), ['5']);
});

test('try / catch / throw', () => {
  const code = `
    try { print 1 / 0 } catch e { print "caught:", e }
    try { throw "bad" } catch e { print e }
    function f() {
      for i = 1 to 3 {
        try {
          if i == 2 { break }
        } catch e { print e }
      }
      try { return "returned" } catch e { print e }
    }
    print f()
  `;
  assert.deepStrictEqual(run(code), ['caught: Cannot divide by zero', 'bad', 'returned']);
});

test('import another file', (t) => {
  const dir = folder(t, {
    'math.saral': 'let count = 0\nfunction add(a, b) { return a + b }\nprint "loaded"',
    'a.saral': 'let b = import("b.saral")',
    'b.saral': 'let a = import("a.saral")',
    'broken.saral': 'let x = \n',
  });
  const options = { files: createFiles(dir) };
  assert.deepStrictEqual(
    run('let m = import("math.saral")\nlet again = import("./math.saral")\nprint m.add(2, 3), m == again', options),
    ['loaded', '5 true'],
  );
  assert.throws(() => run('import("a.saral")', options), { message: /import each other/ });
  assert.throws(() => run('import("broken.saral")', options), { message: /broken\.saral \(line/ });
  assert.throws(() => run('import("../x.saral")', options), { message: /own folder/ });
  assert.throws(() => run('import("x.txt")', options), { message: /\.saral file/ });
});

test('errors carry a clear message and line number', () => {
  const cases = [
    ['print x', /Nothing is named/],
    ['print 1 / 0', /divide by zero/],
    ['x += 1', /Nothing is named/],
    ['len += 1', /Nothing is named/],
    ['break', /inside a loop/],
    ['return 1', /inside a function/],
    ['print [1][5]', /outside the list/],
    ['print "abc', /closing/],
    ['print 1 print 2', /new line/],
    ['print number("")', /not a number/],
    ['for i = 1 5 {}', /'to'/],
    ['for i = 1 to 2.5 {}', /whole numbers/],
    ['random(5, 1)', /two whole numbers/],
  ];
  for (const [code, message] of cases) {
    assert.throws(() => run(code), { name: 'SaralScriptError', message }, code);
  }
  assert.throws(() => run('print 1\nprint y'), { line: 2 });
});
