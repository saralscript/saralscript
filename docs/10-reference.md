# 10. Reference

This page is short enough to paste into an AI assistant so it can write SaralScript correctly.

## Syntax

- Files end in `.saral`. One statement per line. Comments start with `#`.
- Blocks: end the line with `:` and indent, or use `{ }`.
- `x = 1` creates or changes a variable; `let x = 1` forces a new one; `+= -= *= /=`
- `pr a, b` (or `print`)
- `if cond:` / `elif cond:` / `else:`
- `while cond:`, `for i = 1 to 10:`, `for item in list:`, `break`, `continue`
- `fn name(a, b):` with `ret value` (or `def` / `function`, `return`)
- `try:` / `catch message:`, `throw "text"`
- Values: numbers, `"text"`, `true`, `false`, `null`, `[1, 2]`, `{ name: "x" }`
- Access: `list[0]`, `object.name`, `object["name"]`
- Operators: `+ - * / %`, `== != < > <= >=`, `and or not`
- Text escapes: `\n`, `\t`, `\"`, `\\`
- `pr fn def ret elif` cannot be used as names.
- Short function names (your own names come first): `str num rand add has json read write go mail hash check save all get find update erase count` for `text number random push contains to_json read_file write_file redirect send_email hash_password check_password db_add db_all db_get db_find db_update db_delete db_count`.
- There are no classes, anonymous functions, f-strings or `?.`.

## Functions

| Function | Does |
|---|---|
| `len(x)` | size of a list, object or text |
| `push(list, item)` | add to a list |
| `remove(list_or_object, position_or_name)` | remove and return an item |
| `contains(x, item)` | is it in the list, object names or text |
| `keys(object)` | list of names |
| `split(text, sep)` / `join(list, sep)` | cut text / join a list |
| `replace(text, old, new)` | replace every match |
| `trim(text)`, `upper(text)`, `lower(text)` | clean or change case |
| `html(template, object)` | fill `{name}` blanks, escaped |
| `escape_html(x)` | escape text for HTML |
| `parse_json(text)` / `to_json(x)` | JSON |
| `input(question)` | ask the user, returns text |
| `number(x)`, `text(x)` | convert |
| `random(small, big)` | whole number, both ends included |
| `read_file(name)`, `write_file(name, value)`, `file_exists(name)` | files |
| `import(name)` | load a `.saral` file as an object |
| `fetch(url)` | needs `--net` |
| `ask_ai(question)` | needs `--ai` |
| `serve(port, function)` | needs `--web` |
| `reply(status, page)`, `reply_json(status, value)`, `redirect("/path")` | what a page function returns |
| `db_add(table, object)`, `db_get(table, id)`, `db_update(table, id, changes)`, `db_delete(table, id)` | database; `--db` uses `SARALSCRIPT_DB` |
| `db_all(table)`, `db_page(table, skip, count)`, `db_find(table, field, value)`, `db_count(table)` | read and search |
| `password_problem(text)`, `hash_password(text)`, `check_password(text, saved_or_null)` | passwords |
| `random_token()`, `now()` | secret code; seconds since 1970 |
| `end_sessions(name, value)` | log out other browsers |
| `match_path("/blog/:name", path)`, `slug(text)` | routes and clean addresses |
| `redirect_permanent("/path")`, `reply_xml(text)`, `reply_text(text)`, `json_ld(object)` | for search engines |
| `save_upload(file)`, `send_upload(name)`, `delete_upload(name)` | uploaded files |
| `on_socket(function)`, `ws_join(client, room)`, `ws_send(client, value)`, `ws_broadcast(room, value)` | live messages |
| `send_email(to, subject, text)` | needs `--email` |
| `payment_link(paise, description)`, `payment_status(id)` | needs `--payments` |
| `every(seconds, f)`, `after(seconds, f)`, `daily("09:30", f)` | needs `--jobs` |
| `use(package, function_or_null, inputs)` | needs `--use=package` |
| `video_cut(in, out, start, seconds)`, `video_resize(in, out, width)`, `video_audio(in, out)` | needs `--video` |

## Web apps

A page function gets `request` with `method`, `path`, `query`, `form`, `json`, `files`, `session` and `ip`. A socket function gets `event` with `type`, `client`, `text`, `session` and `ip`. CSS and JavaScript go in a `public/` folder next to the program; inline `<script>` is blocked. Build HTML with `html()` and join the results with `+`. Run with `--web`, or `--web-host=name` to put it online behind HTTPS.
