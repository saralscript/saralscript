'use strict';

// A website. It listens on this computer only, unless a public host name is given.
const http = require('node:http');
const { SaralScriptError } = require('../language/error');
const { HEADERS } = require('./headers');
const { createGuard } = require('./guard');
const { createSessions } = require('./sessions');
const { createBodyReader } = require('./body');
const { publicFile } = require('./static');
const { createSockets } = require('./socket');

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

function createWeb({ log = console.error, folder = null, host = null, port: fixedPort = null } = {}) {
  let server = null;
  let sockets = null;
  let onSocket = null;
  // the session of the request being answered now
  let currentSession = null;
  const sessions = createSessions({ secure: Boolean(host) });
  const readBody = createBodyReader();

  const send = (response, status, body, headers = {}) => {
    response.writeHead(status, {
      'Content-Type': 'text/html; charset=utf-8',
      ...HEADERS,
      ...(host ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
      ...headers,
    });
    response.end(body);
  };

  // Runs the program's function and turns its result into an HTTP answer
  function answer({ request, response, handle, guard }, { body = '', upload } = {}) {
    try {
      const url = new URL(`http://app.invalid${request.url}`);
      const session = sessions.find(request.headers.cookie);
      currentSession = session.id;
      const result = handle({
        method: request.method === 'HEAD' ? 'GET' : request.method,
        path: url.pathname,
        query: url.searchParams,
        body,
        upload,
        type: (request.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase(),
        session: session.data,
        ip: guard.address(request),
      });
      if (typeof result === 'string') return send(response, 200, result);

      const headers = {};
      const setCookie = sessions.save(session, result.session);
      if (setCookie) {
        headers['Set-Cookie'] = setCookie;
        sockets?.dropSession(session.id);
      }
      if (result.type) headers['Content-Type'] = result.type;
      if (result.location) headers.Location = result.location;
      if (!result.file) return send(response, result.status, result.body, headers);

      headers['Content-Type'] = result.file.type;
      headers['Content-Security-Policy'] = "default-src 'none'; sandbox";
      // only pictures are shown in the page; everything else is downloaded
      if (!result.file.image) headers['Content-Disposition'] = 'attachment';
      return send(response, 200, result.file.body, headers);
    } catch (error) {
      // details stay in the terminal, never on the page
      log(String(error));
      return send(response, 500, 'Something went wrong');
    } finally {
      currentSession = null;
    }
  }

  function respond(request, response, handle, guard) {
    const visit = { request, response, handle, guard };
    if (!guard.allows(request)) return send(response, 403, 'Forbidden');
    if (!METHODS.includes(request.method)) return send(response, 405, 'Method not allowed');
    if (!request.url.startsWith('/')) return send(response, 400, 'Bad request');

    if (request.method === 'GET' || request.method === 'HEAD') {
      const file = publicFile(folder, request.url.split('?')[0]);
      // online, browsers may keep files for an hour, which makes pages load faster
      const keep = host ? 'public, max-age=3600' : 'no-cache';
      if (file) return send(response, 200, file.body, { 'Content-Type': file.type, 'Cache-Control': keep });
      return answer(visit);
    }
    return readBody(request, response, (content, refused) => (refused
      ? send(response, refused.status, refused.message)
      : answer(visit, content)));
  }

  function upgrade(request, socket, head, guard) {
    socket.on('error', () => {});
    // another website must not open a connection with a visitor's cookie
    if (!onSocket || request.url !== '/ws' || !guard.allowsSocket(request)) {
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    sockets ??= createSockets({ onEvent: onSocket, log });
    const session = sessions.find(request.headers.cookie);
    return sockets.accept(request, socket, head, {
      sessionId: session.id, session: session.data, ip: guard.address(request),
    });
  }

  return {
    onSocket(handle) {
      if (onSocket) throw new SaralScriptError('on_socket() can be used once');
      onSocket = handle;
    },
    send: (id, text) => sockets?.send(id, text) ?? false,
    join: (id, room) => sockets?.join(id, room) ?? false,
    broadcast: (room, text) => sockets?.broadcast(room, text) ?? 0,
    endSessions(name, value) {
      const ended = sessions.end(name, value, currentSession);
      for (const id of ended) sockets?.dropSession(id);
      return ended.length;
    },

    serve(wanted, handle) {
      if (server) throw new SaralScriptError('One program can run only one website');
      const port = fixedPort ?? wanted;
      const guard = createGuard({ host, port });

      server = http.createServer((request, response) => respond(request, response, handle, guard));
      server.on('upgrade', (request, socket, head) => upgrade(request, socket, head, guard));
      // slow or very many connections cannot tie up the server for long
      server.headersTimeout = 5_000;
      server.requestTimeout = 30_000;
      server.maxConnections = host ? 1000 : 100;

      server.on('error', (error) => {
        log(`Error: could not start the website (${error.code})`);
        process.exitCode = 1;
        server = null;
      });
      server.listen(port, host ? '0.0.0.0' : '127.0.0.1', () => {
        log(`Website running at ${host ? `https://${host} (port ${port})` : `http://localhost:${port}`}  (press Ctrl+C to stop)`);
      });
    },
    close() {
      sockets?.closeAll();
      server?.closeAllConnections();
      server?.close();
      server = null;
    },
  };
}

module.exports = { createWeb };
