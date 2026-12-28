# chrome

## Overview
Privileged Zen Browser / Firefox Sine chrome runtime (`runtime.mjs`). Connects the pure domain modules in `../core/README.md` to browser chrome APIs (`Services.prefs`, `Services.obs`, `IOUtils`, `gBrowser`, `nsIUserIdleService`, `nsIExternalProtocolService`, frame script message managers) and renders the toolbar button, top heat edge, toast, popover modal, blocking curtain with embedded Codeforces `<browser>`, and optional debug dock.

## Interface
- **Module Constants & Entrypoint (`runtime.mjs`)**:
  - `[runtime.mjs:XHTML_NS]` (`"http://www.w3.org/1999/xhtml"`), `[runtime.mjs:OBS_TOPIC]` (`"forcecode:state-changed"`), `[runtime.mjs:PREF_BRANCH]` (`"forcecode."`).
  - `[runtime.mjs:TELEMETRY_FRAME_SCRIPT]` (`"chrome://sine/content/forcecode/telemetry-frame.js"`), `[runtime.mjs:TELEMETRY_MESSAGE]` (`"Forcecode:Telemetry"`), `[runtime.mjs:TELEMETRY_STALE_MS]` (`5000`).
  - `[runtime.mjs:CF_CAPTURE_FRAME_SCRIPT]` (`"chrome://sine/content/forcecode/cf-capture-frame.js"`), `[runtime.mjs:CF_PROBLEM_HTML_MESSAGE]` (`"Forcecode:ProblemHtml"`), `[runtime.mjs:CF_CAPTURE_DEBUG_MESSAGE]` (`"Forcecode:CaptureDebug"`), `[runtime.mjs:CF_STOP_CAPTURE_MESSAGE]` (`"Forcecode:StopCapture"`).
  - `[runtime.mjs:initForcecodeWindow]` Top-level window initializer invoked at module load (no ES exports; bundled into `forcecode.uc.mjs`).
- **Global Debug API (`runtime.mjs:syncDebugGlobal`)**:
  - `[runtime.mjs:window.ForcecodeDebug]` Exposed only when `isDebugActive()` is true: `{ getState, getConfig, getTelemetry, getLogs, getCurrentUrl, classifyCurrentUrl, addHeat, triggerLock, mockDailyAC, mockLockAC, resetState, setMockIdleMs }`.
- **Internal Runtime Subsystems (`runtime.mjs`)**:
  - Persistence & Sync: `readPreferences`, `loadStateFromDisk`, `saveStateToDisk`, `persistCfCacheToDisk`, `loadOrFetchCfCache`, `stateObserver`, `prefObserver`.
  - Problem & External Integration: `ensureRequiredProblemsAssigned`, `ensureEmbeddedBrowser`, `destroyEmbeddedBrowser`, `attachCfCaptureScript`, `cfCaptureListener`, `handleOpenInVscode`, `abortVscodeLaunch`, `handleVerify`, `handleReroll`, `launchExternalUri`.
  - UI & Lifecycle: `mountChromeUI`, `renderAll`, `renderToolbarAndHud`, `renderOverlay`, `renderModal`, `renderDebugDock`, `ensureTelemetryFrameInjected`, `ensureCfFrameInjected`, `consumeTelemetryForBrowser`, `onTick`, `onTabSelect`, `onWindowActivate`, `boot`, `cleanup`.

## Invariants
- `[runtime.mjs:initForcecodeWindow]` Exits early if `window` or `document` is undefined, or if `window.__FORCECODE_INITIALIZED__` is already truthy.
- `[runtime.mjs:isDebugActive]` / `[runtime.mjs:syncDebugGlobal]` / `[runtime.mjs:cleanup]` Debug mode is active iff `__FORCECODE_DEBUG_BUILD__` is truthy or `config.debugEnabled` is truthy; `window.ForcecodeDebug` exists only while active and is deleted on disable or `cleanup()`; all debug mutators (`debugAddHeat`, `debugTriggerLock`, `debugMockDailyAC`, `debugMockLockAC`, `debugResetState`) no-op when inactive.
- `[runtime.mjs:getEmergencyWaitSeconds]` Returns `3` seconds when `isDebugActive()` is true, otherwise `EMERGENCY_WAIT_SECONDS` (`60`).
- `[runtime.mjs:ensureRequiredProblemsAssigned]` Guarded against re-entrancy by `isAssigningProblem`; non-forced calls require `isPrimaryWindow()` and backoff expiry (`cfAssignBackoffMs` from `5000ms` to `60000ms`); excludes the current daily problem key when assigning a lock problem.
- `[runtime.mjs:onTick]` Guarded against re-entrancy by `!stateLoaded || isTicking`; only `isPrimaryWindow()` advances `tickState` with `deltaSec >= 1`; non-significant heat disk writes are throttled to `|state.heat - lastSavedHeat| >= 1` and `>= 5000ms` since `lastDiskSaveAtMs`.
- `[runtime.mjs:renderOverlay]` Destroys the embedded `<browser>` when `!blocked`; when blocked with unchanged `lastOverlaySignature` and `!forceRebuild`, patches countdown/controls in place without rebuilding the embedded `<browser>`.
- `[runtime.mjs:updateEmergencyCountdownInPlace]` / `[runtime.mjs:renderOverlay]` Keeps `#fc-emergency-confirm-btn` disabled until cooldown remaining `<= 0` and `emergencyTypedPhrase.trim() === EMERGENCY_PHRASE`; blocks paste events on the confirmation input.
- `[runtime.mjs:ensureTelemetryFrameInjected]` / `[runtime.mjs:ensureCfFrameInjected]` Inject frame scripts only into tabs classified as `kind === "feed"` or `kind === "codeforces"` respectively, deduplicating per `browser.frameLoader`.
- `[runtime.mjs:consumeTelemetryForBrowser]` Ignores telemetry older than `TELEMETRY_STALE_MS` (`5000ms`); accumulates `scrollDeltaPx` across unconsumed messages and resets it once consumed.
- `[runtime.mjs:handleOpenInVscode]` Guarded by `isLaunchingVscode`; never overwrites an existing fallback `.cpp` file (checks `!(await IOUtils.exists(filePath))`).
- `[runtime.mjs:mountChromeUI]` Removes pre-existing `#forcecode-toolbar-btn`, `#forcecode-viewport-layer`, and `#forcecode-debug-dock` nodes before mounting.

## Side Effects
- **Disk I/O**: Reads/writes `<profileDir>/forcecode-state.json` and `<profileDir>/forcecode-cf-cache.json` atomically via `IOUtils.readJSON` / `IOUtils.writeJSON`; reads optional `config.vscodeTemplatePath` (`IOUtils.readUTF8`) and writes fallback `.cpp` files to `config.vscodeFolder` (`IOUtils.writeUTF8`).
- **Browser Chrome & Messaging**: Mutates chrome DOM (`#forcecode-toolbar-btn`, `#forcecode-viewport-layer`, `#forcecode-debug-dock`, embedded `<browser>`), reads/writes `Services.prefs` (`forcecode.*`), broadcasts/observes `OBS_TOPIC` via `Services.obs`, injects frame scripts via `browser.messageManager.loadFrameScript`, listens on `window.messageManager`, and registers/clears a `1000ms` `window.setInterval` ticker plus `gBrowser` tab/progress listeners.
- **Network & OS Integration**: Queries Codeforces APIs and local CPH server via `fetch`, opens/switches browser tabs (`gBrowser.addTrustedTab` / `gBrowser.selectedTab`), and launches external `vscode://` URIs via `nsIExternalProtocolService` / `nsIHandlerService`.
- **Globals**: Sets/deletes `window.__FORCECODE_INITIALIZED__` and `window.ForcecodeDebug`.

## Verification
- Run: `npm run build && npm run check && npm test`
