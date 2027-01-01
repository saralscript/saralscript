'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

const CHILD = path.join(__dirname, 'fetch-child.js');

// Internet access limited to the sites named on the command line
function createNet(hosts, { run = spawnSync } = {}) {
  const allowed = new Set(hosts.map((host) => host.toLowerCase()));

  return {
    get(address) {
      let url;
      try {
        url = new URL(address);
      } catch {
        throw new SaralScriptError('This is not a valid URL');
      }
      if (url.protocol !== 'https:') throw new SaralScriptError('Only https:// addresses are allowed');
      if (!allowed.has(url.hostname) || url.port || url.username || url.password) {
        throw new SaralScriptError(`This site is not allowed: ${url.hostname}`);
      }

      // a child process lets the language wait for the answer
      const result = run(process.execPath, [CHILD, url.href], {
        encoding: 'utf8',
        timeout: 15_000,
        maxBuffer: 2_000_000,
      });
      if (result.status !== 0) {
        throw new SaralScriptError(`The internet request failed: ${result.stderr || 'timed out'}`);
      }
      return result.stdout;
    },
  };
}

module.exports = { createNet };
