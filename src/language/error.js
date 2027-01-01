'use strict';

class SaralScriptError extends Error {
  constructor(message, line, atEnd = false) {
    super(message);
    this.name = 'SaralScriptError';
    this.line = line;
    // true when the code simply ended too early; the REPL then asks for more lines
    this.atEnd = atEnd;
    // true for limit errors, which a program cannot catch
    this.fatal = false;
  }

  toString() {
    return this.line ? `Error (line ${this.line}): ${this.message}` : `Error: ${this.message}`;
  }
}

module.exports = { SaralScriptError };
