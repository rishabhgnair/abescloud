import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePositiveInt, requireNonEmptyString } from '../src/utils/validate.js';

test('parsePositiveInt accepts positive integers and rejects zero/negative/float/NaN', () => {
  assert.equal(parsePositiveInt(4, 'vCPU'), 4);
  assert.equal(parsePositiveInt('12', 'RAM'), 12);
  assert.throws(() => parsePositiveInt(0, 'vCPU'), /positive integer/);
  assert.throws(() => parsePositiveInt(-2, 'RAM'), /positive integer/);
  assert.throws(() => parsePositiveInt(1.5, 'vCPU'), /positive integer/);
  assert.throws(() => parsePositiveInt('abc', 'vCPU'), /positive integer/);
});

test('requireNonEmptyString trims valid strings and rejects blanks', () => {
  assert.equal(requireNonEmptyString('  web-1  ', 'VM name'), 'web-1');
  assert.throws(() => requireNonEmptyString('   ', 'VM name'), /required/);
  assert.throws(() => requireNonEmptyString(null, 'VM name'), /required/);
});
