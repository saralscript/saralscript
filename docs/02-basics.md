# 2. Basics

## Variables and values

`=` creates a variable, or changes it. Lines starting with `#` are comments. `pr` is short for `print`.

```saralscript
# numbers, text, true, false, null
age = 20
name = "Asha"
active = true
age += 1
pr name, age, active, null
```

```text
Asha 21 true null
```

## Operators

Math: `+ - * / %`. Compare: `== != < > <= >=`. Logic: `and`, `or`, `not`.

```saralscript
pr 2 + 3 * 4, 7 % 3, 10 / 4
pr 5 > 3 and not false
pr "Total: " + 10
```

```text
14 1 2.5
true
Total: 10
```

Only `false` and `null` count as false.

## Conditions

End the line with `:` and indent what belongs to it, as in Python. Braces `{ }` work too. All the rules are on [one page](16-writing-rules.md).

```saralscript
marks = 72
if marks >= 80:
  pr "Great"
elif marks >= 33:
  pr "Pass"
else:
  pr "Fail"
```

```text
Pass
```

## Loops

`for` counts from the first number to the last, including both. `break` leaves a loop and `continue` skips to the next round.

```saralscript
for i = 1 to 3:
  pr i

for letter in "ok":
  pr letter

n = 10
while n > 0:
  n -= 4
  if n < 5:
    break
pr n
```

```text
1
2
3
o
k
2
```

## Asking the user

`input()` returns text. Use `number()` to turn it into a number. It works when you run a file, not in interactive mode.

```saralscript
name = input("Your name: ")
pr "Hi", name
```

Next: [Functions, errors and imports](03-functions-errors-imports.md)
