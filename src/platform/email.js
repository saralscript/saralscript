'use strict';

// Email through Resend. The key comes from the environment only.
const { SaralScriptError } = require('../language/error');
const { apiCall } = require('./api-call');

const ONE_ADDRESS = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

function createEmail({ env = process.env, run, log } = {}) {
  return {
    send(to, subject, text) {
      const key = env.RESEND_API_KEY;
      const from = env.SARALSCRIPT_EMAIL_FROM;
      if (!key || !from) {
        throw new SaralScriptError('Email needs RESEND_API_KEY and SARALSCRIPT_EMAIL_FROM to be set');
      }
      if (to.length > 254 || !ONE_ADDRESS.test(to)) throw new SaralScriptError('This is not one email address');
      if (!subject || subject.length > 200 || /[\r\n]/.test(subject)) {
        throw new SaralScriptError('A subject is one line of 1 to 200 characters');
      }
      if (!text || text.length > 20_000) throw new SaralScriptError('A message is 1 to 20000 characters');
      const answer = apiCall({ run, log }, 'Email', {
        url: 'https://api.resend.com/emails',
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });
      return String(answer.id ?? '');
    },
  };
}

module.exports = { createEmail };
