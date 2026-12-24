/* chaos-core.js — shared engine for troll.exe + popups (classic script, browser + node-testable) */
(function (root) {
  'use strict';

  const EMOJIS = [
    '😈', '🤡', '💀', '👹', '👁️', '😜', '🤪', '🤑', '👻', '🤖', '🧌', '😹',
    '🫠', '🌀', '⚠️', '💥', '🔥', '🦠', '🐸', '🗿', '🍑', '👅', '🫥', '🤌'
  ];

  const CAPTIONS = [
    'TROLLED', 'GET REKT', 'NO ESCAPE', 'L + RATIO', 'HAHAHAHA', 'TOO SLOW', 'GOTCHA',
    'SKILL ISSUE', 'CERTIFIED TROLL', '404: ESCAPE NOT FOUND', 'SYSTEM PWNED', 'EZ CLAP',
    'CLICKED IT', 'GG', 'IN YOUR WALLS', 'TA7 FAL FIKH', 'MA KAYNCH LHROUB', 'MRB7TCH',
    'HCHOUMA 3LIK', '6767'
  ];

  const TITLES = [
    'troll.exe', 'YOU_ARE_MINE.mp4', 'free_robux.jpg', 'not_a_virus.dll',
    'troll_cam_01.mp4', 'homework_final.docx', 'big_brain.gif', 'certified_clown.png',
    'L_ratio.wav', 'bonk.mp4', 'brainrot_loop.mp4', 'screenshot_6767.png'
  ];

  const ALERTS = [
    'YOU HAVE BEEN TROLLED',
    'CLICK OK TO UNDO (LIE)',
    'CRITICAL TROLL OVERLOAD',
    'ERROR 6767: ESCAPE NOT FOUND',
    'YOUR CURSOR HAS BEEN CONFISCATED',
    'THIS IS NOT A DRILL',
    'nice pc. shame if something happened to it',
    'bro really thought he could escape 💀'
  ];

  const AFTER_ALERT = [
    'TOLD YOU IT WAS A LIE', 'OK DID NOTHING', 'TROLL LEVEL: ∞', 'ESCAPE STILL NOT FOUND',
    'HAHAHAHAHAHA', 'WAIT FOR IT...', 'CERTIFIED SKILL ISSUE'
  ];

  const SPEECH = [
    'TROLLED', 'NO ESCAPE', 'HA HA HA HA', 'YOU CLICKED IT', 'GET REKT', '6767',
    'TOO SLOW', 'HAHAHAHAHA', 'I AM IN YOUR WALLS'
  ];

  const TOASTS = [
    'TROLLED', 'TAB +1', 'NICE TRY', 'L + RATIO', 'MAXIMUM TROLL', 'VOLUME LOCKED',
    'ESCAPE DENIED', 'HAHAHAHA', '6767', 'SYSTEM PWNED (NOT REALLY)', 'SKILL ISSUE',
    'CURSOR: WHERE?', 'GOOD LUCK 💀'
  ];

  const MARQUEE = [
    'TROLLED', 'NO ESCAPE', 'GET REKT', '6767', 'L + RATIO', 'CLICKED IT', 'HAHAHAHA'
  ];

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(arr, rng) {
    const r = rng ? rng() : Math.random();
    return arr[Math.floor(r * arr.length) % arr.length];
  }

  function rand(min, max, rng) {
    const r = rng ? rng() : Math.random();
    return min + r * (max - min);
  }

  function randInt(min, max, rng) {
    return Math.floor(rand(min, max + 1, rng));
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* ---------------- Audio engine ---------------- */

  class ChaosAudio {
    constructor(opts) {
      const o = opts || {};
      this.masterLevel = o.master == null ? 0.86 : o.master;
      this.ctx = null;
      this.master = null;
      this.nodes = [];
      this.timers = [];
      this.stopped = false;
    }

    ensure() {
      if (this.stopped) return;
      try {
        if (!this.ctx) this.build();
        if (this.ctx && this.ctx.state !== 'running') {
          const p = this.ctx.resume();
          if (p && p.catch) p.catch(function () {});
        }
      } catch (err) { /* audio is never allowed to kill the troll */ }
    }

    build() {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 16;
      comp.ratio.value = 10;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;

      const master = this.master = ctx.createGain();
      master.gain.value = this.masterLevel;
      master.connect(comp);
      comp.connect(ctx.destination);

      /* siren layer */
      const siren = ctx.createOscillator();
      siren.type = 'sawtooth';
      siren.frequency.value = 620;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0.055;
      const sirenLfo = ctx.createOscillator();
      sirenLfo.type = 'sine';
      sirenLfo.frequency.value = 0.55;
      const sirenDepth = ctx.createGain();
      sirenDepth.gain.value = 340;
      sirenLfo.connect(sirenDepth);
      sirenDepth.connect(siren.frequency);
      siren.connect(sirenGain);
      sirenGain.connect(master);

      /* bass pulse */
      const bass = ctx.createOscillator();
      bass.type = 'square';
      bass.frequency.value = 58;
      const bassGain = ctx.createGain();
      bassGain.gain.value = 0.11;
      const bassLfo = ctx.createOscillator();
      bassLfo.type = 'triangle';
      bassLfo.frequency.value = 2.1;
      const bassDepth = ctx.createGain();
      bassDepth.gain.value = 22;
      bassLfo.connect(bassDepth);
      bassDepth.connect(bass.frequency);
      bass.connect(bassGain);
      bassGain.connect(master);

      /* growl layer */
      const growl = ctx.createOscillator();
      growl.type = 'sawtooth';
      growl.frequency.value = 110;
      const growlFilter = ctx.createBiquadFilter();
      growlFilter.type = 'lowpass';
      growlFilter.frequency.value = 420;
      growlFilter.Q.value = 6;
      const growlGain = ctx.createGain();
      growlGain.gain.value = 0.075;
      const growlLfo = ctx.createOscillator();
      growlLfo.type = 'sawtooth';
      growlLfo.frequency.value = 0.19;
      const growlDepth = ctx.createGain();
      growlDepth.gain.value = 70;
      growlLfo.connect(growlDepth);
      growlDepth.connect(growl.frequency);
      growl.connect(growlFilter);
      growlFilter.connect(growlGain);
      growlGain.connect(master);

      /* noise wash */
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 1.1;
      const ng = ctx.createGain();
      ng.gain.value = 0.04;
      const noiseLfo = ctx.createOscillator();
      noiseLfo.type = 'sine';
      noiseLfo.frequency.value = 0.33;
      const noiseDepth = ctx.createGain();
      noiseDepth.gain.value = 800;
      noiseLfo.connect(noiseDepth);
      noiseDepth.connect(bp.frequency);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(master);

      siren.start();
      sirenLfo.start();
      bass.start();
      bassLfo.start();
      growl.start();
      growlLfo.start();
      noise.start();
      noiseLfo.start();
      this.nodes = [siren, sirenLfo, bass, bassLfo, growl, growlLfo, noise, noiseLfo];

      const self = this;
      this.timers.push(root.setInterval(function () { self.blip(); }, 160));
      this.timers.push(root.setInterval(function () { self.speak(); }, 4800));

      ctx.onstatechange = function () {
        if (self.stopped || !self.ctx) return;
        if (self.ctx.state === 'suspended') {
          const p = self.ctx.resume();
          if (p && p.catch) p.catch(function () {});
        }
      };
    }

    blip() {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || this.stopped) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const types = ['square', 'sawtooth', 'triangle'];
      o.type = types[Math.floor(Math.random() * types.length)];
      const f0 = 200 + Math.random() * 1500;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(
        Math.max(40, f0 * (Math.random() < 0.5 ? 0.35 : 2.8)),
        t + 0.16
      );
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.075, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + Math.random() * 0.12);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.32);
      if (Math.random() < 0.18) this.stab();
    }

    stab() {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || this.stopped) return;
      const t = ctx.currentTime;
      const notes = [196, 246.94, 293.66, 392];
      for (let i = 0; i < notes.length; i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.value = notes[i] * (Math.random() < 0.5 ? 1 : 2);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.028, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.4);
      }
    }

    speak(text) {
      if (this.stopped || !('speechSynthesis' in root)) return;
      try {
        const synth = root.speechSynthesis;
        const Utter = root.SpeechSynthesisUtterance;
        if (!Utter) return;
        const u = new Utter(text || SPEECH[Math.floor(Math.random() * SPEECH.length)]);
        u.rate = 0.75 + Math.random() * 0.75;
        u.pitch = 0.25 + Math.random() * 1.7;
        u.volume = 1;
        synth.speak(u);
      } catch (err) { /* ignore */ }
    }

    stop() {
      this.stopped = true;
      for (const id of this.timers) {
        try { root.clearInterval(id); } catch (err) { /* ignore */ }
      }
      this.timers = [];
      try {
        if (root.speechSynthesis) root.speechSynthesis.cancel();
      } catch (err) { /* ignore */ }
      for (const n of this.nodes) {
        try { n.stop(); } catch (err) { /* ignore */ }
        try { n.disconnect(); } catch (err) { /* ignore */ }
      }
      this.nodes = [];
      try { if (this.ctx) this.ctx.close(); } catch (err) { /* ignore */ }
      this.ctx = null;
      this.master = null;
    }
  }

  /* ---------------- Procedural visual ---------------- */

  function makeVisual(seed, kind) {
    const s = (seed >>> 0) || 1;
    const rng = mulberry32(s);
    return {
      seed: s,
      kind: kind || 'video',
      hue: rng() * 360,
      phase: rng() * Math.PI * 2,
      glitchSeed: rng() * 1000,
      title: pick(TITLES, rng),
      firstEmoji: pick(EMOJIS, rng),
      firstCaption: pick(CAPTIONS, rng)
    };
  }

  function drawVisual(ctx, w, h, t, st, kind) {
    if (!ctx || !w || !h || !st) return;
    const k = kind || st.kind || 'video';
    const hue = (st.hue + t * 48) % 360;
    const cx = w * (0.5 + 0.28 * Math.sin(t * 0.9 + st.phase));
    const cy = h * (0.5 + 0.28 * Math.cos(t * 1.1 + st.phase));

    const g = ctx.createRadialGradient(
      cx, cy, Math.min(w, h) * 0.05,
      w / 2, h / 2, Math.hypot(w, h) * 0.65
    );
    g.addColorStop(0, 'hsl(' + hue + ', 100%, 55%)');
    g.addColorStop(0.45, 'hsl(' + ((hue + 90) % 360) + ', 95%, 26%)');
    g.addColorStop(1, 'hsl(' + ((hue + 200) % 360) + ', 95%, 7%)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    /* moving hazard stripes */
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.35 + 0.1 * Math.sin(t * 0.7 + st.phase));
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#000';
    const stripeW = Math.max(24, w * 0.09);
    const shift = (t * 60) % (stripeW * 2);
    for (let x = -w * 1.5 + shift; x < w * 1.5; x += stripeW * 2) {
      ctx.fillRect(x, -h, stripeW, h * 2);
    }
    ctx.restore();

    /* emoji + caption cycle */
    const swap = k === 'photo' ? 1.7 : 0.85;
    const step = Math.floor(t / swap + st.phase * 0.3);
    const rng = mulberry32((st.seed + Math.imul(step, 7919)) >>> 0);
    const emoji = step === 0 ? st.firstEmoji : EMOJIS[Math.floor(rng() * EMOJIS.length)];
    const caption = step === 0 ? st.firstCaption : CAPTIONS[Math.floor(rng() * CAPTIONS.length)];

    const size = Math.min(w, h) * 0.5;
    ctx.save();
    ctx.translate(
      w / 2 + Math.sin(t * 1.7 + st.phase) * w * 0.015,
      h / 2 + Math.cos(t * 1.3 + st.phase) * h * 0.02
    );
    ctx.rotate(Math.sin(t * 2.1 + st.phase) * (k === 'photo' ? 0.07 : 0.16));
    const pulse = 1 + 0.06 * Math.sin(t * 5 + st.phase);
    ctx.scale(pulse, pulse);
    ctx.font = size + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = Math.max(8, size * 0.08);
    ctx.shadowOffsetY = size * 0.05;
    ctx.fillText(emoji, 0, 0);
    ctx.restore();

    /* glitch caption */
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let f = Math.max(14, Math.min(w * 0.15, h * 0.19));
    ctx.font = '900 ' + f + 'px Impact, "Arial Black", "Segoe UI", sans-serif';
    while (ctx.measureText(caption).width > w * 0.92 && f > 10) {
      f -= 2;
      ctx.font = '900 ' + f + 'px Impact, "Arial Black", "Segoe UI", sans-serif';
    }
    const y = h - Math.max(28, h * 0.14);
    const j = Math.sin(t * 23 + st.glitchSeed);
    ctx.fillStyle = '#000';
    ctx.fillText(caption, w / 2 + 2, y + 3);
    ctx.fillStyle = '#00f0ff';
    ctx.fillText(caption, w / 2 - 2.5 - j * 2, y);
    ctx.fillStyle = '#ff2bd6';
    ctx.fillText(caption, w / 2 + 2.5 + j * 2, y);
    ctx.fillStyle = '#f6ff00';
    ctx.fillText(caption, w / 2, y);
    ctx.restore();

    /* top bar */
    const barH = Math.max(18, h * 0.095);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, w, barH);
    ctx.save();
    ctx.font = '700 ' + Math.max(9, barH * 0.46) + 'px ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (k === 'video') {
      const rec = Math.sin(t * 5 + st.phase) > 0;
      ctx.fillStyle = rec ? '#ff3355' : 'rgba(255,51,85,0.35)';
      ctx.beginPath();
      const rr = Math.max(3, barH * 0.16);
      ctx.arc(4 + rr * 2, barH / 2, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eafff4';
      ctx.fillText(
        'REC  ' + String(step).padStart(2, '0') + ':' + String(Math.floor((t * 24) % 60)).padStart(2, '0'),
        8 + rr * 4,
        barH / 2 + 0.5
      );
    } else {
      ctx.fillStyle = '#eafff4';
      ctx.fillText('IMG_' + String(1000 + (st.seed % 9000)) + '.JPG', 8, barH / 2 + 0.5);
    }
    ctx.restore();

    /* scanlines */
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);

    /* glitch speckles */
    const srng = mulberry32((st.seed + Math.floor(t * 12) * 1337) >>> 0);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(0,240,255,0.35)' : 'rgba(255,43,214,0.35)';
      ctx.fillRect(srng() * w, srng() * h, 6 + srng() * w * 0.18, 2 + srng() * 4);
    }
  }

  root.TrollCore = {
    EMOJIS, CAPTIONS, TITLES, ALERTS, AFTER_ALERT, SPEECH, TOASTS, MARQUEE,
    mulberry32, pick, rand, randInt, clamp,
    ChaosAudio, makeVisual, drawVisual
  };
})(typeof window !== 'undefined' ? window : globalThis);
