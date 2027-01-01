# 18. Use SaralScript inside your Node.js app

Let your users, or an AI, write small rules for your app without giving their code the keys to your server.

```bash
npm install saralscript
```

```js
const { runScript } = require('saralscript');

// written by a user of your app
const rule = `
if data.total > 1000:
    ret data.total * 0.9
ret data.total
`;

console.log(runScript(rule, { total: 1200 })); // 1080
```

- The script reads your data as `data` and gives its answer with `ret`.
- Data and answer are copied as JSON. The script never touches your objects or functions.
- It has no files, internet, website, database, AI, email or payments.

## Options

```js
const lines = [];
runScript(rule, data, {
  output: (line) => lines.push(line),   // what the script prints with pr
  limits: { milliseconds: 200 },        // 1000 unless you say otherwise
});
```

A script is stopped after 10,000,000 steps or one second, and has limits on memory, text and list sizes. It may not hash passwords unless you allow it with `limits: { hashes: 1 }`.

Mistakes in a script throw `SaralScriptError`, which has `message` and `line`:

```js
const { runScript, SaralScriptError } = require('saralscript');

try {
  runScript(rule, data);
} catch (error) {
  if (!(error instanceof SaralScriptError)) throw error;
  console.log(`Line ${error.line}: ${error.message}`);
}
```

## Good to know

- `runScript()` is synchronous: your program waits while the script runs. For many users at once, run it in a worker thread.
- A script's answer is visitor input to your app. Check it before you use it (for example, that a price is a number above zero).
- SaralScript has not had an outside security audit. If the scripts come from strangers, also run them in a separate process or container with its own memory limit.

Next: [Reference](10-reference.md)
