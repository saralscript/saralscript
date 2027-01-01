'use strict';

const { limitError, render } = require('../language/values');

function register({
  native, limits, counts, packages, need, needText, outside, fromJson,
}) {
  // use("validator", "isEmail", ["a@b.com"]), or use("slugify", null, ["Hello"])
  native('use', 3, ([name, fn, inputs], line) => {
    need(packages, 'Packages are off. Run with --use=package-name', line);
    needText(name, 'use', line);
    need(fn === null || typeof fn === 'string', 'The second input of use() is a function name, or null', line);
    need(Array.isArray(inputs), 'The third input of use() is a list of inputs', line);
    if (++counts.packages > limits.packages) throw limitError('Too many package calls', line);
    // only plain data goes to the package
    const plain = JSON.parse(outside(line, 'These inputs cannot be sent', () => render(inputs, limits, true)));
    return fromJson(outside(line, 'The package failed', () => packages.call(name, fn || null, plain)), line);
  });
}

module.exports = register;
