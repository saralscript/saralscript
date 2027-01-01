# 19. Jobs and npm packages

## Jobs: run work later or again and again

Switch them on with `--jobs`.

```saralscript
def clean_up():
    pr "cleaning"

def report():
    pr "good morning"

every(3600, clean_up)      # every hour
after(30, report)          # once, in 30 seconds
daily("09:30", report)     # every day at 09:30
```

- The function takes no inputs. At most 20 jobs can wait at once.
- `daily()` uses the computer's own time zone; many servers use UTC.
- Jobs live in memory: they stop when the program stops, and a time that passed while it was off is not made up.
- A job that fails is reported in the terminal and the others carry on.
- While a job runs, the website waits. Keep jobs short.

## npm packages

```bash
saralscript add slugify
```

```bash
saralscript --use=slugify app.saral
```

`use(package, function, inputs)` calls a function of a package and gives back its result:

```saralscript
title = use("slugify", null, ["Hello World"])          # the package itself is the function
ok = use("validator", "isEmail", ["asha@example.com"])  # a function inside the package
pr title, ok
```

Only data goes in and comes out (as JSON). A package cannot give you functions or objects with methods, and one call may take up to 10 seconds. Each call starts a new process, so it is not for thousands of calls.

### The safety check

`saralscript add` installs without letting the package run anything, then warns about known security holes (from npm), install commands, compiled code, very new or abandoned packages, and code that starts programs, reads files, uses the network, reads environment settings or builds code from text.

It reads the code for signs. It is not a virus scanner: a harmful package can hide what it does, and many good packages get a warning for an honest reason. Read the warnings and decide.

### The limits while your program runs

Each call runs in a separate Node.js process with no environment variables (so no keys), and under [Node's permission model](https://nodejs.org/api/permissions.html): it can read only `node_modules`, and cannot write files, start programs or threads. On Node.js 25 and newer the network is blocked too, unless you add `--use-net`.

**This is a seat belt, not a cage.** Node.js says its permission model does not protect against code written on purpose to get around it. A harmful package might also signal or slow down other programs. So use only packages you trust; for code from strangers, run the whole app in a container or on a separate computer.

Next: [Putting it online](15-putting-online.md)
