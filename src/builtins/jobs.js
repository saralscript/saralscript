'use strict';

const { isFunction } = require('../language/values');

function register({
  native, jobs, invoke, need, outside, context,
}) {
  function prepare(handler, who, line) {
    need(jobs, 'Jobs are off. Run with --jobs', line);
    need(isFunction(handler) && !handler.native && handler.params.length === 0,
      `${who}() needs a function with no inputs`, line);
    // limits for one visitor still apply to work that visitor started
    const { ip } = context;
    return () => {
      context.ip = ip;
      try {
        invoke(handler);
      } finally {
        context.ip = null;
      }
    };
  }
  const needSeconds = (seconds, who, line) =>
    need(Number.isFinite(seconds) && seconds >= 1 && seconds <= 2_000_000,
      `${who}() needs a number of seconds from 1 to 2000000`, line);

  native('every', 2, ([seconds, handler], line) => {
    const work = prepare(handler, 'every', line);
    needSeconds(seconds, 'every', line);
    outside(line, 'The job could not be set', () => jobs.every(seconds, work));
    return null;
  });
  native('after', 2, ([seconds, handler], line) => {
    const work = prepare(handler, 'after', line);
    needSeconds(seconds, 'after', line);
    outside(line, 'The job could not be set', () => jobs.after(seconds, work));
    return null;
  });
  native('daily', 2, ([time, handler], line) => {
    const work = prepare(handler, 'daily', line);
    const parts = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(typeof time === 'string' ? time : '');
    need(parts, 'daily() needs a time such as "09:30"', line);
    outside(line, 'The job could not be set', () => jobs.daily(Number(parts[1]), Number(parts[2]), work));
    return null;
  });
}

module.exports = register;
