#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { createInterpreter } = require('../src/interpreter');
const { createFiles } = require('../src/sandbox');
const { createNet } = require('../src/net');
const { createVideo } = require('../src/video');
const { createWeb } = require('../src/web');
const { createAi } = require('../src/ai');
const { SaralScriptError } = require('../src/error');
const { version } = require('../package.json');

const HELP = `SaralScript ${version}

  saralscript file.saral     run a file
  saralscript              interactive mode
  saralscript --version    show the version

These stay off unless you switch them on:
  --net=site1.com,site2.com   get data from these sites only
  --web                       run a website (this computer only)
  --video                     edit video (needs FFmpeg)
  --ai                        ask Claude questions (needs an API key)`;

const options = { net: null, web: false, video: false, ai: false };

// What a program in `folder` is allowed to use
function permissions(folder) {
  const files = createFiles(folder);
  return {
    files,
    net: options.net ? createNet(options.net) : null,
    web: options.web ? createWeb() : null,
    video: options.video ? createVideo(files) : null,
    ai: options.ai ? createAi() : null,
  };
}

// Text from a program or file must not be able to send commands to the terminal
const clean = (text) => text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '');
const print = (text) => console.log(clean(text));

function readLineSync(question) {
  process.stdout.write(clean(question));
  const byte = Buffer.alloc(1);
  const bytes = [];
  for (;;) {
    let count;
    try {
      count = fs.readSync(0, byte, 0, 1);
    } catch (error) {
      if (error.code === 'EAGAIN') continue;
      if (error.code === 'EOF') break;
      throw error;
    }
    if (count === 0 || byte[0] === 10) break;
    bytes.push(byte[0]);
  }
  return Buffer.from(bytes).toString('utf8').replace(/\r$/, '');
}

function report(error) {
  if (error instanceof SaralScriptError) console.error(clean(String(error)));
  else if (error instanceof RangeError) console.error('Error: the program became too large');
  else throw error;
}

function runFile(file) {
  let source;
  let allowed;
  try {
    source = fs.readFileSync(file, 'utf8');
    // the program can only use files in its own folder
    allowed = permissions(path.dirname(path.resolve(file)));
  } catch {
    console.error(`Error: cannot read the file: ${file}`);
    process.exitCode = 1;
    return;
  }
  try {
    createInterpreter({ output: print, input: readLineSync, ...allowed }).run(source);
  } catch (error) {
    allowed.web?.close();
    report(error);
    process.exitCode = 1;
  }
}

function repl() {
  const interpreter = createInterpreter({
    output: print,
    ...permissions(process.cwd()),
    input: (question, line) => {
      throw new SaralScriptError('input() does not work in interactive mode, run a file instead', line);
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let buffer = '';

  console.log(`SaralScript ${version} (press Ctrl+D to exit)`);
  rl.setPrompt('> ');
  rl.prompt();
  rl.on('line', (line) => {
    buffer += `${line}\n`;
    try {
      interpreter.run(buffer);
      buffer = '';
    } catch (error) {
      if (!error.atEnd) {
        buffer = '';
        report(error);
      }
    }
    rl.setPrompt(buffer ? '. ' : '> ');
    rl.prompt();
  });
  rl.on('close', () => console.log());
}

function main(args) {
  const names = [];
  for (const arg of args) {
    if (arg === '--version' || arg === '-v') return console.log(version);
    if (arg === '--help' || arg === '-h') return console.log(HELP);
    if (arg === '--web') options.web = true;
    else if (arg === '--video') options.video = true;
    else if (arg === '--ai') options.ai = true;
    else if (arg.startsWith('--net=')) options.net = arg.slice(6).split(',').filter(Boolean);
    else if (arg.startsWith('-')) {
      console.error(`Error: unknown option: ${arg}`);
      process.exitCode = 1;
      return undefined;
    } else names.push(arg);
  }
  return names.length ? runFile(names[0]) : repl();
}

main(process.argv.slice(2));
