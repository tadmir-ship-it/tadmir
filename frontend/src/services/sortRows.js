import { categoryName } from '../i18n/index.js';

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const VALUES = {
  number: (row) => row.claim_number,
  customer: (row) => row.customer_name,
  category: (row) => categoryName(row),
  priority: (row) => PRIORITY_ORDER[row.priority],
  assignee: (row) => row.assignee?.name ?? '',
  submitted: (row) => new Date(row.submitted_at).getTime(),
  due: (row) => new Date(row.due_at).getTime(),
  overdue: (row) => -new Date(row.due_at).getTime(), // longer past the limit = larger
};

// A sorted copy of the claim rows. `sort`: { key, down }.
export function sortRows(rows, { key, down }) {
  const value = VALUES[key];
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const order = typeof x === 'number' ? x - y : x.localeCompare(y, undefined, { numeric: true });
    return down ? -order : order;
  });
}

// Next sort after a click on a column: the same column turns around, a new column starts ascending.
export function nextSort(sort, key) {
  return { key, down: sort.key === key ? !sort.down : false };
}
