// HomeLedger store: loads the household's data, keeps it in localStorage, and
// answers the questions every view asks (this month's totals, spending by
// category, what is left of each budget). No network, no server: the browser
// is the whole database.

import { CATEGORIES, MONTHLY_BUDGETS, SEED_BILLS, SEED_GOALS, SEED_TRANSACTIONS } from './data.js';

const STORAGE_KEY = 'homeledger-v1';
export const CURRENT_MONTH = '2026-11';

function freshState() {
  return {
    transactions: SEED_TRANSACTIONS.map((t) => ({ ...t })),
    budgets: { ...MONTHLY_BUDGETS },
    goals: SEED_GOALS.map((g) => ({ ...g })),
    bills: SEED_BILLS.map((b) => ({ ...b, paidMonths: [...b.paidMonths] })),
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.transactions) || typeof parsed.budgets !== 'object') return freshState();
    return parsed;
  } catch {
    return freshState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return freshState();
}

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function monthOf(date) {
  return String(date).slice(0, 7);
}

export function monthLabel(month) {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function shortDate(date) {
  const [year, m, d] = String(date).split('-').map(Number);
  return new Date(year, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function money(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export function monthTransactions(state, month) {
  return state.transactions.filter((t) => monthOf(t.date) === month);
}

export function monthTotals(state, month) {
  const rows = monthTransactions(state, month);
  let income = 0;
  let spent = 0;
  let saved = 0;
  for (const t of rows) {
    if (t.type === 'income') income += t.amount;
    else if (t.category === 'savings') saved += t.amount;
    else spent += t.amount;
  }
  return { income, spent, saved, left: income - spent - saved, rows };
}

export function spendingByCategory(state, month) {
  const totals = new Map();
  for (const t of monthTransactions(state, month)) {
    if (t.type !== 'expense' || t.category === 'savings') continue;
    totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount, ...categoryById(category) }))
    .sort((a, b) => b.amount - a.amount);
}

export function budgetProgress(state, month) {
  const spent = spendingByCategory(state, month);
  const spentById = new Map(spent.map((s) => [s.category, s.amount]));
  return Object.entries(state.budgets)
    .map(([category, budget]) => {
      const used = spentById.get(category) ?? 0;
      return { category, budget, used, left: budget - used, ...categoryById(category) };
    })
    .sort((a, b) => b.used / b.budget - a.used / a.budget);
}

export function availableMonths(state) {
  const months = new Set(state.transactions.map((t) => monthOf(t.date)));
  months.add(CURRENT_MONTH);
  return [...months].sort().reverse();
}

export function previousMonth(month) {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function nextMonth(month) {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function addTransaction(state, fields) {
  const tx = {
    id: `t-${Date.now().toString(36)}`,
    date: fields.date,
    description: fields.description.trim(),
    category: fields.category,
    amount: Math.round(Number(fields.amount) * 100) / 100,
    type: fields.type,
  };
  state.transactions.push(tx);
  saveState(state);
  return tx;
}

export function deleteTransaction(state, id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState(state);
}

export function setBudget(state, category, amount) {
  state.budgets[category] = Math.max(0, Math.round(Number(amount) * 100) / 100);
  saveState(state);
}

export function contributeToGoal(state, goalId, amount) {
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return null;
  goal.saved = Math.round((goal.saved + Number(amount)) * 100) / 100;
  saveState(state);
  return goal;
}

export function addGoal(state, fields) {
  const goal = {
    id: `g-${Date.now().toString(36)}`,
    name: fields.name.trim(),
    target: Math.round(Number(fields.target) * 100) / 100,
    saved: Math.round(Number(fields.saved || 0) * 100) / 100,
    note: (fields.note || '').trim(),
  };
  state.goals.push(goal);
  saveState(state);
  return goal;
}

export function toggleBillPaid(state, billId, month) {
  const bill = state.bills.find((b) => b.id === billId);
  if (!bill) return null;
  const i = bill.paidMonths.indexOf(month);
  if (i === -1) bill.paidMonths.push(month);
  else bill.paidMonths.splice(i, 1);
  saveState(state);
  return bill;
}

export function upcomingBills(state, month) {
  const day = Number(month.split('-')[1]) === 11 && month === CURRENT_MONTH ? 29 : 1;
  return state.bills
    .map((b) => ({ ...b, paid: b.paidMonths.includes(month), dueInDays: b.dueDay - day }))
    .sort((a, b) => a.dueDay - b.dueDay);
}
