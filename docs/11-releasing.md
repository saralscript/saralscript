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

[saralscript.github.io](https://saralscript.github.io/) is published from this `docs` folder. Change the files here, commit and push: the website picks them up within about an hour. To publish at once, open the **Actions** tab of `saralscript/saralscript.github.io` and press **Run workflow** on "Publish documentation".
