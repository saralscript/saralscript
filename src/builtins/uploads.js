'use strict';

const { limitError } = require('../language/values');

function register({
  native, limits, counts, makeText, uploads, need, outside, makeReply, received,
}) {
  function useUploads(line, action) {
    need(uploads, 'Uploads are not available here', line);
    return outside(line, 'The uploaded file could not be used', action);
  }
  native('save_upload', 1, ([file], line) => useUploads(line, () => {
    const content = received.get(file);
    need(content, 'save_upload() needs a file from request.files', line);
    if (++counts.saved > limits.saved) throw limitError('Too many files saved', line);
    return makeText(uploads.save(content.bytes, content.name), line);
  }));
  native('send_upload', 1, ([name], line) => useUploads(line, () => {
    const file = uploads.read(name);
    return file ? makeReply({ status: 200, file }) : makeReply({ status: 404, body: 'Not found' });
  }));
  native('delete_upload', 1, ([name], line) => useUploads(line, () => uploads.remove(name)));
}

module.exports = register;
