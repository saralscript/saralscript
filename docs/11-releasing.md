# 11. Releasing a new version

Publishing is public and hard to undo. Check that no password, key or private file is in the folder.

## Check

```bash
npm install
```

```bash
npm test
```

```bash
npm pack --dry-run
```

## GitHub

1. Create an empty repository named `saralscript` on GitHub.
2. In the project folder:

```bash
git init -b main
```

```bash
git add .
```

```bash
git commit -m "SaralScript 0.1.0"
```

3. Follow the "push an existing repository" lines GitHub shows you.
4. Open **Releases**, create a release with the tag `v0.1.0`.

## npm

Create an account at [npmjs.com](https://www.npmjs.com/signup), then:

```bash
npm login
```

```bash
npm publish
```

## Later versions

Change the code, run `npm version patch`, then `npm publish`.

## Documentation website

[saralscript.github.io](https://saralscript.github.io/) is a copy of the `docs` folder, kept in the `saralscript/saralscript.github.io` repository. After changing the docs, copy the files there, then commit and push.
