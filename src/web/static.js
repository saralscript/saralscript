'use strict';

// Sends files from the app's public folder, and nothing else
const fs = require('node:fs');
const path = require('node:path');

const FILE_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
const MAX_FILE_BYTES = 5_000_000;

// Reads a file from the public folder, or returns null
function publicFile(folder, urlPath) {
  if (!folder) return null;
  try {
    const parts = decodeURIComponent(urlPath).split('/').filter(Boolean);
    if (parts.length === 0 || parts.some((p) => p.startsWith('.') || /[\\\0]/.test(p))) return null;
    const type = FILE_TYPES[path.extname(parts.at(-1)).toLowerCase()];
    if (!type) return null;

    const root = path.join(folder, 'public');
    if (fs.lstatSync(root).isSymbolicLink()) return null;
    const realRoot = fs.realpathSync(root);
    const file = fs.realpathSync(path.join(realRoot, ...parts));
    if (!file.startsWith(realRoot + path.sep)) return null;

    const stats = fs.statSync(file);
    if (!stats.isFile() || stats.size > MAX_FILE_BYTES) return null;
    return { type, body: fs.readFileSync(file) };
  } catch {
    return null;
  }
}

module.exports = { publicFile, FILE_TYPES };
