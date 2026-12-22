// Run with npm test (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';

import { validateClaimValues } from './claimRules.js';

const ok = { name: 'A', email: 'a@example.com', phone: '', category_id: '1', order_number: '', description: 'x' };

test('a complete claim has no errors; phone and order number are optional', () => {
  assert.deepEqual(validateClaimValues(ok), {});
});

test('required fields and email format are checked', () => {
  const errors = validateClaimValues({ ...ok, name: ' ', email: 'bad', category_id: '', description: '' });
  assert.deepEqual(Object.keys(errors).sort(), ['category_id', 'description', 'email', 'name']);
  assert.equal(validateClaimValues({ ...ok, email: '' }).email, 'missing');
  assert.equal(validateClaimValues({ ...ok, email: 'a@b' }).email, 'format');
});
