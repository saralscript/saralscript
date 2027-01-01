# 10. Reference

This page is short enough to paste into an AI assistant so it can write SaralScript correctly.

## Syntax

- Files end in `.saral`. One statement per line. Blocks use `{ }`. Comments start with `#`.
- `let x = 1`, then `x = 2`
- `print a, b`
- `if cond { } else if cond { } else { }`
- `while cond { }`, `for i = 1 to 10 { }`, `for item in list { }`, `break`, `continue`
- `function name(a, b) { return a }`
- `try { } catch message { }`, `throw "text"`
- Values: numbers, `"text"`, `true`, `false`, `null`, `[1, 2]`, `{ name: "x" }`
- Access: `list[0]`, `object.name`, `object["name"]`
- Operators: `+ - * / %`, `== != < > <= >=`, `and or not`
- Text escapes: `\n`, `\t`, `\"`, `\\`
- There are no classes, anonymous functions or `null` checks with `?.`.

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
| `video_cut(in, out, start, seconds)`, `video_resize(in, out, width)`, `video_audio(in, out)` | needs `--video` |
