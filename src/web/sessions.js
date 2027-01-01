'use strict';

// Login sessions, kept in memory. The browser only holds a random id.
const crypto = require('node:crypto');

const MAX_SESSIONS = 10_000;
const SESSION_SECONDS = 24 * 60 * 60;

function createSessions({ secure }) {
  const sessions = new Map();
  const cookieName = secure ? '__Host-sid' : 'sid';
  const cookie = (value, seconds) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`;

  return {
    find(header = '') {
      for (const part of header.split(';')) {
        const [name, id] = part.trim().split('=');
        if (name !== cookieName) continue;
        const session = sessions.get(id);
        if (session && session.expires > Date.now()) return { id, data: session.data };
        sessions.delete(id);
      }
      return { id: null, data: '{}' };
    },
    // Returns the Set-Cookie value if the program changed the session
    save(old, data) {
      if (data === undefined || data === old.data) return null;
      sessions.delete(old.id);
      if (data === '{}') return cookie('', 0);
      // a new id after every change, so an id known before login is useless after it
      const id = crypto.randomBytes(32).toString('base64url');
      if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
      sessions.set(id, { data, expires: Date.now() + SESSION_SECONDS * 1000 });
      return cookie(id, SESSION_SECONDS);
    },
    // Ends every session except `keep` that holds this value, and returns their ids
    end(name, value, keep) {
      const ended = [];
      for (const [id, session] of sessions) {
        const data = JSON.parse(session.data);
        if (id !== keep && Object.hasOwn(data, name) && data[name] === value) {
          sessions.delete(id);
          ended.push(id);
        }
      }
      return ended;
    },
  };
}

module.exports = { createSessions };
