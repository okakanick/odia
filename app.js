/* odia · hábitos e foco
   sem servidor, sem login, sem notificação. tudo fica neste aparelho.
   tempo é sempre calculado a partir do horário de início guardado,
   nunca somado de segundo em segundo: conta certo com o app fechado.
   código aberto · copyright (c) 2026 okakanick · licença gpl-3.0 (ver LICENSE) */
'use strict';
(function () {

  // ─────────────────────────── constantes

  const SCHEMA = 1;
  // a página de testes (tests/) liga esse modo: usa outro armazenamento e nunca toca nos dados de verdade
  const TEST = !!window.__ODIA_TEST__;
  const KEY = TEST ? 'odia-teste' : 'odia';
  const REPO = 'https://github.com/okakanick/odia';
  const MIN = 60000;
  // a semana começa no domingo: estas listas vão de domingo (0) a sábado (6), como dow()
  const DS = ['d', 's', 't', 'q', 'q', 's', 's'];
  const DABBR = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DFULL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MONF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const PAL = ['#ff5a1f', '#2f6bff', '#10a35a', '#9b5cff', '#e0a000', '#ff3d7f', '#00a0a8', '#111111'];
  const OUT = 'var(--out)';
  const WORD = ['hoje', 'ontem', 'anteontem'];
  const IDEAS = ['beber água', 'ler', 'treinar', 'meditar', 'dormir cedo', 'estudar 1h por dia'];
  const TYPES = [['check', 'sim/não'], ['count', 'quantidade'], ['time', 'tempo']];
  const FREQS = [['daily', 'todo dia'], ['days', 'dias'], ['weekly', 'x/semana']];
  // packs do dia perfeito (referência: sebastião pelotas gang). só aparecem quando o dia fechou perfeito
  const PACKS = [['tlgd', 'TLGD'], ['fashion', 'mega fashion giga style']];
  const isPack = (t) => t === 'tlgd' || t === 'fashion';
  const TPLS = [['dia', 'o dia'], ['semana', 'a semana'], ['bomdia', 'bom dia'], ['pomo', 'pomodoro'], ['lista', 'lista'], ['relogio', '24 horas'], ['mais', '+1 −1'], ['querer', 'tem que querer'], ['mes', 'um dia de cada vez'], ['noite', 'tem dia que parece noite']];

  // ─────────────────────────── utilidades

  const now = () => Date.now();
  const p2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const keyOf = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const keyAt = (ms) => keyOf(new Date(ms));
  const dateOf = (k) => { const a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); };
  const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const dow = (k) => dateOf(k).getDay(); // posição na semana: domingo = 0, sábado = 6
  // os dias escolhidos num hábito (h.days) continuam guardados de segunda (0) a domingo (6), como sempre foram:
  // assim os backups de antes e de depois da mudança valem igual. hd() leva um dia guardado pra posição na semana.
  const hd = (i) => (i + 1) % 7;
  const HD_ORDER = [6, 0, 1, 2, 3, 4, 5]; // os dias guardados na ordem em que aparecem: domingo primeiro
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
  // salvar x compartilhar: no android o menu de compartilhar não tem "salvar", então o app baixa direto.
  // no iphone, site nenhum salva direto nas fotos: o app mostra a imagem pra tocar e segurar.
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canShareFiles = (() => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([''], 'odia.png', { type: 'image/png' })] })); } catch (e) { return false; } })();
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  // instalar: no iphone e no safari do mac, o app instalado não enxerga o que foi feito no navegador.
  // dentro do instagram (e de outros apps) nem dá pra instalar, e o que se faz ali fica preso ali.
  const UA = navigator.userAgent || '';
  const isAndroid = /Android/i.test(UA);
  const isMacSafari = !isIOS && /Macintosh/.test(UA) && /Version\/[\d.]+.*Safari\//.test(UA) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(UA);
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Barcelona|musical_ly|BytedanceWebview|TikTok|Twitter|LinkedInApp|Snapchat|Line\/|GSA\//.test(UA) || (isAndroid && /; wv\)/.test(UA)) || (isIOS && !/Safari\//.test(UA) && !isStandalone());
  const inAppName = /Instagram/.test(UA) ? 'do instagram' : /Barcelona/.test(UA) ? 'do threads' : /FBAN|FBAV|FB_IAB|FBIOS/.test(UA) ? 'do facebook' : /musical_ly|BytedanceWebview|TikTok/.test(UA) ? 'do tiktok' : 'de outro app';
  let installEvt = null;
  function installKind() {
    if (isStandalone()) return '';
    if (inApp) return 'inapp';
    if (isIOS) return 'ios';
    if (isMacSafari) return 'mac';
    if (installEvt) return 'prompt';
    if (isAndroid) return 'android';
    return 'other';
  }
  const INSTALL = {
    inapp: 'no menu ••• deste app, escolha abrir no navegador (safari ou chrome) e instala por lá.',
    ios: 'no safari: compartilhar → adicionar à tela de início. no ios 26, o compartilhar fica no •••.',
    mac: 'no safari: arquivo → adicionar ao dock.',
    prompt: 'toque em instalar e confirme.',
    android: 'no chrome: menu ⋮ → instalar app.',
    other: 'no chrome ou no edge, pelo ícone de instalar na barra de endereço. no celular, na tela de início.'
  };
  // onde o que foi feito no navegador não vai junto pro app instalado
  const isolated = (kind) => kind === 'ios' || kind === 'mac' || kind === 'inapp';

  // ─────────────────────────── dados

  function defaultCfg() { return { focus: 25, short: 5, long: 15, every: 4, autoBreak: true, autoFocus: false }; }
  function freshPomo(cfg) { return { phase: 'focus', running: false, endsAt: 0, left: cfg.focus * MIN, cycle: 0, segs: [], segStart: 0, target: '', other: '', chainStart: 0 }; }
  function defaults() {
    const cfg = defaultCfg();
    return { v: SCHEMA, habits: [], marks: {}, fails: {}, sessions: [], running: null, pomoCfg: cfg, pomo: freshPomo(cfg), settings: { idle: 120, tema: 'sistema', foco: 'crono', tela: true }, seen: {}, lastBackup: null, bkSeen: '', hideInstall: 0 };
  }

  function cleanHabit(h) {
    const type = ['check', 'count', 'time'].includes(h.type) ? h.type : 'check';
    const freq = ['daily', 'days', 'weekly'].includes(h.freq) ? h.freq : 'daily';
    return {
      id: String(h.id),
      name: String(h.name || '').slice(0, 80) || 'hábito',
      type,
      target: clamp(toInt(h.target) || 1, 1, 9999),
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
    // dias em que a pessoa marcou "falhei" num hábito
    o.fails = {};
    if (raw.fails && typeof raw.fails === 'object') {
      for (const k of Object.keys(raw.fails)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !raw.fails[k] || typeof raw.fails[k] !== 'object') continue;
        const day = {};
        for (const id of Object.keys(raw.fails[k])) if (raw.fails[k][id]) day[id] = 1;
        if (Object.keys(day).length) o.fails[k] = day;
      }
    }
    o.sessions = Array.isArray(raw.sessions) ? raw.sessions
      .filter((s) => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
      .map((s) => ({ id: String(s.id || uid()), hid: s.hid ? String(s.hid) : null, other: String(s.other || '').slice(0, 60), start: s.start, end: s.end, pomo: s.pomo ? 1 : 0, pomoDone: s.pomoDone ? 1 : 0 })) : [];
    const rr = raw.running;
    o.running = rr && (rr.hid || rr.other) && Number.isFinite(rr.start) ? { hid: rr.hid ? String(rr.hid) : null, other: rr.hid ? '' : String(rr.other).slice(0, 60), start: rr.start, ack: rr.ack || 0 } : null;
    const c = Object.assign(defaultCfg(), raw.pomoCfg || {});
    o.pomoCfg = { focus: clamp(toInt(c.focus), 1, 180), short: clamp(toInt(c.short), 1, 60), long: clamp(toInt(c.long), 1, 90), every: clamp(toInt(c.every), 2, 12), autoBreak: !!c.autoBreak, autoFocus: !!c.autoFocus };
    o.pomo = Object.assign(freshPomo(o.pomoCfg), raw.pomo && typeof raw.pomo === 'object' ? raw.pomo : {});
    if (!Array.isArray(o.pomo.segs)) o.pomo.segs = [];
    const rs = raw.settings || {};
    o.settings = { idle: [0, 60, 120, 180].includes(rs.idle) ? rs.idle : 120, tema: ['sistema', 'claro', 'escuro'].includes(rs.tema) ? rs.tema : 'sistema', foco: rs.foco === 'pomo' ? 'pomo' : 'crono', tela: rs.tela !== false };
    o.seen = {};
    if (raw.seen && typeof raw.seen === 'object') for (const k of Object.keys(raw.seen)) if (/^\d{4}(-\d{2})?$/.test(k)) o.seen[k] = 1;
    o.lastBackup = Number.isFinite(raw.lastBackup) ? raw.lastBackup : null;
    // o mês em que a pessoa dispensou a sugestão de backup, e até quando o aviso de instalar fica escondido
    o.bkSeen = /^\d{4}-\d{2}$/.test(raw.bkSeen || '') ? raw.bkSeen : '';
    o.hideInstall = Number.isFinite(raw.hideInstall) ? raw.hideInstall : 0;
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
  let saveFailed = false, rev = 0;
  function save() {
    rev++;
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
    if (end - r.start >= MIN) addSession({ hid: r.hid, other: r.other, start: r.start, end });
    S.running = null;
  }
  function startRun(hid, t, other) {
    if (S.running) stopRun(t);
    if (S.pomo.running && S.pomo.phase === 'focus') pomoPause(t);
    S.running = { hid: hid || null, other: hid ? '' : String(other || '').trim().slice(0, 60), start: t, ack: 0 };
  }
  const runName = (r) => { const h = r && r.hid && hab(r.hid); return h ? h.name : 'outro · ' + ((r && r.other) || 'sem nome'); };
  const runKey = (r) => (r.hid ? r.hid : '~' + (r.other || '').toLowerCase());
  // ajustar à mão o tempo de um hábito num dia: tira das últimas sessões ou soma uma sessão
  function setDayTime(h, k, target, t) {
    if (S.running && S.running.hid === h.id) stopRun(t);
    target = clamp(target, 0, 24 * 60 * MIN - MIN);
    const mine = S.sessions.filter((x) => x.hid === h.id && keyAt(x.start) === k).sort((a, b) => b.end - a.end);
    const cur = mine.reduce((a, x) => a + x.end - x.start, 0);
    if (target < cur) {
      let cut = cur - target;
      const drop = new Set();
      for (const x of mine) {
        if (cut <= 0) break;
        const d = x.end - x.start;
        if (d <= cut) { drop.add(x.id); cut -= d; } else { x.end -= cut; cut = 0; }
      }
      S.sessions = S.sessions.filter((x) => !drop.has(x.id));
    } else if (target > cur) {
      const diff = target - cur, d0 = startMs(k), d1 = startMs(addDays(k, 1));
      let end = k === keyAt(t) ? Math.min(t, d1 - 1000) : d1 - MIN;
      let start = Math.max(d0, end - diff);
      if (end - start < diff) end = Math.min(d1 - 1000, start + diff);
      addSession({ hid: h.id, start, end });
    }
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

  // o que vem das sessões guardadas só muda quando os dados mudam (rev), então fica pronto entre um
  // desenho e outro; a cada desenho só entra por cima o tempo que está rodando agora.
  // quem lê o índice nunca altera essas listas.
  let base = { rev: -1, S: null };
  function putSess(b, s) {
    const k = keyAt(s.start);
    let list = b.byDay.get(k);
    if (!list) b.byDay.set(k, (list = []));
    list.push(s);
    const h = s.hid && hab(s.hid);
    const hk = h && h.type === 'time' ? h.id : '~';
    let m = b.ms.get(k);
    if (!m) b.ms.set(k, (m = new Map()));
    const dur = s.end - s.start;
    m.set(hk, (m.get(hk) || 0) + dur);
    m.set('*', (m.get('*') || 0) + dur);
    if (s.pomo) b.pomoMs.set(k, (b.pomoMs.get(k) || 0) + dur);
    if (s.pomoDone) b.pomos.set(k, (b.pomos.get(k) || 0) + 1);
  }
  function baseIndex() {
    if (base.rev === rev && base.S === S) return base;
    const b = { rev, S, ms: new Map(), byDay: new Map(), pomos: new Map(), pomoMs: new Map(), first: '9999-12-31' };
    S.sessions.forEach((s) => putSess(b, s));
    S.habits.forEach((h) => { if (h.created < b.first) b.first = h.created; });
    for (const k of b.byDay.keys()) if (k < b.first) b.first = k;
    base = b;
    return b;
  }
  function buildIndex(t) {
    const T = keyAt(t), b = baseIndex();
    let ms = b.ms, byDay = b.byDay, first = b.first < T ? b.first : T;
    if (S.running && t > S.running.start) {
      ms = new Map(ms); byDay = new Map(byDay);
      splitDays(S.running.start, t).forEach(([a, e]) => {
        const s = { id: 'live', hid: S.running.hid, other: S.running.other || '', start: a, end: e, live: true };
        const k = keyAt(a), h = s.hid && hab(s.hid), hk = h && h.type === 'time' ? h.id : '~', dur = e - a;
        byDay.set(k, (byDay.get(k) || []).concat([s]));
        const m = new Map(ms.get(k) || []);
        m.set(hk, (m.get(hk) || 0) + dur);
        m.set('*', (m.get('*') || 0) + dur);
        ms.set(k, m);
        if (k < first) first = k;
      });
    }
    return { t, T, Y: addDays(T, -1), Y2: addDays(T, -2), ms, byDay, pomos: b.pomos, pomoMs: b.pomoMs, memo: new Map(), first };
  }
  function memo(idx, key, fn) { if (idx.memo.has(key)) return idx.memo.get(key); const v = fn(); idx.memo.set(key, v); return v; }
  const dayMs = (idx, hk, k) => { const m = idx.ms.get(k); return (m && m.get(hk)) || 0; };
  const dayTotal = (idx, k) => dayMs(idx, '*', k);
  const markVal = (h, k) => (S.marks[k] && S.marks[k][h.id]) || 0;
  const markDone = (h, k) => { const v = markVal(h, k); return h.type === 'count' ? v >= h.target : v >= 1; };
  const isFailed = (h, k) => !!(S.fails[k] && S.fails[k][h.id]);
  function weekGoal(h) { const n = h.freq === 'daily' ? 7 : h.freq === 'days' ? h.days.length : h.perWeek; return h.mins * MIN * n; }
  function weekArr(idx, h, ws) {
    return memo(idx, 'w|' + h.id + '|' + ws, () => {
      const a = [];
      for (let i = 0; i < 7; i++) { const k = addDays(ws, i); a.push(h.type === 'time' ? dayMs(idx, h.id, k) : (markDone(h, k) ? 1 : 0)); }
      return a;
    });
  }
  const sumTo = (a, n) => { let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s; };
  const isDueBase = (h, k) => h.freq !== 'days' || h.days.includes((dow(k) + 6) % 7);

  // como um hábito fica num dia
  function habitDay(idx, h, k) {
    return memo(idx, 'h|' + h.id + '|' + k, () => {
      const x = habitDayRaw(idx, h, k);
      if (x.shown && isFailed(h, k)) { x.failed = true; x.done = false; }
      return x;
    });
  }
  function habitDayRaw(idx, h, k) {
    return (() => {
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
    })();
  }
  // hábitos que valem num dia: hoje e os dois dias antes mostram os ativos; dias antigos, os que existiam
  function habitsForDay(idx, k) {
    if (k >= idx.Y2) return S.habits.filter((h) => !h.archived);
    return S.habits.filter((h) => h.created <= k && (!h.archived || (h.archivedAt && h.archivedAt > k)));
  }
  function daySummary(idx, k) {
    return memo(idx, 's|' + k, () => {
      const list = habitsForDay(idx, k).map((h) => habitDay(idx, h, k));
      const shown = list.filter((x) => x.shown);
      return { list, shown, done: shown.filter((x) => x.done).length, due: shown.length, off: list.filter((x) => x.off), closed: list.filter((x) => x.closed) };
    });
  }
  // dias seguidos: o dia conta se pelo menos 1 hábito foi feito.
  // um dia que já passou só muda quando os dados mudam, então a conta dos dias passados fica guardada
  // entre um desenho e outro (com anos de histórico, refazer tudo duas vezes por segundo pesa).
  let past = { sig: '', S: null, day: new Map(), hab: new Map() };
  function pastMemo(idx) {
    const r = S.running, sig = rev + '|' + idx.T + '|' + (r ? (r.hid || '~') + r.start : '');
    if (past.sig !== sig || past.S !== S) past = { sig, S, day: new Map(), hab: new Map() };
    return past;
  }
  // quantos dias seguidos com hábito feito terminam em d (d já passou)
  function chainTo(idx, d) {
    const c = pastMemo(idx).day, stack = [];
    let n = 0;
    while (d >= idx.first) {
      if (c.has(d)) { n = c.get(d); break; }
      if (daySummary(idx, d).done === 0) { c.set(d, 0); break; }
      stack.push(d); d = addDays(d, -1);
    }
    for (let i = stack.length - 1; i >= 0; i--) c.set(stack[i], ++n);
    return n;
  }
  // a sequência que vale num dia: se o dia ainda não teve hábito feito, conta até a véspera
  function streakLen(idx, k) {
    return memo(idx, 'sl|' + k, () => {
      if (daySummary(idx, k).done > 0) return k < idx.T ? chainTo(idx, k) : 1 + chainTo(idx, addDays(k, -1));
      return chainTo(idx, addDays(k, -1));
    });
  }
  // o mesmo pra um hábito só: dia de folga não conta nem quebra
  function hchainTo(idx, h, d) {
    const pm = pastMemo(idx);
    let c = pm.hab.get(h.id);
    if (!c) pm.hab.set(h.id, (c = new Map()));
    const stack = [];
    let n = 0, guard = 0;
    while (d >= h.created && guard++ < 4000) {
      if (c.has(d)) { n = c.get(d); break; }
      const x = habitDay(idx, h, d);
      if (!x.off && !x.done) { c.set(d, 0); break; }
      stack.push([d, !!x.off]); d = addDays(d, -1);
    }
    for (let i = stack.length - 1; i >= 0; i--) { if (!stack[i][1]) n++; c.set(stack[i][0], n); }
    return n;
  }
  function habitStreak(idx, h, k) {
    if (habitDay(idx, h, k).done) return k < idx.T ? hchainTo(idx, h, k) : 1 + hchainTo(idx, h, addDays(k, -1));
    return hchainTo(idx, h, addDays(k, -1));
  }

  // ─────────────────────────── estado da interface

  const ui = {
    route: 'hoje', param: '', query: new URLSearchParams(), back: 0, enter: 'odia-up', grow: 'odia-grow', sessEnter: 'odia-up', lastProg: null,
    picked: [], focoSheet: false, weekOff: 0, sel: null, colorEdit: null, hexDraft: '',
    form: null, formFor: '', confirm: null, idle: null, toast: '', toastLow: false,
    retro: { key: '', i: 0, flip: false, fundo: 'preto', saved: '' }, saveView: null, hold: null, adj: null, cnt: null,
    exp: { tpl: 'dia', fmt: 'story', white: true, back: 0, saved: '' }
  };
  let toastTimer = 0;
  function toast(msg, low) {
    ui.toast = msg; ui.toastLow = !!low;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast = ''; render(); }, 2800);
  }

  // ─────────────────────────── ícones

  const svg = (w, vb, body, extra) => `<svg width="${w}" height="${w}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra || ''}>${body}</svg>`;
  const I = {
    export: svg(20, '0 0 24 24', '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6"/>'),
    sliders: svg(20, '0 0 24 24', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
    left: (s) => svg(s, '0 0 24 24', '<path d="M14.5 6l-6 6 6 6"/>'),
    right: (s) => svg(s, '0 0 24 24', '<path d="M9.5 6l6 6-6 6"/>'),
    chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="color:var(--gray)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
    close: svg(18, '0 0 18 18', '<path d="M4 4l10 10M14 4L4 14"/>'),
    play: '<svg class="pop" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.5 2.5v9l7-4.5z" fill="currentColor"/></svg>',
    pause: '<svg class="pop" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 2.5h2.4v9H3.5zM8.1 2.5h2.4v9H8.1z" style="fill:var(--bg)"/></svg>',
    check: '<svg class="pop" width="14" height="14" viewBox="0 0 14 14" fill="none" style="stroke:var(--bg)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.2l2.6 2.6L11 4.4"/></svg>',
    skip: svg(18, '0 0 24 24', '<path d="M6 6l8 6-8 6zM17 6v12"/>'),
    reset: svg(18, '0 0 24 24', '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>'),
    x: '<svg class="pop" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l6 6M10 4l-6 6"/></svg>',
    share: svg(18, '0 0 24 24', '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6"/>'),
    story: '<svg width="12" height="16" viewBox="0 0 12 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="0.7" y="0.7" width="10.6" height="14.6" rx="2.4"/><path d="M6 11.2V5.2M3.8 7.3L6 5.2l2.2 2.1"/></svg>'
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
  const storyBtn = () => `<a href="#/exportar" class="storybtn" aria-label="fazer o story do dia"><span>${I.story}story</span></a>`;
  const segPill = (i) => `<span class="segpill" aria-hidden="true" style="transform:translateX(${Math.max(0, i) * 100}%)"></span>`;
  const segGroup = (cls, list, cur, act, attrs) => `<div class="seg ${cls}"${attrs || ''}>${segPill(list.findIndex((x) => x[0] === cur))}${list.map(([v, l, extra]) => segBtn(v === cur, l, act, v, extra)).join('')}</div>`;
  const daysList = (days) => (days.length === 7 ? 'todo dia' : HD_ORDER.filter((d) => days.includes(d)).map((d) => DABBR[hd(d)]).join(', '));

  // ─────────────────────────── retrospectiva: cada mês e cada ano que fecha

  const retroCache = new Map();
  const monthKeyOf = (k) => k.slice(0, 7);
  function periodOf(key) {
    const year = key.length === 4, Y = +key.slice(0, 4), M = year ? 0 : +key.slice(5, 7) - 1;
    const start = year ? Y + '-01-01' : key + '-01';
    const end = year ? Y + '-12-31' : keyOf(new Date(Y, M + 1, 0));
    return { year, Y, M, start, end, quem: year ? String(Y) : MONF[M], periodo: year ? String(Y) : MONF[M] + ' ' + Y, next: year ? String(Y + 1) : MONF[(M + 1) % 12] };
  }
  const dayName = (k) => { const d = dateOf(k); return d.getDate() + ' de ' + MONF[d.getMonth()]; };
  function retroStats(idx, key) {
    const ck = key + '|' + rev + '|' + idx.T;
    if (retroCache.has(ck)) return retroCache.get(ck);
    if (retroCache.size > 80) retroCache.clear();
    const P = periodOf(key);
    const from = P.start < idx.first ? idx.first : P.start;
    const days = [];
    for (let k = from; k <= P.end && days.length < 400; k = addDays(k, 1)) days.push(k);
    const st = { key, P, days, fails: 0, focus: 0, pomos: 0, pomoMs: 0, planDue: 0, planFrac: 0, doneDays: 0, has: false, byDay: new Map(), habits: new Map(), time: new Map(), others: new Map(), hours: new Array(24).fill(0), months: new Array(12).fill(0) };
    let maxFocus = 0;
    days.forEach((k) => {
      const sum = daySummary(idx, k), pl = dayPlan(idx, k), tot = dayTotal(idx, k);
      st.byDay.set(k, { done: sum.done, due: sum.due, tot });
      st.focus += tot; maxFocus = Math.max(maxFocus, tot);
      st.months[dateOf(k).getMonth()] += tot;
      st.pomos += idx.pomos.get(k) || 0; st.pomoMs += idx.pomoMs.get(k) || 0;
      st.planDue += pl.due; st.planFrac += pl.frac;
      if (sum.done > 0) { st.doneDays++; st.has = true; }
      sum.list.forEach((x) => {
        if (!x.shown) return;
        if (x.failed) st.fails++;
        const h = x.h, own = h.type === 'time' ? (x.ms || 0) >= h.mins * MIN : markDone(h, k);
        const o = st.habits.get(h.id) || { h, done: 0, due: 0, sum: 0, days: new Set() };
        if (!x.weekly) o.due++;
        if (own) { o.done++; o.days.add(k); }
        if (h.type === 'count' && !x.failed) o.sum += markVal(h, k);
        st.habits.set(h.id, o);
      });
      (idx.byDay.get(k) || []).forEach((sx) => {
        const h = sx.hid && hab(sx.hid), dur = sx.end - sx.start;
        const tk = h && h.type === 'time' ? h.id : '~';
        st.time.set(tk, (st.time.get(tk) || 0) + dur);
        if (!h && sx.other && sx.other !== 'sem nome') {
          const nk = sx.other.toLowerCase(), o = st.others.get(nk) || { name: sx.other, n: 0, ms: 0 };
          o.n++; o.ms += dur; st.others.set(nk, o);
        }
        if (sx.pomo) splitHours(sx.start, sx.end).forEach(([hr, ms]) => { st.hours[hr] += ms; });
      });
    });
    st.pct = st.planDue ? Math.round((st.planFrac / st.planDue) * 100) : 0;
    st.good = st.pct >= 50;
    // hábito do período: o que mais foi feito (empate: o mais constante)
    let best = null;
    st.habits.forEach((o) => { if (o.done && (!best || o.done > best.done || (o.done === best.done && o.done / Math.max(1, o.due) > best.done / Math.max(1, best.due)))) best = o; });
    st.best = best;
    // melhor dia: hábitos feitos e tempo focado, os dois contam
    let bd = null, bs = -1;
    days.forEach((k) => { const d = st.byDay.get(k); const sc = (d.due ? d.done / d.due : 0) + (maxFocus ? d.tot / maxFocus : 0); if (sc > bs && (d.done || d.tot)) { bs = sc; bd = k; } });
    st.bestDay = bd;
    // maior sequência dentro do período
    let run = 0, runStart = null, top = { n: 0, a: null, b: null };
    days.forEach((k) => {
      if (st.byDay.get(k).done > 0) { if (!run) runStart = k; run++; if (run > top.n) top = { n: run, a: runStart, b: k }; }
      else run = 0;
    });
    st.run = top;
    // a hora do pomodoro: a janela de 3 horas com mais foco
    let hb = -1, hv = 0;
    for (let i = 0; i <= 21; i++) { const v = st.hours[i] + st.hours[i + 1] + st.hours[i + 2]; if (v > hv) { hv = v; hb = i; } }
    st.hour = hb;
    st.other = [...st.others.values()].sort((a, b) => b.n - a.n || b.ms - a.ms)[0] || null;
    // mês anterior, pra comparar
    if (!P.year) {
      const pk = monthKeyOf(addDays(P.start, -1)), pp = periodOf(pk);
      let prev = 0, any = false;
      for (let k = pp.start; k <= pp.end; k = addDays(k, 1)) if (k >= idx.first) { any = true; prev += dayTotal(idx, k); }
      st.prev = any ? prev : null;
    }
    retroCache.set(ck, st);
    return st;
  }
  function splitHours(a, b) {
    const out = [];
    while (a < b) { const d = new Date(a); d.setMinutes(60, 0, 0); const e = Math.min(b, d.getTime()); out.push([new Date(a).getHours(), e - a]); a = e; }
    return out;
  }
  // os períodos que já fecharam e têm pelo menos um hábito feito
  function closedRetros(idx) {
    const out = [];
    const lastMonth = monthKeyOf(addDays(idx.T.slice(0, 7) + '-01', -1));
    for (let m = monthKeyOf(idx.first), n = 0; m <= lastMonth && n < 240; m = monthKeyOf(addDays(periodOf(m).end, 1)), n++) out.push(m);
    for (let y = +idx.first.slice(0, 4); y < +idx.T.slice(0, 4); y++) out.push(String(y));
    return out.filter((k) => retroStats(idx, k).has);
  }
  const retroOpen = (idx, key) => (key.length === 4 ? /^\d{4}$/.test(key) : /^\d{4}-\d{2}$/.test(key)) && periodOf(key).end < idx.T && key >= idx.first.slice(0, key.length) && retroStats(idx, key).has;
  function retroCard(idx) {
    const d = dateOf(idx.T);
    if (d.getDate() > 7) return '';
    const cands = [];
    if (d.getMonth() === 0) cands.push(String(d.getFullYear() - 1));
    cands.push(monthKeyOf(addDays(idx.T.slice(0, 7) + '-01', -1)));
    const key = cands.find((k) => !S.seen[k] && retroOpen(idx, k));
    if (!key) return '';
    return `<div class="retrocard"><a href="#/retro/${key}"><span class="t"><span class="f15">${esc(periodOf(key).quem)} fechou.</span><span>a retrospectiva tá pronta pra ver e postar.</span></span><span class="v">ver</span></a><button type="button" class="flat" data-act="hideRetro" data-arg="${key}" aria-label="dispensar a retrospectiva">${svg(14, '0 0 18 18', '<path d="M4 4l10 10M14 4L4 14"/>')}</button></div>`;
  }
  function retroList(idx) {
    if (!S.habits.length) return '';
    const T = idx.T, Y = T.slice(0, 4);
    const list = closedRetros(idx).map((k) => ({ k, end: periodOf(k).end })).sort((a, b) => (a.end === b.end ? a.k.length - b.k.length : a.end < b.end ? 1 : -1)).slice(0, 14);
    const items = list.map(({ k }) => {
      const st = retroStats(idx, k), P = st.P;
      const verdict = !st.planDue ? 'fechou' : st.good ? 'pocou' : 'foi paia';
      const meta = (st.focus ? hm(st.focus) + ' focado' : st.pct + '% do planejado') + ' · ' + verdict;
      return { k, name: P.periodo, meta, open: true };
    });
    if (!items.some((x) => x.k.length === 7)) { const d = dateOf(T); items.push({ k: 'm' + T.slice(0, 7), name: MONF[d.getMonth()] + ' ' + Y, meta: 'abre em 1º de ' + MONF[(d.getMonth() + 1) % 12], open: false }); }
    items.push({ k: 'y' + Y, name: Y, meta: 'abre em 1º de janeiro', open: false });
    return `<h2 class="h2s mt36">retrospectivas</h2><p class="hint">cada mês e cada ano que fecha vira uma sequência de stories.</p>
<ul class="list rlist">${items.map((x, i) => `<li class="li-in" data-k="r${x.k}" style="animation-delay:${i * 60}ms"><span class="m"><span class="f15"${x.open ? '' : ' style="color:var(--gray)"'}>${esc(x.name)}</span><span class="f13 gray">${esc(x.meta)}</span></span>${x.open ? `<a href="#/retro/${x.k}" class="ulink" aria-label="ver a retrospectiva de ${esc(x.name)}">ver</a>` : ''}</li>`).join('')}</ul>`;
  }
  // os stories, na ordem
  function retroSlides(idx, key) {
    const st = retroStats(idx, key), P = st.P, year = P.year;
    const L = (...a) => a.filter(Boolean);
    const em = year ? P.quem : P.quem;
    const slides = [];
    const full = year ? (P.Y % 4 === 0 && (P.Y % 100 !== 0 || P.Y % 400 === 0) ? 366 : 365) : dateOf(P.end).getDate();
    const n = st.days.length;
    slides.push({ kind: 'abre', aria: P.quem + ' no odia', big: P.quem + '\nno odia.', sub: (n === full ? full + ' dias.' : n + (n === 1 ? ' dia' : ' dias') + ' com o odia.') + ' vamos ver o que ficou.' });
    if (st.focus) {
      let cmp = '';
      if (!year && st.prev) { const d = Math.round(((st.focus - st.prev) / st.prev) * 100); cmp = d === 0 ? 'igual ao mês anterior.' : Math.abs(d) + '% a ' + (d > 0 ? 'mais' : 'menos') + ' que o mês anterior.'; }
      slides.push({ kind: 'num', aria: hm(st.focus) + ' de foco', kicker: 'tempo focado', size: 56, big: hm(st.focus), lines: L('de foco em ' + em + '.', hm(st.focus / n) + ' por dia, em média.', cmp) });
      // o mês mais forte só faz sentido com pelo menos dois meses de foco no ano
      if (year && st.months.filter((v) => v > 0).length >= 2) {
        const mx = Math.max(...st.months), bi = st.months.indexOf(mx);
        slides.push({ kind: 'meses', aria: 'o mês mais forte: ' + MONF[bi], kicker: 'o mês mais forte', size: 44, big: MONF[bi], lines: L(hm(mx) + ' focado.'), bars: st.months.map((v, i) => ({ l: 'jfmamjjasond'[i], r: v / mx, on: i === bi })) });
      }
    }
    if (st.best) {
      const b = st.best, wk = b.h.freq === 'weekly';
      const line = wk ? 'feito em ' + b.done + (b.done === 1 ? ' dia.' : ' dias.') : 'feito em ' + b.done + ' de ' + b.due + ' dias.';
      const s0 = { kind: year ? 'num' : 'dots', aria: (year ? 'o hábito do ano: ' : 'o hábito do mês: ') + b.h.name, kicker: year ? 'o hábito do ano' : 'o hábito do mês', size: 40, big: b.h.name, lines: L(line) };
      if (!year) {
        s0.dots = [];
        for (let k = P.start; k <= P.end; k = addDays(k, 1)) {
          const x = k >= idx.first ? habitDay(idx, b.h, k) : null;
          s0.dots.push(b.days.has(k) ? 1 : x && x.shown ? 0 : -1);
        }
      }
      slides.push(s0);
    }
    const rows = [...st.time.entries()].filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (rows.length) slides.push({ kind: 'rank', aria: 'onde foi o tempo', kicker: 'onde foi o tempo', rows: rows.map(([id, ms]) => ({ name: id === '~' ? 'outro' : ((hab(id) || {}).name || 'hábito'), val: hm(ms), r: ms / rows[0][1] })) });
    // o que não é tempo: o total de cada quantidade e quantos dias cada sim/não foi feito. a barra é a constância
    const marked = [...st.habits.values()].filter((o) => o.h.type !== 'time' && (o.done || o.sum)).map((o) => {
      const h = o.h, wk = h.freq === 'weekly';
      const r = wk ? Math.min(1, o.done / Math.max(1, h.perWeek * st.days.length / 7)) : o.done / Math.max(1, o.due);
      const val = h.type === 'count' ? o.sum.toLocaleString('pt-BR') : (wk ? o.done + (o.done === 1 ? ' dia' : ' dias') : o.done + ' de ' + o.due + ' dias');
      return { name: h.name, val, r, c: h.type === 'count' ? 1 : 0, sum: o.sum };
    }).sort((a, b) => b.c - a.c || b.r - a.r || b.sum - a.sum).slice(0, 4);
    if (marked.length) {
      const anyC = marked.some((m) => m.c);
      slides.push({ kind: 'rank', aria: (anyC ? 'o que você somou: ' : 'o que você marcou: ') + marked.map((m) => m.name + ' ' + m.val).join(', '), kicker: anyC ? 'o que você somou' : 'o que você marcou', rows: marked.map((m) => ({ name: m.name, val: m.val, r: m.r })) });
    }
    if (!year && st.bestDay) {
      const d = st.byDay.get(st.bestDay), dd = dateOf(st.bestDay);
      slides.push({ kind: 'num', aria: 'o melhor dia: ' + dayName(st.bestDay), kicker: 'o melhor dia', size: 44, big: dd.getDate() + ' de\n' + MONF[dd.getMonth()], lines: L(d.tot ? hm(d.tot) + ' focado.' : '', d.due ? d.done + ' de ' + d.due + ' hábitos feitos.' : '') });
    }
    if (year) {
      // quem começou no meio do ano vê o mapa só a partir do primeiro dia, não um ano quase vazio
      const from = st.days.length ? st.days[0] : P.start, cut = from > P.start;
      const heat = [], ws = weekStart(from), weeks = Math.ceil((diffDays(ws, P.end) + 1) / 7);
      for (let i = 0; i < weeks * 7; i++) {
        const k = addDays(ws, i);
        let lv = -1;
        if (k >= from && k <= P.end) {
          const d = st.byDay.get(k);
          lv = !d || !d.due || !d.done ? 0 : d.done / d.due <= 1 / 3 ? 1 : d.done / d.due <= 2 / 3 ? 2 : 3;
        }
        heat.push(lv);
      }
      slides.push({ kind: 'heat', aria: st.doneDays + ' dias com hábito feito', kicker: cut ? 'desde ' + dayName(from) : 'o ano inteiro', size: 44, big: st.doneDays + (st.doneDays === 1 ? ' dia' : ' dias'), lines: L('com pelo menos um hábito feito.'), heat });
    }
    if (st.run.n >= 2) {
      const a = dateOf(st.run.a), b = dateOf(st.run.b);
      const range = a.getMonth() === b.getMonth() ? 'de ' + a.getDate() + ' a ' + b.getDate() + ' de ' + MONF[b.getMonth()] + '.' : 'de ' + dayName(st.run.a) + ' a ' + dayName(st.run.b) + '.';
      const s1 = { kind: year ? 'num' : 'cal', aria: st.run.n + ' dias seguidos', kicker: 'maior sequência', size: 44, big: st.run.n + ' dias\nseguidos', lines: L(range) };
      if (!year) {
        s1.cal = [];
        for (let i = 0; i < dow(P.start); i++) s1.cal.push(null);
        for (let k = P.start; k <= P.end; k = addDays(k, 1)) {
          const d = st.byDay.get(k);
          s1.cal.push(k >= st.run.a && k <= st.run.b ? 2 : d && d.done ? 1 : 0);
        }
      }
      slides.push(s1);
    }
    if (st.pomos) {
      slides.push({ kind: 'num', aria: st.pomos + ' pomodoros', kicker: 'pomodoros', size: 56, big: st.pomos.toLocaleString('pt-BR'), lines: L((st.pomos === 1 ? 'pomodoro em ' : 'pomodoros em ') + em + '.', hm(st.pomoMs) + ' de foco no pomodoro.', !year && st.pomos >= 3 && st.hour >= 0 ? 'sua hora: das ' + st.hour + 'h às ' + (st.hour + 3) + 'h.' : '') });
    }
    if (!year && st.other && st.other.n >= 2) {
      slides.push({ kind: 'num', aria: 'fora dos hábitos: ' + st.other.name, kicker: 'fora dos hábitos', size: 44, big: st.other.name, lines: L('apareceu ' + st.other.n + ' vezes como "outro".', hm(st.other.ms) + ' no total.', 'já não é um hábito?') });
    }
    const big = st.planDue ? P.quem + (st.good ? '\npocou.' : '\nfoi paia.') : P.quem + '\nfechou.';
    slides.push({ kind: 'fecha', aria: big.replace('\n', ' '), big, lines: L(st.planDue ? st.pct + '% do planejado.' : '', st.fails ? (st.fails === 1 ? '1 falhei marcado, sem esconder.' : st.fails + ' falhei marcados, sem esconder.') : '', P.next + ' começa em branco.') });
    return slides;
  }
  function retroSize() {
    const vw = Math.min(window.innerWidth || 390, 430), vh = window.innerHeight || 844;
    return Math.max(180, Math.floor(Math.min(vw - 80, ((vh - 250) * 9) / 16)));
  }
  function vRetro(idx) {
    const r = ui.retro, slides = retroSlides(idx, r.key), n = slides.length;
    r.i = clamp(r.i, 0, n - 1);
    r.n = n;
    const P = periodOf(r.key), sl = slides[r.i], rw = retroSize();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const segs = slides.map((_, i) => `<span><i class="${i < r.i ? 'full' : i === r.i ? 'now' + (r.flip ? ' b' : '') : ''}"></i></span>`).join('');
    return `<main class="retro" data-k="retro-${r.key}" style="--rw:${rw}px"><div class="col2">
<div class="segs" aria-hidden="true">${segs}</div>
<div class="rhead"><span>retrospectiva · ${esc(P.periodo)}</span><button type="button" data-act="back" aria-label="fechar">${I.close}</button></div>
<div class="stage${r.fundo === 'sem' ? ' sem' : ''}"><canvas id="retrocv" width="${Math.round(rw * dpr)}" height="${Math.round((rw * 16 / 9) * dpr)}" role="img" aria-label="story ${r.i + 1} de ${n}: ${esc(sl.aria)}"></canvas>
<button type="button" class="tapl flat" data-act="retroGo" data-arg="-1" aria-label="story anterior"${r.i ? '' : ' disabled'}></button><button type="button" class="tapr flat" data-act="retroGo" data-arg="1" aria-label="próximo story"${r.i < n - 1 ? '' : ' disabled'}></button></div>
${segGroup('c3 sm rseg', [['preto', 'preto'], ['branco', 'branco'], ['sem', 'sem fundo']], r.fundo, 'retroFundo', ' role="group" aria-label="fundo da imagem"')}
<div class="rbtns${canShareFiles ? ' s3' : ''}"><button type="button" class="a" data-act="retroSave">${r.saved === 'um' ? 'salvo' : 'salvar este'}</button><button type="button" class="b" data-act="retroSaveAll">${r.saved === 'todos' ? 'salvos os ' + n : 'salvar os ' + n}</button>${canShareFiles ? `<button type="button" class="c" data-act="retroShare" aria-label="compartilhar este story">${I.share}</button>` : ''}</div>
</div></main>`;
  }

  // ─────────────────────────── tela: primeiro uso

  function vVazio(idx) {
    const n = ui.picked.length;
    const ideas = IDEAS.map((l) => chip(ui.picked.includes(l), l, 'pick', l, 'big')).join('');
    const cta = n === 0 ? 'criar meu hábito' : n === 1 ? 'começar com 1 hábito' : 'começar com ' + n + ' hábitos';
    const hint = n === 0 ? 'ou monte o seu do zero: sim/não, quantidade ou tempo.' : 'entram como todo dia. dá pra ajustar cada um depois, tocando no nome.';
    const arch = S.habits.some((h) => h.archived);
    const kind = installKind();
    // uma linha só, pra não empurrar o botão de começar: os passos ficam na folha de instalar
    const inst = !kind ? '' : `<p class="vzinstall">${{
      inapp: 'dentro ' + inAppName + ' não dá pra instalar. <button type="button" class="ilink" data-act="askInstall">abrir no navegador</button>',
      ios: 'instala antes de começar: o navegador não leva seus dados pro app. <button type="button" class="ilink" data-act="askInstall">como instalar</button>',
      mac: 'instala antes de começar: o navegador não leva seus dados pro app. <button type="button" class="ilink" data-act="askInstall">como instalar</button>',
      prompt: 'dá pra instalar o odia como app. <button type="button" class="ilink" data-act="installNow">instalar</button>',
      android: 'instala o odia: no chrome, menu ⋮ → instalar app.',
      other: 'dá pra instalar o odia como app pelo chrome ou pelo edge.'
    }[kind]}</p>`;
    return `<main class="scr vz" data-k="vazio">
<header class="vzhead"><span class="brand">odia</span><span class="f13 gray">${esc(dateLong(idx.T))}</span></header>
<section class="vzmain">
<svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="28" r="22" style="stroke:var(--out)" stroke-width="1.5"/><g class="orbit"><circle cx="28" cy="6" r="4" fill="currentColor"/></g></svg>
<h1>o dia está<br>em branco.</h1>
<p>escolha uma coisa pra repetir.<br>só uma já é um começo.</p>
</section>
<div class="chips vzideas">${ideas}</div>
<p class="vzhint">${hint}</p>
${arch ? '<p class="vzhint"><a href="#/arquivados" class="gray" style="text-decoration:underline;text-underline-offset:3px">ver hábitos arquivados</a></p>' : ''}
${inst}
<div class="vzcta"><button type="button" class="btn" data-act="vazioGo">${cta}</button></div>
</main>${nav('hoje')}${ui.confirm === 'install' ? installSheet() : ''}`;
  }
  // avisos curtos no topo do hoje: instalar (onde o navegador não leva os dados pro app) ou o backup do mês
  function needBackup(idx) {
    const M = idx.T.slice(0, 7), m1 = M + '-01';
    return S.habits.length > 0 && +idx.T.slice(8) <= 7 && idx.first < m1 && (!S.lastBackup || keyAt(S.lastBackup) < m1) && S.bkSeen !== M;
  }
  function noteBar(idx) {
    const kind = installKind();
    const x = (act) => `<button type="button" class="x flat" data-act="${act}" aria-label="agora não">${svg(14, '0 0 18 18', '<path d="M4 4l10 10M14 4L4 14"/>')}</button>`;
    if (isolated(kind) && S.habits.length && !(S.hideInstall > idx.t)) {
      const txt = kind === 'inapp' ? 'dentro ' + inAppName + ', o que você faz fica preso aqui.' : 'tá no navegador: o app instalado começa do zero.';
      return `<div class="notebar" data-k="nb-inst"><span class="t">${txt}</span><button type="button" class="go" data-act="askInstall">${kind === 'inapp' ? 'como sair' : 'levar'}</button>${x('hideInstall')}</div>`;
    }
    if (needBackup(idx)) return `<div class="notebar" data-k="nb-bk"><span class="t">começo de mês: guarda um backup?</span><button type="button" class="go" data-act="backupDown">baixar</button>${x('bkHide')}</div>`;
    return '';
  }
  function installSheet() {
    const kind = installKind() || 'other', has = S.habits.length > 0, carry = has && (kind === 'ios' || kind === 'mac');
    const steps = carry ? ['baixa um backup aqui.', INSTALL[kind], 'abre o odia instalado e importa o backup em ajustes.'] : [INSTALL[kind]];
    const intro = kind === 'inapp' ? 'dentro ' + inAppName + ' não dá pra instalar, e o que você faz aqui fica preso aqui.' : !has ? 'instalado, ele abre sem internet e guarda tudo neste aparelho.' : isolated(kind) ? 'o app instalado não enxerga o que você fez no navegador. pra levar tudo:' : 'instalado, ele abre sem internet e guarda tudo neste aparelho.';
    return sheet('inst-t', `<h2 id="inst-t">instalar o odia</h2><p>${intro}</p>
<ol class="steps">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<div class="acts">${carry ? '<button type="button" class="btn" data-act="backupDown">baixar backup</button>' : ''}${kind === 'inapp' ? '<button type="button" class="btn line" data-act="copyLink">copiar o link</button>' : ''}${kind === 'prompt' ? '<button type="button" class="btn" data-act="installNow">instalar</button>' : ''}<button type="button" class="btn ghost" data-act="closeSheet">pronto</button></div>`);
  }

  // ─────────────────────────── tela: hoje

  function timeItem(idx, x, k, live, i) {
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
    if (x.failed) tail = 'falhei';
    const pct = Math.min(100, (ms / goal) * 100).toFixed(1);
    const btn = live
      ? `<button type="button" class="play${run ? ' on' : ''}" data-act="toggleRun" data-arg="${h.id}" aria-label="${(run ? 'pausar ' : 'iniciar ') + esc(h.name)}">${run ? '<span class="pulse" aria-hidden="true"></span>' + I.pause : I.play}</button>`
      : `<a href="#/tempo?h=${h.id}&d=${ui.back}" class="plus" aria-label="adicionar tempo em ${esc(h.name)}">+</a>`;
    return `<li class="ti li-in${x.failed ? ' failed' : ''}" data-k="${h.id}" data-hold="${h.id}" style="animation-name:${ui.enter};animation-delay:${i * 45}ms"><div class="ti-row">
<a href="#/editar/${h.id}" class="nm${x.failed ? ' fail' : x.done && !run ? ' done' : ''}"><span class="n">${esc(h.name)}</span><span class="s">${esc(base + ' · ' + tail)}</span></a>
<span class="clock tnum">${run ? clk(ms) : hm(ms)}</span>${btn}</div>
<div class="bar"><span style="width:${pct}%;animation-delay:${i * 45}ms"></span></div></li>`;
  }
  function habSub(idx, x, k) {
    const h = x.h;
    const over = h.type === 'count' ? (x.v || 0) - h.target : 0;
    const pre = h.type === 'count' ? (over > 0 ? 'meta ' + h.target + ' · passou ' + over : 'meta ' + h.target + ' por dia') : '';
    if (x.failed && h.freq !== 'daily') return (pre ? pre + ' · ' : '') + (h.freq === 'weekly' ? h.perWeek + 'x por semana' : daysList(h.days)) + ' · falhei';
    if (h.freq === 'weekly') return (pre ? pre + ' · ' : '') + h.perWeek + 'x por semana · ' + x.weekCount + ' de ' + h.perWeek + ' na semana';
    if (h.freq === 'days') return (pre ? pre + ' · ' : '') + daysList(h.days);
    if (x.failed) return (pre || 'todo dia') + ' · falhei';
    const st = habitStreak(idx, h, k);
    return (pre || 'todo dia') + (st >= 2 ? ' · ' + st + ' dias seguidos' : '');
  }
  function habItem(idx, x, k, i) {
    const h = x.h, v = x.v || 0, isC = h.type === 'count';
    const label = x.failed ? 'desfazer falhei em ' + h.name : isC ? 'somar em ' + h.name + ', ' + v + ' de ' + h.target + (v > h.target ? ', passou a meta' : '') : (x.done ? 'desmarcar ' : 'marcar ') + h.name;
    const inner = x.failed ? I.x : x.done ? I.check : (isC ? (() => { const tx = (v + '/' + h.target).length <= 7 ? v + '/' + h.target : String(v); return `<span class="bump${tx.length > 5 ? ' sm' : ''}" style="animation-name:${v % 2 ? 'odia-bump' : 'odia-bump2'}">${tx}</span>`; })() : '');
    return `<li class="hi li-in${x.failed ? ' failed' : ''}" data-k="${h.id}" data-hold="${h.id}" style="animation-name:${ui.enter};animation-delay:${i * 45}ms"><a href="#/editar/${h.id}" class="nm${x.failed ? ' fail' : x.done ? ' done' : ''}"><span class="n">${esc(h.name)}</span><span class="s">${esc(habSub(idx, x, k))}</span></a><button type="button" class="circ${x.failed ? ' fail' : x.done ? ' on' : ''}" data-act="tap" data-arg="${h.id}" aria-pressed="${x.done}" aria-label="${esc(label)}">${inner}</button></li>`;
  }
  // menu de um hábito de quantidade: a meta é o norte, dá pra passar dela
  function cntSheet(h, k, word) {
    const c = ui.cnt, v = markVal(h, k), add = c.add;
    const state = v >= h.target ? (v > h.target ? 'meta batida, passou ' + (v - h.target) : 'meta batida') : 'faltam ' + (h.target - v);
    return sheet('cnt-t', `<h2 id="cnt-t">${esc(h.name)}</h2><p>${word}: <span class="tnum">${v}</span> de ${h.target} · ${state}. a meta é o norte, dá pra passar dela.</p>
<label class="field cntf">quanto somar<input class="uline tnum" type="number" inputmode="numeric" min="1" max="99999" placeholder="0" value="${add}" data-input="cntAdd" aria-label="quanto somar em ${esc(h.name)}"></label>
<div class="chips cntq"><button type="button" class="chip mid" data-act="cntQuick" data-arg="1">+1</button><button type="button" class="chip mid" data-act="cntQuick" data-arg="5">+5</button><button type="button" class="chip mid" data-act="cntQuick" data-arg="10">+10</button></div>
<div class="acts"><button type="button" class="btn" data-act="cntAddDo" data-arg="${h.id}"${add ? '' : ' disabled'}>${add ? 'somar ' + add : 'somar'}</button></div>
<label class="field cntf cnttot">ou ajustar o total de ${word}<input class="uline tnum" type="number" inputmode="numeric" min="0" max="99999" value="${c.total}" data-input="cntTotal" data-change="cntTotalDone" aria-label="total de ${word} em ${esc(h.name)}"></label>
<div class="acts"><button type="button" class="btn line" data-act="cntSave" data-arg="${h.id}"${c.total === v ? ' disabled' : ''}>${c.total === v ? 'salvar total' : 'salvar total ' + c.total}</button><button type="button" class="btn ghost" data-act="closeSheet">fechar</button></div>`, 'g18');
  }
  function vHoje(idx) {
    const b = ui.back, word = WORD[b];
    const k = addDays(idx.T, -b);
    const sum = daySummary(idx, k);
    // o que ainda dá pra fazer em cima; feitos depois; o que deu errado no fim
    const all = sum.shown.filter((x) => x.h.type === 'time').concat(sum.shown.filter((x) => x.h.type !== 'time'));
    const rank = (x) => (x.failed ? 2 : x.done ? 1 : 0);
    const ordered = all.map((x, i) => [x, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((e) => e[0]);
    const streak = streakLen(idx, k);
    const label = (b ? word + ', ' : '') + dateLong(k);
    const anim = `style="animation-name:${ui.enter}"`;
    let out = `<main class="scr" data-k="hoje">
<header class="top"><span class="brand">odia</span><span class="icons">${storyBtn()}<a href="#/ajustes" class="ib" aria-label="ajustes">${I.sliders}</a></span></header>
${b ? '' : retroCard(idx)}
${b ? '' : noteBar(idx)}
${!b && S.running && !S.running.hid ? `<a href="#/foco" data-tab class="runbanner in"><span class="dot6 live"></span><span class="t"><span class="f14">${esc(runName(S.running))} rodando · <span class="tnum">${clk(idx.t - S.running.start)}</span></span><span class="f13 gray">abrir o foco</span></span></a>` : ''}
${b ? `<div class="pastbar in"><span>editando ${word}</span><button type="button" data-act="today">voltar pra hoje</button></div>` : ''}
<section class="dayhead"><div class="daynav">
<button type="button" class="ib" data-act="dayBack" aria-label="dia anterior"${b >= 2 ? ' disabled' : ''}>${I.left(16)}</button>
<span class="f13 gray enter" ${anim}>${esc(label)}</span>
<button type="button" class="ib" data-act="dayFwd" aria-label="dia seguinte"${b ? '' : ' disabled'}>${I.right(16)}</button>
</div><span class="big64 tnum enter" ${anim}>${hm(dayTotal(idx, k))}</span><span class="f15 gray">focado ${word}</span></section>
<div class="stats"><div class="stat"><b class="tnum">${sum.done}/${sum.due}</b><span>hábitos</span></div>${(idx.pomos.get(k) || 0) ? `<div class="stat"><b class="tnum">${idx.pomos.get(k)}</b><span>pomodoros</span></div>` : `<div class="stat"><b class="tnum">${(idx.byDay.get(k) || []).length}</b><span>sessões</span></div>`}<div class="stat"><b class="tnum">${streak}</b><span>dias seguidos</span></div></div>
<div class="lhead"><h2>hábitos · ${sum.done} de ${sum.due}</h2><a href="#/novo">+ hábito</a></div>
<ul class="list">${ordered.map((x, i) => (x.h.type === 'time' ? timeItem(idx, x, k, !b, i) : habItem(idx, x, k, i))).join('')}</ul>`;
    if (!Object.keys(S.fails).length && ordered.length) out += `<p class="offline fade">deu errado? segure o hábito e marque falhei.</p>`;
    if (sum.off.length) out += `<p class="offline fade">${b ? word + ' foi folga de: ' : 'hoje é folga de: '}${esc(sum.off.map((x) => x.h.name).join(', '))}</p>`;
    if (sum.closed.length) out += `<p class="offline fade">semana fechada: ${esc(sum.closed.map((x) => x.h.name).join(', '))}</p>`;
    out += '</main>' + nav('hoje');
    if (ui.confirm === 'install') return out + installSheet();
    const ch = ui.cnt && hab(ui.cnt.id);
    if (ch) return out + cntSheet(ch, k, word);
    const hh = ui.hold && hab(ui.hold);
    if (hh && ui.adj) {
      const run = S.running && S.running.hid === hh.id && !b;
      const cur = dayMs(idx, hh.id, k);
      out += sheet('adj-t', `<h2 id="adj-t">ajustar tempo</h2><p>${esc(hh.name)} · ${word}. agora tá em ${hm(cur)}${run ? ', contando' : ''}. o total do dia fica:</p>
<div class="fields3 adj"><label class="field">horas<input class="uline tnum" type="number" inputmode="numeric" min="0" max="23" value="${ui.adj.h}" data-input="adjH"></label><label class="field">minutos<input class="uline tnum" type="number" inputmode="numeric" min="0" max="59" value="${ui.adj.m}" data-input="adjM"></label></div>
<div class="acts"><button type="button" class="btn" data-act="adjSave" data-arg="${hh.id}">salvar ${hm((ui.adj.h * 60 + ui.adj.m) * MIN)}</button>${run ? `<button type="button" class="btn line" data-act="discardRun">descartar o que está rodando</button>` : ''}<button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`, 'g18');
    } else if (hh) {
      const x = habitDay(idx, hh, k);
      out += sheet('hold-t', `<h2 id="hold-t">${esc(hh.name)}</h2><p>${x.failed ? 'marcado como falhei ' + word + '.' : 'deu errado ' + word + '? ele vai pro fim da lista e conta como não feito.'}</p>
<div class="acts">${hh.type === 'time' ? `<button type="button" class="btn line" data-act="adjOpen" data-arg="${hh.id}">ajustar tempo de ${word}</button>` : ''}${x.failed ? `<button type="button" class="btn" data-act="unfail" data-arg="${hh.id}">desfazer falhei</button>` : `<button type="button" class="btn" data-act="fail" data-arg="${hh.id}">falhei ${word}</button>`}<button type="button" class="btn ghost" data-act="holdEdit" data-arg="${hh.id}">editar hábito</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
    }
    return out;
  }

  // ─────────────────────────── tela: foco

  function vFoco(idx) {
    const crono = S.settings.foco !== 'pomo';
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
    const jump = ui.lastProg != null && prog < ui.lastProg - 0.0001;
    ui.lastProg = prog;
    const tr = jump ? 'none' : 'transform .5s linear';
    const secs = Math.ceil(left / 1000);
    const tgtName = isOther ? (p.other.trim() || 'outro') : ((hab(tg) || {}).name || '');
    const phaseLabel = isFocus ? 'foco · ' + tgtName : (p.phase === 'short' ? 'pausa curta' : 'pausa longa');
    const status = p.running ? 'termina às ' + hhmm(p.endsAt) : (started ? 'pausado' : (isFocus ? c.focus + ' min de foco' : 'respira'));
    const mainLabel = p.running ? 'pausar' : (started ? 'retomar' : (isFocus ? 'começar foco' : 'começar pausa'));
    let out = `<main class="scr" data-k="foco">
<header class="top"><span class="brand">odia</span>${crono ? '<span class="spacer32"></span>' : `<button type="button" class="ib ib-r" data-act="openPomo" aria-label="ajustes do pomodoro" aria-expanded="${ui.focoSheet}">${I.sliders}</button>`}</header>
${segGroup('c2 sm focomode', [['crono', 'cronômetro'], ['pomo', 'pomodoro']], crono ? 'crono' : 'pomo', 'focoMode', ' role="group" aria-label="tipo de foco"')}`;
    if (crono) return out + vCrono(idx, th, tg, isOther) + `</main>${nav('foco')}`;
    if (S.running && !crono) {
      out += `<button type="button" class="runbanner in" data-act="focoMode" data-arg="crono"><span class="dot6 live"></span><span class="t"><span class="f14">${esc(runName(S.running))} rodando · <span class="tnum">${clk(idx.t - S.running.start)}</span></span><span class="f13 gray">começar o pomodoro pausa ele</span></span></button>`;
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
<circle cx="110" cy="110" r="100" style="stroke:var(--line)" stroke-width="1.5"/>
<circle cx="110" cy="110" r="100" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="${(C * prog).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 110 110)" style="transition:${jump ? 'none' : 'stroke-dasharray .5s linear'}"/>
<g class="fdot" style="transform:rotate(${(360 * prog).toFixed(2)}deg);transition:${tr}"><circle cx="110" cy="10" r="6" fill="currentColor"/></g></svg>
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
<div style="border-top:1px solid var(--line)">
<div class="srow"><span>pausa longa a cada ${c.every} focos</span><span class="pm"><button type="button" class="round" data-act="pomoEvery" data-arg="-1" aria-label="menos focos">−</button><button type="button" class="round" data-act="pomoEvery" data-arg="1" aria-label="mais focos">+</button></span></div>
${tg('autoBreak', 'começar a pausa sozinho')}${tg('autoFocus', 'começar o próximo foco sozinho')}
</div>
<button type="button" class="btn" data-act="closeSheet">pronto</button>`, 'g18');
    }
    return out;
  }

  function vCrono(idx, th, tg, isOther) {
    const p = S.pomo, r = S.running, t = idx.t;
    // rodando: o alvo é o que está rodando; parado: o escolhido nos chips
    const runT = r ? (r.hid || 'outro') : tg;
    const other = r && !r.hid ? r.other : p.other;
    const el = r ? t - r.start : 0;
    const prog = (el % (60 * MIN)) / (60 * MIN);
    const C = 2 * Math.PI * 100;
    const jump = ui.lastProg != null && prog < ui.lastProg - 0.0001;
    ui.lastProg = prog;
    const name = runT === 'outro' ? (other.trim() || 'outro') : ((hab(runT) || {}).name || '');
    const blocked = !r && runT === 'outro' && !p.other.trim();
    const secs = Math.floor(el / 1000);
    const dayOf = r && r.hid ? dayMs(idx, r.hid, idx.T) : 0;
    const sessN = (idx.byDay.get(idx.T) || []).length;
    let out = `<div class="foco-for"><span class="lbl">o foco conta pra</span>
<div class="scrollx" role="group" aria-label="no que é esse foco">${th.map((h) => chip(runT === h.id, h.name, 'cronoTarget', h.id)).join('')}${chip(runT === 'outro', 'outro', 'cronoTarget', 'outro')}</div>`;
    if (runT === 'outro' && !r) {
      const rec = recentOthers();
      out += `<div class="other"><label for="outro" class="sr">no que foi esse tempo</label>
<input id="outro" class="uline" type="text" value="${esc(p.other)}" data-input="pomoOther" placeholder="no que foi? ex: trabalho, academia" maxlength="60" autocomplete="off" enterkeyhint="done">
${rec.length ? `<div class="recent"><span class="f13 gray">recentes:</span>${rec.map((x) => `<button type="button" class="minichip" data-act="pomoRecent" data-arg="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
<span class="f13 gray">se repetir, pode virar hábito.</span></div>`;
    }
    out += `</div>
<div class="ring"><svg width="200" height="200" viewBox="0 0 220 220" fill="none" aria-hidden="true">
<circle cx="110" cy="110" r="100" style="stroke:var(--line)" stroke-width="1.5"/>
<circle cx="110" cy="110" r="100" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="${(C * prog).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 110 110)" style="transition:${jump ? 'none' : 'stroke-dasharray .5s linear'}"/>
<g class="fdot" style="transform:rotate(${(360 * prog).toFixed(2)}deg);transition:${jump ? 'none' : 'transform .5s linear'}"><circle cx="110" cy="10" r="6" fill="currentColor"/></g></svg>
<div class="in" role="timer"><span class="f14">${esc('foco · ' + name)}</span><span class="clock52 tnum">${secs >= 3600 ? Math.floor(secs / 3600) + ':' : ''}${p2(Math.floor(secs / 60) % 60)}:${p2(secs % 60)}</span>
<span class="f13 gray">${r ? (r.hid ? hm(dayOf) + ' hoje em ' + esc(name) : 'desde ' + hhmm(r.start)) : 'conta pra cima'}</span></div></div>
<div class="fbtns${r ? ' two' : ' one'}"><button type="button" class="btn" data-act="cronoMain"${blocked ? ' disabled' : ''}>${r ? 'parar e guardar' : 'começar foco'}</button>
${r ? `<button type="button" class="r56" data-act="askDiscard" aria-label="descartar, não guarda nada">${I.close}</button>` : ''}</div>
<div class="stats c2"><div class="stat"><b class="tnum">${hm(dayTotal(idx, idx.T))}</b><span>focado hoje</span></div><div class="stat"><b class="tnum">${sessN}</b><span>${sessN === 1 ? 'sessão hoje' : 'sessões hoje'}</span></div></div>`;
    if (ui.confirm === 'discard' && r) {
      out += sheet('dis-t', `<h2 id="dis-t">descartar ${hm(Math.max(MIN, el))}?</h2><p>o tempo de ${esc(runName(r))} que tá rodando para e não conta pra nada.</p>
<div class="acts"><button type="button" class="btn" data-act="discardRun">descartar</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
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
      return `<button type="button" class="col${on ? ' on' : ''}" data-k="c${i}" data-act="selDay" data-arg="${k}" aria-pressed="${on}" aria-label="${DFULL[i]}, ${hm(tots[i])}"${future ? ' disabled' : ''}>
<span class="area">${!future && plan[i] ? `<span class="goal" style="bottom:${Math.round((plan[i] / max) * HH)}px"></span>` : ''}${segs.map((g, j) => `<span class="sg" style="height:${Math.max(3, Math.round((g[0] / max) * HH))}px;background:${g[1]};animation-name:${ui.grow};animation-delay:${i * 55 + j * 30}ms"></span>`).join('')}</span>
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
    const sess = list.length ? list.map((s, si) => {
      const h = s.hid && hab(s.hid);
      const shade = h && h.type === 'time' ? (h.color || PAL[0]) : OUT;
      const when = hhmm(s.start) + '–' + (s.live ? 'agora · rodando' : (s.end === startMs(addDays(keyAt(s.start), 1)) ? '00:00' : hhmm(s.end))) + (s.pomoDone ? ' · 1 pomodoro' : '');
      return `<li class="sess li-in" data-k="${s.id}" style="animation-name:${ui.sessEnter};animation-delay:${si * 45}ms"><span class="dot8" style="background:${shade}"></span><span class="m"><span class="n">${esc(sessName(s))}</span><span class="s">${when}</span></span><span class="d tnum">${hm(s.end - s.start)}</span>${s.live ? '' : `<a href="#/sessao/${s.id}" class="e">editar</a>`}</li>`;
    }).join('') : '<li class="sess"><span class="dot8" style="background:var(--line)"></span><span class="m"><span class="n">nenhuma sessão</span><span class="s">dia em branco</span></span></li>';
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
      else if (k < idx.first) fill = 'var(--soft2)';
      else {
        const s = daySummary(idx, k);
        if (!s.due) fill = 'var(--soft2)';
        else if (!s.done) fill = 'var(--h1)';
        else { const r = s.done / s.due; fill = r <= 1 / 3 ? 'var(--h2)' : r <= 2 / 3 ? 'var(--h3)' : 'var(--ink)'; }
      }
      heat += `<span style="background:${fill};animation-delay:${(Math.floor(i / 7) + (i % 7)) * 18}ms"></span>`;
    }
    const legend = th.map((h) => `<span><span class="sw10" style="background:${h.color || PAL[0]}"></span>${esc(h.name)}</span>`).join('');
    const label = cur ? 'esta semana' : ui.weekOff === -1 ? 'semana passada' : 'há ' + -ui.weekOff + ' semanas';
    let runChip = '';
    if (S.running) {
      const rh = { name: runName(S.running) }, c = clk(S.running.hid ? dayMs(idx, S.running.hid, T) : idx.t - S.running.start);
      runChip = `<a href="#/hoje" data-tab class="runchip" aria-label="${esc(rh ? rh.name : '')} rodando, ${c}. abrir o hoje"><span class="dot6 live"></span><span class="t">${esc(rh ? rh.name : '')}</span><span class="tnum">· ${c}</span></a>`;
    }
    return `<main class="scr" data-k="ritmo">
<header class="top"><span class="brand">odia</span><span class="icons">${runChip}${storyBtn()}</span></header>
<div class="weeknav"><button type="button" class="ib ib-l" data-act="weekPrev" aria-label="semana anterior"${ws <= firstWeek ? ' disabled' : ''}>${I.left(18)}</button>
<span class="c"><span class="f15">${label}</span><span class="f13 gray">${dayMon(ws)} – ${dayMon(we)}</span></span>
<button type="button" class="ib ib-r" data-act="weekNext" aria-label="próxima semana"${cur ? ' disabled' : ''}>${I.right(18)}</button></div>
<section class="wtotal"><span class="big52 tnum">${hm(weekAll)}</span><span class="f15 gray">${goalTot ? 'focado na semana · ' + pct + '% das ' + hm(goalTot) + ' planejadas' : 'focado na semana'}</span></section>
<div class="chart">${cols}</div>
<div class="legend">${legend}<span><span class="sw10" style="background:${OUT}"></span>outro</span><span><span class="dash12"></span>planejado no dia</span></div>
<div class="shead"><h2>sessões de ${sel === T ? 'hoje' : sel === idx.Y ? 'ontem' : sel === idx.Y2 ? 'anteontem' : DFULL[dow(sel)]}</h2><a href="#/tempo${sel === idx.Y ? '?d=1' : sel === idx.Y2 ? '?d=2' : ''}">+ tempo</a></div>
<p class="hint">toque num dia do gráfico pra trocar.</p>
<ul class="list">${sess}</ul>
<h2 class="h2s mt36">tempo na semana</h2>
<p class="hint">${th.length ? 'toque no nome pra escolher a cor. as cores só aparecem aqui e no story da semana.' : 'crie um hábito de tempo pra ver a semana aqui.'}</p>
<ul class="list">${goals}</ul>
<h2 class="h2s mt36">tempo fora dos hábitos</h2>
<p class="hint">o que você anotou como "outro" no foco. se repete, talvez já seja um hábito.</p>
<ul class="list">${othHtml}</ul>
<div class="heathead"><h2 class="h2s">hábitos feitos · 20 semanas</h2><span class="lg">menos<i style="background:var(--h1)"></i><i style="background:var(--h2)"></i><i style="background:var(--h3)"></i><i style="background:var(--ink)"></i>mais</span></div>
<div class="heat" role="img" aria-label="hábitos feitos nas últimas 20 semanas, cada quadrado é um dia; quanto mais forte, mais hábitos feitos">${heat}</div>
${retroList(idx)}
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
<form class="form" novalidate>
<div class="namef"><label for="nome">o que você quer repetir</label><input id="nome" class="uline" type="text" value="${esc(f.name)}" data-input="formText" data-f="name" placeholder="ex: ler 20 páginas" maxlength="80" autocomplete="off" enterkeyhint="done"></div>
<fieldset><legend class="lg13">como conta</legend>${segGroup('c3', TYPES, f.type, 'formType')}</fieldset>`;
    if (f.type === 'count') out += `<div class="cnt in"><label class="l"><span class="f13 gray">meta por dia · dá pra passar</span><input class="uline tnum" type="number" inputmode="numeric" min="1" max="9999" value="${f.target}" data-input="formTargetNum" data-change="formTargetDone" aria-label="meta por dia"></label><span class="pm"><button type="button" class="round" data-act="formTarget" data-arg="-1" aria-label="menos">−</button><button type="button" class="round" data-act="formTarget" data-arg="1" aria-label="mais">+</button></span></div>`;
    if (isTime) out += `<fieldset class="in"><legend class="lg13">tempo por dia</legend><div class="hmrow">
<label><input class="uline tnum" type="number" inputmode="numeric" min="0" max="23" value="${f.h}" data-input="formNum" data-change="formNumDone" data-f="h" data-max="23" aria-label="horas">h</label>
<label><input class="uline tnum" type="number" inputmode="numeric" min="0" max="59" value="${f.m}" data-input="formNum" data-change="formNumDone" data-f="m" data-max="59" aria-label="minutos">min</label></div></fieldset>`;
    out += `<fieldset><legend class="lg13">quando</legend>${segGroup('c3', FREQS, f.freq, 'formFreq')}</fieldset>`;
    if (f.freq === 'days') out += `<div class="days7 in">${HD_ORDER.map((i) => `<button type="button" class="${f.days.includes(i) ? 'on' : ''}" data-act="formDay" data-arg="${i}" aria-pressed="${f.days.includes(i)}" aria-label="${DFULL[hd(i)]}">${DS[hd(i)]}</button>`).join('')}</div>`;
    if (f.freq === 'weekly') out += `<div class="cnt in"><span class="f20">${f.perWeek} ${f.perWeek === 1 ? 'vez' : 'vezes'} por semana</span><span class="pm"><button type="button" class="round" data-act="formPer" data-arg="-1" aria-label="menos">−</button><button type="button" class="round" data-act="formPer" data-arg="1" aria-label="mais">+</button></span></div>`;
    if (isTime) out += `<div class="wbox in"><span class="r"><span class="f13 gray">na semana</span><span class="v tnum">${total ? hm(total) : '—'}</span></span><p class="f13 gray lh">${timeRule}</p></div>`;
    out += `</form><div class="foot">${why ? `<p class="why fade" role="status">${why}</p>` : ''}<button type="button" class="btn" data-act="saveHabit"${why ? ' disabled' : ''}>salvar</button></div></main>`;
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
<fieldset style="margin-top:28px"><legend class="lg13">aparência</legend>${segGroup('c3', [['sistema', 'sistema'], ['claro', 'claro'], ['escuro', 'escuro']], S.settings.tema, 'setTema', ' role="group" aria-label="aparência"')}</fieldset>
<fieldset style="margin-top:24px"><legend class="lg13">perguntar "ainda tá aí?" quando um tempo passar de</legend>
<div class="idles">${[[0, 'nunca'], [60, '1h'], [120, '2h'], [180, '3h']].map(([v, l]) => chip(S.settings.idle === v, l, 'setIdle', v)).join('')}</div>
<p class="f13 gray lh" style="margin-top:10px">a pergunta aparece quando você abrir o odia de novo.</p></fieldset>
<div class="rows">
${canWake ? `<div class="srow"><span class="t"><span class="f15">tela acesa no foco</span><span class="f13 gray">com o tempo rodando na aba foco, a tela não apaga</span></span><button type="button" role="switch" class="switch${S.settings.tela ? ' on' : ''}" aria-checked="${S.settings.tela}" aria-label="tela acesa no foco" data-act="setTela"><span></span></button></div>` : ''}
<button type="button" class="rowlink" data-act="pomoFromSettings"><span class="t"><span class="f15">pomodoro</span><span class="f13 gray">tempos e ciclo ficam na aba foco</span></span>${I.chev}</button>
<a href="#/arquivados" class="rowlink"><span class="t"><span class="f15">hábitos arquivados</span><span class="f13 gray">${arch ? (arch === 1 ? '1 guardado com histórico' : arch + ' guardados com histórico') : 'nenhum'}</span></span>${I.chev}</a>
</div>
<section style="margin-top:28px"><h2 class="h2s" style="margin-bottom:6px">seus dados</h2>
<p class="f14 gray lh" style="margin-bottom:4px">ficam só neste aparelho: o odia não se conecta a nada. perdeu o celular, perdeu o histórico.</p>
<p class="f15 lh" style="margin-bottom:12px;color:${b.ink ? 'var(--ink)' : 'var(--gray)'}">${b.txt}</p>
<div class="grid2"><button type="button" class="btn btn48" data-act="backupDown">baixar backup</button><button type="button" class="btn btn48 line" data-act="askImport">importar backup</button></div>
<button type="button" class="wipe" data-act="askWipe">apagar tudo deste aparelho</button></section>
<div class="rows" style="margin-top:24px">
<a class="rowlink" href="${REPO}" target="_blank" rel="noopener"><span class="t"><span class="f15">código aberto</span><span class="f13 gray">${appVersion ? 'odia ' + appVersion + ' · ' : ''}licença gpl-3.0 · dá pra conferir tudo</span></span>${I.chev}</a>
<a class="rowlink" href="${REPO}/issues" target="_blank" rel="noopener"><span class="t"><span class="f15">mandar sugestão</span><span class="f13 gray">as conversas sobre o odia ficam no github</span></span>${I.chev}</a>
</div>
<p class="f14 gray lh" style="margin-top:28px">o odia não manda notificação.<br>a vida não para.</p>
</main>`;
    if (ui.confirm === 'wipe') {
      out += sheet('wipe-t', `<h2 id="wipe-t">apagar tudo?</h2>
<p>hábitos, sessões, marcações e ajustes somem deste aparelho. não dá pra desfazer. se quiser guardar, baixa um backup antes.</p>
<div class="acts"><button type="button" class="btn line" data-act="backupDown">baixar backup antes</button><button type="button" class="btn" data-act="wipe">apagar tudo</button><button type="button" class="btn ghost" data-act="closeSheet">cancelar</button></div>`);
    }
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
    const dl = f.day === idx.T ? 'hoje, ' + DFULL[dow(f.day)] : f.day === idx.Y ? 'ontem, ' + DFULL[dow(f.day)] : f.day === idx.Y2 ? 'anteontem, ' + DFULL[dow(f.day)] : DFULL[dow(f.day)] + ', ' + dayMon(f.day);
    let out = `<main class="scr modal" data-k="sessao-${f.id}">${closeHead('editar sessão', '<button type="button" class="txtbtn" data-act="askDelSess">excluir</button>')}
<section class="durhead in"><span class="f13 gray">${esc(dl)}</span><span class="big52 tnum">${c.dur > 0 ? hm(c.dur) : '0m'}</span></section>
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
    const k = addDays(idx.T, -f.d);
    const c = sessCalc(f, k, idx.T, idx.t);
    return `<main class="scr modal" data-k="tempo">${closeHead('adicionar tempo')}
<section class="durhead in"><span class="big52 tnum">${c.dur > 0 ? hm(c.dur) : '0m'}</span></section>
<fieldset class="mt28"><legend class="lg13">quando começou</legend><div class="chips">${WORD.map((w, i) => chip(f.d === i, w, 'tempoDay', i, 'mid')).join('')}</div></fieldset>
<fieldset class="mt24"><legend class="lg13">contou pra</legend><div class="chips">${targetChips(f)}</div>${otherInput(f)}</fieldset>
<div class="times mt24"><label class="field">começou<input class="uline tnum" type="time" value="${esc(f.start)}" data-input="formText" data-f="start"></label><label class="field">terminou<input class="uline tnum" type="time" value="${esc(f.end)}" data-input="formText" data-f="end"></label></div>
<p class="f13 gray lh mt14">${esc(c.note)}</p>
<p class="f13 gray lh mt6">pra quando esqueceu de dar play. vale pra hoje e os dois dias antes, igual a marcar hábito.</p>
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
    const at = ui.idle.at, el = idx.t - r.start;
    const w = whenLabel(at, idx.T);
    return `<div class="backdrop" aria-hidden="true" style="cursor:default"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="idle-t"><span class="handle"></span>
<h2 id="idle-t" class="h32">ainda tá aí?</h2>
<p class="p16">${esc(r.hid ? runName(r) : (r.other || 'o tempo'))} tá contando há ${hm(el)}. ${w} passou do limite de ${hm(S.settings.idle * MIN)}. se você saiu no meio, dá pra guardar só até ali.</p>
<div class="acts mt12"><button type="button" class="btn" data-act="idleOk">tô aqui, continua</button><button type="button" class="btn line" data-act="idleCut">guardar só até ${hhmm(at)} e parar</button><button type="button" class="btn ghost" data-act="idleAll">guardar ${el >= 60 * MIN ? 'as' : 'os'} ${hm(el)} e parar</button></div></section>`;
  }

  // ─────────────────────────── tela: exportar o dia

  function exportData(idx, k) {
    const sum = daySummary(idx, k);
    const timed = sum.shown.filter((x) => x.h.type === 'time');
    // em minutos inteiros: com um tempo rodando, a prévia só redesenha quando muda o minuto
    const rows = timed.map((x) => ({ name: x.h.name, val: hm(x.ms) + ' / ' + hm(x.h.mins * MIN), pct: Math.min(1, Math.floor(x.ms / MIN) / x.h.mins) }));
    const byName = new Map();
    (idx.byDay.get(k) || []).filter((s) => s.pomo).forEach((s) => { const n = s.hid && hab(s.hid) ? hab(s.hid).name : (s.other || 'outro'); byName.set(n, (byName.get(n) || 0) + s.end - s.start); });
    const word = WORD[clamp(diffDays(k, idx.T), 0, 2)];
    const pomoLine = [...byName.entries()].map(([n, ms]) => n + ' ' + hm(ms)).join(' · ') || 'nenhum pomodoro ' + word;
    const ws = weekStart(k);
    const wh = timeHabits();
    const wg = wh.reduce((s, h) => s + weekGoal(h), 0);
    const wt = wh.reduce((s, h) => s + sumTo(weekArr(idx, h, ws), dow(k) + 1), 0);
    // a sequência termina no dia (se teve hábito feito) ou na véspera
    const streak = streakLen(idx, k), runEnd = sum.done > 0 ? k : addDays(k, -1);
    const inRun = (d) => { const n = diffDays(d, runEnd); return n >= 0 && n < streak; };
    return {
      dateLabel: dateLong(k), dayWord: word,
      total: hm(dayTotal(idx, k)), rows,
      sessN: (idx.byDay.get(k) || []).length, pomoN: idx.pomos.get(k) || 0, pomoMin: hm(idx.pomoMs.get(k) || 0), pomoLine, every: cfg().every,
      habLine: sum.done + '/' + sum.due,
      plus: sum.shown.filter((x) => x.done).map((x) => x.h.name),
      minus: sum.shown.filter((x) => !x.done && !x.weekly).map((x) => x.h.name),
      streak,
      weekPct: wg ? Math.round((wt / wg) * 100) + '%' : '—',
      week: Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i); return { l: DS[i], on: inRun(d), now: d === k }; })
    };
  }
  // dados dos modelos novos (tudo em minutos, pra prévia não redesenhar a cada segundo)
  const minsOf = (ms) => Math.floor(ms / MIN);
  // a semana: barras por dia com as cores dos hábitos de tempo, como no ritmo
  function weekStory(idx, k) {
    const ws = weekStart(k), we = addDays(ws, 6), lim = dow(k);
    const th = weekHabits(idx, ws, we);
    const keys = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    const days = keys.map((kk, i) => {
      const fut = i > lim;
      const plan = fut ? 0 : th.reduce((s, h) => s + (h.freq !== 'weekly' && isDueBase(h, kk) && h.created <= kk && (!h.archived || (h.archivedAt && h.archivedAt > kk)) ? h.mins : 0), 0);
      const segs = fut ? [] : th.map((h) => [minsOf(dayMs(idx, h.id, kk)), h.color || PAL[0]]).concat([[minsOf(dayMs(idx, '~', kk)), '']]).filter((g) => g[0] > 0);
      return { l: DS[i], n: dateOf(kk).getDate(), segs, plan, fut, sel: kk === k };
    });
    let done = 0, goal = 0;
    th.forEach((h) => { done += sumTo(weekArr(idx, h, ws), lim + 1); goal += weekGoal(h); });
    const tot = keys.slice(0, lim + 1).reduce((s, kk) => s + dayTotal(idx, kk), 0);
    const top = Math.max(...days.map((dd) => dd.segs.reduce((a, g) => a + g[0], 0)));
    const max = Math.max(Math.max(...days.map((dd) => dd.plan)) * 1.25, top, 60);
    const other = days.some((dd) => dd.segs.some((g) => !g[1]));
    return {
      label: dayMon(ws) + ' – ' + dayMon(we), total: hm(tot),
      line: goal ? Math.round((done / goal) * 100) + '% das ' + hm(goal) + ' planejadas' : (tot ? 'focado na semana' : 'nenhum tempo focado ainda'),
      days, max,
      legend: th.map((h) => [h.name, h.color || PAL[0]]).concat(other ? [['outro', '']] : [])
    };
  }
  // lista: os hábitos do dia, feitos primeiro
  function listStory(idx, k) {
    const sum = daySummary(idx, k);
    const rank = { ok: 0, no: 1, fail: 2 };
    return sum.shown.filter((x) => x.h.type === 'time').concat(sum.shown.filter((x) => x.h.type !== 'time')).map((x) => {
      const h = x.h;
      let detail = h.type === 'time' ? hm(x.ms) + ' / ' + hm(h.mins * MIN) : h.type === 'count' ? (x.v || 0) + '/' + h.target : x.weekly ? x.weekCount + ' de ' + h.perWeek + ' na semana' : '';
      if (x.failed) detail = 'falhei';
      return { name: h.name, st: x.failed ? 'fail' : x.done ? 'ok' : 'no', detail };
    }).map((r, i) => [r, i]).sort((a, b) => rank[a[0].st] - rank[b[0].st] || a[1] - b[1]).map((e) => e[0]);
  }
  // 24 horas: onde caiu cada sessão no relógio do dia
  function clockStory(idx, k) {
    const d0 = startMs(k), list = idx.byDay.get(k) || [];
    const segs = list.map((s) => { const h = s.hid && hab(s.hid); return [minsOf(s.start - d0), Math.ceil((s.end - d0) / MIN), h && h.type === 'time' ? 1 : 0]; });
    const n = list.length;
    return { segs, now: k === idx.T ? minsOf(idx.t - d0) : null, line: dateLong(k) + (n ? ' · ' + n + (n === 1 ? ' sessão' : ' sessões') : '') };
  }
  // um dia de cada vez: o mês num calendário, com os dias que tiveram hábito feito
  function monthStory(idx, k) {
    const P = periodOf(k.slice(0, 7)), cells = [];
    for (let i = 0; i < dow(P.start); i++) cells.push(null);
    let n = 0;
    for (let kk = P.start; kk <= P.end; kk = addDays(kk, 1)) {
      let v = 2;
      if (kk <= k && kk >= idx.first) { v = daySummary(idx, kk).done > 0 ? 1 : 0; if (v) n++; }
      cells.push({ v, sel: kk === k });
    }
    return { name: MONF[P.M], n, cells };
  }
  // quanto de um hábito foi feito num dia, de 0 a 1 (tempo e quantidade contam pela metade do caminho)
  function habitFrac(x) {
    if (x.done) return 1;
    const h = x.h;
    if (h.type === 'time') return Math.min(1, (x.ms || 0) / (h.mins * MIN));
    if (h.type === 'count') return Math.min(1, (x.v || 0) / h.target);
    return 0;
  }
  // planejado x feito num dia: só o que valia pro dia (os de x por semana ficam de fora)
  function dayPlan(idx, k) {
    const sum = daySummary(idx, k);
    const due = sum.shown.filter((x) => !x.weekly);
    return { due: due.length, frac: due.reduce((a, x) => a + habitFrac(x), 0) };
  }
  // dia perfeito: todo hábito que valia no dia feito, nenhum falhei e tempo focado no dia
  function perfectDay(idx, k) {
    const sum = daySummary(idx, k);
    const due = sum.shown.filter((x) => !x.weekly);
    if (!due.length || dayTotal(idx, k) <= 0) return false;
    return due.every((x) => x.done) && !sum.shown.some((x) => x.failed);
  }
  // review de ontem, pro bom dia
  function morningData(idx) {
    const k = idx.Y, sum = daySummary(idx, k), pl = dayPlan(idx, k);
    const pct = pl.due ? Math.round((pl.frac / pl.due) * 100) : 0;
    const n = idx.pomos.get(k) || 0;
    return {
      todayLabel: dateLong(idx.T), off: !pl.due, pct,
      line: hm(dayTotal(idx, k)) + ' de foco · ' + sum.done + '/' + sum.due + ' hábitos' + (n ? ' · ' + n + (n === 1 ? ' pomodoro' : ' pomodoros') : ''),
      verdict: !pl.due ? 'ontem foi folga.' : pct >= 50 ? 'ontem pocou.' : 'ontem foi paia.'
    };
  }
  function vExportar(idx) {
    const e = ui.exp;
    const perf = perfectDay(idx, addDays(idx.T, -e.back));
    if (isPack(e.tpl) && !perf) e.tpl = 'dia';
    const pack = isPack(e.tpl), night = e.tpl === 'noite', own = night || pack, white = own || e.white;
    const story = e.fmt === 'story', bom = e.tpl === 'bomdia';
    const tplName = PACKS.concat(TPLS).find((x) => x[0] === e.tpl)[1];
    const b = bom ? 0 : e.back;
    return `<main class="scr modal" data-k="exportar">${closeHead('exportar o dia')}
<div class="weeknav" style="margin-top:12px"><button type="button" class="ib ib-l" data-act="expDay" data-arg="1" aria-label="dia anterior"${bom || b >= 2 ? ' disabled' : ''}>${I.left(18)}</button><span class="f15">${bom ? 'review de ontem' : WORD[b]}</span><button type="button" class="ib ib-r" data-act="expDay" data-arg="-1" aria-label="próximo dia"${bom || !b ? ' disabled' : ''}>${I.right(18)}</button></div>
<div class="prevwrap"><div class="prev ${own ? '' : white ? 'dk' : 'lt'}" role="img" aria-label="prévia: ${esc(tplName)}"><canvas id="prevcv" width="428" height="${story ? 761 : 535}" style="height:${story ? 380 : 268}px"></canvas></div></div>
${perf && !bom ? '<p class="hint packhint">dia perfeito. dois packs liberados.</p>' : ''}<div class="scrollx" role="group" aria-label="modelo" style="margin-top:${perf && !bom ? 0 : 16}px">${(perf && !bom ? PACKS : []).map(([v, l]) => chip(e.tpl === v, l, 'expTpl', v, 'pack')).join('')}${TPLS.map(([v, l]) => chip(e.tpl === v, l, 'expTpl', v)).join('')}</div>
<div class="grid2 expopts">${segGroup('c2 sm', [['story', '9:16'], ['post', '4:5']], e.fmt, 'expFmt', ' role="group" aria-label="formato"')}
${segGroup('c2 sm' + (own ? ' dim' : ''), [['w', 'branco', own ? ' disabled' : ''], ['b', 'preto', own ? ' disabled' : '']], white ? 'w' : 'b', 'expColor', ' role="group" aria-label="cor do texto"')}</div>
<div class="foot">${canShareFiles
    ? `<div class="grid2"><button type="button" class="btn" data-act="expSave">${e.saved || 'salvar'}</button><button type="button" class="btn line" data-act="expShare">compartilhar</button></div>`
    : `<button type="button" class="btn" data-act="expSave">${e.saved || 'salvar imagem'}</button>`}</div></main>`;
  }

  // ─────────────────────────── packs do dia perfeito
  // TLGD e mega fashion giga style: cores fortes, cromado, brilho e glitch, no clima do sebastião pelotas gang.
  // os dois têm fundo próprio e não seguem a cor do texto. tudo sorteado a partir da data, então o mesmo dia sai igual.
  function drawPack(ctx, cv, d, o, g) {
    const { w, h, k, pad, iw, cx, fnt, width, fitPx, story } = g;
    let seed = 0;
    for (const ch of d.dateLabel + o.tpl) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const setLS = (v) => { if ('letterSpacing' in ctx) ctx.letterSpacing = v + 'px'; };
    // brilho de quatro pontas
    function star(x, y, r, c, rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.22 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.restore();
    }
    // explosão de pontas (selo)
    function burst(x, y, r, n, c, rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, rr = i % 2 ? r * 0.78 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.restore();
    }
    // etiqueta: caixa colorida com texto, meio torta
    function tag(s, x, y, px, bg, fg, rot, align) {
      ctx.font = fnt(px); setLS(0);
      const tw = ctx.measureText(s).width, ph = px * 0.55, bw = tw + ph * 2, bh = px * 1.7;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
      const x0 = align === 'right' ? -bw : align === 'center' ? -bw / 2 : 0;
      ctx.fillStyle = '#000'; ctx.fillRect(x0 + 1.4, -bh / 2 + 1.4, bw, bh);
      ctx.fillStyle = bg; ctx.fillRect(x0, -bh / 2, bw, bh);
      ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x0 + ph, px * 0.04);
      ctx.restore();
      return bw;
    }
    // texto cromado: esticado (sx, sy), com sombras coloridas deslocadas e contorno
    function chrome(s, x, y, px, sx, sy, op) {
      op = op || {};
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
      if (op.skew) ctx.transform(1, 0, op.skew, 1, 0, 0);
      ctx.font = fnt(px); setLS(op.ls ? op.ls * px : 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      (op.ghosts || []).forEach(([dx, dy, c]) => { ctx.fillStyle = c; ctx.fillText(s, dx / sx, dy / sy); });
      const gr = ctx.createLinearGradient(0, -px * 0.42, 0, px * 0.42);
      (op.stops || [[0, '#ffffff'], [0.42, '#c9c9d6'], [0.5, '#3b3b4a'], [0.56, '#f1f1fb'], [0.8, '#9a9aae'], [1, '#ffffff']]).forEach(([t, c]) => gr.addColorStop(t, c));
      if (op.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = op.stroke / Math.min(sx, sy); ctx.strokeStyle = op.strokeColor || '#000'; ctx.strokeText(s, 0, 0); }
      ctx.fillStyle = op.flat || gr; ctx.fillText(s, 0, 0);
      setLS(0); ctx.restore();
    }
    // glitch: corta faixas horizontais da área e empurra pro lado
    function glitch(y0, y1, n, amp) {
      const tmp = document.createElement('canvas'); tmp.width = cv.width; tmp.height = cv.height;
      tmp.getContext('2d').drawImage(cv, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < n; i++) {
        const sh = (2 + rnd() * 7) * k, sy = (y0 + rnd() * (y1 - y0)) * k, dx = (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * amp) * k;
        ctx.drawImage(tmp, 0, sy, cv.width, sh, dx, sy, cv.width, sh);
      }
      ctx.restore();
    }
    const tot = d.total, habs = d.habLine + ' hábitos', seq = d.streak + (d.streak === 1 ? ' dia seguido' : ' dias seguidos');

    if (o.tpl === 'tlgd') {
      // fundo preto com brilho magenta e ciano nos cantos e uma grade de pontinhos
      ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, w, h);
      [[w * 0.95, h * 0.1, '255,43,214'], [w * 0.05, h * 0.9, '0,229,255']].forEach(([x, y, c]) => {
        const rg = ctx.createRadialGradient(x, y, 0, x, y, w * 0.95);
        rg.addColorStop(0, 'rgba(' + c + ',0.55)'); rg.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let yy = 6; yy < h; yy += 7) for (let xx = 6 + ((yy / 7) % 2) * 3.5; xx < w; xx += 7) ctx.fillRect(xx, yy, 0.6, 0.6);
      // topo: data e a etiqueta do dia perfeito
      ctx.font = fnt(7.5); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; setLS(0);
      ctx.fillText(d.dateLabel, pad, pad + 4);
      tag('dia perfeito', w - pad, pad + 4, 8.5, '#c6ff00', '#000', 0.05, 'right');
      // TLGD gigante, esticado na altura
      const midY = h * (story ? 0.44 : 0.43);
      ctx.font = fnt(60); setLS(-0.02 * 60);
      const nat = ctx.measureText('TLGD').width; setLS(0);
      const sx = (iw + 6) / nat, sy = story ? 3.1 : 1.85;
      chrome('TLGD', cx, midY, 60, sx, sy, { ls: -0.02, stroke: 1.6, ghosts: [[-3.2, 0, '#ff2bd6'], [3.2, 1.5, '#00e5ff'], [0, 4.5, 'rgba(198,255,0,0.55)']] });
      const half = 60 * 0.36 * sy;
      glitch(midY - half, midY + half, story ? 7 : 5, 7);
      // brilhos espalhados em volta da sigla
      for (let i = 0; i < (story ? 9 : 6); i++) {
        const x = pad + rnd() * iw, y = midY + (rnd() - 0.5) * half * 2.6, r = 3 + rnd() * 7;
        star(x, y, r, ['#ffffff', '#c6ff00', '#ff2bd6', '#00e5ff'][i % 4], rnd() * 0.6);
      }
      star(pad + 6, midY - half - 6, 9, '#ffffff', 0.2);
      // embaixo: os números do dia em etiquetas
      const by = h - pad - (story ? 74 : 52);
      tag(tot + ' de foco', pad, by, story ? 11 : 9, '#ff2bd6', '#fff', -0.05);
      tag(habs, pad + (story ? 22 : 30), by + (story ? 24 : 18), story ? 11 : 9, '#00e5ff', '#000', 0.04);
      tag(seq, pad + 6, by + (story ? 48 : 36), story ? 11 : 9, '#ffffff', '#000', -0.025);
      ctx.font = fnt(10); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('odia', w - pad, h - pad);
      ctx.font = fnt(6.5); ctx.globalAlpha = 0.7; ctx.fillText('tá ligado.', w - pad, h - pad - 13); ctx.globalAlpha = 1;
      return;
    }

    // mega fashion giga style: rosa choque, faixas quadriculadas, letreiro empilhado e selo de 100%
    const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#ff2ea6'); bg.addColorStop(0.55, '#b02cff'); bg.addColorStop(1, '#2a0cff');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // raios saindo do meio
    ctx.save(); ctx.translate(cx, h * 0.42); ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 18; i++) { ctx.rotate(Math.PI / 9); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -h); ctx.lineTo(14, -h); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // faixa quadriculada inclinada
    function checker(y, rot) {
      ctx.save(); ctx.translate(cx, y); ctx.rotate(rot);
      const sq = 5, n = Math.ceil((w * 1.4) / sq);
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { ctx.fillStyle = (i + r) % 2 ? '#000' : '#fff'; ctx.fillRect(-w * 0.7 + i * sq, -sq + r * sq, sq, sq); }
      ctx.restore();
    }
    const top = story ? 44 : 30;
    checker(top - 14, -0.06);
    // de baixo pra cima: rodapé, look do dia, e o letreiro ocupa o que sobra
    const look = d.plus.slice(0, story ? 5 : 2), more = d.plus.length - look.length;
    const rowH = story ? 15.5 : 12.5, nRows = look.length + (more > 0 ? 1 : 0);
    const footY = h - pad, lastRow = footY - 34;
    const ly = lastRow - (nRows - 1) * rowH - 15;
    const lines = [
      ['MEGA', 1.0, { stroke: 2.2, ghosts: [[3, 3, '#000']] }],
      ['fashion', 0.58, { flat: '#c6ff00', stroke: 1.6, skew: -0.28, ghosts: [[2.5, 2.5, '#000']] }],
      ['GIGA', 1.0, { stroke: 2.2, ghosts: [[3, 3, '#000']], stops: [[0, '#fff7a8'], [0.45, '#ffd400'], [0.5, '#a86b00'], [0.56, '#fff3a0'], [1, '#ffcc00']] }],
      ['style', 0.58, { flat: '#00f0ff', stroke: 1.6, skew: -0.28, ghosts: [[2.5, 2.5, '#000']] }]
    ].map(([s, f, op]) => { ctx.font = fnt(40); setLS(-1.2); const sx = ((iw - 6) * f) / ctx.measureText(s).width; setLS(0); return { s, f, op, sx, lh: 40 * 0.78 * sx }; });
    const gap = story ? 3 : 1, natH = lines.reduce((a, l) => a + l.lh, 0) + gap * 3;
    const stretch = Math.min(story ? 1.6 : 1.1, (ly - 14 - (top + 6)) / natH);
    let y = top + 6;
    lines.forEach((l, i) => {
      const lh = l.lh * stretch;
      const x = i % 2 ? (i === 1 ? pad + (iw * l.f) / 2 + 4 : w - pad - (iw * l.f) / 2 - 4) : cx;
      l.y = y;
      chrome(l.s, x, y + lh / 2, 40, l.sx, l.sx * stretch, Object.assign({ ls: -0.03 }, l.op));
      y += lh + gap;
    });
    const textEnd = y;
    // selo: o dia fechou 100%, entre o fashion e o GIGA
    const br = story ? 28 : 19, bx = w - pad - br + 4, byy = lines[2].y + 2;
    burst(bx, byy, br, 14, '#ffe600', 0.2);
    ctx.save(); ctx.translate(bx, byy); ctx.rotate(-0.18); ctx.fillStyle = '#000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = fnt(br * 0.56); setLS(-0.04 * br * 0.56); ctx.fillText('100%', 0, -br * 0.1); setLS(0);
    ctx.font = fnt(br * 0.26); ctx.fillText('do dia', 0, br * 0.34); ctx.restore();
    for (let i = 0; i < 7; i++) star(pad + rnd() * iw, top + rnd() * (textEnd - top), 2.5 + rnd() * 5, i % 2 ? '#fff' : '#ffe600', rnd());
    // look do dia: os hábitos feitos
    tag('look do dia', pad, ly, 7.5, '#000', '#fff', -0.04);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    look.forEach((n, i) => {
      const yy = ly + 15 + i * rowH;
      star(pad + 4, yy, 4, '#ffe600', 0);
      ctx.font = fnt(story ? 8.5 : 7.5); setLS(0); ctx.fillStyle = '#fff';
      let t = n; while (t.length > 1 && ctx.measureText(t + '…').width > iw - 16) t = t.slice(0, -1);
      ctx.fillText(t === n ? t : t + '…', pad + 12, yy);
    });
    if (more > 0) { ctx.font = fnt(7); ctx.globalAlpha = 0.8; ctx.fillStyle = '#fff'; ctx.fillText('+ ' + more + (more === 1 ? ' hábito' : ' hábitos') + ' no look', pad + 12, ly + 15 + look.length * rowH); ctx.globalAlpha = 1; }
    // rodapé: números, faixa quadriculada, data e marca
    const foot = tot + ' de foco · ' + habs + ' · ' + seq;
    ctx.font = fnt(fitPx(foot, 7.5, iw)); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(foot, pad, footY - 23);
    checker(footY - 13.5, 0.03);
    ctx.font = fnt(9); ctx.textAlign = 'right'; ctx.fillText('odia', w - pad, footY + 3);
    ctx.font = fnt(6.5); ctx.textAlign = 'left'; ctx.fillText(d.dateLabel, pad, footY + 3);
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
    // quebra um texto em linhas que cabem na largura
    function wrap(str, px, max, lines) {
      ctx.font = fnt(px);
      const words = String(str).split(' '), out = [];
      let cur = '';
      words.forEach((wd) => { const t = cur ? cur + ' ' + wd : wd; if (!cur || ctx.measureText(t).width <= max) cur = t; else { out.push(cur); cur = wd; } });
      if (cur) out.push(cur);
      if (out.length > lines) { const keep = out.slice(0, lines); keep[lines - 1] = fit(out.slice(lines - 1).join(' '), px, max); return keep; }
      return out;
    }
    // diminui a fonte até o texto caber na largura
    const fitPx = (s, px, max, ls) => { while (px > 5 && width(s, px, ls) > max) px -= 0.25; return px; };
    // frase de fechamento com uma linha de números embaixo (o mesmo desenho do tem que querer)
    const closing = (phrase, line) => ({ h: 43.8, draw: (y) => {
      rect(pad, y, iw, 1, faint);
      tx(phrase, pad, y + 11 + 9.6, fitPx(phrase, 16, iw, -0.01), { ls: -0.01 });
      tx(line, pad, y + 11 + 19.2 + 4 + 4.8, Math.max(6.5, fitPx(line, 8, iw)), { alpha: 0.8, max: iw });
    } });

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
      const stats = [d.pomoN ? [String(d.pomoN), 'pomodoros'] : [String(d.sessN), d.sessN === 1 ? 'sessão' : 'sessões'], [d.habLine, 'hábitos'], [d.weekPct, 'da semana'], [d.streak + 'd', 'sequência']];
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
    } else if (o.tpl === 'bomdia') {
      const m = d.morning;
      const vl = wrap(m.verdict, 22, iw - 30, 2);
      const vh = vl.length * 24.2;
      const big = m.off ? '—' : m.pct + '%';
      let bpx = bigA;
      while (bpx > 24 && width(big, bpx, -0.05) + 8 + width('do planejado', 10) > iw) bpx -= 2;
      const ll = wrap(m.line, 8, iw, 2);
      between([
        { h: 36.8, draw: (y) => {
          tx('bom dia.', pad, y + 12, 20, { ls: -0.02 });
          tx(m.todayLabel, pad, y + 24 + 4 + 4.8, 8, { alpha: 0.85, max: iw });
        } },
        { h: 9.6 + 8 + bpx * 0.9 + 8 + 2 + 8 + ll.length * 11, draw: (y) => {
          tx('review de ontem', pad, y + 4.8, 8, { alpha: 0.8 });
          const by = y + 9.6 + 8;
          tx(big, pad, by + bpx * 0.72, bpx, { base: 'alphabetic', ls: -0.05 });
          tx('do planejado', pad + width(big, bpx, -0.05) + 8, by + bpx * 0.72, 10, { base: 'alphabetic', alpha: 0.85 });
          const ry = by + bpx * 0.9 + 8;
          rect(pad, ry, iw, 2, faint);
          rect(pad, ry, iw * Math.min(1, m.pct / 100), 2, ink);
          ll.forEach((l, i) => tx(l, pad, ry + 2 + 8 + 4.8 + i * 11, 8, { alpha: 0.8, max: iw }));
        } },
        { h: vh, draw: (y) => {
          vl.forEach((l, i) => tx(l, pad, y + i * 24.2 + 19, 22, { ls: -0.02, base: 'alphabetic' }));
          tx('odia', w - pad, y + 19, 10, { align: 'right', base: 'alphabetic' });
        } }
      ]);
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
          tx('todo dia conta. até o que faltou.', pad, y + 10, fitPx('todo dia conta. até o que faltou.', 8, iw - 30), { alpha: 0.8, base: 'alphabetic', max: iw - 28 });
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
    } else if (o.tpl === 'semana') {
      // a semana: o único story com as cores que a pessoa escolheu, igual ao gráfico do ritmo
      const W7 = d.wk, chartH = story ? 120 : 70;
      const bpx = fitPx(W7.total, story ? 44 : 34, iw, -0.04);
      const legPx = 7, legRows = [[]];
      let lx = 0;
      W7.legend.forEach(([name, col]) => {
        const nm = fit(name, legPx, iw - 12), iwd = 9 + width(nm, legPx);
        if (lx && lx + iwd > iw) { legRows.push([]); lx = 0; }
        legRows[legRows.length - 1].push([nm, col, lx]);
        lx += iwd + 10;
      });
      const blocks = [
        { h: 12, draw: (y) => { tx('a semana', pad, y + 6, 11); tx(W7.label, w - pad, y + 6, 8, { align: 'right', alpha: 0.85, max: iw - 64 }); } },
        { h: bpx * 0.9 + 6 + 9.6, draw: (y) => {
          tx(W7.total, pad, y + bpx * 0.45, bpx, { ls: -0.04 });
          tx(W7.line, pad, y + bpx * 0.9 + 6 + 4.8, 8, { alpha: 0.8, max: iw });
        } },
        { h: chartH + 16, draw: (y) => {
          const gap = 6, cw = (iw - gap * 6) / 7, bottom = y + chartH, sc = chartH / W7.max;
          rect(pad, bottom + 1, iw, 0.6, faint);
          W7.days.forEach((dd, i) => {
            const x = pad + i * (cw + gap);
            let top = bottom;
            dd.segs.forEach(([m, col]) => {
              const hh = Math.max(1.8, m * sc);
              ctx.fillStyle = col || faint;
              ctx.beginPath();
              if (ctx.roundRect) ctx.roundRect(x, top - hh, cw, Math.max(1, hh - 0.8), 1.6); else ctx.rect(x, top - hh, cw, Math.max(1, hh - 0.8));
              ctx.fill();
              top -= hh;
            });
            if (dd.plan) {
              const py = bottom - dd.plan * sc;
              ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = 0.75; ctx.lineWidth = 0.8; ctx.setLineDash([1.6, 1.6]);
              ctx.beginPath(); ctx.moveTo(x - 1, py); ctx.lineTo(x + cw + 1, py); ctx.stroke(); ctx.restore();
            }
            tx(dd.l + ' ' + dd.n, x + cw / 2, bottom + 10, 6.5, { align: 'center', alpha: dd.sel ? 1 : dd.fut ? 0.35 : 0.7 });
          });
        } }
      ];
      if (W7.legend.length) blocks.push({ h: legRows.length * 11 - 1, draw: (y) => legRows.forEach((row, r) => row.forEach(([nm, col, x0]) => {
        circle(pad + x0 + 2.5, y + r * 11 + 5, 2.5, col || faint);
        tx(nm, pad + x0 + 9, y + r * 11 + 5, legPx, { alpha: 0.85 });
      })) });
      blocks.push({ h: 12, draw: (y) => {
        tx('toda semana conta.', pad, y + 10, 8, { alpha: 0.8, base: 'alphabetic', max: iw - 28 });
        tx('odia', w - pad, y + 10, 10, { align: 'right', base: 'alphabetic' });
      } });
      between(blocks);
    } else if (o.tpl === 'lista') {
      // lista: os hábitos do dia como no hoje, com o círculo de cada um
      const all = d.list, done = all.filter((r) => r.st === 'ok').length;
      const big = String(done), lab = 'de ' + all.length + (all.length === 1 ? ' hábito' : ' hábitos');
      const rowH = 15.4, mid = bigA * 0.9;
      const maxR = Math.max(1, Math.floor((h - 2 * pad - 12 - mid - 43.8 - 36 + (rowH - 10)) / rowH));
      const rows = all.length > maxR ? all.slice(0, maxR - 1).concat([{ name: '+ ' + (all.length - maxR + 1) + ' mais', st: 'more', detail: '' }]) : all;
      const soft = light ? 'rgba(255,255,255,0.55)' : 'rgba(17,17,17,0.45)';
      between([
        { h: 12, draw: (y) => {
          tx('odia', pad, y + 10, 10, { base: 'alphabetic' });
          tx(d.dateLabel, w - pad, y + 10, 8, { align: 'right', base: 'alphabetic', alpha: 0.85, max: iw - 34 });
        } },
        { h: mid, draw: (y) => {
          const bl = y + bigA * 0.78, bw = width(big, bigA, -0.05);
          tx(big, pad, bl, bigA, { base: 'alphabetic', ls: -0.05 });
          tx(lab, pad + bw + 8, bl, Math.max(7, fitPx(lab, 10, iw - bw - 8)), { base: 'alphabetic', alpha: 0.85, max: iw - bw - 8 });
        } },
        { h: rows.length ? rows.length * rowH - (rowH - 10) : 10, draw: (y) => {
          if (!rows.length) { tx('nenhum hábito ' + d.dayWord + '.', pad, y + 5, 9, { alpha: 0.8 }); return; }
          rows.forEach((r, i) => {
            const cy = y + i * rowH + 5, cr = 4.6, x0 = pad + cr;
            if (r.st === 'ok') {
              circle(x0, cy, cr, ink);
              // o visto sai vazado: aparece a foto de baixo
              ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
              ctx.beginPath(); ctx.moveTo(x0 - 2.1, cy + 0.1); ctx.lineTo(x0 - 0.6, cy + 1.6); ctx.lineTo(x0 + 2.2, cy - 1.5); ctx.stroke(); ctx.restore();
            } else if (r.st === 'fail') {
              circle(x0, cy, cr, null, faint, 0.9);
              ctx.save(); ctx.strokeStyle = soft; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(x0 - 1.6, cy - 1.6); ctx.lineTo(x0 + 1.6, cy + 1.6); ctx.moveTo(x0 + 1.6, cy - 1.6); ctx.lineTo(x0 - 1.6, cy + 1.6); ctx.stroke(); ctx.restore();
            } else if (r.st === 'no') circle(x0, cy, cr, null, soft, 0.9);
            const dw = r.detail ? width(r.detail, 7) + 8 : 0, nx = r.st === 'more' ? pad : pad + 2 * cr + 6;
            tx(r.name, nx, cy, 9, { alpha: r.st === 'ok' ? 1 : 0.6, max: w - pad - nx - dw });
            if (r.detail) tx(r.detail, w - pad, cy, 7, { align: 'right', alpha: 0.7 });
          });
        } },
        closing('feito é feito.', d.total + ' de foco ' + d.dayWord + (d.streak >= 2 ? ' · ' + d.streak + ' dias seguidos' : ''))
      ]);
    } else if (o.tpl === 'relogio') {
      // 24 horas: o relógio do dia, com cada sessão no horário em que aconteceu
      const C = d.clock, R = story ? 66 : 48, lw = story ? 5 : 4;
      between([
        { h: 13.2, draw: (y) => tx('o dia tem 24 horas.', cx, y + 6.6, 11, { align: 'center' }) },
        { h: 2 * R + 24, draw: (y) => {
          const ccy = y + 12 + R, ang = (m) => (m / 1440) * Math.PI * 2 - Math.PI / 2;
          circle(cx, ccy, R, null, faint, 1);
          // uma marca por hora; onde tem número (0h, 6h, 12h, 18h), fica só o número
          for (let i = 0; i < 24; i++) {
            if (i % 6 === 0) continue;
            const a = ang(i * 60), r1 = R + 3.5, r2 = R + 5.5;
            ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = 0.35; ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, ccy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, ccy + Math.sin(a) * r2); ctx.stroke(); ctx.restore();
          }
          [[0, '0h'], [6, '6h'], [12, '12h'], [18, '18h']].forEach(([hh, l]) => {
            const a = ang(hh * 60), rl = R + 13;
            tx(l, cx + Math.cos(a) * rl, ccy + Math.sin(a) * rl, 6.5, { align: 'center', alpha: 0.7 });
          });
          C.segs.forEach(([a0, a1, isH]) => {
            ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = isH ? 1 : 0.45; ctx.lineWidth = lw; ctx.lineCap = 'butt';
            ctx.beginPath(); ctx.arc(cx, ccy, R, ang(a0), ang(Math.max(a1, a0 + 4))); ctx.stroke(); ctx.restore();
          });
          if (C.now != null) { const a = ang(C.now); circle(cx + Math.cos(a) * R, ccy + Math.sin(a) * R, 2.2, ink); }
          tx(d.total, cx, ccy - 3, fitPx(d.total, story ? 26 : 20, R * 1.5, -0.03), { align: 'center', ls: -0.03 });
          tx('de foco', cx, ccy + (story ? 14 : 11), 7, { align: 'center', alpha: 0.8 });
        } },
        { h: 9.6, draw: (y) => tx(C.line, cx, y + 4.8, 8, { align: 'center', alpha: 0.85, max: iw }) },
        { h: 12, draw: (y) => tx('odia', cx, y + 6, 10, { align: 'center' }) }
      ]);
    } else if (o.tpl === 'mes') {
      // um dia de cada vez: o mês, com cada dia que teve hábito feito
      const Mo = d.month, rowsN = Math.ceil(Mo.cells.length / 7);
      const cr = story ? 6.4 : 4.8, rowH = story ? 17 : 12.4, big = String(Mo.n);
      const soft = light ? 'rgba(255,255,255,0.45)' : 'rgba(17,17,17,0.35)';
      between([
        { h: 12, draw: (y) => {
          tx('odia', pad, y + 10, 10, { base: 'alphabetic' });
          tx(Mo.name, w - pad, y + 10, 8, { align: 'right', base: 'alphabetic', alpha: 0.85 });
        } },
        { h: bigA * 0.9, draw: (y) => {
          const bl = y + bigA * 0.78, bw = width(big, bigA, -0.05);
          tx(big, pad, bl, bigA, { base: 'alphabetic', ls: -0.05 });
          const lab = Mo.n === 1 ? 'dia com hábito feito' : 'dias com hábito feito';
          tx(lab, pad + bw + 8, bl, Math.max(7, fitPx(lab, 10, iw - bw - 8)), { base: 'alphabetic', alpha: 0.85, max: iw - bw - 8 });
        } },
        { h: 10 + rowsN * rowH, draw: (y) => {
          const cw = iw / 7;
          DS.forEach((l, i) => tx(l, pad + i * cw + cw / 2, y + 4, 6.5, { align: 'center', alpha: 0.6 }));
          Mo.cells.forEach((c, i) => {
            if (!c) return;
            const x = pad + (i % 7) * cw + cw / 2, yy = y + 10 + Math.floor(i / 7) * rowH + rowH / 2;
            if (c.v === 1) circle(x, yy, cr, ink);
            else if (c.v === 0) circle(x, yy, cr, null, soft, 0.9);
            else circle(x, yy, story ? 1.4 : 1.1, faint);
            if (c.sel) circle(x, yy, cr + 2.2, null, ink, 0.8);
          });
        } },
        closing('um dia de cada vez.', d.streak + (d.streak === 1 ? ' dia seguido' : ' dias seguidos') + ' · ' + d.total + ' de foco ' + d.dayWord)
      ]);
    } else if (isPack(o.tpl)) {
      drawPack(ctx, cv, d, o, { w, h, k, pad, iw, cx, fnt, width, fitPx, story });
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
    const d = expDataFor(idx);
    const sig = expSig(d) + cv.width + 'x' + cv.height;
    if (sig === prevSig) return;
    prevSig = sig;
    ensureFont().then(() => {
      drawCard(cv, d, expOpts());
      clearTimeout(fullJob);
      fullJob = setTimeout(() => { makeFull(d).then((b) => { ui.expBlob = { sig: expSig(d), blob: b }; }); }, 150);
    });
  }
  function expDataFor(idx) {
    const tpl = ui.exp.tpl, bom = tpl === 'bomdia';
    const k = bom ? idx.Y : addDays(idx.T, -ui.exp.back);
    const d = exportData(idx, k);
    if (bom) d.morning = morningData(idx);
    if (tpl === 'semana') d.wk = weekStory(idx, k);
    if (tpl === 'lista') d.list = listStory(idx, k);
    if (tpl === 'relogio') d.clock = clockStory(idx, k);
    if (tpl === 'mes') d.month = monthStory(idx, k);
    return d;
  }
  function expFile(t) {
    const idx = buildIndex(t);
    const bom = ui.exp.tpl === 'bomdia';
    const k = bom ? idx.T : addDays(idx.T, -ui.exp.back);
    const d = expDataFor(idx);
    const name = 'odia-' + k + '-' + ui.exp.tpl + '.png';
    const ready = ui.expBlob && ui.expBlob.sig === expSig(d) ? Promise.resolve(ui.expBlob.blob) : ensureFont().then(() => makeFull(d));
    return ready.then((blob) => ({ blob, name }));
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
    download(blob, name);
    return 'downloaded';
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  // salva no aparelho: baixa direto (android, computador) ou mostra a imagem pra tocar e segurar (iphone)
  async function saveImages(blobs, names) {
    if (isIOS) { openSaveView(blobs); return 'view'; }
    for (let i = 0; i < blobs.length; i++) { download(blobs[i], names[i]); if (i < blobs.length - 1) await new Promise((r) => setTimeout(r, 300)); }
    return 'downloaded';
  }
  function openSaveView(blobs) {
    closeSaveView();
    ui.saveView = blobs.map((b) => URL.createObjectURL(b));
    render();
  }
  function closeSaveView() {
    if (ui.saveView) ui.saveView.forEach((u) => URL.revokeObjectURL(u));
    ui.saveView = null;
  }
  function vSaveView() {
    const n = ui.saveView.length;
    return `<div class="saveview" role="dialog" aria-modal="true" aria-labelledby="sv-t"><div class="svhead"><p id="sv-t">${n > 1 ? 'toque e segure cada imagem pra salvar nas fotos.' : 'toque e segure a imagem pra salvar nas fotos.'}</p><button type="button" class="ib" data-act="closeSave" aria-label="fechar">${I.close}</button></div>
<div class="svlist">${ui.saveView.map((u, i) => `<img src="${u}" class="svimg" alt="${n > 1 ? 'story ' + (i + 1) + ' de ' + n : 'imagem do odia'}">`).join('')}</div></div>`;
  }
  async function shareMany(blobs, names) {
    try {
      const files = blobs.map((b, i) => new File([b], names[i], { type: 'image/png' }));
      if (navigator.canShare && navigator.share && navigator.canShare({ files })) {
        await navigator.share({ files });
        return 'shared';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancel';
    }
    for (let i = 0; i < blobs.length; i++) { download(blobs[i], names[i]); await new Promise((r) => setTimeout(r, 300)); }
    return 'downloaded';
  }

  // desenho de um story da retrospectiva (o mesmo pra tela e pro arquivo). ms = quanto da animação de entrada já passou
  const easeO = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function drawSlide(cv, sl, o, ms) {
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height, k = W / 310;
    const dark = o.fundo !== 'branco';
    const ink = dark ? '#ffffff' : '#111111';
    const faint = dark ? 'rgba(255,255,255,0.22)' : 'rgba(17,17,17,0.15)';
    const lv = [faint, dark ? 'rgba(255,255,255,0.4)' : 'rgba(17,17,17,0.35)', dark ? 'rgba(255,255,255,0.7)' : 'rgba(17,17,17,0.65)', ink];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (o.fundo === 'preto' || o.fundo === 'branco') { ctx.fillStyle = o.fundo === 'preto' ? '#000000' : '#ffffff'; ctx.fillRect(0, 0, W, H); }
    const w = 310, h = H / k, pad = 26, iw = w - 2 * pad;
    const at = (delay, dur) => clamp((ms - delay) / dur, 0, 1);
    const A = easeO(at(0, 460));
    ctx.scale(k, k);
    ctx.translate(0, 12 * (1 - A));
    const hasLS = 'letterSpacing' in ctx;
    const fnt = (px) => px + 'px Orbit, system-ui, -apple-system, sans-serif';
    const setLS = (v) => { if (hasLS) ctx.letterSpacing = v + 'px'; };
    function fit(str, px, max) {
      ctx.font = fnt(px);
      if (ctx.measureText(str).width <= max) return str;
      let t = str;
      while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
      return t + '…';
    }
    function tx(str, x, y, px, op) {
      op = op || {};
      ctx.font = fnt(px);
      setLS(op.ls ? op.ls * px : 0);
      ctx.fillStyle = ink;
      ctx.globalAlpha = A * (op.alpha == null ? 1 : op.alpha);
      ctx.textAlign = op.align || 'left';
      ctx.textBaseline = op.base || 'middle';
      ctx.fillText(op.max ? fit(str, px, op.max) : str, x, y);
      ctx.globalAlpha = 1;
      setLS(0);
    }
    const width = (str, px, ls) => { ctx.font = fnt(px); setLS(ls ? ls * px : 0); const v = ctx.measureText(str).width; setLS(0); return v; };
    function wrap(str, px, ls, max) {
      const out = [];
      String(str).split('\n').forEach((para) => {
        let cur = '';
        para.split(' ').forEach((wd) => { const t = cur ? cur + ' ' + wd : wd; if (!cur || width(t, px, ls) <= max) cur = t; else { out.push(cur); cur = wd; } });
        out.push(cur);
      });
      return out;
    }
    // o número grande: diminui até caber em 3 linhas, sem cortar palavra
    function bigText(str, size, lh) {
      let px = size, lines;
      for (;;) {
        lines = wrap(str, px, -0.04, iw);
        if ((lines.length <= 3 && lines.every((l) => width(l, px, -0.04) <= iw)) || px <= 18) break;
        px -= 2;
      }
      return { lines, px, lh: px * lh, h: lines.length * px * lh };
    }
    function textBlock(big, lines, gap, sub) {
      const b = bigText(big, sl.kind === 'abre' || sl.kind === 'fecha' ? 46 : sl.size, sl.kind === 'abre' || sl.kind === 'fecha' ? 1.02 : 1);
      const items = (sub ? [[sub, 21, 0.8]] : []).concat(lines.map((l) => [l, 19.6, 0.85])).map(([t, lh, al]) => ({ ls: wrap(t, 14, 0, iw), lh, al }));
      const hh = b.h + items.reduce((a, it) => a + gap + it.ls.length * it.lh, 0);
      return { h: hh, draw: (y) => {
        b.lines.forEach((l, i) => tx(l, pad, y + i * b.lh + b.lh / 2, b.px, { ls: -0.04 }));
        let yy = y + b.h;
        items.forEach((it) => { yy += gap; it.ls.forEach((l, i) => tx(l, pad, yy + i * it.lh + it.lh / 2, 14, { alpha: it.al })); yy += it.ls.length * it.lh; });
      } };
    }
    function rr(x, y, rw, rh, r, fill, line) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, rw, rh, Math.min(r, rw / 2, rh / 2)); else ctx.rect(x, y, rw, rh);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); }
    }
    function dot(x, y, r, fill, line, alpha, scale) {
      ctx.globalAlpha = A * alpha;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r * (scale == null ? 1 : scale)), 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    const kicker = (t) => ({ h: 15.6, draw: (y) => tx(t, pad, y + 7.8, 13, { alpha: 0.7 }) });
    const foot = { h: 15.6, draw: (y) => { tx(o.periodo, pad, y + 12, 11, { alpha: 0.6, base: 'alphabetic', max: iw - 50 }); tx('odia', w - pad, y + 12, 13, { align: 'right', base: 'alphabetic' }); } };
    const blocks = [];
    if (sl.kind === 'abre') blocks.push(kicker('retrospectiva'), textBlock(sl.big, [], 14, sl.sub), foot);
    else if (sl.kind === 'fecha') blocks.push(kicker('fechou'), textBlock(sl.big, sl.lines, 14), foot);
    else if (sl.kind === 'rank') {
      const rows = sl.rows;
      blocks.push(kicker(sl.kicker), { h: rows.length * 27 + (rows.length - 1) * 16, draw: (y) => rows.forEach((r, i) => {
        const yy = y + i * 43, vw = width(r.val, 15);
        tx(r.name, pad, yy + 9, 15, { max: iw - vw - 8 });
        tx(r.val, w - pad, yy + 9, 15, { align: 'right', alpha: 0.85 });
        ctx.globalAlpha = A;
        rr(pad, yy + 24, iw, 3, 1.5, faint);
        const f = easeO(at(200 + i * 120, 800)) * r.r;
        if (f > 0) rr(pad, yy + 24, iw * f, 3, 1.5, ink);
        ctx.globalAlpha = 1;
      }) }, foot);
    } else {
      blocks.push(kicker(sl.kicker), textBlock(sl.big, sl.lines, 10));
      if (sl.kind === 'dots') {
        const cw = (iw - 72) / 10, rows = Math.ceil(sl.dots.length / 10);
        blocks.push({ h: rows * 20 - 8, draw: (y) => sl.dots.forEach((v, i) => {
          const t = at(i * 25, 300), sc = t < 0.6 ? 0.4 + 0.78 * (t / 0.6) : 1.18 - 0.18 * ((t - 0.6) / 0.4);
          dot(pad + (i % 10) * (cw + 8) + 6, y + Math.floor(i / 10) * 20 + 6, 5.5, v === 1 ? ink : null, v === -1 ? faint : ink, Math.min(1, t / 0.6), sc);
        }) });
      } else if (sl.kind === 'cal') {
        const cw = (iw - 48) / 7, rows = Math.ceil(sl.cal.length / 7);
        blocks.push({ h: 20 + rows * 24 - 8, draw: (y) => {
          DS.forEach((l, i) => tx(l, pad + i * (cw + 8) + cw / 2, y + 6, 10, { align: 'center', alpha: 0.6 }));
          let d = 0;
          sl.cal.forEach((v, i) => {
            if (v == null) return;
            d++;
            const x = pad + (i % 7) * (cw + 8) + cw / 2, yy = y + 20 + Math.floor(i / 7) * 24 + 8;
            dot(x, yy, 7.5, v === 2 ? ink : v === 1 ? faint : null, v === 0 ? faint : null, easeO(at(d * 18, 400)));
          });
        } });
      } else if (sl.kind === 'meses') {
        const cw = (iw - 55) / 12;
        blocks.push({ h: 120, draw: (y) => sl.bars.forEach((b, i) => {
          const x = pad + i * (cw + 5), bh = b.r > 0 ? Math.max(2, b.r * 100) : 0, g = easeO(at(i * 50, 700));
          ctx.globalAlpha = A;
          if (bh * g > 0.2) rr(x, y + 102 - bh * g, cw, bh * g, 3, b.on ? ink : faint);
          ctx.globalAlpha = 1;
          tx(b.l, x + cw / 2, y + 114, 10, { align: 'center', alpha: 0.6 });
        }) });
      } else if (sl.kind === 'heat') {
        const cols = Math.ceil(sl.heat.length / 7);
        if (cols > 26) {
          const cw = (iw - (cols - 1) * 1.2) / cols;
          blocks.push({ h: 31.7, draw: (y) => sl.heat.forEach((v, i) => {
            if (v < 0) return;
            const c = Math.floor(i / 7), r = i % 7;
            ctx.globalAlpha = A * easeO(at(c * 12, 500));
            rr(pad + c * (cw + 1.2), y + r * 4.7, cw, 3.5, 1, lv[v]);
            ctx.globalAlpha = 1;
          }) });
        } else {
          // poucas semanas: quadrados maiores
          const g = 4, s = Math.min(22, (iw - (cols - 1) * g) / cols);
          blocks.push({ h: 7 * s + 6 * g, draw: (y) => sl.heat.forEach((v, i) => {
            if (v < 0) return;
            const c = Math.floor(i / 7), r = i % 7;
            ctx.globalAlpha = A * easeO(at(c * 60 + r * 12, 500));
            rr(pad + c * (s + g), y + r * (s + g), s, s, 3, lv[v]);
            ctx.globalAlpha = 1;
          }) });
        }
      }
      blocks.push(foot);
    }
    const used = blocks.reduce((a, b) => a + b.h, 0);
    const gap = Math.max(8, (h - 2 * pad - used) / Math.max(1, blocks.length - 1));
    let y = pad;
    blocks.forEach((b) => { b.draw(y); y += b.h + gap; });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }
  let retroTimer = 0, retroAnim = 0, retroSig = '', retroLast = { slide: '', cv: null }, retroJob = 0;
  let retroFiles = { sig: '', list: [] };
  const retroOpts = () => ({ fundo: ui.retro.fundo, periodo: periodOf(ui.retro.key).periodo });
  const retroName = (key, i) => 'odia-retro-' + key + '-' + p2(i + 1) + '.png';
  function slideBlob(sl, o) {
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1920;
    drawSlide(cv, sl, o, 1e9);
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }
  function retroSchedule() {
    clearTimeout(retroTimer);
    const r = ui.retro;
    if (ui.route !== 'retro' || r.i >= (r.n || 1) - 1) return;
    retroTimer = setTimeout(() => { if (ui.route === 'retro') { A.retroGo('1'); render(); } }, 6000);
  }
  function drawRetro(idx) {
    const cv = document.getElementById('retrocv');
    if (!cv) return;
    const r = ui.retro;
    const sig = [r.key, r.i, r.flip, r.fundo, rev, cv.width, cv.height].join('|');
    if (sig === retroSig && retroLast.cv === cv) return;
    retroSig = sig;
    const slides = retroSlides(idx, r.key), sl = slides[r.i], o = retroOpts();
    const slideSig = r.key + '|' + r.i + '|' + r.flip;
    const anim = slideSig !== retroLast.slide || retroLast.cv !== cv;
    if (slideSig !== retroLast.slide) retroSchedule();
    retroLast = { slide: slideSig, cv };
    cancelAnimationFrame(retroAnim);
    ensureFont().then(() => {
      if (!anim || reduceMotion()) { drawSlide(cv, sl, o, 1e9); return; }
      const t0 = performance.now();
      const step = () => {
        if (retroLast.slide !== slideSig || retroLast.cv !== cv) return;
        const ms = performance.now() - t0;
        drawSlide(cv, sl, retroOpts(), ms < 1600 ? ms : 1e9);
        if (ms < 1600) retroAnim = requestAnimationFrame(step);
      };
      step();
    });
    // deixa os arquivos prontos, pra salvar na hora do toque
    clearTimeout(retroJob);
    retroJob = setTimeout(() => prepRetroFiles(slides), 400);
  }
  function prepRetroFiles(slides) {
    const r = ui.retro, sig = r.key + '|' + r.fundo + '|' + rev;
    if (retroFiles.sig === sig) return;
    retroFiles = { sig, list: [] };
    const o = retroOpts();
    const order = [r.i].concat(slides.map((_, i) => i).filter((i) => i !== r.i));
    let j = 0;
    const next = () => {
      if (retroFiles.sig !== sig || j >= order.length) return;
      const i = order[j++];
      slideBlob(slides[i], o).then((b) => { if (retroFiles.sig !== sig) return; retroFiles.list[i] = b; setTimeout(next, 30); });
    };
    ensureFont().then(next);
  }
  function retroBlobs(idx, which) {
    const r = ui.retro, sig = r.key + '|' + r.fundo + '|' + rev;
    const slides = retroSlides(idx, r.key), o = retroOpts();
    const want = which === 'all' ? slides.map((_, i) => i) : [r.i];
    const have = retroFiles.sig === sig ? retroFiles.list : [];
    if (want.every((i) => have[i])) return Promise.resolve(want.map((i) => have[i]));
    return ensureFont().then(() => Promise.all(want.map((i) => have[i] || slideBlob(slides[i], o))));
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
    if (d >= 1) return { start: '20:00', end: '20:30' };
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
    const fromBack = ui.route === 'hoje' ? ui.back : 0;
    ui.route = r.route; ui.param = r.param; ui.query = r.query;
    if (r.route !== 'retro') { clearTimeout(retroTimer); cancelAnimationFrame(retroAnim); }
    if (changed) {
      closeSaveView(); ui.hold = null; ui.adj = null; ui.cnt = null;
      ui.formFor = sig; ui.confirm = null; ui.colorEdit = null; ui.enter = 'odia-up'; ui.lastProg = null;
      if (r.route !== 'hoje') ui.back = 0;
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
        const d = clamp(toInt(r.query.get('d')), 0, 2);
        const hq = r.query.get('h');
        const th = timeHabits();
        const target = hq && th.some((h) => h.id === hq) ? hq : (th[0] ? th[0].id : 'outro');
        ui.form = Object.assign({ kind: 'tempo', d, target, other: '' }, defaultTimes(d, t));
      } else if (r.route === 'retro') {
        if (!retroOpen(buildIndex(t), r.param)) { location.replace('#/ritmo'); return; }
        ui.retro = { key: r.param, i: 0, flip: false, fundo: ui.retro.fundo || 'preto', saved: '', n: 1 };
        retroSig = ''; retroLast = { slide: '', cv: null };
        if (!S.seen[r.param]) { S.seen[r.param] = 1; save(); }
      } else if (r.route === 'ajustes') {
        readVersion();
      } else if (r.route === 'exportar') {
        ui.exp.saved = '';
        ui.exp.back = r.query.has('d') ? clamp(toInt(r.query.get('d')), 0, 2) : fromBack;
        ui.expBlob = null;
        prevSig = '';
      }
      window.scrollTo(0, 0);
    }
    render();
  }

  // ─────────────────────────── ações

  const A = {
    back() { back(); },
    closeSheet() { ui.confirm = null; ui.focoSheet = false; ui.hold = null; ui.adj = null; ui.cnt = null; },
    adjOpen(id, el, t) {
      const h = hab(id); if (!h) return;
      const k = addDays(keyAt(t), -ui.back), cur = Math.round(dayMs(buildIndex(t), h.id, k) / MIN);
      ui.hold = id; ui.adj = { h: Math.floor(cur / 60), m: cur % 60 };
    },
    adjH(v) { ui.adj.h = clamp(toInt(v), 0, 23); },
    adjM(v) { ui.adj.m = clamp(toInt(v), 0, 59); },
    adjSave(id, el, t) {
      const h = hab(id); if (!h || !ui.adj) return;
      setDayTime(h, addDays(keyAt(t), -ui.back), (ui.adj.h * 60 + ui.adj.m) * MIN, t);
      ui.hold = null; ui.adj = null; save(); toast('tempo ajustado.');
    },
    askDiscard() { ui.confirm = 'discard'; },
    discardRun() { S.running = null; ui.confirm = null; ui.hold = null; ui.adj = null; save(); toast('descartado. não contou.'); },
    focoMode(v) { if (v === 'crono' || v === 'pomo') { S.settings.foco = v; ui.lastProg = null; save(); } },
    cronoTarget(id, el, t) {
      const r = S.running;
      if (id !== 'outro') S.pomo.target = id; else S.pomo.target = 'outro';
      // trocar o alvo com o relógio rodando: guarda o que já foi e continua no novo
      if (r && id !== 'outro' && r.hid !== id) startRun(id, t);
      save();
    },
    cronoMain(a, el, t) {
      if (S.running) { stopRun(t); save(); return; }
      const tg = pomoTarget();
      if (tg === 'outro') { if (!S.pomo.other.trim()) return; startRun(null, t, S.pomo.other); } else startRun(tg, t);
      ui.lastProg = null; save();
    },
    fail(id, el, t) {
      const h = hab(id); if (!h) return;
      const k = addDays(keyAt(t), -ui.back);
      if (!S.fails[k]) S.fails[k] = {};
      S.fails[k][h.id] = 1;
      if (h.type === 'check') setMark(h, k, 0);
      ui.hold = null; save();
    },
    unfail(id, el, t) {
      const h = hab(id); if (!h) return;
      unfailDay(h, addDays(keyAt(t), -ui.back));
      ui.hold = null; save();
    },
    holdEdit(id) { ui.hold = null; ui.adj = null; go('#/editar/' + id); },
    // hoje
    dayBack() { if (ui.back < 2) { ui.back++; ui.hold = null; setEnter('l'); } },
    dayFwd() { if (ui.back > 0) { ui.back--; setEnter('r'); } },
    today() { if (ui.back) { ui.back = 0; setEnter('r'); } },
    toggleRun(id, el, t) {
      if (S.running && S.running.hid === id) stopRun(t); else startRun(id, t);
      save();
    },
    tap(id, el, t) {
      const h = hab(id); if (!h) return;
      const k = addDays(keyAt(t), -ui.back);
      if (isFailed(h, k)) { unfailDay(h, k); save(); return; }
      const v = markVal(h, k);
      if (h.type === 'count') { ui.cnt = { id, add: '', total: v }; return; }
      setMark(h, k, v ? 0 : 1); save();
    },
    // quantidade: somar, somar rápido e ajustar o total do dia
    cntAdd(v) { const n = toInt(v); ui.cnt.add = n > 0 ? Math.min(n, 99999) : ''; },
    cntTotal(v, el) { ui.cnt.total = clamp(toInt(el.value), 0, 99999); },
    cntTotalDone(v, el) { el.value = ui.cnt.total; },
    cntQuick(n, el, t) {
      const h = ui.cnt && hab(ui.cnt.id); if (!h) return;
      const k = addDays(keyAt(t), -ui.back), nv = Math.min(99999, markVal(h, k) + toInt(n));
      setMark(h, k, nv); ui.cnt.total = nv; ui.cnt.add = ''; save();
    },
    cntAddDo(id, el, t) {
      const h = hab(id), n = ui.cnt && ui.cnt.add; if (!h || !n) return;
      const k = addDays(keyAt(t), -ui.back), nv = Math.min(99999, markVal(h, k) + n);
      setMark(h, k, nv); ui.cnt = null; save(); toast('+' + n + ' · ' + nv + ' de ' + h.target);
    },
    cntSave(id, el, t) {
      const h = hab(id); if (!h || !ui.cnt) return;
      setMark(h, addDays(keyAt(t), -ui.back), ui.cnt.total); ui.cnt = null; save(); toast('total ajustado.');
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
    weekPrev() { ui.weekOff -= 1; ui.sel = null; ui.colorEdit = null; ui.grow = ui.grow === 'odia-grow' ? 'odia-grow2' : 'odia-grow'; },
    weekNext() { ui.weekOff = Math.min(0, ui.weekOff + 1); ui.sel = null; ui.colorEdit = null; ui.grow = ui.grow === 'odia-grow' ? 'odia-grow2' : 'odia-grow'; },
    selDay(k) { if (ui.sel !== k) { ui.sel = k; ui.sessEnter = ui.sessEnter === 'odia-up' ? 'odia-up2' : 'odia-up'; } },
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
    formTarget(d) { ui.form.target = clamp(ui.form.target + toInt(d), 1, 9999); },
    formTargetNum(v, el) { ui.form.target = clamp(toInt(el.value) || 1, 1, 9999); },
    formTargetDone(v, el) { el.value = ui.form.target; },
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
      for (const k of Object.keys(S.fails)) { delete S.fails[k][id]; if (!Object.keys(S.fails[k]).length) delete S.fails[k]; }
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
      const f = ui.form, T = keyAt(t), k = addDays(T, -f.d);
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
    setTema(v) { if (['sistema', 'claro', 'escuro'].includes(v)) { S.settings.tema = v; applyTheme(); save(); } },
    setTela() { S.settings.tela = !S.settings.tela; save(); },
    askWipe() { ui.confirm = 'wipe'; },
    wipe() {
      // apaga o que o odia guardou neste aparelho (o app em si continua instalado)
      try { Object.keys(localStorage).forEach((k) => { if (k === KEY || k.indexOf(KEY + ':') === 0) localStorage.removeItem(k); }); } catch (e) { /* ok */ }
      S = defaults(); rev++;
      ui.confirm = null; ui.idle = null; ui.back = 0; ui.weekOff = 0; ui.sel = null; ui.picked = []; ui.hold = null; ui.adj = null; ui.cnt = null;
      applyTheme();
      toast('tudo apagado deste aparelho.', true);
      go('#/hoje', true);
    },
    askInstall() { ui.confirm = 'install'; },
    hideInstall(a, el, t) { S.hideInstall = t + 7 * 86400000; save(); },
    bkHide(a, el, t) { S.bkSeen = keyAt(t).slice(0, 7); save(); },
    installNow() {
      const ev = installEvt;
      if (!ev) return;
      installEvt = null;
      try { ev.prompt(); } catch (e) { /* ok */ }
      Promise.resolve(ev.userChoice).catch(() => null).then(() => render());
    },
    copyLink() {
      const url = location.href.split('#')[0];
      const ok = () => { toast('link copiado. cola no navegador.', true); render(); };
      const fail = () => { toast(url, true); render(); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(ok, fail); return; } } catch (e) { /* ok */ }
      fail();
    },
    backupDown(a, el, t) {
      const data = JSON.stringify(Object.assign({}, S, { app: 'odia', exportedAt: new Date(t).toISOString() }));
      const blob = new Blob([data], { type: 'application/json' });
      const name = 'odia-backup-' + keyAt(t) + '.json';
      (isIOS ? shareOrDownload(blob, name, 'application/json') : Promise.resolve(download(blob, name)).then(() => 'downloaded')).then((r) => {
        if (r === 'cancel') return;
        S.lastBackup = now(); save(); render();
      });
    },
    askImport() { ui.confirm = 'import'; },
    chooseImport() { const inp = document.getElementById('importfile'); if (inp) { inp.value = ''; inp.click(); } },
    // retrospectiva
    hideRetro(key) { if (key) { S.seen[key] = 1; save(); } },
    retroGo(d) {
      const r = ui.retro, ni = clamp(r.i + toInt(d), 0, Math.max(0, (r.n || 1) - 1));
      if (ni !== r.i) { r.i = ni; r.flip = !r.flip; r.saved = ''; }
    },
    retroFundo(v) { if (['preto', 'branco', 'sem'].includes(v) && ui.retro.fundo !== v) { ui.retro.fundo = v; ui.retro.saved = ''; } },
    retroSave(a, el, t) {
      const r = ui.retro, idx = buildIndex(t), i = r.i, key = r.key;
      clearTimeout(retroTimer);
      retroBlobs(idx, 'one').then((bs) => saveImages(bs, [retroName(key, i)])).then((res) => {
        if (res === 'downloaded' && ui.retro.key === key && ui.retro.i === i) { ui.retro.saved = 'um'; render(); }
      });
    },
    retroSaveAll(a, el, t) {
      const r = ui.retro, idx = buildIndex(t), key = r.key;
      clearTimeout(retroTimer);
      retroBlobs(idx, 'all').then((bs) => saveImages(bs, bs.map((_, i) => retroName(key, i)))).then((res) => {
        if (res === 'downloaded' && ui.retro.key === key) { ui.retro.saved = 'todos'; render(); }
      });
    },
    retroShare(a, el, t) {
      const r = ui.retro, idx = buildIndex(t);
      clearTimeout(retroTimer);
      retroBlobs(idx, 'one').then((bs) => shareOrDownload(bs[0], retroName(r.key, r.i), 'image/png'));
    },
    closeSave() { closeSaveView(); },
    // exportar
    expDay(d) { ui.exp.back = clamp(ui.exp.back + toInt(d), 0, 2); ui.exp.saved = ''; },
    expTpl(v) { ui.exp.tpl = v; ui.exp.saved = ''; },
    expFmt(v) { ui.exp.fmt = v; ui.exp.saved = ''; },
    expColor(v) { if (ui.exp.tpl !== 'noite' && !isPack(ui.exp.tpl)) ui.exp.white = v === 'w'; ui.exp.saved = ''; },
    expSave(a, el, t) {
      expFile(t).then((f) => saveImages([f.blob], [f.name])).then((r) => {
        if (r === 'downloaded') { ui.exp.saved = canShareFiles ? 'salva' : 'imagem salva'; render(); }
      });
    },
    expShare(a, el, t) {
      expFile(t).then((f) => shareOrDownload(f.blob, f.name, 'image/png'));
    }
  };
  function setEnter(dir) { const n = 'odia-' + dir; ui.enter = ui.enter === n ? n + '2' : n; }
  // tema: segue o celular, ou fica fixo em claro/escuro
  const darkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const t = S.settings.tema, el = document.documentElement;
    el.classList.toggle('noite', t === 'escuro');
    el.classList.toggle('claro', t === 'claro');
    const dark = t === 'escuro' || (t === 'sistema' && !!darkMq && darkMq.matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      const forDark = t === 'sistema' ? /dark/.test(m.getAttribute('media') || '') : dark;
      m.setAttribute('content', forDark ? '#000000' : '#ffffff');
    });
    try { if (t === 'sistema') localStorage.removeItem(KEY + ':tema'); else localStorage.setItem(KEY + ':tema', t); } catch (e) { /* ok */ }
  }
  if (darkMq) { if (darkMq.addEventListener) darkMq.addEventListener('change', applyTheme); else if (darkMq.addListener) darkMq.addListener(applyTheme); }
  function unfailDay(h, k) {
    if (!S.fails[k]) return;
    delete S.fails[k][h.id];
    if (!Object.keys(S.fails[k]).length) delete S.fails[k];
  }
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
      } else {
        const key = bc.nodeType === 1 && bc.getAttribute('data-k');
        let m = null;
        if (key) for (let x = ac.nextSibling; x; x = x.nextSibling) if (x.nodeType === 1 && x.nodeName === bc.nodeName && x.getAttribute('data-k') === key) { m = x; break; }
        if (m) { a.insertBefore(m, ac); morphEl(m, bc); }
        else { const an = ac.nextSibling; a.replaceChild(bc, ac); ac = an; }
      }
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
    if (S.running && S.running.hid) { const h = hab(S.running.hid); if (!h || h.archived || h.type !== 'time') S.running = null; }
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
      case 'retro': html = vRetro(idx); break;
      default: html = noHabits ? vVazio(idx) : vHoje(idx);
    }
    if (ui.idle) html += vIdle(idx);
    if (ui.saveView) html += vSaveView();
    if (ui.toast) html += `<div class="toast${ui.toastLow || !['hoje', 'foco', 'ritmo'].includes(ui.route) ? ' low' : ''}" role="status">${esc(ui.toast)}</div>`;
    const tpl = document.createElement('div');
    tpl.innerHTML = html;
    const before = new Map();
    root.querySelectorAll('.list > li[data-hold]').forEach((li) => before.set(li.getAttribute('data-k'), li.getBoundingClientRect().top));
    morphChildren(root, tpl);
    if (before.size && !reduceMotion()) {
      root.querySelectorAll('.list > li[data-hold]').forEach((li) => {
        const y0 = before.get(li.getAttribute('data-k'));
        if (y0 == null || !li.animate) return;
        const d = y0 - li.getBoundingClientRect().top;
        if (Math.abs(d) > 1) li.animate([{ translate: '0 ' + d + 'px' }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
    if (ui.route === 'exportar') drawPreview(idx);
    if (ui.route === 'retro') drawRetro(idx);
    setTitle(t);
    syncWake();
  }

  // título da aba: com um tempo rodando, mostra quanto falta (pomodoro) ou quanto já foi.
  // ajuda quem usa no computador com outra aba na frente. não é notificação: só aparece se olhar.
  let lastTitle = '';
  function setTitle(t) {
    const p = S.pomo, r = S.running;
    let s = 'odia';
    if (p.running && p.phase === 'focus') s = Math.max(1, Math.ceil((p.endsAt - t) / MIN)) + 'm · foco · odia';
    else if (r) s = hm(t - r.start) + ' · ' + runName(r) + ' · odia';
    else if (p.running) s = Math.max(1, Math.ceil((p.endsAt - t) / MIN)) + 'm · pausa · odia';
    if (s !== lastTitle) { lastTitle = s; document.title = s; }
  }

  // tela acesa: na aba foco, com o tempo rodando, a tela não apaga (dá pra desligar em ajustes)
  const canWake = !!(navigator.wakeLock && navigator.wakeLock.request);
  let wakeLock = null, wakeAsk = false, wakeFail = 0;
  const wantWake = () => canWake && S.settings.tela && document.visibilityState === 'visible' && ui.route === 'foco' && !!(S.running || S.pomo.running);
  function syncWake() {
    if (!canWake) return;
    if (wantWake()) {
      if (wakeLock || wakeAsk || now() - wakeFail < 30000) return;
      wakeAsk = true;
      navigator.wakeLock.request('screen').then((l) => {
        wakeAsk = false;
        if (!wantWake()) { l.release().catch(() => {}); return; }
        wakeLock = l;
        l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
      }, () => { wakeAsk = false; wakeFail = now(); });
    } else if (wakeLock) {
      const l = wakeLock;
      wakeLock = null;
      l.release().catch(() => {});
    }
  }

  // a versão que está rodando vem do nome do cache do service worker (odia-v6, odia-v7...)
  let appVersion = '';
  function readVersion() {
    try {
      if (!window.caches || !caches.keys) return;
      caches.keys().then((ks) => {
        const v = ks.map((k) => /^odia-v(\d+)$/.exec(k)).filter(Boolean).map((m) => +m[1]).sort((a, b) => b - a)[0];
        if (v && appVersion !== 'v' + v) { appVersion = 'v' + v; if (ui.route === 'ajustes') render(); }
      }, () => {});
    } catch (e) { /* ok */ }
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
      if (a.hasAttribute('data-tab')) ui.back = 0;
      go(a.getAttribute('href'), a.hasAttribute('data-tab'));
    }
  });
  let holdT = 0, holdXY = null, holdFired = false;
  function openHold(id) { if (hab(id)) { ui.hold = id; render(); } }
  root.addEventListener('pointerdown', (e) => {
    holdFired = false;
    const li = e.target.closest('[data-hold]');
    clearTimeout(holdT);
    if (!li || (e.button && e.button !== 0)) return;
    holdXY = [e.clientX, e.clientY];
    holdT = setTimeout(() => { holdFired = true; openHold(li.getAttribute('data-hold')); }, 480);
  });
  root.addEventListener('pointermove', (e) => { if (holdXY && Math.hypot(e.clientX - holdXY[0], e.clientY - holdXY[1]) > 10) clearTimeout(holdT); });
  ['pointerup', 'pointercancel'].forEach((ev) => root.addEventListener(ev, () => clearTimeout(holdT)));
  window.addEventListener('scroll', () => clearTimeout(holdT), { passive: true });
  root.addEventListener('click', (e) => { if (holdFired) { holdFired = false; e.preventDefault(); e.stopPropagation(); } }, true);
  root.addEventListener('contextmenu', (e) => {
    const li = e.target.closest('[data-hold]');
    if (!li) return;
    e.preventDefault();
    clearTimeout(holdT);
    if (ui.hold !== li.getAttribute('data-hold')) openHold(li.getAttribute('data-hold'));
  });
  root.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el) act(el.dataset.input, el.dataset.arg != null ? el.dataset.arg : el.value, el);
  });
  root.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el) act(el.dataset.change, el.dataset.arg != null ? el.dataset.arg : el.value, el);
  });
  // formulário nunca envia nada (sem onsubmit no html: a política de segurança bloqueia código inline)
  root.addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.saveView) { closeSaveView(); render(); return; }
    if (e.key === 'Escape' && (ui.confirm || ui.focoSheet || ui.hold || ui.cnt)) { ui.confirm = null; ui.focoSheet = false; ui.hold = null; ui.adj = null; ui.cnt = null; render(); return; }
    if (ui.route === 'retro') {
      if (e.key === 'Escape') back();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { act('retroGo', e.key === 'ArrowRight' ? '1' : '-1'); }
    }
    // no computador: espaço começa e pausa o foco (quando nada mais está com o foco do teclado)
    if (ui.route === 'foco' && (e.key === ' ' || e.code === 'Space') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !ui.confirm && !ui.focoSheet && !ui.idle && !ui.saveView) {
      const ae = document.activeElement;
      if (ae && ae !== document.body && ae.closest && ae.closest('input, textarea, select, button, a, [role="switch"], [tabindex]')) return;
      e.preventDefault();
      act(S.settings.foco === 'pomo' ? 'pomoMain' : 'cronoMain');
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.nodeName === 'INPUT' && e.target.type !== 'number') e.target.blur();
    if (e.key === 'Enter' && e.target && e.target.dataset && e.target.dataset.input === 'cntAdd' && ui.cnt) { e.preventDefault(); act('cntAddDo', ui.cnt.id); }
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
      ui.confirm = null; ui.idle = null; ui.back = 0; ui.weekOff = 0; ui.sel = null;
      applyTheme();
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
  // atualização: quando uma versão nova do app chega, ela entra na hora se ninguém tocou na tela ainda;
  // senão, entra na próxima vez que o app voltar pra frente
  let swReg = null, interacted = false, pendingReload = false;
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { interacted = true; }, { capture: true, passive: true }));
  function wake() {
    if (pendingReload) { location.reload(); return; }
    if (swReg) swReg.update().catch(() => {});
    const t = now();
    advancePomo(t);
    checkIdle(t);
    render();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) wake(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { S = load(); rev++; applyTheme(); render(); } });
  window.addEventListener('resize', () => { if (ui.route === 'retro') render(); });

  setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    const t = now();
    const changed = advancePomo(t);
    const live = S.running || S.pomo.running;
    if (changed || keyAt(t) !== lastKey || (live && ['hoje', 'foco', 'ritmo', 'exportar'].includes(ui.route))) render();
  }, 500);
  // o título também anda com a aba escondida (é quando ele serve)
  setInterval(() => {
    if (document.visibilityState !== 'hidden') return;
    const t = now();
    if (S.pomo.running && t >= S.pomo.endsAt) advancePomo(t);
    setTitle(t);
  }, 1000);
  // android e computador: o navegador avisa quando dá pra instalar, e o primeiro uso ganha um botão
  window.addEventListener('beforeinstallprompt', (e) => { installEvt = e; render(); });
  window.addEventListener('appinstalled', () => { installEvt = null; render(); });

  // ─────────────────────────── início

  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#/hoje');
  ui.formFor = '';
  applyTheme();
  checkIdle(now());
  onRoute();
  if (S.habits.length && !TEST) persist();
  if (!TEST && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      if (!interacted) location.reload(); else pendingReload = true;
    });
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').then((r) => { swReg = r; readVersion(); }).catch(() => {}); });
  }

  // só na página de testes: deixa as regras à mão, sem expor nada no app de verdade
  if (TEST) {
    window.__odia = {
      get S() { return S; },
      set(obj) { S = migrate(obj); rev++; ui.idle = null; render(); },
      touch() { rev++; },
      ui, MIN, rev: () => rev,
      buildIndex, daySummary, habitDay, habitStreak, streakLen, dayMs, dayTotal, addSession, splitDays, migrate, defaults, cleanHabit,
      retroSlides, retroStats, exportData, perfectDay, weekStory, listStory, clockStory, monthStory, checkIdle, needBackup, installKind,
      keyAt, addDays, weekStart, dateOf, startMs, render, act
    };
  }

})();
