'use strict';

async function connect(url, mongodb = require('mongodb')) {
  const client = new mongodb.MongoClient(url, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
  await client.connect();
  const database = client.db();
  const counters = database.collection('saralscript_counters');
  const table = (name) => database.collection(`t_${name}`);
  const unpack = ({ _id, data }) => ({ ...data, id: _id });
  const rows = async (name, filter, skip, count) => {
    // in MongoDB a limit of 0 means no limit
    if (count === 0) return [];
    return (await table(name).find(filter).sort({ _id: 1 }).skip(skip).limit(count).toArray()).map(unpack);
  };
  const get = async (name, id) => {
    const found = await table(name).findOne({ _id: id });
    return found ? unpack(found) : null;
  };

  return {
    get,
    async add(name, text) {
      // numbers for ids, like the other databases
      const { next } = await counters.findOneAndUpdate(
        { _id: name }, { $inc: { next: 1 } }, { upsert: true, returnDocument: 'after' },
      );
      await table(name).insertOne({ _id: next, data: JSON.parse(text) });
      return next;
    },
    list: (name, skip, count) => rows(name, {}, skip, count),
    // the field name and value are checked before they get here
    find: (name, field, value, count) =>
      rows(name, { [`data.${field}`]: { $eq: value, $not: { $type: 'array' } } }, 0, count),
    count: (name) => table(name).countDocuments(),
    async update(name, id, changes) {
      const old = await get(name, id);
      if (!old) return null;
      const next = { ...old, ...JSON.parse(changes), id };
      const { id: skip, ...data } = next;
      await table(name).replaceOne({ _id: id }, { data });
      return next;
    },
    async remove(name, id) {
      return (await table(name).deleteOne({ _id: id })).deletedCount > 0;
    },
    close: () => client.close(),
  };
}

module.exports = { connect };
