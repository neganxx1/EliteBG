/* app.js — troll.exe main chaos controller */
(function () {
  'use strict';

  const Core = window.TrollCore;
  if (!Core) return;

  const $ = function (id) { return document.getElementById(id); };
  const qs = new URLSearchParams(location.search);
  const LAB = qs.has('test');
  const SILENT = LAB || qs.get('sound') === '0';
  const ALLOW_POPUPS = qs.get('popups') !== '0';
  const FRESH = qs.get('fresh') === '1';

  const STORE_ARM = 'troll_armed_v1';
  const STORE_BUDGET = 'troll_tabs_budget_v1';
  const STORE_PANIC = 'troll_panic_at_v1';
  const MAX_REAL_TABS = 16;
  const TOAST_LIMIT = 5;
  const POPUP_COOLDOWN = 480;
  const MOVE_WINDOW_GAP = 125;
  const MOVE_POPUP_GAP = 420;

  const el = {
    matrix: $('matrix'),
    gate: $('gate'),
    bootLog: $('bootLog'),
    armBtn: $('armBtn'),
    gateHint: $('gateHint'),
    modeLabel: $('modeLabel'),
    chaos: $('chaos'),
    megaTroll: $('megaTroll'),
    tabStrip: $('tabStrip'),
    hudTabs: $('hudTabs'),
    hudWindows: $('hudWindows'),
    hudAudio: $('hudAudio'),
    progressBar: $('progressBar'),
    progressLabel: $('progressLabel'),
    windowLayer: $('windowLayer'),
    toastLayer: $('toastLayer'),
    flash: $('flash'),
    chaosTip: $('chaosTip')
  };

  const bus = ('BroadcastChannel' in window) ? new BroadcastChannel('troll-bus') : null;

  let state = 'idle'; // idle | visual | active
  let audio = null;
  let timers = [];
  let windowsRegistry = [];
  let popupRefs = [];
  let zTop = 100;
  let fakeTabs = 0;
  let gateHideTimer = 0;
  let resizeTimer = 0;
  let titleIndex = 0;
  let progressPct = 0;
  let buffer = '';
  let lastGesture = 0;
  let lastKeySpawn = 0;
  let lastMoveSpawn = 0;
  let lastMovePopup = 0;
  let movePool = 0;
  let lastPopupAt = 0;
  let lastReacquireAt = 0;
  let lastScrollGlitch = 0;
  let lastX = 0;
  let lastY = 0;
  let bootTimeouts = [];
  let hasGesture = false;

  /* ---------------- storage ---------------- */

  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (err) { /* ignore */ }
  }
  function lsDel(key) {
    try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
  }

  if (FRESH) {
    lsDel(STORE_ARM);
    lsSet(STORE_BUDGET, '0');
    lsSet(STORE_PANIC, '0');
  }

  function readBudget() {
    const n = parseInt(lsGet(STORE_BUDGET) || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  function writeBudget(n) { lsSet(STORE_BUDGET, n); }

  /* ---------------- boot log ---------------- */

  const BOOT_LINES = [
    { text: '> initializing troll.exe ............ OK', cls: '' },
    { text: '> loading chaos engine ............. OK', cls: '' },
    { text: '> locking volume at maximum ........ OK', cls: 'boot-hot' },
    { text: '> hiding mouse cursor .............. READY', cls: '' },
    { text: '> searching for escape route ....... NOT FOUND', cls: 'boot-hot' },
    { text: '> status: waiting for one click ...', cls: 'boot-dim' }
  ];

  function resetBootLog() {
    for (const id of bootTimeouts) clearTimeout(id);
    bootTimeouts = [];
    el.bootLog.textContent = '';
    let delay = 160;
    BOOT_LINES.forEach(function (line) {
      delay += 100 + Math.random() * 110;
      bootTimeouts.push(setTimeout(function () {
        const span = document.createElement('span');
        if (line.cls) span.className = line.cls;
        span.textContent = line.text + '\n';
        el.bootLog.appendChild(span);
      }, delay));
    });
  }

  /* ---------------- matrix rain ---------------- */

  const mCanvas = el.matrix;
  const mctx = mCanvas.getContext('2d');
  const GLYPHS = '01アイウエオカキクケコサシスセソタチツテトナニヌネノ$#%&@!?<>{}[]';
  let mCols = 0;
  let mDrops = [];
  let mW = 0;
  let mH = 0;
  let mFont = 18;
  let matrixLast = 0;

  function resizeMatrix() {
    mW = mCanvas.width = Math.max(1, window.innerWidth);
    mH = mCanvas.height = Math.max(1, window.innerHeight);
    mFont = mW < 700 ? 14 : 18;
    mCols = Math.ceil(mW / mFont) + 1;
    mDrops = new Array(mCols);
    for (let i = 0; i < mCols; i++) mDrops[i] = Math.random() * (-mH / mFont);
  }

  function drawMatrix(now) {
    const chaosOn = state === 'active' || state === 'visual';
    const frameMs = chaosOn ? 33 : 70;
    if (now - matrixLast < frameMs) return;
    matrixLast = now;
    mctx.fillStyle = chaosOn ? 'rgba(2,4,3,0.16)' : 'rgba(2,4,3,0.10)';
    mctx.fillRect(0, 0, mW, mH);
    mctx.font = mFont + 'px ui-monospace, Consolas, monospace';
    mctx.textBaseline = 'top';
    const hue = (now / 30) % 360;
    for (let i = 0; i < mCols; i++) {
      const x = i * mFont;
      const y = mDrops[i] * mFont;
      const ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      if (chaosOn) {
        const h = (hue + i * 17) % 360;
        mctx.shadowColor = 'hsla(' + h + ',100%,60%,0.85)';
        mctx.shadowBlur = 8;
        mctx.fillStyle = 'hsla(' + h + ',100%,65%,0.9)';
      } else {
        mctx.shadowColor = '#00ff9d';
        mctx.shadowBlur = 5;
        mctx.fillStyle = Math.random() < 0.08 ? '#c8ffe6' : '#00ff9d';
      }
      mctx.fillText(ch, x, y);
      mDrops[i] += chaosOn ? 1.15 : 0.45;
      if (mDrops[i] * mFont > mH + 60) mDrops[i] = 0;
    }
    mctx.shadowBlur = 0;
  }

  /* ---------------- render loop ---------------- */

  function loop(now) {
    requestAnimationFrame(loop);
    drawMatrix(now);
    if (state === 'idle') return;
    const t = now / 1000;
    for (let i = 0; i < windowsRegistry.length; i++) {
      const entry = windowsRegistry[i];
      if (!entry.canvas || !entry.ctx) continue;
      const gap = entry.kind === 'photo' ? 0.45 : 0.06;
      if (t - entry.lastDraw < gap) continue;
      entry.lastDraw = t;
      const vt = entry.kind === 'photo'
        ? Math.floor(t / 0.45) * 0.45 + entry.visual.phase
        : t;
      Core.drawVisual(
        entry.ctx,
        entry.canvas.width,
        entry.canvas.height,
        vt,
        entry.visual,
        entry.kind === 'photo' ? 'photo' : 'video'
      );
    }
  }

  /* ---------------- hud / toasts ---------------- */

  const TITLE_SPIN = [
    'TROLL.EXE // 😈 TROLLED',
    'NO ESCAPE // TROLL.EXE',
    '6767 // TROLL.EXE',
    'GET REKT // TROLL.EXE',
    'YOU_ARE_MINE.mp4 // TROLL.EXE'
  ];

  function alivePopups() {
    let n = 0;
    for (const p of popupRefs) {
      try { if (p && !p.closed) n++; } catch (err) { /* ignore */ }
    }
    return n;
  }

  function updateHud() {
    const active = state === 'active';
    el.hudTabs.textContent = String(alivePopups() + fakeTabs);
    el.hudWindows.textContent = String(windowsRegistry.length);
    if (SILENT) el.hudAudio.textContent = 'MUTED*';
    else if (!audio || !audio.ctx) el.hudAudio.textContent = 'ON';
    else if (audio.ctx.state === 'running') el.hudAudio.textContent = 'MAX';
    else el.hudAudio.textContent = 'ARMED';
    el.modeLabel.textContent = active ? 'trolling' : (state === 'visual' ? 'armed' : 'standby');
    el.progressBar.style.width = progressPct + '%';
    if (active || state === 'visual') {
      document.title = TITLE_SPIN[titleIndex++ % TITLE_SPIN.length];
    } else {
      document.title = 'TROLL.EXE // sys.awaiting_input';
    }
  }

  function spawnToast(text) {
    if (state === 'idle') return;
    while (el.toastLayer.children.length >= TOAST_LIMIT) el.toastLayer.firstElementChild.remove();
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = text || Core.pick(Core.TOASTS);
    el.toastLayer.appendChild(node);
    setTimeout(function () {
      node.classList.add('out');
      setTimeout(function () { node.remove(); }, 230);
    }, 1200 + Math.random() * 500);
  }

  function flashPulse() {
    if (state === 'idle') return;
    el.flash.classList.remove('fire');
    void el.flash.offsetWidth;
    el.flash.classList.add('fire');
  }

  function glitchPulse() {
    if (state === 'idle') return;
    el.chaos.classList.remove('glitch-pulse');
    void el.chaos.offsetWidth;
    el.chaos.classList.add('glitch-pulse');
    setTimeout(function () { el.chaos.classList.remove('glitch-pulse'); }, 360);
  }

  function cycleMega() {
    if (state === 'idle') return;
    el.megaTroll.textContent = Core.pick(Core.EMOJIS);
  }

  function setTip(text, warn) {
    el.chaosTip.textContent = text;
    el.chaos.classList.toggle('needs-reclaim', !!warn);
  }

  /* ---------------- fake tabs ---------------- */

  const TAB_TITLES = [
    'troll.exe', 'YOU_ARE_MINE.mp4', 'free_robux.jpg', 'not_a_virus.dll',
    'troll_cam_01.mp4', 'homework_final.docx', 'big_brain.gif', 'certified_clown.png',
    'L_ratio.wav', 'bonk.mp4', '6767', 'brainrot_loop.mp4', 'system32_but_funny.exe',
    'IMG_6767.JPG', 'definitely_not_a_keylogger.js', 'free_vbucks.exe'
  ];

  function fakeTabsLimit() {
    const small = window.innerWidth < 760;
    return Math.max(3, Math.floor((window.innerWidth - 10) / (small ? 122 : 166)));
  }

  function spawnFakeTabs(n) {
    if (state === 'idle') return;
    const count = Math.max(1, n || 1);
    for (let i = 0; i < count; i++) {
      while (el.tabStrip.children.length >= fakeTabsLimit()) {
        el.tabStrip.firstElementChild.remove();
      }
      const tab = document.createElement('div');
      tab.className = 'fake-tab';
      const fav = Core.pick(['😈', '🌀', '💀', '⚠️', '🤡', '👁️', '🔥']);
      const title = Core.pick(TAB_TITLES);
      tab.innerHTML =
        '<span class="fav">' + fav + '</span>' +
        '<span class="ft-title">' + title + '</span>' +
        '<span class="ft-x">✕</span>';
      tab.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (state === 'visual') { engage(e); return; }
        if (state !== 'active') return;
        spawnWindow({ origin: { x: e.clientX, y: e.clientY } });
        spawnWindow();
        spawnToast('TAB +1');
        pumpAudio();
      });
      tab.querySelector('.ft-x').addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (state === 'visual') { engage(e); return; }
        if (state !== 'active') return;
        tab.remove();
        spawnFakeTabs(2);
        spawnWindow();
        spawnWindow();
        spawnToast('CLOSE TAB DENIED 😹');
        pumpAudio();
      });
      el.tabStrip.appendChild(tab);
    }
    fakeTabs = el.tabStrip.children.length;
    updateHud();
  }

  /* ---------------- popups ---------------- */

  function spawnPopup(opts) {
    if (!ALLOW_POPUPS || state !== 'active') return false;
    const force = !!(opts && opts.force);
    const now = performance.now();
    if (!force && now - lastPopupAt < POPUP_COOLDOWN) return false;
    const budget = readBudget();
    if (budget >= MAX_REAL_TABS) return false;
    popupRefs = popupRefs.filter(function (p) {
      try { return p && !p.closed; } catch (err) { return false; }
    });
    if (popupRefs.length >= MAX_REAL_TABS) return false;
    const sw = window.screen && screen.availWidth ? screen.availWidth : window.innerWidth;
    const sh = window.screen && screen.availHeight ? screen.availHeight : window.innerHeight;
    const pw = Math.min(640, Math.max(340, sw - 100));
    const ph = Math.min(520, Math.max(260, sh - 140));
    const left = Math.max(0, Math.floor(Math.random() * Math.max(1, sw - pw)));
    const top = Math.max(0, Math.floor(Math.random() * Math.max(1, sh - ph)));
    const seed = Math.floor(Math.random() * 1e9) || 1;
    const features = 'popup=yes,width=' + pw + ',height=' + ph +
      ',left=' + left + ',top=' + top + ',resizable=yes,scrollbars=no';
    let win = null;
    try { win = window.open('./popup.html?seed=' + seed, '_blank', features); } catch (err) { win = null; }
    if (!win) return false;
    lastPopupAt = now;
    writeBudget(budget + 1);
    popupRefs.push(win);
    try { win.focus(); } catch (err) { /* ignore */ }
    try { window.focus(); } catch (err) { /* ignore */ }
    updateHud();
    return true;
  }

  window.trollOpenPopup = function () { return spawnPopup({ force: true }); };

  /* ---------------- in-page troll windows ---------------- */

  const PHOTO_TITLES = [
    'IMG_6767.JPG', 'screenshot_404.png', 'troll_face_final_final.png',
    'receipt_of_regret.jpg', 'homework_copy.jpg', 'clown_certificate.png', 'L_ratio_card.png'
  ];
  const VIDEO_TITLES = [
    'troll_cam_01.mp4', 'YOU_ARE_MINE.mp4', 'L_ratio.wav', 'big_brain.gif',
    'bonk.mp4', 'brainrot_loop.mp4', 'troll.exe', 'not_a_virus.dll'
  ];
  const ALERT_TITLES = ['system_alert_6767.exe', 'warning_dialog.exe', 'troll_alert.exe'];

  function maxWindows() {
    return window.innerWidth < 760 ? 12 : 22;
  }

  function removeWindow(entry) {
    try { entry.el.remove(); } catch (err) { /* ignore */ }
    const i = windowsRegistry.indexOf(entry);
    if (i >= 0) windowsRegistry.splice(i, 1);
  }

  function trimWindows() {
    const max = maxWindows();
    while (windowsRegistry.length >= max) removeWindow(windowsRegistry[0]);
  }

  function sizeCanvasEntry(entry) {
    if (!entry.canvas) return;
    const bodyEl = entry.el.querySelector('.tw-body');
    if (!bodyEl) return;
    const cw = bodyEl.clientWidth || Math.max(80, entry.w - 2);
    const ch = bodyEl.clientHeight || Math.max(60, entry.h - 26);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    entry.canvas.width = Math.max(80, Math.round(cw * dpr));
    entry.canvas.height = Math.max(60, Math.round(ch * dpr));
  }

  function spawnWindow(opts) {
    if (state === 'idle') return null;
    const o = opts || {};
    trimWindows();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const small = vw < 760;
    const kind = o.kind || Core.pick(['video', 'video', 'video', 'photo', 'photo', 'photo', 'alert']);
    const minW = small ? 150 : 230;
    const maxW = small ? Math.min(vw - 20, 290) : Math.min(vw - 24, 460);
    let w = Math.round(Core.rand(minW, Math.max(minW, maxW)));
    let minH, maxH;
    if (kind === 'alert') {
      minH = small ? 130 : 160;
      maxH = small ? 190 : 240;
    } else if (kind === 'photo') {
      minH = small ? 120 : 170;
      maxH = small ? 230 : 330;
    } else {
      minH = small ? 120 : 170;
      maxH = small ? 220 : 310;
    }
    let h = Math.round(Core.rand(minH, Math.max(minH, maxH)));
    w = Math.min(w, Math.max(140, vw - 12));
    h = Math.min(h, Math.max(110, vh - 86));

    const origin = o.origin;
    let left, top;
    if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && origin.x > 0 && origin.y > 0) {
      left = origin.x - w / 2 + Core.rand(-55, 55);
      top = origin.y - 20 + Core.rand(-35, 45);
    } else {
      left = Core.rand(8, Math.max(8, vw - w - 8));
      top = Core.rand(90, Math.max(90, vh - h - 18));
    }
    left = Core.clamp(left, 4, Math.max(4, vw - w - 4));
    top = Core.clamp(top, 74, Math.max(74, vh - h - 8));

    const seed = Math.floor(Math.random() * 1e9) || 1;
    const title = kind === 'photo' ? Core.pick(PHOTO_TITLES)
      : kind === 'alert' ? Core.pick(ALERT_TITLES)
      : Core.pick(VIDEO_TITLES);
    const app = kind === 'photo' ? '🖼️' : kind === 'alert' ? '⚠️' : '▶️';

    const node = document.createElement('div');
    node.className = 'troll-window kind-' + kind;
    node.style.width = w + 'px';
    node.style.height = h + 'px';
    node.style.left = Math.round(left) + 'px';
    node.style.top = Math.round(top) + 'px';
    node.style.zIndex = String(++zTop);
    node.style.setProperty('--rot', Core.rand(-5, 5).toFixed(2) + 'deg');
    node.innerHTML =
      '<div class="tw-titlebar">' +
        '<span class="tw-app">' + app + '</span>' +
        '<span class="tw-title">' + title + '</span>' +
        '<button class="tw-close" type="button" aria-label="close">✕</button>' +
      '</div>' +
      '<div class="tw-body"></div>';

    const bodyEl = node.querySelector('.tw-body');
    const entry = {
      el: node, kind: kind, canvas: null, ctx: null, visual: null, lastDraw: -1,
      left: left, top: top, w: w, h: h
    };

    if (kind === 'alert') {
      bodyEl.innerHTML =
        '<div class="tw-alert">' +
          '<div class="tw-alert-emoji">' + Core.pick(['⚠️', '💀', '🤡', '😈', '🚨']) + '</div>' +
          '<div class="tw-alert-msg">' + Core.pick(Core.ALERTS) + '</div>' +
          '<button class="tw-alert-btn" type="button">OK</button>' +
        '</div>';
    } else {
      const canvas = document.createElement('canvas');
      canvas.className = 'tw-canvas';
      bodyEl.appendChild(canvas);
      if (kind === 'video') {
        const bar = document.createElement('div');
        bar.className = 'tw-video-bar';
        bar.innerHTML = '<i></i>';
        bodyEl.appendChild(bar);
      }
      entry.canvas = canvas;
      entry.ctx = canvas.getContext('2d');
      entry.visual = Core.makeVisual(seed, kind === 'photo' ? 'photo' : 'video');
    }

    const closeBtn = node.querySelector('.tw-close');
    closeBtn.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (state === 'visual') engage(e);
      if (state !== 'active') return;
      pumpAudio();
      spawnWindow({ origin: { x: left + w / 2 + Core.rand(-60, 60), y: top + h / 2 } });
      spawnWindow({ origin: { x: left + w / 2 + Core.rand(-80, 80), y: top + h / 2 } });
      spawnToast(Core.pick(['NICE TRY 😹', 'CLOSE DENIED', 'NOPE', 'L + RATIO']));
      if (audio && audio.ctx && audio.ctx.state === 'running') {
        try { audio.blip(); audio.blip(); } catch (err) { /* ignore */ }
      }
      node.classList.remove('shake');
      void node.offsetWidth;
      node.classList.add('shake');
    });

    const alertBtn = node.querySelector('.tw-alert-btn');
    if (alertBtn) {
      alertBtn.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (state === 'visual') engage(e);
        if (state !== 'active') return;
        pumpAudio();
        const msg = node.querySelector('.tw-alert-msg');
        if (msg) msg.textContent = Core.pick(Core.AFTER_ALERT);
        spawnWindow({ origin: { x: left + w / 2 + Core.rand(-60, 60), y: top + h / 2 } });
        spawnWindow({ origin: { x: left + w / 2 + Core.rand(-80, 80), y: top + h / 2 } });
        spawnToast('IT WAS A LIE 🤡');
        node.classList.remove('shake');
        void node.offsetWidth;
        node.classList.add('shake');
      });
    }

    node.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      node.style.zIndex = String(++zTop);
      if (state === 'visual') engage(e);
      if (state !== 'active') return;
      pumpAudio();
      if (kind !== 'alert') {
        spawnWindow({
          origin: { x: e.clientX || left + w / 2, y: e.clientY || top + h / 2 }
        });
      } else {
        spawnToast(Core.pick(Core.TOASTS));
      }
    });

    el.windowLayer.appendChild(node);
    sizeCanvasEntry(entry);
    windowsRegistry.push(entry);
    updateHud();
    return entry;
  }

  function spawnBurst(n, origin) {
    const count = Math.max(1, n || 1);
    for (let i = 0; i < count; i++) {
      spawnWindow({ origin: origin || null });
    }
  }

  /* ---------------- timers ---------------- */

  function clearTimers() {
    for (const id of timers) clearInterval(id);
    timers = [];
  }

  const PROGRESS_LINES = [
    "TROLLING... DON'T PANIC",
    'DECRYPTING YOUR PATIENCE',
    'UPLOADING MEMES',
    'ESCAPE: 404',
    'VOLUME: YES',
    'TABS: NEVER ENOUGH'
  ];

  function startTimers(withPopups) {
    clearTimers();
    timers.push(setInterval(function () {
      if (state !== 'active') return;
      if (Math.random() < 0.82) spawnWindow();
    }, 860));
    timers.push(setInterval(function () {
      if (state === 'idle') return;
      if (Math.random() < 0.8) spawnFakeTabs(1);
    }, 640));
    timers.push(setInterval(function () {
      if (state === 'idle') return;
      cycleMega();
    }, 390));
    timers.push(setInterval(function () {
      if (state === 'idle') return;
      if (Math.random() < 0.55) spawnToast(Core.pick(Core.TOASTS));
      if (Math.random() < 0.3) glitchPulse();
      if (Math.random() < 0.3) flashPulse();
    }, 1600));
    timers.push(setInterval(function () {
      if (state === 'idle') return;
      progressPct = (progressPct + 0.6 + Math.random() * 2.3) % 101;
      el.progressBar.style.width = progressPct.toFixed(1) + '%';
      el.progressLabel.textContent = progressPct > 92
        ? 'ALMOST DONE (LIE)'
        : Core.pick(PROGRESS_LINES);
    }, 540));
    timers.push(setInterval(function () {
      if (state === 'idle') return;
      updateHud();
    }, 420));
    if (withPopups) {
      timers.push(setInterval(function () {
        if (state === 'active' && Math.random() < 0.55) spawnPopup();
      }, 2100));
      timers.push(setInterval(function () {
        if (state === 'active' && Math.random() < 0.45) spawnPopup();
      }, 3700));
    }
    timers.push(setInterval(function () {
      if (state !== 'visual') return;
      if (Math.random() < 0.7) spawnWindow();
      if (Math.random() < 0.5) spawnFakeTabs(1);
    }, 1050));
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
    const target = document.documentElement;
    if (document.pointerLockElement === target || !target.requestPointerLock) return;
    try {
      const p = target.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) {
        p.catch(function () {
          try {
            const p2 = target.requestPointerLock();
            if (p2 && p2.catch) p2.catch(function () {});
          } catch (err) { /* ignore */ }
        });
      }
    } catch (err) {
      try { target.requestPointerLock(); } catch (e2) { /* ignore */ }
    }
  }

  function reacquire() {
    if (LAB) return;
    const now = performance.now();
    if (now - lastReacquireAt < 320) return;
    lastReacquireAt = now;
    requestFs();
    requestLock();
  }

  /* ---------------- state transitions ---------------- */

  function pumpAudio() {
    if (!SILENT && audio) audio.ensure();
  }

  function originFromEvent(e) {
    if (!e) return null;
    if (typeof e.clientX === 'number' && typeof e.clientY === 'number' && (e.clientX || e.clientY)) {
      return { x: e.clientX, y: e.clientY };
    }
    if (typeof e.x === 'number' && typeof e.y === 'number' && (e.x || e.y)) {
      return { x: e.x, y: e.y };
    }
    return null;
  }

  function engage(event) {
    if (state === 'active') return;
    const fromVisual = state === 'visual';
    state = 'active';
    lsSet(STORE_ARM, '1');
    writeBudget(0);
    buffer = '';
    lastPopupAt = 0;
    lastReacquireAt = performance.now();
    document.body.dataset.state = 'active';
    el.chaos.hidden = false;
    el.chaos.classList.remove('is-visual');
    el.chaos.classList.add('is-active');
    setTip('click / move / breathe → more troll', false);

    if (!fromVisual) {
      el.gate.classList.remove('gate-in');
      el.gate.classList.add('gate-out');
      clearTimeout(gateHideTimer);
      gateHideTimer = setTimeout(function () {
        if (state === 'active') el.gate.hidden = true;
      }, 290);
    } else {
      el.gate.hidden = true;
    }

    progressPct = Core.rand(2, 12);
    el.progressBar.style.width = progressPct + '%';
    if (!audio) audio = new Core.ChaosAudio({ master: 0.86 });
    pumpAudio();
    requestFs();
    requestLock();
    spawnBurst(fromVisual ? 4 : 6, originFromEvent(event));
    spawnFakeTabs(fromVisual ? 3 : 4);
    spawnPopup({ force: true });
    startTimers(true);
    flashPulse();
    spawnToast(fromVisual ? 'PERSISTED TROLL RESUMED' : 'TROLL MODE: MAX');
    if (!SILENT) {
      try { audio.speak('TROLLED'); } catch (err) { /* ignore */ }
    }
    updateHud();
  }

  function enterVisualResume() {
    state = 'visual';
    document.body.dataset.state = 'armed';
    el.gate.hidden = true;
    el.chaos.hidden = false;
    el.chaos.classList.remove('is-active');
    el.chaos.classList.add('is-visual');
    setTip('TROLL MODE PERSISTED — CLICK ANYWHERE TO CONTINUE', true);
    spawnBurst(4);
    spawnFakeTabs(3);
    startTimers(false);
    spawnToast('PERSISTED TROLL FOUND 👁️');
    updateHud();
  }

  function stopChaos(reason) {
    if (state === 'idle') return;
    state = 'idle';
    lsDel(STORE_ARM);
    lsSet(STORE_BUDGET, '0');
    lsSet(STORE_PANIC, Date.now());
    clearTimeout(gateHideTimer);
    clearTimers();
    try { bus && bus.postMessage({ type: 'panic', reason: reason || 'stop' }); } catch (err) { /* ignore */ }
    for (const win of popupRefs) {
      try { if (win && !win.closed) win.close(); } catch (err) { /* ignore */ }
    }
    popupRefs = [];
    if (audio) {
      try { audio.stop(); } catch (err) { /* ignore */ }
      audio = null;
    }
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (err) { /* ignore */ }
    try {
      if (document.fullscreenElement) {
        const p = document.exitFullscreen();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (err) { /* ignore */ }
    for (const entry of windowsRegistry.slice()) {
      try { entry.el.remove(); } catch (err) { /* ignore */ }
    }
    windowsRegistry = [];
    el.windowLayer.textContent = '';
    el.tabStrip.textContent = '';
    el.toastLayer.textContent = '';
    fakeTabs = 0;
    zTop = 100;
    buffer = '';
    movePool = 0;
    progressPct = 0;
    el.progressBar.style.width = '0%';
    el.chaos.hidden = true;
    el.chaos.classList.remove('is-active', 'is-visual', 'needs-reclaim', 'glitch-pulse');
    document.body.dataset.state = 'idle';
    el.gate.hidden = false;
    el.gate.classList.remove('gate-out');
    el.gate.classList.add('gate-in');
    setTimeout(function () { el.gate.classList.remove('gate-in'); }, 420);
    el.gateHint.innerHTML = 'system restored. the troll is back in the box. <span class="sound-pill">🔊 SOUND ON</span>';
    updateHud();
    resetBootLog();
  }

  /* ---------------- input handlers ---------------- */

  function onPointerDown(e) {
    hasGesture = true;
    if (state === 'idle' || state === 'visual') {
      engage(e);
      return;
    }
    if (state !== 'active') return;
    pumpAudio();
    const now = performance.now();
    if (now - lastGesture < 100) {
      reacquire();
      return;
    }
    lastGesture = now;
    reacquire();
    const origin = originFromEvent(e);
    spawnWindow({ origin: origin });
    spawnWindow();
    spawnFakeTabs(1);
    spawnPopup();
    if (Math.random() < 0.4) spawnToast(Core.pick(Core.TOASTS));
  }

  function onClick(e) {
    if (state === 'idle' || state === 'visual') {
      engage(e);
      return;
    }
    if (state === 'active') {
      pumpAudio();
      reacquire();
    }
  }

  function onKeyDown(e) {
    if (state === 'idle') return;
    hasGesture = true;
    let resumed = false;
    if (state === 'visual') {
      engage(e);
      resumed = true;
    }
    if (state !== 'active') return;

    let ch = '';
    if (e.code === 'Digit6' || e.key === '6') ch = '6';
    else if (e.code === 'Digit7' || e.key === '7') ch = '7';
    else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) ch = e.key.toLowerCase();
    if (ch) {
      buffer = (buffer + ch).slice(-12);
      if (buffer.endsWith('6767')) {
        e.preventDefault();
        stopChaos('panic');
        return;
      }
    }
    e.preventDefault();
    if (e.repeat) return;
    pumpAudio();
    if (!resumed) reacquire();
    const now = performance.now();
    if (now - lastKeySpawn < 125) return;
    lastKeySpawn = now;
    const origin = originFromEvent(e);
    spawnWindow({ origin: origin });
    spawnWindow();
    spawnFakeTabs(1);
    spawnPopup();
    if (Math.random() < 0.3) spawnToast(Core.pick(Core.TOASTS));
  }

  function onMouseMove(e) {
    if (state !== 'active' && state !== 'visual') return;
    let dx = 0;
    let dy = 0;
    if (typeof e.movementX === 'number' && typeof e.movementY === 'number') {
      dx = e.movementX;
      dy = e.movementY;
    } else {
      dx = e.clientX - lastX;
      dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    }
    const dist = Math.abs(dx) + Math.abs(dy);
    if (dist < 0.5) return;
    movePool += dist;
    const now = performance.now();

    if (state === 'visual') {
      if (now - lastMoveSpawn > 150 && movePool >= 60) {
        lastMoveSpawn = now;
        movePool = 0;
        spawnWindow({ origin: { x: e.clientX || Core.rand(0, innerWidth), y: e.clientY || Core.rand(0, innerHeight) } });
        if (Math.random() < 0.45) spawnFakeTabs(1);
      }
      return;
    }

    if (now - lastMoveSpawn > MOVE_WINDOW_GAP && movePool >= 55) {
      lastMoveSpawn = now;
      movePool -= 55;
      let origin;
      if (document.pointerLockElement) {
        origin = { x: Core.rand(innerWidth * 0.2, innerWidth * 0.8), y: Core.rand(innerHeight * 0.25, innerHeight * 0.8) };
      } else {
        origin = { x: e.clientX, y: e.clientY };
      }
      spawnWindow({ origin: origin });
      if (Math.random() < 0.5) spawnFakeTabs(1);
    }

    if (now - lastMovePopup > MOVE_POPUP_GAP && movePool >= 110) {
      movePool = 0;
      lastMovePopup = now;
      spawnPopup();
      spawnFakeTabs(1);
    }
  }

  function onWheel(e) {
    if (state !== 'active') return;
    e.preventDefault();
    pumpAudio();
    reacquire();
    const now = performance.now();
    if (now - lastGesture < 85) return;
    lastGesture = now;
    const origin = originFromEvent(e);
    spawnWindow({ origin: origin });
    spawnFakeTabs(1);
    spawnPopup();
    if (Math.random() < 0.35) spawnToast('SCROLL? TROJAN HORSE?');
    if (now - lastScrollGlitch > 900) {
      lastScrollGlitch = now;
      glitchPulse();
    }
  }

  function onContextMenu(e) {
    if (state === 'idle') return;
    e.preventDefault();
    if (state === 'visual') { engage(e); return; }
    pumpAudio();
    reacquire();
    const origin = originFromEvent(e);
    spawnWindow({ origin: origin });
    spawnWindow();
    spawnFakeTabs(1);
    spawnPopup();
    spawnToast('RIGHT CLICK DENIED');
  }

  function onBeforeUnload(e) {
    if (hasGesture && (state === 'active' || state === 'visual')) {
      e.preventDefault();
      e.returnValue = 'TROLL MODE ACTIVE. LEAVE ANYWAY?';
      return e.returnValue;
    }
  }

  function onPageHide() {
    if (state !== 'idle') {
      try { bus && bus.postMessage({ type: 'panic', reason: 'pagehide' }); } catch (err) { /* ignore */ }
    }
  }

  function onFullscreenChange() {
    if (state !== 'active' || LAB) return;
    if (!document.fullscreenElement) {
      setTip('FULLSCREEN ESCAPED? CLICK ANYWHERE TO RECLAIM', true);
      spawnToast('FULLSCREEN ESCAPE DENIED — CLICK');
    } else if (!document.pointerLockElement) {
      setTip('MOUSE PAROLE DENIED — CLICK TO RE-LOCK', true);
    } else {
      setTip('click / move / breathe → more troll', false);
    }
  }

  function onLockChange() {
    if (state !== 'active' || LAB) return;
    if (!document.pointerLockElement) {
      if (!el.chaos.classList.contains('needs-reclaim')) {
        setTip('MOUSE PAROLE DENIED — CLICK TO RE-LOCK', true);
      }
      spawnToast('CURSOR ESCAPE ATTEMPT LOGGED');
    } else if (document.fullscreenElement || document.fullscreenElement === null) {
      if (document.fullscreenElement) setTip('click / move / breathe → more troll', false);
    }
  }

  function onVisibility() {
    if (state === 'active' && !document.hidden) {
      pumpAudio();
      spawnToast('WELCOME BACK 😈');
      spawnWindow();
      spawnWindow();
      spawnFakeTabs(2);
    }
  }

  function onFocus() {
    if (state === 'active') pumpAudio();
  }

  function onResize() {
    resizeMatrix();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (state === 'idle') return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      for (const entry of windowsRegistry) {
        entry.left = Core.clamp(entry.left, 4, Math.max(4, vw - entry.w - 4));
        entry.top = Core.clamp(entry.top, 74, Math.max(74, vh - entry.h - 8));
        entry.el.style.left = entry.left + 'px';
        entry.el.style.top = entry.top + 'px';
        sizeCanvasEntry(entry);
      }
      spawnFakeTabs(1);
      while (el.tabStrip.children.length > fakeTabsLimit()) el.tabStrip.firstElementChild.remove();
      fakeTabs = el.tabStrip.children.length;
      updateHud();
    }, 200);
  }

  function onMessage(ev) {
    const data = ev.data || {};
    if (data.type === 'spawn-request' && state === 'active') {
      spawnPopup();
    }
    if (data.type === 'panic' && state !== 'idle' && data.reason !== 'boot') {
      stopChaos('panic');
    }
  }

  /* ---------------- service worker ---------------- */

  function registerSW() {
    if (LAB || qs.get('nosw') === '1') return;
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    const doRegister = function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    };
    if (document.readyState === 'complete') doRegister();
    else window.addEventListener('load', doRegister, { once: true });
  }

  /* ---------------- init ---------------- */

  function attachListeners() {
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('click', onClick, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyDown, { capture: true, passive: false });
    window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('contextmenu', onContextMenu, { capture: true });
    window.addEventListener('dragstart', function (e) { if (state !== 'idle') e.preventDefault(); }, true);
    window.addEventListener('selectstart', function (e) { if (state !== 'idle') e.preventDefault(); }, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('pointerlockerror', function () {
      if (state === 'active' && !LAB) spawnToast('POINTER LOCK REFUSED — CLICK AGAIN');
    });
    if (bus) bus.onmessage = onMessage;
  }

  function init() {
    attachListeners();
    resizeMatrix();
    resetBootLog();
    try { if (bus) bus.postMessage({ type: 'panic', reason: 'boot' }); } catch (err) { /* ignore */ }
    registerSW();
    requestAnimationFrame(loop);
    updateHud();

    if (lsGet(STORE_ARM) === '1') {
      enterVisualResume();
    }

    window.__troll = {
      engage: function () { engage(); },
      stop: function () { stopChaos('debug'); },
      state: function () { return state; },
      stats: function () {
        return {
          state: state,
          windows: windowsRegistry.length,
          fakeTabs: fakeTabs,
          popupsAlive: alivePopups(),
          budget: readBudget(),
          audio: audio && audio.ctx ? audio.ctx.state : (SILENT ? 'silent' : 'none')
        };
      },
      spawnWindow: spawnWindow,
      spawnFakeTabs: spawnFakeTabs
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
