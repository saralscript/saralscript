'use strict';

const { SaralScriptError } = require('./error');
const { limitError, isFunction, render } = require('./values');

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

// Adds the built-in functions. `runtime` is the interpreter's bookkeeping.
function registerBuiltins(runtime) {
  const {
    native, limits, counts, work, use, makeText, show,
    input, files, net, video, web, ai, invoke,
  } = runtime;

  const need = (ok, message, line) => {
    if (!ok) throw new SaralScriptError(message, line);
  };
  const needText = (value, who, line) =>
    need(typeof value === 'string', `${who}() needs text`, line);
  const checkSize = (size, line) => {
    if (size > limits.list) throw limitError('List became too large', line);
  };

  // Runs something outside the language and reports its failure as a SaralScript error
  function outside(line, failure, action) {
    try {
      return action();
    } catch (error) {
      if (error instanceof SaralScriptError) {
        error.line ??= line;
        throw error;
      }
      throw new SaralScriptError(failure, line);
    }
  }

  // ---- lists, objects, text ----

  native('len', 1, ([value], line) => {
    if (value instanceof Map) return value.size;
    need(typeof value === 'string' || Array.isArray(value), 'len() needs a list, object or text', line);
    return value.length;
  });
  native('push', 2, ([list, item], line) => {
    need(Array.isArray(list), 'The first input of push() must be a list', line);
    checkSize(list.length + 1, line);
    use(1, line);
    list.push(item);
    return list;
  });
  native('remove', 2, ([target, key], line) => {
    if (target instanceof Map) {
      need(target.has(key), `Name not found: ${show(key)}`, line);
      const value = target.get(key);
      target.delete(key);
      return value;
    }
    need(Array.isArray(target), 'remove() needs a list or object', line);
    need(Number.isInteger(key) && key >= 0 && key < target.length, `Index ${show(key)} is outside the list`, line);
    work(target.length, line);
    return target.splice(key, 1)[0];
  });
  native('contains', 2, ([target, item], line) => {
    if (target instanceof Map) return target.has(item);
    if (typeof target === 'string') {
      needText(item, 'contains', line);
      work(target.length / 100, line);
      return target.includes(item);
    }
    need(Array.isArray(target), 'contains() needs a list, object or text', line);
    work(target.length, line);
    return target.includes(item);
  });
  native('keys', 1, ([object], line) => {
    need(object instanceof Map, 'keys() needs an object', line);
    work(object.size, line);
    use(object.size, line);
    return Array.from(object.keys());
  });

  native('split', 2, ([text, separator], line) => {
    needText(text, 'split', line);
    needText(separator, 'split', line);
    const parts = separator === ''
      ? Array.from(text)
      : text.split(separator, limits.list + 1);
    checkSize(parts.length, line);
    work(parts.length, line);
    use(parts.length + text.length, line);
    return parts;
  });
  native('join', 2, ([list, separator], line) => {
    need(Array.isArray(list), 'join() needs a list', line);
    needText(separator, 'join', line);
    work(list.length, line);
    const parts = [];
    let length = 0;
    for (const item of list) {
      const text = render(item, limits);
      length += text.length + separator.length;
      if (length > limits.text) throw limitError('Text became too long', line);
      parts.push(text);
    }
    return makeText(parts.join(separator), line);
  });
  native('replace', 3, ([text, from, to], line) => {
    for (const value of [text, from, to]) needText(value, 'replace', line);
    need(from !== '', 'replace() cannot search for empty text', line);
    const parts = text.split(from);
    const length = text.length + (parts.length - 1) * (to.length - from.length);
    if (length > limits.text) throw limitError('Text became too long', line);
    work(parts.length, line);
    return makeText(parts.join(to), line);
  });
  native('trim', 1, ([text], line) => {
    needText(text, 'trim', line);
    return makeText(text.trim(), line);
  });
  native('lower', 1, ([text], line) => {
    needText(text, 'lower', line);
    return makeText(text.toLowerCase(), line);
  });
  native('upper', 1, ([text], line) => {
    needText(text, 'upper', line);
    return makeText(text.toUpperCase(), line);
  });

  // ---- safe HTML ----

  native('escape_html', 1, ([value], line) => makeText(escapeHtml(render(value, limits)), line));

  // html("<p>{name}</p>", data) fills the blanks and escapes every value
  native('html', 2, ([template, data], line) => {
    needText(template, 'html', line);
    need(data instanceof Map, 'The second input of html() must be an object', line);
    let length = template.length;
    const page = template.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (blank, name) => {
      need(data.has(name), `html() has no value for {${name}}`, line);
      work(1, line);
      const value = escapeHtml(render(data.get(name), limits));
      length += value.length;
      if (length > limits.text) throw limitError('Text became too long', line);
      return value;
    });
    return makeText(page, line);
  });

  // ---- JSON ----

  function fromJson(data, line, depth = 0) {
    use(1, line);
    if (typeof data === 'string') return makeText(data, line);
    if (data === null || typeof data !== 'object') return data;
    if (depth >= limits.nesting) throw limitError('Data is nested too deeply', line);
    const entries = Object.entries(data);
    checkSize(entries.length, line);
    work(entries.length, line);
    if (Array.isArray(data)) return data.map((item) => fromJson(item, line, depth + 1));
    return new Map(entries.map(([key, item]) => {
      use(key.length, line);
      return [key, fromJson(item, line, depth + 1)];
    }));
  }
  native('parse_json', 1, ([text], line) => {
    needText(text, 'parse_json', line);
    return fromJson(outside(line, 'This is not valid JSON', () => JSON.parse(text)), line);
  });
  native('to_json', 1, ([value], line) =>
    makeText(outside(line, 'Could not make JSON', () => render(value, limits, true)), line));

  // ---- basics ----

  native('input', 1, ([question], line) => makeText(input(makeText(question, line), line), line));
  native('number', 1, ([value], line) => {
    const result = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    need(typeof result === 'number' && Number.isFinite(result), `This is not a number: ${show(value)}`, line);
    return result;
  });
  native('text', 1, ([value], line) => makeText(value, line));
  native('random', 2, ([min, max], line) => {
    need(Number.isSafeInteger(min) && Number.isSafeInteger(max) && min <= max,
      'random(small, big) needs two whole numbers', line);
    return min + Math.floor(Math.random() * (max - min + 1));
  });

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

  native('serve', 2, ([port, handler], line) => {
    need(web, 'Websites are off. Run with --web', line);
    need(Number.isInteger(port) && port >= 1024 && port <= 65535, 'Use a port from 1024 to 65535', line);
    need(isFunction(handler) && !handler.native && handler.params.length === 1,
      'serve() needs a function with one input', line);
    outside(line, 'Could not start the website', () => web.serve(port, ({ path, query }) =>
      invoke(handler, new Map([['path', path], ['query', new Map(query)]]))));
    return null;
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

module.exports = { registerBuiltins };
