# 12. Full-stack web apps

With SaralScript you can build the whole app: pages, a JSON API, a database, accounts and login. You write the server in SaralScript, and the browser side in ordinary CSS and JavaScript.

Two complete examples are in the repository:

- [`examples/todo-app`](https://github.com/saralscript/saralscript/tree/main/examples/todo-app): accounts, passwords, database, JSON API
- [`examples/chat`](https://github.com/saralscript/saralscript/tree/main/examples/chat): live chat and picture upload
- [`examples/blog`](https://github.com/saralscript/saralscript/tree/main/examples/blog): [routes and search engines](17-routes-and-seo.md)

## Folder layout

```text
my-app/
  app.saral        the server
  public/          CSS, JavaScript and images, sent to visitors as they are
    style.css
    app.js
  data/            the database, created for you (do not publish it)
  uploads/         files sent by visitors, created for you
```

```bash
saralscript --web app.saral
```

## The request

Your page function gets one object:

| Name | Holds |
|---|---|
| `request.method` | `"GET"`, `"POST"`, `"PUT"`, `"PATCH"` or `"DELETE"` |
| `request.path` | such as `"/login"` |
| `request.query` | the values after `?` |
| `request.form` | the fields of a submitted form |
| `request.json` | the data of a JSON request, or `null` |
| `request.files` | uploaded files ([more](14-uploads-live-email-payments.md)) |
| `request.session` | remembered for this visitor |
| `request.ip` | the visitor's address |

A visitor can send anything, or leave a field out. Check with `contains()` before you read one.

## The reply

| Return | Sends |
|---|---|
| a text | an HTML page |
| `reply(404, page)` | a page with another status |
| `reply_json(200, value)` | JSON, for your API |
| `redirect("/login")` | the visitor to another page of your app |

## A form and a database

```saralscript
fn app(request):
  if request.method == "POST" and contains(request.form, "text"):
    db_add("notes", { text: request.form.text })
    ret redirect("/")
  items = ""
  for note in db_all("notes"):
    items += html("<li>{text}</li>", { text: note.text })
  ret "<form method=\"post\"><input name=\"text\"><button>Save</button></form><ul>" + items + "</ul>"

serve(3000, app)
```

Build every piece that holds visitor text with `html()`. Its results are safe to join with `+`.

More about saving data: [Databases](13-databases.md).

## Passwords

Never save a password. Save what `hash_password()` returns, and check it with `check_password()`.

```saralscript
pr password_problem("password123")
saved = hash_password("meri-lambi-password-42")
pr check_password("meri-lambi-password-42", saved)
pr check_password("wrong", saved)
```

```text
This password is too common
true
false
```

- `password_problem()` says what is wrong with a new password, or gives `null`. A password needs 10 to 200 characters and must not be a common word or a simple sequence.
- `hash_password()` refuses a weak password. It uses scrypt, which is slow on purpose.
- When no user has the name that was typed, call `check_password(password, null)`. It takes as long as a real check, so nobody can learn which names exist.
- After 10 wrong tries on one account from one address, or 30 from one address, further tries fail for 5 minutes. After 50 from everywhere, the account itself waits 5 minutes.

## Login sessions

To log someone in, put their id in the session. To log out, remove it. After a password change, `end_sessions("user", id)` logs out every other browser.

```saralscript
fn app(request):
  if request.path == "/login" and request.method == "POST":
    request.session["user"] = 1
    ret redirect("/")
  if request.path == "/logout" and request.method == "POST":
    remove(request.session, "user")
    ret redirect("/")
  if contains(request.session, "user"):
    ret "<form method=\"post\" action=\"/logout\"><button>Log out</button></form>"
  ret "<form method=\"post\" action=\"/login\"><button>Log in</button></form>"

serve(3000, app)
```

Always check that a record belongs to the signed in user before you show or change it.

For "forgot password" links, make a code with `random_token()`, save `hash_password(code)` with an expiry time from `now()`, and email the code.

## What is protected

- Scripts run only from files in `public/`. Inline scripts are blocked.
- A program cannot write into `public/`.
- Forms, API calls and live connections from other websites are refused.
- Cookies cannot be read by scripts. A new cookie is made on every login.
- A request may send at most 64 KB, and an upload 10 MB.

## Limits of one program

One server process answers one request at a time, so a slow step (a password check, an email, a payment call) makes others wait. Sessions are kept in memory: restarting logs everyone out. This suits small and medium apps. No outside security audit has been done.

Next: [Databases](13-databases.md)
