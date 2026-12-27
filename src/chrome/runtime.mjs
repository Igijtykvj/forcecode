/**
 * Zen Browser / Firefox Sine privileged chrome runtime for Forcecode.
 * Bundled with src/core/* into forcecode.uc.mjs via scripts/build.mjs.
 */

import { classifyUrl, isUrlBlocked, parseAllowlist } from "../core/urlMatcher.mjs";
import {
  CF_CACHE_TTL_MS,
  fetchProblemset,
  fetchSolvedSet,
  pickProblem,
  problemKey,
  problemUrl,
  verifySubmission,
} from "../core/codeforces.mjs";
import {
  applyReroll,
  canReroll,
  getStartOfLocalDaySec,
  markDailyCompleted,
} from "../core/dailyProblem.mjs";
import {
  EMERGENCY_PHRASE,
  EMERGENCY_WAIT_SECONDS,
  applyLockReroll,
  completeLock,
  createInitialState,
  estimateSecondsToLock,
  getEffectiveMode,
  getEscalatedLockRatingRange,
  getHeatZone,
  normalizeConfig,
  startEmergencyPause,
  tickState,
} from "../core/heatMeter.mjs";

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const OBS_TOPIC = "forcecode:state-changed";
const PREF_BRANCH = "forcecode.";

function initForcecodeWindow() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__FORCECODE_INITIALIZED__) return;
  window.__FORCECODE_INITIALIZED__ = true;

  const winId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const statePath = PathUtils.join(PathUtils.profileDir, "forcecode-state.json");
  const cachePath = PathUtils.join(PathUtils.profileDir, "forcecode-cf-cache.json");

  let idleService = null;
  try {
    const _Cc = globalThis.Cc ?? Components.classes;
    const _Ci = globalThis.Ci ?? Components.interfaces;
    idleService = _Cc["@mozilla.org/widget/useridleservice;1"].getService(_Ci.nsIUserIdleService);
  } catch {
    idleService = null;
  }

  let config = readPreferences();
  let state = createInitialState(new Date());
  let cfCache = null;
  let stateLoaded = false;
  let isAssigningProblem = false;
  let isVerifying = false;
  let lastVerifyAtMs = 0;
  let lastDiskSaveAtMs = 0;
  let lastSavedHeat = 0;
  let modalOpen = false;
  let lastOverlaySignature = "";
  let statusFeedback = { text: "", tone: "" };

  // Emergency Pause local UI state (per-window)
  let emergencyOpen = false;
  let emergencyStartedAtMs = 0;
  let emergencyTypedPhrase = "";

  // Debug testing state (active only in debug build or when forcecode.debug.enabled = true)
  let debugMockIdleMs = null;
  let debugDockCollapsed = false; // Open by default in debug mode
  const debugLogs = [];
  const MAX_DEBUG_LOGS = 80;
  let lastLoggedTickSignature = "";

  // DOM references
  let toolbarBtn = null;
  let viewportLayer = null;
  let warningBar = null;
  let warningText = null;
  let warningActionBtn = null;
  let heatPill = null;
  let overlayEl = null;
  let modalEl = null;
  let debugDockEl = null;
  let debugTelemetryEl = null;
  let debugLogEl = null;
  let debugIdleToggleBtn = null;
  let debugHandleBtn = null;
  let debugCollapseBtn = null;

  function isDebugActive() {
    return Boolean(
      (typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__) ||
        config.debugEnabled
    );
  }

  function getEmergencyWaitSeconds() {
    return isDebugActive() ? 3 : EMERGENCY_WAIT_SECONDS;
  }

  function appendDebugLogNode(entry) {
    if (!debugLogEl) return;
    const line = el("div", "fc-debug-log-line", `[${entry.time}] ${entry.text}`);
    if (entry.level) line.dataset.level = entry.level;
    debugLogEl.appendChild(line);
    while (debugLogEl.childElementCount > MAX_DEBUG_LOGS) {
      debugLogEl.removeChild(debugLogEl.firstChild);
    }
    debugLogEl.scrollTop = debugLogEl.scrollHeight;
  }

  function debugLog(message, data, level = "") {
    if (!isDebugActive()) return;
    const now = new Date();
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    let suffix = "";
    if (data !== undefined) {
      try {
        suffix = " " + JSON.stringify(data);
      } catch {
        suffix = " " + String(data);
      }
    }
    const text = `${message}${suffix}`;
    const entry = { time, text, level };
    debugLogs.push(entry);
    if (debugLogs.length > MAX_DEBUG_LOGS) {
      debugLogs.shift();
    }
    appendDebugLogNode(entry);
    if (level === "error") {
      console.error("[Forcecode DEBUG]", message, data ?? "");
    } else {
      console.log("[Forcecode DEBUG]", message, data ?? "");
    }
  }

  function el(tag, className, textContent) {
    const node = document.createElementNS(XHTML_NS, tag);
    if (className) node.className = className;
    if (textContent !== undefined) node.textContent = textContent;
    return node;
  }

  function getPrefStr(name, fallback) {
    try {
      return Services.prefs.getStringPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  function getPrefBool(name, fallback) {
    try {
      return Services.prefs.getBoolPref(name, fallback);
    } catch {
      return fallback;
    }
  }

  function readPreferences() {
    return normalizeConfig({
      handle: getPrefStr("forcecode.cf.handle", ""),
      dailyEnabled: getPrefBool("forcecode.daily.enabled", true),
      dailyMinRating: getPrefStr("forcecode.daily.minRating", "1800"),
      dailyMaxRating: getPrefStr("forcecode.daily.maxRating", "2200"),
      lockMinRating: getPrefStr("forcecode.lock.minRating", "1600"),
      lockMaxRating: getPrefStr("forcecode.lock.maxRating", "2000"),
      maxMinutes: getPrefStr("forcecode.heat.maxMinutes", "10"),
      idleSeconds: getPrefStr("forcecode.heat.idleSeconds", "30"),
      exemptDMs: getPrefBool("forcecode.heat.exemptDMs", true),
      reelsMultiplier: getPrefBool("forcecode.heat.reelsMultiplier", true),
      recheckPenalty: getPrefBool("forcecode.heat.recheckPenalty", true),
      escalateRating: getPrefBool("forcecode.lock.escalateRating", true),
      allowlist: parseAllowlist(getPrefStr("forcecode.lock.allowlist", "")),
      guardSettings: getPrefBool("forcecode.lock.guardSettings", false),
      debugEnabled: getPrefBool("forcecode.debug.enabled", false),
    });
  }

  function getCurrentTabUrl() {
    try {
      return gBrowser?.selectedBrowser?.currentURI?.spec || "";
    } catch {
      return "";
    }
  }

  function getIdleTimeMs() {
    if (isDebugActive() && Number.isFinite(debugMockIdleMs)) {
      return debugMockIdleMs;
    }
    try {
      return idleService ? Number(idleService.idleTime || 0) : 0;
    } catch {
      return 0;
    }
  }

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.ceil(totalSec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}m ${String(rem).padStart(2, "0")}s` : `${rem}s`;
  }

  async function loadStateFromDisk() {
    try {
      if (await IOUtils.exists(statePath)) {
        const parsed = await IOUtils.readJSON(statePath);
        if (parsed && typeof parsed === "object") {
          const base = createInitialState(new Date());
          state = {
            ...base,
            ...parsed,
            daily: { ...base.daily, ...(parsed.daily || {}) },
            lock: { ...base.lock, ...(parsed.lock || {}) },
          };
        }
      }
    } catch (err) {
      console.error("[Forcecode] Failed reading state:", err);
    }
    stateLoaded = true;
    lastSavedHeat = state.heat;
  }

  async function saveStateToDisk(broadcast = true) {
    try {
      await IOUtils.writeJSON(statePath, state, { tmpPath: `${statePath}.tmp` });
      lastDiskSaveAtMs = Date.now();
      lastSavedHeat = state.heat;
      if (broadcast) {
        Services.obs.notifyObservers(null, OBS_TOPIC, winId);
      }
    } catch (err) {
      console.error("[Forcecode] Failed writing state:", err);
    }
  }

  async function loadOrFetchCfCache(forceRefresh = false) {
    const nowMs = Date.now();
    if (!forceRefresh && cfCache && cfCache.handle === config.handle && nowMs - cfCache.fetchedAtMs < CF_CACHE_TTL_MS) {
      return cfCache;
    }

    if (!forceRefresh) {
      try {
        if (await IOUtils.exists(cachePath)) {
          const disk = await IOUtils.readJSON(cachePath);
          if (
            disk &&
            Array.isArray(disk.problems) &&
            disk.handle === config.handle &&
            nowMs - Number(disk.fetchedAtMs || 0) < CF_CACHE_TTL_MS
          ) {
            cfCache = disk;
            return cfCache;
          }
        }
      } catch (err) {
        console.warn("[Forcecode] Cache read failed, refetching:", err);
      }
    }

    const [problems, solvedSet] = await Promise.all([
      fetchProblemset(fetch),
      fetchSolvedSet(config.handle, fetch),
    ]);

    cfCache = {
      handle: config.handle,
      fetchedAtMs: nowMs,
      problems,
      solvedKeys: Array.from(solvedSet),
    };

    try {
      await IOUtils.writeJSON(cachePath, cfCache, { tmpPath: `${cachePath}.tmp` });
    } catch (err) {
      console.warn("[Forcecode] Cache write failed:", err);
    }
    return cfCache;
  }

  async function ensureRequiredProblemsAssigned() {
    if (!config.handle || isAssigningProblem) return;

    const needsDaily = config.dailyEnabled && !state.daily.problem;
    const needsLock = state.lock.active && !state.lock.problem;
    if (!needsDaily && !needsLock) return;

    isAssigningProblem = true;
    debugLog("Assigning required CF problem(s)", { needsDaily, needsLock, handle: config.handle });
    try {
      const cache = await loadOrFetchCfCache(false);
      const solvedSet = new Set(cache.solvedKeys || []);
      const nowSec = Math.floor(Date.now() / 1000);
      let changed = false;

      if (config.dailyEnabled && !state.daily.problem) {
        const picked = pickProblem(cache.problems, solvedSet, {
          minRating: config.dailyMinRating,
          maxRating: config.dailyMaxRating,
          excludeKeys: state.daily.excludedKeys || [],
        });
        if (picked) {
          state = {
            ...state,
            daily: {
              ...state.daily,
              problem: picked,
              assignedAtSec: nowSec,
            },
          };
          changed = true;
          debugLog("Assigned Daily Problem", { key: problemKey(picked), rating: picked.rating }, "event");
        }
      }

      if (state.lock.active && !state.lock.problem) {
        const range = getEscalatedLockRatingRange(state, config);
        const dailyKey = problemKey(state.daily.problem);
        const excludeKeys = [...(state.lock.excludedKeys || [])];
        if (dailyKey && !excludeKeys.includes(dailyKey)) {
          excludeKeys.push(dailyKey);
        }
        const picked = pickProblem(cache.problems, solvedSet, {
          minRating: range.minRating,
          maxRating: range.maxRating,
          excludeKeys,
        });
        if (picked) {
          state = {
            ...state,
            lock: {
              ...state.lock,
              problem: picked,
              assignedAtSec: nowSec,
            },
          };
          changed = true;
          debugLog("Assigned Lock Problem", { key: problemKey(picked), rating: picked.rating }, "event");
        }
      }

      if (changed) {
        statusFeedback = { text: "", tone: "" };
        await saveStateToDisk(true);
        renderAll(true);
      }
    } catch (err) {
      debugLog("CF problem assignment failed", { error: err.message }, "error");
      statusFeedback = {
        text: `Codeforces fetch failed: ${err.message}. Click Retry.`,
        tone: "error",
      };
      renderAll(true);
    } finally {
      isAssigningProblem = false;
    }
  }

  function openProblemTab(problem) {
    const url = problemUrl(problem);
    try {
      // Reuse existing tab if already open to this exact problem
      for (const tab of gBrowser.tabs) {
        const spec = tab.linkedBrowser?.currentURI?.spec || "";
        if (spec.startsWith(url)) {
          gBrowser.selectedTab = tab;
          return;
        }
      }
      if (typeof gBrowser.addTrustedTab === "function") {
        gBrowser.selectedTab = gBrowser.addTrustedTab(url);
      } else {
        gBrowser.selectedTab = gBrowser.addTab(url, {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
      }
    } catch (err) {
      debugLog("Could not open problem tab", { error: err.message }, "error");
    }
  }

  async function handleVerify(targetKind) {
    if (isVerifying) return;
    const isLock = targetKind === "lock";
    const targetProblem = isLock ? state.lock.problem : state.daily.problem;
    const minTimestampSec = isLock
      ? state.lock.assignedAtSec
      : getStartOfLocalDaySec(new Date());

    isVerifying = true;
    statusFeedback = { text: "Checking Codeforces submissions...", tone: "" };
    renderAll(true);

    try {
      const result = await verifySubmission(
        config.handle,
        targetProblem,
        minTimestampSec,
        fetch,
        { lastCheckAtMs: lastVerifyAtMs, nowMs: Date.now() }
      );

      if (!result.rateLimited) {
        lastVerifyAtMs = Date.now();
      }

      if (result.ok) {
        const solvedKey = problemKey(targetProblem);
        if (cfCache && solvedKey && !cfCache.solvedKeys.includes(solvedKey)) {
          cfCache.solvedKeys.push(solvedKey);
        }

        if (isLock) {
          state = completeLock(state);
          emergencyOpen = false;
          emergencyStartedAtMs = 0;
          emergencyTypedPhrase = "";
          statusFeedback = { text: `${result.message} Hard Focus Mode unlocked!`, tone: "success" };
        } else {
          state = {
            ...state,
            daily: markDailyCompleted(state.daily, new Date()),
          };
          statusFeedback = {
            text: `${result.message} Daily streak: ${state.daily.currentStreak}!`,
            tone: "success",
          };
        }
        await saveStateToDisk(true);
      } else {
        statusFeedback = { text: result.message, tone: result.rateLimited ? "" : "error" };
      }
    } catch (err) {
      statusFeedback = { text: `Verification failed: ${err.message}`, tone: "error" };
    } finally {
      isVerifying = false;
      renderAll(true);
    }
  }

  async function handleReroll(targetKind) {
    const isLock = targetKind === "lock";
    const entry = isLock ? state.lock : state.daily;
    if (!canReroll(entry)) return;

    statusFeedback = { text: "Picking a replacement problem...", tone: "" };
    renderAll(true);

    try {
      const cache = await loadOrFetchCfCache(false);
      const solvedSet = new Set(cache.solvedKeys || []);
      const excludeKeys = [...(entry.excludedKeys || [])];
      const currentKey = problemKey(entry.problem);
      if (currentKey && !excludeKeys.includes(currentKey)) {
        excludeKeys.push(currentKey);
      }

      const range = isLock
        ? getEscalatedLockRatingRange(state, config)
        : { minRating: config.dailyMinRating, maxRating: config.dailyMaxRating };

      const replacement = pickProblem(cache.problems, solvedSet, {
        minRating: range.minRating,
        maxRating: range.maxRating,
        excludeKeys,
      });

      if (!replacement) {
        statusFeedback = {
          text: "No alternate unsolved problems found in your rating range.",
          tone: "error",
        };
        renderAll(true);
        return;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (isLock) {
        state = applyLockReroll(state, replacement, nowSec);
      } else {
        state = {
          ...state,
          daily: applyReroll(state.daily, replacement, nowSec),
        };
      }
      statusFeedback = { text: `Rerolled to ${problemKey(replacement)}.`, tone: "success" };
      await saveStateToDisk(true);
    } catch (err) {
      statusFeedback = { text: `Reroll failed: ${err.message}`, tone: "error" };
    } finally {
      renderAll(true);
    }
  }

  function buildProblemBox(problem, labelText) {
    const box = el("div", "fc-problem-box");
    const meta = el("div", "fc-problem-meta");
    meta.appendChild(
      el("span", "", problem ? `${labelText} • ${problemKey(problem)}` : labelText)
    );
    if (problem?.rating) {
      meta.appendChild(el("span", "fc-rating-pill", `★ ${problem.rating}`));
    }
    box.appendChild(meta);

    if (problem) {
      box.appendChild(el("div", "fc-problem-name", problem.name));
      if (Array.isArray(problem.tags) && problem.tags.length > 0) {
        const tagsRow = el("div", "fc-tags");
        for (const tag of problem.tags.slice(0, 5)) {
          tagsRow.appendChild(el("span", "fc-tag", tag));
        }
        box.appendChild(tagsRow);
      }
    } else {
      box.appendChild(el("div", "fc-subtitle", "Fetching an unsolved Codeforces problem..."));
    }
    return box;
  }

  function mountChromeUI() {
    // Remove any orphaned elements from a previous hot-reload
    document.getElementById("forcecode-toolbar-btn")?.remove();
    document.getElementById("forcecode-viewport-layer")?.remove();
    document.getElementById("forcecode-debug-dock")?.remove();

    // 1. Toolbar button inside Zen/Firefox navbar (gracefully degrades in Compact Mode)
    const navTarget =
      document.getElementById("nav-bar-customization-target") ||
      document.getElementById("nav-bar");
    if (navTarget) {
      toolbarBtn = el("button", "", "CF");
      toolbarBtn.id = "forcecode-toolbar-btn";
      toolbarBtn.setAttribute("title", "Forcecode status & Daily Problem");
      toolbarBtn.addEventListener("click", () => {
        modalOpen = !modalOpen;
        renderModal();
      });
      navTarget.appendChild(toolbarBtn);
    }

    // 2. Viewport-scoped layer inside Zen/Firefox content container (covers only webpage viewport)
    const viewportHost =
      document.getElementById("tabbrowser-tabbox") ||
      document.getElementById("zen-appcontent-wrapper") ||
      document.getElementById("appcontent") ||
      document.getElementById("browser") ||
      document.documentElement;

    if (viewportHost) {
      viewportLayer = el("div");
      viewportLayer.id = "forcecode-viewport-layer";

      warningBar = el("div");
      warningBar.id = "forcecode-warning-bar";
      warningText = el("span", "", "");
      warningActionBtn = el("button", "fc-btn", "Status");
      warningActionBtn.addEventListener("click", () => {
        const mode = getEffectiveMode(state, config, Date.now());
        if (mode === "emergency_pause" && state.lock.problem) {
          openProblemTab(state.lock.problem);
        } else {
          modalOpen = true;
          renderModal();
        }
      });
      warningBar.appendChild(warningText);
      warningBar.appendChild(warningActionBtn);

      heatPill = el("button", "", "Heat 0%");
      heatPill.id = "forcecode-heat-pill";
      heatPill.addEventListener("click", () => {
        modalOpen = true;
        renderModal();
      });

      overlayEl = el("div");
      overlayEl.id = "forcecode-overlay";

      modalEl = el("div");
      modalEl.id = "forcecode-modal";
      modalEl.addEventListener("click", (ev) => {
        if (ev.target === modalEl) {
          modalOpen = false;
          renderModal();
        }
      });

      viewportLayer.appendChild(warningBar);
      viewportLayer.appendChild(heatPill);
      viewportLayer.appendChild(overlayEl);
      viewportLayer.appendChild(modalEl);

      // Persistent open-by-default floating Debug Panel with live log
      debugDockEl = el("div");
      debugDockEl.id = "forcecode-debug-dock";
      debugDockEl.dataset.collapsed = String(debugDockCollapsed);

      const dockBar = el("div", "fc-debug-dock-bar");
      dockBar.appendChild(
        el(
          "span",
          "",
          typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__
            ? "FORCECODE DEBUG BUILD"
            : "FORCECODE DEBUG"
        )
      );

      const barBtns = el("div", "fc-debug-actions");
      const openModalBtn = el("button", "fc-btn fc-btn-debug", "Modal");
      openModalBtn.addEventListener("click", () => {
        modalOpen = !modalOpen;
        renderModal();
      });
      barBtns.appendChild(openModalBtn);

      const clearLogBtn = el("button", "fc-btn fc-btn-debug", "Clear Log");
      clearLogBtn.addEventListener("click", () => {
        debugLogs.length = 0;
        if (debugLogEl) debugLogEl.replaceChildren();
      });
      barBtns.appendChild(clearLogBtn);

      debugCollapseBtn = el("button", "fc-btn fc-btn-debug", debugDockCollapsed ? "+" : "−");
      debugCollapseBtn.addEventListener("click", () => {
        debugDockCollapsed = !debugDockCollapsed;
        debugDockEl.dataset.collapsed = String(debugDockCollapsed);
        debugCollapseBtn.textContent = debugDockCollapsed ? "+" : "−";
      });
      barBtns.appendChild(debugCollapseBtn);
      dockBar.appendChild(barBtns);
      debugDockEl.appendChild(dockBar);

      const dockBody = el("div", "fc-debug-dock-body");
      debugTelemetryEl = el("div", "fc-debug-telemetry", "Initializing...");
      dockBody.appendChild(debugTelemetryEl);

      const actionRow = el("div", "fc-debug-actions");
      const addDockBtn = (label, onClick) => {
        const b = el("button", "fc-btn fc-btn-debug", label);
        b.addEventListener("click", onClick);
        actionRow.appendChild(b);
        return b;
      };

      debugHandleBtn = addDockBtn("Set Handle (tourist)", () => {
        try {
          Services.prefs.setStringPref("forcecode.cf.handle", "tourist");
        } catch {}
        config = readPreferences();
        debugLog("Set test handle", { handle: config.handle }, "event");
        ensureRequiredProblemsAssigned();
        renderAll(true);
      });
      addDockBtn("+25% Heat", () => debugAddHeat(25));
      addDockBtn("Trigger Lock", () => debugTriggerLock());
      addDockBtn("Mock Daily AC", () => debugMockDailyAC());
      addDockBtn("Mock Lock AC", () => debugMockLockAC());
      debugIdleToggleBtn = addDockBtn("Sim Idle (40s)", () => {
        debugMockIdleMs = debugMockIdleMs != null ? null : 40_000;
        debugLog("Toggled mock idle", { debugMockIdleMs }, "event");
        renderAll(true);
      });
      addDockBtn("Reset State", () => debugResetState());
      dockBody.appendChild(actionRow);

      debugLogEl = el("div", "fc-debug-log");
      for (const existing of debugLogs) {
        appendDebugLogNode(existing);
      }
      dockBody.appendChild(debugLogEl);
      debugDockEl.appendChild(dockBody);

      // Mount Debug Dock directly on #browser / documentElement with position: fixed so no Zen container clips it
      const dockHost = document.getElementById("browser") || document.documentElement;
      dockHost.appendChild(debugDockEl);

      viewportHost.appendChild(viewportLayer);
    }
  }

  function renderToolbarAndHud(mode, urlMatch, nowMs) {
    if (toolbarBtn) {
      if (mode === "setup") {
        toolbarBtn.textContent = "CF Setup";
        toolbarBtn.dataset.state = "daily-pending";
      } else if (mode === "hard_focus_lock") {
        toolbarBtn.textContent = "CF LOCKED";
        toolbarBtn.dataset.state = "locked";
      } else if (mode === "emergency_pause") {
        const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
        toolbarBtn.textContent = `CF PAUSE ${Math.ceil(leftSec / 60)}m`;
        toolbarBtn.dataset.state = "paused";
      } else if (mode === "daily_gate") {
        toolbarBtn.textContent = `CF Daily ○ 🔥${state.daily.currentStreak}`;
        toolbarBtn.dataset.state = "daily-pending";
      } else {
        const heatPct = Math.round(state.heat);
        toolbarBtn.textContent =
          heatPct >= 15
            ? `CF ${heatPct}% 🔥${state.daily.currentStreak}`
            : `CF ✓ 🔥${state.daily.currentStreak}`;
        toolbarBtn.dataset.state = heatPct >= 85 ? "locked" : "daily-done";
      }
    }

    if (!warningBar || !heatPill) return;

    const zone = getHeatZone(state.heat);
    if (mode === "emergency_pause" && urlMatch.kind !== "feed") {
      const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
      warningBar.dataset.visible = "true";
      warningBar.dataset.tone = "pause";
      warningText.textContent = `Forcecode Emergency Pause — Hard Focus resumes in ${formatDuration(
        leftSec
      )} (social feeds remain blocked)`;
      warningActionBtn.textContent = "Open CF Problem";
      heatPill.dataset.visible = "false";
    } else if (mode === "active" && urlMatch.kind === "feed" && zone === "warning") {
      const secsLeft = estimateSecondsToLock(state.heat, config, urlMatch.multiplier || 1);
      warningBar.dataset.visible = "true";
      warningBar.dataset.tone = "danger";
      warningText.textContent = `Doomscroll warning: ${Math.round(
        state.heat
      )}% heat — ~${formatDuration(secsLeft)} left before Hard Focus Mode`;
      warningActionBtn.textContent = "Details";
      heatPill.dataset.visible = "false";
    } else {
      warningBar.dataset.visible = "false";
      if (mode === "active" && urlMatch.kind === "feed" && zone === "warm") {
        heatPill.dataset.visible = "true";
        heatPill.textContent = `Heat ${Math.round(state.heat)}%${
          urlMatch.highHook ? " (1.5x)" : ""
        }`;
      } else {
        heatPill.dataset.visible = "false";
      }
    }
  }

  function updateEmergencyCountdownInPlace(nowMs) {
    if (!emergencyOpen || !overlayEl) return;
    const waitNode = overlayEl.querySelector("#fc-emergency-wait-label");
    const confirmBtn = overlayEl.querySelector("#fc-emergency-confirm-btn");
    if (!waitNode || !confirmBtn) return;

    const requiredWait = getEmergencyWaitSeconds();
    const waited = Math.floor((nowMs - emergencyStartedAtMs) / 1000);
    const remaining = Math.max(0, requiredWait - waited);
    waitNode.textContent =
      remaining > 0
        ? `Cooldown remaining: ${remaining}s before pause can be confirmed${
            isDebugActive() ? " [DEBUG 3s]" : ""
          }`
        : "Cooldown complete. Type the phrase below to pause for 15 minutes.";
    confirmBtn.disabled =
      remaining > 0 || emergencyTypedPhrase.trim() !== EMERGENCY_PHRASE;
  }

  async function debugAddHeat(amount) {
    if (!isDebugActive()) return;
    const nextHeat = Math.min(100, Math.max(0, state.heat + amount));
    state = { ...state, heat: nextHeat };
    if (nextHeat >= 100 && !state.lock.active) {
      state = {
        ...state,
        heat: 100,
        lock: {
          active: true,
          problem: null,
          assignedAtSec: Math.floor(Date.now() / 1000),
          rerollsUsed: 0,
          excludedKeys: [],
          emergencyPauseUntilMs: 0,
        },
      };
    }
    debugLog("debugAddHeat", { amount, heat: state.heat, lockActive: state.lock.active });
    await saveStateToDisk(true);
    await ensureRequiredProblemsAssigned();
    renderAll(true);
  }

  async function debugTriggerLock() {
    if (!isDebugActive()) return;
    state = {
      ...state,
      heat: 100,
      daily: state.daily.completed ? state.daily : markDailyCompleted(state.daily, new Date()),
      lock: {
        active: true,
        problem: state.lock.problem || null,
        assignedAtSec: Math.floor(Date.now() / 1000),
        rerollsUsed: 0,
        excludedKeys: [],
        emergencyPauseUntilMs: 0,
      },
    };
    debugLog("debugTriggerLock");
    await saveStateToDisk(true);
    await ensureRequiredProblemsAssigned();
    renderAll(true);
  }

  async function debugMockDailyAC() {
    if (!isDebugActive()) return;
    state = {
      ...state,
      daily: markDailyCompleted(state.daily, new Date()),
    };
    statusFeedback = {
      text: `[DEBUG] Marked Daily solved (streak ${state.daily.currentStreak}).`,
      tone: "success",
    };
    debugLog("debugMockDailyAC", state.daily);
    await saveStateToDisk(true);
    renderAll(true);
  }

  async function debugMockLockAC() {
    if (!isDebugActive()) return;
    state = completeLock(state);
    emergencyOpen = false;
    emergencyStartedAtMs = 0;
    emergencyTypedPhrase = "";
    statusFeedback = {
      text: `[DEBUG] Unlocked Hard Focus Mode (locksToday=${state.locksCompletedToday}).`,
      tone: "success",
    };
    debugLog("debugMockLockAC", state);
    await saveStateToDisk(true);
    renderAll(true);
  }

  async function debugResetState() {
    if (!isDebugActive()) return;
    state = createInitialState(new Date());
    debugMockIdleMs = null;
    emergencyOpen = false;
    emergencyStartedAtMs = 0;
    emergencyTypedPhrase = "";
    statusFeedback = { text: "[DEBUG] State reset to fresh day.", tone: "" };
    debugLog("debugResetState");
    await saveStateToDisk(true);
    await ensureRequiredProblemsAssigned();
    renderAll(true);
  }

  function renderOverlay(mode, blocked, forceRebuild = false) {
    if (!overlayEl) return;

    if (!blocked) {
      overlayEl.dataset.visible = "false";
      lastOverlaySignature = "";
      return;
    }

    const isLock = mode === "hard_focus_lock" || mode === "emergency_pause";
    const targetKind = isLock ? "lock" : "daily";
    const entry = isLock ? state.lock : state.daily;
    const problem = entry?.problem || null;
    const signature = [
      mode,
      problemKey(problem),
      entry?.rerollsUsed || 0,
      isVerifying ? "1" : "0",
      emergencyOpen ? "1" : "0",
      isDebugActive() ? "1" : "0",
      debugMockIdleMs ?? "",
      statusFeedback.text,
      statusFeedback.tone,
    ].join("|");

    overlayEl.dataset.visible = "true";
    if (!forceRebuild && signature === lastOverlaySignature) {
      updateEmergencyCountdownInPlace(Date.now());
      return;
    }
    lastOverlaySignature = signature;

    overlayEl.replaceChildren();
    const card = el("div", "fc-card");

    // Header
    const header = el("div", "fc-card-header");
    header.appendChild(
      el(
        "span",
        `fc-badge ${isLock ? "fc-badge-lock" : "fc-badge-daily"}`,
        mode === "hard_focus_lock"
          ? "Hard Focus Mode"
          : mode === "emergency_pause"
          ? "Emergency Pause — Social Blocked"
          : "Daily Social Gate"
      )
    );
    header.appendChild(
      el(
        "span",
        "fc-subtitle",
        isLock
          ? `Locks today: ${state.locksCompletedToday}`
          : `Streak: 🔥 ${state.daily.currentStreak} (best ${state.daily.bestStreak})`
      )
    );
    card.appendChild(header);

    card.appendChild(
      el(
        "h2",
        "fc-title",
        isLock
          ? "Doomscroll limit reached. Solve to unlock Zen."
          : "Solve today's Daily Problem to unlock social feeds."
      )
    );

    card.appendChild(
      el(
        "p",
        "fc-subtitle",
        isLock
          ? "Hard Focus Mode blocks all non-allowlisted tabs until Codeforces verifies your Accepted submission. Codeforces stays open."
          : "X, Facebook, Instagram, and Threads feeds are gated until today's Daily Problem is Accepted. DMs and all other sites remain open."
      )
    );

    card.appendChild(
      buildProblemBox(problem, isLock ? "Penalty Problem" : `Daily • ${state.daily.dateKey}`)
    );

    // Action buttons
    const actions = el("div", "fc-actions");

    if (problem) {
      const openBtn = el("button", "fc-btn fc-btn-primary", "Open on Codeforces");
      openBtn.addEventListener("click", () => openProblemTab(problem));
      actions.appendChild(openBtn);

      const verifyBtn = el(
        "button",
        "fc-btn fc-btn-success",
        isVerifying ? "Checking..." : "Verify AC"
      );
      verifyBtn.disabled = isVerifying;
      verifyBtn.addEventListener("click", () => handleVerify(targetKind));
      actions.appendChild(verifyBtn);

      const rerollBtn = el(
        "button",
        "fc-btn",
        canReroll(entry) ? "Reroll (1 left)" : "Reroll used"
      );
      rerollBtn.disabled = !canReroll(entry) || isVerifying;
      rerollBtn.addEventListener("click", () => handleReroll(targetKind));
      actions.appendChild(rerollBtn);
    } else {
      const retryBtn = el("button", "fc-btn fc-btn-primary", "Retry Fetching Problem");
      retryBtn.addEventListener("click", () => ensureRequiredProblemsAssigned());
      actions.appendChild(retryBtn);
    }

    if (mode === "hard_focus_lock") {
      const pauseToggle = el(
        "button",
        "fc-btn fc-btn-ghost",
        emergencyOpen ? "Cancel Emergency Pause" : "Emergency Pause (15m)"
      );
      pauseToggle.addEventListener("click", () => {
        emergencyOpen = !emergencyOpen;
        emergencyStartedAtMs = emergencyOpen ? Date.now() : 0;
        emergencyTypedPhrase = "";
        renderOverlay(mode, true, true);
      });
      actions.appendChild(pauseToggle);
    }

    card.appendChild(actions);

    if (statusFeedback.text) {
      const msg = el("div", "fc-status-msg", statusFeedback.text);
      if (statusFeedback.tone) msg.dataset.tone = statusFeedback.tone;
      card.appendChild(msg);
    }

    // High-friction Emergency Pause panel (Hard Focus Mode only)
    if (mode === "hard_focus_lock" && emergencyOpen) {
      const emBox = el("div", "fc-emergency-box");
      const waitLabel = el("div", "fc-subtitle", "");
      waitLabel.id = "fc-emergency-wait-label";
      emBox.appendChild(waitLabel);

      emBox.appendChild(el("div", "fc-phrase-target", EMERGENCY_PHRASE));

      const input = el("input", "fc-input");
      input.type = "text";
      input.placeholder = "Type the phrase above (paste disabled)...";
      input.value = emergencyTypedPhrase;
      input.addEventListener("paste", (ev) => ev.preventDefault());
      input.addEventListener("input", () => {
        emergencyTypedPhrase = input.value;
        updateEmergencyCountdownInPlace(Date.now());
      });
      emBox.appendChild(input);

      const confirmBtn = el("button", "fc-btn fc-btn-danger", "Confirm 15-Min Non-Social Pause");
      confirmBtn.id = "fc-emergency-confirm-btn";
      confirmBtn.disabled = true;
      confirmBtn.addEventListener("click", async () => {
        const waitedSec = Math.floor((Date.now() - emergencyStartedAtMs) / 1000);
        const res = startEmergencyPause(
          state,
          emergencyTypedPhrase,
          waitedSec,
          Date.now(),
          getEmergencyWaitSeconds()
        );
        if (res.ok) {
          state = res.state;
          emergencyOpen = false;
          emergencyStartedAtMs = 0;
          emergencyTypedPhrase = "";
          statusFeedback = { text: "", tone: "" };
          await saveStateToDisk(true);
          renderAll(true);
        } else {
          statusFeedback = { text: res.reason, tone: "error" };
          renderOverlay(mode, true, true);
        }
      });
      emBox.appendChild(confirmBtn);

      if (isDebugActive()) {
        const fillBtn = el("button", "fc-btn fc-btn-debug", "[DEBUG] Auto-Fill Phrase");
        fillBtn.addEventListener("click", () => {
          emergencyTypedPhrase = EMERGENCY_PHRASE;
          input.value = EMERGENCY_PHRASE;
          updateEmergencyCountdownInPlace(Date.now());
        });
        emBox.appendChild(fillBtn);
      }
      card.appendChild(emBox);
    }

    overlayEl.appendChild(card);
    updateEmergencyCountdownInPlace(Date.now());
  }

  function renderModal() {
    if (!modalEl) return;
    if (!modalOpen) {
      modalEl.dataset.visible = "false";
      return;
    }

    modalEl.dataset.visible = "true";
    modalEl.replaceChildren();

    const nowMs = Date.now();
    const mode = getEffectiveMode(state, config, nowMs);
    const card = el("div", "fc-card");

    const header = el("div", "fc-card-header");
    header.appendChild(el("h2", "fc-title", "Forcecode"));
    const closeBtn = el("button", "fc-btn fc-btn-ghost", "Close");
    closeBtn.addEventListener("click", () => {
      modalOpen = false;
      renderModal();
    });
    header.appendChild(closeBtn);
    card.appendChild(header);

    if (mode === "setup") {
      card.appendChild(
        el(
          "p",
          "fc-subtitle",
          "Forcecode is in setup mode. Set your Codeforces handle in Sine → Forcecode preferences (about:preferences) to activate the Daily Social Gate and Heat Meter."
        )
      );
      const openPrefsBtn = el("button", "fc-btn fc-btn-primary", "Open Zen Preferences");
      openPrefsBtn.addEventListener("click", () => {
        modalOpen = false;
        renderModal();
        try {
          gBrowser.selectedTab = gBrowser.addTrustedTab("about:preferences");
        } catch {}
      });
      card.appendChild(openPrefsBtn);

      if (isDebugActive()) {
        const quickHandleBtn = el(
          "button",
          "fc-btn fc-btn-debug",
          "[DEBUG] Set Test Handle (tourist) & Start"
        );
        quickHandleBtn.addEventListener("click", () => {
          try {
            Services.prefs.setStringPref("forcecode.cf.handle", "tourist");
          } catch {}
          config = readPreferences();
          ensureRequiredProblemsAssigned();
          renderAll(true);
        });
        card.appendChild(quickHandleBtn);
      }

      modalEl.appendChild(card);
      return;
    }

    // Stats strip
    const stats = el("div", "fc-stats-grid");
    const addStat = (label, value, id) => {
      const box = el("div", "fc-stat");
      box.appendChild(el("div", "fc-stat-label", label));
      const valNode = el("div", "fc-stat-val", value);
      if (id) valNode.id = id;
      box.appendChild(valNode);
      stats.appendChild(box);
    };
    addStat("Heat", `${Math.round(state.heat)}%`, "fc-modal-heat-val");
    addStat("Daily Streak", `🔥 ${state.daily.currentStreak}`);
    addStat("Locks Today", String(state.locksCompletedToday));
    card.appendChild(stats);

    // Meter bar
    const track = el("div", "fc-meter-track");
    const fill = el("div", "fc-meter-fill");
    fill.id = "fc-modal-meter-fill";
    fill.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
    track.appendChild(fill);
    card.appendChild(track);

    const idleSec = Math.floor(getIdleTimeMs() / 1000);
    const liveSummary = el(
      "p",
      "fc-subtitle",
      `Handle: ${config.handle} • Mode: ${mode} • Recent 30m visits: ${
        state.recentVisitTimestamps.length
      } • OS Idle: ${idleSec}s / ${config.idleSeconds}s`
    );
    liveSummary.id = "fc-modal-live-summary";
    card.appendChild(liveSummary);

    // Daily Problem card
    if (config.dailyEnabled) {
      card.appendChild(
        buildProblemBox(
          state.daily.problem,
          state.daily.completed
            ? `Daily Solved ✓ • ${state.daily.dateKey}`
            : `Daily Pending • ${state.daily.dateKey}`
        )
      );

      const dailyActions = el("div", "fc-actions");
      if (state.daily.problem) {
        const openDaily = el("button", "fc-btn fc-btn-primary", "Open Daily Problem");
        openDaily.addEventListener("click", () => {
          modalOpen = false;
          renderModal();
          openProblemTab(state.daily.problem);
        });
        dailyActions.appendChild(openDaily);

        if (!state.daily.completed) {
          const verifyDaily = el(
            "button",
            "fc-btn fc-btn-success",
            isVerifying ? "Checking..." : "Verify Daily AC"
          );
          verifyDaily.disabled = isVerifying;
          verifyDaily.addEventListener("click", () => handleVerify("daily"));
          dailyActions.appendChild(verifyDaily);

          const rerollDaily = el(
            "button",
            "fc-btn",
            canReroll(state.daily) ? "Reroll Daily (1 left)" : "Reroll used"
          );
          rerollDaily.disabled = !canReroll(state.daily) || isVerifying;
          rerollDaily.addEventListener("click", () => handleReroll("daily"));
          dailyActions.appendChild(rerollDaily);
        }
      }

      const refreshCacheBtn = el("button", "fc-btn fc-btn-ghost", "Refresh CF Cache");
      refreshCacheBtn.addEventListener("click", async () => {
        statusFeedback = { text: "Refreshing Codeforces problemset & solved history...", tone: "" };
        renderModal();
        try {
          await loadOrFetchCfCache(true);
          statusFeedback = { text: "Codeforces cache refreshed.", tone: "success" };
        } catch (err) {
          statusFeedback = { text: `Cache refresh failed: ${err.message}`, tone: "error" };
        }
        renderModal();
      });
      dailyActions.appendChild(refreshCacheBtn);
      card.appendChild(dailyActions);
    }

    if (statusFeedback.text) {
      const msg = el("div", "fc-status-msg", statusFeedback.text);
      if (statusFeedback.tone) msg.dataset.tone = statusFeedback.tone;
      card.appendChild(msg);
    }

    modalEl.appendChild(card);
  }

  function renderDebugDock(mode, urlMatch, blocked) {
    if (!debugDockEl) return;
    const active = isDebugActive();
    debugDockEl.dataset.visible = String(active);
    if (!active) return;

    if (debugIdleToggleBtn) {
      debugIdleToggleBtn.textContent =
        debugMockIdleMs != null ? "Use Real Idle" : "Sim Idle (40s)";
    }
    if (debugHandleBtn) {
      debugHandleBtn.style.display = config.handle ? "none" : "";
    }
    if (debugTelemetryEl) {
      const idleSec = Math.floor(getIdleTimeMs() / 1000);
      const focused = Services.focus.activeWindow === window;
      const dailyInfo = state.daily.completed
        ? `solved (🔥${state.daily.currentStreak})`
        : state.daily.problem
        ? problemKey(state.daily.problem)
        : "unassigned";
      const lockInfo = state.lock.active
        ? problemKey(state.lock.problem) || "assigning"
        : "off";
      debugTelemetryEl.textContent =
        `mode=${mode} | heat=${state.heat.toFixed(1)}% | idle=${idleSec}s/${config.idleSeconds}s${
          debugMockIdleMs != null ? " [SIM]" : ""
        } | focus=${focused}\n` +
        `url=${urlMatch.kind}${urlMatch.platform ? `(${urlMatch.platform},${urlMatch.multiplier}x)` : ""} | blocked=${blocked} | daily=${dailyInfo} | lock=${lockInfo}`;
    }
  }

  function updateModalMetricsInPlace(mode) {
    if (!modalOpen || !modalEl) return;
    const heatNode = modalEl.querySelector("#fc-modal-heat-val");
    const fillNode = modalEl.querySelector("#fc-modal-meter-fill");
    const summaryNode = modalEl.querySelector("#fc-modal-live-summary");
    if (heatNode) heatNode.textContent = `${Math.round(state.heat)}%`;
    if (fillNode) fillNode.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
    if (summaryNode) {
      const idleSec = Math.floor(getIdleTimeMs() / 1000);
      summaryNode.textContent = `Handle: ${config.handle} • Mode: ${mode} • Recent 30m visits: ${state.recentVisitTimestamps.length} • OS Idle: ${idleSec}s / ${config.idleSeconds}s`;
    }
  }

  function renderAll(forceOverlay = false) {
    const nowMs = Date.now();
    const mode = getEffectiveMode(state, config, nowMs);
    const currentUrl = getCurrentTabUrl();
    const urlMatch = classifyUrl(currentUrl, config);
    const blocked = isUrlBlocked(urlMatch, mode, config);

    renderToolbarAndHud(mode, urlMatch, nowMs);
    renderOverlay(mode, blocked, forceOverlay);
    renderDebugDock(mode, urlMatch, blocked);
    if (modalOpen) {
      if (forceOverlay) {
        renderModal();
      } else {
        updateModalMetricsInPlace(mode);
      }
    }
  }

  async function onTick() {
    if (!stateLoaded) return;

    const nowMs = Date.now();
    const isFocusedWindow = Services.focus.activeWindow === window;
    const isMostRecent = Services.wm.getMostRecentWindow("navigator:browser") === window;

    // Only the focused window (or most recent window when Zen is unfocused) advances the heat/cooldown ticker
    if (isFocusedWindow || (!Services.focus.activeWindow && isMostRecent)) {
      const result = tickState(
        state,
        {
          nowMs,
          deltaSec: 1,
          windowFocused: isFocusedWindow,
          windowHidden: Boolean(document.hidden),
          idleTimeMs: getIdleTimeMs(),
          url: getCurrentTabUrl(),
        },
        config
      );

      state = result.state;

      if (result.events.length > 0) {
        debugLog("Events", { events: result.events, mode: result.mode, heat: Number(state.heat.toFixed(1)) }, "event");
      } else {
        const tickSig = `${result.mode}|${result.isActivelyDoomscrolling}|${Math.floor(state.heat / 5)}`;
        if (tickSig !== lastLoggedTickSignature) {
          lastLoggedTickSignature = tickSig;
          debugLog("Tick state", {
            mode: result.mode,
            active: result.isActivelyDoomscrolling,
            heat: Number(state.heat.toFixed(1)),
            idleSec: Math.floor(getIdleTimeMs() / 1000),
          });
        }
      }

      const significantEvent =
        result.events.includes("lock_triggered") ||
        result.events.includes("daily_rollover") ||
        result.events.includes("emergency_pause_expired");

      if (significantEvent) {
        await saveStateToDisk(true);
        await ensureRequiredProblemsAssigned();
      } else if (
        Math.abs(state.heat - lastSavedHeat) >= 1 &&
        nowMs - lastDiskSaveAtMs >= 5000
      ) {
        await saveStateToDisk(false);
      }
    }

    await ensureRequiredProblemsAssigned();
    renderAll(false);
  }

  // Event listeners & observers
  const progressListener = {
    onLocationChange() {
      const url = getCurrentTabUrl();
      const match = classifyUrl(url, config);
      debugLog("Navigation", { kind: match.kind, platform: match.platform, mult: match.multiplier, host: match.hostname });
      renderAll(false);
    },
  };

  const stateObserver = {
    async observe(_subject, topic, data) {
      if (topic !== OBS_TOPIC || data === winId) return;
      await loadStateFromDisk();
      renderAll(true);
    },
  };

  function syncDebugGlobal() {
    if (isDebugActive()) {
      window.ForcecodeDebug = {
        getState: () => structuredClone(state),
        getConfig: () => structuredClone(config),
        getLogs: () => [...debugLogs],
        getCurrentUrl: getCurrentTabUrl,
        classifyCurrentUrl: () => classifyUrl(getCurrentTabUrl(), config),
        addHeat: debugAddHeat,
        triggerLock: debugTriggerLock,
        mockDailyAC: debugMockDailyAC,
        mockLockAC: debugMockLockAC,
        resetState: debugResetState,
        setMockIdleMs: (ms) => {
          debugMockIdleMs = ms == null ? null : Number(ms);
          renderAll(true);
        },
      };
    } else if (window.ForcecodeDebug) {
      delete window.ForcecodeDebug;
    }
  }

  const prefObserver = {
    observe() {
      config = readPreferences();
      syncDebugGlobal();
      debugLog("Preferences updated", config);
      ensureRequiredProblemsAssigned();
      renderAll(true);
    },
  };

  function onTabSelect() {
    const url = getCurrentTabUrl();
    const match = classifyUrl(url, config);
    debugLog("Tab selected", { kind: match.kind, platform: match.platform, host: match.hostname });
    renderAll(false);
  }

  let tickTimer = null;

  function cleanup() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    try {
      gBrowser?.removeTabsProgressListener(progressListener);
      gBrowser?.tabContainer?.removeEventListener("TabSelect", onTabSelect);
    } catch {}
    try {
      Services.obs.removeObserver(stateObserver, OBS_TOPIC);
      Services.prefs.removeObserver(PREF_BRANCH, prefObserver);
    } catch {}
    toolbarBtn?.remove();
    viewportLayer?.remove();
    debugDockEl?.remove();
    if (window.ForcecodeDebug) {
      delete window.ForcecodeDebug;
    }
    delete window.__FORCECODE_INITIALIZED__;
  }

  async function boot() {
    mountChromeUI();
    await loadStateFromDisk();
    syncDebugGlobal();
    debugLog(
      "Booted Forcecode",
      {
        debugBuild: typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__,
        handle: config.handle || "(unset)",
        mode: getEffectiveMode(state, config, Date.now()),
      },
      "event"
    );

    gBrowser?.addTabsProgressListener(progressListener);
    gBrowser?.tabContainer?.addEventListener("TabSelect", onTabSelect);
    Services.obs.addObserver(stateObserver, OBS_TOPIC);
    Services.prefs.addObserver(PREF_BRANCH, prefObserver);

    if (typeof window.addUnloadListener === "function") {
      window.addUnloadListener(() => cleanup());
    } else {
      window.addEventListener("unload", cleanup, { once: true });
    }

    await ensureRequiredProblemsAssigned();
    renderAll(true);

    tickTimer = window.setInterval(() => {
      onTick().catch((err) => debugLog("Tick error", { error: err.message }, "error"));
    }, 1000);
  }

  const start = () => {
    boot().catch((err) => console.error("[Forcecode] Boot error:", err));
  };

  if (document.readyState === "complete" || document.readyState === "interactive") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
}

initForcecodeWindow();
