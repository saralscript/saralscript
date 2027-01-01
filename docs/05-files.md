# 5. Files

A program can read and write files in **its own folder** and the folders inside it.

```saralscript
let file = "notes.txt"
write_file(file, "first line")

if file_exists(file) {
  write_file(file, read_file(file) + "\nsecond line")
}
print read_file(file)
```

```text
first line
second line
```

- `write_file()` replaces the whole file.
- Paths outside the folder, links and names starting with a dot (such as `.env`) are blocked.
- A program cannot write `.saral` files, so it cannot create code and then import it.
- One file can be up to 1 MB.

Give every program its own folder, because it can change any other file there.

Next: [Internet and AI](06-internet-and-ai.md)
