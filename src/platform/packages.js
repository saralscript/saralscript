'use strict';

// npm packages are other people's code, so each call runs in a separate Node.js process
// with no keys in its environment and under Node's permission model: no files outside
// node_modules, no other programs and, on Node.js 25 and newer, no network.
// Node.js says this model is a seat belt: it cannot stop code written to get around it.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

const CHILD = path.join(__dirname, 'package-child.js');
const NAME = /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/;
const canBlockNetwork = () => process.allowedNodeEnvironmentFlags.has('--allow-net');

function createPackages(folder, allowed, { network = false, log = console.error, run = spawnSync } = {}) {
  const wanted = new Set(allowed);
  let warned = false;

  // the real node_modules folder, after checking that the package may be used
  function locate(name) {
    if (!NAME.test(name) || !wanted.has(name)) {
      throw new SaralScriptError(`This package is not allowed. Run with --use=${NAME.test(name) ? name : 'its-name'}`);
    }
    let modules;
    let directory;
    try {
      modules = fs.realpathSync(path.join(folder, 'node_modules'));
      directory = fs.realpathSync(path.join(modules, ...name.split('/')));
    } catch {
      throw new SaralScriptError(`The package is not installed. Run: saralscript add ${name}`);
    }
    if (!directory.startsWith(modules + path.sep)) {
      throw new SaralScriptError('A linked package cannot be used; install it normally');
    }
    return modules;
  }

  return {
    call(name, fn, inputs) {
      const modules = locate(name);
      if (!warned) {
        warned = true;
        const open = network || !canBlockNetwork();
        log(`Warning: npm packages are other people's code. They run with limits${open ? ' but CAN use the network' : ''}, and Node.js cannot stop code written to break out. Use only packages you trust.`);
      }
      const flags = ['--permission', `--allow-fs-read=${CHILD}`, `--allow-fs-read=${modules}`];
      if (network && canBlockNetwork()) flags.push('--allow-net');
      const result = run(process.execPath, [...flags, CHILD], {
        input: JSON.stringify({ modules, name, fn, inputs }),
        encoding: 'utf8',
        timeout: 10_000,
        maxBuffer: 1_000_000,
        // nothing from your environment: keys and passwords are often kept there
        env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {},
        cwd: modules,
      });
      let answer = null;
      try {
        answer = JSON.parse(result.stdout);
      } catch {
        // reported below
      }
      if (result.status !== 0 || !answer) {
        log(`Package ${name} failed: ${String(result.stderr ?? '').slice(0, 500) || 'no answer'}`);
        throw new SaralScriptError(`The package ${name} failed or took too long (see the terminal)`);
      }
      if (answer.error) throw new SaralScriptError(`The package ${name} failed: ${answer.error}`);
      return answer.value;
    },
  };
}

module.exports = { createPackages, NAME };
