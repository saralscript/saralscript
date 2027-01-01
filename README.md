# SaralScript

A small programming language that runs on Node.js. Internet, websites, video and AI are **off until you switch them on**.

```saralscript
fn greet(name):
    ret "Hello " + name

for name in ["Asha", "Ravi"]:
    pr greet(name)
```

```text
Hello Asha
Hello Ravi
```

## Why

- **Run code you did not write.** Let users or an AI write rules for your app with [`runScript()`](docs/18-use-as-library.md): no files, no internet, and it is stopped if it runs too long.
- **Easy to read and write.** Short, indented code that a beginner can follow.
- **Whole web apps.** Pages, database, login, uploads and live messages are built in.

## Quick start

You need [Node.js](https://nodejs.org) 24 or newer.

```bash
npm install -g saralscript
saralscript hello.saral
```

On macOS or Linux you can use [Homebrew](https://brew.sh) instead, which brings Node.js with it:

```bash
brew install saralscript/tap/saralscript
```

## Documentation

1. [Getting started](docs/01-getting-started.md)
2. [Basics](docs/02-basics.md)
3. [Functions, errors and imports](docs/03-functions-errors-imports.md)
4. [Lists, objects, text and JSON](docs/04-data-and-text.md)
5. [Files](docs/05-files.md)
6. [Internet and AI](docs/06-internet-and-ai.md)
7. [Websites](docs/07-websites.md)
8. [Video](docs/08-video.md)
9. [Security](docs/09-security.md)
10. [Reference (also good to paste into an AI assistant)](docs/10-reference.md)
11. [Releasing a new version](docs/11-releasing.md)
12. [Full-stack web apps](docs/12-full-stack-apps.md)
13. [Databases](docs/13-databases.md)
14. [Uploads, live messages, email and payments](docs/14-uploads-live-email-payments.md)
15. [Putting your app online](docs/15-putting-online.md)
16. [Writing rules](docs/16-writing-rules.md)
17. [Routes and search engines](docs/17-routes-and-seo.md)
18. [Use inside your Node.js app](docs/18-use-as-library.md)
19. [Jobs and npm packages](docs/19-jobs-and-packages.md)

## Owner and license

Created and owned by **Md Arif Rasool** ([Website](https://mdarifrasool.com), [GitHub](https://github.com/mdarifrasool), [LinkedIn](https://in.linkedin.com/in/mdarifrasool)). Released under the [MIT license](LICENSE): you may use, change and share it, and you must keep the copyright notice.
