'use strict';

const http = require('node:http');
const { SaralScriptError } = require('./error');

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  // pages cannot run scripts or load anything from elsewhere
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

// A website that only this computer can open
function createWeb({ log = console.error } = {}) {
  let server = null;

  return {
    serve(port, handle) {
      if (server) throw new SaralScriptError('One program can run only one website');
      const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
      const origins = hosts.map((host) => `http://${host}`);

      // refuse requests that come through another name or from another website
      const trusted = ({ headers }) => {
        const site = headers['sec-fetch-site'];
        return hosts.includes(headers.host)
          && (!headers.origin || origins.includes(headers.origin))
          && (!site || site === 'same-origin' || site === 'none');
      };

      server = http.createServer((request, response) => {
        const send = (status, body) => {
          response.writeHead(status, HEADERS);
          response.end(body);
        };
        if (!trusted(request)) return send(403, 'Forbidden');
        if (request.method !== 'GET') return send(405, 'Only GET is supported');

        try {
          const url = new URL(request.url, origins[0]);
          return send(200, handle({ path: url.pathname, query: url.searchParams }));
        } catch (error) {
          // details stay in the terminal, never on the page
          log(String(error));
          return send(500, 'Something went wrong');
        }
      });

      // slow or very many connections cannot tie up the server for long
      server.headersTimeout = 5_000;
      server.requestTimeout = 10_000;
      server.maxConnections = 50;

      server.on('error', (error) => {
        log(`Error: could not start the website (${error.code})`);
        process.exitCode = 1;
        server = null;
      });
      server.listen(port, '127.0.0.1', () => {
        log(`Website running at http://localhost:${port}  (press Ctrl+C to stop)`);
      });
    },
    close() {
      server?.close();
      server = null;
    },
  };
}

module.exports = { createWeb };
