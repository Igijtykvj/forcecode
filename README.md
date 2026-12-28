# Forcecode

A **Zen Browser / Firefox Sine JS mod** that turns doomscrolling on **X, Facebook, Instagram, and Threads** into Codeforces practice.

## How It Works

### 1. Hard Daily Social Gate
- Every local calendar day (`YYYY-MM-DD`), Forcecode assigns **1 unsolved Codeforces problem** (default **`1800–2200`**, excluding `*special` problems, with **1 free reroll**).
- Social feeds (`x.com`, `twitter.com`, `facebook.com`, `instagram.com`, `threads.net`, `threads.com`) stay blocked until you get an `OK` verdict on today's Daily Problem.
- **Exempt from the Daily Gate**: DMs (`/messages`, `/messenger`, `/direct`) and all non-social websites.
- Tracks your **Daily Streak** (`currentStreak` and `bestStreak`).

### 2. Activity-Gated & Scroll-Aware Heat Meter v2 (`0%` → `100%`)
Once today's Daily Problem is solved, social feeds unlock under a behavioral heat meter backed by a lightweight Zen-compatible frame script (`telemetry-frame.js`, injected only into X, Facebook, Instagram, and Threads tabs):

- **Strict OS Input Idle (`30s`)**: Heat *only* rises when Zen Browser is focused, the active tab is a monitored social feed, AND OS input idle time (`nsIUserIdleService.idleTime`) is `< 30s`. Leaving Facebook open and walking away adds **0 heat** (even if a video autoplays).
- **Scroll-Aware & Short-Form Video Rates**:
  - **Dedicated DMs** (`/messages`, `/messenger`, `/direct`): **`0×`** (exempt from Daily Social Gate and never trigger re-check penalties).
  - **Chatting / Reading Still** (`< 150px` main feed scroll in 15s — e.g. slow reading or typing in a Facebook floating popup): **`0.35×`** (does not advance trance momentum or re-check dwell, so chatting/reading never triggers re-check penalties).
  - **Session Momentum on Active Feed Scrolling**: **`0.7×`** Quick rest (first 2 min) → **`1.0×`** Scrolling (2–5 min) → **`1.35×`** Trance ramp (5+ min continuous).
  - **Reels / Watch** (`/reel`, `/reels`, `/watch`): **`2.2×`** base, escalating to **`3.0×`** when rapid-flicking (`>= 3` video switches/min).
- **Dwell-Gated Compulsive Re-Check**: Brief `< 10s` peeks (with `< 800px` scroll) and non-scrolling reading/chatting (`0.35×`) or dedicated DMs (`0×`) are ignored. Once you actively scroll the feed or watch Reels for **`>= 10s` OR `>= 800px` scrolled** (after being away `>= 15s`), a visit is logged in a rolling `30 min` window: visits `1–2` are free, then **`+6`** (3rd), **`+10`** (4th), **`+14`** (5th+).
- **Cooldown**: After **`60s`** of inactivity or non-social browsing, session momentum resets and heat drains at **`0.5×`** back to `0%`.
- **Zen-Native HUD**: A razor-thin top heat edge + quiet Zen toast shows live heat & behavior state (`Reels 2.2×`, `Trance 1.35×`, etc.), and clicking the toolbar button opens a compact Zen-native popover.

### 3. Hard Focus Mode (`100%` Heat)
- Crossing `100%` heat enters **Hard Focus Mode**, blocking the **entire browser** except `codeforces.com` (plus any custom domains you add in Sine preferences) until you solve the assigned lock problem (default **`1600–2000`**, **1 free reroll**).
- **Same-Day Escalation**: Each repeat doomscroll lock on the same day bumps the rating range by **`+100`** (capped at `3500`).
- **High-Friction Emergency Pause**: Need to handle something urgent? Open **Emergency Pause** on the lock screen, wait a **60-second countdown**, and type the confirmation phrase to unlock non-social sites for **15 minutes** (social feeds stay blocked, and Hard Focus Mode resumes with the same problem when the timer expires).

### 4. Embedded Codeforces Reader & One-Click VS Code / CPH Launch
- **Embedded Codeforces Browser Pane**: Both the Daily Gate and Hard Focus Mode curtains embed a live Codeforces `<browser>` pane directly inside the Zen overlay (native MathJax, native Cloudflare check if prompted, and inline submission without leaving the lock screen), topped by a compact Zen-native action bar (**Open in VS Code**, **Check submission**, **Reload**, **Open in tab**, **Reroll**). A passive read-only frame script (`cf-capture-frame.js`) captures sample test cases once `.problem-statement` loads so CPH receives full examples.
- **One-Click "Open in VS Code" (CPH + `.cpp` Fallback)**: Configure your local workspace folder in **Sine → Forcecode → VS Code & CPH Integration**:
  - Opens your workspace via `vscode://file/...` and POSTs the Competitive Companion JSON payload (problem metadata + parsed samples) to **CPH** on `http://127.0.0.1:27121/` with a 45-second cold-start retry window, live elapsed timer, and an inline **Open .cpp now** escape hatch.
  - If CPH is disabled, cancelled via **Open .cpp now**, or doesn't respond, Forcecode automatically creates `<folder>/<contestId><index>.cpp` (using your optional `.cpp` template or a C++20 starter) and opens the file directly in VS Code.

---

## Installing in Zen Browser (with Sine)

### Local Install (Recommended, Windows)
Run one command from this repo — it builds a self-contained 4-file package into `dist/` (with `telemetry-frame.js` and `cf-capture-frame.js` inlined as `data:` URIs), auto-detects your Zen Browser profile from `%APPDATA%\zen\profiles.ini`, links `<ZenProfile>\chrome\sine-mods\forcecode` → `dist\`, and registers Forcecode in Sine's `mods.json` (backing up `mods.json` first and setting `"no-updates": true`):

```powershell
# Production install (links dist/ and registers in Sine mods.json)
npm run install:zen

# Debug install (enables Debug Tools UI, 3s Emergency Pause, live logs)
npm run install:zen:debug

# Inspect detected profile, junction target, build mode, and Sine preflight checks
npm run status:zen

# Remove junction and mods.json entry (preserves dist/ and forcecode-state.json)
npm run uninstall:zen
```

Pass `-- --profile <name-or-path>` if you have multiple Zen profiles (e.g. `npm run install:zen -- --profile "Default (release)"`). After editing `src/`, just run `npm run build` (or `npm run build:debug`) and restart Zen — `dist/` updates in place through the junction.

1. **Required for non-store Sine JS mods**: Enable **`sine.allow-unsafe-js`** (`true`) in Sine settings (Allow external/unsafe JS) or via `about:config` — Sine skips scripts from non-store mods unless this preference is enabled. Then restart Zen Browser.
2. Open **Sine → Forcecode settings** and enter your **Codeforces handle**. Forcecode stays in setup mode (non-blocking) until your handle is configured.

### Fast Smoke-Test Settings
For quick testing, temporarily set in Sine → Forcecode settings:
- **Max Continuous Minutes**: `1`
- **OS Idle Threshold (seconds)**: `10`

### Recovery / Escape Hatch
`forcecode.lock.guardSettings` is **off by default** so `about:preferences` stays reachable while testing. If you enable Settings Guard and ever need an emergency recovery, start Zen Browser in **Troubleshoot Mode** (`zen --safe-mode`) or remove `<ZenProfile>\chrome\sine-mods\forcecode\`.

---

## Development, Debug Build & Testing

Zero external npm dependencies (requires Node 20+):

```powershell
# Standard production bundle -> forcecode.uc.mjs
npm run build

# Debug bundle -> forcecode.uc.mjs (enables Debug Tools UI, 3s Emergency Pause,
# [Forcecode DEBUG] console logs, and window.ForcecodeDebug API)
npm run build:debug

# Syntax-check the generated bundle
npm run check

# Run unit tests (URL matcher, heat meter, idle behavior, Daily Problem, CF API)
npm test
```

### Debug Tools (Quick Testing in Zen Browser)
When built with `npm run build:debug` (or when **Enable Debug Tools** is checked in Sine → Forcecode preferences):
- A floating **Forcecode Debug Panel opens automatically by default** in the bottom-right corner of the viewport (stays visible above lock overlays and works in Zen Compact Mode—no keyboard shortcuts needed, collapsible with `−`/`+`).
- Includes live telemetry (`mode`, `heat%`, `OS idle`, `focus`, `url match`, `daily`, `lock`), a **built-in scrollable live log viewer** (`Clear Log`), and one-click controls: **`Set Handle (tourist)`**, **`+25% Heat`**, **`Trigger Lock`**, **`Mock Daily AC`**, **`Mock Lock AC`**, **`Sim Idle (40s)`**, **`Modal`**, and **`Reset State`**.
- **Emergency Pause** uses a **3-second** countdown (instead of 60s) with an **`Auto-Fill Phrase`** button.
- Run `npm run build` before normal daily use to strip the always-on debug flag.

---

## System Overview
Forcecode is a zero-dependency Zen Browser / Firefox Sine JS mod structured into three layers:
1. **Pure Domain Core** (`./src/core/README.md`): URL classification, Codeforces API & problem selection, Daily Problem rollover/streaks, Heat Meter v2 scoring, safe HTML/TeX-to-MathML problem parsing, and VS Code / CPH integration.
2. **Privileged Chrome Runtime** (`./src/chrome/README.md`): Browser chrome UI, `IOUtils` persistence, `Services.prefs`/`Services.obs` synchronization, embedded Codeforces `<browser>`, and frame script injection, bundled with the core into `forcecode.uc.mjs` via `./scripts/README.md`.
3. **Content Frame Scripts & Mod Manifests** (root directory): Passive frame scripts (`telemetry-frame.js`, `cf-capture-frame.js`) communicating with chrome over Firefox frame message managers, plus Sine mod wiring (`theme.json`, `preferences.json`, `chrome.css`).

## Local Interface & Invariants
- **Frame Scripts**:
  - `[cf-capture-frame.js:ForcecodeCfCaptureFrame]` Content frame script exposing `frameGlobal.__forcecodeCfCaptureCleanup`, listening for `Forcecode:StopCapture`, and emitting `Forcecode:ProblemHtml` (`{ url, html, styled }`) and `Forcecode:CaptureDebug` (`{ event, url|error }`). Restricts styling and capture strictly to `codeforces.com` / `*.codeforces.com` (`isCodeforcesHost`), injects `CF_EMBED_CSS` only when `#body`, `#pageContent`, or `.problem-statement` is present (`styledWindows` `WeakSet`), deduplicates sends by `${href}|${html.length}`, guards dead CPOW wrappers (`getWin`), and cleans up only when `event.target === frameGlobal`.
  - `[telemetry-frame.js:ForcecodeTelemetryFrame]` Content frame script exposing `frameGlobal.__forcecodeTelemetryCleanup`, listening for `Forcecode:StopTelemetry`, and emitting `Forcecode:Telemetry` (`{ scrollDeltaPx, recentScrollPx15s, reelSwitches60s, isChatTyping, url, ts }`). Restricts collection to `SOCIAL_DOMAINS` (`facebook.com`, `instagram.com`, `x.com`, `twitter.com`, `threads.net`, `threads.com`), drops scroll deltas `< 1` or `> 20000` px, ignores inner scroll containers smaller than 50% of viewport dimensions, debounces reel switches by `FLICK_DEBOUNCE_MS` (`900ms`), suppresses key-based reel switches inside editable inputs, and reports `isChatTyping` only within `CHAT_TYPING_WINDOW_MS` (`15000ms`) when `recentScrollPx15s < 150`.
- **Manifests & Generated Bundle**:
  - `[theme.json:scripts]` Sine mod manifest (`id: "forcecode"`, `version: "0.3.11"`, `js: true`, `supportsUnload: true`, `fork: ["zen", "firefox"]`) loading `chrome.css`, `preferences.json`, and `forcecode.uc.mjs` into `chrome://browser/content/browser.xhtml` (`loadOrder: 1`).
  - `[preferences.json:property]` Declares 19 `forcecode.*` Sine/browser preference keys and defaults for Codeforces handle, daily/lock rating ranges, heat meter thresholds, feature toggles, allowlist, settings guard, debug mode, and VS Code / CPH integration.
  - `[package.json:scripts]` Node `>=20.0.0` ESM manifest exposing `build`, `build:debug`, `check`, and `test`.
  - `forcecode.uc.mjs` Generated IIFE bundle produced from `src/core/*` and `src/chrome/runtime.mjs` by `scripts/build.mjs` (do not edit manually; edit `src/` and rebuild).

## Subdirectories & System Boundaries
- `scripts`: [./scripts/README.md](./scripts/README.md) - Zero-dependency Node.js bundler (`build.mjs`) compiling `src/` into `forcecode.uc.mjs`.
- `src`: [./src/README.md](./src/README.md) - Source tree containing pure domain logic (`./src/core/README.md`) and the privileged Zen/Firefox chrome runtime (`./src/chrome/README.md`).

## Global Invariants
- **Strict Mode Precedence**: Effective mode always resolves in order `"setup"` > `"emergency_pause"` > `"hard_focus_lock"` > `"daily_gate"` > `"active"` (`[src/core/heatMeter.mjs:getEffectiveMode]`).
- **Activity-Gated Heat**: Heat and re-check dwell accrue only on the primary window when `mode === "active"`, the browser window is focused and visible, OS input idle time is below `idleSeconds * 1000`, and the active tab classifies as `kind === "feed"` (`[src/core/heatMeter.mjs:tickState]`, `[src/chrome/runtime.mjs:onTick]`).
- **Build Scope Safety**: `scripts/build.mjs` strips relative ES imports and `export` keywords into a single IIFE (`ForcecodeSineMod`) in fixed dependency order, so all `src/` modules share one top-level scope (`[scripts/build.mjs:MODULE_ORDER]`).
- **Host-Scoped Frame Injection**: `telemetry-frame.js` runs only on monitored social feed hosts (`SOCIAL_DOMAINS`) and `cf-capture-frame.js` runs only on `codeforces.com`, with per-`frameLoader` deduplication and clean unload hooks (`[src/chrome/runtime.mjs:ensureTelemetryFrameInjected]`, `[src/chrome/runtime.mjs:ensureCfFrameInjected]`).
- **Non-Destructive Fallback Files**: VS Code `.cpp` fallback generation never overwrites an existing file (`[src/chrome/runtime.mjs:handleOpenInVscode]`) and strictly sanitizes filenames and Windows drive URIs (`[src/core/vscodeCph.mjs:buildVscodeFileUri]`, `[src/core/vscodeCph.mjs:sanitizeProblemFilename]`).

## Global Side Effects
- **Local Profile Persistence**: Atomically reads/writes `<profileDir>/forcecode-state.json` and `<profileDir>/forcecode-cf-cache.json` via `IOUtils`, and synchronizes state across browser windows via `Services.obs` (`forcecode:state-changed`).
- **Browser Chrome & Content Injection**: Mutates Zen/Firefox chrome DOM, observes `forcecode.*` preferences, runs a `1000ms` chrome tick timer, injects `telemetry-frame.js` (`1000ms` `nsITimer` IPC flush) and `cf-capture-frame.js` (`USER_SHEET` CSS injection + HTML capture IPC) into matching content frames.
- **External Network & OS Integration**: Queries `https://codeforces.com/api/...` and Codeforces problem pages over HTTPS, POSTs Competitive Companion payloads to local CPH (`http://127.0.0.1:<port>/`), launches `vscode://` URIs via OS external protocol handlers, and optionally writes fallback `.cpp` files to the configured workspace folder.

## System Verification
- Run: `npm run build && npm run check && npm test`
