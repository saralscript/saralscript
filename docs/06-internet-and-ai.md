# 6. Internet and AI

## Internet: `fetch()`

Run with the sites you trust:

```bash
saralscript --net=api.github.com repo.saral
```

```saralscript
let answer = fetch("https://api.github.com/repos/nodejs/node")
let repo = parse_json(answer)
print repo.name
```

Only `https://` GET requests to the listed sites work. Redirects are refused. An answer can be up to 1 MB.

## AI: `ask_ai()`

`ask_ai()` sends a question to Claude, Anthropic's AI model, and returns the answer as text.

1. Create an API key at [platform.claude.com](https://platform.claude.com).
2. Put it in your terminal, never in your code:

```bash
export ANTHROPIC_API_KEY="your-key"
```

3. Run with `--ai`:

```bash
saralscript --ai ask.saral
```

```saralscript
try {
  let answer = ask_ai("Explain recursion in two lines")
  print answer
} catch problem {
  print problem
}
```

A SaralScript program has no way to read the key.

Things to know:

- Every call costs money. One program can make at most 50.
- The default model is `claude-opus-5-6`. To use a cheaper one, set `SARALSCRIPT_AI_MODEL=claude-haiku-5-5`.
- With the default model, a request declined by a safety check is retried on another Claude model.
- The default model needs 30-day data retention on your Anthropic account.
- Treat an answer as text from a stranger. Check it before you rely on it.
- With `--ai` or `--net`, a program can send the contents of files in its folder to the AI or to the allowed sites. Only run programs you trust with those options.

Next: [Websites](07-websites.md)
