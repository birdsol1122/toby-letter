// 화면과 조작. 글은 story.js, 규칙 계산은 logic.js에 있다.
(() => {
  const S = STORY, L = LOGIC, $ = q => document.querySelector(q), mid = $('#mid'), right = $('#right');
  const fresh = () => ({ phase: 'place', place: null, letter: [], tab: 0, asked: false, bag: [], used: [], sealed: 0, log: [], days: [], day: 0, t: null });
  let g = fresh(), faceTimer;

  // ── 도우미 ──
  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]);
    e.append(...kids.filter(x => x != null)); return e;
  }
  const btn = (text, onclick, cls = 'btn') => el('button', { className: cls, textContent: text, onclick });
  const p = (text, cls = '') => el('p', { className: cls, textContent: text });
  function say([text, face], stay = false) {
    $('#name').textContent = S.name; $('#say').textContent = text;
    clearTimeout(faceTimer);
    $('#face').style.backgroundImage = `url(img/face-${face}.webp)`;
    $('#who').classList.add('close');
    if (!stay) faceTimer = setTimeout(() => $('#who').classList.remove('close'), 3200);
  }
  function calm(text) { clearTimeout(faceTimer); $('#who').classList.remove('close'); $('#name').textContent = S.name; $('#say').textContent = text; }
  const put = (m, r) => { mid.replaceChildren(...m.filter(Boolean)); right.replaceChildren(...r.filter(Boolean)); };
  ['tired', 'flinch', 'smile', 'ashamed'].forEach(f => new Image().src = `img/face-${f}.webp`);

  // 끌어다 놓기. 움직이지 않고 떼면 누르기로 친다.
  function drag(node, { board, W, H, w, h, look, drop, tap }) {
    node.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } };
    node.onpointerdown = e => {
      if (e.button) return; e.preventDefault();
      const b = board(), box = () => { const r = b.getBoundingClientRect(); return { x: r.left + b.clientLeft, y: r.top + b.clientTop, cw: b.clientWidth / W, ch: b.clientHeight / H }; };
      let ghost, moved = false; const sx = e.clientX, sy = e.clientY, k = box(), gw = w * k.cw, gh = h * k.ch;
      const move = m => {
        if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return;
        if (!moved) { moved = true; ghost = look(); ghost.classList.add('ghost'); ghost.style.width = gw + 'px'; ghost.style.height = gh + 'px'; document.body.append(ghost); b.classList.add('hint'); }
        ghost.style.left = m.clientX - gw / 2 + 'px'; ghost.style.top = m.clientY - gh / 2 + 'px';
      };
      const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); ghost && ghost.remove(); b.classList.remove('hint'); };
      const up = u => {
        stop(); if (!moved) return tap();
        const c = box(); drop(Math.round((u.clientX - gw / 2 - c.x) / c.cw), Math.round((u.clientY - gh / 2 - c.y) / c.ch));
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
    };
  }

  // ── 1. 갈 곳 ──
  function place() {
    put([el('h2', { textContent: '그 녀석의 추천서' }),
      p('용병단이 문을 닫습니다. 당신은 단장이고, 마지막으로 할 일은 단원의 추천서를 쓰는 것입니다.'),
      p('이 땅에서는 이름을 적은 사람이 그 이름을 책임집니다. 죽은 이는 일곱 밤 안에 이름을 적어 묻습니다. 그러지 못하면 뿔이 난다고 합니다.'),
      p('산 이의 추천서도 같습니다. 서명하면, 그가 저지른 일의 절반은 당신 것입니다.')],
    [el('h2', { textContent: '사람 구함' }), ...S.places.map(x => {
      const c = btn('', () => { g.place = x.id; g.phase = 'letter'; render(); say(x.say); }, 'card');
      c.append(el('h3', { textContent: x.name }), el('span', { className: 'small', textContent: x.ad })); return c;
    })]);
  }

  // ── 2. 추천서 ──
  const asPlaced = (skip) => g.letter.filter(l => l.id !== skip).map(l => ({ x: l.col, y: l.row, w: L.strip(S, l.id).len, h: 1 }));
  function stripText(id) {
    const d = L.dots(S, g.letter)[id], s = el('span'), dot = () => el('i', { textContent: '……' });
    if (d === 'before') s.append(dot(), ' '); s.append(L.strip(S, id).text); if (d === 'after') s.append(' ', dot());
    return s;
  }
  function placeStrip(id, col, row) {
    const s = L.strip(S, id);
    col = Math.max(0, Math.min(L.COLS - s.len, col));
    if (row < 0 || row >= L.ROWS || !L.fits(asPlaced(id), col, row, s.len, 1, L.COLS, L.ROWS)) return calm('거기는 자리가 없는데요.');
    const before = L.combos(S, g.letter).map(c => c.name), isNew = !g.letter.some(l => l.id === id);
    g.letter = g.letter.filter(l => l.id !== id).concat({ id, row, col }); letter();
    const made = L.combos(S, g.letter).find(c => !before.includes(c.name));
    if (made) say(made.say); else if (isNew) say(s.say);
  }
  function autoPlace(id) {
    const len = L.strip(S, id).len;
    for (let r = 0; r < L.ROWS; r++) for (let c = 0; c + len <= L.COLS; c++) if (L.fits(asPlaced(id), c, r, len, 1, L.COLS, L.ROWS)) return placeStrip(id, c, r);
    calm('종이가 꽉 찼습니다. 하나 빼셔야겠는데요.');
  }
  function makeStrip(id, placed) {
    const s = L.strip(S, id), inLetter = g.letter.some(l => l.id === id);
    const n = el('div', { className: 'strip' + (!placed && inLetter ? ' used' : ''), tabIndex: 0, role: 'button' }, placed ? stripText(id) : s.text);
    n.dataset.id = id;
    const off = () => { g.letter = g.letter.filter(l => l.id !== id); letter(); };
    drag(n, { board: () => $('#board'), W: L.COLS, H: L.ROWS, w: s.len, h: 1,
      look: () => el('div', { className: 'strip' }, s.text),
      drop: (c, r) => placed && (r < 0 || r >= L.ROWS || c < -2 || c > L.COLS) ? off() : placeStrip(id, c, r),
      tap: () => inLetter ? off() : autoPlace(id) });
    return n;
  }
  function letter() {
    const r = S.reports[g.tab], pl = S.places.find(x => x.id === g.place), cs = L.combos(S, g.letter), joined = new Set(cs.flatMap(c => [c.a, c.b]));
    const tabs = el('div', { className: 'tabs', role: 'tablist' }, ...S.reports.map((x, i) => {
      const b = btn(x.title, () => { g.tab = i; letter(); mid.scrollTop = 0; if (x.id === 'r3' && !g.asked) { g.asked = true; letter(); say(S.request.say); } }, '');
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === g.tab); return b;
    }));
    const board = el('div', { id: 'board' }, ...g.letter.map(l => {
      const n = makeStrip(l.id, true); n.style.gridColumn = `${l.col + 1} / span ${L.strip(S, l.id).len}`; n.style.gridRow = l.row + 1;
      if (joined.has(l.id)) n.classList.add('joined'); return n;
    }));
    put([tabs, el('h2', { textContent: `전투 보고서: ${r.title}` }), el('div', {}, ...r.strips.map(s => makeStrip(s.id, false))), p(r.verdict), p(r.note, 'note small')],
      [el('h2', { textContent: `추천서, ${pl.name} 앞` }),
        g.letter.length ? null : p('보고서에서 문장을 끌어다 놓으세요. 누르기만 해도 옮겨지고, 다시 누르면 빠집니다. 옆에 붙이면 다르게 읽히는 문장이 있습니다.', 'small'),
        board, el('div', { className: 'means', textContent: cs.length ? `다르게 읽힘: ${cs.map(c => c.name).join(', ')}` : '' }),
        g.asked ? p(S.request.note, 'ask small') : null,
        el('div', { className: 'row' },
          Object.assign(btn('편지를 봉한다', () => { g.phase = 'pack'; render(); }), { disabled: !g.letter.length }),
          g.place === 'bakery' ? btn('증명서만 써 준다', () => { g.letter = []; g.phase = 'pack'; render(); }, 'btn line') : null,
          btn('다른 곳으로', () => { g.phase = 'place'; render(); }, 'btn line'))]);
  }

  // ── 3. 가방 ──
  const itemOf = id => S.items.find(i => i.id === id);
  function putItem(id, x, y) {
    const it = itemOf(id), [w0, h0] = it.size, rest = g.bag.filter(b => b.id !== id), was = g.bag.find(b => b.id === id);
    for (const [w, h] of was && was.w !== w0 ? [[h0, w0], [w0, h0]] : [[w0, h0], [h0, w0]])
      if (L.fits(rest, x, y, w, h, L.BAG, L.BAG)) { g.bag = rest.concat({ id, x, y, w, h }); pack(); if (!was) say(it.put); return true; }
    return false;
  }
  function autoItem(id) { for (let y = 0; y < L.BAG; y++) for (let x = 0; x < L.BAG; x++) if (putItem(id, x, y)) return; say([`안 들어갑니다. ${itemOf(id).name}, 이거 넣으려면 뭘 하나 빼야겠는데요.`, 'tired']); }
  function dragItem(n, id) {
    const it = itemOf(id), b = g.bag.find(x => x.id === id), [w, h] = b ? [b.w, b.h] : it.size, off = () => { g.bag = g.bag.filter(x => x.id !== id); pack(); };
    drag(n, { board: () => $('#bag'), W: L.BAG, H: L.BAG, w, h, look: () => { if (!b) say(it.pick); return el('div', { className: 'thing' }, el('img', { src: `img/${id}.webp`, alt: '' })); },
      drop: (x, y) => { if (b && (x < -1 || y < -1 || x > 2 || y > 2)) return off(); if (!putItem(id, Math.max(0, Math.min(3 - w, x)), Math.max(0, Math.min(3 - h, y)))) calm('거기는 안 들어갑니다. 돌려도 안 되네요.'); },
      tap: () => b ? off() : autoItem(id) });
    n.onpointerenter = () => { if (!b && !g.seen?.[id]) { (g.seen ||= {})[id] = 1; say(it.pick); } };
  }
  function pack() {
    const st = L.stats(S, g.letter);
    put([el('h2', { textContent: '토비의 가방' }), p('단장의 물건을 들려 보낼 수 있습니다. 물건은 석 달 동안 한 번씩 토비를 돕습니다.', 'small'),
      el('div', { className: 'items' }, ...S.items.map(i => {
        const n = el('div', { className: 'item' + (g.bag.some(b => b.id === i.id) ? ' used' : ''), tabIndex: 0, role: 'button' }, el('img', { src: `img/${i.id}.webp`, alt: '' }), el('div', {}, el('b', { textContent: i.name }), el('div', { className: 'small', textContent: i.effect })));
        n.dataset.id = i.id; dragItem(n, i.id); return n;
      }))],
    [el('h2', { textContent: g.letter.length ? '봉한 편지에서 토비는' : '증명서 한 장' }),
      el('div', { className: 'stats' }, ...Object.entries(st).map(([k, v]) => el('span', { textContent: `${k} ${v}` }))),
      p('발은 빠르게 움직이는 일, 눈은 살피는 일, 겁은 위험을 알아채고 버티는 일에 쓰입니다.', 'small'),
      el('div', { id: 'bag' }, ...g.bag.map(b => {
        const n = el('div', { className: 'thing', tabIndex: 0, role: 'button', title: '누르면 빠집니다' }, el('img', { src: `img/${b.id}.webp`, alt: itemOf(b.id).name }));
        n.style.gridArea = `${b.y + 1} / ${b.x + 1} / span ${b.h} / span ${b.w}`; n.dataset.bag = b.id; dragItem(n, b.id); return n;
      })),
      el('div', { className: 'row', style: 'margin-top:1em' }, btn('토비를 보낸다', () => { g.phase = 'trial'; g.days = L.schedule(S, g.place); g.day = 0; startDay(); }),
        btn('편지를 다시 뜯는다', () => { g.phase = 'letter'; render(); }, 'btn line'))]);
  }

  // ── 4. 석 달 ──
  const can = id => g.bag.some(b => b.id === id) && !g.used.includes(id);
  const narrow = () => matchMedia('(max-width:900px),(max-height:500px)').matches;
  function startDay() { document.body.dataset.phase = 'trial'; scrollTo(0, 0); g.t = { step: 'choose', pre: [] }; calm(g.day ? `단장님, 급하게 여쭙니다. 어떻게 할까요?` : `다녀오겠습니다. 아니, 가는 거니까 다녀오는 건 아니네요.`); trial(); }
  const bonusOf = o => L.mods(S, g.letter, o, { useFear: g.t.pre.includes('tags') });
  function trial() {
    const d = g.days[g.day], t = g.t, steps = el('div', { className: 'steps' }, ...g.days.map((_, i) => el('span', { className: i < g.day ? 'done' : i === g.day ? 'now' : '' })));
    const left = [steps, el('h2', { textContent: d.who }), p(d.text)];
    if (d.interview && Object.keys(L.dots(S, g.letter)).length) left.push(p(S.dotsAsk));
    if (t.step === 'choose') {
      left.push(...d.opts.map((o, i) => {
        const m = bonusOf(o), c = btn('', () => roll(i), 'card'), pct = Math.round(100 * L.chance(L.sum(m.map(x => x.v)), o.n, t.pre.includes('bottle') ? 3 : 2));
        c.append(el('span', { className: 'pct', textContent: pct + '%' }), el('h3', { textContent: o.t }), el('span', { className: 'small', textContent: `${o.n} 이상이면 성공. 주사위 둘, ` + m.map(x => `${x.label} ${x.v >= 0 ? '+' : ''}${x.v}`).join(', ') }));
        return c;
      }));
      const pre = ['bottle', 'tags'].filter(can);
      put(left, [el('h2', { textContent: '가방' }), p('방법을 고르면 주사위를 굴립니다. 틀어져도 토비의 석 달은 이어집니다.', 'small'),
        pre.length ? p('굴리기 전에 꺼낼 수 있는 것') : null,
        el('div', { className: 'row' }, ...pre.map(id => { const b = btn(`${itemOf(id).name}: ${itemOf(id).effect}`, () => { t.pre = t.pre.includes(id) ? t.pre.filter(x => x !== id) : [...t.pre, id]; trial(); }, t.pre.includes(id) ? 'btn' : 'btn line'); b.setAttribute('aria-pressed', t.pre.includes(id)); return b; })),
        ...(['helmet', 'ledger', 'cat'].some(can) ? [p('틀어졌을 때 꺼낼 수 있는 것', 'note'), p(['helmet', 'ledger', 'cat'].filter(can).map(id => `${itemOf(id).name}(${itemOf(id).effect})`).join(', '))] : []),
        p(g.sealed ? '이름 도장은 이미 썼습니다.' : '단장의 이름 도장이 하나 남아 있습니다.', 'note')]);
      return;
    }
    const o = d.opts[t.i], tot = total(), ok = tot >= o.n;
    left.push(el('h3', { textContent: o.t }));
    if (t.step === 'done') left.push(p((t.ok ? o.win : o.lose)[0], 'note'));
    const top = L.best(t.dice), keep = [...top];
    const dice = el('div', { className: 'dice' + (t.step === 'rolling' ? ' rolling' : '') }, ...t.dice.map(v => { const k = keep.indexOf(v); if (k >= 0) keep.splice(k, 1); return die(v, k < 0); }));
    const box = [el('h2', { textContent: t.step === 'rolling' ? '굴러갑니다' : t.sealed ? '단장이 보증함' : ok ? '해냈습니다' : '틀어졌습니다' }), dice];
    if (t.step !== 'rolling') {
      box.push(el('div', { className: 'total', textContent: `${tot} / ${o.n}` }), p(`주사위 ${L.sum(top)}, ` + t.mods.map(x => `${x.label} ${x.v >= 0 ? '+' : ''}${x.v}`).join(', '), 'small'));
      if (t.step === 'failed') box.push(el('div', { className: 'row' },
        ...['helmet', 'ledger', 'cat'].filter(can).map(id => btn(`${itemOf(id).name}: ${itemOf(id).effect}`, () => useItem(id), 'btn line')),
        g.sealed ? null : btn('내 이름을 건다', () => { g.sealed = 1; t.sealed = true; finish(true); }, 'btn red'),
        btn('그대로 둔다', () => finish(false))));
      if (t.step === 'done') { if (t.sealed) box.push(el('div', { className: 'stamp', innerHTML: '단장<br>보증' })); box.push(el('div', { className: 'row', style: 'margin-top:1em' }, btn(g.day + 1 < g.days.length ? '다음 소식' : '석 달이 지났다', () => { g.day++; if (g.day < g.days.length) startDay(); else { g.phase = 'end'; render(); } }))); }
    }
    put(left, box);
  }
  function die(v, off) { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v]; return el('div', { className: 'die' + (off ? ' off' : ''), role: 'img', 'aria-label': `주사위 ${v}` }, ...Array.from({ length: 9 }, (_, i) => el('b', { className: on.includes(i) ? 'on' : '' }))); }
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const total = () => L.sum(L.best(g.t.dice)) + L.sum(g.t.mods.map(m => m.v));
  function tumble(n) {
    const t = g.t; t.step = 'rolling'; t.dice = Array.from({ length: n }, d6); trial(); if (narrow()) right.scrollIntoView({ block: 'center' });
    let k = 0; const iv = setInterval(() => { if (g.t !== t) return clearInterval(iv); t.dice = t.dice.map(d6); if (++k < 6) return trial(); clearInterval(iv); settle(); }, 110);
  }
  function roll(i) { const t = g.t; t.i = i; t.mods = bonusOf(g.days[g.day].opts[i]); g.used.push(...t.pre); tumble(t.pre.includes('bottle') ? 3 : 2); }
  function settle() { const o = g.days[g.day].opts[g.t.i]; if (total() >= o.n) return finish(true); g.t.step = 'failed'; trial(); say(['단장님, 이거 잘 안 되고 있습니다.', 'flinch'], true); }
  function useItem(id) {
    g.used.push(id); const t = g.t;
    if (id === 'ledger') return tumble(t.dice.length);
    if (id === 'cat') { const b = L.best(t.dice); t.dice = L.flipLowest(b); }
    if (id === 'helmet') t.mods.push({ label: itemOf(id).name, v: 2 });
    settle();
  }
  function finish(ok) { const t = g.t, r = g.days[g.day].opts[t.i][ok ? 'win' : 'lose']; t.step = 'done'; t.ok = ok; g.log.push({ ok, sealed: !!t.sealed, memo: r[2] }); trial(); if (narrow()) mid.scrollIntoView({ block: 'start' }); say([t.sealed ? '단장님 이름을 왜 여기다 쓰셨습니까.' : r[2], r[1]], true); }

  // ── 5. 끝 ──
  function end() {
    const e = L.ending(S, { letter: g.letter, place: g.place, bag: g.bag.map(b => b.id), sealed: g.sealed, log: g.log });
    put([el('h2', { textContent: '토비의 편지' }), ...e.letter.map(x => p(x))],
      [el('h2', { textContent: '추천서' }), el('h3', { textContent: `단장, ${e.title}` }), ...e.mirror.map(x => p(x)), el('div', { className: 'stamp', innerHTML: '토비<br>보증' }),
        el('div', { className: 'row', style: 'margin-top:1.4em' },
          btn('이 편지를 고쳐 다시 보낸다', () => { const k = g.letter, a = g.asked, pl = g.place; g = fresh(); Object.assign(g, { letter: k, asked: a, place: pl, phase: 'letter' }); render(); }),
          btn('처음부터', () => { g = fresh(); render(); }, 'btn line'))]);
    say(['저도 이름을 걸었습니다. 이제 단장님이 사고 치시면 저도 같이 혼납니다.', 'smile'], true);
  }

  function render() {
    document.body.dataset.phase = g.phase; mid.scrollTop = right.scrollTop = 0; scrollTo(0, 0);
    ({ place, letter, pack, trial, end })[g.phase]();
    if (g.phase === 'place') calm(S.placeIntro);
    if (g.phase === 'letter') calm(S.letterIntro);
    if (g.phase === 'pack') calm(S.packIntro);
  }
  window.GAME = { get state() { return g; } };
  render();
})();
