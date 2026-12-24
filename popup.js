/* popup.js — the tab that refuses to behave */
(function () {
  'use strict';

  const Core = window.TrollCore;
  if (!Core) return;

  const qs = new URLSearchParams(location.search);
  const LAB = qs.has('test');
  const SILENT = LAB || qs.get('sound') === '0';
  const ALLOW_POPUPS = qs.get('popups') !== '0';
  const MAX_REAL_TABS = 16;
  const STORE_BUDGET = 'troll_tabs_budget_v1';
  const STORE_PANIC = 'troll_panic_at_v1';
  const STORE_ARM = 'troll_armed_v1';

  const canvas = document.getElementById('popCanvas');
  const ctx = canvas.getContext('2d');
  const elIndex = document.getElementById('pIndex');
  const elSub = document.getElementById('pSub');
  const elBtn = document.getElementById('pBtn');
  const elHint = document.getElementById('pHint');
  const elMarquee = document.getElementById('pMarquee');
  const elProgress = document.getElementById('pProgress');
  const elFlash = document.getElementById('pFlash');
  const elToast = document.getElementById('pToast');

  const seedParam = parseInt(qs.get('seed') || '0', 10);
  let visual = Core.makeVisual(seedParam || Math.floor(Math.random() * 1e9) || 1, 'video');
  const seed = visual.seed;
  elIndex.textContent = String(((seed % 89) + 2)).padStart(2, '0');

  const audio = new Core.ChaosAudio({ master: 0.86 });
  const bus = ('BroadcastChannel' in window) ? new BroadcastChannel('troll-bus') : null;

  const SUBS = [
    'YOU OPENED IT. NOW SUFFER.',
    'CLOSE ME? I DARE YOU.',
    'I AM NOT ALONE.',
    'TAB +1 = PAIN +1',
    'YOUR MOUSE BELONGS TO US',
    'VOLUME LOCK: ENGAGED',
    'ESC IS A MYTH',
    'TA7 FAL FIKH',
    'MA KAYNCH LHROUB',
    '6767'
  ];

  const HINTS = [
    'psst... click anything. it gets worse.',
    'the X button is decorative.',
    'try closing me. i will multiply.',
    'right click is also a click.',
    'your cursor cannot save you now.'
  ];

  const TITLES = [
    'TROLLED // NO ESCAPE',
    'YOU_ARE_MINE.mp4',
    'TAB +1 // TROLLED',
    'HAHAHAHAHAHA',
    '6767 // 6767 // 6767'
  ];

  let alive = true;
  let allowClose = false;
  let rafId = 0;
  let timers = [];
  let lastFrame = 0;
  let lastSpawnAt = 0;
  let movePool = 0;
  let lastMoveSpawn = 0;
  let progress = Core.rand(10, 40);
  let subIndex = 0;
  let titleIndex = 0;
  let toastTimer = 0;
  let firstGesture = true;

  /* ---------------- boot visuals ---------------- */

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(200, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(200, Math.round(window.innerHeight * dpr));
  }

  function drawFrame(now) {
    if (!alive) return;
    rafId = requestAnimationFrame(drawFrame);
    if (now - lastFrame < 50) return;
    lastFrame = now;
    Core.drawVisual(ctx, canvas.width, canvas.height, now / 1000, visual, 'video');
  }

  function buildMarquee() {
    const unit = Core.MARQUEE.join('  ✦  ') + '  ✦  ';
    elMarquee.textContent = unit.repeat(8) + unit.repeat(8);
  }

  /* ---------------- chrome ---------------- */

  function toast(text) {
    elToast.textContent = text;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elToast.classList.remove('show'); }, 900);
  }

  function flash() {
    elFlash.classList.remove('fire');
    void elFlash.offsetWidth;
    elFlash.classList.add('fire');
  }

  function shiftSub(force) {
    if (!force && Math.random() < 0.4) return;
    subIndex = (subIndex + 1 + Math.floor(Math.random() * (SUBS.length - 1))) % SUBS.length;
    elSub.textContent = SUBS[subIndex];
  }

  function shiftHint() {
    elHint.textContent = HINTS[Math.floor(Math.random() * HINTS.length)];
  }

  function reshuffleVisual() {
    const s = Math.floor(Math.random() * 1e9) || 1;
    visual = Core.makeVisual(s, 'video');
    shiftSub(true);
    shiftHint();
  }

  /* ---------------- audio ---------------- */

  function pumpAudio() {
    if (!SILENT) {
      try { audio.ensure(); } catch (err) { /* ignore */ }
    }
  }

  /* ---------------- fullscreen / pointer lock ---------------- */

  function requestFs() {
    if (LAB) return;
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    try {
      const p = root.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.catch) {
        p.catch(function () {
          try {
            const p2 = root.requestFullscreen();
            if (p2 && p2.catch) p2.catch(function () {});
          } catch (err) { /* ignore */ }
        });
      }
    } catch (err) {
      try { root.requestFullscreen(); } catch (e2) { /* ignore */ }
    }
  }

  function requestLock() {
    if (LAB) return;
    const root = document.documentElement;
    if (document.pointerLockElement === root || !root.requestPointerLock) return;
    try {
      const p = root.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) {
        p.catch(function () {
          try {
            const p2 = root.requestPointerLock();
            if (p2 && p2.catch) p2.catch(function () {});
          } catch (err) { /* ignore */ }
        });
      }
    } catch (err) {
      try { root.requestPointerLock(); } catch (e2) { /* ignore */ }
    }
  }

  /* ---------------- popup multiplication ---------------- */

  function selfOpen() {
    let budget = 0;
    try { budget = parseInt(localStorage.getItem(STORE_BUDGET) || '0', 10) || 0; } catch (err) { /* ignore */ }
    if (budget >= MAX_REAL_TABS) return false;
    const sw = screen.availWidth || innerWidth;
    const sh = screen.availHeight || innerHeight;
    const pw = Math.min(640, Math.max(340, sw - 100));
    const ph = Math.min(520, Math.max(260, sh - 140));
    const left = Math.max(0, Math.floor(Math.random() * Math.max(1, sw - pw)));
    const top = Math.max(0, Math.floor(Math.random() * Math.max(1, sh - ph)));
    const url = './popup.html?seed=' + (Math.floor(Math.random() * 1e9) || 1);
    const features = 'popup=yes,width=' + pw + ',height=' + ph +
      ',left=' + left + ',top=' + top + ',resizable=yes,scrollbars=no';
    let win = null;
    try { win = window.open(url, '_blank', features); } catch (err) { win = null; }
    if (!win) return false;
    try { localStorage.setItem(STORE_BUDGET, String(budget + 1)); } catch (err) { /* ignore */ }
    return true;
  }

  function requestMore(opts) {
    if (!ALLOW_POPUPS) return false;
    const force = !!(opts && opts.force);
    const now = performance.now();
    if (!force && now - lastSpawnAt < 600) return false;
    lastSpawnAt = now;
    let ok = false;
    try {
      if (window.opener && !window.opener.closed && typeof window.opener.trollOpenPopup === 'function') {
        ok = !!window.opener.trollOpenPopup();
      }
    } catch (err) { ok = false; }
    if (!ok) ok = selfOpen();
    if (ok) {
      toast('TAB +1');
      flash();
      shiftSub(true);
    } else if (Math.random() < 0.35) {
      toast(Core.pick(['TABS MAXED', 'NICE TRY', 'ALREADY ENOUGH?', 'L + RATIO']));
    }
    return ok;
  }

  /* ---------------- panic ---------------- */

  function showRestored() {
    document.documentElement.style.cursor = 'auto';
    document.body.style.cursor = 'auto';
    document.body.innerHTML =
      '<div style="position:fixed;inset:0;z-index:999;display:grid;place-items:center;background:#020403;color:#00ff9d;font-family:Consolas,monospace;text-align:center;padding:24px;">' +
        '<div>' +
          '<h1 style="font-size:clamp(1.6rem,6vw,3rem);margin:0 0 10px;letter-spacing:.08em;">SYSTEM RESTORED</h1>' +
          '<p style="margin:0 0 18px;color:#eafff4;opacity:.8;">panic code accepted. the troll is back in the box.</p>' +
          '<a href="./index.html" style="display:inline-block;padding:10px 18px;border:1px solid #00ff9d;color:#00ff9d;text-decoration:none;letter-spacing:.1em;">[ BACK TO GATE ]</a>' +
        '</div>' +
      '</div>';
  }

  function shutdown(closeWindow) {
    if (!alive) return;
    alive = false;
    allowClose = true;
    cancelAnimationFrame(rafId);
    for (const id of timers) clearInterval(id);
    timers = [];
    try { audio.stop(); } catch (err) { /* ignore */ }
    if (closeWindow) {
      try { window.close(); } catch (err) { /* ignore */ }
      setTimeout(function () {
        try { if (!window.closed) showRestored(); } catch (err) { showRestored(); }
      }, 90);
    } else {
      showRestored();
    }
  }

  /* ---------------- input ---------------- */

  function onGesture(e) {
    if (!alive) return;
    if (e && e.type === 'keydown') {
      e.preventDefault();
    }
    pumpAudio();
    requestFs();
    requestLock();
    requestMore();
    if (firstGesture) {
      firstGesture = false;
      reshuffleVisual();
      toast(Core.pick(['TROLLED', 'NO ESCAPE', 'CLICKED IT', '6767']));
    } else {
      flash();
    }
  }

  function onPointerDown(e) {
    if (!alive) return;
    onGesture(e);
    if (e.target !== elBtn) {
      shiftSub(true);
      if (Math.random() < 0.5) toast(Core.pick(Core.TOASTS));
    }
  }

  function onMouseMove(e) {
    if (!alive) return;
    const dist = Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
    if (dist < 0.5) return;
    movePool += dist;
    const now = performance.now();
    if (now - lastMoveSpawn > 520 && movePool >= 110) {
      lastMoveSpawn = now;
      movePool = 0;
      requestMore();
      shiftSub();
    }
  }

  function onKeyDown(e) {
    if (!alive) return;
    e.preventDefault();
    if (e.repeat) return;
    onGesture(e);
    shiftSub(true);
  }

  function onBeforeUnload(e) {
    if (!alive || allowClose) return;
    e.preventDefault();
    e.returnValue = 'TROLLED. LEAVE ANYWAY?';
    return e.returnValue;
  }

  function onFullscreenChange() {
    if (!alive || LAB) return;
    if (!document.fullscreenElement) {
      toast('FULLSCREEN ESCAPED? CLICK AGAIN');
      elHint.textContent = 'click anywhere to reclaim fullscreen';
    }
  }

  function onLockChange() {
    if (!alive || LAB) return;
    if (!document.pointerLockElement) toast('CURSOR: COME BACK HERE');
  }

  function onMessage(ev) {
    const data = ev.data || {};
    if (data.type === 'panic') shutdown(true);
  }

  function onStorage(ev) {
    if (ev.key === STORE_PANIC) shutdown(true);
    if (ev.key === STORE_ARM && ev.newValue !== '1') shutdown(true);
  }

  /* ---------------- init ---------------- */

  function addTimer(fn, ms) {
    timers.push(setInterval(function () { if (alive) fn(); }, ms));
  }

  function init() {
    resizeCanvas();
    buildMarquee();
    requestAnimationFrame(drawFrame);

    addTimer(shiftSub, 1150);
    addTimer(function () {
      progress = (progress + Core.rand(1.5, 7)) % 101;
      if (progress > 96) progress = Core.rand(4, 15);
      elProgress.style.width = progress.toFixed(1) + '%';
    }, 320);
    addTimer(function () {
      titleIndex = (titleIndex + 1) % TITLES.length;
      document.title = TITLES[titleIndex];
    }, 700);
    addTimer(function () {
      if (Math.random() < 0.5) shiftHint();
    }, 4000);

    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyDown, { capture: true, passive: false });
    window.addEventListener('contextmenu', function (e) { e.preventDefault(); if (alive) { onGesture(e); shiftSub(true); } }, true);
    window.addEventListener('wheel', function (e) {
      if (!alive) return;
      e.preventDefault();
      onGesture(e);
    }, { capture: true, passive: false });
    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && alive) {
        pumpAudio();
        flash();
      }
    });

    elBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!alive) return;
      onGesture(e);
      requestMore({ force: true });
    });

    if (bus) bus.onmessage = onMessage;
    window.addEventListener('storage', onStorage);

    /* popup was opened by a gesture; give audio the best possible start */
    pumpAudio();
    setTimeout(pumpAudio, 120);
    setTimeout(pumpAudio, 420);

    window.__trollPopup = {
      alive: function () { return alive; },
      stop: function () { shutdown(false); },
      requestMore: requestMore
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
