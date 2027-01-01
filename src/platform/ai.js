'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

const CHILD = path.join(__dirname, 'ai-child.js');
const MAX_PROMPT = 100_000;

// Lets a program ask Claude a question. The API key stays in the environment,
// where SaralScript code has no way to read it.
function createAi({ run = spawnSync } = {}) {
  return {
    ask(prompt) {
      if (prompt.trim() === '') throw new SaralScriptError('The question for the AI is empty');
      if (prompt.length > MAX_PROMPT) throw new SaralScriptError('The question for the AI is too long');

      // a child process lets the language wait for the answer
      const result = run(process.execPath, [CHILD], {
        input: prompt,
        encoding: 'utf8',
        timeout: 300_000,
        maxBuffer: 4_000_000,
      });
      if (result.status !== 0) {
        throw new SaralScriptError(`The AI request failed: ${result.stderr || 'timed out'}`);
      }
      return result.stdout;
    },
  };
}

module.exports = { createAi };
