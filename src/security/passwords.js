'use strict';

const crypto = require('node:crypto');

const MIN_LENGTH = 10;
const MAX_LENGTH = 200;

// scrypt settings recommended by OWASP: 32 MB of memory for each guess
const COST = { N: 32_768, r: 8, p: 3 };
const MEMORY = 128 * 1024 * 1024;

const SEQUENCES = ['01234567890123456789', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm']
  .flatMap((text) => [text, [...text].reverse().join('')]);

// words that stay weak even with numbers or signs added
const WORDS = new Set([
  'password', 'passw0rd', 'p@ssword', 'p@ssw0rd', 'qwerty', 'qwertyuiop', 'welcome', 'iloveyou',
  'admin', 'administrator', 'letmein', 'sunshine', 'princess', 'football', 'cricket', 'india',
  'monkey', 'dragon', 'superman', 'trustno', 'saralscript', 'changeme', 'secret',
]);

// Says what is wrong with a new password, or null if it will do
function problem(password) {
  if (password.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters`;
  if (password.length > MAX_LENGTH) return `Use at most ${MAX_LENGTH} characters`;
  const lower = password.toLowerCase();
  if (new Set(lower).size < 5) return 'Use more different characters';
  if (SEQUENCES.some((sequence) => sequence.includes(lower))) return 'This is a simple sequence, choose something else';
  const word = lower.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (WORDS.has(word) || /^(.+)\1+$/.test(lower)) return 'This password is too common';
  if (!word && password.length < 14) return 'Numbers and signs alone need 14 characters';
  return null;
}

const derive = (password, salt, cost) => crypto.scryptSync(password, salt, 32, { ...cost, maxmem: MEMORY });

function hash(password) {
  const salt = crypto.randomBytes(16);
  const key = derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

// the parts of a saved value, or null if it was not made by hash()
function parse(saved) {
  if (typeof saved !== 'string') return null;
  const [kind, N, r, p, salt, key, extra] = saved.split('$');
  const cost = { N: Number(N), r: Number(r), p: Number(p) };
  // limits keep a made up value from using all the memory
  const safe = [16_384, 32_768, 65_536].includes(cost.N) && cost.r === 8 && cost.p >= 1 && cost.p <= 5;
  if (kind !== 'scrypt' || !safe || !salt || !key || extra !== undefined) return null;
  return { cost, salt: Buffer.from(salt, 'base64url'), key: Buffer.from(key, 'base64url') };
}

function verify(password, { cost, salt, key }) {
  const actual = derive(password, salt, cost);
  return key.length === actual.length && crypto.timingSafeEqual(key, actual);
}

// takes as long as a real check, so visitors cannot learn which names exist
function waste(password) {
  derive(password, crypto.randomBytes(16), COST);
}

module.exports = { problem, hash, parse, verify, waste };
