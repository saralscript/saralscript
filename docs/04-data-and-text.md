# 4. Lists, objects, text and JSON

## Lists

Positions start at 0.

```saralscript
fruits = ["apple", "mango"]
push(fruits, "kiwi")
fruits[0] = "banana"
pr fruits, len(fruits), fruits[1]
pr remove(fruits, 1)
pr fruits, contains(fruits, "kiwi")
```

```text
[banana, mango, kiwi] 3 mango
mango
[banana, kiwi] true
```

## Objects

An object stores named values.

```saralscript
user = { name: "Asha", age: 20 }
user.city = "Pune"
pr user.name, user["age"]
pr keys(user)

for key in user:
  pr key, "=", user[key]

remove(user, "age")
pr user, contains(user, "age")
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
parts = split("red,green,blue", ",")
pr parts
pr join(parts, " | ")
pr upper("hi"), lower("HI"), trim("  x  ")
pr replace("a-b-c", "-", "+")
```

```text
[red, green, blue]
red | green | blue
HI hi x
a+b+c
```

## JSON

```saralscript
data = parse_json("{\"name\": \"Asha\", \"tags\": [1, 2]}")
pr data.name, data.tags
pr to_json(data)
```

```text
Asha [1, 2]
{"name": "Asha", "tags": [1, 2]}
```

Next: [Files](05-files.md)
