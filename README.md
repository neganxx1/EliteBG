# TROLL.EXE

Built by Olivia — https://discord.gg/ojailbreaks

A browser-only prank site with a hacker-terminal gate. One click and the visitor is inside the chaos:
fullscreen, locked mouse, procedural troll "videos" / "photos" / alert windows, fake tabs, loud synthesized
sound, and real popup tabs (when the browser allows them).

Zero build step, zero dependencies. Static files + a tiny Node server for local/LAN play.

> Play it only on your own machine or on people who agreed to be pranked. It is loud, obnoxious and tries to
> trap focus, cursor and fullscreen. Escape hatch is built in — see [Panic](#panic--how-to-get-out).

---

## Run it

Requirements: Node.js 18+ (tested on v26.14.0).

```powershell
# from this folder
npm start              # starts server and opens http://localhost:6767/
# or
node server.mjs        # same server, no auto-open
PORT=6768 node server.mjs   # different port
```

`start.bat` also launches it on Windows.

| URL | What it is |
|---|---|
| `http://localhost:6767/` | The actual troll gate |
| `http://localhost:6767/?fresh=1` | Reset saved switch + popup budget |
| `http://localhost:6767/?sound=0&popups=0` | Dry-ish mode (visual chaos only) |
| `http://localhost:6767/?test=1&popups=0&nosw=1` | Lab mode: no fullscreen, no pointer lock, no audio, no popups, no service worker, no save-resume |
| `http://localhost:6767/popup.html?seed=6767&test=1&popups=0&sound=0` | Popup tab page by itself (test) |

LAN: the server prints `lan: http://<your-ip>:6767/` so another device on the same Wi-Fi can open it.
Note: Service Worker / PWA install needs `https` or `localhost`. Plain `http://192.168.x.x` still works online
but won't cache offline. For network testing, put it behind HTTPS (Caddy, Cloudflare Tunnel, etc.).

---

## What happens when the victim clicks

1. Audio context, fullscreen (`requestFullscreen`, `navigationUI: 'hide'`) and pointer lock are requested
   directly inside the click handler — that is what makes browsers allow them.
2. The gate glitches away and the chaos layer starts:
   - fullscreen matrix-rain canvas with hue-cycling neon rain,
   - giant spinning emoji behind everything,
   - fake browser tab strip that fills up with fake tabs (`troll.exe`, `YOU_ARE_MINE.mp4`, ...),
   - in-page draggable-looking (not draggable) troll windows:
     - `video` windows — animated procedural canvas with emoji, cycling captions, REC counter, scanlines,
       glitch specks, fake progress bar,
     - `photo` windows — same generator frozen to a slideshow rate, labelled `IMG_xxxx.JPG`,
     - `alert` dialog windows — fake system alerts whose OK button always lies and multiplies.
   - toast notifications, flash pulses, layer glitch bursts, fake progress bar with lying labels,
   - HUD showing tabs / windows / audio / `NO ESCAPE`.
3. Loud sound starts (`ChaosAudio` in `chaos-core.js`):
   - four layered oscillators + filtered noise through a compressor:
     siren (sawtooth with LFO), bass pulse, low growl through resonant filter, noise wash,
   - random `blip` glitches every 160 ms and occasional detuned stabs,
   - `speechSynthesis` shouting random phrases ("TROLLED", "NO ESCAPE", "HAHAHA HAHA", ...) when a voice is available.
   No external media files — all generated live with WebAudio.
4. Real popup tabs start opening (`popup.html?seed=...`) via `window.open` with random screen positions. First
   popup opens inside the click gesture; later ones are rate-limited (480 ms cooldown) and budgeted.
5. Cursor is hidden with CSS (`cursor: none !important` on `body[data-state]` and everything under it).
6. Every input makes it worse:
   - move mouse → smoke trails of new windows + popups,
   - click (left/right/middle) → windows + fake tabs + popup,
   - wheel → new window + glitch pulse + popup,
   - any key → prevents default, spawns windows + popup (rate-limited so it stays usable),
   - closing a window / fake tab / clicking alert OK → it multiplies instead.
7. **Fake videos / photos**: the victim might call them "videos and photos" — they are 100% generated canvas
   animations: colorful radial gradient, hazard stripes, giant emoji, glitching multi-color caption, REC
   counter for videos, scanlines. No external images/videos needed, works offline. Emojis/captions cover
   troll, clown, skull, devil, 😹, 💀, 🍑, "6767", "TROLLED", "TA7 FAL FIKH", "MA KAYNCH LHROUB", etc.

### Armed-mode persistence

`localStorage.troll_armed_v1 = "1"` is set on first click and only cleared by a panic code or `?fresh=1`.
On reload / reopening the page:

- If `troll_armed_v1 === "1"`, the gate skips the "waiting for one click" screen and shows the chaos
  immediately in **visual-resume** mode (windows, fake tabs, title spin, tip "TROLL MODE PERSISTED — CLICK
  ANYWHERE TO CONTINUE").
- One more click resumes the full active troll (audio, fullscreen, pointer lock, popups, timers).
- Because the switch is saved, closing and reopening the tab still lands in visual mode until someone enters
  the panic code or clears site data.
- Service Worker (`sw.js`, `troll-exe-v1`) pre-caches the entire site during idle so it loads offline; manifest
  declares `display: fullscreen` and icons for PWA install.

This is what "even after restart it trolls" means in practice: **browser-side persistence** (reload, reopen,
reinstall as PWA, offline). A website cannot silently start itself after an OS reboot — browser sandbox, and
this project deliberately does not do OS startup persistence or filesystem access. See [Scope & limits](#scope--limits).

---

## Panic — how to get out

| Action | Result |
|---|---|
| Type `6767` anywhere while the troll is active | **Panic code**: stops audio, closes tracked popups, exits fullscreen/pointer lock, clears timers, removes windows, restores the gate, shows "system restored". Also sends a BroadcastChannel/localStorage panic to popup tabs. |
| Close / reload the tab | Works but `beforeunload` asks "TROLL MODE ACTIVE. LEAVE ANYWAY?" in the main page and popups (popups stay armed until panic or `?fresh=1`). Reload will land you in visual-resume because the armed flag persists. |
| `?fresh=1` | Clears armed flag, popup budget and panic timestamp, starts clean. |
| Close popup tabs | Closing the last popup may show "SYSTEM RESTORED" inside it (browser may block `window.close()` for non-script-opened tabs). |
| Hold `Esc` | Leaves fullscreen / pointer lock (browser security), but the troll keeps running and overlays a tip; next click re-requests both. **It does not stop the troll.** |
| Kill the browser / task manager | Always works — websites cannot prevent that. Reopening the page re-enters visual mode until the panic code is typed or site data is cleared. |

Panic is intentionally only the sequence `6767`. The popup page can also be stopped from devtools with
`window.__trollPopup.stop()` or via the same broadcast panic.

---

## Scope & limits (be honest with your victim... or not)

This is a **browser prank**, not malware:

- Cannot start after an OS reboot, cannot touch files, cannot install anything, cannot stop Alt+F4/Ctrl+W/Task
  Manager. "Persistence" is only `localStorage` + Service Worker cache inside the browser profile.
- Fullscreen and pointer lock always require a real user gesture; the first click provides it. Browser UI can
  still let the user leave fullscreen with Esc; the page re-requests on the next gesture but cannot force it.
- `window.open` popups depend on the browser's popup blocker. First popup opens from the click gesture; if the
  browser blocks later ones, the page falls back to in-page fake windows, the fake tab strip and toasts.
  Budget cap: 16 real popup tabs (`troll_tabs_budget_v1`) so the browser doesn't die. In-page windows cap at 22
  desktop / 12 small screens; fake tabs auto-fit the width.
- Audio uses the Web Audio API and SpeechSynthesis. Browsers require a user gesture before audio starts — that
  is the first click. If the popup's audio is suspended, clicking inside the popup resumes it.
- Pointer lock on Esc / click-out: the overlay asks the victim to click again; it does not re-lock silently
  outside a user gesture.
- `beforeunload` is only set after a real gesture so browsers don't log unnecessary warnings.
- Works on desktop Chrome/Edge; mobile browsers ignore pointer lock and may ignore fullscreen requests, but
  in-page chaos, sounds, tabs and toasts still run.

---

## Project layout

```
.
├─ index.html              gate + chaos DOM
├─ styles.css              hacker terminal + chaos styling (animations, glitch effects, responsive)
├─ chaos-core.js           shared engine: data pools, seeded RNG, ChaosAudio, procedural canvas visuals
├─ app.js                  main controller: state machine, timers, input handlers, fake tabs/windows, popups, persistence
├─ popup.html / .css / .js the popup tab: fullscreen canvas, TROLLED headline, buttons, self-multiplication, panic listener
├─ sw.js                   service worker: caches ALL assets offline, cache-first same-origin
├─ manifest.webmanifest    installable PWA, display fullscreen, icons
├─ icon.svg                favicon + vector logo
├─ icons/icon-192.png       generated PNG icons (via tools/gen-icons.mjs)
├─ icons/icon-512.png
├─ tools/gen-icons.mjs     zero-dependency PNG icon renderer
├─ server.mjs              static server with MIME types, public-file allowlist, path traversal guard, /health
├─ start.bat               Windows double-click launcher
├─ package.json            npm start / serve / test / icons
└─ tests/
   ├─ core.test.mjs        engine + audio fallback + canvas mock tests
   └─ server.test.mjs      HTTP routes, MIME, manifest, HEAD/405, traversal tests
```

---

## Tests & verification

```powershell
npm test          # node --test tests/core.test.mjs tests/server.test.mjs
node tools/gen-icons.mjs
node --check app.js
```

Current result on Node v26.14.0: **14/14 passing**.

| Area | Check | Result |
|---|---|---|
| Core | deterministic RNG, pick/clamp/rand, makeVisual determinism | PASS |
| Canvas | drawVisual video/photo across seeds/times/sizes with strict finite-number mock ctx (tiny 64×48 → 1920×1080) | PASS |
| Audio fallback | missing WebAudio: ensure/blip/stab/speak/stop safe, double stop safe | PASS |
| Server | `/health` JSON, `/` content, all assets + MIME, PNG signatures, manifest fullscreen/icons | PASS |
| Server | 404 missing, 405 POST with Allow, HEAD empty body, path traversal blocked (400/404) | PASS |
| Service Worker | registered + activated + controller on localhost; cache `troll-exe-v1` contains all 12 assets | PASS (browser run) |
| Gate UI | rendered at 525×1233 viewport, terminal + matrix + buttons visible | PASS (screenshot) |
| Active chaos | engaged, 12 in-page windows (video/photo/alert mix), 4+ fake tabs, HUD updates, title spin, zero console errors | PASS (browser run) |
| Persistence | reload with `troll_armed_v1=1` → visual-resume overlay; pointerdown resumes active mode | PASS (browser run) |
| Panic | typing `6 7 6 7` stops chaos, clears armed flag + timers + windows, restores gate, cursor & title | PASS (browser run) |
| Popup page | TROLLED headline, cycling HUD/timing, caption slot, fake marquee, progress bar, pointerdown flash + toast + (mocked) popup request | PASS (browser run) |
| Popup budget | mocked `window.open` — stops after 16, URL/features format verified | PASS (browser run) |
| Audio engine | AudioContext running (48 kHz), 8 audio nodes, 2 timers at master 0.08 test gain; `stop()` clears ctx/nodes/timers | PASS (browser run) |
| Popup stop | `__trollPopup.stop()` replaces document with "SYSTEM RESTORED" overlay | PASS (browser run) |

Things I did not or could not verify here without your desktop browser: real fullscreen + pointer-lock
behaviour on your monitor, actual audible loudness (headless context was run at master 0.08), real OS popup
blocker interaction, mobile Safari. Test those in a normal desktop Chrome/Edge window with the sound low first.

---

## Controls cheat-sheet

| Input | Idle gate | Active troll |
|---|---|---|
| Click / tap | Engages instantly (whole gate is clickable) | Spawns 2 windows, fake tab, popup, maybe toast; re-requests fullscreen + lock |
| Mouse move | Dead gate face | Spawns window per ~55 px of movement (125 ms gap), popup per 110 px (420 ms gap) |
| Scroll wheel | Ignored | Window + fake tab + popup, glitch pulse every 900 ms |
| Any key | Allowed (Tab/F5 etc.) | `preventDefault`, window + fake tab + popup; `6 7 6 7` → **panic stop** |
| Right click | Browser menu | `preventDefault`, spawns 2 windows + popup |
| Closing a troll window / fake tab / alert OK | n/a | Multiplies (2 windows or 2 fake tabs) |
| Leaving fullscreen / pointer lock (Esc) | n/a | Tip warns + toast; click re-requests both |

## Files you may want to tweak

| What | Where |
|---|---|
| Popup budget / cooldowns | `MAX_REAL_TABS`, `POPUP_COOLDOWN`, `MOVE_WINDOW_GAP`, `MOVE_POPUP_GAP` in `app.js` / `popup.js` |
| Master volume | `new Core.ChaosAudio({ master: 0.86 })` in `app.js`; popup same in `popup.js`; compressor/gain layers in `chaos-core.js` |
| Captions / emojis / titles | `EMOJIS`, `CAPTIONS`, `TITLES`, `ALERTS`, `SPEECH`, `TOASTS`, `MARQUEE` at top of `chaos-core.js` |
| Save-resume behavior | `enterVisualResume()` + `STORE_ARM` in `app.js`; boot log lines `BOOT_LINES` |
| Service worker cache version | `CACHE` in `sw.js` (bump after editing cached files) |
| Panic code | `buffer.endsWith('6767')` in `app.js` + `onKeyDown` |
