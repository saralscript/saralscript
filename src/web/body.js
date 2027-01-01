'use strict';

// Reads what a visitor sends: a form, JSON or a file upload

const BODY_TYPES = ['application/x-www-form-urlencoded', 'application/json', 'multipart/form-data'];
const MAX_BODY_BYTES = 64_000;
const MAX_UPLOAD_BYTES = 10_000_000;
const MAX_UPLOAD_FILES = 5;
const MAX_UPLOAD_FIELDS = 100;
const MAX_UPLOADS_AT_ONCE = 10;

// Splits a file upload into its text fields and files
async function splitUpload(bytes, contentType) {
  const form = await new Response(bytes, { headers: { 'content-type': contentType } }).formData();
  const fields = [];
  const files = [];
  let text = 0;
  for (const [name, value] of form) {
    if (typeof value === 'string') {
      text += name.length + value.length;
      if (text > MAX_BODY_BYTES || fields.length >= MAX_UPLOAD_FIELDS) throw new Error('too many fields');
      fields.push([name, value]);
    } else if (value.size > 0 || value.name) {
      if (files.length >= MAX_UPLOAD_FILES) throw new Error('too many files');
      files.push({ field: name, name: value.name, bytes: Buffer.from(await value.arrayBuffer()) });
    }
  }
  return { fields, files };
}

const refuse = (status, message) => ({ status, message });

function createBodyReader() {
  let uploading = 0;

  // Calls done({ body, upload }) or done(null, { status, message })
  return function read(request, response, done) {
    const contentType = request.headers['content-type'] ?? '';
    const type = contentType.split(';')[0].trim().toLowerCase();
    const multipart = type === 'multipart/form-data';
    const limit = multipart ? MAX_UPLOAD_BYTES : MAX_BODY_BYTES;
    if (multipart) {
      if (uploading >= MAX_UPLOADS_AT_ONCE) return done(null, refuse(503, 'Too many uploads, try again'));
      uploading++;
      response.on('close', () => { uploading--; });
    }

    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
    });
    request.on('end', async () => {
      if (size > limit) return done(null, refuse(413, 'That is too much data'));
      if (size > 0 && !BODY_TYPES.includes(type)) return done(null, refuse(415, 'Send a form or JSON'));
      const bytes = Buffer.concat(chunks);
      if (!multipart) return done({ body: bytes.toString('utf8') });
      try {
        return done({ body: '', upload: await splitUpload(bytes, contentType) });
      } catch {
        return done(null, refuse(400, 'The upload could not be read'));
      }
    });
    return undefined;
  };
}

module.exports = { createBodyReader };
