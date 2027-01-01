'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SaralScriptError } = require('../language/error');

// The input type is fixed by the file name, so that a disguised playlist
// cannot make FFmpeg open other files
const INPUTS = {
  mp4: 'mov', mov: 'mov', m4a: 'mov', mkv: 'matroska', webm: 'matroska', mp3: 'mp3', wav: 'wav',
};
const VIDEO = ['mp4', 'mov', 'mkv', 'webm'];
const AUDIO = ['mp3', 'wav', 'm4a'];

const extension = (name) => path.extname(name).slice(1).toLowerCase();

// Video editing with FFmpeg, on files inside the program's folder only
function createVideo(files, { run = spawnSync } = {}) {
  function job(from, to, { outputs, before = [], after = [] }) {
    if (typeof from !== 'string' || typeof to !== 'string') {
      throw new SaralScriptError('Give video file names as text');
    }
    if (!Object.hasOwn(INPUTS, extension(from))) {
      throw new SaralScriptError(`The input file must be one of: ${Object.keys(INPUTS).join(', ')}`);
    }
    if (!outputs.includes(extension(to))) {
      throw new SaralScriptError(`The output file must be one of: ${outputs.join(', ')}`);
    }

    const source = files.locate(from);
    const target = files.locate(to);
    const input = fs.statSync(source, { throwIfNoEntry: false });
    if (!input?.isFile()) throw new SaralScriptError(`Video file not found: ${from}`);
    const existing = fs.statSync(target, { throwIfNoEntry: false });
    if (source === target || (existing?.ino === input.ino && existing?.dev === input.dev)) {
      throw new SaralScriptError('Input and output must be different files');
    }

    // arguments go as a list, never through a shell
    const result = run('ffmpeg', [
      '-hide_banner', '-nostdin', '-loglevel', 'error', '-y',
      '-protocol_whitelist', 'file',
      '-f', INPUTS[extension(from)],
      ...before,
      '-i', `file:${source}`,
      ...after,
      `file:${target}`,
    ], { cwd: __dirname, encoding: 'utf8', timeout: 600_000 });

    if (result.error?.code === 'ENOENT') throw new SaralScriptError('FFmpeg is not installed');
    if (result.status !== 0) {
      const reason = (result.stderr ?? '').trim().split('\n').pop();
      throw new SaralScriptError(`FFmpeg failed: ${reason || 'timed out'}`);
    }
  }

  return {
    cut(from, to, start, seconds) {
      if (!Number.isFinite(start) || !Number.isFinite(seconds) || start < 0 || seconds <= 0) {
        throw new SaralScriptError('Give a valid start time and length in seconds');
      }
      job(from, to, {
        outputs: [...VIDEO, ...AUDIO],
        before: ['-ss', String(start)],
        after: ['-t', String(seconds)],
      });
    },
    resize(from, to, width) {
      if (!Number.isInteger(width) || width < 16 || width > 7680) {
        throw new SaralScriptError('Use a width from 16 to 7680');
      }
      job(from, to, { outputs: VIDEO, after: ['-vf', `scale=${width}:-2`] });
    },
    audio(from, to) {
      job(from, to, { outputs: AUDIO, after: ['-vn'] });
    },
  };
}

module.exports = { createVideo };
