// AIR THE TIRES: pick a tire and tap a button to air it down or up (tap again to stop).
// The page keeps the true pressure and shows it on its own gauge (the hose gauge).
// The clock gets it through the web build's tire hooks and shows what its sensor sends,
// so its number can lag a little. Hooks used when the build has them:
//   clock.tire(i, psi), clock.tireScript(false), clock.park(bool), clock.air('up'|'down', psi)
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const root = $('#tires'); if (!root) return;
  const NAMES = ['FRONT LEFT', 'FRONT RIGHT', 'REAR LEFT', 'REAR RIGHT'];
  const START = 36, LOW = 26, FLAT = 15, MAX = 50;
  const RATE = { leak: -2, flat: -12, fix: 4, down: -0.3, up: 0.15 };
  // Trouble plays fast on the gauge, then the clock jumps ahead the time it may take to read that tire.
  const END = { leak: 24, flat: 3, fix: START }, JUMP = { leak: 120000, flat: 60000, fix: 60000 };   // air rates close to a real deflator and a portable compressor   // PSI per second
  const AIR_TO = { down: 18, up: START };
  const psi = [START, START, START, START];
  let pick = 0, runs = {}, hold = null, handed = false, last = performance.now();
  const say = $('#tire-say'), gauge = $('.tire-gauge');
  const clock = () => window.__clock || null;
  const has = (k) => { const c = clock(); return !!(c && typeof c[k] === 'function'); };

  function hand() {   // the page takes the tires over from the clock's own demo script
    if (handed || !has('tire')) return; handed = true;
    if (has('tireScript')) clock().tireScript(false);
    psi.forEach((p, i) => clock().tire(i, p));
  }
  function show() {
    const p = psi[pick];
    $('#tg-name').textContent = NAMES[pick];
    $('#tg-psi').textContent = p.toFixed(1);
    const sh = has('tireShown') ? clock().tireShown(pick) : NaN;
    const txt = isNaN(sh) ? 'waiting for a reading' : Math.round(sh) + ' PSI', el = $('#tg-clock');
    if (el.textContent !== txt) { el.textContent = txt; if (!isNaN(sh)) { el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); } }
    $('#tg-fill').style.width = Math.max(0, Math.min(100, p / MAX * 100)) + '%';
    gauge.classList.toggle('low', p < LOW && p >= FLAT); gauge.classList.toggle('flat', p < FLAT);
    $$('.tt-tire').forEach((g) => {
      const i = +g.dataset.tire, v = psi[i];
      g.querySelector('text').textContent = Math.round(v);
      g.classList.toggle('on', i === pick); g.classList.toggle('low', v < LOW && v >= FLAT); g.classList.toggle('flat', v < FLAT);
      g.setAttribute('aria-pressed', String(i === pick));
      g.setAttribute('aria-label', NAMES[i] + ', ' + Math.round(v) + ' PSI');
    });
  }
  function troubleButtons() { $$('[data-trouble]').forEach((b) => b.setAttribute('aria-pressed', String(!!runs[pick] && runs[pick].kind === b.dataset.trouble))); }
  function noHooks() { if (!has('tire')) say.textContent = 'The clock side of this panel comes with the next firmware.'; }

  function choose(i) { pick = i; show(); troubleButtons(); }
  $$('.tt-tire').forEach((g) => {
    g.addEventListener('click', () => choose(+g.dataset.tire));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(+g.dataset.tire); } });
  });

  $$('[data-trouble]').forEach((b) => b.addEventListener('click', () => {
    const kind = b.dataset.trouble;
    hand(); runs[pick] = { kind };
    if (has('park')) clock().park(false);   // LOSING AIR needs the truck moving
    if (clock() && kind !== 'fix') clock().goto('Tires');
    say.textContent = kind === 'leak' ? NAMES[pick] + ' is losing air. Watch the clock warn you.'
      : kind === 'flat' ? NAMES[pick] + ' just went flat. Watch the clock warn you.'
      : NAMES[pick] + ' is back to ' + START + ' PSI.';
    troubleButtons(); noHooks();
  }));

  // Jump the clock ahead past its next reading of that tire, so the warning shows now.
  function jump(kind, i) {
    if (!has('skip') || !has('tire')) return;
    psi.forEach((p, n) => clock().tire(n, Math.round(p * 10) / 10));
    setTimeout(() => clock().skip(JUMP[kind]), 300);
  }
  const LABEL = { down: 'Air down', up: 'Air up' };
  function holdStart(kind, b) {
    if (hold) return;
    hand(); delete runs[pick]; troubleButtons();
    hold = { kind, b, tire: pick, from: psi[pick] }; b.classList.add('held'); b.textContent = 'Stop'; b.setAttribute('aria-pressed', 'true');
    startAir(kind);
    say.textContent = (kind === 'down' ? 'Letting air out of the ' + NAMES[pick].toLowerCase() + '. The clock says DONE at ' + AIR_TO.down + ' PSI.'
      : 'Compressor on, filling the ' + NAMES[pick].toLowerCase() + '. The clock says DONE at ' + AIR_TO.up + ' PSI.') + ' Its first reading comes about 25 seconds in, then one every 16 seconds.';
    noHooks();
  }
  // Park, then open the clock's AIR page set to the target. air() says no until the truck has stopped.
  function startAir(kind) {
    if (!has('air')) { if (clock()) clock().goto('Tires'); return; }
    const want = kind === 'down' ? 2 : 1;
    if (has('airState') && clock().airState() === want) return;   // already running: goto or air() again would end it
    let wait = 0;
    if (has('airState') && clock().airState() !== 0) { clock().goto('Tires'); wait = 2500; }   // the other way: leaving AIR ends that session first
    if (has('park')) clock().park(true);
    let n = 0; const go = () => { if (!hold || hold.kind !== kind) return; if (clock().air(kind, AIR_TO[kind]) || ++n > 20) return; setTimeout(go, 150); };
    setTimeout(go, wait);
  }
  function holdEnd() { if (!hold) return; const b = hold.b; b.classList.remove('held'); b.textContent = LABEL[b.dataset.air]; b.setAttribute('aria-pressed', 'false'); hold = null; }
  $$('[data-air]').forEach((b) => {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      const same = hold && hold.b === b;
      holdEnd();
      if (!same) holdStart(b.dataset.air, b); else say.textContent = 'Air stopped.';
    });
  });

  let sent = 0, shown = 0;
  function tick(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    let changed = false;
    for (const k of Object.keys(runs)) {
      const i = +k, run = runs[k], r = RATE[run.kind], end = END[run.kind];
      const nv = r > 0 ? Math.min(end, psi[i] + r * dt) : Math.max(end, psi[i] + r * dt);
      if (nv !== psi[i]) { psi[i] = nv; changed = true; }
      if (nv === end) { delete runs[k]; troubleButtons(); jump(run.kind, i); }
    }
    if (hold) {
      const i = hold.tire, to = AIR_TO[hold.kind];
      let nv = Math.max(0, Math.min(MAX, psi[i] + RATE[hold.kind] * dt));
      // Stop by itself at the clock's target, as long as the run started on the other side of it.
      const reached = hold.kind === 'up' ? hold.from < to && nv >= to : hold.from > to && nv <= to;
      if (reached) nv = to;
      if (nv !== psi[i]) { psi[i] = nv; changed = true; }
      if (reached || nv <= 0 || nv >= MAX) { holdEnd(); say.textContent = reached ? 'At ' + to + ' PSI. Air stopped.' : 'Air stopped.'; }
    }
    if (changed || now - shown > 500) {
      shown = now; show();
      if (now - sent > 100 && has('tire')) { sent = now; psi.forEach((p, i) => clock().tire(i, Math.round(p * 10) / 10)); }
    }
    requestAnimationFrame(tick);
  }
  show(); requestAnimationFrame(tick);
})();
