'use strict';

// Files, AI, internet and video: everything that leaves the program
const { limitError } = require('../language/values');

function register({
  native, limits, counts, makeText, show, files, net, video, ai, need, needText, outside,
}) {
  // ---- files ----

  function useFile(name, line, action) {
    need(files, 'File access is not available here', line);
    need(typeof name === 'string' && name !== '', 'Give the file name as text', line);
    return outside(line, `Could not use the file: ${name}`, action);
  }
  native('read_file', 1, ([name], line) => useFile(name, line, () => makeText(files.read(name), line)));
  native('write_file', 2, ([name, value], line) => useFile(name, line, () => {
    if (++counts.writes > limits.writes) throw limitError('Too many file writes', line);
    files.write(name, makeText(value, line));
    return null;
  }));
  native('file_exists', 1, ([name], line) => useFile(name, line, () => files.exists(name)));

  // ---- AI, internet, website, video: off unless switched on ----

  // counted over the whole life of the program, because every call costs money
  let aiCalls = 0;
  native('ask_ai', 1, ([prompt], line) => {
    need(ai, 'AI is off. Run with --ai', line);
    needText(prompt, 'ask_ai', line);
    if (++aiCalls > limits.aiCalls) throw limitError('Too many AI requests', line);
    return makeText(outside(line, 'The AI request failed', () => ai.ask(prompt)), line);
  });

  native('fetch', 1, ([url], line) => {
    need(net, 'Internet is off. Run with --net=site.com', line);
    needText(url, 'fetch', line);
    if (++counts.requests > limits.requests) throw limitError('Too many internet requests', line);
    return makeText(outside(line, 'The internet request failed', () => net.get(url)), line);
  });

  function editVideo(name, line, action) {
    need(video, 'Video editing is off. Run with --video', line);
    if (++counts.videos > limits.videos) throw limitError('Too many video jobs', line);
    outside(line, `The video job failed: ${show(name)}`, action);
    return null;
  }
  native('video_cut', 4, ([from, to, start, seconds], line) =>
    editVideo(from, line, () => video.cut(from, to, start, seconds)));
  native('video_resize', 3, ([from, to, width], line) =>
    editVideo(from, line, () => video.resize(from, to, width)));
  native('video_audio', 2, ([from, to], line) =>
    editVideo(from, line, () => video.audio(from, to)));
}

module.exports = register;
