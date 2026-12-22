import test from 'node:test';
import assert from 'node:assert/strict';
import { durationSince } from './format.js';

const due = '2026-12-21T07:00:00Z';
const at = (iso) => new Date(iso).getTime();

test('overdue duration uses minutes, hours, then days', () => {
  assert.equal(durationSince(due, at('2026-12-21T07:01:00Z')), '1 minute');
  assert.equal(durationSince(due, at('2026-12-21T07:45:00Z')), '45 minutes');
  assert.equal(durationSince(due, at('2026-12-21T10:00:00Z')), '3 hours');
  assert.equal(durationSince(due, at('2026-12-24T08:00:00Z')), '3 days');
});
