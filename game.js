// 화면과 조작. 글은 전부 story.js에 있다.
(() => {
  const S = STORY, $ = q => document.querySelector(q), act = $('#act'), IMGS = ['desk', 'chin', 'window', 'yard', 'back', 'paper', 'fluster'];
  let queue, log, st, waiting, lastTap = 0;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };

  for (const n of IMGS) { const i = el('img', { src: `img/${n}.webp`, alt: '' }); i.dataset.n = n; $('#art').append(i); }
  const show = n => document.querySelectorAll('#art img').forEach(i => i.classList.toggle('on', i.dataset.n === n));

  const names = { n: '', t: '토비', d: '토비', me: '나' };
  function line(k, text) {
    $('#box').className = k; $('#who').textContent = names[k]; $('#line').textContent = text;
    log.push([names[k], text]);
  }
  function mode(w) { waiting = w; $('#next').disabled = w !== 'tap'; $('#choices').replaceChildren(); act.classList.toggle('on', w === 'act'); $('#box').style.visibility = w === 'act' ? 'hidden' : ''; if (w !== 'act') act.replaceChildren(); }

  function step() {
    const s = queue.shift(); if (!s) return;
    if (s.img) show(s.img);
    if (s.ask) {
      mode('ask');
      $('#choices').append(...s.ask.map(o => el('button', { textContent: o.me, onclick: () => { queue.unshift(...o.then); mode('tap'); if (o.silent) step(); else line('me', o.me); } })));
      return;
    }
    if (s.act) { mode('act'); act.scrollTop = 0; return ACTS[s.act](); }
    mode('tap');
    const k = ['n', 't', 'd', 'me'].find(k => s[k]); line(k, s[k]);
  }
  // 연달아 눌려 대사가 건너뛰는 일을 막는다
  function tap() { if (waiting !== 'tap' || performance.now() - lastTap < 220) return; lastTap = performance.now(); step(); }
  $('#text').onclick = $('#next').onclick = $('#art').onclick = tap;
  addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') && e.target === document.body) { e.preventDefault(); tap(); } });
  $('#hist').onclick = () => {
    const L = $('#log'), close = el('button', { className: 'btn', textContent: '돌아가기', onclick: () => L.classList.remove('on') });
    L.replaceChildren(...log.map(([w, t]) => el('p', {}, w ? el('b', { textContent: w }) : null, t)), close); L.classList.add('on'); L.scrollTop = L.scrollHeight; close.focus();
  };

  // 꾹 누르기
  function hold(node, ms, done) {
    let t0 = 0, raf = 0, fin = false;
    const tick = () => { const p = Math.min(1, (performance.now() - t0) / ms); node.style.setProperty('--p', p); if (p < 1) return raf = requestAnimationFrame(tick); fin = true; if (navigator.vibrate) navigator.vibrate(30); done(); };
    const start = e => { if (fin || raf) return; e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(tick); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; if (!fin) node.style.setProperty('--p', 0); };
    node.onpointerdown = start; node.onpointerup = node.onpointerleave = node.onpointercancel = stop; node.oncontextmenu = e => e.preventDefault();
    node.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') start(e); }; node.onkeyup = node.onblur = stop;
  }
  const hint = t => el('p', { className: 'hint', textContent: t });
  // 꾹 누르던 손을 떼는 순간 새로 생긴 단추까지 눌리지 않게, 그 단추에서 시작한 누름만 받는다
  const go = (text, fn, cls = 'btn') => { let armed = false; return el('button', { className: cls, textContent: text, onpointerdown: () => { armed = true; }, onclick: e => { if (armed || e.detail === 0) fn(); } }); };
  const permit = () => { const f = S.flip; return el('div', { className: 'doc' }, el('h2', { textContent: f.head }), el('dl', {}, ...f.rows.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])), el('small', { textContent: f.foot })); };

  const ACTS = {
    flip() {
      const b = el('button', { className: 'hold back', ariaLabel: S.flip.hint }, el('i'));
      hold(b, 700, () => { log.push(['', S.flip.head]); act.replaceChildren(permit(), go('다음', step)); });
      act.replaceChildren(b, hint(S.flip.hint));
    },
    wipe() {
      const c = el('canvas', { width: 680, height: 400 }), x = c.getContext('2d'), tag = el('div', { className: 'tag' }, S.wipe.name, c), foot = el('div', { style: 'min-height:56px' });
      x.fillStyle = '#4a3c2e'; x.fillRect(0, 0, 680, 400);
      for (let i = 0; i < 900; i++) { x.fillStyle = ['#3a2e22', '#5a4a39', '#2c231a'][i % 3]; x.fillRect(Math.random() * 680, Math.random() * 400, 3 + Math.random() * 16, 2 + Math.random() * 6); }
      x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineWidth = 92;
      let last = null, done = false;
      const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 680 / r.width, (e.clientY - r.top) * 400 / r.height]; };
      const finish = () => { if (done) return; done = true; c.remove(); foot.replaceChildren(go(S.wipe.button, step)); };
      const check = () => { const d = x.getImageData(180, 80, 320, 240).data; let n = 0, all = 0; for (let i = 3; i < d.length; i += 160) { all++; if (d[i] < 128) n++; } if (n / all > .72) finish(); };
      c.onpointerdown = e => { c.setPointerCapture(e.pointerId); last = at(e); x.beginPath(); x.moveTo(...last); x.lineTo(last[0] + .1, last[1]); x.stroke(); };
      c.onpointermove = e => { if (!last) return; const p = at(e); x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke(); last = p; };
      c.onpointerup = c.onpointercancel = () => { last = null; check(); };
      c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', S.wipe.hint); c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } };
      act.replaceChildren(tag, hint(S.wipe.hint), foot);
    },
    verdict() {
      const v = S.verdict; log.push(['', v.body]);
      act.replaceChildren(el('div', { className: 'doc' }, el('h2', { textContent: v.head }), el('p', { textContent: v.body })), go(v.button, step));
    },
    draft() {
      act.replaceChildren(hint(S.draft.hint), el('div', { className: 'opts' }, ...S.draft.options.map((o, i) => el('button', { textContent: o.line, onclick: () => {
        st.draft = i; log.push(['지운 문장', o.line]);
        act.replaceChildren(el('div', { className: 'doc' }, el('h2', { textContent: '초고' }), el('p', { textContent: S.verdict.body.split('\n\n')[0] }), el('p', {}, el('s', { textContent: o.line }))), go('토비를 본다', () => { queue.unshift(...o.then); step(); }));
      } }))));
    },
    stamp() {
      const d = permit(), b = el('button', { className: 'hold seal', textContent: '도장' }), foot = el('div', { className: 'row' });
      const end = yes => { st.signed = yes; queue.unshift(...S.stamp[yes ? 'yes' : 'no']); step(); };
      hold(b, 1400, () => { d.append(el('div', { className: 'mark', textContent: '단장' })); log.push(['', '허가서에 도장을 찍었다.']); act.replaceChildren(d, go('다음', () => end(true))); });
      foot.append(go(S.stamp.skip, () => end(false), 'btn line'));
      act.replaceChildren(d, b, hint(S.stamp.hint), foot); act.style.justifyContent = '';
    },
    end() {
      const e = S.end;
      act.replaceChildren(el('div', { className: 'doc' }, el('h2', { textContent: e.head }), el('p', { textContent: e.chosen }), el('p', {}, el('s', { textContent: S.draft.options[st.draft].line })), el('p', { textContent: st.signed ? e.signed : e.unsigned }), el('small', { textContent: e.next })),
        el('div', { className: 'row' }, go(e.redraft, () => { const i = S.scenes.findIndex(s => s.act === 'draft'); start(i); }), go(e.again, () => start(0), 'btn line')));
    },
  };

  function start(i) { queue = S.scenes.slice(i); log = []; st = { draft: null, signed: false }; show(i ? 'paper' : 'desk'); step(); }
  window.GAME = { get state() { return { ...st, waiting, left: queue.length, log }; } };
  start(0);
})();
