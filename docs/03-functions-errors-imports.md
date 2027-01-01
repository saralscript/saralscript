# 3. Functions, errors and imports

## Functions

```saralscript
function add(a, b) {
  return a + b
}
print add(2, 3)
```

```text
5
```

## Errors

`try` runs code, and `catch` receives the message if something goes wrong. `throw` raises your own error.

```saralscript
function divide(a, b) {
  if b == 0 {
    throw "b must not be zero"
  }
  return a / b
}

try {
  print divide(1, 0)
} catch problem {
  print "Problem:", problem
}
```

```text
Problem: b must not be zero
```

Limit errors (endless loop, too much memory) cannot be caught.

## Imports

`import()` runs another `.saral` file once and returns its names as an object. The path starts from the program's folder.

```saralscript
# file: shapes.saral
function area(width, height) {
  return width * height
}
```

```saralscript
let shapes = import("shapes.saral")
print shapes.area(3, 4)
```

```text
12
```

Next: [Lists, objects, text and JSON](04-data-and-text.md)
