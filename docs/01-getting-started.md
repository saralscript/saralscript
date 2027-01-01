# 1. Getting started

## Install

1. Install [Node.js](https://nodejs.org) 24 or newer.
2. Install SaralScript:

```bash
npm install -g saralscript
```

On macOS or Linux you can use [Homebrew](https://brew.sh) instead, which brings Node.js with it:

```bash
brew install saralscript/tap/saralscript
```

Working from the source folder instead? Run `npm install` once, then use `node bin/saralscript.js` wherever these pages say `saralscript`.

## Colors in VS Code (beta)

Download `saralscript-0.2.0.vsix` from the [latest release](https://github.com/saralscript/saralscript/releases/latest). In VS Code, open the Extensions view, choose **...** then **Install from VSIX...**, and pick the file.

## Your first program

Save this as `hello.saral`:

```saralscript
pr "Hello from SaralScript"
```

```text
Hello from SaralScript
```

Run it:

```bash
saralscript hello.saral
```

## Interactive mode

Run `saralscript` with no file, type a line, and press Enter. Press Ctrl+D to leave.

## Switching features on

| Option | Turns on |
|---|---|
| `--ai` | `ask_ai()` |
| `--net=site.com` | `fetch()` for the listed sites only |
| `--web` | `serve()` |
| `--video` | `video_cut()`, `video_resize()`, `video_audio()` |

Everything else, including files in the program's own folder, works without an option.

Next: [Basics](02-basics.md)
