# Forcecode

A **Zen Browser / Firefox Sine JS mod** that turns doomscrolling on **X, Facebook, Instagram, and Threads** into Codeforces practice.

## How It Works

### 1. Hard Daily Social Gate
- Every local calendar day (`YYYY-MM-DD`), Forcecode assigns **1 unsolved Codeforces problem** (default **`1800–2200`**, excluding `*special` problems, with **1 free reroll**).
- Social feeds (`x.com`, `twitter.com`, `facebook.com`, `instagram.com`, `threads.net`, `threads.com`) stay blocked until you get an `OK` verdict on today's Daily Problem.
- **Exempt from the Daily Gate**: DMs (`/messages`, `/messenger`, `/direct`) and all non-social websites.
- Tracks your **Daily Streak** (`currentStreak` and `bestStreak`).

### 2. Activity-Gated Heat Meter (`0%` → `100%`)
Once today's Daily Problem is solved, social feeds unlock under a heat meter designed to tell a **quick rest** or **abandoned tab** apart from **doomscrolling**:

- **Strict OS Input Idle (`30s`)**: Heat *only* rises when Zen Browser is the focused OS window, the active tab is a monitored social feed, AND OS mouse/scroll/keyboard idle time (`nsIUserIdleService.idleTime`) is `< 30s`. Leaving Facebook open and walking away adds **0 heat** (even if a video autoplays).
- **Cooldown**: After **`60s`** of inactivity or non-social browsing, heat drains at **`0.5×`** the fill rate back to `0%`.
- **High-Hook Multiplier (`1.5×`)**: Reels, Watch, and Explore feeds (`/reel`, `/reels`, `/watch`, `/explore`, `/i/trends`) build heat 1.5× faster.
- **Compulsive Re-Check Penalty**: Returning to a social feed after `>= 15s` away counts as a visit in a rolling `30 min` window. Starting on your **4th visit**, each re-check adds an immediate **`+8` heat** spike.
- **DM Exemptions (`0×`)**: `/messages`, `/messenger`, and `/direct` never add heat.
- **Compact-Mode-Safe Warnings**: A floating pill appears at `60–84%` heat and a slim warning bar appears at `85–99%` inside the viewport (visible even in Zen Compact Mode). Click the `CF` toolbar pill (or the Debug Panel's **Modal** button) anytime to open the Forcecode panel.

### 3. Hard Focus Mode (`100%` Heat)
- Crossing `100%` heat enters **Hard Focus Mode**, blocking the **entire browser** except `codeforces.com` (plus any custom domains you add in Sine preferences) until you solve the assigned lock problem (default **`1600–2000`**, **1 free reroll**).
- **Same-Day Escalation**: Each repeat doomscroll lock on the same day bumps the rating range by **`+100`** (capped at `3500`).
- **High-Friction Emergency Pause**: Need to handle something urgent? Open **Emergency Pause** on the lock screen, wait a **60-second countdown**, and type the confirmation phrase to unlock non-social sites for **15 minutes** (social feeds stay blocked, and Hard Focus Mode resumes with the same problem when the timer expires).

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
- A floating **Forcecode Debug Panel opens automatically by default** in the bottom-left corner of the viewport (stays visible above lock overlays and works in Zen Compact Mode—no keyboard shortcuts needed, collapsible with `−`/`+`).
- Includes live telemetry (`mode`, `heat%`, `OS idle`, `focus`, `url match`, `daily`, `lock`), a **built-in scrollable live log viewer** (`Clear Log`), and one-click controls: **`Set Handle (tourist)`**, **`+25% Heat`**, **`Trigger Lock`**, **`Mock Daily AC`**, **`Mock Lock AC`**, **`Sim Idle (40s)`**, **`Modal`**, and **`Reset State`**.
- **Emergency Pause** uses a **3-second** countdown (instead of 60s) with an **`Auto-Fill Phrase`** button.
- Run `npm run build` before normal daily use to strip the always-on debug flag.
