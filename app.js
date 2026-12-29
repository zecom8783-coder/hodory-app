// ===== Hodory Golopal — app shell (role gate, login, router) =====
import { store, sb, loadAll, fmt, $, $$, toast, CONFIG, setGeminiKey } from './core.js?v=24';
import * as M from './views.js?v=24';
import * as E from './employee.js?v=24';

const MANAGER_VIEWS = {
  dashboard: M.dashboard, attendance: M.attendance, employees: M.employees, sites: M.sites,
  requests: M.requests, reports: M.reports, payroll: M.payroll, assistant: M.assistant, activity: M.activity, settings: M.settings
};
const EMP_VIEWS = { home: E.home, history: E.history, requests: E.requests, payslip: E.payslip, account: E.account };

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>',
  attendance: '<path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>',
  employees: '<path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>',
  sites: '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z"/>',
  requests: '<path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm-7 0a1 1 0 110 2 1 1 0 010-2zm-2 14l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>',
  reports: '<path d="M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z"/>',
  payroll: '<path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/>',
  assistant: '<path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2zM7 9h10v2H7zm0 4h7v2H7z"/>',
  settings: '<path d="M19.14 12.94a7.9 7.9 0 000-1.88l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.6-.22l-2.39.96a7.3 7.3 0 00-1.63-.94l-.36-2.54a.5.5 0 00-.5-.42h-3.84a.5.5 0 00-.5.42l-.36 2.54c-.59.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 00-.6.22L2.7 8.84a.5.5 0 00.12.64l2.03 1.58a7.9 7.9 0 000 1.88L2.82 14.5a.5.5 0 00-.12.64l1.92 3.32c.13.22.39.3.6.22l2.39-.96c.5.38 1.04.7 1.63.94l.36 2.54c.04.24.25.42.5.42h3.84c.25 0 .46-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.63-.94l2.39.96c.22.08.47 0 .6-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z"/>',
  home: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
  history: '<path d="M13 3a9 9 0 00-9 9H1l4 4 4-4H6a7 7 0 117 7 6.9 6.9 0 01-4.9-2L6.7 18.4A9 9 0 1013 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z"/>',
  payslip: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>',
  account: '<path d="M12 12a5 5 0 100-10 5 5 0 000 10zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z"/>'
};

const MANAGER_NAV = [
  { key: 'dashboard', label: 'الرئيسية' }, { key: 'attendance', label: 'الحضور' },
  { key: 'employees', label: 'الموظفون' }, { key: 'requests', label: 'الطلبات' },
  { key: 'sites', label: 'المواقع' }, { key: 'reports', label: 'التقارير' },
  { key: 'payroll', label: 'المرتبات' }, { key: 'activity', label: 'السجل' },
  { key: 'assistant', label: 'المساعد' }, { key: 'settings', label: 'الإعدادات' }
];
const EMP_NAV = [
  { key: 'home', label: 'البصمة' }, { key: 'history', label: 'سجلي' },
  { key: 'requests', label: 'طلباتي' }, { key: 'payslip', label: 'مرتبي' },
  { key: 'account', label: 'حسابي' }
];

const isEmp = () => store.mode === 'employee';
const views = () => (isEmp() ? EMP_VIEWS : MANAGER_VIEWS);
const navItems = () => (isEmp() ? EMP_NAV : MANAGER_NAV);

/* ---------------- role gate + login ---------------- */
function showGate() {
  $('#gate').hidden = false; $('#login').hidden = true; $('#app').hidden = true;
}
function showLogin(role) {
  store.mode = role;
  $('#gate').hidden = true; $('#login').hidden = false; $('#app').hidden = true;
  const mgr = role === 'manager';
  $('#mgr-form').hidden = !mgr;
  $('#emp-form').hidden = mgr;
  $('#login-title').textContent = 'حضوري جلوبال';
  $('#login-sub').textContent = mgr ? 'لوحة المدير' : 'دخول الموظف';
  $('#login-hint').textContent = mgr
    ? 'ادخل بنفس بريد وكلمة سر حسابك في حضوري.'
    : 'كود الشركة وكود الموظف من المدير. أول مرة على الجهاز ده علّم على «أول مرة».';
}

function friendly(msg) {
  const m = String(msg || '');
  if (/invalid login credentials|invalid_grant|Invalid login/i.test(m)) return 'البيانات غلط. راجع الكود وكلمة المرور، أو لو أول مرة على الجهاز علّم على «أول مرة».';
  if (/email not confirmed/i.test(m)) return 'الحساب محتاج تأكيد الإيميل الأول.';
  if (/rate limit|too many/i.test(m)) return 'محاولات كتير — استنى شوية وجرب تاني.';
  if (/invalid employee code|not found/i.test(m)) return 'كود الشركة أو كود الموظف غلط.';
  return m || 'تعذر تسجيل الدخول';
}

function initLogin() {
  $$('.role-card').forEach(b => b.onclick = () => showLogin(b.dataset.role));
  $('#back-gate').onclick = showGate;
  $('#pw-toggle').onclick = () => {
    const p = $('#password');
    p.type = p.type === 'password' ? 'text' : 'password';
    $('#pw-toggle').textContent = p.type === 'password' ? 'إظهار' : 'إخفاء';
  };
  $('#emp-pw-toggle').onclick = () => {
    const p = $('#emp-pass');
    p.type = p.type === 'password' ? 'text' : 'password';
    $('#emp-pw-toggle').textContent = p.type === 'password' ? 'إظهار' : 'إخفاء';
  };

  $('#mgr-form').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#login-error'), btn = $('#login-btn');
    err.hidden = true; btn.disabled = true; btn.textContent = 'بندخل…';
    try {
      store.mode = 'manager';
      await sb.signIn($('#email').value.trim(), $('#password').value);
      await boot();
    } catch (ex) {
      err.textContent = friendly(ex.message); err.hidden = false;
    } finally { btn.disabled = false; btn.textContent = 'دخول'; }
  };

  $('#emp-form').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#emp-error'), btn = $('#emp-btn');
    err.hidden = true; btn.disabled = true; btn.textContent = 'بندخل…';
    const join = $('#emp-join').value.trim(), code = $('#emp-code').value.trim(), pass = $('#emp-pass').value;
    const first = $('#emp-first').checked;
    try {
      store.mode = 'employee';
      if (first) await E.activate(join, code, pass);
      else await E.login(join, code, pass);
      await boot();
    } catch (ex) {
      err.textContent = friendly(ex.message); err.hidden = false;
    } finally { btn.disabled = false; btn.textContent = 'دخول'; }
  };
}

/* ---------------- boot ---------------- */
async function boot() {
  $('#login').hidden = true; $('#app').hidden = false; $('#gate').hidden = true;
  $('#ver-label').textContent = 'إصدار ' + CONFIG.VERSION;
  $('#demo-banner').hidden = !store.demo;
  try {
    await loadAll();
  } catch (e) {
    if (e.message === 'NO_COMPANY') {
      $('#view').innerHTML = `<div class="card"><div class="card-h"><h3>الحساب مش مربوط بشركة</h3></div>
        <p class="muted" style="font-size:14px;line-height:1.9">الحساب ده موجود بس مش تابع لشركة على حضوري.</p>
        <button class="btn btn-ghost btn-sm" style="margin-top:12px" onclick="localStorage.clear();location.reload()">تسجيل الخروج</button></div>`;
      return;
    }
    throw e;
  }
  // the role is decided by the membership row, not by which form was used or by a reload
  if (store.member && store.member.role) {
    store.mode = (store.member.role === 'employee') ? 'employee' : 'manager';
    try { localStorage.setItem('hodory_mode', store.mode); } catch (_) {}
  }
  // employees: make sure their own worker row is present even if RLS narrows the list
  if (isEmp() && !store.workers.find(w => w.id === store.member?.worker_id)) {
    try {
      const rows = await sb.rest(`workers?select=*&id=eq.${store.member.worker_id}&limit=1`);
      if (rows && rows[0]) store.workers.push(rows[0]);
    } catch (_) {}
  }
  buildNav();
  const u = store.session?.user;
  $('#side-company').textContent = store.demo ? 'نسخة تجريبية' : (store.company?.name || '');
  const who = isEmp() ? (E.me()?.name || 'م') : (store.member?.display_name || u?.email || 'م');
  $('#user-initial').textContent = who.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('');
  $('#user-chip').title = isEmp() ? (E.me()?.name || '') : (u?.email || '');
  if (!location.hash || !views()[currentKey()]) location.hash = '#/' + navItems()[0].key;
  render();
  startClock();
  startAutoRefresh();
  if (isEmp()) E.flushQueue();
}

/* ---------------- nav ---------------- */
function buildNav() {
  const items = navItems();
  $('#nav').innerHTML = items.map(i => `<button class="nav-item" data-view="${i.key}"><svg viewBox="0 0 24 24">${ICONS[i.key] || ''}</svg><span>${i.label}</span>${i.key === 'requests' && !isEmp() ? '<b class="badge" id="nav-req-badge" hidden>0</b>' : ''}</button>`).join('');
  $$('.nav-item').forEach(b => b.onclick = () => { location.hash = '#/' + b.dataset.view; });
  // bottom nav: all items when there are five or fewer, otherwise four + "المزيد"
  const useMore = items.length > 5;
  const bottom = (useMore ? items.slice(0, 4) : items).map(i => `<button class="bn-item" data-view="${i.key}"><svg viewBox="0 0 24 24">${ICONS[i.key] || ''}</svg><span>${i.label}</span></button>`).join('');
  const more = useMore ? `<button class="bn-item" id="bn-more"><svg viewBox="0 0 24 24"><path d="M6 10a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z"/></svg><span>المزيد</span></button>` : '';
  $('#bottomnav').innerHTML = bottom + more;
  $$('.bn-item[data-view]').forEach(b => b.onclick = () => { location.hash = '#/' + b.dataset.view; });
  const m = $('#bn-more');
  if (m) m.onclick = () => $('#sidebar').classList.toggle('open');
}

/* ---------------- router ---------------- */
function currentKey() {
  return (location.hash || '').replace('#/', '').split('?')[0];
}
function render() {
  const V = views();
  const key = V[currentKey()] ? currentKey() : navItems()[0].key;
  const v = V[key];
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === key));
  $$('.bn-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === key));
  $('#page-title').textContent = v.title;
  $('#page-sub').textContent = typeof v.sub === 'function' ? v.sub() : (v.sub || '');
  const view = $('#view');
  try {
    view.innerHTML = v.html();
    v.mount && v.mount(view);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><p>حصل خطأ في عرض الصفحة: ${String(e.message)}</p></div>`;
  }
  if (!isEmp()) {
    const pending = store.requests.filter(r => (r.status || 'pending') === 'pending').length;
    const badge = $('#nav-req-badge');
    if (badge) { badge.hidden = !pending; badge.textContent = pending; }
  }
  $('#sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}

/* ---------------- clock + refresh ---------------- */
function startClock() {
  const tick = () => { $('#clock').textContent = fmt.timeSec(new Date()); };
  tick(); clearInterval(startClock._t); startClock._t = setInterval(tick, 1000);
}
function startAutoRefresh() {
  clearInterval(startAutoRefresh._t);
  startAutoRefresh._t = setInterval(async () => {
    if (document.hidden) return;
    try { await loadAll(); render(); } catch (_) {}
  }, 60000);
}
async function refreshNow(silent) {
  try { await loadAll(); render(); if (!silent) toast('تم تحديث البيانات'); }
  catch (e) { if (!silent) toast('تعذر التحديث: ' + e.message, true); }
}

function initShell() {
  window.addEventListener('hashchange', render);
  $('#refresh-btn').onclick = () => refreshNow(false);
  $('#menu-btn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#logout-btn').onclick = async () => {
    await sb.signOut();
    store.demo = false; store.mode = null;
    location.hash = '';
    location.reload();
  };
  document.addEventListener('rerender', render);
  document.addEventListener('data-changed', () => refreshNow(true));
  // the wrapper fires this when the app comes back to the foreground, so a location
  // permission granted later still reaches the punch screen
  window.addEventListener('hodory-resume', () => refreshNow(true));
  // a WebView never follows target="_blank" on its own, so hand external links to Android
  document.addEventListener('click', ev => {
    const link = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (!/^https?:/i.test(href)) return;
    const external = href.indexOf(location.origin) !== 0;
    if (!external && link.target !== '_blank') return;
    const bridge = window.HodoryAndroid;
    if (!bridge) return;                       // browser: let the anchor do its job
    ev.preventDefault();
    if (typeof bridge.openUrl === 'function') { try { bridge.openUrl(href); return; } catch (_) {} }
    toast('الرابط مش متاح جوه التطبيق', true);
  });
}

/* ---------------- start ---------------- */
initLogin();
initShell();
if (sb.restore()) {
  boot().catch(async () => {
    await sb.signOut();
    showGate();
  });
} else {
  showGate();
}
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* keep the Arabic date label in sync when a native date picker changes */
document.addEventListener('change', ev => {
  const inp = ev.target;
  if (!inp.matches || !inp.matches('.date-wrap input[type="date"]')) return;
  const wrap = inp.closest('.date-wrap'); if (!wrap) return;
  const show = wrap.querySelector('.date-show');
  if (show && inp.value) {
    const d = new Date(inp.value + 'T12:00:00');
    show.textContent = isNaN(d) ? inp.value : `${d.getDate()} ${d.getMonth()+1} ${d.getFullYear()}`.replace(/[0-9]/g, x => '٠١٢٣٤٥٦٧٨٩'[+x]);
  }
});
