import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSort, sortRows } from './sortRows.js';

const rows = [
  { claim_number: 'CLM-2026-0010', priority: 'low', due_at: '2026-12-23T03:00:00Z', assignee: null },
  { claim_number: 'CLM-2026-0002', priority: 'high', due_at: '2026-12-23T01:00:00Z', assignee: { name: 'Ken' } },
  { claim_number: 'CLM-2026-0003', priority: 'medium', due_at: '2026-12-23T02:00:00Z', assignee: { name: 'Aya' } },
];
const order = (sort) => sortRows(rows, sort).map((r) => Number(r.claim_number.slice(-4)));

test('claim rows sort by number, priority, person and deadline, both ways', () => {
  assert.deepEqual(order({ key: 'number', down: false }), [2, 3, 10]);
  assert.deepEqual(order({ key: 'priority', down: false }), [2, 3, 10]);
  assert.deepEqual(order({ key: 'assignee', down: false }), [10, 3, 2]);
  assert.deepEqual(order({ key: 'due', down: true }), [10, 3, 2]);
  assert.deepEqual(order({ key: 'overdue', down: true }), [2, 3, 10]); // the longest overdue first
  assert.equal(rows[0].claim_number, 'CLM-2026-0010'); // the original list is untouched
});

test('a second click on a column turns the order around', () => {
  assert.deepEqual(nextSort({ key: 'due', down: false }, 'due'), { key: 'due', down: true });
  assert.deepEqual(nextSort({ key: 'due', down: true }, 'number'), { key: 'number', down: false });
});
