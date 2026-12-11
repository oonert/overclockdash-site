/* confirm.js: the hidden presale confirm page (confirm.html).
   The link in each confirm email carries the person's code: /confirm?k=CODE
   1. Look the code up:  GET  API?action=lookup&k=CODE
        -> { ok: true, truck: "1997 4Runner SR5", deadline: "2026-12-05", deadlineText: "December 5" }
        -> { ok: false }                      (unknown code)
   2. Send the answers:  POST API  (form-encoded, no preflight)
        action=confirm, k, want (Yes|No), deposit, truck, ship (US|Canada|Overseas), dongle, note, page
        -> { ok: true, onTime: true|false }  (the script decides on time from its own clock and the deadline)
        -> { ok: false, error: "bad_code" }
   All customer-facing words are the presale chat's (claude/PRESALE_COMMS_PLAN.md). Don't reword here. */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxi-XidVNt5O5QgqWX2Q7AxgvgE4CeUgcNRVTkpfK_G4opo1XjTwOyEbTPtx3rodjcp6w/exec';
  var MSG = {
    badlink:  'This link didn\'t work. Reply to my email and I\'ll sort it out.',
    failed:   'Something went wrong saving your answers. Please try again in a minute, or reply to my email and I\'ll take care of it.'
  };
  var $ = function (id) { return document.getElementById(id); };
  var form = $('cf-form'), msg = $('cf-msg'), go = $('cf-go'), wait = $('cf-wait');
  if (!form) return;

  var k = (new URLSearchParams(location.search).get('k') || '').trim();

  function say(key, thanks) {
    msg.innerHTML = '';
    var p = document.createElement('p'); p.textContent = MSG[key]; msg.appendChild(p);
    var s = document.createElement('p'); s.textContent = thanks ? 'Thanks, Derek' : 'Derek'; msg.appendChild(s);
    msg.hidden = false;
  }
  // full success screen (wording from the presale chat, 2026-12-02)
  var DONE = {
    held:     ['You\'re in!', 'Thanks for confirming. Your place on the list is held. People like you are what make OVERCLOCK possible, and I can\'t wait to get one into your dash. Watch your inbox: your deposit invite comes around mid-December, with your firm ship date.'],
    late:     ['You\'re on the list!', 'Thanks for confirming. I\'ll send your deposit invite as soon as your spot comes up, with your firm ship date.'],
    overseas: ['Thanks for sticking with OVERCLOCK!', 'Overseas shipping isn\'t set up yet, so you\'re on the stand-by list. I haven\'t forgotten you, and I\'ll email you as soon as it is.'],
    off:      ['You\'re off the list', 'Thanks for the interest. If you change your mind, you can sign up again at overclockdash.com.']
  };
  function done(key) {
    ['cf-h1', 'cf-intro', 'cf-deadline', 'cf-wait', 'cf-form', 'cf-msg'].forEach(function (id) { var el = $(id); if (el) el.hidden = true; });
    $('cf-done-h').textContent = DONE[key][0];
    $('cf-done-p').textContent = DONE[key][1];
    var box = $('cf-done'); box.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' }); box.focus({ preventScroll: true });
  }
  function badLink() { wait.hidden = true; form.hidden = true; say('badlink', false); }

  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  }

  function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; }

  // "No" hides questions 2 to 5 and changes the button
  function syncWant() {
    var w = val('want');
    $('cf-yes').hidden = (w === 'No');
    go.textContent = (w === 'No') ? 'Take me off the list' : 'Confirm';
    go.disabled = !w;
    // shipping notes (Canada wording from the presale chat, 2026-12-07; request from the interest list chat, 2026-12-11)
    var s = val('ship');
    $('cf-ship-ca').hidden = (s !== 'Canada');
    $('cf-ship-os').hidden = (s !== 'Overseas');
  }
  form.addEventListener('change', syncWant);

  if (!/^[A-Za-z0-9_-]{4,64}$/.test(k)) { badLink(); return; }

  fetch(API + '?action=lookup&k=' + encodeURIComponent(k), { method: 'GET', redirect: 'follow' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.ok) { badLink(); return; }
      var when = d.deadlineText || fmtDate(d.deadline);
      if (when) { $('cf-date').textContent = when; $('cf-deadline').hidden = false; }
      if (d.truck) $('cf-truck').value = d.truck;
      wait.hidden = true; form.hidden = false; syncWant();
    })
    .catch(badLink);

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var want = val('want'); if (!want || busy) return;
    busy = true; go.disabled = true; msg.hidden = true;
    var body = new URLSearchParams();
    body.set('action', 'confirm'); body.set('k', k); body.set('want', want);
    if (want === 'Yes') {
      body.set('deposit', val('deposit'));
      body.set('truck', $('cf-truck').value.trim());
      body.set('ship', val('ship'));
      body.set('dongle', val('dongle'));
    }
    body.set('note', $('cf-note').value.trim());
    body.set('page', 'confirm-1');
    fetch(API, { method: 'POST', body: body, redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        busy = false;
        if (d && d.ok) {
          if (want === 'No') done('off');
          else if (val('ship') === 'Overseas') done('overseas');
          else done(d.onTime === false ? 'late' : 'held');
        } else if (d && d.error === 'bad_code') { badLink(); }
        else { go.disabled = false; say('failed', false); }
      })
      .catch(function () { busy = false; go.disabled = false; say('failed', false); });
  });
})();
