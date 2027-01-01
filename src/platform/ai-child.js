'use strict';

// Reads a question from stdin, asks Claude, writes the answer to stdout. Run by ai.js.
const DEFAULT_MODEL = 'claude-opus-5-6';

class Failure extends Error {}

async function ask(prompt) {
  let Anthropic;
  try {
    Anthropic = require('@anthropic-ai/sdk');
  } catch {
    throw new Failure('the Anthropic SDK is missing, run: npm install');
  }

  // credentials come from ANTHROPIC_API_KEY or an "ant auth login" sign-in
  const client = new Anthropic({ timeout: 120_000, maxRetries: 1 });
  const model = process.env.SARALSCRIPT_AI_MODEL || DEFAULT_MODEL;
  const request = { model, max_tokens: 16000, messages: [{ role: 'user', content: prompt }] };

  try {
    const response = model === DEFAULT_MODEL
      // if a safety check declines the request, the API retries it on another model
      ? await client.beta.messages.create({
        ...request,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      })
      : await client.messages.create(request);

    if (response.stop_reason === 'refusal') throw new Failure('the AI declined to answer');
    return response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('');
  } catch (error) {
    if (error instanceof Failure) throw error;
    // only a short reason is shown, so nothing secret can reach the program
    if (error instanceof Anthropic.AuthenticationError) throw new Failure('the API key is wrong');
    if (error instanceof Anthropic.RateLimitError) throw new Failure('too many requests, try again later');
    if (error instanceof Anthropic.NotFoundError) throw new Failure('the model was not found');
    if (error instanceof Anthropic.APIError && error.status) throw new Failure(`API error ${error.status}`);
    throw new Failure('could not reach the API, check ANTHROPIC_API_KEY and your connection');
  }
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  process.stdout.write(await ask(Buffer.concat(chunks).toString('utf8')));
}

main().catch((error) => {
  process.stderr.write(error instanceof Failure ? error.message : 'unexpected problem');
  process.exitCode = 2;
});
