'use strict';

// Passwords, uploads, WebSocket, email and payments
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const passwords = require('../src/security/passwords');
const { createEmail } = require('../src/platform/email');
const { createPayments } = require('../src/platform/payments');
const { createUploads } = require('../src/platform/uploads');
const { run, folder } = require('./helpers');
const { start, visitor } = require('./helpers-web');

const password = 'correct horse battery';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

test('weak passwords are refused', () => {
  const weak = [
    'short', 'password123', 'Password@12345', 'qwertyuiop', '1234567890', '0987654321', 'aaaaaaaaaaaa',
    'abababababab', 'passwordpassword', 'iloveyou2024', '4829103756', 'x'.repeat(201),
  ];
  for (const text of weak) assert.ok(passwords.problem(text), text);
  for (const text of [password, 'meri-billi-7-doodh-piti', 'Tr0ub4dor&horse']) {
    assert.strictEqual(passwords.problem(text), null, text);
  }
  assert.throws(() => run('hash_password("password123")'), /Weak password/);
  assert.throws(() => run('check_password("x", "scrypt$99999999$8$1$a$b")'), /needs a value from hash_password/);
  assert.deepStrictEqual(run(`print check_password("${password}", null)`), ['false']);
});

test('wrong tries lock one visitor out, not the real user', async (t) => {
  const { port } = await start(t, { host: 'app.example.com' });
  const site = () => visitor(port, 'app.example.com', 'https');
  await site().form('/signup', { name: 'asha', password }, { 'x-forwarded-for': '203.0.113.1' });

  const login = (ip, value) => site().form('/login', { name: 'asha', password: value }, { 'x-forwarded-for': ip });
  for (let i = 0; i < 10; i++) assert.strictEqual((await login('198.51.100.9', `wrong guess ${i}`)).status, 401);
  assert.strictEqual((await login('198.51.100.9', password)).status, 401);
  // a made up first address does not help: the proxy's own entry is the last one
  assert.strictEqual((await login('1.2.3.4, 198.51.100.9', password)).status, 401);
  assert.strictEqual((await login('203.0.113.1', password)).status, 303);
});

test('changing the password logs out the other browsers', async (t) => {
  const { port } = await start(t);
  const phone = visitor(port);
  const laptop = visitor(port);
  await phone.form('/signup', { name: 'asha', password });
  await laptop.form('/login', { name: 'asha', password });

  const next = 'nayi lambi password 42';
  assert.strictEqual((await laptop.form('/password', { current: 'wrong one here', new: next })).status, 401);
  assert.strictEqual((await laptop.form('/password', { current: password, new: 'password123' })).status, 400);
  assert.strictEqual((await phone.get('/api/todos')).status, 200);

  const before = laptop.cookie;
  assert.strictEqual((await laptop.form('/password', { current: password, new: next })).status, 303);
  assert.notStrictEqual(laptop.cookie, before);
  assert.strictEqual((await laptop.get('/api/todos')).status, 200);
  assert.strictEqual((await phone.get('/api/todos')).status, 401);
  assert.strictEqual((await phone.form('/login', { name: 'asha', password })).status, 401);
  assert.strictEqual((await phone.form('/login', { name: 'asha', password: next })).status, 303);
});

test('uploads: pictures are kept under random names, dangerous files are refused', async (t) => {
  const { dir, port, logs } = await start(t, {}, 'chat');
  const user = visitor(port);
  await user.form('/join', { name: 'asha' });
  const stored = () => (fs.existsSync(path.join(dir, 'uploads')) ? fs.readdirSync(path.join(dir, 'uploads')) : []);

  assert.strictEqual((await user.upload('/photo', 'photo', '../../cat.png', PNG)).status, 303);
  const [name] = stored();
  assert.match(name, /^[0-9a-f]{32}\.png$/);

  const picture = await user.get(`/photo?file=${name}`);
  assert.strictEqual(picture.headers['content-type'], 'image/png');
  assert.match(picture.headers['content-security-policy'], /sandbox/);
  assert.strictEqual(picture.headers['x-content-type-options'], 'nosniff');

  // a page or a script, and a page that only calls itself a picture
  for (const file of ['evil.html', 'evil.svg', 'evil.js', 'evil.saral']) {
    await user.upload('/photo', 'photo', file, '<script>alert(1)</script>');
  }
  assert.strictEqual((await user.upload('/photo', 'photo', 'evil.png', '<script>alert(1)</script>')).status, 400);
  assert.deepStrictEqual(stored(), [name]);
  assert.strictEqual((await user.upload('/photo', 'photo', 'big.png', Buffer.alloc(10_100_000))).status, 413);

  // only files that were uploaded can be sent back
  for (const file of ['../secret.txt', '..%2fsecret.txt', 'secret.txt']) {
    const answer = await user.get(`/photo?file=${file}`);
    assert.ok(!answer.body.includes('top secret'), file);
  }
  // a visitor who has not joined cannot upload
  await visitor(port).upload('/photo', 'photo', 'x.png', PNG);
  assert.deepStrictEqual(stored(), [name]);
  assert.deepStrictEqual(logs.filter((line) => line.startsWith('Error')), []);
  assert.ok(logs.length >= 1);
});

test('uploads: files that are not pictures are downloaded, not shown', (t) => {
  const uploads = createUploads(folder(t));
  const saved = uploads.save(Buffer.from('a,b'), 'list.csv');
  assert.strictEqual(uploads.read(saved).image, false);
  assert.strictEqual(uploads.read('../x.csv'), null);
  assert.strictEqual(uploads.remove('../x.csv'), false);
  assert.strictEqual(uploads.remove(saved), true);
});

// Opens a WebSocket and collects what arrives
function socket(port, { origin = `http://localhost:${port}`, cookie = '' } = {}) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`, { headers: { origin, cookie } });
  const messages = [];
  const opened = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', () => reject(new Error('refused')));
  });
  const closed = new Promise((resolve) => ws.addEventListener('close', (event) => resolve(event.code)));
  ws.addEventListener('message', (event) => messages.push(JSON.parse(event.data)));
  return { ws, messages, opened, closed };
}
const until = async (check) => {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((resolve) => { setTimeout(resolve, 10); });
  assert.ok(check(), 'nothing arrived in time');
};

test('WebSocket: signed in visitors chat, other websites and big messages are refused', async (t) => {
  const { port, logs } = await start(t, {}, 'chat');
  const asha = visitor(port);
  const bala = visitor(port);
  await asha.form('/join', { name: 'asha' });
  await bala.form('/join', { name: 'bala' });

  await assert.rejects(socket(port, { origin: 'https://evil.com', cookie: asha.cookie }).opened, /refused/);

  const one = socket(port, { cookie: asha.cookie });
  const two = socket(port, { cookie: bala.cookie });
  const stranger = socket(port);
  await Promise.all([one.opened, two.opened, stranger.opened]);

  stranger.ws.send('let me in');
  one.ws.send('<b>namaste</b>');
  await until(() => two.messages.length === 1);
  assert.deepStrictEqual(two.messages[0], { from: 'asha', text: '<b>namaste</b>', id: 1 });
  assert.strictEqual(stranger.messages.length, 0);
  assert.match((await bala.get('/')).body, /&lt;b&gt;namaste&lt;\/b&gt;/);

  two.ws.send('x'.repeat(20_000));
  assert.strictEqual(await two.closed, 1009);

  // too many messages at once
  for (let i = 0; i < 40; i++) stranger.ws.send('spam');
  assert.strictEqual(await stranger.closed, 1008);

  // a changed session closes the connections opened with the old one
  await asha.form('/join', { name: 'someone else' });
  assert.strictEqual(await one.closed, 1008);
  assert.deepStrictEqual(logs.filter((line) => line.startsWith('Error')), []);
});

test('email and payments send the right request and keep keys private', () => {
  const calls = [];
  const answer = (data) => (command, args, options) => {
    calls.push({ args, request: JSON.parse(options.input) });
    return { status: 0, stdout: JSON.stringify(data) };
  };
  const env = {
    RESEND_API_KEY: 're_test', SARALSCRIPT_EMAIL_FROM: 'app@example.com',
    RAZORPAY_KEY_ID: 'rzp_test_abc', RAZORPAY_KEY_SECRET: 'shh',
  };
  const email = createEmail({ env, run: answer({ id: 'email-1' }) });
  const link = { id: 'plink_abc123', short_url: 'https://rzp.io/i/x', status: 'created', amount: 5000, amount_paid: 0 };
  const payments = createPayments({ env, run: answer(link) });

  assert.deepStrictEqual(run(`
print send_email("asha@example.com", "Hello", "Namaste")
let link = payment_link(5000, "Order 1")
print link.url, link.paid
print payment_status(link.id).status`, { email, payments }), ['email-1', 'https://rzp.io/i/x false', 'created']);

  const [mail, create, status] = calls;
  assert.strictEqual(mail.request.url, 'https://api.resend.com/emails');
  assert.deepStrictEqual(JSON.parse(mail.request.body).to, ['asha@example.com']);
  assert.strictEqual(create.request.url, 'https://api.razorpay.com/v1/payment_links');
  assert.deepStrictEqual(JSON.parse(create.request.body), { amount: 5000, currency: 'INR', description: 'Order 1' });
  assert.strictEqual(status.request.url, 'https://api.razorpay.com/v1/payment_links/plink_abc123');
  // keys never appear on the command line, where other users of the computer could see them
  assert.ok(calls.every(({ args }) => !/re_test|shh/.test(args.join(' '))));

  assert.throws(() => run('send_email("a@b.com, c@d.com", "s", "t")', { email }), /one email address/);
  assert.throws(() => run('send_email("a@b.com", "s\\nBcc: x@y.com", "t")', { email }), /one line/);
  assert.throws(() => run('for i = 1 to 4 {\n send_email("a@b.com", "s", "t")\n }', { email }), /Too many emails/);
  assert.throws(() => run('payment_link(50, "x")', { payments }), /paise/);
  assert.throws(() => run('payment_status("../orders")', { payments }), /not a payment link id/);
  assert.throws(() => run('send_email("a@b.com", "s", "t")'), /Email is off/);
  assert.throws(() => run('payment_link(500, "x")'), /Payments are off/);

  const live = createPayments({ env: { ...env, RAZORPAY_KEY_ID: 'rzp_live_abc' }, run: answer(link) });
  assert.throws(() => run('payment_link(500, "x")', { payments: live }), /--payments=live/);
});

test('a failed email does not show the provider\'s answer to the program', () => {
  const logs = [];
  const email = createEmail({
    env: { RESEND_API_KEY: 'k', SARALSCRIPT_EMAIL_FROM: 'a@b.com' },
    run: () => ({ status: 2, stderr: 'HTTP 401 {"secret detail"}' }),
    log: (line) => logs.push(line),
  });
  const out = run('try {\n send_email("a@b.com", "s", "t")\n } catch message {\n print message\n }', { email });
  assert.ok(!out.join().includes('secret detail'));
  assert.match(logs.join(), /secret detail/);
});
