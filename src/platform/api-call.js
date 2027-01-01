'use strict';

// One request to a service such as email or payments, answered as JSON
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

const CHILD = path.join(__dirname, 'api-child.js');

function apiCall({ run = spawnSync, log = console.error }, what, request) {
  const result = run(process.execPath, [CHILD], {
    input: JSON.stringify(request), encoding: 'utf8', timeout: 15_000, maxBuffer: 1_000_000,
  });
  if (result.status === 0) {
    try {
      return JSON.parse(result.stdout);
    } catch {
      // reported below
    }
  }
  // the provider's answer may hold private details, so it goes to the terminal only
  log(`${what} failed: ${result.stderr || 'no answer'}`);
  throw new SaralScriptError(`${what} failed (see the terminal)`);
}

module.exports = { apiCall };
