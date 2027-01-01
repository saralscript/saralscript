'use strict';

// Payment links through Razorpay. The keys come from the environment only.
const { SaralScriptError } = require('../language/error');
const { apiCall } = require('./api-call');

const link = (data) => ({
  id: String(data.id),
  url: String(data.short_url),
  status: String(data.status),
  amount: Number(data.amount),
  paid: data.status === 'paid' && Number(data.amount_paid) >= Number(data.amount),
});

function createPayments({ env = process.env, run, log, live = false } = {}) {
  function request(method, address, body) {
    const id = env.RAZORPAY_KEY_ID;
    const secret = env.RAZORPAY_KEY_SECRET;
    if (!id || !secret) {
      throw new SaralScriptError('Payments need RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to be set');
    }
    // real money moves only when it was asked for on the command line
    if (!live && !id.startsWith('rzp_test_')) {
      throw new SaralScriptError('This is not a test key. Real payments need --payments=live');
    }
    return apiCall({ run, log }, 'Payment request', {
      url: `https://api.razorpay.com/v1/${address}`,
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    });
  }

  return {
    // amount is in paise: 100 paise is 1 rupee
    create(amount, description) {
      if (!Number.isSafeInteger(amount) || amount < 100 || amount > 50_000_000) {
        throw new SaralScriptError('An amount is a whole number of paise from 100 to 50000000');
      }
      if (!description || description.length > 200) {
        throw new SaralScriptError('A description is 1 to 200 characters');
      }
      return link(request('POST', 'payment_links', { amount, currency: 'INR', description }));
    },
    status(id) {
      if (!/^plink_[A-Za-z0-9]{5,40}$/.test(id)) throw new SaralScriptError('This is not a payment link id');
      return link(request('GET', `payment_links/${id}`));
    },
  };
}

module.exports = { createPayments };
