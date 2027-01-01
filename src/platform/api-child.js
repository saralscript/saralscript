'use strict';

// Makes one API request described on stdin. Keys travel through stdin, never the command line.
const fs = require('node:fs');

async function main() {
  const { url, method, headers, body } = JSON.parse(fs.readFileSync(0, 'utf8'));
  const response = await fetch(url, { method, headers, body, redirect: 'error', signal: AbortSignal.timeout(10_000) });
  const text = (await response.text()).slice(0, 200_000);
  if (!response.ok) throw new Error(`HTTP ${response.status} ${text.slice(0, 300)}`);
  process.stdout.write(text);
}

main().catch((error) => {
  process.stderr.write(error.message);
  process.exitCode = 2;
});
