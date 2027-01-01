# 13. Databases

Your program uses the same functions whichever database is behind them.

| Function | Does |
|---|---|
| `db_add(table, object)` | saves it and returns it with a new `id` |
| `db_all(table)` | list of everything in the table |
| `db_page(table, skip, count)` | part of the table, at most 1000 records |
| `db_find(table, field, value)` | records whose field has exactly this value |
| `db_count(table)` | how many records there are |
| `db_get(table, id)` | one record, or `null` |
| `db_update(table, id, changes)` | changes some names, returns the record or `null` |
| `db_delete(table, id)` | `true` if it was there |

```saralscript
pen = db_add("items", { name: "pen", price: 10 })
db_add("items", { name: "book", price: 50 })
db_update("items", pen.id, { price: 12 })
pr db_get("items", pen.id).price
pr db_find("items", "name", "book")[0].id
pr db_count("items")
```

```text
12
2
2
```

A table name uses small letters, numbers and `_`. A record is at most 100 KB. Values are never read as database commands, so visitor text cannot change a query.

## Built in: SQLite

With no setup at all, data is kept in `data/app.db`, up to 1 GB. It is part of Node.js. Copy that file to back up your app.

## PostgreSQL, MySQL and MongoDB

Put the address in `SARALSCRIPT_DB` and add `--db`. The program does not change, and it cannot see the address or password.

PostgreSQL:

```bash
SARALSCRIPT_DB="postgres://user:password@host:5432/name?sslmode=verify-full" saralscript --web --db app.saral
```

MySQL 8:

```bash
SARALSCRIPT_DB='mysql://user:password@host:3306/name?ssl={"rejectUnauthorized":true}' saralscript --web --db app.saral
```

MongoDB:

```bash
SARALSCRIPT_DB="mongodb+srv://user:password@host/name" saralscript --web --db app.saral
```

- Use TLS (the settings above) for a database on another computer.
- For MySQL on your own computer without TLS, end the address with `?allowPublicKeyRetrieval=true`.
- Create the database first. Tables (collections in MongoDB) are made for you, named `t_` and your table name.
- SaralScript keeps each record as one JSON document. It does not read tables that other programs made, and you cannot write your own SQL.
- The three have been tested with PostgreSQL 17, MySQL 8.4 and a local MongoDB server. Hosted database services have not been tested.

Other databases, such as Redis or Oracle, are not supported.

Next: [Uploads, live messages, email and payments](14-uploads-live-email-payments.md)
