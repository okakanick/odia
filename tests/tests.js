/* odia · testes das regras
   cada teste monta um estado do zero, roda as funções do app e confere o resultado.
   pra rodar: sirva a pasta do odia (ex: python3 -m http.server) e abra /tests/ no navegador. */
'use strict';
(function () {
  const O = window.__odia, out = document.getElementById('out'), sum = document.getElementById('sum');
  if (!O) { sum.textContent = 'o app não carregou em modo de teste.'; return; }
  const MIN = O.MIN, HOUR = 60 * MIN;
  const tests = [];
  const test = (name, fn) => tests.push([name, fn]);
  function eq(a, b, what) {
    const x = JSON.stringify(a), y = JSON.stringify(b);
    if (x !== y) throw new Error((what ? what + ': ' : '') + 'esperava ' + y + ', veio ' + x);
  }
  function ok(v, what) { if (!v) throw new Error(what || 'falhou'); }
  const at = (y, m, d, hh, mm) => new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
  const H = (id, o) => Object.assign({ id, name: id, type: 'check', freq: 'daily', created: '2026-11-01' }, o || {});
  const S1 = (hid, a, b) => ({ id: 's' + a, hid, other: '', start: a, end: b, pomo: 0, pomoDone: 0 });
  // carrega um estado novo e devolve o índice do momento "agora"
  function load(o, now) {
    if (now) window.__now = now;
    O.set(Object.assign(O.defaults(), o || {}));
    return O.buildIndex(window.__now);
  }
  // as contas de dias seguidos feitas do jeito mais simples, pra comparar com a versão guardada do app
  function naiveStreak(idx, k) {
    let d = k, n = 0;
    if (O.daySummary(idx, d).done === 0) d = O.addDays(d, -1);
    while (d >= idx.first && O.daySummary(idx, d).done > 0) { n++; d = O.addDays(d, -1); }
    return n;
  }
  function naiveHabit(idx, h, k) {
    let d = k, n = 0;
    if (!O.habitDay(idx, h, d).done) d = O.addDays(d, -1);
    while (d >= h.created) {
      const x = O.habitDay(idx, h, d);
      if (x.off) { d = O.addDays(d, -1); continue; }
      if (!x.done) break;
      n++; d = O.addDays(d, -1);
    }
    return n;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ─────────────────────────── tempo

  test('tempo que passa da meia-noite divide entre os dois dias', () => {
    load({ habits: [H('t', { type: 'time', mins: 60 })] }, at(2026, 12, 8, 12));
    O.addSession({ hid: 't', start: at(2026, 12, 7, 23, 30), end: at(2026, 12, 8, 0, 30) });
    O.touch();
    const idx = O.buildIndex(window.__now);
    eq(O.S.sessions.length, 2, 'sessões guardadas');
    eq(O.dayMs(idx, 't', '2026-12-07'), 30 * MIN, 'segunda');
    eq(O.dayMs(idx, 't', '2026-12-08'), 30 * MIN, 'terça');
  });

  test('timer rodando depois da meia-noite: cada dia fica com o seu pedaço', () => {
    const idx = load({ habits: [H('t', { type: 'time', mins: 60 })], running: { hid: 't', other: '', start: at(2026, 12, 7, 23), ack: 0 } }, at(2026, 12, 8, 1));
    eq(O.dayMs(idx, 't', '2026-12-07'), HOUR, 'segunda');
    eq(O.dayMs(idx, 't', '2026-12-08'), HOUR, 'terça');
  });

  test('hábito de tempo fica feito quando bate o tempo do dia', () => {
    let idx = load({ habits: [H('t', { type: 'time', mins: 60 })], sessions: [S1('t', at(2026, 12, 7, 9), at(2026, 12, 7, 9, 59))] }, at(2026, 12, 7, 12));
    eq(O.habitDay(idx, O.S.habits[0], '2026-12-07').done, false, '59 minutos');
    idx = load({ habits: [H('t', { type: 'time', mins: 60 })], sessions: [S1('t', at(2026, 12, 7, 9), at(2026, 12, 7, 10))] }, at(2026, 12, 7, 12));
    eq(O.habitDay(idx, O.S.habits[0], '2026-12-07').done, true, '60 minutos');
  });

  test('tempo a mais conta pra semana: fechou antes, os dias que faltam ficam feitos', () => {
    const idx = load({ habits: [H('t', { type: 'time', mins: 60 })], sessions: [S1('t', at(2026, 12, 7, 8), at(2026, 12, 7, 15))] }, at(2026, 12, 8, 12));
    const x = O.habitDay(idx, O.S.habits[0], '2026-12-08');
    eq(x.done, true, 'terça sem tempo nenhum');
    eq(x.weekClosed, true, 'semana fechada');
  });

  test('x por semana de tempo: a meta da semana é tempo × vezes', () => {
    const idx = load({ habits: [H('t', { type: 'time', mins: 60, freq: 'weekly', perWeek: 3 })] }, at(2026, 12, 7, 12));
    eq(O.habitDay(idx, O.S.habits[0], '2026-12-07').wg, 3 * HOUR);
  });

  // ─────────────────────────── frequência

  test('x por semana aparece até completar e depois some', () => {
    const idx = load({ habits: [H('w', { freq: 'weekly', perWeek: 2 })], marks: { '2026-12-07': { w: 1 }, '2026-12-08': { w: 1 } } }, at(2026, 12, 9, 12));
    const h = O.S.habits[0];
    eq(O.habitDay(idx, h, '2026-12-08').weekCount, 2, 'terça: 2 de 2');
    const qua = O.habitDay(idx, h, '2026-12-09');
    eq([qua.shown, qua.done, !!qua.closed], [false, true, true], 'quarta');
  });

  test('x por semana que ainda não saiu não conta como falha', () => {
    const idx = load({ habits: [H('w', { name: 'treinar', freq: 'weekly', perWeek: 3 }), H('a', { name: 'ler' })] }, at(2026, 12, 7, 20));
    const d = O.exportData(idx, '2026-12-07');
    eq(d.minus, ['ler'], 'o que faltou no dia');
  });

  test('dia fora da frequência é folga', () => {
    const idx = load({ habits: [H('c', { freq: 'days', days: [0, 2, 4] })] }, at(2026, 12, 8, 12));
    eq(O.habitDay(idx, O.S.habits[0], '2026-12-08').off, true, 'terça');
    eq(!!O.habitDay(idx, O.S.habits[0], '2026-12-09').off, false, 'quarta');
  });

  test('a semana começa no domingo', () => {
    eq(O.weekStart('2026-12-06'), '2026-12-06', 'domingo');
    eq(O.weekStart('2026-12-07'), '2026-12-06', 'segunda');
    eq(O.weekStart('2026-12-12'), '2026-12-06', 'sábado');
  });

  test('dias escolhidos continuam os mesmos (seg, qua, sex)', () => {
    // os dias de um hábito são guardados de segunda (0) a domingo (6), antes e depois da semana começar no domingo
    const idx = load({ habits: [H('c', { freq: 'days', days: [0, 2, 4] })] }, at(2026, 12, 12, 12));
    const h = O.S.habits[0];
    const off = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map((k) => !!O.habitDay(idx, h, k).off);
    eq(off, [true, false, true, false, true, false, true], 'dom a sáb');
  });

  test('x por semana recomeça no domingo', () => {
    const idx = load({ habits: [H('w', { freq: 'weekly', perWeek: 2 })], marks: { '2026-12-03': { w: 1 }, '2026-12-04': { w: 1 } } }, at(2026, 12, 6, 12));
    const h = O.S.habits[0];
    eq(!!O.habitDay(idx, h, '2026-12-05').closed, true, 'sábado: semana completa');
    const dom = O.habitDay(idx, h, '2026-12-06');
    eq([dom.shown, dom.weekCount], [true, 0], 'domingo: semana nova');
  });

  test('falhei conta como não feito', () => {
    const idx = load({ habits: [H('a')], marks: { '2026-12-07': { a: 1 } }, fails: { '2026-12-07': { a: 1 } } }, at(2026, 12, 7, 20));
    const x = O.habitDay(idx, O.S.habits[0], '2026-12-07');
    eq([x.failed, x.done], [true, false]);
  });

  // ─────────────────────────── dias seguidos

  test('dias seguidos: o dia conta se pelo menos 1 hábito foi feito', () => {
    const marks = { '2026-12-01': { a: 1 }, '2026-12-02': { a: 1 }, '2026-12-03': { b: 1 }, '2026-12-04': { a: 1 }, '2026-12-06': { b: 1 }, '2026-12-07': { a: 1 } };
    let idx = load({ habits: [H('a', { created: '2026-11-20' }), H('b', { created: '2026-11-20' })], marks }, at(2026, 12, 8, 12));
    eq(O.streakLen(idx, '2026-12-08'), 2, 'terça ainda sem nada: conta até segunda');
    O.S.marks['2026-12-08'] = { b: 1 }; O.touch();
    idx = O.buildIndex(window.__now);
    eq(O.streakLen(idx, '2026-12-08'), 3, 'depois de marcar a terça');
  });

  test('mudar um dia antigo refaz a conta guardada dos dias seguidos', () => {
    const marks = {};
    for (let d = 1; d <= 9; d++) marks['2026-12-0' + d] = { a: 1 };
    let idx = load({ habits: [H('a', { created: '2026-12-01' })], marks }, at(2026, 12, 10, 12));
    eq(O.streakLen(idx, '2026-12-10'), 9, 'antes');
    eq(O.habitStreak(idx, O.S.habits[0], '2026-12-10'), 9, 'antes, no hábito');
    delete O.S.marks['2026-12-05']; O.touch();
    idx = O.buildIndex(window.__now);
    eq(O.streakLen(idx, '2026-12-10'), 4, 'depois de desmarcar o dia 5');
    eq(O.habitStreak(idx, O.S.habits[0], '2026-12-10'), 4, 'depois, no hábito');
  });

  test('a conta guardada dos dias seguidos bate com a conta feita do zero', () => {
    const R = rng(7);
    const habits = [H('a'), H('b', { type: 'count', target: 3 }), H('c', { freq: 'days', days: [0, 2, 4] }), H('d', { freq: 'weekly', perWeek: 2 }), H('t', { type: 'time', mins: 30 })]
      .map((h) => Object.assign(h, { created: '2026-06-01' }));
    const marks = {}, fails = {}, sessions = [];
    for (let k = '2026-06-01'; k <= '2026-12-20'; k = O.addDays(k, 1)) {
      if (R() < 0.08) continue;
      ['a', 'b', 'c', 'd'].forEach((id) => {
        const r = R();
        if (r < 0.55) (marks[k] = marks[k] || {})[id] = id === 'b' ? 1 + Math.floor(R() * 3) : 1;
        else if (r < 0.62) (fails[k] = fails[k] || {})[id] = 1;
      });
      if (R() < 0.5) { const st = O.startMs(k) + (8 + Math.floor(R() * 10)) * HOUR; sessions.push(S1('t', st, st + (10 + Math.floor(R() * 40)) * MIN)); }
    }
    ['2026-12-10', '2026-12-15', '2026-12-20'].forEach((T) => {
      const idx = load({ habits, marks, fails, sessions }, O.startMs(T) + 15 * HOUR);
      [T, O.addDays(T, -1), O.addDays(T, -2)].forEach((k) => {
        eq(O.streakLen(idx, k), naiveStreak(idx, k), 'dias seguidos em ' + k);
        O.S.habits.filter((h) => h.freq === 'daily').forEach((h) => eq(O.habitStreak(idx, h, k), naiveHabit(idx, h, k), h.id + ' em ' + k));
      });
    });
  });

  // ─────────────────────────── ainda tá aí?

  test('ainda tá aí? aparece quando o tempo passa do limite', () => {
    const start = at(2026, 12, 7, 9);
    load({ habits: [H('t', { type: 'time', mins: 60 })], running: { hid: 't', other: '', start, ack: 0 }, settings: { idle: 120, tema: 'sistema', foco: 'crono', tela: true } }, at(2026, 12, 7, 12));
    O.checkIdle(window.__now);
    ok(O.ui.idle, 'a pergunta não apareceu');
    eq(O.ui.idle.at, start + 2 * HOUR, 'guardar só até');
    O.ui.idle = null;
  });

  // ─────────────────────────── dados

  test('backup: o que sai é o que volta', () => {
    load({
      habits: [H('a'), H('t', { type: 'time', mins: 45, color: '#2f6bff' })],
      marks: { '2026-12-07': { a: 1 } }, fails: { '2026-12-06': { a: 1 } },
      sessions: [S1('t', at(2026, 12, 7, 8), at(2026, 12, 7, 9))],
      settings: { idle: 60, tema: 'escuro', foco: 'pomo', tela: false }
    }, at(2026, 12, 7, 12));
    const back = O.migrate(JSON.parse(JSON.stringify(O.S)));
    ['habits', 'marks', 'fails', 'sessions', 'settings'].forEach((f) => eq(back[f], O.S[f], f));
  });

  test('importar limpa dado estranho em vez de quebrar', () => {
    const o = O.migrate({ habits: [{ id: 'x', type: 'banana', mins: -5, freq: 'nunca', name: '' }], marks: { ontem: { x: 1 }, '2026-12-01': { x: 0 } }, sessions: [{ start: 5, end: 1 }], settings: { idle: 999, tema: 'roxo' } });
    eq([o.habits[0].type, o.habits[0].freq, o.habits[0].name], ['check', 'daily', 'hábito'], 'hábito');
    ok(o.habits[0].mins >= 1, 'minutos');
    eq([o.marks, o.sessions, o.settings.idle, o.settings.tema], [{}, [], 120, 'sistema'], 'resto');
  });

  test('backup do mês: sugere nos 7 primeiros dias, pra quem já usava no mês anterior', () => {
    const habits = [H('a', { created: '2026-11-01' })];
    eq(O.needBackup(load({ habits }, at(2026, 12, 3, 12))), true, 'dia 3, sem backup');
    eq(O.needBackup(load({ habits, lastBackup: at(2026, 12, 2, 9) }, at(2026, 12, 3, 12))), false, 'já guardou em dezembro');
    eq(O.needBackup(load({ habits, bkSeen: '2026-12' }, at(2026, 12, 3, 12))), false, 'dispensou este mês');
    eq(O.needBackup(load({ habits }, at(2026, 12, 8, 12))), false, 'dia 8');
    eq(O.needBackup(load({ habits: [H('a', { created: '2026-12-02' })] }, at(2026, 12, 3, 12))), false, 'começou agora');
  });

  // ─────────────────────────── retrospectiva

  test('retrospectiva do ano de quem começou em dezembro: sem "mês mais forte" e mapa desde o começo', () => {
    const marks = {}, sessions = [];
    for (let d = 3; d <= 31; d++) { const k = '2026-12-' + String(d).padStart(2, '0'); marks[k] = { a: 1 }; sessions.push(S1('t', at(2026, 12, d, 8), at(2026, 12, d, 9))); }
    const idx = load({ habits: [H('a', { created: '2026-12-03' }), H('t', { type: 'time', mins: 30, created: '2026-12-03' })], marks, sessions }, at(2027, 1, 1, 10));
    const slides = O.retroSlides(idx, '2026');
    eq(slides.some((s) => s.kind === 'meses'), false, 'mês mais forte');
    eq(slides.find((s) => s.kind === 'heat').kicker, 'desde 3 de dezembro', 'mapa');
  });

  test('retrospectiva do ano com vários meses mantém o mês mais forte', () => {
    const sessions = [S1('t', at(2026, 3, 10, 8), at(2026, 3, 10, 9)), S1('t', at(2026, 6, 10, 8), at(2026, 6, 10, 11))];
    const idx = load({ habits: [H('t', { type: 'time', mins: 30, created: '2026-03-01' })], sessions, marks: {} }, at(2027, 1, 2, 10));
    const m = O.retroSlides(idx, '2026').find((s) => s.kind === 'meses');
    ok(m, 'faltou o slide do mês mais forte');
    eq(m.big, 'junho', 'o mês mais forte');
  });

  // ─────────────────────────── stories novos

  test('stories novos: semana, lista, 24 horas e mês têm o que desenhar', () => {
    const habits = [H('c', { name: 'meditar' }), H('b', { name: 'ler' }), H('a', { name: 'treinar' }), H('t', { name: 'estudar', type: 'time', mins: 60, color: '#10a35a' })];
    const idx = load({ habits, marks: { '2026-12-08': { a: 1 } }, fails: { '2026-12-08': { c: 1 } }, sessions: [S1('t', at(2026, 12, 8, 8), at(2026, 12, 8, 9))] }, at(2026, 12, 8, 20));
    const w = O.weekStory(idx, '2026-12-08');
    eq(w.days.length, 7, 'dias da semana');
    eq(w.days[2].segs, [[60, '#10a35a']], 'terça no gráfico (domingo é o primeiro)');
    eq(O.listStory(idx, '2026-12-08').map((r) => r.st), ['ok', 'ok', 'no', 'fail'], 'feitos primeiro');
    eq(O.clockStory(idx, '2026-12-08').segs, [[480, 540, 1]], 'sessão das 8h às 9h');
    const m = O.monthStory(idx, '2026-12-08');
    eq(m.cells.length, 2 + 31, 'dezembro começa na terça: dois espaços (dom, seg) antes');
    eq(m.n, 1, 'dias com hábito feito');
  });

  // ─────────────────────────── quantidade: a meta é o norte, dá pra passar dela

  test('quantidade: tocar abre o menu e não soma sozinho', () => {
    load({ habits: [H('p', { type: 'count', target: 50 })] }, at(2026, 12, 7, 12));
    O.act('tap', 'p');
    ok(O.ui.cnt && O.ui.cnt.id === 'p', 'menu aberto');
    eq(O.S.marks, {}, 'nada marcado');
  });

  test('quantidade: soma de 20 em 20, passa da meta e continua contando', () => {
    load({ habits: [H('p', { type: 'count', target: 50 })] }, at(2026, 12, 7, 12));
    const h = O.S.habits[0], k = '2026-12-07';
    O.act('tap', 'p'); O.ui.cnt.add = 20; O.act('cntAddDo', 'p');
    eq(O.S.marks[k].p, 20, 'primeira soma'); eq(O.ui.cnt, null, 'menu fecha');
    O.act('tap', 'p'); O.ui.cnt.add = 30; O.act('cntAddDo', 'p');
    eq(O.S.marks[k].p, 50, 'bateu a meta');
    ok(O.habitDay(O.buildIndex(window.__now), h, k).done, 'feito na meta');
    O.act('tap', 'p'); O.act('cntQuick', '1'); O.act('cntQuick', '10');
    eq(O.S.marks[k].p, 61, 'passou da meta');
    ok(O.habitDay(O.buildIndex(window.__now), h, k).done, 'segue feito acima da meta');
    eq(O.ui.cnt.total, 61, 'total do menu acompanha');
  });

  test('quantidade: ajustar o total pra cima, pra baixo e zerar', () => {
    load({ habits: [H('p', { type: 'count', target: 50 })], marks: { '2026-12-07': { p: 12 } } }, at(2026, 12, 7, 12));
    O.act('tap', 'p'); O.ui.cnt.total = 80; O.act('cntSave', 'p');
    eq(O.S.marks['2026-12-07'].p, 80, 'pra cima');
    O.act('tap', 'p'); O.ui.cnt.total = 7; O.act('cntSave', 'p');
    eq(O.S.marks['2026-12-07'].p, 7, 'pra baixo');
    ok(!O.habitDay(O.buildIndex(window.__now), O.S.habits[0], '2026-12-07').done, 'abaixo da meta não é feito');
    O.act('tap', 'p'); O.ui.cnt.total = 0; O.act('cntSave', 'p');
    eq(O.S.marks, {}, 'zero apaga a marca');
  });

  test('quantidade: dia passado soma no dia certo e falhei ainda desfaz no toque', () => {
    load({ habits: [H('p', { type: 'count', target: 5 })] }, at(2026, 12, 7, 12));
    O.ui.back = 1;
    O.act('tap', 'p'); O.act('cntQuick', '5');
    eq(O.S.marks, { '2026-12-06': { p: 5 } }, 'ontem');
    O.ui.back = 0; O.ui.cnt = null;
    O.S.fails['2026-12-07'] = { p: 1 }; O.touch();
    O.act('tap', 'p');
    eq(O.ui.cnt, null, 'falhei desfaz em vez de abrir o menu');
    eq(O.S.fails, {}, 'falhei desfeito');
  });

  test('quantidade: meta vai até 9999 e valores antigos continuam valendo', () => {
    eq(O.cleanHabit({ id: 'a', type: 'count', target: 500 }).target, 500, '500');
    eq(O.cleanHabit({ id: 'a', type: 'count', target: 99999 }).target, 9999, 'teto');
    eq(O.cleanHabit({ id: 'a', type: 'count', target: 3 }).target, 3, 'antigo');
    eq(O.cleanHabit({ id: 'a', type: 'count', target: 0 }).target, 1, 'mínimo');
  });

  test('retrospectiva: quantidade e sim/não aparecem em "o que você somou"', () => {
    const marks = {};
    for (let d = 1; d <= 30; d++) { const k = '2026-11-' + String(d).padStart(2, '0'); marks[k] = { p: 40 + (d % 3) * 10 }; if (d % 2) marks[k].m = 1; }
    const idx = load({ habits: [H('p', { name: 'páginas', type: 'count', target: 50, created: '2026-11-01' }), H('m', { name: 'meditar', created: '2026-11-01' })], marks }, at(2026, 12, 3, 12));
    const sl = O.retroSlides(idx, '2026-11').find((x) => x.kicker === 'o que você somou');
    ok(sl, 'slide existe');
    let tot = 0; Object.values(marks).forEach((m) => { tot += m.p; });
    eq(sl.rows.map((r) => [r.name, r.val]), [['páginas', tot.toLocaleString('pt-BR')], ['meditar', '15 de 30 dias']], 'linhas');
  });

  test('dia perfeito: tudo feito, nada falhado e tempo focado libera os packs', () => {
    const habits = [H('t', { type: 'time', mins: 60 }), H('c'), H('w', { freq: 'weekly', perWeek: 3 })];
    let idx = load({ habits, marks: { '2026-12-07': { c: 1 } }, sessions: [S1('t', at(2026, 12, 7, 9), at(2026, 12, 7, 10))] }, at(2026, 12, 7, 20));
    ok(O.perfectDay(idx, '2026-12-07'), 'tudo feito (o de x por semana não precisa)');
    idx = load({ habits, marks: { '2026-12-07': { c: 1 } }, sessions: [S1('t', at(2026, 12, 7, 9), at(2026, 12, 7, 9, 40))] }, at(2026, 12, 7, 20));
    ok(!O.perfectDay(idx, '2026-12-07'), 'tempo abaixo da meta');
    idx = load({ habits: [H('c')], marks: { '2026-12-07': { c: 1 } } }, at(2026, 12, 7, 20));
    ok(!O.perfectDay(idx, '2026-12-07'), 'sem nenhum tempo focado');
    idx = load({ habits, marks: { '2026-12-07': { c: 1 } }, fails: { '2026-12-07': { w: 1 } }, sessions: [S1('t', at(2026, 12, 7, 9), at(2026, 12, 7, 10))] }, at(2026, 12, 7, 20));
    ok(!O.perfectDay(idx, '2026-12-07'), 'com um falhei');
  });

  // ─────────────────────────── segurança dos dados

  test('apagar tudo zera o odia e não encosta em mais nada', () => {
    load({ habits: [H('a')], marks: { '2026-12-07': { a: 1 } } }, at(2026, 12, 7, 12));
    O.act('wipe');
    eq(O.S.habits.length, 0, 'hábitos');
    eq(localStorage.getItem('odia'), window.__realBefore, 'dados de verdade');
  });

  test('os testes nunca encostam nos dados de verdade', () => {
    eq(localStorage.getItem('odia'), window.__realBefore);
  });

  // ─────────────────────────── roda

  let pass = 0;
  tests.forEach(([name, fn]) => {
    const li = document.createElement('li');
    try { fn(); pass++; li.textContent = '✓ ' + name; }
    catch (e) {
      li.className = 'no'; li.textContent = '✗ ' + name;
      const s = document.createElement('span'); s.textContent = e && e.message ? e.message : String(e); li.appendChild(s);
    }
    out.appendChild(li);
  });
  try { Object.keys(localStorage).forEach((k) => { if (k.indexOf('odia-teste') === 0) localStorage.removeItem(k); }); } catch (e) { /* ok */ }
  sum.textContent = pass === tests.length ? 'todas as ' + tests.length + ' regras ok.' : (tests.length - pass) + ' de ' + tests.length + ' regras falharam.';
  document.documentElement.dataset.result = pass === tests.length ? 'ok' : 'falhou';
  window.__result = { pass, total: tests.length };
})();
