'use strict';

// What every database accepts. Checked here so all of them behave the same.
const { SaralScriptError } = require('../language/error');

const MAX_RECORD_BYTES = 100_000;

// table and field names cannot be passed as values, so they are checked strictly
function checkTable(name) {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{0,39}$/.test(name)) {
    throw new SaralScriptError('A table name uses small letters, numbers and _');
  }
}

function checkSearch(field, value) {
  if (typeof field !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(field)) {
    throw new SaralScriptError('This is not a valid field name');
  }
  // objects are refused: a database could read them as search commands
  if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
    throw new SaralScriptError('Search for text, a number, true, false or null');
  }
}

// the record as JSON text, without its id
function pack({ id, ...record }) {
  const text = JSON.stringify(record);
  if (Buffer.byteLength(text) > MAX_RECORD_BYTES) throw new SaralScriptError('This record is too large');
  return text;
}

module.exports = { checkTable, checkSearch, pack };
