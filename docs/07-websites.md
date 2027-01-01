# 7. Websites

`serve(port, function)` calls your function for every page request. The function gets an object with `path` and `query`, and returns HTML.

```saralscript
fn page(request):
  if request.path != "/":
    ret "<h1>Not found</h1>"
  name = "friend"
  if contains(request.query, "name"):
    name = request.query.name
  ret html("<h1>Hello {name}</h1><form><input name=\"name\"><button>Greet</button></form>", { name: name })

serve(3000, page)
```

```bash
saralscript --web site.saral
```

Open http://localhost:3000. Press Ctrl+C to stop.

## Keeping pages safe

**Always build pages with `html()`.** It escapes every value you put in `{ }`, so a visitor's text cannot become HTML. Do not join visitor text into a page with `+`.

The server also:

- listens on your computer only, unless you pass `--web-host`
- rejects changes sent from other websites
- runs JavaScript only from your `public/` folder, never from inside a page
- stops slow connections and stuck page functions
- never shows error details to the visitor

No server can promise that no attack is possible, and SaralScript has not had a security audit.

For logins and APIs see [Full-stack web apps](12-full-stack-apps.md), and for the rest [Databases](13-databases.md), [uploads and live messages](14-uploads-live-email-payments.md) and [putting your app online](15-putting-online.md).

Next: [Video](08-video.md)
