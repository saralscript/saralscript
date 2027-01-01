# 16. Writing rules

One page with every rule about how SaralScript is written.

## 1. Blocks

End the line with `:` and indent the lines below, or use `{ }`. Both mean the same.

```saralscript
fn sign(n):
    if n > 0:
        ret "plus"
    elif n < 0:
        ret "minus"
    else:
        ret "zero"

pr sign(5), sign(-2), sign(0)
```

```text
plus minus zero
```

- Nothing but a comment may follow the `:` on its line.
- Every line of a block is indented the same amount. Four spaces is a good choice. Do not mix tabs and spaces.
- A line that ends with an operator or a comma goes on to the next line. Inside `( )` and `[ ]`, indentation does not matter.
- A wrong indentation is an error with its line number. SaralScript does not guess.

## 2. Short keywords

| Short | Long form |
|---|---|
| `pr` | `print` |
| `fn` or `def` | `function` |
| `ret` | `return` |
| `elif` | `else if` |

Both forms work. The short words `pr`, `fn`, `def`, `ret` and `elif` are reserved: you cannot use them as names, and you get an error that says so. Inside an object, as in `{ def: 1 }`, they are fine.

## 3. Short function names

| Short | Long | Short | Long |
|---|---|---|---|
| `str` | `text` | `save` | `db_add` |
| `num` | `number` | `all` | `db_all` |
| `rand` | `random` | `get` | `db_get` |
| `add` | `push` | `find` | `db_find` |
| `has` | `contains` | `update` | `db_update` |
| `json` | `to_json` | `erase` | `db_delete` |
| `read` | `read_file` | `count` | `db_count` |
| `write` | `write_file` | `hash` | `hash_password` |
| `go` | `redirect` | `check` | `check_password` |
| `mail` | `send_email` | | |

These are not reserved. **Your own name always comes first**, so they can never clash with your program:

```saralscript
names = []
add(names, "Asha")
pr has(names, "Asha"), str(5) + str(5)

count = 0
count += 1
pr count
```

```text
true 55
1
```

## 4. Variables

- `x = 1` changes `x` if it exists, and creates it if not. A new name belongs to the function it is in.
- `let x = 1` always makes a new one in the current block, and is an error if that block already has it.
- `x += 1`, `-=`, `*=` and `/=` need a variable that exists.
- Inside a function, `=` changes an outer variable of the same name, but never replaces an outer function: it makes a local variable instead.

```saralscript
total = 0

fn line(text):
    ret "- " + text

fn record(amount):
    total += amount
    line = "saved " + amount
    ret line

pr record(5)
pr line(total)
```

```text
saved 5
- 5
```

## 5. Names and values

- A name starts with a letter or `_` and may contain digits. `Name` and `name` are different.
- Text uses double quotes: `"hello"`.
- A function needs brackets when you call it: `greet()`, `add(list, 1)`.
- Only `false` and `null` count as false.
