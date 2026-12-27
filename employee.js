// ===== Hodory Golopal — employee side (login, punch, history, requests, payslip) =====
import { store, sb, fmt, esc, $, $$, toast, modal, buildSessions, shiftFor, lateMinutes,
  monthKey, daysInMonth, isWeekend, REQ_KIND, REQ_STATUS, CONFIG, arNum } from './core.js';

const QKEY = 'hodory_punch_queue';
const IKEY = 'hodory_install';

export function installId() {
  let v = localStorage.getItem(IKEY);
  if (!v) {
    v = 'web-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
    localStorage.setItem(IKEY, v);
  }
  return v;
}

export const employeeEmail = (join, code) => `${String(code).trim().toLowerCase()}.${String(join).trim().toLowerCase()}@hodory.app`;

/* ---------------- auth ---------------- */
export async function activate(join, code, password) {
  const em = employeeEmail(join, code);
  const r = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/employee-activate`, {
    method: 'POST',
    headers: { apikey: CONFIG.SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ join: join.trim(), code: code.trim(), password })
  });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (_) {}
  if (!r.ok) throw new Error((j && (j.error || j.message)) || 'تعذر تفعيل الحساب — راجع كود الشركة وكود الموظف');
  await sb.signIn(em, password);
  try {
    await sb.rpc('claim_worker', { p_join: join.trim(), p_code: code.trim(), p_install: installId() });
  } catch (e) {
    await sb.signOut();
    throw new Error(e.message || 'تعذر ربط الحساب بالموظف');
  }
  return true;
}

export async function login(join, code, password) {
  await sb.signIn(employeeEmail(join, code), password);
  return true;
}

/* ---------------- who am i ---------------- */
export function me() {
  const wid = store.member?.worker_id;
  if (!wid) return null;
  return store.workers.find(w => w.id === wid) || null;
}
function siteOf(w) {
  const sid = w?.site_id || store.sites[0]?.id;
  return store.sites.find(s => s.id === sid) || null;
}

/* ---------------- geo ---------------- */
function geo() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('الجهاز مش بيدعم تحديد الموقع'));
    navigator.geolocation.getCurrentPosition(
      p => resolve(p),
      e => reject(new Error(e.code === 1 ? 'لازم تسمح للتطبيق بالوصول للموقع عشان البصمة تشتغل'
        : e.code === 3 ? 'تعذر تحديد موقعك، جرّب في مكان مفتوح تاني' : 'تعذر تحديد موقعك')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  });
}
function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/* ---------------- punches ---------------- */
function myPunches() {
  const w = me(); if (!w) return [];
  return store.punches.filter(p => p.worker_id === w.id).sort((a, b) => new Date(a.ts) - new Date(b.ts));
}
function todayPunches() {
  const dk = fmt.dateKey(new Date());
  return myPunches().filter(p => fmt.dateKey(p.ts) === dk)
    .sort((a, b) => new Date(a.ts) - new Date(b.ts));
}
// the day card is the single source of truth for today's punch: collapse runs of
// the same type (a second "in" with no "out" between it) down to the latest one
function todayTimeline() {
  const out = [];
  for (const p of todayPunches()) {
    const kind = (p.type === 'in' || p.type === 'checkin') ? 'in' : 'out';
    if (out.length && out[out.length - 1].kind === kind) out[out.length - 1] = { kind, p };
    else out.push({ kind, p });
  }
  return out;
}
function lastToday() { const t = todayPunches(); return t.length ? t[t.length - 1] : null; }
function nextType() {
  const last = lastToday();
  if (!last) return 'in';
  return (last.type === 'in' || last.type === 'checkin') ? 'out' : 'in';
}

export function queueSize() {
  try { return JSON.parse(localStorage.getItem(QKEY) || '[]').length; } catch (_) { return 0; }
}
function queue(row) {
  const q = JSON.parse(localStorage.getItem(QKEY) || '[]');
  q.push(row);
  localStorage.setItem(QKEY, JSON.stringify(q));
}
export async function flushQueue() {
  let q = [];
  try { q = JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (_) { return 0; }
  if (!q.length || !navigator.onLine) return 0;
  const keep = [];
  for (const row of q) {
    try { await sb.rest('punches', { method: 'POST', body: row, prefer: 'return=minimal' }); }
    catch (_) { keep.push(row); }
  }
  localStorage.setItem(QKEY, JSON.stringify(keep));
  return q.length - keep.length;
}

export async function punch() {
  const w = me();
  if (!w) throw new Error('حسابك مش مربوط بموظف — كلّم المدير');
  const site = siteOf(w);
  if (!site) throw new Error('مفيش موقع متسجل لك — كلّم المدير يحدد موقعك');
  if (site.lat == null || site.lon == null) throw new Error(`موقع «${site.name}» مش متحدد على الخريطة — كلّم المدير`);
  const pos = await geo();
  const d = distanceM(pos.coords.latitude, pos.coords.longitude, Number(site.lat), Number(site.lon));
  const radius = Number(site.radius || 100);
  if (d > radius) throw new Error(`انت بعيد عن الموقع ${Math.round(d)} متر (المسموح ${radius} متر)`);
  const type = nextType();
  const row = {
    company_id: store.company.id, worker_id: w.id, site_id: site.id, type,
    ts: new Date().toISOString(),
    lat: pos.coords.latitude, lon: pos.coords.longitude,
    accuracy: Math.round(pos.coords.accuracy || 0), flags: [], device_install_id: installId()
  };
  if (!navigator.onLine) { queue(row); return { type, queued: true }; }
  try {
    const rows = await sb.rest('punches', { method: 'POST', body: row, prefer: 'return=representation' });
    if (rows && rows[0]) store.punches.unshift(rows[0]);
    return { type, queued: false };
  } catch (e) {
    if (!e.status) { queue(row); return { type, queued: true }; }
    throw e;
  }
}

/* ---------------- small ui helpers ---------------- */
const pill = (t, c) => `<span class="pill ${c}">${esc(t)}</span>`;
const card = (title, body, extra = '') => `<div class="card"><div class="card-h"><h3>${esc(title)}</h3>${extra}</div>${body}</div>`;

function monthStats(ym) {
  const w = me();
  const sessions = buildSessions(myPunches()).filter(s => s.day.startsWith(ym));
  const days = new Set(sessions.map(s => s.day));
  const mins = sessions.reduce((a, s) => a + (s.mins || 0), 0);
  const late = sessions.reduce((a, s) => a + lateMinutes(s), 0);
  const [y, m] = ym.split('-').map(Number);
  const dim = daysInMonth(ym);
  const today = new Date();
  const isCur = (y === today.getFullYear() && m === today.getMonth() + 1);
  const lastDay = isCur ? today.getDate() : dim;
  const presentDays = [...days].filter(d => !isWeekend(new Date(d)));
  // absences only count from the first day this worker actually appears in the month,
  // so someone added mid-month is not charged for the days before they joined
  const startDay = presentDays.length ? Math.min(...presentDays.map(d => Number(d.split('-')[2]))) : 1;
  let workDays = 0;
  for (let i = startDay; i <= lastDay; i++) { if (!isWeekend(new Date(y, m - 1, i))) workDays++; }
  const absent = Math.max(0, workDays - presentDays.length);
  const wage = Number(w?.monthly_wage || 0);
  // advances live in their own table (advances), not in requests
  const advances = (store.advances || []).filter(a => a.worker_id === w?.id
    && String(a.day || a.from_day || a.created_at || '').startsWith(ym))
    .reduce((a, r) => a + Number(r.amount || r.value || 0), 0);
  const penalties = (store.penalties || []).filter(r => r.worker_id === w?.id
    && String(r.day || r.from_day || r.created_at || '').startsWith(ym))
    .reduce((a, r) => a + Number(r.amount || 0), 0);
  const absentCut = wage ? Math.round((wage / 30) * absent) : 0;
  return { sessions, days: days.size, mins, late, workDays, absent, wage, advances, penalties, absentCut,
    net: Math.max(0, wage - absentCut - advances - penalties) };
}

// «٢٩ ديسمبر» from a YYYY-MM-DD key, parsed as a local date so it never shifts a day
const dayAr = s => {
  const p = String(s || '').split('-').map(Number);
  if (p.length < 3 || !p[0]) return '';
  return fmt.dayMonth(new Date(p[0], p[1] - 1, p[2]));
};

/* ---------------- HOME / PUNCH ---------------- */
export const home = {
  title: 'البصمة',
  sub: () => store.company?.name || '',
  html() {
    const w = me(), site = siteOf(w);
    const last = lastToday();
    const nt = nextType();
    const st = monthStats(monthKey());
    const inside = last && (last.type === 'in' || last.type === 'checkin');
    const q = queueSize();
    return `
    <div class="punch-card ${inside ? 'inside' : ''}">
      <div class="pc-name">${esc(w?.name || 'موظف')}</div>
      <div class="pc-meta">${esc(site?.name || 'مفيش موقع')}${w?.code ? ' · كود ' + esc(w.code) : ''}</div>
      <div class="pc-state">${inside
        ? `انت داخل من <b>${fmt.time(last.ts)}</b>`
        : (last ? `آخر بصمة خروج <b>${fmt.time(last.ts)}</b>` : 'لسه ما بصمتش النهاردة')}</div>
      <button id="punch-btn" class="punch-btn">${nt === 'in' ? 'بصمة حضور' : 'بصمة انصراف'}</button>
      <div id="punch-msg" class="punch-msg"></div>
      <div id="geo-line" class="geo-line">بنتحقق من موقعك…</div>
      ${q ? `<div class="queue-note">${q} بصمة محفوظة على الجهاز وهتترفع لما النت يرجع</div>` : ''}
    </div>

    ${card('الشهر ده', `<div class="stat-row">
        <div class="stat"><b>${fmt.num(st.days)}</b><span>يوم حضور</span></div>
        <div class="stat"><b>${fmt.hours(st.mins)}</b><span>ساعة</span></div>
        <div class="stat"><b>${st.late ? fmt.dur(st.late) : '0'}</b><span>تأخير</span></div>
        <div class="stat"><b>${fmt.num(st.absent)}</b><span>غياب</span></div>
      </div>`)}

    ${card('النهاردة', todayTimeline().length
      ? `<ul class="tl">${todayTimeline().map(x => `<li><b>${x.kind === 'in' ? 'حضور' : 'انصراف'}</b><span>${fmt.time(x.p.ts)}</span></li>`).join('')}</ul>`
      : `<p class="muted">مفيش بصمات النهاردة.</p>`)}
    `;
  },
  mount(root) {
    const btn = $('#punch-btn', root);
    const msg = $('#punch-msg', root);
    const geoLine = $('#geo-line', root);
    const w = me(), site = siteOf(w);

    (async () => {
      if (!site || site.lat == null) { geoLine.textContent = 'موقع العمل مش متحدد — كلّم المدير'; return; }
      try {
        const pos = await geo();
        const d = distanceM(pos.coords.latitude, pos.coords.longitude, Number(site.lat), Number(site.lon));
        const r = Number(site.radius || 100);
        geoLine.innerHTML = d <= r
          ? `انت جوه نطاق ${esc(site.name)} (${Math.round(d)} م من ${r} م)`
          : `انت بعيد ${Math.round(d)} م عن ${esc(site.name)} — المسموح ${r} م`;
        geoLine.className = 'geo-line ' + (d <= r ? 'ok' : 'bad');
      } catch (e) { geoLine.textContent = e.message; geoLine.className = 'geo-line bad'; }
    })();

    btn.onclick = async () => {
      btn.disabled = true; msg.textContent = ''; msg.className = 'punch-msg';
      const old = btn.textContent; btn.textContent = 'بنسجل…';
      try {
        const res = await punch();
        msg.textContent = res.queued ? 'اتسجلت على الجهاز وهتترفع لما النت يرجع' : (res.type === 'in' ? 'تم تسجيل الحضور' : 'تم تسجيل الانصراف');
        msg.classList.add('ok');
        setTimeout(() => document.dispatchEvent(new CustomEvent('data-changed')), 400);
      } catch (e) {
        msg.textContent = e.message; msg.classList.add('bad');
      } finally { btn.disabled = false; btn.textContent = old; }
    };
  }
};

/* ---------------- HISTORY ---------------- */
export const history = {
  title: 'سجلي',
  sub: 'آخر ٤٥ يوم',
  html() {
    const w = me();
    const sessions = buildSessions(myPunches()).filter(s => s.worker_id === w?.id).slice(0, 60);
    if (!sessions.length) return card('السجل', '<p class="muted">مفيش بصمات لسه.</p>');
    const byDay = new Map();
    for (const s of sessions) { if (!byDay.has(s.day)) byDay.set(s.day, []); byDay.get(s.day).push(s); }
    const rows = [...byDay.entries()].map(([day, list]) => {
      const mins = list.reduce((a, s) => a + (s.mins || 0), 0);
      const open = list.some(s => s.open);
      return `<div class="day-row">
        <div class="dr-head"><b>${fmt.weekday(day + 'T00:00:00')} ${arNum(day.split('-').reverse().join('/'))}</b>
        <span class="${open ? 'warn' : ''}">${mins ? fmt.dur(mins) : (open ? 'مفتوح' : '—')}</span></div>
        <div class="dr-body">${list.map(s => `<span class="chip">${s.inTs ? fmt.time(s.inTs) : '—'} → ${s.outTs ? fmt.time(s.outTs) : '…'}</span>`).join('')}</div>
      </div>`;
    }).join('');
    return card('سجل الحضور', rows);
  }
};

/* ---------------- MY REQUESTS ---------------- */
export const requests = {
  title: 'طلباتي',
  sub: () => {
    const mine = myReqs();
    const p = mine.filter(r => (r.status || 'pending') === 'pending').length;
    return p ? `${p} معلّق` : 'كل الطلبات';
  },
  html() {
    const mine = myReqs();
    const list = mine.length ? mine.map(r => {
      const st = REQ_STATUS[r.status || 'pending'] || { t: r.status, c: 'warn' };
      return `<div class="req-row">
        <div><b>${esc(REQ_KIND[r.kind] || r.kind || 'طلب')}</b>
          <div class="muted small">${dayAr(r.from_day)}${r.to_day && r.to_day !== r.from_day ? ' ← ' + dayAr(r.to_day) : ''}${r.reason ? ' · ' + esc(r.reason) : ''}</div></div>
        <div>${pill(st.t, st.c)}</div></div>`;
    }).join('') : '<p class="muted">مفيش طلبات لسه.</p>';
    return card('طلباتي', list, '<button id="new-req" class="btn btn-primary btn-sm">طلب جديد</button>');
  },
  mount(root) {
    $('#new-req', root).onclick = () => {
      // only these kinds pass the database check constraint on requests.kind
      const kinds = ['leave', 'permission', 'mission', 'overtime', 'wfh'];
      const m = modal({
        title: 'طلب جديد',
        body: `<label>نوع الطلب</label>
          <select id="rq-kind">${kinds.map(k => `<option value="${k}">${esc(REQ_KIND[k] || k)}</option>`).join('')}</select>
          <div class="row-2"><div><label>من يوم</label><div class="date-wrap"><span class="date-show">${fmt.dayMonth(new Date())}</span><input id="rq-from" type="date" value="${fmt.dateKey(new Date())}"></div></div>
          <div><label>إلى يوم</label><div class="date-wrap"><span class="date-show">${fmt.dayMonth(new Date())}</span><input id="rq-to" type="date" value="${fmt.dateKey(new Date())}"></div></div></div>
          <label>السبب / التفاصيل</label><textarea id="rq-reason" rows="3" placeholder="اكتب السبب"></textarea>
          <p id="rq-err" class="login-error" hidden></p>`,
        footer: `<button class="btn btn-ghost" data-cancel>إلغاء</button><button class="btn btn-primary" id="rq-send">إرسال</button>`
      });
      m.root.querySelector('[data-cancel]').onclick = m.close;
      m.root.querySelector('#rq-send').onclick = async () => {
        const btn = m.root.querySelector('#rq-send');
        btn.disabled = true;
        try {
          const w = me();
          await sb.rest('requests', {
            method: 'POST', prefer: 'return=minimal',
            body: {
              company_id: store.company.id, worker_id: w.id,
              kind: $('#rq-kind').value, from_day: $('#rq-from').value || null,
              // to_day is NOT NULL in the database: a single-day request repeats from_day
              to_day: $('#rq-to').value || $('#rq-from').value || null,
              reason: $('#rq-reason').value.trim() || null,
              status: 'pending', created_at: new Date().toISOString()
            }
          });
          m.close(); toast('تم إرسال الطلب');
          document.dispatchEvent(new CustomEvent('data-changed'));
        } catch (e) {
          const err = m.root.querySelector('#rq-err');
          err.textContent = e.message; err.hidden = false; btn.disabled = false;
        }
      };
    };
  }
};
function myReqs() {
  const w = me();
  return store.requests.filter(r => r.worker_id === w?.id)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}

/* ---------------- MY PAYSLIP ---------------- */
export const payslip = {
  title: 'مرتبي',
  sub: () => fmt.monthLabel(payslip.ym || monthKey()),
  ym: null,
  html() {
    const ym = payslip.ym || monthKey();
    const st = monthStats(ym);
    const line = (k, v, cls = '') => `<div class="pay-line ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;
    return card(`شيت ${fmt.monthLabel(ym)}`,
      `<div class="pay-block">
        ${line('أيام حضور', fmt.num(st.days))}
        ${line('ساعات العمل', fmt.hours(st.mins) + ' س')}
        ${line('تأخير', st.late ? fmt.dur(st.late) : '0')}
        ${line('غياب', fmt.num(st.absent) + ' يوم')}
        <hr>
        ${line('الأجر الأساسي', fmt.money(st.wage))}
        ${st.absentCut ? line('خصم غياب', '− ' + fmt.money(st.absentCut), 'bad') : ''}
        ${st.advances ? line('سلف', '− ' + fmt.money(st.advances), 'bad') : ''}
        ${st.penalties ? line('جزاءات', '− ' + fmt.money(st.penalties), 'bad') : ''}
        <hr>
        ${line('الصافي', fmt.money(st.net), 'net')}
      </div>
      <p class="muted small">حساب تقديري من بصماتك. الشيت النهائي بيصدره المدير.</p>`,
      `<div class="ym-step"><button class="ym-arrow" id="pay-prev" aria-label="الشهر السابق">›</button>
        <b id="pay-ym-label">${fmt.monthLabel(ym)}</b>
        <button class="ym-arrow" id="pay-next" aria-label="الشهر التالي">‹</button></div>`);
  },
  mount(root) {
    const shiftMonth = n => {
      const cur = payslip.ym || monthKey();
      const [y, m] = cur.split('-').map(Number);
      const d = new Date(y, m - 1 + n, 1);
      payslip.ym = `${d.getFullYear()}-${fmt.pad(d.getMonth() + 1)}`;
      document.dispatchEvent(new CustomEvent('rerender'));
    };
    const prev = $('#pay-prev', root), next = $('#pay-next', root);
    if (prev) prev.onclick = () => shiftMonth(-1);
    if (next) next.onclick = () => shiftMonth(1);
    if (!store.advances && !store._advTried) {
      store._advTried = true;
      const w = me();
      if (w) {
        sb.rest(`advances?select=*&company_id=eq.${store.company.id}&worker_id=eq.${w.id}&limit=200`)
          .then(rows => { store.advances = rows || []; document.dispatchEvent(new CustomEvent('rerender')); })
          .catch(() => { store.advances = []; });
      }
    }
  }
};

/* ---------------- MY ACCOUNT ---------------- */
export const account = {
  title: 'حسابي',
  sub: () => me()?.name || '',
  html() {
    const w = me(), site = siteOf(w);
    return `
    ${card('بياناتي', `<div class="kv"><span>الاسم</span><b>${esc(w?.name || '—')}</b></div>
      <div class="kv"><span>كود الموظف</span><b>${esc(w?.code || '—')}</b></div>
      <div class="kv"><span>الوظيفة</span><b>${esc(w?.trade || w?.job || '—')}</b></div>
      <div class="kv"><span>الموقع</span><b>${esc(site?.name || '—')}</b></div>
      <div class="kv"><span>الشركة</span><b>${esc(store.company?.name || '—')}</b></div>`)}
    ${card('البرنامج', `<div class="kv"><span>الإصدار</span><b>${esc(CONFIG.VERSION)}</b></div>
      <div class="kv"><span>الجهاز</span><b>${esc(installId())}</b></div>
      <button id="acc-logout" class="btn btn-ghost btn-block" style="margin-top:12px">تسجيل الخروج</button>`)}
    `;
  },
  mount(root) {
    $('#acc-logout', root).onclick = async () => {
      await sb.signOut(); localStorage.removeItem('hodory_console_session');
      location.hash = ''; location.reload();
    };
  }
};
