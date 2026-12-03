/* odia · hábitos e foco
   sem servidor, sem login, sem notificação. tudo fica neste aparelho.
   tempo é sempre calculado a partir do horário de início guardado,
   nunca somado de segundo em segundo: conta certo com o app fechado. */
'use strict';
(function () {

  // ─────────────────────────── constantes

  const SCHEMA = 1;
  const KEY = 'odia';
  const MIN = 60000;
  const DS = ['s', 't', 'q', 'q', 's', 's', 'd'];
  const DABBR = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const DFULL = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MONF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const PAL = ['#ff5a1f', '#2f6bff', '#10a35a', '#9b5cff', '#e0a000', '#ff3d7f', '#00a0a8', '#111111'];
  const OUT = '#d6d6d6';
  const IDEAS = ['beber água', 'ler', 'treinar', 'meditar', 'dormir cedo', 'estudar 1h por dia'];
  const TYPES = [['check', 'sim/não'], ['count', 'quantidade'], ['time', 'tempo']];
  const FREQS = [['daily', 'todo dia'], ['days', 'dias'], ['weekly', 'x/semana']];
  const TPLS = [['dia', 'o dia'], ['pomo', 'pomodoro'], ['mais', '+1 −1'], ['querer', 'tem que querer'], ['noite', 'tem dia que parece noite']];

  // ─────────────────────────── utilidades

  const now = () => Date.now();
  const p2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const keyOf = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const keyAt = (ms) => keyOf(new Date(ms));
  const dateOf = (k) => { const a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); };
  const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const dow = (k) => (dateOf(k).getDay() + 6) % 7; // segunda = 0
  const weekStart = (k) => addDays(k, -dow(k));
  const startMs = (k) => dateOf(k).getTime();
  const diffDays = (a, b) => Math.round((startMs(b) - startMs(a)) / 86400000);
  const hm = (ms) => { const t = Math.floor(Math.max(0, ms) / MIN), h = Math.floor(t / 60), m = t % 60; return h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m + 'm'; };
  const hmUp = (ms) => hm(Math.ceil(Math.max(0, ms) / MIN) * MIN);
  const clk = (ms) => { const t = Math.floor(Math.max(0, ms) / 1000); return Math.floor(t / 3600) + ':' + p2(Math.floor(t / 60) % 60) + ':' + p2(t % 60); };
  const hhmm = (ms) => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
  const dateLong = (k) => { const d = dateOf(k); return DFULL[dow(k)] + ', ' + d.getDate() + ' de ' + MONF[d.getMonth()]; };
  const dayMon = (k) => { const d = dateOf(k); return d.getDate() + ' ' + MON[d.getMonth()]; };
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const toInt = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
  const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); return m ? clamp(+m[1], 0, 23) * 60 + clamp(+m[2], 0, 59) : null; };
  const minStr = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
  function splitDays(a, b) {
    const out = [];
    while (a < b) { const nx = startMs(addDays(keyAt(a), 1)); const e = Math.min(b, nx); out.push([a, e]); a = e; }
    return out;
  }
  function whenLabel(ms, T) {
    const k = keyAt(ms);
    if (k === T) return 'às ' + hhmm(ms);
    if (k === addDays(T, -1)) return 'ontem às ' + hhmm(ms);
    return 'em ' + dayMon(k) + ' às ' + hhmm(ms);
  }
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;

  // ─────────────────────────── dados

  function defaultCfg() { return { focus: 25, short: 5, long: 15, every: 4, autoBreak: true, autoFocus: false }; }
  function freshPomo(cfg) { return { phase: 'focus', running: false, endsAt: 0, left: cfg.focus * MIN, cycle: 0, segs: [], segStart: 0, target: '', other: '', chainStart: 0 }; }
  function defaults() {
    const cfg = defaultCfg();
    return { v: SCHEMA, habits: [], marks: {}, sessions: [], running: null, pomoCfg: cfg, pomo: freshPomo(cfg), settings: { idle: 120 }, lastBackup: null };
  }

  function cleanHabit(h) {
    const type = ['check', 'count', 'time'].includes(h.type) ? h.type : 'check';
    const freq = ['daily', 'days', 'weekly'].includes(h.freq) ? h.freq : 'daily';
    return {
      id: String(h.id),
      name: String(h.name || '').slice(0, 80) || 'hábito',
      type,
      target: clamp(toInt(h.target) || 1, 1, 99),
      mins: clamp(toInt(h.mins) || 60, 1, 23 * 60 + 59),
      freq,
      days: Array.isArray(h.days) ? [...new Set(h.days.map(toInt).filter((d) => d >= 0 && d <= 6))].sort() : [],
      perWeek: clamp(toInt(h.perWeek) || 3, 1, 7),
      color: /^#[0-9a-f]{6}$/i.test(h.color || '') ? h.color.toLowerCase() : null,
      archived: !!h.archived,
      archivedAt: h.archivedAt || null,
      created: /^\d{4}-\d{2}-\d{2}$/.test(h.created || '') ? h.created : keyAt(now())
    };
  }

  // recebe qualquer coisa (o que estava guardado ou um backup) e devolve dados válidos na versão atual
  function migrate(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    // quando existir schema 2: if (raw.v === 1) { ...; raw.v = 2; }
    const o = d;
    o.habits = Array.isArray(raw.habits) ? raw.habits.filter((h) => h && h.id).map(cleanHabit) : [];
    o.marks = {};
    if (raw.marks && typeof raw.marks === 'object') {
      for (const k of Object.keys(raw.marks)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !raw.marks[k] || typeof raw.marks[k] !== 'object') continue;
        const day = {};
        for (const id of Object.keys(raw.marks[k])) { const v = toInt(raw.marks[k][id]); if (v > 0) day[id] = v; }
        if (Object.keys(day).length) o.marks[k] = day;
      }
    }
    o.sessions = Array.isArray(raw.sessions) ? raw.sessions
      .filter((s) => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
      .map((s) => ({ id: String(s.id || uid()), hid: s.hid ? String(s.hid) : null, other: String(s.other || '').slice(0, 60), start: s.start, end: s.end, pomo: s.pomo ? 1 : 0, pomoDone: s.pomoDone ? 1 : 0 })) : [];
    o.running = raw.running && raw.running.hid && Number.isFinite(raw.running.start) ? { hid: String(raw.running.hid), start: raw.running.start, ack: raw.running.ack || 0 } : null;
    const c = Object.assign(defaultCfg(), raw.pomoCfg || {});
    o.pomoCfg = { focus: clamp(toInt(c.focus), 1, 180), short: clamp(toInt(c.short), 1, 60), long: clamp(toInt(c.long), 1, 90), every: clamp(toInt(c.every), 2, 12), autoBreak: !!c.autoBreak, autoFocus: !!c.autoFocus };
    o.pomo = Object.assign(freshPomo(o.pomoCfg), raw.pomo && typeof raw.pomo === 'object' ? raw.pomo : {});
    if (!Array.isArray(o.pomo.segs)) o.pomo.segs = [];
    o.settings = { idle: [0, 60, 120, 180].includes(raw.settings && raw.settings.idle) ? raw.settings.idle : 120 };
    o.lastBackup = Number.isFinite(raw.lastBackup) ? raw.lastBackup : null;
    o.v = SCHEMA;
    return o;
  }

  function load() {
    let txt = null;
    try { txt = localStorage.getItem(KEY); } catch (e) { return defaults(); }
    if (!txt) return defaults();
    try { return migrate(JSON.parse(txt)); }
    catch (e) {
      try { localStorage.setItem(KEY + ':ilegivel:' + Date.now(), txt); } catch (e2) { /* sem espaço */ }
      return defaults();
    }
  }
  let saveFailed = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; }
    catch (e) { if (!saveFailed) toast('não deu pra salvar neste aparelho.'); saveFailed = true; }
  }

  let S = load();

  const hab = (id) => S.habits.find((h) => h.id === id);
  const activeHabits = () => S.habits.filter((h) => !h.archived);
  const timeHabits = () => activeHabits().filter((h) => h.type === 'time');
  function nextColor() {
    const used = new Set(S.habits.filter((h) => h.type === 'time' && !h.archived).map((h) => h.color));
    return PAL.find((c) => !used.has(c)) || PAL[S.habits.length % PAL.length];
  }

  // ─────────────────────────── sessões

  // toda sessão é guardada já dividida na meia-noite: cada pedaço pertence a um dia só
  function addSession(o) {
    const pieces = splitDays(o.start, o.end).map(([a, b]) => ({ id: uid(), hid: o.hid || null, other: o.hid ? '' : String(o.other || '').trim().slice(0, 60), start: a, end: b, pomo: o.pomo ? 1 : 0, pomoDone: 0 }));
    if (pieces.length && o.pomoDone) pieces[pieces.length - 1].pomoDone = 1;
    S.sessions.push(...pieces);
  }
  const sessName = (s) => {
    const h = s.hid && hab(s.hid);
    return h ? h.name : 'outro · ' + (s.other || 'sem nome');
  };
  function recentOthers() {
    const seen = new Set(), out = [];
    const list = S.sessions.filter((s) => !s.hid && s.other).sort((a, b) => b.end - a.end);
    for (const s of list) { const k = s.other.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(s.other); } if (out.length >= 4) break; }
    return out;
  }

  // ─────────────────────────── play do hoje

  function stopRun(t, endAt) {
    const r = S.running;
    if (!r) return;
    const end = Math.max(r.start, endAt == null ? t : endAt);
    if (end - r.start >= MIN) addSession({ hid: r.hid, start: r.start, end });
    S.running = null;
  }
  function startRun(hid, t) {
    if (S.running) stopRun(t);
    if (S.pomo.running && S.pomo.phase === 'focus') pomoPause(t);
    S.running = { hid, start: t, ack: 0 };
  }

  // ─────────────────────────── pomodoro

  const cfg = () => S.pomoCfg;
  const durOf = (ph) => (ph === 'focus' ? cfg().focus : ph === 'short' ? cfg().short : cfg().long) * MIN;
  const pomoLeft = (t) => (S.pomo.running ? Math.max(0, S.pomo.endsAt - t) : S.pomo.left);

  function pomoStart(t) {
    const p = S.pomo;
    if (p.running) return;
    if (p.phase === 'focus') { if (S.running) stopRun(t); p.segStart = t; }
    if (!(p.left > 0)) p.left = durOf(p.phase);
    p.endsAt = t + p.left;
    p.running = true;
    p.chainStart = t;
  }
  function pomoPause(t) {
    const p = S.pomo;
    if (!p.running) return;
    p.left = Math.max(0, p.endsAt - t);
    if (p.phase === 'focus' && t > p.segStart) p.segs.push([p.segStart, t]);
    p.running = false;
  }
  // pra qual hábito o foco conta: o escolhido, ou o primeiro hábito de tempo, ou "outro"
  function pomoTarget() {
    const p = S.pomo;
    if (p.target === 'outro') return 'outro';
    const th = timeHabits();
    if (th.some((h) => h.id === p.target)) return p.target;
    return th[0] ? th[0].id : 'outro';
  }
  function commitFocus() {
    const p = S.pomo;
    const tg = pomoTarget();
    const h = tg !== 'outro' && hab(tg);
    const tgt = h ? { hid: h.id } : { hid: null, other: p.other.trim() || 'sem nome' };
    const segs = p.segs.filter((sg) => sg[1] > sg[0]);
    segs.forEach((sg, i) => addSession(Object.assign({}, tgt, { start: sg[0], end: sg[1], pomo: 1, pomoDone: i === segs.length - 1 })));
    p.segs = [];
  }
  // avança as fases que já terminaram, a partir dos horários guardados
  function advancePomo(t) {
    const p = S.pomo;
    let changed = false, guard = 0;
    while (p.running && t >= p.endsAt && guard++ < 1000) {
      const end = p.endsAt;
      changed = true;
      if (p.phase === 'focus') {
        p.segs.push([p.segStart, end]);
        commitFocus();
        p.cycle += 1;
        p.phase = p.cycle % cfg().every === 0 ? 'long' : 'short';
        if (cfg().autoBreak) p.endsAt = end + durOf(p.phase);
        else { p.running = false; p.left = durOf(p.phase); }
      } else {
        if (p.phase === 'long') p.cycle = 0;
        p.phase = 'focus';
        // começar o próximo foco sozinho só vale até o limite do "ainda tá aí?"
        const lim = S.settings.idle * MIN;
        if (cfg().autoFocus && (!lim || end - p.chainStart < lim)) { p.segStart = end; p.endsAt = end + durOf('focus'); }
        else { p.running = false; p.left = durOf('focus'); }
      }
    }
    if (changed) save();
    return changed;
  }
  function pomoSkip(t) {
    const p = S.pomo;
    if (p.phase === 'focus') { p.segs = []; p.phase = 'short'; }
    else { if (p.phase === 'long') p.cycle = 0; p.phase = 'focus'; }
    p.running = false;
    p.left = durOf(p.phase);
  }
  function pomoReset() {
    const p = S.pomo;
    Object.assign(p, { phase: 'focus', running: false, left: durOf('focus'), cycle: 0, segs: [], endsAt: 0 });
  }
  function setCfg(patch, t) {
    const p = S.pomo;
    const fresh = !p.running && p.left === durOf(p.phase) && !p.segs.length;
    Object.assign(S.pomoCfg, patch);
    const d = durOf(p.phase);
    if (fresh) p.left = d;
    else if (!p.running) p.left = Math.min(p.left, d);
    else p.endsAt = Math.min(p.endsAt, t + d);
  }

  // ─────────────────────────── índice do dia (recalculado a cada desenho)

  function buildIndex(t) {
    const T = keyAt(t);
    const ms = new Map(), byDay = new Map(), pomos = new Map(), pomoMs = new Map();
    const put = (s) => {
      const k = keyAt(s.start);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(s);
      const h = s.hid && hab(s.hid);
      const hk = h && h.type === 'time' ? h.id : '~';
      let m = ms.get(k);
      if (!m) ms.set(k, (m = new Map()));
      const dur = s.end - s.start;
      m.set(hk, (m.get(hk) || 0) + dur);
      m.set('*', (m.get('*') || 0) + dur);
      if (s.pomo) pomoMs.set(k, (pomoMs.get(k) || 0) + dur);
      if (s.pomoDone) pomos.set(k, (pomos.get(k) || 0) + 1);
    };
    S.sessions.forEach(put);
    if (S.running && t > S.running.start) splitDays(S.running.start, t).forEach(([a, b]) => put({ id: 'live', hid: S.running.hid, other: '', start: a, end: b, live: true }));
    let first = T;
    S.habits.forEach((h) => { if (h.created < first) first = h.created; });
    for (const k of byDay.keys()) if (k < first) first = k;
    return { t, T, Y: addDays(T, -1), ms, byDay, pomos, pomoMs, memo: new Map(), first };
  }
  function memo(idx, key, fn) { if (idx.memo.has(key)) return idx.memo.get(key); const v = fn(); idx.memo.set(key, v); return v; }
  const dayMs = (idx, hk, k) => { const m = idx.ms.get(k); return (m && m.get(hk)) || 0; };
  const dayTotal = (idx, k) => dayMs(idx, '*', k);
  const markVal = (h, k) => (S.marks[k] && S.marks[k][h.id]) || 0;
  const markDone = (h, k) => { const v = markVal(h, k); return h.type === 'count' ? v >= h.target : v >= 1; };
  function weekGoal(h) { const n = h.freq === 'daily' ? 7 : h.freq === 'days' ? h.days.length : h.perWeek; return h.mins * MIN * n; }
  function weekArr(idx, h, ws) {
    return memo(idx, 'w|' + h.id + '|' + ws, () => {
      const a = [];
      for (let i = 0; i < 7; i++) { const k = addDays(ws, i); a.push(h.type === 'time' ? dayMs(idx, h.id, k) : (markDone(h, k) ? 1 : 0)); }
      return a;
    });
  }
  const sumTo = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s; };
  const isDueBase = (h, k) => h.freq !== 'days' || h.days.includes(dow(k));

  // como um hábito fica num dia
  function habitDay(idx, h, k) {
    return memo(idx, 'h|' + h.id + '|' + k, () => {
      if (!isDueBase(h, k)) return { h, off: true, shown: false, done: false };
      const ws = weekStart(k), i = dow(k), arr = weekArr(idx, h, ws);
      if (h.type === 'time') {
        const ms = arr[i], goal = h.mins * MIN, wg = weekGoal(h);
        const before = sumTo(arr, i), through = before + ms;
        if (h.freq === 'weekly') {
          if (before >= wg) return { h, closed: true, shown: false, done: true, auto: true, ms };
          return { h, shown: true, weekly: true, done: ms >= goal, ms, weekMs: through, wg };
        }
        const own = ms >= goal;
        return { h, shown: true, done: own || through >= wg, own, weekClosed: through >= wg, ms, weekMs: through, wg };
      }
      const v = markVal(h, k), own = markDone(h, k);
      if (h.freq === 'weekly') {
        const before = sumTo(arr, i);
        if (before >= h.perWeek) return { h, closed: true, shown: false, done: true, auto: true, v };
        return { h, shown: true, weekly: true, done: own, v, weekCount: before + (own ? 1 : 0) };
      }
      return { h, shown: true, done: own, v };
    });
  }
  // hábitos que valem num dia: hoje e ontem mostram os ativos; dias antigos, os que existiam
  function habitsForDay(idx, k) {
    if (k >= idx.Y) return S.habits.filter((h) => !h.archived);
    return S.habits.filter((h) => h.created <= k && (!h.archived || (h.archivedAt && h.archivedAt > k)));
  }
  function daySummary(idx, k) {
    return memo(idx, 's|' + k, () => {
      const list = habitsForDay(idx, k).map((h) => habitDay(idx, h, k));
      const shown = list.filter((x) => x.shown);
      return { list, shown, done: shown.filter((x) => x.done).length, due: shown.length, off: list.filter((x) => x.off), closed: list.filter((x) => x.closed) };
    });
  }
  // dias seguidos: o dia conta se pelo menos 1 hábito foi feito
  function streakRun(idx, k) {
    return memo(idx, 'st|' + k, () => {
      let d = k;
      if (daySummary(idx, d).done === 0) d = addDays(d, -1);
      const days = [];
      while (d >= idx.first && daySummary(idx, d).done > 0) { days.push(d); d = addDays(d, -1); }
      return days;
    });
  }
  function habitStreak(idx, h, k) {
    let d = k;
    if (!habitDay(idx, h, d).done) d = addDays(d, -1);
    let n = 0, guard = 0;
    while (d >= h.created && guard++ < 4000) {
      const x = habitDay(idx, h, d);
      if (x.off) { d = addDays(d, -1); continue; }
      if (!x.done) break;
      n++; d = addDays(d, -1);
    }
    return n;
  }

  // ─────────────────────────── estado da interface

  const ui = {
    route: 'hoje', param: '', query: new URLSearchParams(), past: false,
    picked: [], focoSheet: false, weekOff: 0, sel: null, colorEdit: null, hexDraft: '',
    form: null, formFor: '', confirm: null, idle: null, toast: '', toastLow: false,
    exp: { tpl: 'dia', fmt: 'story', white: true, past: false, saved: '' }
  };
  let toastTimer = 0;
  function toast(msg, low) {
    ui.toast = msg; ui.toastLow = !!low;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast = ''; render(); }, 2800);
  }

  // ─────────────────────────── ícones

  const svg = (w, vb, body, extra) => `<svg width="${w}" height="${w}" viewBox="${vb}" fill="none" stroke="#111111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra || ''}>${body}</svg>`;
  const I = {
    export: svg(20, '0 0 24 24', '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6"/>'),
    sliders: svg(20, '0 0 24 24', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
    left: (s) => svg(s, '0 0 24 24', '<path d="M14.5 6l-6 6 6 6"/>'),
    right: (s) => svg(s, '0 0 24 24', '<path d="M9.5 6l6 6-6 6"/>'),
    chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#767676" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
    close: svg(18, '0 0 18 18', '<path d="M4 4l10 10M14 4L4 14"/>'),
    play: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.5 2.5v9l7-4.5z" fill="#111111"/></svg>',
    pause: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 2.5h2.4v9H3.5zM8.1 2.5h2.4v9H8.1z" fill="#ffffff"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.2l2.6 2.6L11 4.4"/></svg>',
    skip: svg(18, '0 0 24 24', '<path d="M6 6l8 6-8 6zM17 6v12"/>'),
    reset: svg(18, '0 0 24 24', '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>')
  };

  // ─────────────────────────── pedaços comuns

  function nav(cur) {
    const tab = (r, l) => `<a href="#/${r}" data-tab class="tab${cur === r ? ' on' : ''}"${cur === r ? ' aria-current="page"' : ''}><span class="tdot"></span>${l}</a>`;
    return `<nav class="nav" aria-label="navegação">${tab('hoje', 'hoje')}${tab('foco', 'foco')}${tab('ritmo', 'ritmo')}</nav>`;
  }
  const chip = (on, label, act, arg, cls, attrs) => `<button type="button" class="chip${cls ? ' ' + cls : ''}${on ? ' on' : ''}" data-act="${act}" data-arg="${esc(arg)}" aria-pressed="${on}"${attrs || ''}>${esc(label)}</button>`;
  const segBtn = (on, label, act, arg, attrs) => `<button type="button" class="${on ? 'on' : ''}" data-act="${act}" data-arg="${esc(arg)}" aria-pressed="${on}"${attrs || ''}>${esc(label)}</button>`;
  const closeHead = (title, right) => `<header class="top"><button type="button" class="ib ib-l" data-act="back" aria-label="fechar">${I.close}</button><span class="mtitle">${esc(title)}</span>${right || '<span class="spacer32"></span>'}</header>`;
  const backHead = () => `<header class="top" style="justify-content:flex-start"><button type="button" class="ib ib-l" data-act="back" aria-label="voltar">${I.left(18)}</button></header>`;
  const sheet = (id, body, cls) => `<div class="backdrop" data-act="closeSheet" aria-hidden="true"></div><section class="sheet${cls ? ' ' + cls : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}"><span class="handle"></span>${body}</section>`;
  const daysList = (days) => (days.length === 7 ? 'todo dia' : days.map((d) => DABBR[d]).join(', '));

  // ─────────────────────────── tela: primeiro uso

  function vVazio(idx) {
    const n = ui.picked.length;
    const ideas = IDEAS.map((l) => chip(ui.picked.includes(l), l, 'pick', l, 'big')).join('');
    const cta = n === 0 ? 'criar meu hábito' : n === 1 ? 'começar com 1 hábito' : 'começar com ' + n + ' hábitos';
    const hint = n === 0 ? 'ou monte o seu do zero: sim/não, quantidade ou tempo.' : 'entram como todo dia. dá pra ajustar cada um depois, tocando no nome.';
    const arch = S.habits.some((h) => h.archived);
    return `<main class="scr vz" data-k="vazio">
<header class="vzhead"><span class="brand">odia</span><span class="f13 gray">${esc(dateLong(idx.T))}</span></header>
<section class="vzmain">
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="28" r="22" stroke="#D6D6D6" stroke-width="1.5"/><circle cx="28" cy="6" r="4" fill="#111111"/></svg>
<h1>o dia está<br>em branco.</h1>
<p>escolha uma coisa pra repetir.<br>só uma já é um começo.</p>
</section>
<div class="chips vzideas">${ideas}</div>
<p class="vzhint">${hint}</p>
${arch ? '<p class="vzhint"><a href="#/arquivados" class="gray" style="text-decoration:underline;text-underline-offset:3px">ver hábitos arquivados</a></p>' : ''}
${isStandalone() ? '' : '<p class="vzinstall">instala o odia na tela de início pra não perder seus dados.</p>'}
<div class="vzcta"><button type="button" class="btn" data-act="vazioGo">${cta}</button></div>
</main>${nav('hoje')}`;
  }

  // ─────────────────────────── tela: hoje

  function timeItem(idx, x, k, live) {
    const h = x.h, goal = h.mins * MIN, ms = x.ms;
    const run = live && S.running && S.running.hid === h.id;
    const own = ms >= goal;
    let base, tail;
    if (h.freq === 'weekly') {
      base = run ? 'rodando' : hm(goal) + ' · ' + h.perWeek + 'x por semana';
      tail = (own ? 'feito · ' : '') + hm(x.weekMs) + ' de ' + hm(x.wg);
    } else {
      base = run ? 'rodando' : hm(goal) + ' por dia';
      tail = own ? (ms - goal >= MIN ? 'feito · +' + hm(ms - goal) : 'feito') : (x.weekClosed ? 'semana fechada' : 'faltam ' + hmUp(goal - ms));
    }
    const pct = Math.min(100, (ms / goal) * 100).toFixed(1);
    const btn = live
      ? `<button type="button" class="play${run ? ' on' : ''}" data-act="toggleRun" data-arg="${h.id}" aria-label="${(run ? 'pausar ' : 'iniciar ') + esc(h.name)}">${run ? I.pause : I.play}</button>`
      : `<a href="#/tempo?h=${h.id}&d=1" class="plus" aria-label="adicionar tempo em ${esc(h.name)}">+</a>`;
    return `<li class="ti" data-k="${h.id}"><div class="ti-row">
<a href="#/editar/${h.id}" class="nm${x.done && !run ? ' done' : ''}"><span class="n">${esc(h.name)}</span><span class="s">${esc(base + ' · ' + tail)}</span></a>
<span class="clock tnum">${run ? clk(ms) : hm(ms)}</span>${btn}</div>
<div class="bar"><span style="width:${pct}%"></span></div></li>`;
  }
  function habSub(idx, x, k) {
    const h = x.h;
    const pre = h.type === 'count' ? (h.target === 1 ? '1 vez por dia' : h.target + ' vezes por dia') : '';
    if (h.freq === 'weekly') return (pre ? pre + ' · ' : '') + h.perWeek + 'x por semana · ' + x.weekCount + ' de ' + h.perWeek + ' na semana';
    if (h.freq === 'days') return (pre ? pre + ' · ' : '') + daysList(h.days);
    const st = habitStreak(idx, h, k);
    return (pre || 'todo dia') + (st >= 2 ? ' · ' + st + ' dias seguidos' : '');
  }
  function habItem(idx, x, k) {
    const h = x.h, v = x.v || 0, isC = h.type === 'count';
    const label = isC ? 'somar 1 em ' + h.name + ', ' + v + ' de ' + h.target : (x.done ? 'desmarcar ' : 'marcar ') + h.name;
    const inner = x.done ? I.check : (isC ? v + '/' + h.target : '');
    return `<li class="hi" data-k="${h.id}"><a href="#/editar/${h.id}" class="nm${x.done ? ' done' : ''}"><span class="n">${esc(h.name)}</span><span class="s">${esc(habSub(idx, x, k))}</span></a>${isC && v > 0 ? `<button type="button" class="dec" data-act="dec" data-arg="${h.id}" aria-label="tirar 1 de ${esc(h.name)}">−</button>` : ''}<button type="button" class="circ${x.done ? ' on' : ''}" data-act="tap" data-arg="${h.id}" aria-pressed="${x.done}" aria-label="${esc(label)}">${inner}</button></li>`;
  }
  function vHoje(idx) {
    const k = ui.past ? idx.Y : idx.T;
    const sum = daySummary(idx, k);
    const timed = sum.shown.filter((x) => x.h.type === 'time');
    const rest = sum.shown.filter((x) => x.h.type !== 'time');
    const streak = streakRun(idx, k).length;
    const label = (ui.past ? 'ontem, ' : '') + dateLong(k);
    let out = `<main class="scr" data-k="hoje">
<header class="top"><span class="brand">odia</span><span class="icons"><a href="#/exportar" class="ib" aria-label="exportar o dia">${I.export}</a><a href="#/ajustes" class="ib" aria-label="ajustes">${I.sliders}</a></span></header>
${ui.past ? '<div class="pastbar"><span>editando ontem</span><button type="button" data-act="today">voltar pra hoje</button></div>' : ''}
<section class="dayhead"><div class="daynav">
<button type="button" class="ib" data-act="yesterday" aria-label="ver ontem"${ui.past ? ' disabled' : ''}>${I.left(16)}</button>
<span class="f13 gray">${esc(label)}</span>
<button type="button" class="ib" data-act="today" aria-label="voltar pra hoje"${ui.past ? '' : ' disabled'}>${I.right(16)}</button>
</div><span class="big64 tnum">${hm(dayTotal(idx, k))}</span><span class="f15 gray">${ui.past ? 'focado ontem' : 'focado hoje'}</span></section>
<div class="stats"><div class="stat"><b class="tnum">${sum.done}/${sum.due}</b><span>hábitos</span></div><div class="stat"><b class="tnum">${idx.pomos.get(k) || 0}</b><span>pomodoros</span></div><div class="stat"><b class="tnum">${streak}</b><span>dias seguidos</span></div></div>
<div class="lhead"><h2>hábitos · ${sum.done} de ${sum.due}</h2><a href="#/novo">+ hábito</a></div>
<ul class="list">${timed.map((x) => timeItem(idx, x, k, !ui.past)).join('')}${rest.map((x) => habItem(idx, x, k)).join('')}</ul>`;
    if (sum.off.length) out += `<p class="offline">${ui.past ? 'ontem foi folga de: ' : 'hoje é folga de: '}${esc(sum.off.map((x) => x.h.name).join(', '))}</p>`;
    if (sum.closed.length) out += `<p class="offline">semana fechada: ${esc(sum.closed.map((x) => x.h.name).join(', '))}</p>`;
    return out + '</main>' + nav('hoje');
  }

  // ─────────────────────────── tela: foco

  function vFoco(idx) {
    const p = S.pomo, c = cfg(), t = idx.t;
    const th = timeHabits();
    const left = pomoLeft(t), total = durOf(p.phase);
    const prog = clamp(1 - left / total, 0, 1);
    const tg = pomoTarget();
    const isFocus = p.phase === 'focus', isOther = tg === 'outro';
    const started = p.running || left < total || p.segs.length > 0;
    const blocked = isOther && isFocus && !p.running && !p.other.trim();
    const inSet = p.phase === 'long' ? c.every : p.cycle % c.every;
    const C = 2 * Math.PI * 100;
    const secs = Math.ceil(left / 1000);
    const tgtName = isOther ? (p.other.trim() || 'outro') : ((hab(tg) || {}).name || '');
    const phaseLabel = isFocus ? 'foco · ' + tgtName : (p.phase === 'short' ? 'pausa curta' : 'pausa longa');
    const status = p.running ? 'termina às ' + hhmm(p.endsAt) : (started ? 'pausado' : (isFocus ? c.focus + ' min de foco' : 'respira'));
    const mainLabel = p.running ? 'pausar' : (started ? 'retomar' : (isFocus ? 'começar foco' : 'começar pausa'));
    let out = `<main class="scr" data-k="foco">
<header class="top"><span class="brand">odia</span><button type="button" class="ib ib-r" data-act="openPomo" aria-label="ajustes do pomodoro" aria-expanded="${ui.focoSheet}">${I.sliders}</button></header>`;
    if (S.running) {
      const rh = hab(S.running.hid);
      out += `<a href="#/hoje" data-tab class="runbanner"><span class="dot6"></span><span class="t"><span class="f14">${esc(rh ? rh.name : '')} rodando no hoje · <span class="tnum">${clk(dayMs(idx, S.running.hid, idx.T))}</span></span><span class="f13 gray">começar o foco pausa ele</span></span></a>`;
    }
    out += `<div class="foco-for"><span class="lbl">o foco conta pra</span>
<div class="scrollx" role="group" aria-label="hábito de tempo">${th.map((h) => chip(tg === h.id, h.name, 'pomoTarget', h.id)).join('')}${chip(isOther, 'outro', 'pomoTarget', 'outro')}</div>`;
    if (isOther) {
      const rec = recentOthers();
      out += `<div class="other"><label for="outro" class="sr">no que foi esse tempo</label>
<input id="outro" class="uline" type="text" value="${esc(p.other)}" data-input="pomoOther" placeholder="no que foi? ex: trabalho, academia" maxlength="60" autocomplete="off" enterkeyhint="done">
${rec.length ? `<div class="recent"><span class="f13 gray">recentes:</span>${rec.map((r) => `<button type="button" class="minichip" data-act="pomoRecent" data-arg="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
<span class="f13 gray">se repetir, pode virar hábito.</span></div>`;
    }
    out += `</div>
<div class="ring"><svg width="200" height="200" viewBox="0 0 220 220" fill="none" aria-hidden="true">
<circle cx="110" cy="110" r="100" stroke="#EBEBEB" stroke-width="1.5"/>
<circle cx="110" cy="110" r="100" stroke="#111111" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="${(C * prog).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 110 110)"/>
<circle cx="${(110 + 100 * Math.sin(2 * Math.PI * prog)).toFixed(1)}" cy="${(110 - 100 * Math.cos(2 * Math.PI * prog)).toFixed(1)}" r="6" fill="#111111"/></svg>
<div class="in" role="timer"><span class="f14">${esc(phaseLabel)}</span><span class="clock52 tnum">${p2(Math.floor(secs / 60))}:${p2(secs % 60)}</span>
<div class="cdots" aria-label="${inSet} de ${c.every} focos até a pausa longa">${Array.from({ length: c.every }, (_, i) => `<span class="${i < inSet ? 'on' : ''}"></span>`).join('')}</div>
<span class="f13 gray">${status}</span></div></div>
<div class="fbtns"><button type="button" class="btn" data-act="pomoMain"${blocked ? ' disabled' : ''}>${mainLabel}</button>
<button type="button" class="r56" data-act="pomoSkip" aria-label="${isFocus ? 'pular foco, não conta' : 'pular pausa'}">${I.skip}</button>
<button type="button" class="r56" data-act="pomoReset" aria-label="zerar">${I.reset}</button></div>
<div class="stats c2"><div class="stat"><b class="tnum">${idx.pomos.get(idx.T) || 0}</b><span>pomodoros hoje</span></div><div class="stat"><b class="tnum">${hm(idx.pomoMs.get(idx.T) || 0)}</b><span>de foco via pomodoro</span></div></div>
</main>${nav('foco')}`;
    if (ui.focoSheet) {
      const tg = (key, label) => `<div class="srow"><span>${label}</span><button type="button" role="switch" class="switch${c[key] ? ' on' : ''}" aria-checked="${c[key]}" aria-label="${label}" data-act="pomoToggle" data-arg="${key}"><span></span></button></div>`;
      out += sheet('pomo-t', `<h2 id="pomo-t">pomodoro</h2>
<fieldset><legend class="lg13">em minutos</legend><div class="fields3">
<label class="field">foco<input class="uline tnum" type="number" inputmode="numeric" min="1" max="180" value="${c.focus}" data-change="pomoCfg" data-f="focus" data-max="180"></label>
<label class="field">pausa curta<input class="uline tnum" type="number" inputmode="numeric" min="1" max="60" value="${c.short}" data-change="pomoCfg" data-f="short" data-max="60"></label>
<label class="field">pausa longa<input class="uline tnum" type="number" inputmode="numeric" min="1" max="90" value="${c.long}" data-change="pomoCfg" data-f="long" data-max="90"></label>
</div></fieldset>
<div style="border-top:1px solid #EBEBEB">
<div class="srow"><span>pausa longa a cada ${c.every} focos</span><span class="pm"><button type="button" class="round" data-act="pomoEvery" data-arg="-1" aria-label="menos focos">−</button><button type="button" class="round" data-act="pomoEvery" data-arg="1" aria-label="mais focos">+</button></span></div>
${tg('autoBreak', 'começar a pausa sozinho')}${tg('autoFocus', 'começar o próximo foco sozinho')}
</div>
<button type="button" class="btn" data-act="closeSheet">pronto</button>`, 'g18');
    }
    return out;
  }

  // ─────────────────────────── tela: ritmo

  function weekHabits(idx, ws, we) {
    return S.habits.filter((h) => {
      if (h.type !== 'time') return false;
      const hasTime = weekArr(idx, h, ws).some((v) => v > 0);
      if (hasTime) return true;
      if (h.created > we) return false;
      if (h.archived) return !!h.archivedAt && h.archivedAt > ws;
      return true;
    });
  }
  function vRitmo(idx) {
    const T = idx.T, cur = ui.weekOff === 0;
    const ws = addDays(weekStart(T), 7 * ui.weekOff), we = addDays(ws, 6);
    const keys = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    const lim = cur ? dow(T) : 6;
    if (!ui.sel || ui.sel < ws || ui.sel > we || ui.sel > T) ui.sel = cur ? T : we;
    const sel = ui.sel;
    const th = weekHabits(idx, ws, we);
    const firstWeek = weekStart(idx.first);
    // gráfico
    const plan = keys.map((k) => th.reduce((s, h) => s + (h.freq !== 'weekly' && isDueBase(h, k) && h.created <= k && (!h.archived || (h.archivedAt && h.archivedAt > k)) ? h.mins * MIN : 0), 0));
    const tots = keys.map((k) => dayTotal(idx, k));
    const max = Math.max(Math.max(...plan) * 1.25, Math.max(...tots), 60 * MIN);
    const HH = 144;
    const cols = keys.map((k, i) => {
      const future = i > lim;
      const on = k === sel;
      const segs = future ? [] : [...th.map((h) => [dayMs(idx, h.id, k), h.color || PAL[0]]), [dayMs(idx, '~', k), OUT]].filter((g) => g[0] > 0);
      const d = dateOf(k);
      return `<button type="button" class="col${on ? ' on' : ''}" data-act="selDay" data-arg="${k}" aria-pressed="${on}" aria-label="${DFULL[i]}, ${hm(tots[i])}"${future ? ' disabled' : ''}>
<span class="area">${!future && plan[i] ? `<span class="goal" style="bottom:${Math.round((plan[i] / max) * HH)}px"></span>` : ''}${segs.map((g) => `<span class="sg" style="height:${Math.max(3, Math.round((g[0] / max) * HH))}px;background:${g[1]}"></span>`).join('')}</span>
<span class="lb${cur && k === T ? ' today' : ''}">${DS[i]} ${d.getDate()}</span></button>`;
    }).join('');
    // totais da semana
    const weekAll = keys.reduce((s, k) => s + dayTotal(idx, k), 0);
    let habTot = 0, goalTot = 0;
    const goals = th.map((h) => {
      const done = weekArr(idx, h, ws).reduce((a, b) => a + b, 0), g = weekGoal(h);
      habTot += done; goalTot += g;
      const status = done >= g ? 'semana fechada' + (done - g >= MIN ? ' · +' + hm(done - g) : '') : (cur ? 'faltam ' + hmUp(g - done) : 'ficaram faltando ' + hmUp(g - done));
      const on = ui.colorEdit === h.id, col = h.color || PAL[0];
      let row = `<li class="goalrow" data-k="${h.id}"><div class="r"><button type="button" class="cname${on ? ' on' : ''}" data-act="colorEdit" data-arg="${h.id}" aria-expanded="${on}" aria-label="cor de ${esc(h.name)}"><span class="sw12" style="background:${col}"></span>${esc(h.name)}</button>
<span class="gv"><span class="f15 tnum">${hm(done)} / ${hm(g)}</span><span class="f13 gray">${status}</span></span></div>`;
      if (on) {
        row += `<div class="cedit"><div class="row"><label class="cpick" style="background:${col}"><input type="color" value="${col}" data-input="color" data-arg="${h.id}" aria-label="escolher qualquer cor pra ${esc(h.name)}"></label>
<label class="hexf">código da cor<input class="uline" type="text" value="${esc(ui.hexDraft)}" data-input="hex" data-change="hexDone" data-arg="${h.id}" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="off"></label></div>
<div class="swatches"><span>atalhos:</span>${PAL.map((c) => `<button type="button" data-act="swatch" data-arg="${h.id}|${c}" aria-label="${c}" style="background:${c}"></button>`).join('')}</div></div>`;
      }
      return row + '</li>';
    }).join('');
    const pct = goalTot ? Math.round((habTot / goalTot) * 100) : 0;
    // sessões do dia
    const list = (idx.byDay.get(sel) || []).slice().sort((a, b) => a.start - b.start);
    const sess = list.length ? list.map((s) => {
      const h = s.hid && hab(s.hid);
      const shade = h && h.type === 'time' ? (h.color || PAL[0]) : OUT;
      const when = hhmm(s.start) + '–' + (s.live ? 'agora · rodando' : (s.end === startMs(addDays(keyAt(s.start), 1)) ? '00:00' : hhmm(s.end))) + (s.pomoDone ? ' · 1 pomodoro' : '');
      return `<li class="sess" data-k="${s.id}"><span class="dot8" style="background:${shade}"></span><span class="m"><span class="n">${esc(sessName(s))}</span><span class="s">${when}</span></span><span class="d tnum">${hm(s.end - s.start)}</span>${s.live ? '' : `<a href="#/sessao/${s.id}" class="e">editar</a>`}</li>`;
    }).join('') : '<li class="sess"><span class="dot8" style="background:#EBEBEB"></span><span class="m"><span class="n">nenhuma sessão</span><span class="s">dia em branco</span></span></li>';
    // fora dos hábitos
    const others = new Map();
    keys.forEach((k) => (idx.byDay.get(k) || []).forEach((s) => {
      const h = s.hid && hab(s.hid);
      if (h && h.type === 'time') return;
      const name = h ? h.name : (s.other || 'sem nome');
      const key = name.toLowerCase();
      const o = others.get(key) || { name, n: 0, ms: 0 };
      o.n++; o.ms += s.end - s.start; others.set(key, o);
    }));
    const oth = [...others.values()].sort((a, b) => b.ms - a.ms);
    const othHtml = oth.length ? oth.map((o) => `<li class="sess"><span class="m"><span class="n">${esc(o.name)}</span><span class="s">${cur ? 'esta semana' : 'na semana'} · ${o.n === 1 ? '1 sessão' : o.n + ' sessões'} · ${hm(o.ms)}</span></span><a href="#/novo?nome=${encodeURIComponent(o.name)}" class="ulink">virar hábito</a></li>`).join('') : `<li class="empty">nada anotado como outro ${cur ? 'nesta semana' : 'nessa semana'}.</li>`;
    // mapa de calor: 20 semanas
    const hs = addDays(weekStart(T), -7 * 19);
    let heat = '';
    for (let i = 0; i < 140; i++) {
      const k = addDays(hs, i);
      let fill;
      if (k > T) fill = 'transparent';
      else if (k < idx.first) fill = '#F5F5F5';
      else {
        const s = daySummary(idx, k);
        if (!s.due) fill = '#F5F5F5';
        else if (!s.done) fill = '#E3E3E3';
        else { const r = s.done / s.due; fill = r <= 1 / 3 ? '#A8A8A8' : r <= 2 / 3 ? '#616161' : '#111111'; }
      }
      heat += `<span style="background:${fill}"></span>`;
    }
    const legend = th.map((h) => `<span><span class="sw10" style="background:${h.color || PAL[0]}"></span>${esc(h.name)}</span>`).join('');
    const label = cur ? 'esta semana' : ui.weekOff === -1 ? 'semana passada' : 'há ' + -ui.weekOff + ' semanas';
    let runChip = '';
    if (S.running) {
      const rh = hab(S.running.hid), c = clk(dayMs(idx, S.running.hid, T));
      runChip = `<a href="#/hoje" data-tab class="runchip" aria-label="${esc(rh ? rh.name : '')} rodando, ${c}. abrir o hoje"><span class="dot6"></span><span class="t">${esc(rh ? rh.name : '')}</span><span class="tnum">· ${c}</span></a>`;
    }
    return `<main class="scr" data-k="ritmo">
<header class="top"><span class="brand">odia</span><span class="icons">${runChip}<a href="#/exportar" class="ib" aria-label="exportar o dia">${I.export}</a></span></header>
<div class="weeknav"><button type="button" class="ib ib-l" data-act="weekPrev" aria-label="semana anterior"${ws <= firstWeek ? ' disabled' : ''}>${I.left(18)}</button>
<span class="c"><span class="f15">${label}</span><span class="f13 gray">${dayMon(ws)} – ${dayMon(we)}</span></span>
<button type="button" class="ib ib-r" data-act="weekNext" aria-label="próxima semana"${cur ? ' disabled' : ''}>${I.right(18)}</button></div>
<section class="wtotal"><span class="big52 tnum">${hm(weekAll)}</span><span class="f15 gray">${goalTot ? 'focado na semana · ' + pct + '% das ' + hm(goalTot) + ' planejadas' : 'focado na semana'}</span></section>
<div class="chart">${cols}</div>
<div class="legend">${legend}<span><span class="sw10" style="background:${OUT}"></span>outro</span><span><span class="dash12"></span>planejado no dia</span></div>
<div class="shead"><h2>sessões de ${sel === T ? 'hoje' : sel === idx.Y ? 'ontem' : DFULL[dow(sel)]}</h2><a href="#/tempo${sel === idx.Y ? '?d=1' : ''}">+ tempo</a></div>
<p class="hint">toque num dia do gráfico pra trocar.</p>
<ul class="list">${sess}</ul>
<h2 class="h2s mt36">tempo na semana</h2>
<p class="hint">${th.length ? 'toque no nome pra escolher a cor. as cores só aparecem aqui.' : 'crie um hábito de tempo pra ver a semana aqui.'}</p>
<ul class="list">${goals}</ul>
<h2 class="h2s mt36">tempo fora dos hábitos</h2>
<p class="hint">o que você anotou como "outro" no foco. se repete, talvez já seja um hábito.</p>
<ul class="list">${othHtml}</ul>
<div class="heathead"><h2 class="h2s">hábitos feitos · 20 semanas</h2><span class="lg">menos<i style="background:#E3E3E3"></i><i style="background:#A8A8A8"></i><i style="background:#616161"></i><i style="background:#111111"></i>mais</span></div>
<div class="heat" role="img" aria-label="hábitos feitos nas últimas 20 semanas, cada quadrado é um dia; quanto mais escuro, mais hábitos feitos">${heat}</div>
</main>${nav('ritmo')}`;
  }

  // ─────────────────────────── tela: novo / editar hábito

  function habitForm(h, name) {
    return h
      ? { id: h.id, name: h.name, type: h.type, target: h.target, h: Math.floor(h.mins / 60), m: h.mins % 60, freq: h.freq, days: h.days.slice(), perWeek: h.perWeek }
      : { id: null, name: name || '', type: name ? 'time' : 'check', target: 8, h: 1, m: 0, freq: 'daily', days: [], perWeek: 3 };
  }
  const formWhy = (f) => (!f.name.trim() ? 'dá um nome pro hábito.' : (f.freq === 'days' && !f.days.length ? 'escolhe pelo menos um dia.' : (f.type === 'time' && !(f.h * 60 + f.m) ? 'coloca quanto tempo por dia.' : '')));
  function vHabit(edit) {
    const f = ui.form;
    const why = formWhy(f);
    const n = f.freq === 'daily' ? 7 : f.freq === 'days' ? f.days.length : f.perWeek;
    const total = (f.h * 60 + f.m) * n * MIN;
    const isTime = f.type === 'time';
    const timeRule = f.freq === 'weekly'
      ? 'aparece todo dia no hoje até fechar ' + (total ? hm(total) : 'a semana') + '. dá pra fazer tudo num dia só ou espalhar.'
      : 'tem play no hoje e entra no pomodoro. tempo a mais conta pra semana: fechou antes, os dias que faltam ficam feitos.';
    let out = `<main class="scr modal" data-k="${edit ? 'editar-' + f.id : 'novo'}">
${closeHead(edit ? 'editar hábito' : 'novo hábito', edit ? '<button type="button" class="txtbtn" data-act="askRemove">excluir</button>' : '')}
<form class="form" onsubmit="return false" novalidate>
<div class="namef"><label for="nome">o que você quer repetir</label><input id="nome" class="uline" type="text" value="${esc(f.name)}" data-input="formText" data-f="name" placeholder="ex: ler 20 páginas" maxlength="80" autocomplete="off" enterkeyhint="done"></div>
<fieldset><legend class="lg13">como conta</legend><div class="seg c3">${TYPES.map(([v, l]) => segBtn(f.type === v, l, 'formType', v)).join('')}</div></fieldset>`;
    if (f.type === 'count') out += `<div class="cnt"><span class="l"><span class="f13 gray">por dia</span><span class="f20">${f.target === 1 ? '1 vez' : f.target + ' vezes'}</span></span><span class="pm"><button type="button" class="round" data-act="formTarget" data-arg="-1" aria-label="menos">−</button><button type="button" class="round" data-act="formTarget" data-arg="1" aria-label="mais">+</button></span></div>`;
    if (isTime) out += `<fieldset><legend class="lg13">tempo por dia</legend><div class="hmrow">
<label><input class="uline tnum" type="number" inputmode="numeric" min="0" max="23" value="${f.h}" data-input="formNum" data-change="formNumDone" data-f="h" data-max="23" aria-label="horas">h</label>
<label><input class="uline tnum" type="number" inputmode="numeric" min="0" max="59" value="${f.m}" data-input="formNum" data-change="formNumDone" data-f="m" data-max="59" aria-label="minutos">min</label></div></fieldset>`;
    out += `<fieldset><legend class="lg13">quando</legend><div class="seg c3">${FREQS.map(([v, l]) => segBtn(f.freq === v, l, 'formFreq', v)).join('')}</div></fieldset>`;
    if (f.freq === 'days') out += `<div class="days7">${DS.map((l, i) => `<button type="button" class="${f.days.includes(i) ? 'on' : ''}" data-act="formDay" data-arg="${i}" aria-pressed="${f.days.includes(i)}" aria-label="${DFULL[i]}">${l}</button>`).join('')}</div>`;
    if (f.freq === 'weekly') out += `<div class="cnt"><span class="f20">${f.perWeek} ${f.perWeek === 1 ? 'vez' : 'vezes'} por semana</span><span class="pm"><button type="button" class="round" data-act="formPer" data-arg="-1" aria-label="menos">−</button><button type="button" class="round" data-act="formPer" data-arg="1" aria-label="mais">+</button></span></div>`;
    if (isTime) out += `<div class="wbox"><span class="r"><span class="f13 gray">na semana</span><span class="v tnum">${total ? hm(total) : '—'}</span></span><p class="f13 gray lh">${timeRule}</p></div>`;
    out += `</form><div class="foot">${why ? `<p class="why" role="status">${why}</p>` : ''}<button type="button" class="btn" data-act="saveHabit"${why ? ' disabled' : ''}>salvar</button></div></main>`;
    if (edit && ui.confirm === 'habit') {
      out += sheet('del-t', `<h2 id="del-t">tirar ${esc(f.name.trim() || 'esse hábito')}?</h2>
<p>arquivar tira do hoje e guarda o que você já fez no ritmo. excluir apaga o histórico junto e não dá pra desfazer.</p>
<div class="acts"><button type="button" class="btn" data-act="archiveHabit">arquivar</button><button type="button" class="btn line" data-act="deleteHabit">excluir com histórico</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
    }
    return out;
  }

  // ─────────────────────────── tela: ajustes

  function backupLine(T) {
    if (!S.lastBackup) return { txt: 'você ainda não baixou um backup.', ink: S.habits.length > 0 };
    const t = now();
    if (t - S.lastBackup < 2 * MIN) return { txt: 'último backup: agora.', ink: false };
    const d = diffDays(keyAt(S.lastBackup), T);
    const txt = d <= 0 ? 'último backup: hoje.' : d === 1 ? 'último backup: ontem.' : 'último backup: há ' + d + ' dias.' + (d > 7 ? ' vale baixar um novo.' : '');
    return { txt, ink: d > 7 };
  }
  function vAjustes(idx) {
    const arch = S.habits.filter((h) => h.archived).length;
    const b = backupLine(idx.T);
    let out = `<main class="scr modal" data-k="ajustes">${backHead()}<h1 class="h1">ajustes</h1>
<fieldset style="margin-top:28px"><legend class="lg13">perguntar "ainda tá aí?" quando um tempo passar de</legend>
<div class="idles">${[[0, 'nunca'], [60, '1h'], [120, '2h'], [180, '3h']].map(([v, l]) => chip(S.settings.idle === v, l, 'setIdle', v)).join('')}</div>
<p class="f13 gray lh" style="margin-top:10px">a pergunta aparece quando você abrir o odia de novo.</p></fieldset>
<div class="rows">
<button type="button" class="rowlink" data-act="pomoFromSettings"><span class="t"><span class="f15">pomodoro</span><span class="f13 gray">tempos e ciclo ficam na aba foco</span></span>${I.chev}</button>
<a href="#/arquivados" class="rowlink"><span class="t"><span class="f15">hábitos arquivados</span><span class="f13 gray">${arch ? (arch === 1 ? '1 guardado com histórico' : arch + ' guardados com histórico') : 'nenhum'}</span></span>${I.chev}</a>
</div>
<section style="margin-top:28px"><h2 class="h2s" style="margin-bottom:6px">seus dados</h2>
<p class="f14 gray lh" style="margin-bottom:4px">ficam só neste aparelho. perdeu o celular, perdeu o histórico.</p>
<p class="f15 lh" style="margin-bottom:12px;color:${b.ink ? '#111111' : '#767676'}">${b.txt}</p>
<div class="grid2"><button type="button" class="btn btn48" data-act="backupDown">baixar backup</button><button type="button" class="btn btn48 line" data-act="askImport">importar backup</button></div></section>
<p class="f14 gray lh" style="margin-top:28px">o odia não manda notificação.<br>a vida não para.</p>
</main>`;
    if (ui.confirm === 'import') {
      out += sheet('imp-t', `<h2 id="imp-t">importar backup?</h2>
<p>tudo que está neste aparelho é trocado pelo que tem no arquivo. não dá pra desfazer. se quiser, baixa um backup antes.</p>
<div class="acts"><button type="button" class="btn" data-act="chooseImport">escolher arquivo</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
    }
    return out;
  }

  // ─────────────────────────── tela: arquivados

  function vArquivados(idx) {
    const list = S.habits.filter((h) => h.archived);
    const items = list.map((h) => {
      let meta = TYPES.find((x) => x[0] === h.type)[1] + ' · arquivado em ' + (h.archivedAt ? dayMon(h.archivedAt) : '—');
      if (h.type === 'time') meta += ' · ' + hm(S.sessions.filter((s) => s.hid === h.id).reduce((a, s) => a + s.end - s.start, 0)) + ' no total';
      else { const n = Object.keys(S.marks).filter((k) => markDone(h, k)).length; meta += ' · feito ' + (n === 1 ? '1 vez' : n + ' vezes'); }
      return `<li class="arch" data-k="${h.id}"><span class="m"><span class="f17">${esc(h.name)}</span><span class="f13 gray">${esc(meta)}</span></span><button type="button" class="chip mid" data-act="unarchive" data-arg="${h.id}">trazer de volta</button></li>`;
    }).join('');
    return `<main class="scr modal" data-k="arquivados">${backHead()}<h1 class="h1">arquivados</h1>
<p class="f14 gray lh" style="margin-top:8px">fora do hoje, mas o histórico continua no ritmo. trazer de volta retoma de onde parou.</p>
${list.length ? `<ul class="list" style="margin-top:24px">${items}</ul>` : '<p class="f15 gray" style="margin-top:24px">nada arquivado.</p>'}
</main>`;
  }

  // ─────────────────────────── tela: editar sessão / adicionar tempo

  function sessCalc(f, k, T, t) {
    const a = toMin(f.start), b = toMin(f.end);
    if (a == null || b == null) return { ok: false, dur: 0, note: 'coloca o começo e o fim.' };
    if (a === b) return { ok: false, dur: 0, note: 'o começo e o fim estão iguais.' };
    const cross = b < a;
    const s = startMs(k) + a * MIN;
    const e = cross ? startMs(addDays(k, 1)) + b * MIN : startMs(k) + b * MIN;
    const dur = e - s;
    if (f.target === 'outro' && !String(f.other || '').trim()) return { ok: false, dur, note: 'escreve no que foi esse tempo.' };
    if (cross && b > 0 && k >= T) return { ok: false, dur, note: 'o fim cairia amanhã, que ainda não chegou. confere o horário.' };
    if (e > t + MIN) return { ok: false, dur, note: 'esse horário ainda não chegou. confere o fim.' };
    let note = f.kind === 'sess' ? 'o hoje e o ritmo recalculam sozinhos quando você salva.' : 'entra no dia escolhido e o ritmo recalcula sozinho.';
    if (cross && b > 0) note = 'passou da meia-noite: ' + hm((1440 - a) * MIN) + ' ficam na ' + DFULL[dow(k)] + ' e ' + hm(b * MIN) + ' na ' + DFULL[(dow(k) + 1) % 7] + '.';
    return { ok: true, s, e, dur, note };
  }
  function targetChips(f, extraHid) {
    const list = timeHabits();
    const ex = extraHid && hab(extraHid);
    if (ex && !list.includes(ex)) list.unshift(ex);
    let out = list.map((h) => chip(f.target === h.id, h.name, 'formTarget2', h.id, 'mid')).join('') + chip(f.target === 'outro', 'outro', 'formTarget2', 'outro', 'mid');
    return out;
  }
  function otherInput(f) {
    if (f.target !== 'outro') return '';
    return `<div class="other"><label for="soutro" class="sr">no que foi esse tempo</label><input id="soutro" class="uline" type="text" value="${esc(f.other || '')}" data-input="formText" data-f="other" placeholder="no que foi? ex: trabalho, academia" maxlength="60" autocomplete="off" enterkeyhint="done"></div>`;
  }
  function vSessao(idx) {
    const f = ui.form;
    const c = sessCalc(f, f.day, idx.T, idx.t);
    const dl = f.day === idx.T ? 'hoje, ' + DFULL[dow(f.day)] : f.day === idx.Y ? 'ontem, ' + DFULL[dow(f.day)] : DFULL[dow(f.day)] + ', ' + dayMon(f.day);
    let out = `<main class="scr modal" data-k="sessao-${f.id}">${closeHead('editar sessão', '<button type="button" class="txtbtn" data-act="askDelSess">excluir</button>')}
<section class="durhead"><span class="f13 gray">${esc(dl)}</span><span class="big52 tnum">${c.dur > 0 ? hm(c.dur) : '0m'}</span></section>
<fieldset class="mt28"><legend class="lg13">contou pra</legend><div class="chips">${targetChips(f, f.origHid)}</div>${otherInput(f)}</fieldset>
<div class="times mt28"><label class="field">começou<input class="uline tnum" type="time" value="${esc(f.start)}" data-input="formText" data-f="start"></label><label class="field">terminou<input class="uline tnum" type="time" value="${esc(f.end)}" data-input="formText" data-f="end"></label></div>
<p class="f13 gray lh mt14">${esc(c.note)}</p>
<div class="foot"><button type="button" class="btn" data-act="saveSess"${c.ok ? '' : ' disabled'}>salvar</button></div></main>`;
    if (ui.confirm === 'sess') {
      out += sheet('del-t', `<h2 id="del-t">excluir essa sessão?</h2><p>os ${hm(c.dur > 0 ? c.dur : 0)} saem do dia e da semana. não dá pra desfazer.</p>
<div class="acts"><button type="button" class="btn" data-act="delSess">excluir</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
    }
    return out;
  }
  function vTempo(idx) {
    const f = ui.form;
    const k = f.d === 1 ? idx.Y : idx.T;
    const c = sessCalc(f, k, idx.T, idx.t);
    return `<main class="scr modal" data-k="tempo">${closeHead('adicionar tempo')}
<section class="durhead"><span class="big52 tnum">${c.dur > 0 ? hm(c.dur) : '0m'}</span></section>
<fieldset class="mt28"><legend class="lg13">quando começou</legend><div class="chips">${chip(f.d === 0, 'hoje', 'tempoDay', 0, 'mid')}${chip(f.d === 1, 'ontem', 'tempoDay', 1, 'mid')}</div></fieldset>
<fieldset class="mt24"><legend class="lg13">contou pra</legend><div class="chips">${targetChips(f)}</div>${otherInput(f)}</fieldset>
<div class="times mt24"><label class="field">começou<input class="uline tnum" type="time" value="${esc(f.start)}" data-input="formText" data-f="start"></label><label class="field">terminou<input class="uline tnum" type="time" value="${esc(f.end)}" data-input="formText" data-f="end"></label></div>
<p class="f13 gray lh mt14">${esc(c.note)}</p>
<p class="f13 gray lh mt6">pra quando esqueceu de dar play. vale pra hoje e ontem, igual a marcar hábito.</p>
<div class="foot"><button type="button" class="btn" data-act="saveTempo"${c.ok ? '' : ' disabled'}>salvar</button></div></main>`;
  }

  // ─────────────────────────── ainda tá aí?

  function checkIdle(t) {
    const r = S.running, lim = S.settings.idle * MIN;
    if (!r || !lim) { ui.idle = null; return; }
    const base = r.ack || r.start;
    if (t - base > lim) ui.idle = { at: base + lim };
  }
  function vIdle(idx) {
    const r = S.running;
    if (!r) { ui.idle = null; return ''; }
    const h = hab(r.hid), at = ui.idle.at, el = idx.t - r.start;
    const w = whenLabel(at, idx.T);
    return `<div class="backdrop" aria-hidden="true" style="cursor:default"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="idle-t"><span class="handle"></span>
<h2 id="idle-t" class="h32">ainda tá aí?</h2>
<p class="p16">${esc(h ? h.name : 'o tempo')} tá contando há ${hm(el)}. ${w} passou do limite de ${hm(S.settings.idle * MIN)}. se você saiu no meio, dá pra guardar só até ali.</p>
<div class="acts mt12"><button type="button" class="btn" data-act="idleOk">tô aqui, continua</button><button type="button" class="btn line" data-act="idleCut">guardar só até ${hhmm(at)} e parar</button><button type="button" class="btn ghost" data-act="idleAll">guardar ${el >= 60 * MIN ? 'as' : 'os'} ${hm(el)} e parar</button></div></section>`;
  }

  // ─────────────────────────── tela: exportar o dia

  function exportData(idx, k) {
    const sum = daySummary(idx, k);
    const timed = sum.shown.filter((x) => x.h.type === 'time');
    const rows = timed.map((x) => ({ name: x.h.name, val: hm(x.ms) + ' / ' + hm(x.h.mins * MIN), pct: Math.min(1, x.ms / (x.h.mins * MIN)) }));
    const byName = new Map();
    (idx.byDay.get(k) || []).filter((s) => s.pomo).forEach((s) => { const n = s.hid && hab(s.hid) ? hab(s.hid).name : (s.other || 'outro'); byName.set(n, (byName.get(n) || 0) + s.end - s.start); });
    const pomoLine = [...byName.entries()].map(([n, ms]) => n + ' ' + hm(ms)).join(' · ') || 'nenhum pomodoro ' + (k === idx.T ? 'hoje' : 'ontem');
    const ws = weekStart(k);
    const wh = timeHabits();
    const wg = wh.reduce((s, h) => s + weekGoal(h), 0);
    const wt = wh.reduce((s, h) => s + sumTo(weekArr(idx, h, ws), dow(k) + 1), 0);
    const run = streakRun(idx, k);
    const runSet = new Set(run);
    return {
      dateLabel: dateLong(k), dayWord: k === idx.T ? 'hoje' : 'ontem',
      total: hm(dayTotal(idx, k)), rows,
      pomoN: idx.pomos.get(k) || 0, pomoMin: hm(idx.pomoMs.get(k) || 0), pomoLine, every: cfg().every,
      habLine: sum.done + '/' + sum.due,
      plus: sum.shown.filter((x) => x.done).map((x) => x.h.name),
      minus: sum.shown.filter((x) => !x.done && !x.weekly).map((x) => x.h.name),
      streak: run.length,
      weekPct: wg ? Math.round((wt / wg) * 100) + '%' : '—',
      week: Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i); return { l: DS[i], on: runSet.has(d), now: d === k }; })
    };
  }
  function vExportar(idx) {
    const e = ui.exp, night = e.tpl === 'noite', white = night || e.white;
    const story = e.fmt === 'story';
    const tplName = TPLS.find((x) => x[0] === e.tpl)[1];
    return `<main class="scr modal" data-k="exportar">${closeHead('exportar o dia')}
<div class="weeknav" style="margin-top:12px"><button type="button" class="ib ib-l" data-act="expDay" data-arg="1" aria-label="dia anterior"${e.past ? ' disabled' : ''}>${I.left(18)}</button><span class="f15">${e.past ? 'ontem' : 'hoje'}</span><button type="button" class="ib ib-r" data-act="expDay" data-arg="0" aria-label="próximo dia"${e.past ? '' : ' disabled'}>${I.right(18)}</button></div>
<div class="prevwrap"><div class="prev ${night ? '' : white ? 'dk' : 'lt'}" role="img" aria-label="prévia: ${esc(tplName)}"><canvas id="prevcv" width="428" height="${story ? 761 : 535}" style="height:${story ? 380 : 268}px"></canvas></div></div>
<div class="scrollx" role="group" aria-label="modelo" style="margin-top:16px">${TPLS.map(([v, l]) => chip(e.tpl === v, l, 'expTpl', v)).join('')}</div>
<div class="grid2 expopts"><div class="seg c2 sm" role="group" aria-label="formato">${segBtn(story, '9:16', 'expFmt', 'story')}${segBtn(!story, '4:5', 'expFmt', 'post')}</div>
<div class="seg c2 sm${night ? ' dim' : ''}" role="group" aria-label="cor do texto">${segBtn(white, 'branco', 'expColor', 'w', night ? ' disabled' : '')}${segBtn(!white, 'preto', 'expColor', 'b', night ? ' disabled' : '')}</div></div>
<div class="foot"><button type="button" class="btn" data-act="expSave">${e.saved || 'salvar imagem'}</button></div></main>`;
  }

  // desenho do png (mesmo código pra prévia e pro arquivo final)
  function drawCard(cv, d, o) {
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height, k = W / 214;
    const night = o.tpl === 'noite', light = night || o.white;
    const ink = light ? '#ffffff' : '#111111';
    const faint = light ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.2)';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (night) { ctx.fillStyle = '#111111'; ctx.fillRect(0, 0, W, H); }
    ctx.scale(k, k);
    const w = 214, h = H / k, pad = 18, iw = w - 2 * pad, cx = w / 2;
    const hasLS = 'letterSpacing' in ctx;
    const fnt = (px) => px + 'px Orbit, system-ui, -apple-system, sans-serif';
    function fit(s, px, max) {
      ctx.font = fnt(px);
      if (!max || ctx.measureText(s).width <= max) return s;
      let t = s;
      while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
      return t + '…';
    }
    function tx(s, x, y, px, op) {
      op = op || {};
      ctx.font = fnt(px);
      ctx.fillStyle = op.color || ink;
      ctx.globalAlpha = op.alpha == null ? 1 : op.alpha;
      ctx.textAlign = op.align || 'left';
      ctx.textBaseline = op.base || 'middle';
      if (hasLS) ctx.letterSpacing = (op.ls ? op.ls * px : 0) + 'px';
      ctx.fillText(op.max ? fit(s, px, op.max) : s, x, y);
      ctx.globalAlpha = 1;
      if (hasLS) ctx.letterSpacing = '0px';
    }
    const width = (s, px, ls) => { ctx.font = fnt(px); if (hasLS) ctx.letterSpacing = (ls ? ls * px : 0) + 'px'; const v = ctx.measureText(s).width; if (hasLS) ctx.letterSpacing = '0px'; return v; };
    const rect = (x, y, rw, rh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, rw, rh); };
    const circle = (x, y, r, fill, stroke, lw) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } };
    // distribui blocos com espaço igual entre eles (justify: space-between)
    function between(blocks) {
      const used = blocks.reduce((s, b) => s + b.h, 0);
      const gap = Math.max(0, (h - 2 * pad - used) / Math.max(1, blocks.length - 1));
      let y = pad;
      blocks.forEach((b) => { b.draw(y); y += b.h + gap; });
    }
    const story = h > 300;
    const bigA = story ? 64 : 48;

    if (o.tpl === 'dia') {
      const items = [];
      const add = (bh, mt, draw) => items.push({ bh, mt, draw });
      add(14.4, 0, (y) => tx('segue o fluxo.', cx, y + 7.2, 12, { align: 'center' }));
      add(9.6, 5, (y) => tx(d.dateLabel, cx, y + 4.8, 8, { align: 'center', alpha: 0.85, max: iw }));
      add(9.6, 15, (y) => tx('tempo focado', cx, y + 4.8, 8, { align: 'center', alpha: 0.8 }));
      add(36, 5, (y) => tx(d.total, cx, y + 18, 36, { align: 'center', ls: -0.04 }));
      d.rows.slice(0, 8).forEach((r, i) => add(14.6, i ? 7 : 15, (y) => {
        const vw = width(r.val, 8);
        tx(r.name, pad, y + 4.8, 8, { max: iw - vw - 8 });
        tx(r.val, w - pad, y + 4.8, 8, { align: 'right', alpha: 0.85 });
        rect(pad, y + 12.6, iw, 2, faint);
        rect(pad, y + 12.6, iw * r.pct, 2, ink);
      }));
      const stats = [[String(d.pomoN), 'pomodoros'], [d.habLine, 'hábitos'], [d.weekPct, 'da semana'], [d.streak + 'd', 'sequência']];
      add(24.8, 15, (y) => {
        const cw = (iw - 12) / 4;
        stats.forEach((s, j) => { const x = pad + j * (cw + 4) + cw / 2; tx(s[0], x, y + 7.8, 13, { align: 'center', max: cw + 4 }); tx(s[1], x, y + 21.2, 6, { align: 'center', alpha: 0.8 }); });
      });
      add(13.2, 17, (y) => tx('odia', cx, y + 6.6, 11, { align: 'center' }));
      const total = items.reduce((s, it) => s + it.bh + it.mt, 0);
      const sc = Math.min(1, (h - 2 * pad) / total);
      ctx.save();
      ctx.translate(cx, h / 2); ctx.scale(sc, sc); ctx.translate(-cx, -total / 2);
      let y = 0;
      items.forEach((it) => { y += it.mt; it.draw(y); y += it.bh; });
      ctx.restore();
    } else if (o.tpl === 'pomo') {
      const R = story ? 140 : 104;
      between([
        { h: 13.2, draw: (y) => tx('pomodoro', cx, y + 6.6, 11, { align: 'center' }) },
        { h: R, draw: (y) => {
          const s = R / 120, ccx = cx, ccy = y + R / 2, rr = 54 * s;
          circle(ccx, ccy, rr, null, faint, 1.5 * s);
          const frac = Math.min(d.every, d.pomoN) / d.every;
          if (frac > 0) { ctx.beginPath(); ctx.arc(ccx, ccy, rr, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * s; ctx.lineCap = 'round'; ctx.stroke(); }
          const top = ccy - 27.2;
          tx(String(d.pomoN), ccx, top + 15, 30, { align: 'center', ls: -0.03 });
          tx((d.pomoN === 1 ? 'pomodoro' : 'pomodoros') + ' · ' + d.pomoMin, ccx, top + 30 + 5 + 4.2, 7, { align: 'center', alpha: 0.8 });
          const n = d.every, dw = n * 4 + (n - 1) * 4;
          for (let i = 0; i < n; i++) circle(ccx - dw / 2 + 2 + i * 8, top + 30 + 5 + 8.4 + 5 + 2 + 2, 2, i < d.pomoN ? ink : faint);
        } },
        { h: 9.6, draw: (y) => tx(d.pomoLine, cx, y + 4.8, 8, { align: 'center', alpha: 0.85, max: iw }) },
        { h: 12, draw: (y) => tx('odia', cx, y + 6, 10, { align: 'center' }) }
      ]);
    } else if (o.tpl === 'mais') {
      const lines = [...d.plus.map((n) => ['+ ' + n, 1]), ...d.minus.map((n) => ['− ' + n, 0.5])];
      const avail = h - 2 * pad - 13.2 - bigA * 0.9 - 12 - 30;
      const maxL = Math.max(1, Math.floor((avail + 4) / 14.8));
      let shown = lines;
      if (lines.length > maxL) { shown = lines.slice(0, maxL - 1); shown.push(['+ ' + (lines.length - maxL + 1) + ' mais', 0.5]); }
      const lh = shown.length ? shown.length * 10.8 + (shown.length - 1) * 4 : 0;
      between([
        { h: 13.2, draw: (y) => tx('+1 −1', pad, y + 6.6, 11) },
        { h: bigA * 0.9, draw: (y) => {
          const a = '+' + d.plus.length, b = '−' + d.minus.length;
          tx(a, pad, y + bigA * 0.45, bigA, { ls: -0.05 });
          tx(b, pad + width(a, bigA, -0.05) + 12, y + bigA * 0.45, bigA, { ls: -0.05, alpha: 0.4 });
        } },
        { h: lh, draw: (y) => shown.forEach((l, i) => tx(l[0], pad, y + i * 14.8 + 5.4, 9, { alpha: l[1], max: iw })) },
        { h: 12, draw: (y) => {
          tx('todo dia conta. até o que faltou.', pad, y + 10, 8, { alpha: 0.8, base: 'alphabetic', max: iw - 28 });
          tx('odia', w - pad, y + 10, 10, { align: 'right', base: 'alphabetic' });
        } }
      ]);
    } else if (o.tpl === 'querer') {
      const mid = bigA * 0.9 + 10 + 28.4;
      between([
        { h: 12, draw: (y) => {
          tx('odia', pad, y + 10, 10, { base: 'alphabetic' });
          tx(d.dateLabel, w - pad, y + 10, 8, { align: 'right', base: 'alphabetic', alpha: 0.85, max: iw - 34 });
        } },
        { h: mid, draw: (y) => {
          const n = String(d.streak);
          const bl = y + bigA * 0.78;
          tx(n, pad, bl, bigA, { base: 'alphabetic', ls: -0.05 });
          tx(d.streak === 1 ? 'dia seguido' : 'dias seguidos', pad + width(n, bigA, -0.05) + 8, bl, 10, { base: 'alphabetic', alpha: 0.85 });
          const gy = y + bigA * 0.9 + 10, cw = (iw - 30) / 7;
          d.week.forEach((dd, i) => {
            const x = pad + i * (cw + 5) + cw / 2;
            const line = dd.on || dd.now ? ink : (light ? 'rgba(255,255,255,0.35)' : 'rgba(17,17,17,0.25)');
            circle(x, gy + 8, 7.5, dd.on ? ink : null, line, 1);
            tx(dd.l, x, gy + 16 + 4 + 4.2, 7, { align: 'center', alpha: 0.8 });
          });
        } },
        { h: 43.8, draw: (y) => {
          rect(pad, y, iw, 1, faint);
          tx('tem que querer.', pad, y + 11 + 9.6, 16, { ls: -0.01 });
          tx(d.total + ' de foco · ' + d.habLine + ' hábitos ' + d.dayWord, pad, y + 11 + 19.2 + 4 + 4.8, 8, { alpha: 0.8, max: iw });
        } }
      ]);
    } else {
      between([
        { h: 12, draw: (y) => tx('odia', pad, y + 6, 10) },
        { h: 106.4, draw: (y) => {
          circle(pad + 22, y + 22, 18, '#ffffff');
          circle(pad + 31, y + 15, 16, '#111111');
          tx('tem dia que', pad, y + 58 + 12.1, 22, { ls: -0.02 });
          tx('parece noite.', pad, y + 58 + 24.2 + 12.1, 22, { ls: -0.02 });
        } },
        { h: 21.2, draw: (y) => {
          const one = d.total + ' de foco · ' + d.habLine + ' hábitos · amanhã tem outro';
          if (width(one, 8) <= iw) tx(one, pad, y + 16.4, 8, { alpha: 0.8 });
          else { tx(d.total + ' de foco · ' + d.habLine + ' hábitos', pad, y + 4.8, 8, { alpha: 0.8, max: iw }); tx('amanhã tem outro', pad, y + 16.4, 8, { alpha: 0.8 }); }
        } }
      ]);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  let fontReady = null;
  const ensureFont = () => fontReady || (fontReady = (document.fonts && document.fonts.load ? document.fonts.load('40px Orbit').catch(() => null) : Promise.resolve()));
  let prevSig = '', fullJob = 0;
  const expOpts = () => ({ tpl: ui.exp.tpl, white: ui.exp.white, fmt: ui.exp.fmt });
  function expSig(d) { return JSON.stringify([d, expOpts()]); }
  function drawPreview(idx) {
    const cv = document.getElementById('prevcv');
    if (!cv) return;
    const d = exportData(idx, ui.exp.past ? idx.Y : idx.T);
    const sig = expSig(d) + cv.width + 'x' + cv.height;
    if (sig === prevSig) return;
    prevSig = sig;
    ensureFont().then(() => {
      drawCard(cv, d, expOpts());
      clearTimeout(fullJob);
      fullJob = setTimeout(() => { makeFull(d).then((b) => { ui.expBlob = { sig: expSig(d), blob: b }; }); }, 150);
    });
  }
  function makeFull(d) {
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = ui.exp.fmt === 'story' ? 1920 : 1350;
    drawCard(cv, d, expOpts());
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }
  async function shareOrDownload(blob, name, type) {
    try {
      const file = new File([blob], name, { type });
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return 'shared';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancel';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'downloaded';
  }

  // ─────────────────────────── rotas

  let navStack = [];
  function parseHash() {
    const raw = (location.hash || '#/hoje').slice(2);
    const [path, q] = raw.split('?');
    const parts = path.split('/');
    return { route: parts[0] || 'hoje', param: decodeURIComponent(parts[1] || ''), query: new URLSearchParams(q || '') };
  }
  function go(h, tab) {
    if (h === location.hash) { onRoute(); return; }
    if (tab) { navStack = []; ui.weekOff = 0; ui.sel = null; location.replace(h); }
    else { navStack.push(location.hash || '#/hoje'); location.hash = h; }
  }
  function back() {
    if (navStack.length) history.back();
    else location.replace('#/hoje');
  }
  function defaultTimes(d, t) {
    if (d === 1) return { start: '20:00', end: '20:30' };
    const m = new Date(t);
    let end = m.getHours() * 60 + m.getMinutes();
    end -= end % 5;
    const start = Math.max(0, end - 30);
    return { start: minStr(start), end: minStr(Math.max(end, start + 5 > 1439 ? 1439 : end)) };
  }
  function onRoute() {
    const r = parseHash();
    const t = now(), T = keyAt(t);
    const sig = r.route + '/' + r.param + '?' + r.query.toString();
    const changed = sig !== ui.formFor;
    const fromPast = ui.route === 'hoje' && ui.past;
    ui.route = r.route; ui.param = r.param; ui.query = r.query;
    if (changed) {
      ui.formFor = sig; ui.confirm = null; ui.colorEdit = null;
      if (r.route !== 'hoje') ui.past = false;
      if (r.route !== 'foco') ui.focoSheet = false;
      if (r.route === 'novo') ui.form = habitForm(null, r.query.get('nome') || '');
      else if (r.route === 'editar') {
        const h = hab(r.param);
        if (!h || h.archived) { location.replace('#/hoje'); return; }
        ui.form = habitForm(h);
      } else if (r.route === 'sessao') {
        const s = S.sessions.find((x) => x.id === r.param);
        if (!s) { location.replace('#/ritmo'); return; }
        const k = keyAt(s.start), endMin = s.end >= startMs(addDays(k, 1)) ? 0 : Math.round((s.end - startMs(k)) / MIN);
        ui.form = { kind: 'sess', id: s.id, day: k, target: s.hid && hab(s.hid) ? s.hid : 'outro', other: s.other || (s.hid && hab(s.hid) && hab(s.hid).type !== 'time' ? hab(s.hid).name : ''), origHid: s.hid, start: minStr(Math.round((s.start - startMs(k)) / MIN)), end: minStr(endMin), pomo: s.pomo, pomoDone: s.pomoDone };
      } else if (r.route === 'tempo') {
        const d = r.query.get('d') === '1' ? 1 : 0;
        const hq = r.query.get('h');
        const th = timeHabits();
        const target = hq && th.some((h) => h.id === hq) ? hq : (th[0] ? th[0].id : 'outro');
        ui.form = Object.assign({ kind: 'tempo', d, target, other: '' }, defaultTimes(d, t));
      } else if (r.route === 'exportar') {
        ui.exp.saved = '';
        ui.exp.past = r.query.get('d') === '1' || fromPast;
        prevSig = '';
      }
      window.scrollTo(0, 0);
    }
    render();
  }

  // ─────────────────────────── ações

  const A = {
    back() { back(); },
    closeSheet() { ui.confirm = null; ui.focoSheet = false; },
    // hoje
    yesterday() { ui.past = true; },
    today() { ui.past = false; },
    toggleRun(id, el, t) {
      if (S.running && S.running.hid === id) stopRun(t); else startRun(id, t);
      save();
    },
    tap(id, el, t) {
      const h = hab(id); if (!h) return;
      const k = ui.past ? addDays(keyAt(t), -1) : keyAt(t);
      const v = markVal(h, k);
      let nv = v;
      if (h.type === 'count') { if (v < h.target) nv = v + 1; else return; }
      else nv = v ? 0 : 1;
      setMark(h, k, nv); save();
    },
    dec(id, el, t) {
      const h = hab(id); if (!h) return;
      const k = ui.past ? addDays(keyAt(t), -1) : keyAt(t);
      setMark(h, k, Math.max(0, markVal(h, k) - 1)); save();
    },
    // primeiro uso
    pick(label) { ui.picked = ui.picked.includes(label) ? ui.picked.filter((x) => x !== label) : [...ui.picked, label]; },
    vazioGo(a, el, t) {
      if (!ui.picked.length) { go('#/novo'); return; }
      const T = keyAt(t);
      IDEAS.filter((l) => ui.picked.includes(l)).forEach((l) => {
        if (l === 'estudar 1h por dia') S.habits.push(cleanHabit({ id: uid(), name: 'estudar', type: 'time', mins: 60, freq: 'daily', color: nextColor(), created: T }));
        else S.habits.push(cleanHabit({ id: uid(), name: l, type: 'check', freq: 'daily', created: T }));
      });
      ui.picked = [];
      save(); persist();
    },
    // foco
    openPomo() { ui.focoSheet = true; },
    pomoFromSettings() { ui.focoSheet = true; go('#/foco', true); ui.focoSheet = true; },
    pomoTarget(id) { S.pomo.target = id; save(); },
    pomoOther(v) { S.pomo.other = String(v).slice(0, 60); save(); },
    pomoRecent(v) { S.pomo.other = v; save(); },
    pomoMain(a, el, t) {
      const p = S.pomo;
      if (p.running) pomoPause(t);
      else {
        if (pomoTarget() === 'outro' && p.phase === 'focus' && !p.other.trim()) return;
        pomoStart(t);
      }
      save();
    },
    pomoSkip(a, el, t) { pomoSkip(t); save(); },
    pomoReset() { pomoReset(); save(); },
    pomoEvery(d, el, t) { setCfg({ every: clamp(cfg().every + toInt(d), 2, 12) }, t); save(); },
    pomoToggle(key, el, t) { setCfg({ [key]: !cfg()[key] }, t); save(); },
    pomoCfg(v, el, t) {
      const f = el.dataset.f, n = clamp(toInt(v) || 1, 1, toInt(el.dataset.max));
      el.value = n;
      setCfg({ [f]: n }, t); save();
    },
    // ritmo
    weekPrev() { ui.weekOff -= 1; ui.sel = null; ui.colorEdit = null; },
    weekNext() { ui.weekOff = Math.min(0, ui.weekOff + 1); ui.sel = null; ui.colorEdit = null; },
    selDay(k) { ui.sel = k; },
    colorEdit(id) { const h = hab(id); if (!h) return; if (ui.colorEdit === id) ui.colorEdit = null; else { ui.colorEdit = id; ui.hexDraft = h.color || PAL[0]; } },
    color(id, el) { const h = hab(id); if (!h) return; h.color = String(el.value).toLowerCase(); ui.hexDraft = h.color; save(); },
    hex(id, el) {
      let v = String(el.value).trim().toLowerCase();
      if (v && v[0] !== '#') v = '#' + v;
      ui.hexDraft = v;
      const h = hab(id);
      if (h && /^#[0-9a-f]{6}$/.test(v)) { h.color = v; save(); }
    },
    hexDone(id) { const h = hab(id); if (h) ui.hexDraft = h.color || PAL[0]; },
    swatch(arg) { const [id, c] = arg.split('|'); const h = hab(id); if (!h) return; h.color = c; ui.hexDraft = c; save(); },
    // formulário de hábito
    formText(v, el) { ui.form[el.dataset.f] = el.value; },
    formNum(v, el) { ui.form[el.dataset.f] = clamp(toInt(el.value), 0, toInt(el.dataset.max)); },
    formNumDone(v, el) { el.value = ui.form[el.dataset.f]; },
    formType(v) { ui.form.type = v; },
    formFreq(v) { ui.form.freq = v; },
    formDay(i) { const f = ui.form, d = toInt(i); f.days = f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort(); },
    formTarget(d) { ui.form.target = clamp(ui.form.target + toInt(d), 1, 99); },
    formPer(d) { ui.form.perWeek = clamp(ui.form.perWeek + toInt(d), 1, 7); },
    saveHabit(a, el, t) {
      const f = ui.form;
      if (formWhy(f)) return;
      const fields = { name: f.name.trim(), type: f.type, target: f.target, mins: f.h * 60 + f.m, freq: f.freq, days: f.days, perWeek: f.perWeek };
      if (f.id) {
        const h = hab(f.id); if (!h) return;
        Object.assign(h, cleanHabit(Object.assign({}, h, fields)));
        if (h.type === 'time' && !h.color) h.color = nextColor();
        if (h.type !== 'time' && S.running && S.running.hid === h.id) stopRun(t);
      } else {
        S.habits.push(cleanHabit(Object.assign({ id: uid(), created: keyAt(t), color: f.type === 'time' ? nextColor() : null }, fields)));
        persist();
      }
      save(); back();
    },
    askRemove() { ui.confirm = 'habit'; },
    archiveHabit(a, el, t) {
      const h = hab(ui.form.id); if (!h) return;
      if (S.running && S.running.hid === h.id) stopRun(t);
      h.archived = true; h.archivedAt = keyAt(t);
      ui.confirm = null;
      save(); toast(h.name + ' foi pro arquivo.'); back();
    },
    deleteHabit() {
      const id = ui.form.id;
      if (S.running && S.running.hid === id) S.running = null;
      S.habits = S.habits.filter((h) => h.id !== id);
      S.sessions = S.sessions.filter((s) => s.hid !== id);
      for (const k of Object.keys(S.marks)) { delete S.marks[k][id]; if (!Object.keys(S.marks[k]).length) delete S.marks[k]; }
      ui.confirm = null;
      save(); back();
    },
    unarchive(id) { const h = hab(id); if (!h) return; h.archived = false; h.archivedAt = null; save(); toast(h.name + ' voltou pro hoje.', true); },
    // sessões
    formTarget2(id) { ui.form.target = id; },
    tempoDay(d, el, t) { const f = ui.form; f.d = toInt(d); },
    saveSess(a, el, t) {
      const f = ui.form, c = sessCalc(f, f.day, keyAt(t), t);
      if (!c.ok) return;
      S.sessions = S.sessions.filter((s) => s.id !== f.id);
      addSession({ hid: f.target === 'outro' ? null : f.target, other: f.other, start: c.s, end: c.e, pomo: f.pomo, pomoDone: f.pomoDone });
      save(); back();
    },
    askDelSess() { ui.confirm = 'sess'; },
    delSess() { S.sessions = S.sessions.filter((s) => s.id !== ui.form.id); ui.confirm = null; save(); back(); },
    saveTempo(a, el, t) {
      const f = ui.form, T = keyAt(t), k = f.d === 1 ? addDays(T, -1) : T;
      const c = sessCalc(f, k, T, t);
      if (!c.ok) return;
      addSession({ hid: f.target === 'outro' ? null : f.target, other: f.other, start: c.s, end: c.e });
      save(); toast('tempo guardado.', true); back();
    },
    // ainda tá aí?
    idleOk(a, el, t) { if (S.running) S.running.ack = t; ui.idle = null; save(); },
    idleCut(a, el, t) { const at = ui.idle && ui.idle.at; stopRun(t, at); ui.idle = null; save(); },
    idleAll(a, el, t) { stopRun(t); ui.idle = null; save(); },
    // ajustes
    setIdle(v) { S.settings.idle = toInt(v); save(); },
    backupDown(a, el, t) {
      const data = JSON.stringify(Object.assign({}, S, { app: 'odia', exportedAt: new Date(t).toISOString() }));
      const blob = new Blob([data], { type: 'application/json' });
      shareOrDownload(blob, 'odia-backup-' + keyAt(t) + '.json', 'application/json').then((r) => {
        if (r === 'cancel') return;
        S.lastBackup = now(); save(); render();
      });
    },
    askImport() { ui.confirm = 'import'; },
    chooseImport() { const inp = document.getElementById('importfile'); if (inp) { inp.value = ''; inp.click(); } },
    // exportar
    expDay(d) { ui.exp.past = d === '1'; ui.exp.saved = ''; },
    expTpl(v) { ui.exp.tpl = v; ui.exp.saved = ''; },
    expFmt(v) { ui.exp.fmt = v; ui.exp.saved = ''; },
    expColor(v) { if (ui.exp.tpl !== 'noite') ui.exp.white = v === 'w'; ui.exp.saved = ''; },
    expSave(a, el, t) {
      const idx = buildIndex(t);
      const k = ui.exp.past ? idx.Y : idx.T;
      const d = exportData(idx, k);
      const name = 'odia-' + k + '-' + ui.exp.tpl + '.png';
      const ready = ui.expBlob && ui.expBlob.sig === expSig(d) ? Promise.resolve(ui.expBlob.blob) : ensureFont().then(() => makeFull(d));
      ready.then((blob) => shareOrDownload(blob, name, 'image/png')).then((r) => {
        if (r !== 'cancel') { ui.exp.saved = 'imagem salva'; render(); }
      });
    }
  };
  function setMark(h, k, v) {
    if (!S.marks[k]) S.marks[k] = {};
    if (v > 0) S.marks[k][h.id] = v; else delete S.marks[k][h.id];
    if (!Object.keys(S.marks[k]).length) delete S.marks[k];
  }
  function persist() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ok */ }
  }
  function act(name, arg, el) {
    const fn = A[name];
    if (!fn) return;
    const t = now();
    advancePomo(t);
    fn(arg, el, t);
    render();
  }

  // ─────────────────────────── desenho

  const root = document.getElementById('app');
  function morphChildren(a, b) {
    let ac = a.firstChild, bc = b.firstChild;
    while (bc) {
      const bn = bc.nextSibling;
      if (!ac) a.appendChild(bc);
      else if (ac.nodeType === bc.nodeType && (ac.nodeType !== 1 || (ac.nodeName === bc.nodeName && ac.getAttribute('data-k') === bc.getAttribute('data-k')))) {
        if (ac.nodeType === 1) morphEl(ac, bc);
        else if (ac.nodeValue !== bc.nodeValue) ac.nodeValue = bc.nodeValue;
        ac = ac.nextSibling;
      } else { const an = ac.nextSibling; a.replaceChild(bc, ac); ac = an; }
      bc = bn;
    }
    while (ac) { const an = ac.nextSibling; a.removeChild(ac); ac = an; }
  }
  function morphEl(a, b) {
    for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of Array.from(b.attributes)) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    if (a.nodeName === 'INPUT') {
      const v = b.getAttribute('value') || '';
      if (document.activeElement !== a && a.value !== v) a.value = v;
      return;
    }
    if (a.nodeName === 'CANVAS') return;
    morphChildren(a, b);
  }
  function normalize() {
    const th = timeHabits();
    const p = S.pomo;
    if (p.target && p.target !== 'outro' && !th.some((h) => h.id === p.target)) p.target = '';
    if (S.running) { const h = hab(S.running.hid); if (!h || h.archived || h.type !== 'time') S.running = null; }
  }
  let lastKey = '';
  function render() {
    const t = now();
    advancePomo(t);
    normalize();
    const idx = buildIndex(t);
    lastKey = idx.T;
    let html;
    const noHabits = !activeHabits().length;
    switch (ui.route) {
      case 'foco': html = vFoco(idx); break;
      case 'ritmo': html = vRitmo(idx); break;
      case 'novo': html = vHabit(false); break;
      case 'editar': html = ui.form ? vHabit(true) : vHoje(idx); break;
      case 'ajustes': html = vAjustes(idx); break;
      case 'arquivados': html = vArquivados(idx); break;
      case 'sessao': html = ui.form ? vSessao(idx) : vRitmo(idx); break;
      case 'tempo': html = ui.form ? vTempo(idx) : vHoje(idx); break;
      case 'exportar': html = vExportar(idx); break;
      default: html = noHabits ? vVazio(idx) : vHoje(idx);
    }
    if (ui.idle) html += vIdle(idx);
    if (ui.toast) html += `<div class="toast${ui.toastLow || !['hoje', 'foco', 'ritmo'].includes(ui.route) ? ' low' : ''}" role="status">${esc(ui.toast)}</div>`;
    const tpl = document.createElement('div');
    tpl.innerHTML = html;
    morphChildren(root, tpl);
    if (ui.route === 'exportar') drawPreview(idx);
  }

  // ─────────────────────────── eventos

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && root.contains(el)) {
      if (el.disabled) return;
      e.preventDefault();
      act(el.dataset.act, el.dataset.arg, el);
      return;
    }
    const a = e.target.closest('a[href^="#/"]');
    if (a && root.contains(a)) {
      e.preventDefault();
      if (a.hasAttribute('data-tab')) ui.past = false;
      go(a.getAttribute('href'), a.hasAttribute('data-tab'));
    }
  });
  root.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el) act(el.dataset.input, el.dataset.arg != null ? el.dataset.arg : el.value, el);
  });
  root.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el) act(el.dataset.change, el.dataset.arg != null ? el.dataset.arg : el.value, el);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (ui.confirm || ui.focoSheet)) { ui.confirm = null; ui.focoSheet = false; render(); }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.nodeName === 'INPUT' && e.target.type !== 'number') e.target.blur();
  });
  document.getElementById('importfile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    file.text().then((txt) => {
      let obj;
      try { obj = JSON.parse(txt); } catch (err) { obj = null; }
      if (!obj || typeof obj !== 'object' || !Array.isArray(obj.habits) || !Number.isFinite(obj.v)) { ui.confirm = null; toast('esse arquivo não é um backup do odia.', true); render(); return; }
      if (obj.v > SCHEMA) { ui.confirm = null; toast('esse backup é de uma versão mais nova do odia.', true); render(); return; }
      S = migrate(obj);
      save();
      ui.confirm = null; ui.idle = null; ui.past = false; ui.weekOff = 0; ui.sel = null;
      toast('backup importado.');
      checkIdle(now());
      go('#/hoje', true);
      render();
    });
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash;
    if (navStack.length && navStack[navStack.length - 1] === h) navStack.pop();
    onRoute();
  });
  function wake() {
    const t = now();
    advancePomo(t);
    checkIdle(t);
    render();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { S = load(); render(); } });

  setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    const t = now();
    const changed = advancePomo(t);
    const live = S.running || S.pomo.running;
    if (changed || keyAt(t) !== lastKey || (live && ['hoje', 'foco', 'ritmo', 'exportar'].includes(ui.route))) render();
  }, 500);

  // ─────────────────────────── início

  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#/hoje');
  ui.formFor = '';
  checkIdle(now());
  onRoute();
  if (S.habits.length) persist();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }

})();
