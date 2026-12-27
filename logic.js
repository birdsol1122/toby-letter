// 규칙 계산만 하는 파일. 화면과 글은 여기 없다.
// letter = [{id, row, col}], S = STORY
const LOGIC = (() => {
  const ROWS = 3, COLS = 10, BAG = 3;
  const strips = S => S.reports.flatMap(r => r.strips.map(s => ({ ...s, report: r.id })));
  const strip = (S, id) => strips(S).find(s => s.id === id);

  // 겹침과 범위 검사 (가방과 편지가 같이 쓴다)
  const cells = (x, y, w, h) => { const out = []; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push(`${x + i},${y + j}`); return out; };
  function fits(placed, x, y, w, h, W, H) {
    if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
    const used = new Set(placed.flatMap(p => cells(p.x, p.y, p.w, p.h)));
    return cells(x, y, w, h).every(c => !used.has(c));
  }

  // 같은 줄에서 바로 옆에 붙은 두 조각 [왼쪽, 오른쪽]
  function neighbours(S, letter) {
    const out = [];
    for (const a of letter) for (const b of letter)
      if (a !== b && a.row === b.row && a.col + strip(S, a.id).len === b.col) out.push([a.id, b.id]);
    return out;
  }
  const combos = (S, letter) => {
    const n = neighbours(S, letter);
    return S.combos.filter(c => n.some(([l, r]) => (l === c.a && r === c.b) || (l === c.b && r === c.a)));
  };
  // 앞뒤가 떨어진 문장. side는 점이 찍히는 쪽
  function dots(S, letter) {
    const n = neighbours(S, letter), has = id => letter.some(l => l.id === id), out = {};
    for (const [a, b] of S.pairs) {
      if (n.some(([l, r]) => l === a && r === b)) continue;
      if (has(a)) out[a] = 'after';
      if (has(b)) out[b] = 'before';
    }
    return out;
  }
  function stats(S, letter) {
    const t = { 발: 0, 눈: 0, 겁: 0 };
    const add = s => { for (const k in s) t[k] += s[k]; };
    letter.forEach(l => add(strip(S, l.id).stat));
    combos(S, letter).forEach(c => add(c.stat));
    return t;
  }

  // 판정 하나의 보정: [{label, v}]
  function mods(S, letter, opt, { useFear = false } = {}) {
    const st = stats(S, letter), key = useFear ? '겁' : opt.stat, out = [{ label: key, v: st[key] }];
    const has = id => letter.some(l => l.id === id);
    for (const id in opt.help || {}) if (has(id)) out.push({ label: `‘${opt.help[id]}’`, v: 1 });
    for (const id in opt.hurt || {}) if (has(id)) out.push({ label: `‘${opt.hurt[id]}’`, v: -1 });
    return out;
  }
  const sum = a => a.reduce((x, y) => x + y, 0);
  const best = dice => { const s = [...dice].sort((a, b) => b - a); return s.slice(0, 2); };
  function chance(bonus, n, count = 2) {
    let ok = 0, all = 0;
    const go = d => { if (d.length === count) { all++; if (sum(best(d)) + bonus >= n) ok++; return; } for (let i = 1; i <= 6; i++) go([...d, i]); };
    go([]);
    return ok / all;
  }
  const flipLowest = dice => { const d = [...dice], i = d.indexOf(Math.min(...d)); d[i] = 7 - d[i]; return d; };

  // 석 달 일정: 면접(있으면) + 무작위 둘 + 마지막 하나
  function schedule(S, place, rnd = Math.random) {
    const own = S.events[place], pool = [...own, ...S.events.any], out = [];
    while (out.length < 2 && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    const iv = S.interviews[place];
    return [...(iv ? [{ ...iv, interview: true }] : []), ...out, S.events.last[place]];
  }

  // 끝맺음. st = {letter, place, bag, sealed(0|1), log:[{ok, sealed, memo}]}
  function ending(S, st) {
    const has = id => st.letter.some(l => l.id === id), d = Object.keys(dots(S, st.letter)).length;
    const lin = has('린');
    const accepted = st.log.filter(e => !e.ok && !e.sealed).length, T = S.titles, M = S.mirror;
    const title = !st.letter.length ? T.noLetter : st.sealed ? T.seal : lin ? T.lin : d >= 3 ? T.manyDots : d === 0 ? T.whole : accepted >= 2 ? T.accept : T.other;
    const lines = [];
    if (!st.letter.length) lines.push(M.noLetter);
    else { lines.push(d ? M.dots : M.whole); lines.push(lin ? M.lin : has('혼자') ? M.asked : M.linHid); }
    if (st.sealed) lines.push(M.seal1); else if (accepted) lines.push(M.seal0);
    const it = ['tags', 'cat', 'helmet', 'ledger', 'bottle'].find(i => st.bag.includes(i));
    if (it) lines.push(M[it]);
    lines.push(M.sign);
    const E = S.letterEnd;
    return { title, mirror: lines.filter(Boolean),
      letter: [E.open, ...st.log.map(e => e.memo), E.place[st.place], E.seals[st.sealed ? 1 : 0], E.close] };
  }
  return { ROWS, COLS, BAG, strips, strip, fits, neighbours, combos, dots, stats, mods, sum, best, chance, flipLowest, schedule, ending };
})();
