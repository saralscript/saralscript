# 2. Basics

## Variables and values

`let` creates a variable. Use `=` without `let` to change it. Lines starting with `#` are comments.

```saralscript
# numbers, text, true, false, null
let age = 20
let name = "Asha"
let active = true
age = age + 1
print name, age, active, null
```

```text
Asha 21 true null
```

## Operators

Math: `+ - * / %`. Compare: `== != < > <= >=`. Logic: `and`, `or`, `not`.

```saralscript
print 2 + 3 * 4, 7 % 3, 10 / 4
print 5 > 3 and not false
print "Total: " + 10
```

```text
14 1 2.5
true
Total: 10
```

Only `false` and `null` count as false.

## Conditions

```saralscript
let marks = 72
if marks >= 80 {
  print "Great"
} else if marks >= 33 {
  print "Pass"
} else {
  print "Fail"
}
```

```text
Pass
```

## Loops

`for` counts from the first number to the last, including both. `break` leaves a loop and `continue` skips to the next round.

```saralscript
for i = 1 to 3 {
  print i
}

for letter in "ok" {
  print letter
}

let n = 10
while n > 0 {
  n = n - 4
  if n < 5 { break }
}
print n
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
let name = input("Your name: ")
print "Hi", name
```

Next: [Functions, errors and imports](03-functions-errors-imports.md)
