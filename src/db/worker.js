'use strict';

const { workerData } = require('node:worker_threads');
const { connect } = require('./connect');

const { url, port, signal } = workerData;
// the password must not appear in the terminal
const password = /\/\/[^/@:]*:([^@/]+)@/.exec(url)?.[1];
const hide = (text) => (password
  ? [password, decodeURIComponent(password)].reduce((out, secret) => out.split(secret).join('***'), text)
  : text);

let store = null;

port.on('message', async ({ operation, inputs }) => {
  let answer;
  try {
    if (operation === 'close') {
      await store?.close();
      store = null;
      answer = { value: null };
    } else {
      store ??= await connect(url);
      answer = { value: await store[operation](...inputs) };
    }
  } catch (error) {
    answer = { error: hide(`${error.code ?? ''} ${error.message}`.trim()) };
  }
  port.postMessage(answer);
  Atomics.store(signal, 0, 1);
  Atomics.notify(signal, 0);
});
