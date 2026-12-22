// Budget rules with no page access, shared by the app and the tests.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Budget = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const CATEGORIES = {
    expense: ['Food', 'Home', 'Transport', 'Bills', 'Health', 'Shopping', 'Fun', 'Other'],
    income: ['Salary', 'Business', 'Interest', 'Gift', 'Other'],
  };
  const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];
  const LISTS = { income: 'income', expense: 'expenses' };

  const isEntry = e => e && typeof e.description === 'string' &&
    Number.isFinite(e.amount) && e.amount > 0 && Number.isFinite(e.date);

  // Data saved by the first version has no currency or categories and showed USD.
  function parse(raw) {
    if (raw === null) return { income: [], expenses: [], currency: 'INR' };
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.income) || !Array.isArray(data.expenses)) throw new Error('Unreadable budget data');
    return {
      ...data,
      income: data.income.filter(isEntry),
      expenses: data.expenses.filter(isEntry),
      currency: CURRENCIES.includes(data.currency) ? data.currency : 'USD',
    };
  }

  const all = data => Object.entries(LISTS)
    .flatMap(([type, list]) => data[list].map(entry => ({ type, entry })))
    .sort((a, b) => b.entry.date - a.entry.date);

  function monthKey(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const inPeriod = (rows, period) => period === 'all' ? rows : rows.filter(r => monthKey(r.entry.date) === period);

  // Sum in hundredths so 0.1 + 0.2 is exactly 0.3.
  const sum = rows => rows.reduce((total, r) => total + Math.round(r.entry.amount * 100), 0) / 100;

  function totals(rows) {
    const income = sum(rows.filter(r => r.type === 'income'));
    const expenses = sum(rows.filter(r => r.type === 'expense'));
    return { income, expenses, balance: Math.round((income - expenses) * 100) / 100 };
  }

  function byCategory(rows) {
    const groups = new Map();
    for (const row of rows.filter(r => r.type === 'expense')) {
      const name = row.entry.category || 'Uncategorised';
      groups.set(name, [...(groups.get(name) || []), row]);
    }
    return [...groups].map(([name, items]) => ({ name, total: sum(items) })).sort((a, b) => b.total - a.total);
  }

  function csv(rows) {
    // A leading = + - @ would run as a formula when opened in a spreadsheet.
    const cell = value => `"${String(value).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
    const day = ms => { const d = new Date(ms); return `${monthKey(ms)}-${String(d.getDate()).padStart(2, '0')}`; };
    return ['Date,Type,Category,Description,Amount', ...rows.map(({ type, entry }) =>
      [cell(day(entry.date)), cell(type), cell(entry.category || ''), cell(entry.description), entry.amount.toFixed(2)].join(','))].join('\r\n');
  }

  const PASSWORD_CHARS = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+?';
  function password(length, random = array => crypto.getRandomValues(array)) {
    const limit = 256 - (256 % PASSWORD_CHARS.length); // Reject the tail so every character is equally likely.
    let result = '';
    while (result.length < length) {
      for (const byte of random(new Uint8Array(length))) {
        if (byte < limit && result.length < length) result += PASSWORD_CHARS[byte % PASSWORD_CHARS.length];
      }
    }
    return result;
  }

  return { CATEGORIES, LISTS, parse, all, monthKey, inPeriod, totals, byCategory, csv, password };
});
