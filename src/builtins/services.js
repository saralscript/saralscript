'use strict';

// Email and payments: off unless switched on
const { limitError } = require('../language/values');
const { createLimiter } = require('../security/limiter');

const HOUR = 3_600_000;

function register({
  native, limits, counts, makeText, email, payments, need, needText, outside, fromJson, context,
}) {
  // counted over an hour, so a program cannot be used to send spam
  const everyone = createLimiter({ max: 100, windowMs: HOUR });
  const oneVisitor = createLimiter({ max: 10, windowMs: HOUR });

  native('send_email', 3, ([to, subject, text], line) => {
    need(email, 'Email is off. Run with --email', line);
    for (const value of [to, subject, text]) needText(value, 'send_email', line);
    const { ip } = context;
    if (++counts.emails > limits.emails || everyone.full('all') || (ip && oneVisitor.full(ip))) {
      throw limitError('Too many emails', line);
    }
    everyone.hit('all');
    if (ip) oneVisitor.hit(ip);
    return makeText(outside(line, 'The email could not be sent', () => email.send(to, subject, text)), line);
  });

  function usePayments(line, action) {
    need(payments, 'Payments are off. Run with --payments', line);
    if (++counts.payments > limits.payments) throw limitError('Too many payment requests', line);
    return fromJson(outside(line, 'The payment request failed', action), line);
  }
  native('payment_link', 2, ([amount, description], line) => {
    needText(description, 'payment_link', line);
    return usePayments(line, () => payments.create(amount, description));
  });
  native('payment_status', 1, ([id], line) => {
    needText(id, 'payment_status', line);
    return usePayments(line, () => payments.status(id));
  });
}

module.exports = register;
