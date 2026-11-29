// HomeLedger router: one shell, hash routes, one page per job. The shell holds
// the header and footer; each route renders its view into #view and mounts it.
// State lives in the store (localStorage); every view reads the same state, so
// a transaction added on one page shows up on all the others.

import { CURRENT_MONTH, loadState, resetState } from './store.js';
import {
  mountBills, mountBudgets, mountDashboard, mountGoals, mountReports,
  mountTransactions, renderBills, renderBudgets, renderDashboard, renderGoals,
  renderReports, renderTransactions,
} from './views.js';

const ROUTES = [
  { path: '/', label: 'Dashboard' },
  { path: '/transactions', label: 'Transactions' },
  { path: '/budgets', label: 'Budgets' },
  { path: '/bills', label: 'Bills' },
  { path: '/goals', label: 'Goals' },
  { path: '/reports', label: 'Reports' },
];

window.__state = loadState();

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  return { path: pathPart || '/', query: Object.fromEntries(new URLSearchParams(queryPart || '')) };
}

function navHtml(activePath) {
  return ROUTES.map((r) => `<a href="#${r.path}" class="${r.path === activePath ? 'active' : ''}" ${r.path === activePath ? 'aria-current="page"' : ''}>${r.label}</a>`).join('');
}

function render() {
  const state = window.__state;
  const { path, query } = parseHash();
  const month = query.month || CURRENT_MONTH;
  document.getElementById('nav').innerHTML = navHtml(path);
  const view = document.getElementById('view');
  const rerender = () => render();
  if (path === '/transactions') {
    view.innerHTML = renderTransactions(state, query);
    mountTransactions(state, query, rerender);
  } else if (path === '/budgets') {
    view.innerHTML = renderBudgets(state, month);
    mountBudgets(state, month, rerender);
  } else if (path === '/bills') {
    view.innerHTML = renderBills(state, month);
    mountBills(state, month, rerender);
  } else if (path === '/goals') {
    view.innerHTML = renderGoals(state);
    mountGoals(state, rerender);
  } else if (path === '/reports') {
    view.innerHTML = renderReports(state, month);
    mountReports(state, month);
  } else {
    view.innerHTML = renderDashboard(state, month);
    mountDashboard(state, month);
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

document.getElementById('reset-data').addEventListener('click', () => {
  if (window.confirm('Reset all data back to the sample household? Your changes will be lost.')) {
    window.__state = resetState();
    render();
  }
});

window.addEventListener('hashchange', render);
render();
