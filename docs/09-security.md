# 9. Security

## What is protected

| Risk | Protection |
|---|---|
| Running JavaScript or shell commands | The language offers no way to do it, unless you allow an npm package with `--use` |
| Reading or writing outside the program's folder | Blocked, including through links |
| Secrets in dot files such as `.env` | Blocked |
| A program creating code and running it | Writing `.saral` files is blocked |
| Internet, websites, video, AI, email, payments, outside databases | Off unless you pass the option |
| Forms and live connections used from another website | Refused |
| Script injection in pages | `html()` escapes values, and inline scripts are blocked |
| Password theft and guessing | Only scrypt hashes are saved, weak passwords refused, tries limited |
| Dangerous uploads | Only listed kinds, random names, never run |
| Database injection | Values are never read as commands |
| Keys for the database, email and payments | Read from the environment; a program cannot see them |
| Endless loops and memory bombs | Stopped by limits that `catch` cannot bypass |
| Terminal control codes in printed text | Removed |

## What is not protected

- **No security audit has been done.** Do not treat SaralScript as 100% secure.
- The loop limit counts steps, not seconds (`runScript()` also stops after one second).
- npm packages allowed with `--use` are other people's code. [Their limits](19-jobs-and-packages.md) are not a sandbox.
- A program can change or delete files in its own folder.
- With `--ai`, `--net`, `--email` or `--db`, a program can send its folder's files out.
- Uploaded files are not scanned for viruses.
- Many visitors at once can slow the app: one process does all the work.
- Without an HTTPS proxy in front, a visitor can fake their address and slip past the limits for one address.
- FFmpeg reads the video you give it. Keep FFmpeg up to date and be careful with files from strangers.
- To run code from people you do not know on a server, also isolate it in a container or virtual machine.

## Limits

| Limit | Value |
|---|---|
| Steps per run (or per page request) | 10,000,000 |
| Text length | 1,000,000 characters |
| List or object size | 100,000 items |
| Function calls inside each other | 500 |
| File writes per run | 100 |
| Internet requests per run | 50 |
| AI requests per program | 50 |
| Video jobs per run | 20 |

Found a security problem? Report it privately to the maintainer before making it public.

Next: [Reference](10-reference.md)
