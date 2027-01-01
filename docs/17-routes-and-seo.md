# 17. Routes and search engines

## Routes

A route is just a condition on `request.path`. `match_path()` handles the parts that change: names that start with `:` are filled in, and it gives `null` if the address is a different one.

```saralscript
post = match_path("/blog/:name", "/blog/my-first-post")
pr post.name
pr match_path("/blog/:name", "/about")
pr slug("My First Post!")
```

```text
my-first-post
null
my-first-post
```

In a web app:

```saralscript
def app(request):
    if request.path == "/":
        ret "<h1>Home</h1>"
    user = match_path("/users/:name", request.path)
    if user != null:
        ret html("<h1>{name}</h1>", user)
    ret reply(404, "<h1>Page not found</h1>")

serve(3000, app)
```

A trailing `/` is ignored. A value from the address is visitor text: escape it with `html()` and check it before you use it.

## Search engines (SEO)

Pages are built on the server, so search engines get the whole text without running any script. The complete example is [`examples/blog`](https://github.com/saralscript/saralscript/tree/main/examples/blog).

| Give every site | How |
|---|---|
| A title and description on each page | `<title>` and `<meta name="description">`, filled with `html()` |
| Clean addresses | `slug()` and `match_path()` |
| One address for each page | `<link rel="canonical" href="...">` |
| Nice link previews | `<meta property="og:title">` and friends |
| A sitemap | return `reply_xml(text)` for `/sitemap.xml` |
| Rules for crawlers | return `reply_text(text)` for `/robots.txt`, or put the file in `public/` |
| Moved pages | `redirect_permanent("/new")` (status 301); `redirect()` is for after a form |
| Missing pages | `reply(404, page)` |
| Structured data | `json_ld(object)` |

Good code helps a search engine read your site. It does not promise a high position: that depends on your content and on links to it.

Online, choose one name (with or without `www`) and let your proxy redirect the other. For faster pages, turn on compression in the proxy (`encode gzip` in Caddy). Files in `public/` may be kept by browsers for an hour.

Next: [Writing rules](16-writing-rules.md)
