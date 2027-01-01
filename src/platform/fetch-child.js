'use strict';

// Fetches one address and writes the answer to stdout. Run by net.js.
const LIMIT = 1_000_000;

async function main(address) {
  // redirects are refused: they could lead to a site that was not allowed
  const response = await fetch(address, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > LIMIT) throw new Error('the answer is too large');
    chunks.push(chunk);
  }
  process.stdout.write(Buffer.concat(chunks));
}

main(process.argv[2]).catch((error) => {
  process.stderr.write(error.message);
  process.exitCode = 2;
});
