'use strict';

// What a Node.js program gets from require('saralscript')
const { createInterpreter } = require('./language/interpreter');
const { SaralScriptError } = require('./language/error');

const MAX_CODE_LENGTH = 100_000;
const MAX_DATA_LENGTH = 1_000_000;

// Runs a script on your data and gives back what it returns with "ret".
// The script has no files, internet, website, database, AI, email or payments.
function runScript(code, data = null, { output = () => {}, limits = {} } = {}) {
  if (typeof code !== 'string') throw new TypeError('runScript() needs the script as text');
  if (code.length > MAX_CODE_LENGTH) throw new SaralScriptError('The script is too long');
  // only plain data crosses over, never your functions or objects themselves
  const json = JSON.stringify(data) ?? 'null';
  if (json.length > MAX_DATA_LENGTH) throw new SaralScriptError('The data is too large');

  // password hashing is slow on purpose, so a script may not use it unless you allow it
  const interpreter = createInterpreter({ output, limits: { milliseconds: 1000, hashes: 0, ...limits } });
  try {
    return JSON.parse(interpreter.evaluate(code, json));
  } catch (error) {
    if (error instanceof RangeError) throw new SaralScriptError('The script is too deeply nested');
    throw error;
  }
}

module.exports = { runScript, createInterpreter, SaralScriptError };
