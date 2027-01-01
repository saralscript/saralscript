# 4. Lists, objects, text and JSON

## Lists

Positions start at 0.

```saralscript
let fruits = ["apple", "mango"]
push(fruits, "kiwi")
fruits[0] = "banana"
print fruits, len(fruits), fruits[1]
print remove(fruits, 1)
print fruits, contains(fruits, "kiwi")
```

```text
[banana, mango, kiwi] 3 mango
mango
[banana, kiwi] true
```

## Objects

An object stores named values.

```saralscript
let user = { name: "Asha", age: 20 }
user.city = "Pune"
print user.name, user["age"]
print keys(user)

for key in user {
  print key, "=", user[key]
}

remove(user, "age")
print user, contains(user, "age")
```

```text
Asha 20
[name, age, city]
name = Asha
age = 20
city = Pune
{name: Asha, city: Pune} false
```

## Text

```saralscript
let parts = split("red,green,blue", ",")
print parts
print join(parts, " | ")
print upper("hi"), lower("HI"), trim("  x  ")
print replace("a-b-c", "-", "+")
```

```text
[red, green, blue]
red | green | blue
HI hi x
a+b+c
```

## JSON

```saralscript
let data = parse_json("{\"name\": \"Asha\", \"tags\": [1, 2]}")
print data.name, data.tags
print to_json(data)
```

```text
Asha [1, 2]
{"name": "Asha", "tags": [1, 2]}
```

Next: [Files](05-files.md)
