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

### Local Development Install
1. Build the standalone Sine script (already built in this repo, re-run after editing `src/`):
   ```powershell
   npm run build
   ```
2. Find your Zen Browser profile directory via `about:support` → **Profile Folder** → **Open Folder**.
3. Copy (or create a Windows directory junction/symlink of) this repo into:
   ```text
   <ZenProfile>\chrome\sine-mods\forcecode\
   ```
   Example symlink in PowerShell (Admin or Developer Mode):
   ```powershell
   New-Item -ItemType Junction -Path "$env:APPDATA\zen\Profiles\<your-profile>\chrome\sine-mods\forcecode" -Target "d:\Projekt\Building\Forcecode"
   ```
4. **Required for GitHub-installed Sine JS mods**: Enable **`sine.allow-unsafe-js`** (`true`) in Sine settings (Allow external/unsafe JS) or via `about:config` — Sine intentionally skips scripts from non-store GitHub repos unless this preference is enabled. Then restart Zen Browser.
5. Open **Sine → Forcecode settings** and enter your **Codeforces handle**. Forcecode stays in setup mode (non-blocking) until your handle is configured.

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
