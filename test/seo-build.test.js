'use strict';

// Routes, pages that search engines read, and "saralscript build"
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { run, folder } = require('./helpers');
const { start, visitor } = require('./helpers-web');

const cli = path.join(__dirname, '..', 'bin', 'saralscript.js');

test('routes: match_path and slug', () => {
  assert.deepStrictEqual(run(`
m = match_path("/blog/:name", "/blog/my-post/")
pr m.name
pr match_path("/blog/:name", "/blog"), match_path("/blog/:name", "/news/x"), match_path("/", "/") != null
two = match_path("/u/:user/p/:id", "/u/asha%20k/p/7")
pr two.user, two.id, match_path("/a/:b", "/a/%zz")
pr slug("  My First Post!! "), slug("नमस्ते दुनिया 2")`), [
    'my-post', 'null null true', 'asha k 7 null', 'my-first-post नमस्ते-दुनिया-2',
  ]);
});

test('blog example: what a search engine sees', async (t) => {
  const { port, logs } = await start(t, {}, 'blog');
  const crawler = visitor(port);

  const home = await crawler.get('/');
  assert.strictEqual(home.status, 200);
  assert.match(home.body, /<title>My blog<\/title>/);
  assert.match(home.body, /<meta name="description" content="Notes about/);
  assert.match(home.body, /href="\/blog\/what-is-saralscript"/);
  // the text is in the HTML itself, no script is needed to see it
  assert.ok(!home.headers['set-cookie']);

  const post = await crawler.get('/blog/what-is-saralscript');
  assert.match(post.body, /<link rel="canonical" href="https:\/\/example\.com\/blog\/what-is-saralscript">/);
  assert.match(post.body, /<script type="application\/ld\+json">\{"@context": "https:\/\/schema\.org"/);

  const map = await crawler.get('/sitemap.xml');
  assert.match(map.headers['content-type'], /application\/xml/);
  assert.match(map.body, /<loc>https:\/\/example\.com\/blog\/routes-made-simple<\/loc>/);
  const robots = await crawler.get('/robots.txt');
  assert.match(robots.headers['content-type'], /text\/plain/);
  assert.match(robots.body, /Sitemap: https:\/\/example\.com\/sitemap\.xml/);

  assert.strictEqual((await crawler.get('/blog/no-such-post')).status, 404);
  const moved = await crawler.get('/post/routes-made-simple');
  assert.strictEqual(moved.status, 301);
  assert.strictEqual(moved.headers.location, '/blog/routes-made-simple');
  assert.strictEqual((await crawler.send('HEAD', '/')).status, 200);
  assert.deepStrictEqual(logs.filter((line) => line.startsWith('Error')), []);
});

test('structured data cannot be broken out of', () => {
  const [tag] = run('pr json_ld({ headline: "</script><img src=x>" })', {});
  assert.strictEqual(tag.indexOf('</script>'), tag.length - '</script>'.length);
  assert.ok(!tag.includes('<img'));
});

test('build: makes a folder ready for a server, without secrets or data', (t) => {
  const dir = folder(t, { 'app.saral': 'pr 1\n', '.env': 'KEY=secret', 'notes.txt': 'private' });
  for (const name of ['public', 'data', 'lib']) fs.mkdirSync(path.join(dir, name));
  fs.writeFileSync(path.join(dir, 'public', 'style.css'), 'body {}');
  fs.writeFileSync(path.join(dir, 'public', '.secret'), 'x');
  fs.writeFileSync(path.join(dir, 'data', 'app.db'), 'x');
  fs.writeFileSync(path.join(dir, 'lib', 'more.saral'), 'x = 1\n');
  const build = (...args) => spawnSync(process.execPath, [cli, 'build', ...args], { encoding: 'utf8' });

  const first = build(path.join(dir, 'app.saral'), '--db', '--email');
  assert.strictEqual(first.status, 0, first.stderr);
  assert.match(first.stdout, /Not copied.*notes\.txt/);
  const listed = fs.readdirSync(path.join(dir, 'dist'), { recursive: true }).sort();
  assert.deepStrictEqual(listed, [
    '.dockerignore', '.npmrc', '.saralscript-build', 'Dockerfile', 'app.saral', 'lib', 'lib/more.saral',
    'package.json', 'public', 'public/style.css',
  ]);
  const made = JSON.parse(fs.readFileSync(path.join(dir, 'dist', 'package.json'), 'utf8'));
  assert.strictEqual(made.scripts.start, 'saralscript --web-host="$APP_HOST" --db --email app.saral');
  // building again replaces it
  assert.strictEqual(build(path.join(dir, 'app.saral')).status, 0);
});

test('build: stops at a mistake and never removes a folder it did not make', (t) => {
  const dir = folder(t, { 'app.saral': 'pr 1\n', 'bad.saral': 'if true:\npr 1\n' });
  const build = () => spawnSync(process.execPath, [cli, 'build', path.join(dir, 'app.saral')], { encoding: 'utf8' });

  assert.match(build().stderr, /bad\.saral \(line 2\)/);
  assert.ok(!fs.existsSync(path.join(dir, 'dist')));
  fs.rmSync(path.join(dir, 'bad.saral'));
  fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(dir, 'dist', 'mine.txt'), 'keep me');
  assert.match(build().stderr, /was not made by SaralScript/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'dist', 'mine.txt'), 'utf8'), 'keep me');
});
