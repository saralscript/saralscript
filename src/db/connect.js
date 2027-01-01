'use strict';

const DATABASES = {
  postgres: './postgres',
  postgresql: './postgres',
  mysql: './mysql',
  mongodb: './mongo',
  'mongodb+srv': './mongo',
};

const kind = (url) => /^([a-z+]+):\/\//i.exec(url)?.[1].toLowerCase();

const isSupported = (url) => Object.hasOwn(DATABASES, kind(url) ?? '');

const connect = (url, driver) => require(DATABASES[kind(url)]).connect(url, driver);

module.exports = { connect, isSupported };
