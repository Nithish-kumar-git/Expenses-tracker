const test = require('node:test');
const assert = require('node:assert/strict');
const Budget = require('../budget.js');

const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const sample = () => ({
  income: [{ description: 'Pay', amount: 100, date: at(2026, 12, 1) }],
  expenses: [
    { description: 'Tea', amount: 0.1, date: at(2026, 12, 2), category: 'Food' },
    { description: 'Bun', amount: 0.2, date: at(2026, 12, 3), category: 'Food' },
    { description: 'Bus', amount: 5, date: at(2026, 11, 30) },
  ],
});

test('entries saved by the first version still load, and keep showing USD', () => {
  const data = Budget.parse(JSON.stringify(sample()));
  assert.equal(data.currency, 'USD');
  assert.deepEqual(data.expenses, sample().expenses);
});

test('a new profile starts empty in INR', () => {
  assert.deepEqual(Budget.parse(null), { income: [], expenses: [], currency: 'INR' });
});

test('unreadable data throws instead of being replaced', () => {
  assert.throws(() => Budget.parse('{'));
  assert.throws(() => Budget.parse('{"income":1}'));
});

test('totals are exact and respect the chosen month', () => {
  const rows = Budget.all(sample());
  assert.deepEqual(Budget.totals(Budget.inPeriod(rows, '2026-12')), { income: 100, expenses: 0.3, balance: 99.7 });
  assert.equal(Budget.totals(Budget.inPeriod(rows, 'all')).expenses, 5.3);
});

test('history is newest first', () => {
  assert.deepEqual(Budget.all(sample()).map(r => r.entry.description), ['Bun', 'Tea', 'Pay', 'Bus']);
});

test('expenses group by category, largest first', () => {
  assert.deepEqual(Budget.byCategory(Budget.all(sample())), [{ name: 'Uncategorised', total: 5 }, { name: 'Food', total: 0.3 }]);
});

test('CSV escapes quotes and neutralises formulas', () => {
  const csv = Budget.csv([{ type: 'expense', entry: { description: '=1+"x"', amount: 2, date: at(2026, 12, 5) } }]);
  assert.equal(csv.split('\r\n')[1], `"2026-12-05","expense","","'=1+""x""",2.00`);
});

test('passwords have the requested length and differ', () => {
  assert.equal(Budget.password(24).length, 24);
  assert.notEqual(Budget.password(24), Budget.password(24));
});
