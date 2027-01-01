# 9. Security

## What is protected

| Risk | Protection |
|---|---|
| Running JavaScript or shell commands | The language offers no way to do it |
| Reading or writing outside the program's folder | Blocked, including through links |
| Secrets in dot files such as `.env` | Blocked |
| A program creating code and running it | Writing `.saral` files is blocked |
| Internet, websites, video, AI | Off unless you pass the option |
| Endless loops and memory bombs | Stopped by limits that `catch` cannot bypass |
| Terminal control codes in printed text | Removed |

## What is not protected

- **No security audit has been done.** Do not treat SaralScript as 100% secure.
- The loop limit counts steps, not seconds.
- A program can change or delete files in its own folder.
- With `--ai` or `--net`, a program can send its folder's files out.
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
