'use strict';

// Counts events per key inside a moving time window, to slow down guessing and abuse
function createLimiter({ max, windowMs, size = 10_000 }) {
  const events = new Map();

  const recent = (key) => {
    const list = (events.get(key) ?? []).filter((time) => time > Date.now() - windowMs);
    if (list.length) events.set(key, list);
    else events.delete(key);
    return list;
  };

  return {
    full: (key) => recent(key).length >= max,
    hit(key) {
      const list = recent(key);
      if (!events.has(key) && events.size >= size) events.delete(events.keys().next().value);
      events.set(key, [...list, Date.now()].slice(-max));
    },
    clear: (key) => events.delete(key),
  };
}

module.exports = { createLimiter };
