# 7. Websites

`serve(port, function)` calls your function for every page request. The function gets an object with `path` and `query`, and returns HTML.

```saralscript
function page(request) {
  if request.path != "/" {
    return "<h1>Not found</h1>"
  }
  let name = "friend"
  if contains(request.query, "name") {
    name = request.query.name
  }
  return html("<h1>Hello {name}</h1><form><input name=\"name\"><button>Greet</button></form>", { name: name })
}

serve(3000, page)
```

```bash
saralscript --web site.saral
```

Open http://localhost:3000. Press Ctrl+C to stop.

## Keeping pages safe

**Always build pages with `html()`.** It escapes every value you put in `{ }`, so a visitor's text cannot become HTML. Do not join visitor text into a page with `+`.

The server also:

- listens on your computer only, so other machines cannot connect
- rejects requests that come from other websites or use another host name
- blocks all JavaScript and outside resources on your pages
- accepts only GET requests
- stops slow connections and stuck page functions
- never shows error details to the visitor

No server can promise that no attack is possible, and SaralScript has not had a security audit. It is meant for tools you use on your own computer. **It is not ready to be a public website**, and it has no logins, HTTPS or database.

Next: [Video](08-video.md)
