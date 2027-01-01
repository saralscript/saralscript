'use strict';

// PostgreSQL, MySQL and MongoDB. Their drivers answer later, but a SaralScript
// program waits, so they run in a second thread while this one sleeps.
const path = require('node:path');
const { Worker, MessageChannel, receiveMessageOnPort } = require('node:worker_threads');
const { SaralScriptError } = require('../language/error');

const WORKER = path.join(__dirname, 'worker.js');

function createRemote(url, { log = console.error, timeout = 15_000 } = {}) {
  let worker = null;
  let port;
  let signal;

  function start() {
    const channel = new MessageChannel();
    port = channel.port1;
    signal = new Int32Array(new SharedArrayBuffer(4));
    worker = new Worker(WORKER, { workerData: { url, port: channel.port2, signal }, transferList: [channel.port2] });
    // the database must not keep a finished program running
    worker.unref();
    port.unref();
  }

  function stop() {
    worker?.terminate();
    worker = null;
  }

  function call(operation, ...inputs) {
    if (!worker) start();
    Atomics.store(signal, 0, 0);
    port.postMessage({ operation, inputs });
    if (Atomics.wait(signal, 0, 0, timeout) === 'timed-out') {
      stop();
      log('Database: no answer in time');
      throw new SaralScriptError('The database did not answer in time');
    }
    const { value, error } = receiveMessageOnPort(port).message;
    if (error) {
      log(`Database error: ${error}`);
      throw new SaralScriptError('The database could not be used (see the terminal)');
    }
    return value;
  }

  const forward = (operation) => (...inputs) => call(operation, ...inputs);
  return {
    get: forward('get'),
    add: forward('add'),
    list: forward('list'),
    find: forward('find'),
    count: forward('count'),
    update: forward('update'),
    remove: forward('remove'),
    close() {
      if (worker) {
        try {
          call('close');
        } finally {
          stop();
        }
      }
    },
  };
}

module.exports = { createRemote };
