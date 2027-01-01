# Contributing

Bug reports, ideas and pull requests are welcome.

## Run it

You need Node.js 24 or newer.

```bash
npm install
```

```bash
npm test
```

The database tests also use real servers when you set `SARALSCRIPT_TEST_POSTGRES`, `SARALSCRIPT_TEST_MYSQL` or `SARALSCRIPT_TEST_MONGODB`. Use empty test databases only.

## Where things are

| Folder | What is in it |
|---|---|
| `src/language` | reading and running a program |
| `src/builtins` | the functions a program can call |
| `src/platform` | files, internet, email and other outside things |
| `src/web`, `src/db`, `src/security` | websites, databases, passwords and limits |
| `src/tools` | `build` and `add` |
| `docs`, `examples`, `test` | documentation, example apps and tests |

## Before a pull request

- Anything that reaches outside the program stays **off** until a person switches it on.
- Add a test for what you change.
- Code examples in `docs` are run by the tests, so keep them working.
- Write error messages in plain English that say what to do.

For a security problem, follow [SECURITY.md](SECURITY.md) instead.

Your contribution is shared under the [MIT license](LICENSE).
