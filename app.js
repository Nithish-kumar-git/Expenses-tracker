(() => {
  const $ = id => document.getElementById(id);
  // Same keys as the first version, so existing entries keep working.
  const USER_KEY = 'budgetAppUser';
  const dataKey = name => `budgetAppData_${name}`;

  let profile = null;
  let data = null;
  let period = Budget.monthKey(Date.now());
  let undo = null;
  let toastTimer;

  const money = value => new Intl.NumberFormat(data.currency === 'INR' ? 'en-IN' : 'en-US',
    { style: 'currency', currency: data.currency }).format(value);
  const monthName = key => new Date(`${key}-01T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // --- Profile ---
  function open(name) {
    let loaded;
    try { loaded = Budget.parse(localStorage.getItem(dataKey(name))); }
    catch { toast('That budget could not be read, so it was left untouched. Try another name.'); return showWelcome(); }
    profile = name;
    data = loaded;
    localStorage.setItem(USER_KEY, name);
    $('switch-profile').textContent = `${name} · Switch`;
    $('currency').value = data.currency;
    $('welcome').hidden = true;
    $('app').hidden = false;
    resetEntryForm();
    showPage('overview');
    render();
  }

  function showWelcome() {
    profile = data = null;
    localStorage.removeItem(USER_KEY);
    $('app').hidden = true;
    $('welcome').hidden = false;
    $('profile-name').value = '';
    $('profile-name').focus();
  }

  function save() {
    try { localStorage.setItem(dataKey(profile), JSON.stringify(data)); return true; }
    catch { toast('Could not save. Your browser storage may be full or blocked.'); return false; }
  }

  // --- Rendering ---
  function showPage(id) {
    document.querySelectorAll('.page').forEach(page => { page.hidden = page.id !== id; });
    document.querySelectorAll('.tab').forEach(tab => {
      if (tab.dataset.page === id) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
  }

  function render() {
    renderOverview();
    renderHistory();
  }

  function renderOverview() {
    const rows = Budget.all(data);
    const thisMonth = Budget.monthKey(Date.now());
    const months = [...new Set([thisMonth, ...rows.map(r => Budget.monthKey(r.entry.date))])].sort().reverse();
    if (period !== 'all' && !months.includes(period)) period = thisMonth;
    $('period').replaceChildren(...months.map(m => new Option(monthName(m), m)), new Option('All time', 'all'));
    $('period').value = period;
    $('period-title').textContent = period === 'all' ? 'All time' : monthName(period);

    const visible = Budget.inPeriod(rows, period);
    const totals = Budget.totals(visible);
    $('total-income').textContent = money(totals.income);
    $('total-expenses').textContent = money(totals.expenses);
    $('balance').textContent = money(totals.balance);

    const groups = Budget.byCategory(visible);
    $('categories').replaceChildren(...groups.map(group => {
      const item = el('li');
      const share = Math.round(group.total / totals.expenses * 100);
      const head = el('div', 'bar-head');
      head.append(el('span', '', group.name), el('span', 'num', `${money(group.total)} · ${share}%`));
      const track = el('div', 'track');
      const fill = el('div', 'fill');
      fill.style.width = `${group.total / groups[0].total * 100}%`;
      track.append(fill);
      item.append(head, track);
      return item;
    }));
    if (!groups.length) $('categories').append(el('li', 'empty', 'No expenses in this period. Add one and it will show up here by category.'));
  }

  function renderHistory() {
    const search = $('search').value.trim().toLowerCase();
    const type = $('filter-type').value;
    const everything = Budget.all(data);
    const rows = everything.filter(r => (type === 'all' || r.type === type) &&
      r.entry.description.toLowerCase().includes(search));
    $('entries').replaceChildren(...rows.map(row => {
      const item = el('li');
      const text = el('div', 'entry-text');
      const date = new Date(row.entry.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      text.append(el('span', 'entry-title', row.entry.description),
        el('span', 'entry-meta', [date, row.entry.category].filter(Boolean).join(' · ')));
      const remove = el('button', 'quiet', 'Delete');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Delete ${row.entry.description}`);
      remove.addEventListener('click', () => removeEntry(row));
      item.append(text, el('span', `num ${row.type}`, `${row.type === 'income' ? '+' : '−'}${money(row.entry.amount)}`), remove);
      return item;
    }));
    if (!rows.length) $('entries').append(el('li', 'empty', everything.length ? 'No entries match.' : 'No entries yet. Add your first one on the Overview page.'));
  }

  // --- Entries ---
  const entryType = () => document.querySelector('input[name=type]:checked').value;

  function syncType() {
    $('category').replaceChildren(...Budget.CATEGORIES[entryType()].map(name => new Option(name)));
    $('entry-submit').textContent = `Add ${entryType()}`;
  }

  function today() {
    const d = new Date();
    return `${Budget.monthKey(d)}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function resetEntryForm() {
    $('entry-form').reset();
    $('date').value = today();
    $('entry-error').hidden = true;
    syncType();
  }

  $('entry-form').addEventListener('submit', event => {
    event.preventDefault();
    const amount = Math.round(Number($('amount').value) * 100) / 100;
    const description = $('description').value.trim();
    const day = $('date').value;
    const problem = !(amount > 0) ? ['amount', 'Enter an amount above zero.']
      : !description ? ['description', 'Add a short description.']
      : !day ? ['date', 'Choose a date.'] : null;
    $('entry-error').hidden = !problem;
    if (problem) {
      $('entry-error').textContent = problem[1];
      $(problem[0]).focus();
      return;
    }
    const type = entryType();
    const list = data[Budget.LISTS[type]];
    const entry = { description, amount, date: day === today() ? Date.now() : new Date(`${day}T12:00:00`).getTime(), category: $('category').value };
    list.push(entry);
    if (!save()) { list.pop(); return; }
    period = Budget.monthKey(entry.date);
    $('amount').value = $('description').value = '';
    $('amount').focus();
    render();
    toast(`Added ${money(amount)} to ${monthName(period)}.`);
  });

  function removeEntry({ type, entry }) {
    const list = data[Budget.LISTS[type]];
    const index = list.indexOf(entry);
    list.splice(index, 1);
    if (!save()) { list.splice(index, 0, entry); return; }
    render();
    toast(`Deleted ${entry.description}.`, () => { list.splice(index, 0, entry); save(); render(); });
  }

  function toast(message, onUndo) {
    clearTimeout(toastTimer);
    undo = onUndo || null;
    $('toast-text').textContent = message;
    $('toast-undo').hidden = !undo;
    $('toast').hidden = false;
    toastTimer = setTimeout(hideToast, undo ? 8000 : 4000);
  }
  function hideToast() { $('toast').hidden = true; undo = null; }

  // --- Events ---
  $('profile-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('profile-name').value.trim();
    if (name) open(name);
  });
  $('switch-profile').addEventListener('click', () => { hideToast(); showWelcome(); });
  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => showPage(tab.dataset.page)));
  document.querySelectorAll('input[name=type]').forEach(radio => radio.addEventListener('change', syncType));
  $('period').addEventListener('change', () => { period = $('period').value; renderOverview(); });
  $('search').addEventListener('input', renderHistory);
  $('filter-type').addEventListener('change', renderHistory);
  $('toast-undo').addEventListener('click', () => { const action = undo; hideToast(); if (action) action(); });

  $('currency').addEventListener('change', () => { data.currency = $('currency').value; save(); render(); });
  $('export').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff', Budget.csv(Budget.all(data))], { type: 'text/csv' }));
    link.download = 'home-budget.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  $('password-length').addEventListener('input', () => { $('length-value').value = $('password-length').value; });
  $('generate').addEventListener('click', () => {
    $('password').value = Budget.password(Number($('password-length').value));
    $('copy').disabled = false;
  });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('password').value); toast('Password copied.'); }
    catch { toast('Copying is blocked. Select the password and copy it yourself.'); }
  });

  const saved = localStorage.getItem(USER_KEY);
  if (saved) open(saved); else showWelcome();
})();
