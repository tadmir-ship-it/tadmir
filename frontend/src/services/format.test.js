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

import { averageText, spanText } from './format.js';

test('span text shows days and hours', () => {
  const hour = 3600000;
  assert.equal(spanText(45 * 60000), '45 minutes');
  assert.equal(spanText(3 * hour), '3 hours');
  assert.equal(spanText(28 * hour), '1 day 4 hours');
  assert.equal(spanText(48 * hour), '2 days');
  assert.equal(spanText(-5), '0 minutes');
});

test('average resolution switches from hours to days at 24 hours', () => {
  assert.deepEqual(averageText(18.5), { value: '18.5', unit: 'hours' });
  assert.deepEqual(averageText(62.4), { value: '2.6', unit: 'days' });
  assert.deepEqual(averageText(0.2), { value: '< 1', unit: 'hour' });
  assert.equal(averageText(null), null);
});
