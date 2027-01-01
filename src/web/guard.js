'use strict';

// Decides which requests are let in, and who they come from

function createGuard({ host, port }) {
  const hosts = host ? [host, `${host}:443`] : [`localhost:${port}`, `127.0.0.1:${port}`];
  const origins = host ? [`https://${host}`] : hosts.map((name) => `http://${name}`);

  return {
    // refuse requests that come through another name or from another website
    allows({ headers, method }) {
      if (!hosts.includes(headers.host)) return false;
      const reading = method === 'GET' || method === 'HEAD';
      // anything that changes data must say it comes from this website (stops CSRF)
      if (!reading && !origins.includes(headers.origin)) return false;
      if (headers.origin && !origins.includes(headers.origin)) return false;
      const site = headers['sec-fetch-site'];
      if (!site || site === 'same-origin' || site === 'none') return true;
      // a public website may be opened from a link on another website
      return Boolean(host) && reading && headers['sec-fetch-mode'] === 'navigate';
    },
    // a WebSocket must always say which website opens it
    allowsSocket: ({ headers }) => hosts.includes(headers.host) && origins.includes(headers.origin),
    // online, the HTTPS proxy in front adds the visitor's address at the end of the list
    address({ headers, socket }) {
      const forwarded = host ? String(headers['x-forwarded-for'] ?? '').split(',').at(-1).trim() : '';
      return (forwarded || socket.remoteAddress || '').slice(0, 64);
    },
  };
}

module.exports = { createGuard };
