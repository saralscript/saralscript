'use strict';

const { limitError } = require('../language/values');
const passwords = require('../security/passwords');
const { createLimiter } = require('../security/limiter');

const MINUTES = 60_000;

function register({
  native, limits, counts, makeText, need, needText, context,
}) {
  // wrong tries: by one visitor on one account, by one visitor, and on one account
  const pair = createLimiter({ max: 10, windowMs: 5 * MINUTES });
  const visitor = createLimiter({ max: 30, windowMs: 5 * MINUTES });
  const account = createLimiter({ max: 50, windowMs: 5 * MINUTES });
  // every check is slow on purpose, so one visitor cannot ask for too many
  const work = createLimiter({ max: 60, windowMs: 5 * MINUTES });

  function needPassword(value, line) {
    need(typeof value === 'string' && value !== '' && value.length <= 200, 'A password is 1 to 200 characters of text', line);
    if (++counts.hashes > limits.hashes) throw limitError('Too many password checks', line);
  }
  function busy() {
    const { ip } = context;
    if (!ip) return false;
    if (work.full(ip)) return true;
    work.hit(ip);
    return false;
  }

  native('password_problem', 1, ([password], line) => {
    needText(password, 'password_problem', line);
    const problem = passwords.problem(password);
    return problem === null ? null : makeText(problem, line);
  });
  native('hash_password', 1, ([password], line) => {
    needPassword(password, line);
    const problem = passwords.problem(password);
    need(!problem, `Weak password: ${problem}`, line);
    need(!busy(), 'Too many password requests, wait a few minutes', line);
    return makeText(passwords.hash(password), line);
  });
  native('check_password', 2, ([password, saved], line) => {
    needPassword(password, line);
    const parts = passwords.parse(saved);
    need(parts || saved === null, 'check_password() needs a value from hash_password(), or null', line);
    if (busy()) return false;
    // null is for a name that does not exist: same delay, always false
    if (!parts) {
      passwords.waste(password);
      return false;
    }

    const { ip } = context;
    const both = `${ip} ${saved}`;
    if (pair.full(both) || (ip && visitor.full(ip)) || account.full(saved)) {
      passwords.waste(password);
      return false;
    }
    const right = passwords.verify(password, parts);
    if (right) pair.clear(both);
    else {
      pair.hit(both);
      account.hit(saved);
      if (ip) visitor.hit(ip);
    }
    return right;
  });
}

module.exports = register;
