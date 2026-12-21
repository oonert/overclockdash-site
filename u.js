// The firmware update page (u.html). The clock's GET UPDATE code opens
//   overclockdash.com/u?s=<a|b>&b=2&v=<version>
// s = the screen shape (a = landscape, the 4Runner clock; b = portrait, the Tacoma clock),
// b = the board version, v = the firmware version the clock runs now.
// The list of files is updates.json in the public repository oonert/overclock-updates.
// The firmware chat adds an entry for each release. This page needs no edit for a release.
(() => {
  const BASE = 'https://raw.githubusercontent.com/oonert/overclock-updates/main/';
  const SUPPORT = 'hello@overclockdash.com';
  const TRUCK = { a: '4Runner', b: 'Tacoma' };
  const box = document.getElementById('up-box');
  const q = new URLSearchParams(location.search);
  let shape = (q.get('s') || '').toLowerCase();
  const board = q.get('b');
  const now = /^\d+(\.\d+){1,3}$/.test(q.get('v') || '') ? q.get('v') : '';
  if (!TRUCK[shape]) shape = '';

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cmp = (x, y) => {            // compare two versions, number by number
    const a = x.split('.').map(Number), b = y.split('.').map(Number);
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; }
    return 0;
  };
  const size = n => (n / 1048576).toFixed(1) + ' MB';
  const day = s => { const d = new Date(s + 'T12:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); };
  const okFile = f => /^[A-Za-z0-9._-]+\.bin$/.test(f);
  const link = (f, text, cls) => `<a ${cls ? `class="${cls}" ` : ''}href="${BASE}files/${encodeURIComponent(f.file)}" download="${esc(f.file)}">${text}</a>`;

  function pick() {
    box.innerHTML = '<h2>Which OVERCLOCK do you have?</h2><div class="up-pick"><button class="btn" type="button" data-s="a">4Runner</button><button class="btn" type="button" data-s="b">Tacoma</button></div>';
    box.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { shape = b.dataset.s; start(); }));
  }

  function show(list) {
    const mine = list.filter(f => f && f.shape === shape && Number(f.board) === 2 && okFile(f.file || '') && /^\d+(\.\d+){1,3}$/.test(f.version || ''))
      .sort((x, y) => cmp(y.version, x.version));
    if (!mine.length) {
      box.innerHTML = `<h2>No update is ready yet</h2><p>${now ? `Your OVERCLOCK runs version ${esc(now)}. That is the newest firmware for the ${TRUCK[shape]}.` : `There is no update for the ${TRUCK[shape]} to download yet.`}</p>`;
      return;
    }
    const f = mine[0];
    const changes = Array.isArray(f.changes) && f.changes.length ? `<h3>What changed</h3><ul>${f.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '';
    const file = `<p class="file">The file is <b>${esc(f.file)}</b>. Do not change its name.</p>`;
    if (now && cmp(now, f.version) >= 0) {
      box.innerHTML = `<h2>Your OVERCLOCK is up to date</h2><p>It runs version ${esc(now)}. That is the newest firmware for the ${TRUCK[shape]}.</p><p class="meta">${link(f, 'Download version ' + esc(f.version) + ' again')}</p>`;
    } else {
      box.innerHTML = `<h2>Version ${esc(f.version)}</h2><p class="meta">${day(f.date)}. ${size(Number(f.bytes) || 0)}. For the ${TRUCK[shape]}.</p>`
        + (now ? `<p>Your OVERCLOCK runs version ${esc(now)}.</p>` : '')
        + link(f, 'DOWNLOAD', 'btn') + file + changes;
    }
    const old = mine.slice(1);
    if (old.length) {
      document.getElementById('up-old-list').innerHTML = old.map(o => `<li>${link(o, 'Version ' + esc(o.version))}, ${day(o.date)}</li>`).join('');
      document.getElementById('up-old').hidden = false;
    }
  }

  function start() {
    document.body.dataset.shape = shape;
    box.innerHTML = '<p>Checking for the newest firmware.</p>';
    fetch(BASE + 'updates.json', { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => show(Array.isArray(d.files) ? d.files : []))
      .catch(() => { box.innerHTML = '<h2>The list of updates did not load</h2><p>Check your signal, then reload this page.</p>'; });
  }

  if (board && board !== '2') {
    box.innerHTML = `<h2>This page has no file for your OVERCLOCK</h2><p>Write to <a href="mailto:${SUPPORT}">${SUPPORT}</a> and we will send you the right file.</p>`;
  } else if (!shape) pick();
  else start();
})();
