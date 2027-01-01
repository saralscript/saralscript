'use strict';

// A small WebSocket server (RFC 6455) for short text messages
const crypto = require('node:crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE_BYTES = 16_000;
const MAX_CLIENTS = 500;
const MAX_CLIENTS_PER_ADDRESS = 20;
const MAX_MESSAGES_PER_SECOND = 20;
const MAX_WAITING_BYTES = 1_000_000;

function frame(opcode, data) {
  const size = data.length;
  let header;
  if (size < 126) header = Buffer.from([0x80 | opcode, size]);
  else if (size < 65_536) header = Buffer.from([0x80 | opcode, 126, size >> 8, size & 255]);
  else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(size), 2);
  }
  return Buffer.concat([header, data]);
}

function createSockets({ onEvent, log }) {
  const clients = new Map();
  let nextId = 1;

  function write(client, opcode, data) {
    // a visitor who does not read cannot make the server keep everything in memory
    if (client.socket.writableLength > MAX_WAITING_BYTES) return client.socket.destroy();
    return client.socket.write(frame(opcode, data));
  }

  function emit(type, client, text = '') {
    try {
      onEvent({ type, client: client.id, text, session: client.session, ip: client.ip });
    } catch (error) {
      log(String(error));
    }
  }

  function drop(client, code) {
    if (!clients.delete(client.id)) return;
    if (code && !client.socket.destroyed) {
      client.socket.end(frame(0x8, Buffer.from([code >> 8, code & 255])));
    }
    setTimeout(() => client.socket.destroy(), 1000).unref();
    setImmediate(() => emit('close', client));
  }

  function receive(client, chunk) {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    while (clients.has(client.id) && client.buffer.length >= 2) {
      const [first, second] = client.buffer;
      const opcode = first & 0x0f;
      let size = second & 0x7f;
      let offset = 2;
      // browsers always mask; no extensions were agreed
      if (!(second & 0x80) || first & 0x70) return drop(client, 1002);
      if (size === 127) return drop(client, 1009);
      if (size === 126) {
        if (client.buffer.length < 4) return undefined;
        size = client.buffer.readUInt16BE(2);
        offset = 4;
      }
      if (size > MAX_MESSAGE_BYTES) return drop(client, 1009);
      // control frames are short and never split
      if (opcode >= 0x8 && (size > 125 || !(first & 0x80))) return drop(client, 1002);
      if (client.buffer.length < offset + 4 + size) return undefined;

      const mask = client.buffer.subarray(offset, offset + 4);
      const data = Buffer.from(client.buffer.subarray(offset + 4, offset + 4 + size));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
      client.buffer = client.buffer.subarray(offset + 4 + size);

      const now = Date.now();
      client.recent = client.recent.filter((time) => time > now - 1000);
      client.recent.push(now);
      if (client.recent.length > MAX_MESSAGES_PER_SECOND) return drop(client, 1008);

      if (opcode === 0x8) return drop(client, 1000);
      if (opcode === 0x9) write(client, 0xa, data);
      else if (opcode === 0xa) client.alive = true;
      else if (opcode === 0x1 && first & 0x80) {
        let text;
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(data);
        } catch {
          return drop(client, 1007);
        }
        emit('message', client, text);
      } else return drop(client, 1003);
    }
    return undefined;
  }

  // removes visitors who went away without saying so
  const heartbeat = setInterval(() => {
    for (const client of clients.values()) {
      if (!client.alive) drop(client);
      else {
        client.alive = false;
        write(client, 0x9, Buffer.alloc(0));
      }
    }
  }, 30_000);
  heartbeat.unref();

  return {
    accept(request, socket, head, { sessionId, session, ip }) {
      const key = request.headers['sec-websocket-key'];
      const same = [...clients.values()].filter((client) => client.ip === ip).length;
      if (!key || request.headers['sec-websocket-version'] !== '13'
        || clients.size >= MAX_CLIENTS || same >= MAX_CLIENTS_PER_ADDRESS) {
        return socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      }
      const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
      socket.setTimeout(0);
      const client = {
        id: nextId++, socket, sessionId, session, ip, rooms: new Set(), buffer: Buffer.alloc(0), recent: [], alive: true,
      };
      clients.set(client.id, client);
      socket.on('data', (chunk) => receive(client, chunk));
      socket.on('error', () => drop(client));
      socket.on('close', () => drop(client));
      emit('open', client);
      if (head.length) receive(client, head);
      return undefined;
    },
    send(id, text) {
      const client = clients.get(id);
      if (client) write(client, 0x1, Buffer.from(text));
      return Boolean(client);
    },
    join(id, room) {
      const client = clients.get(id);
      if (client && client.rooms.size < 20) client.rooms.add(room);
      return Boolean(client);
    },
    broadcast(room, text) {
      const data = Buffer.from(text);
      let count = 0;
      for (const client of clients.values()) {
        if (client.rooms.has(room)) {
          write(client, 0x1, data);
          count++;
        }
      }
      return count;
    },
    // when someone logs in or out, their open connections must not keep the old identity
    dropSession(sessionId) {
      if (!sessionId) return;
      for (const client of [...clients.values()]) {
        if (client.sessionId === sessionId) drop(client, 1008);
      }
    },
    closeAll() {
      clearInterval(heartbeat);
      for (const client of clients.values()) client.socket.destroy();
      clients.clear();
    },
  };
}

module.exports = { createSockets };
