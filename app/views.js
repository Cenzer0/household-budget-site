// HomeLedger views: one renderer per page. Each returns its HTML and, where the
// page needs it, a mount step that wires its buttons and draws its charts.
// Every control on every page works: filters filter, forms save, toggles toggle.

import {
  CURRENT_MONTH, addGoal, addTransaction, availableMonths, budgetProgress,
  categoryById, contributeToGoal, deleteTransaction, monthLabel, monthTotals,
  money, nextMonth, previousMonth, setBudget, shortDate, spendingByCategory,
  toggleBillPaid, upcomingBills,
} from './store.js';
import { drawBars, drawDonut, drawLegend } from './charts.js';

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function monthNav(month) {
  const months = availableMonths(window.__state);
  const prev = previousMonth(month);
  const next = nextMonth(month);
  const canNext = months.includes(next) || next <= CURRENT_MONTH;
  return `<div class="month-nav" role="group" aria-label="Choose month">
    <a class="month-btn" href="#/?month=${prev}" aria-label="Previous month">‹ ${monthLabel(prev).split(' ')[0]}</a>
    <strong class="month-current">${monthLabel(month)}</strong>
    ${canNext ? `<a class="month-btn" href="#/?month=${next}" aria-label="Next month">${monthLabel(next).split(' ')[0]} ›</a>` : '<span class="month-btn disabled">›</span>'}
  </div>`;
}

function progressBar(pct, tone) {
  const clamped = Math.max(0, Math.min(100, pct));
  return `<div class="bar" role="progressbar" aria-valuenow="${Math.round(clamped)}" aria-valuemin="0" aria-valuemax="100">
    <span class="bar-fill ${tone}" style="width:${clamped}%"></span></div>`;
}

export function renderDashboard(state, month) {
  const t = monthTotals(state, month);
  const byCat = spendingByCategory(state, month);
  const budgets = budgetProgress(state, month).slice(0, 5);
  const bills = upcomingBills(state, month).filter((b) => !b.paid).slice(0, 4);
  const recent = [...t.rows].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6);
  const budgetTotal = Object.values(state.budgets).reduce((s, v) => s + v, 0);
  const budgetUsed = budgetProgress(state, month).reduce((s, b) => s + b.used, 0);
  return `
  <section class="hero">
    <div>
      <p class="eyebrow">The Alvarez household · ${monthLabel(month)}</p>
      <h1>Your money, at a glance.</h1>
      <p class="lede">Income in, spending tracked, bills covered, savings growing — everything this household needs to stay on plan, on one page.</p>
    </div>
    ${monthNav(month)}
  </section>

  <section class="cards" aria-label="This month's summary">
    <article class="card stat income"><span class="stat-label">Income</span><strong class="stat-value">${money(t.income)}</strong><span class="stat-note">2 paychecks in ${monthLabel(month).split(' ')[0]}</span></article>
    <article class="card stat spent"><span class="stat-label">Spent</span><strong class="stat-value">${money(t.spent)}</strong><span class="stat-note">${t.rows.filter((r) => r.type === 'expense').length} expenses tracked</span></article>
    <article class="card stat saved"><span class="stat-label">Saved</span><strong class="stat-value">${money(t.saved)}</strong><span class="stat-note">moved to the emergency fund</span></article>
    <article class="card stat left"><span class="stat-label">Left to spend</span><strong class="stat-value">${money(t.left)}</strong><span class="stat-note">of ${money(t.income)} coming in</span></article>
  </section>

  <section class="grid-2">
    <article class="card">
      <div class="card-head"><h2>Where the money went</h2><a class="link" href="#/transactions">All transactions ›</a></div>
      <div class="donut-wrap"><canvas id="donut" width="260" height="260" aria-label="Donut chart of spending by category"></canvas>
      <div id="donut-legend" class="legend"></div></div>
      <p class="hint">Housing is the biggest slice, as it should be — rent is fixed, the rest is where choices live.</p>
    </article>
    <article class="card">
      <div class="card-head"><h2>Budgets on track</h2><a class="link" href="#/budgets">Manage budgets ›</a></div>
      ${budgets.map((b) => `
        <div class="budget-row">
          <div class="budget-meta"><span><span class="dot" style="background:${b.color}"></span>${esc(b.label)}</span><span><strong>${money(b.used)}</strong> of ${money(b.budget)}</span></div>
          ${progressBar((b.used / b.budget) * 100, b.used > b.budget ? 'over' : 'ok')}
        </div>`).join('')}
      <p class="hint">${money(budgetUsed)} of the ${money(budgetTotal)} monthly plan used so far.</p>
    </article>
  </section>

  <section class="grid-2">
    <article class="card">
      <div class="card-head"><h2>Bills still to pay</h2><a class="link" href="#/bills">All bills ›</a></div>
      ${bills.length ? `<ul class="bill-list">${bills.map((b) => `
        <li><span><strong>${esc(b.name)}</strong><small>due the ${b.dueDay}${b.dueDay === 1 ? 'st' : b.dueDay === 2 ? 'nd' : b.dueDay === 3 ? 'rd' : 'th'}</small></span><strong>${money(b.amount)}</strong></li>`).join('')}</ul>`
        : '<p class="hint">Every bill for this month is paid. Nice work.</p>'}
    </article>
    <article class="card">
      <div class="card-head"><h2>Recent activity</h2><a class="link" href="#/transactions">See all ›</a></div>
      <ul class="tx-list">${recent.map((tx) => `
        <li><span class="tx-dot" style="background:${categoryById(tx.category).color}"></span>
        <span class="tx-main"><strong>${esc(tx.description)}</strong><small>${shortDate(tx.date)} · ${esc(categoryById(tx.category).label)}</small></span>
        <strong class="${tx.type === 'income' ? 'in' : 'out'}">${tx.type === 'income' ? '+' : '−'}${money(tx.amount)}</strong></li>`).join('')}</ul>
    </article>
  </section>`;
}

export function mountDashboard(state, month) {
  const byCat = spendingByCategory(state, month);
  const top = byCat.slice(0, 6);
  const rest = byCat.slice(6);
  const slices = [...top];
  if (rest.length > 0) {
    slices.push({
      category: 'other', label: 'Other', color: '#9aa5b1',
      amount: rest.reduce((s, c) => s + c.amount, 0),
    });
  }
  drawDonut(document.getElementById('donut'), slices);
  drawLegend(document.getElementById('donut-legend'), slices);
}

export function renderTransactions(state, query) {
  const month = query.month || CURRENT_MONTH;
  const cat = query.cat || 'all';
  const type = query.type || 'all';
  const search = (query.q || '').toLowerCase();
  let rows = monthTransactionsSorted(state, month);
  if (cat !== 'all') rows = rows.filter((t) => t.category === cat);
  if (type !== 'all') rows = rows.filter((t) => t.type === type);
  if (search) rows = rows.filter((t) => t.description.toLowerCase().includes(search));
  const months = availableMonths(state);
  return `
  <section class="page-head">
    <div><p class="eyebrow">Money in &amp; out</p><h1>Transactions</h1>
    <p class="lede">Every dollar the household spends or earns, searchable and filterable. Add one below — it saves instantly and shows up everywhere.</p></div>
  </section>

  <section class="card">
    <form id="add-tx" class="form-grid">
      <h2>Add a transaction</h2>
      <label>Date <input type="date" name="date" value="2026-11-29" required></label>
      <label>Description <input type="text" name="description" placeholder="e.g. GreenMart — weekly shop" required maxlength="80"></label>
      <label>Category <select name="category">${['groceries', 'housing', 'transport', 'utilities', 'dining', 'entertainment', 'health', 'education', 'clothing', 'household', 'savings', 'other'].map((c) => `<option value="${c}">${esc(categoryById(c).label)}</option>`).join('')}</select></label>
      <label>Amount ($) <input type="number" name="amount" min="0.01" step="0.01" placeholder="0.00" required></label>
      <label>Type <select name="type"><option value="expense">Expense</option><option value="income">Income</option></select></label>
      <button class="btn primary" type="submit">Add transaction</button>
      <p class="form-note" id="add-tx-note" role="status"></p>
    </form>
  </section>

  <section class="card">
    <form id="tx-filters" class="filters" method="get" action="#/transactions">
      <label>Month <select name="month">${months.map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></label>
      <label>Category <select name="cat"><option value="all">All categories</option>${['groceries', 'housing', 'transport', 'utilities', 'dining', 'entertainment', 'health', 'education', 'clothing', 'household', 'savings', 'income', 'other'].map((c) => `<option value="${c}" ${c === cat ? 'selected' : ''}>${esc(categoryById(c).label)}</option>`).join('')}</select></label>
      <label>Type <select name="type"><option value="all">Income &amp; expenses</option><option value="income" ${type === 'income' ? 'selected' : ''}>Income only</option><option value="expense" ${type === 'expense' ? 'selected' : ''}>Expenses only</option></select></label>
      <label>Search <input type="search" name="q" value="${esc(query.q || '')}" placeholder="Search descriptions…"></label>
      <button class="btn" type="submit">Apply filters</button>
    </form>
    <p class="hint">${rows.length} transaction${rows.length === 1 ? '' : 's'} · ${monthLabel(month)}</p>
    <table class="tx-table">
      <thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>${rows.map((tx) => `
        <tr><td>${shortDate(tx.date)}</td><td>${esc(tx.description)}</td>
        <td><span class="chip" style="--chip:${categoryById(tx.category).color}">${esc(categoryById(tx.category).label)}</span></td>
        <td class="num ${tx.type === 'income' ? 'in' : 'out'}">${tx.type === 'income' ? '+' : '−'}${money(tx.amount)}</td>
        <td><button class="btn small danger" data-delete="${tx.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="5">No transactions match these filters.</td></tr>'}</tbody>
    </table>
  </section>`;
}

function monthTransactionsSorted(state, month) {
  return [...state.transactions]
    .filter((t) => t.date.slice(0, 7) === month)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function mountTransactions(state, query, rerender) {
  const form = document.getElementById('add-tx');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = new FormData(form);
    const tx = addTransaction(state, {
      date: data.get('date'), description: data.get('description'),
      category: data.get('category'), amount: data.get('amount'), type: data.get('type'),
    });
    document.getElementById('add-tx-note').textContent = `Added “${tx.description}” — ${money(tx.amount)}.`;
    form.reset();
    form.querySelector('[name="date"]').value = '2026-11-29';
    rerender();
  });
  document.getElementById('tx-filters').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = new FormData(ev.target);
    const params = new URLSearchParams();
    for (const [k, v] of data.entries()) if (v && v !== 'all') params.set(k, v);
    location.hash = `#/transactions${params.toString() ? `?${params}` : ''}`;
  });
  document.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deleteTransaction(state, btn.dataset.delete);
      rerender();
    });
  });
}

export function renderBudgets(state, month) {
  const rows = budgetProgress(state, month);
  const totalBudget = rows.reduce((s, r) => s + r.budget, 0);
  const totalUsed = rows.reduce((s, r) => s + r.used, 0);
  return `
  <section class="page-head">
    <div><p class="eyebrow">Plan before you spend</p><h1>Budgets</h1>
    <p class="lede">A limit for every category, set once and checked all month. Edit any limit — the change applies to ${monthLabel(month)} immediately.</p></div>
    ${monthNav(month)}
  </section>
  <section class="cards">
    <article class="card stat"><span class="stat-label">Planned for the month</span><strong class="stat-value">${money(totalBudget)}</strong><span class="stat-note">across ${rows.length} categories</span></article>
    <article class="card stat"><span class="stat-label">Spent so far</span><strong class="stat-value">${money(totalUsed)}</strong><span class="stat-note">${Math.round((totalUsed / totalBudget) * 100)}% of the plan</span></article>
    <article class="card stat"><span class="stat-label">Still in the plan</span><strong class="stat-value">${money(totalBudget - totalUsed)}</strong><span class="stat-note">left to spend this month</span></article>
  </section>
  <section class="budget-grid">
    ${rows.map((b) => {
      const pct = (b.used / b.budget) * 100;
      const status = b.used > b.budget ? 'Over budget' : pct >= 100 ? 'Fully used' : pct >= 85 ? 'Nearly there' : 'On track';
      return `<article class="card budget-card ${b.used > b.budget ? 'over' : ''}">
      <div class="card-head"><h2><span class="dot" style="background:${b.color}"></span>${esc(b.label)}</h2><span class="status ${b.used > b.budget ? 'bad' : 'good'}">${status}</span></div>
      <p class="big"><strong>${money(b.used)}</strong> <span>of ${money(b.budget)}</span></p>
      ${progressBar(pct, b.used > b.budget ? 'over' : 'ok')}
      <p class="hint">${b.left >= 0 ? `${money(b.left)} left` : `${money(-b.left)} over`} · ${Math.round(pct)}% used</p>
      <form class="budget-edit" data-category="${b.category}">
        <label>Monthly limit ($) <input type="number" name="amount" min="0" step="1" value="${b.budget}" required></label>
        <button class="btn small" type="submit">Save limit</button>
      </form>
    </article>`; }).join('')}
  </section>`;
}

export function mountBudgets(state, month, rerender) {
  document.querySelectorAll('.budget-edit').forEach((form) => {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      setBudget(state, form.dataset.category, new FormData(form).get('amount'));
      rerender();
    });
  });
}

export function renderBills(state, month) {
  const bills = upcomingBills(state, month);
  const due = bills.reduce((s, b) => s + (b.paid ? 0 : b.amount), 0);
  const paid = bills.reduce((s, b) => s + (b.paid ? b.amount : 0), 0);
  return `
  <section class="page-head">
    <div><p class="eyebrow">Nothing slips through</p><h1>Bills</h1>
    <p class="lede">Every recurring bill, its due day and whether it is paid for ${monthLabel(month)}. Tap “Mark paid” when the money leaves — the dashboard updates with it.</p></div>
    ${monthNav(month)}
  </section>
  <section class="cards">
    <article class="card stat"><span class="stat-label">Still to pay</span><strong class="stat-value">${money(due)}</strong><span class="stat-note">${bills.filter((b) => !b.paid).length} bills unpaid</span></article>
    <article class="card stat"><span class="stat-label">Already paid</span><strong class="stat-value">${money(paid)}</strong><span class="stat-note">${bills.filter((b) => b.paid).length} bills settled</span></article>
    <article class="card stat"><span class="stat-label">Autopay on</span><strong class="stat-value">${bills.filter((b) => b.autopay).length} of ${bills.length}</strong><span class="stat-note">bills pay themselves</span></article>
  </section>
  <section class="card">
    <table class="tx-table">
      <thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead>
      <tbody>${bills.map((b) => `
        <tr><td><strong>${esc(b.name)}</strong>${b.autopay ? ' <small class="autopay">autopay</small>' : ''}</td>
        <td>the ${b.dueDay}${b.dueDay === 1 ? 'st' : b.dueDay === 2 ? 'nd' : b.dueDay === 3 ? 'rd' : 'th'}</td>
        <td class="num">${money(b.amount)}</td>
        <td>${b.paid ? '<span class="status good">Paid</span>' : '<span class="status warn">Unpaid</span>'}</td>
        <td><button class="btn small" data-bill="${b.id}">${b.paid ? 'Undo' : 'Mark paid'}</button></td></tr>`).join('')}</tbody>
    </table>
    <p class="hint">Bills are marked per month, so next month starts fresh — paid in November does not mean paid in December.</p>
  </section>`;
}

export function mountBills(state, month, rerender) {
  document.querySelectorAll('[data-bill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleBillPaid(state, btn.dataset.bill, month);
      rerender();
    });
  });
}

export function renderGoals(state) {
  return `
  <section class="page-head">
    <div><p class="eyebrow">Saving with a reason</p><h1>Savings goals</h1>
    <p class="lede">Three things the household is saving for, and how close each one is. Add money to a goal whenever there is spare cash — every dollar moves the bar.</p></div>
  </section>
  <section class="goal-grid">
    ${state.goals.map((g) => {
      const pct = (g.saved / g.target) * 100;
      return `<article class="card goal-card">
      <div class="card-head"><h2>${esc(g.name)}</h2><span class="status ${pct >= 100 ? 'good' : ''}">${Math.round(pct)}%</span></div>
      <p class="lede">${esc(g.note)}</p>
      <p class="big"><strong>${money(g.saved)}</strong> <span>of ${money(g.target)}</span></p>
      ${progressBar(pct, 'ok')}
      <p class="hint">${money(g.target - g.saved)} to go${g.saved >= g.target ? ' — goal reached!' : ''}</p>
      <form class="goal-add" data-goal="${g.id}">
        <label>Add to this goal ($) <input type="number" name="amount" min="1" step="1" placeholder="50" required></label>
        <button class="btn small primary" type="submit">Add money</button>
      </form>
    </article>`; }).join('')}
  </section>
  <section class="card">
    <form id="add-goal" class="form-grid">
      <h2>Start a new goal</h2>
      <label>Goal name <input type="text" name="name" placeholder="e.g. New washing machine" required maxlength="60"></label>
      <label>Target ($) <input type="number" name="target" min="1" step="1" placeholder="600" required></label>
      <label>Already saved ($) <input type="number" name="saved" min="0" step="1" value="0"></label>
      <label>Why this goal? <input type="text" name="note" placeholder="One line about what it is for" maxlength="120"></label>
      <button class="btn primary" type="submit">Create goal</button>
      <p class="form-note" id="add-goal-note" role="status"></p>
    </form>
  </section>`;
}

export function mountGoals(state, rerender) {
  document.querySelectorAll('.goal-add').forEach((form) => {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      contributeToGoal(state, form.dataset.goal, new FormData(form).get('amount'));
      rerender();
    });
  });
  document.getElementById('add-goal').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = new FormData(ev.target);
    const goal = addGoal(state, {
      name: data.get('name'), target: data.get('target'),
      saved: data.get('saved'), note: data.get('note'),
    });
    document.getElementById('add-goal-note').textContent = `Goal “${goal.name}” created.`;
    ev.target.reset();
    ev.target.querySelector('[name="saved"]').value = '0';
    rerender();
  });
}

export function renderReports(state, month) {
  const months = availableMonths(state).slice(0, 6).reverse();
  const income = months.map((m) => monthTotals(state, m).income);
  const spending = months.map((m) => monthTotals(state, m).spent + monthTotals(state, m).saved);
  const t = monthTotals(state, month);
  const byCat = spendingByCategory(state, month);
  const totalSpent = byCat.reduce((s, c) => s + c.amount, 0);
  const biggest = [...t.rows].filter((r) => r.type === 'expense').sort((a, b) => b.amount - a.amount)[0];
  const dailyAvg = t.spent / 29;
  const labels = months.map((m) => monthLabel(m).split(' ')[0].slice(0, 3));
  return `
  <section class="page-head">
    <div><p class="eyebrow">The month in numbers</p><h1>Reports</h1>
    <p class="lede">How ${monthLabel(month)} compares with the months before it, where the money actually went, and what to do about it.</p></div>
    ${monthNav(month)}
  </section>
  <section class="grid-2">
    <article class="card">
      <div class="card-head"><h2>Income vs spending</h2><span class="hint">last 6 months</span></div>
      <canvas id="bars" width="520" height="260" aria-label="Bar chart of income against spending by month"></canvas>
      <p class="hint"><span class="dot" style="background:#2f6f6a"></span> income &nbsp; <span class="dot" style="background:#d95f4b"></span> spending &amp; saving</p>
    </article>
    <article class="card">
      <div class="card-head"><h2>What ${monthLabel(month).split(' ')[0]} taught us</h2></div>
      <ul class="insights">
        <li><strong>${esc(byCat[0]?.label ?? '—')}</strong> is the biggest spending category at ${money(byCat[0]?.amount ?? 0)} — ${Math.round(((byCat[0]?.amount ?? 0) / Math.max(totalSpent, 1)) * 100)}% of all spending.</li>
        <li>The single biggest expense was <strong>${esc(biggest?.description ?? '—')}</strong> at ${money(biggest?.amount ?? 0)}.</li>
        <li>The household spent about <strong>${money(dailyAvg)} a day</strong> in ${monthLabel(month).split(' ')[0]}.</li>
        <li>${t.left >= 0 ? `With ${money(t.left)} left over, the plan held — consider moving it to the emergency fund.` : `Spending ran ${money(-t.left)} past income this month — trim dining out first, it is the easiest lever.`}</li>
      </ul>
      <button class="btn" id="export-csv" type="button">Download this month as CSV</button>
    </article>
  </section>
  <section class="card">
    <div class="card-head"><h2>Spending by category — ${monthLabel(month)}</h2><span class="hint">${money(totalSpent)} in all</span></div>
    <table class="tx-table">
      <thead><tr><th>Category</th><th class="num">Spent</th><th class="num">Share</th><th>Of the month</th></tr></thead>
      <tbody>${byCat.map((c) => `
        <tr><td><span class="dot" style="background:${c.color}"></span>${esc(c.label)}</td>
        <td class="num">${money(c.amount)}</td><td class="num">${Math.round((c.amount / Math.max(totalSpent, 1)) * 100)}%</td>
        <td>${progressBar((c.amount / Math.max(totalSpent, 1)) * 100, 'ok')}</td></tr>`).join('')}</tbody>
    </table>
  </section>`;
}

export function mountReports(state, month) {
  const months = availableMonths(state).slice(0, 6).reverse();
  const income = months.map((m) => monthTotals(state, m).income);
  const spending = months.map((m) => monthTotals(state, m).spent + monthTotals(state, m).saved);
  const labels = months.map((m) => monthLabel(m).split(' ')[0].slice(0, 3));
  drawBars(document.getElementById('bars'), labels, income, spending);
  document.getElementById('export-csv').addEventListener('click', () => {
    const rows = monthTransactionsSorted(state, month);
    const lines = ['date,description,category,type,amount'];
    for (const r of rows) lines.push([r.date, `"${r.description.replaceAll('"', '""')}"`, r.category, r.type, r.amount.toFixed(2)].join(','));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `homeledger-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}
