# 15. Putting your app online

You need three things: a computer that stays on, HTTPS in front of the app, and a disk that keeps files.

```bash
saralscript --web-host=myapp.example.com app.saral
```

The app then accepts connections from other computers, but only for that name. Login cookies are only sent over HTTPS. If the `PORT` variable is set, that port is used.

## Build

Nothing has to be built: `saralscript --web app.saral` runs your file as it is. For a server, this makes a clean folder to upload:

```bash
saralscript build app.saral
```

It checks every `.saral` file for mistakes, then writes `dist/` with your program, `public/`, a `package.json` and a `Dockerfile`. Secrets in dot files, `data/`, `uploads/` and other files are left out, and it tells you what it skipped. Add the switches your app needs, such as `--db` or `--email`, to the command.

On the server, or in a hosting service that runs Node.js:

```bash
cd dist && npm install && APP_HOST=myapp.example.com npm start
```

The database and uploads are made inside `dist/`. Keep them on a disk that stays, and copy them before you upload a new build over the folder.

## Your own server (VPS)

Install Node.js 24 or newer and SaralScript, and point your domain at the server. [Caddy](https://caddyserver.com) gets the HTTPS certificate by itself. This `Caddyfile` is all it needs:

```text
myapp.example.com {
  reverse_proxy localhost:3000
}
```

Let only ports 80 and 443 in through the firewall, so that nobody reaches the app without passing Caddy. Run the app as a normal user, not root, with a service manager such as systemd so that it restarts.

## Docker

The to-do example has a `Dockerfile`:

```bash
docker build -t myapp examples/todo-app
```

```bash
docker run -p 127.0.0.1:3000:3000 -e APP_HOST=myapp.example.com -v myapp-data:/app/data myapp
```

## Hosting services

A service that runs Docker or Node.js and gives you HTTPS will work if it supports WebSocket (for live messages). Check that it keeps a disk between restarts, or use a hosted [database](13-databases.md) and remember that `uploads/` still needs a disk.

## Before real users

- Back up `data/` and `uploads/`.
- Keep keys in the service's secret settings, never in the program.
- Update Node.js and SaralScript.
- For sensitive data or money, get an outside security review.

These steps have not been tried on every hosting service. Test your own setup with test data first.

Next: [Reference](10-reference.md)
