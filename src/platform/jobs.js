'use strict';

// Work that happens later or again and again, while the program is running
const { SaralScriptError } = require('../language/error');

const MAX_JOBS = 20;

function createJobs({ log = console.error } = {}) {
  const timers = new Set();
  let waiting = 0;

  function reserve() {
    if (waiting >= MAX_JOBS) throw new SaralScriptError(`At most ${MAX_JOBS} jobs can wait at once`);
    waiting++;
  }
  // a job that fails is reported, and the others carry on
  function attempt(work) {
    try {
      work();
    } catch (error) {
      log(`Job failed: ${error}`);
    }
  }
  function once(milliseconds, work) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      work();
    }, milliseconds);
    timers.add(timer);
  }

  return {
    every(seconds, work) {
      reserve();
      timers.add(setInterval(() => attempt(work), seconds * 1000));
    },
    after(seconds, work) {
      reserve();
      once(seconds * 1000, () => {
        waiting--;
        attempt(work);
      });
    },
    // at this time of day, in the computer's own time zone
    daily(hour, minute, work) {
      reserve();
      const plan = (later) => {
        const next = new Date(later);
        next.setHours(hour, minute, 0, 0);
        if (next.getTime() <= later) next.setDate(next.getDate() + 1);
        once(next.getTime() - Date.now(), () => {
          attempt(work);
          // counted from the planned time, so an early timer cannot run it twice
          plan(Math.max(Date.now(), next.getTime()));
        });
      };
      plan(Date.now());
    },
    close() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      waiting = 0;
    },
  };
}

module.exports = { createJobs };
