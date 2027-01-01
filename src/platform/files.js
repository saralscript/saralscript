'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { SaralScriptError } = require('../language/error');

const MAX_FILE_BYTES = 1_000_000;

// File access limited to one folder and the folders inside it
function createFiles(folder) {
  const root = fs.realpathSync(folder);

  const blocked = () => new SaralScriptError('A program can only use files in its own folder');

  const isInside = (target) => {
    const relative = path.relative(root, target);
    return relative !== '..'
      && !relative.startsWith(`..${path.sep}`)
      && !path.isAbsolute(relative);
  };

  // Returns the real location of `name`, or throws if it leads outside the folder
  function locate(name) {
    if (path.isAbsolute(name)) throw blocked();
    const target = path.resolve(root, name);
    if (!isInside(target)) throw blocked();

    // follow links in the parent folders, then refuse a link as the file itself
    const real = path.join(fs.realpathSync(path.dirname(target)), path.basename(target));
    if (!isInside(real)) throw blocked();
    if (path.relative(root, real).split(path.sep).some((part) => part.startsWith('.'))) {
      throw new SaralScriptError('Hidden files (starting with a dot) are blocked');
    }
    if (fs.lstatSync(real, { throwIfNoEntry: false })?.isSymbolicLink()) throw blocked();
    return real;
  }

  return {
    locate,
    read(name) {
      const file = locate(name);
      const stats = fs.statSync(file);
      if (!stats.isFile()) throw new SaralScriptError(`This is not a file: ${name}`);
      if (stats.size > MAX_FILE_BYTES) throw new SaralScriptError(`File is too large: ${name}`);
      return fs.readFileSync(file, 'utf8');
    },
    write(name, text) {
      const file = locate(name);
      // a program must not create code that import() would then run, for example
      // code that came from the internet or from an AI answer
      if (/\.saral$/i.test(file.replace(/[. ]+$/, ''))) {
        throw new SaralScriptError('A program cannot write .saral files');
      }
      // files in public/ are sent to visitors as they are, including scripts
      const first = path.relative(root, file).split(path.sep)[0].replace(/[. ]+$/, '');
      if (first.toLowerCase() === 'public') {
        throw new SaralScriptError('A program cannot write into the public folder');
      }
      // a program must not change the code of packages, or what npm would run
      const parts = path.relative(root, file).split(path.sep).map((part) => part.replace(/[. ]+$/, '').toLowerCase());
      if (parts.includes('node_modules') || /^package(-lock)?\.json$/.test(parts.at(-1))) {
        throw new SaralScriptError('A program cannot change packages or package.json');
      }
      if (first.toLowerCase() === 'data' && /\.db(-\w+)?[. ]*$/i.test(file)) {
        throw new SaralScriptError('A program cannot write over the database file');
      }
      if (Buffer.byteLength(text) > MAX_FILE_BYTES) {
        throw new SaralScriptError('That is too much data to write to a file');
      }
      if (fs.statSync(file, { throwIfNoEntry: false })?.isFile() === false) {
        throw new SaralScriptError(`This is not a file: ${name}`);
      }
      fs.writeFileSync(file, text, 'utf8');
    },
    exists(name) {
      try {
        return fs.existsSync(locate(name));
      } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
      }
    },
  };
}

module.exports = { createFiles };
