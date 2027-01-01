'use strict';

// Websites: what a page function receives and returns, sessions and WebSocket
const { limitError, isFunction, render } = require('../language/values');

function register({
  native, limits, use, makeText, web, invoke, need, outside, fromJson, replies, makeReply, received, context,
}) {
  const needWeb = (line) => need(web, 'Websites are off. Run with --web', line);
  const needStatus = (status, line) =>
    need(Number.isInteger(status) && status >= 200 && status <= 599, 'A status is a number from 200 to 599', line);
  const needHandler = (handler, who, line) =>
    need(isFunction(handler) && !handler.native && handler.params.length === 1,
      `${who}() needs a function with one input`, line);
  const toJson = (value, line) => makeText(outside(line, 'Could not make JSON', () => render(value, limits, true)), line);

  // remembers who is asking while the program's function runs
  function runFor(ip, handler, makeInput) {
    context.ip = ip ?? null;
    try {
      return invoke(handler, makeInput);
    } finally {
      context.ip = null;
    }
  }

  native('reply', 2, ([status, page], line) => {
    needStatus(status, line);
    return makeReply({ status, body: makeText(page, line) });
  });
  native('reply_json', 2, ([status, value], line) => {
    needStatus(status, line);
    return makeReply({ status, body: toJson(value, line), type: 'application/json; charset=utf-8' });
  });
  native('redirect', 1, ([location], line) => {
    // only pages of this website, so nobody can be sent to a fake copy elsewhere
    need(typeof location === 'string' && /^\/(?![/\\])[\x21-\x5b\x5d-\x7e]*$/.test(location),
      'redirect() needs a page of this website, such as "/login"', line);
    return makeReply({ status: 303, body: '', location });
  });

  native('redirect_permanent', 1, ([location], line) => {
    need(typeof location === 'string' && /^\/(?![/\\])[\x21-\x5b\x5d-\x7e]*$/.test(location),
      'redirect_permanent() needs a page of this website, such as "/new-name"', line);
    return makeReply({ status: 301, body: '', location });
  });

  // ---- routes and search engines ----

  // match_path("/blog/:name", request.path) gives { name: ... }, or null if the path is another one
  native('match_path', 2, ([pattern, path], line) => {
    need(typeof pattern === 'string' && typeof path === 'string', 'match_path() needs a pattern and a path', line);
    const parts = (text) => text.split('/').filter(Boolean);
    const wanted = parts(pattern);
    const given = parts(path);
    if (wanted.length !== given.length) return null;
    const found = new Map();
    for (const [i, part] of given.entries()) {
      let value;
      try {
        value = decodeURIComponent(part);
      } catch {
        return null;
      }
      if (wanted[i].startsWith(':')) found.set(wanted[i].slice(1), makeText(value, line));
      else if (wanted[i] !== value) return null;
    }
    return found;
  });
  // "My First Post!" -> "my-first-post", for addresses people and search engines can read
  native('slug', 1, ([text], line) => {
    need(typeof text === 'string', 'slug() needs text', line);
    const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    return makeText(words.join('-'), line);
  });
  native('reply_xml', 1, ([text], line) =>
    makeReply({ status: 200, body: makeText(text, line), type: 'application/xml; charset=utf-8' }));
  native('reply_text', 1, ([text], line) =>
    makeReply({ status: 200, body: makeText(text, line), type: 'text/plain; charset=utf-8' }));
  // structured data that search engines read; '<' is escaped so a value cannot end the tag
  native('json_ld', 1, ([value], line) => {
    need(value instanceof Map, 'json_ld() needs an object', line);
    const data = toJson(value, line).replace(/</g, '\\u003c');
    return makeText(`<script type="application/ld+json">${data}</script>`, line);
  });

  // The object the page function receives
  function makeRequest({ method, path, query, body = '', type = '', session, upload, ip }) {
    const form = type === 'application/x-www-form-urlencoded'
      ? new Map(new URLSearchParams(body))
      : new Map(upload?.fields);
    const files = new Map((upload?.files ?? []).map(({ field, name, bytes }) => {
      const file = new Map([['name', name.replace(/[\x00-\x1f]/g, '').slice(-100)], ['size', bytes.length]]);
      received.set(file, { name, bytes });
      return [field, file];
    }));
    let json = null;
    if (type === 'application/json' && body !== '') {
      json = fromJson(outside(undefined, 'This is not valid JSON', () => JSON.parse(body)));
    }
    use(body.length, undefined);
    return new Map([
      ['method', method ?? 'GET'],
      ['path', path],
      ['query', new Map(query)],
      ['form', form],
      ['files', files],
      ['json', json],
      ['session', fromJson(JSON.parse(session ?? '{}'))],
      ['ip', ip ?? null],
    ]);
  }

  native('serve', 2, ([port, handler], line) => {
    needWeb(line);
    need(Number.isInteger(port) && port >= 1024 && port <= 65535, 'Use a port from 1024 to 65535', line);
    needHandler(handler, 'serve', line);
    outside(line, 'Could not start the website', () => web.serve(port, (incoming) => {
      let request;
      const result = runFor(incoming.ip, handler, () => (request = makeRequest(incoming)));

      // what the program left in request.session is remembered for this visitor
      const session = render(request.get('session') ?? new Map(), limits, true);
      if (session.length > 4000) throw limitError('The session holds too much data');
      const reply = replies.get(result) ?? { status: 200, body: makeText(result) };
      return { ...reply, session };
    }));
    return null;
  });

  // logs out every other browser that has this value in its session
  native('end_sessions', 2, ([name, value], line) => {
    needWeb(line);
    need(typeof name === 'string' && name !== '', 'end_sessions() needs the name used in the session', line);
    need(['string', 'number'].includes(typeof value), 'end_sessions() needs the user\'s id or name', line);
    return web.endSessions(name, value);
  });

  // ---- WebSocket ----

  const needClient = (client, line) => need(Number.isInteger(client), 'A client is the number from the event', line);
  const needRoom = (room, line) =>
    need(typeof room === 'string' && room !== '' && room.length <= 100, 'A room is a short name', line);
  function message(value, line) {
    const text = typeof value === 'string' ? value : toJson(value, line);
    if (text.length > 16_000) throw limitError('The message is too long', line);
    return text;
  }

  native('on_socket', 1, ([handler], line) => {
    needWeb(line);
    needHandler(handler, 'on_socket', line);
    outside(line, 'Could not set up the connection', () => web.onSocket(({ type, client, text, session, ip }) => {
      runFor(ip, handler, () => new Map([
        ['type', type],
        ['client', client],
        ['text', text],
        ['session', fromJson(JSON.parse(session))],
        ['ip', ip ?? null],
      ]));
    }));
    return null;
  });
  native('ws_send', 2, ([client, value], line) => {
    needWeb(line);
    needClient(client, line);
    return web.send(client, message(value, line));
  });
  native('ws_join', 2, ([client, room], line) => {
    needWeb(line);
    needClient(client, line);
    needRoom(room, line);
    return web.join(client, room);
  });
  native('ws_broadcast', 2, ([room, value], line) => {
    needWeb(line);
    needRoom(room, line);
    return web.broadcast(room, message(value, line));
  });
}

module.exports = register;
