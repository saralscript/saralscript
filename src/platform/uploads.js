'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { SaralScriptError } = require('../language/error');

const MAX_TOTAL_BYTES = 500_000_000;

const starts = (...bytes) => (data) => bytes.every((byte, i) => data[i] === byte);

// Only kinds of file a browser cannot run as a page or script. No html, svg or js.
const KINDS = {
  png: { type: 'image/png', image: true, check: starts(0x89, 0x50, 0x4e, 0x47) },
  jpg: { type: 'image/jpeg', image: true, check: starts(0xff, 0xd8, 0xff) },
  jpeg: { type: 'image/jpeg', image: true, check: starts(0xff, 0xd8, 0xff) },
  gif: { type: 'image/gif', image: true, check: starts(0x47, 0x49, 0x46, 0x38) },
  webp: { type: 'image/webp', image: true, check: (d) => d.toString('latin1', 8, 12) === 'WEBP' },
  pdf: { type: 'application/pdf', check: starts(0x25, 0x50, 0x44, 0x46) },
  txt: { type: 'text/plain; charset=utf-8' },
  csv: { type: 'text/csv; charset=utf-8' },
  mp3: { type: 'audio/mpeg' },
  wav: { type: 'audio/wav' },
  mp4: { type: 'video/mp4' },
  mov: { type: 'video/quicktime' },
  webm: { type: 'video/webm' },
};

// Files sent in by visitors, kept in uploads/ under random names
function createUploads(folder) {
  const directory = path.join(folder, 'uploads');

  function prepare() {
    fs.mkdirSync(directory, { recursive: true });
    if (fs.lstatSync(directory).isSymbolicLink()) {
      throw new SaralScriptError('The uploads folder cannot be a link');
    }
  }

  // only names made by save() lead to a file; anything else is simply not found
  function locate(name) {
    const kind = /^[0-9a-f]{32}\.([a-z0-9]{2,4})$/.exec(typeof name === 'string' ? name : '')?.[1];
    if (!kind || !Object.hasOwn(KINDS, kind)) return null;
    return { file: path.join(directory, name), kind: KINDS[kind] };
  }

  return {
    save(bytes, original) {
      const extension = path.extname(String(original)).slice(1).toLowerCase();
      if (!Object.hasOwn(KINDS, extension)) {
        throw new SaralScriptError('This kind of file is not accepted');
      }
      const { check } = KINDS[extension];
      if (check && !check(bytes)) throw new SaralScriptError('The file is not what its name says');

      prepare();
      let total = bytes.length;
      for (const name of fs.readdirSync(directory)) total += fs.lstatSync(path.join(directory, name)).size;
      if (total > MAX_TOTAL_BYTES) throw new SaralScriptError('The uploads folder is full');

      const name = `${crypto.randomBytes(16).toString('hex')}.${extension}`;
      fs.writeFileSync(path.join(directory, name), bytes, { flag: 'wx', mode: 0o600 });
      return name;
    },
    read(name) {
      const found = locate(name);
      if (!found) return null;
      const { file, kind } = found;
      const stats = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!stats?.isFile()) return null;
      return { type: kind.type, image: Boolean(kind.image), body: fs.readFileSync(file) };
    },
    remove(name) {
      const file = locate(name)?.file;
      if (!file || !fs.existsSync(file)) return false;
      fs.rmSync(file);
      return true;
    },
  };
}

module.exports = { createUploads };
