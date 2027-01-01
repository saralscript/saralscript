#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { createInterpreter } = require('../src/language/interpreter');
const { createFiles } = require('../src/platform/files');
const { createNet } = require('../src/platform/net');
const { createVideo } = require('../src/platform/video');
const { createWeb } = require('../src/web');
const { createDb } = require('../src/db');
const { build } = require('../src/tools/build');
const { add } = require('../src/tools/add');
const { createJobs } = require('../src/platform/jobs');
const { createPackages, NAME } = require('../src/platform/packages');
const { isSupported } = require('../src/db/connect');
const { createUploads } = require('../src/platform/uploads');
const { createEmail } = require('../src/platform/email');
const { createPayments } = require('../src/platform/payments');
const { createAi } = require('../src/platform/ai');
const { SaralScriptError } = require('../src/language/error');
const { version } = require('../package.json');

const HELP = `SaralScript ${version}

  saralscript file.saral     run a file
  saralscript              interactive mode
  saralscript build app.saral   make a dist/ folder that is ready to put online
  saralscript add package       install an npm package and warn about risks
  saralscript --version    show the version

These stay off unless you switch them on:
  --net=site1.com,site2.com   get data from these sites only
  --web                       run a website (this computer only)
  --web-host=app.example.com  put the website online under this name (needs HTTPS in front)
  --port=8080                 use this port instead of the one in the program
  --video                     edit video (needs FFmpeg)
  --ai                        ask Claude questions (needs an API key)
  --jobs                      run work later or again and again
  --use=name1,name2           use these npm packages, with limits
  --use-net                   let those packages use the network
  --db                        use your PostgreSQL, MySQL or MongoDB (address in SARALSCRIPT_DB)
  --email                     send email (needs a Resend key)
  --payments                  make Razorpay payment links with test keys
  --payments=live             the same with real money`;

const options = { net: null, web: false, video: false, ai: false, host: null, port: null, email: false, payments: null, db: false, jobs: false, use: null, useNet: false };

// What a program in `folder` is allowed to use
function permissions(folder) {
  const files = createFiles(folder);
  return {
    files,
    net: options.net ? createNet(options.net) : null,
    web: options.web ? createWeb({ folder, host: options.host, port: options.port }) : null,
    db: createDb(folder, { url: options.db ? process.env.SARALSCRIPT_DB : null }),
    uploads: createUploads(folder),
    email: options.email ? createEmail() : null,
    payments: options.payments ? createPayments({ live: options.payments === 'live' }) : null,
    jobs: options.jobs ? createJobs({ log: warn }) : null,
    packages: options.use ? createPackages(folder, options.use, { network: options.useNet, log: warn }) : null,
    video: options.video ? createVideo(files) : null,
    ai: options.ai ? createAi() : null,
  };
}

// Messages from jobs and packages, made safe for the terminal
const warn = (text) => console.error(clean(String(text)));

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
    allowed.jobs?.close();
    report(error);
    process.exitCode = 1;
  }
}

function repl() {
  const allowed = permissions(process.cwd());
  const interpreter = createInterpreter({
    output: print,
    ...allowed,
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
    // an indented block ends with an empty line
    if (line.trim() !== '' && /:[ \t]*(#.*)?$/m.test(buffer)) {
      rl.setPrompt('. ');
      rl.prompt();
      return;
    }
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
  rl.on('close', () => {
    // waiting jobs would keep the program running
    allowed.jobs?.close();
    allowed.web?.close();
    console.log();
  });
}

function buildApp(file, args) {
  // the switches the app needs when it runs online
  const switches = args.filter((arg) => /^--(ai|video|db|email|jobs|use-net|payments(=live)?|net=[A-Za-z0-9.,-]+|use=[@a-z0-9._~/,-]+)$/.test(arg));
  try {
    const { out, files, skipped } = build(file, { switches, version, packages: options.use ?? [] });
    console.log(`Built ${files.length} files into ${clean(out)}`);
    if (skipped.length) console.log(`Not copied (put files for visitors in public/): ${clean(skipped.join(', '))}`);
    console.log('To run it on a server: npm install, then APP_HOST=your.domain npm start');
  } catch (error) {
    if (!(error instanceof SaralScriptError)) throw error;
    console.error(clean(error.message));
    process.exitCode = 1;
  }
}

function main(args) {
  const names = [];
  for (const arg of args) {
    if (arg === '--version' || arg === '-v') return console.log(version);
    if (arg === '--help' || arg === '-h') return console.log(HELP);
    const host = /^--web-host=([a-z0-9-]+(\.[a-z0-9-]+)+)$/i.exec(arg)?.[1];
    const port = Number(/^--port=([0-9]+)$/.exec(arg)?.[1]);
    if (arg === '--web') options.web = true;
    else if (host) {
      options.web = true;
      options.host = host.toLowerCase();
      // hosting services say which port to use in PORT
      options.port ??= Number(process.env.PORT) || null;
    } else if (port >= 1024 && port <= 65535) options.port = port;
    else if (arg === '--video') options.video = true;
    else if (arg === '--ai') options.ai = true;
    else if (arg === '--email') options.email = true;
    else if (arg === '--db') options.db = true;
    else if (arg === '--jobs') options.jobs = true;
    else if (arg === '--use-net') options.useNet = true;
    else if (arg.startsWith('--use=') && arg.slice(6).split(',').every((name) => NAME.test(name))) {
      options.use = arg.slice(6).split(',');
    }
    else if (arg === '--payments') options.payments = 'test';
    else if (arg === '--payments=live') options.payments = 'live';
    else if (arg.startsWith('--net=')) options.net = arg.slice(6).split(',').filter(Boolean);
    else if (arg.startsWith('-')) {
      console.error(`Error: unknown option: ${arg}`);
      process.exitCode = 1;
      return undefined;
    } else names.push(arg);
  }
  if (names[0] === 'build' && names.length > 1) return buildApp(names[1], args);
  if (names[0] === 'add' && names.length > 1) {
    try {
      add(names[1], process.cwd());
    } catch (error) {
      if (!(error instanceof SaralScriptError)) throw error;
      console.error(clean(error.message));
      process.exitCode = 1;
    }
    return undefined;
  }
  if (options.db && !isSupported(process.env.SARALSCRIPT_DB ?? '')) {
    console.error('Error: --db needs SARALSCRIPT_DB, such as postgres://user:password@host/name');
    process.exitCode = 1;
    return undefined;
  }
  return names.length ? runFile(names[0]) : repl();
}

main(process.argv.slice(2));
