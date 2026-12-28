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
import { parseProblemStatement } from "../core/problemParser.mjs";
import {
  CPH_DEFAULT_PORT,
  buildCphPayload,
  buildFallbackCppContent,
  buildVscodeFileUri,
  postToCphWithRetry,
  sanitizeProblemFilename,
} from "../core/vscodeCph.mjs";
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
  getRecheckSpikeForVisitCount,
  normalizeConfig,
  startEmergencyPause,
  tickState,
} from "../core/heatMeter.mjs";

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const OBS_TOPIC = "forcecode:state-changed";
const PREF_BRANCH = "forcecode.";
const TELEMETRY_FRAME_SCRIPT =
  typeof __FORCECODE_TELEMETRY_FRAME_URI__ === "string"
    ? __FORCECODE_TELEMETRY_FRAME_URI__
    : "chrome://sine/content/forcecode/telemetry-frame.js";
const TELEMETRY_MESSAGE = "Forcecode:Telemetry";
const TELEMETRY_STALE_MS = 5000;
const CF_CAPTURE_FRAME_SCRIPT =
  typeof __FORCECODE_CF_CAPTURE_FRAME_URI__ === "string"
    ? __FORCECODE_CF_CAPTURE_FRAME_URI__
    : "chrome://sine/content/forcecode/cf-capture-frame.js";
const CF_PROBLEM_HTML_MESSAGE = "Forcecode:ProblemHtml";
const CF_CAPTURE_DEBUG_MESSAGE = "Forcecode:CaptureDebug";
const CF_STOP_CAPTURE_MESSAGE = "Forcecode:StopCapture";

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
  let lastTelemetry = null;
  const injectedFrameLoaders = new WeakSet();
  const injectedCfFrameLoaders = new WeakSet();
  const browserTelemetry = new WeakMap();
  let stateLoaded = false;
  let isTicking = false;
  let lastTickAtMs = 0;
  let isAssigningProblem = false;
  let cfAssignBackoffMs = 0;
  let cfAssignNextRetryAtMs = 0;
  let isVerifying = false;
  let isLaunchingVscode = false;
  let vscodeLaunchController = null;
  let vscodeAbortReason = null;
  let lastVerifyAtMs = 0;
  let lastDiskSaveAtMs = 0;
  let lastSavedHeat = 0;
  let modalOpen = false;
  let lastOverlaySignature = "";
  let statusFeedback = { text: "", tone: "" };
  const statementCache = new Map();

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
  let toolbarLabel = null;
  let viewportLayer = null;
  let heatEdge = null;
  let heatEdgeFill = null;
  let toastEl = null;
  let toastText = null;
  let toastActionBtn = null;
  let overlayEl = null;
  let overlayChromeEl = null;
  let overlayBrowserWrapEl = null;
  let embeddedBrowserEl = null;
  let embeddedBrowserProblemKey = "";
  let popoverBackdropEl = null;
  let popoverEl = null;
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
      vscodeFolder: getPrefStr("forcecode.vscode.folder", "").trim(),
      vscodeUseCph: getPrefBool("forcecode.vscode.useCph", true),
      vscodeCphPort: getPrefStr("forcecode.vscode.cphPort", String(CPH_DEFAULT_PORT)).trim(),
      vscodeTemplatePath: getPrefStr("forcecode.vscode.templatePath", "").trim(),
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
      await IOUtils.writeJSON(statePath, state, { tmpPath: `${statePath}.${winId}.tmp` });
      lastDiskSaveAtMs = Date.now();
      lastSavedHeat = state.heat;
      if (broadcast) {
        Services.obs.notifyObservers(null, OBS_TOPIC, winId);
      }
    } catch (err) {
      console.error("[Forcecode] Failed writing state:", err);
    }
  }

  async function persistCfCacheToDisk() {
    if (!cfCache) return;
    try {
      await IOUtils.writeJSON(cachePath, cfCache, { tmpPath: `${cachePath}.${winId}.tmp` });
    } catch (err) {
      console.warn("[Forcecode] Cache write failed:", err);
    }
  }

  function isPrimaryWindow() {
    const isFocusedWindow = Services.focus.activeWindow === window;
    const isMostRecent = Services.wm.getMostRecentWindow("navigator:browser") === window;
    return isFocusedWindow || (!Services.focus.activeWindow && isMostRecent);
  }

  function resetCfAssignBackoff() {
    cfAssignBackoffMs = 0;
    cfAssignNextRetryAtMs = 0;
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

    await persistCfCacheToDisk();
    return cfCache;
  }

  async function ensureRequiredProblemsAssigned({ force = false } = {}) {
    if (!config.handle || isAssigningProblem) return;

    const needsDaily = config.dailyEnabled && !state.daily.problem;
    const needsLock = state.lock.active && !state.lock.problem;
    if (!needsDaily && !needsLock) return;

    if (!force && !isPrimaryWindow()) return;
    if (!force && Date.now() < cfAssignNextRetryAtMs) return;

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

      resetCfAssignBackoff();
      if (changed) {
        statusFeedback = { text: "", tone: "" };
        await saveStateToDisk(true);
        renderAll(true);
      }
    } catch (err) {
      cfAssignBackoffMs = cfAssignBackoffMs ? Math.min(60_000, cfAssignBackoffMs * 2) : 5_000;
      cfAssignNextRetryAtMs = Date.now() + cfAssignBackoffMs;
      debugLog(
        "CF problem assignment failed",
        { error: err.message, nextRetrySec: Math.round(cfAssignBackoffMs / 1000) },
        "error"
      );
      statusFeedback = {
        text: `Codeforces fetch failed: ${err.message}. Retrying in ${Math.round(
          cfAssignBackoffMs / 1000
        )}s (or click Retry).`,
        tone: "error",
      };
      renderAll(false);
    } finally {
      isAssigningProblem = false;
    }
  }

  function openUrlInTab(url, { reusePrefix = false } = {}) {
    if (!url) return;
    try {
      if (reusePrefix && gBrowser?.tabs) {
        for (const tab of gBrowser.tabs) {
          const spec = tab.linkedBrowser?.currentURI?.spec || "";
          if (spec.startsWith(url)) {
            gBrowser.selectedTab = tab;
            return;
          }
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
      debugLog("Could not open tab", { url, error: err.message }, "error");
    }
  }

  function openProblemTab(problem) {
    openUrlInTab(problemUrl(problem), { reusePrefix: true });
  }

  function buildSubmitUrl(problem) {
    if (!problem || problem.contestId == null || !problem.index) return "";
    return `https://codeforces.com/contest/${problem.contestId}/submit?problemIndex=${encodeURIComponent(
      String(problem.index).trim().toUpperCase()
    )}`;
  }

  function openSubmitTab(problem) {
    const submitUrl = buildSubmitUrl(problem);
    if (!submitUrl) return;
    openUrlInTab(submitUrl, { reusePrefix: false });
  }

  function launchExternalUri(uriStr) {
    if (!uriStr) return false;
    const _Cc = globalThis.Cc ?? Components.classes;
    const _Ci = globalThis.Ci ?? Components.interfaces;
    const uri = Services.io.newURI(uriStr);
    const bc =
      gBrowser?.selectedBrowser?.browsingContext ||
      embeddedBrowserEl?.browsingContext ||
      window.browsingContext ||
      null;

    debugLog("Launching external URI", { uri: uriStr, hasBrowsingContext: Boolean(bc) });

    const extProto = _Cc["@mozilla.org/uriloader/external-protocol-service;1"].getService(
      _Ci.nsIExternalProtocolService
    );

    try {
      extProto.loadURI(uri, bc);
      debugLog("Launched external URI via nsIExternalProtocolService.loadURI", { uri: uriStr });
      return true;
    } catch (loadErr) {
      debugLog("nsIExternalProtocolService.loadURI failed, trying handler fallback", {
        uri: uriStr,
        error: loadErr?.message || String(loadErr),
      });
    }

    // Fallback: resolve protocol handler via nsIHandlerService / getProtocolHandlerInfo
    const handlerInfo = extProto.getProtocolHandlerInfo(uri.scheme);
    try {
      const handlerSvc = _Cc["@mozilla.org/uriloader/handler-service;1"].getService(
        _Ci.nsIHandlerService
      );
      handlerSvc.fillHandlerInfo(handlerInfo, "");
    } catch {}

    if (
      handlerInfo.preferredAction !== _Ci.nsIHandlerInfo.useSystemDefault &&
      handlerInfo.preferredAction !== _Ci.nsIHandlerInfo.useHelperApp
    ) {
      handlerInfo.preferredAction = _Ci.nsIHandlerInfo.useSystemDefault;
    }
    handlerInfo.launchWithURI(uri, bc);
    debugLog("Launched external URI via protocolHandlerInfo.launchWithURI", {
      uri: uriStr,
      scheme: uri.scheme,
    });
    return true;
  }

  function destroyEmbeddedBrowser() {
    if (!embeddedBrowserEl) {
      embeddedBrowserProblemKey = "";
      return;
    }
    try {
      embeddedBrowserEl.messageManager?.sendAsyncMessage(CF_STOP_CAPTURE_MESSAGE, {});
    } catch {}
    try {
      embeddedBrowserEl.remove();
    } catch {}
    embeddedBrowserEl = null;
    embeddedBrowserProblemKey = "";
  }

  function loadUrlIntoEmbeddedBrowser(browser, url) {
    if (!browser || !url) return;
    try {
      const uri = Services.io.newURI(url);
      try {
        browser.loadURI(uri, {
          triggeringPrincipal: Services.scriptSecurityManager.getContentPrincipal(uri, {}),
        });
        return;
      } catch {
        browser.loadURI(uri, {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
        return;
      }
    } catch (err) {
      debugLog("Embedded browser loadURI fallback", { url, error: err?.message });
      try {
        browser.setAttribute("src", url);
      } catch {}
    }
  }

  function attachCfCaptureScript(browser) {
    if (!browser || !browser.messageManager) return;
    try {
      browser.messageManager.loadFrameScript(CF_CAPTURE_FRAME_SCRIPT, false);
      debugLog("Loaded cf-capture-frame.js into embedded browser");
    } catch (err) {
      debugLog("Failed loading cf-capture-frame.js", { error: err?.message }, "error");
    }
  }

  function ensureEmbeddedBrowser(problem, { forceReload = false } = {}) {
    if (!problem || !overlayBrowserWrapEl) {
      destroyEmbeddedBrowser();
      return;
    }

    const key = problemKey(problem);
    const url = problemUrl(problem);
    if (!key || !url) {
      destroyEmbeddedBrowser();
      return;
    }

    if (!embeddedBrowserEl) {
      const browser = document.createXULElement("browser");
      browser.setAttribute("type", "content");
      browser.setAttribute("remote", "true");
      browser.setAttribute("maychangeremoteness", "true");
      browser.setAttribute("disableglobalhistory", "true");
      browser.setAttribute("transparent", "true");
      browser.setAttribute("flex", "1");
      browser.className = "fc-embedded-browser";
      // Re-attach cf-capture-frame.js whenever Gecko recreates the frameLoader across a
      // Fission remoteness switch (e.g. initial about:blank -> webIsolated=https://codeforces.com).
      browser.addEventListener("XULFrameLoaderCreated", () => {
        if (browser === embeddedBrowserEl) {
          attachCfCaptureScript(browser);
        }
      });
      overlayBrowserWrapEl.appendChild(browser);
      embeddedBrowserEl = browser;
      embeddedBrowserProblemKey = key;
      attachCfCaptureScript(browser);
      loadUrlIntoEmbeddedBrowser(browser, url);
      debugLog("Mounted embedded CF browser", { key, url }, "event");
      return;
    }

    if (embeddedBrowserEl.parentNode !== overlayBrowserWrapEl) {
      overlayBrowserWrapEl.appendChild(embeddedBrowserEl);
    }

    if (embeddedBrowserProblemKey !== key || forceReload) {
      embeddedBrowserProblemKey = key;
      loadUrlIntoEmbeddedBrowser(embeddedBrowserEl, url);
      debugLog(forceReload ? "Reloaded embedded CF browser" : "Navigated embedded CF browser", {
        key,
        url,
      });
    }
  }

  function findProblemForCapturedUrl(capturedUrl) {
    const candidates = [state.lock?.problem, state.daily?.problem].filter(Boolean);
    const normUrl = String(capturedUrl || "").toLowerCase();
    for (const p of candidates) {
      const cid = p.contestId != null ? String(p.contestId) : "";
      const idx = p.index ? String(p.index).trim().toLowerCase() : "";
      if (
        cid &&
        idx &&
        (normUrl.includes(`/problemset/problem/${cid}/${idx}`) ||
          normUrl.includes(`/contest/${cid}/problem/${idx}`) ||
          normUrl.includes(`/gym/${cid}/problem/${idx}`))
      ) {
        return p;
      }
    }
    return state.lock?.active ? state.lock.problem : state.daily?.problem || null;
  }

  const cfCaptureListener = {
    receiveMessage(message) {
      if (message?.name === CF_CAPTURE_DEBUG_MESSAGE) {
        debugLog("CF embed frame", message.data || {});
        return;
      }
      if (message?.name !== CF_PROBLEM_HTML_MESSAGE) return;
      const html = String(message.data?.html || "");
      const capturedUrl = String(message.data?.url || "");
      if (!html) return;

      const problem = findProblemForCapturedUrl(capturedUrl);
      if (!problem) return;

      const key = problemKey(problem);
      if (!key) return;

      try {
        const statement = parseProblemStatement(html, { ...problem, url: capturedUrl || problemUrl(problem) });
        if (statement) {
          statementCache.set(key, { status: "ready", statement });
          debugLog("Captured CF statement from embedded browser", {
            key,
            samples: statement.samples.length,
            styled: Boolean(message.data?.styled),
          });
        }
      } catch (err) {
        debugLog("Failed parsing captured CF statement", { key, error: err?.message }, "error");
      }
    },
  };

  function abortVscodeLaunch(reason = "cancel") {
    if (!vscodeLaunchController) return;
    vscodeAbortReason = reason;
    try {
      vscodeLaunchController.abort();
    } catch {}
  }

  function setStatusAndPatch(text, tone = "") {
    statusFeedback = { text, tone };
    renderAll(false);
    if (modalOpen) {
      renderModal();
    }
  }

  async function handleOpenInVscode(problem) {
    if (!problem || isLaunchingVscode) return;

    if (!config.vscodeFolder) {
      setStatusAndPatch(
        "Set your VS Code folder in Sine → Forcecode preferences (VS Code & CPH Integration).",
        "error"
      );
      return;
    }

    const folderUri = buildVscodeFileUri(config.vscodeFolder);
    if (!folderUri) {
      setStatusAndPatch(
        "Invalid VS Code folder path. Use a local Windows path (e.g. D:\\Coding\\codeforces).",
        "error"
      );
      return;
    }

    isLaunchingVscode = true;
    vscodeLaunchController = new AbortController();
    vscodeAbortReason = null;
    setStatusAndPatch("Opening VS Code…", "");

    try {
      launchExternalUri(folderUri);

      const key = problemKey(problem);
      const stmtEntry = key ? statementCache.get(key) : null;
      const parsedStatement = stmtEntry?.status === "ready" ? stmtEntry.statement : null;
      const payload = buildCphPayload(parsedStatement, problem);

      if (config.vscodeUseCph) {
        setStatusAndPatch("Waiting for VS Code + CPH… (0s)", "");
        const cphRes = await postToCphWithRetry(payload, {
          port: config.vscodeCphPort,
          fetchFn: fetch,
          signal: vscodeLaunchController.signal,
          onProgress: ({ elapsedMs }) => {
            if (vscodeLaunchController?.signal.aborted) return;
            const sec = Math.max(1, Math.round(elapsedMs / 1000));
            setStatusAndPatch(`Waiting for VS Code + CPH… (${sec}s)`, "");
          },
        });
        if (cphRes.ok) {
          debugLog("Sent problem to CPH", { key, attempts: cphRes.attempts }, "event");
          setStatusAndPatch("Sent to CPH!", "success");
          return;
        }
        if (cphRes.aborted && vscodeAbortReason === "cancel") {
          debugLog("VS Code/CPH wait cancelled", { key, attempts: cphRes.attempts });
          return;
        }
        if (cphRes.aborted && vscodeAbortReason === "fallback") {
          debugLog("User triggered immediate .cpp fallback", { key, attempts: cphRes.attempts });
          setStatusAndPatch("Creating local .cpp file…", "");
        } else {
          debugLog("CPH unreachable, falling back to local .cpp", {
            key,
            error: cphRes.error,
            attempts: cphRes.attempts,
          });
          setStatusAndPatch("CPH did not respond — creating local .cpp file…", "");
        }
      }

      const filename = sanitizeProblemFilename(problem);
      const filePath = PathUtils.join(config.vscodeFolder, filename);
      if (!(await IOUtils.exists(filePath))) {
        let templateContent = "";
        if (config.vscodeTemplatePath) {
          try {
            if (await IOUtils.exists(config.vscodeTemplatePath)) {
              templateContent = await IOUtils.readUTF8(config.vscodeTemplatePath);
            }
          } catch (tplErr) {
            debugLog("Template read failed, using default C++20 starter", {
              path: config.vscodeTemplatePath,
              error: tplErr.message,
            });
          }
        }
        const cppContent = buildFallbackCppContent(problem, templateContent);
        await IOUtils.writeUTF8(filePath, cppContent, { tmpPath: `${filePath}.${winId}.tmp` });
      }

      const fileUri = buildVscodeFileUri(filePath);
      if (fileUri) {
        launchExternalUri(fileUri);
      }
      debugLog("Opened fallback .cpp in VS Code", { filePath }, "event");
      setStatusAndPatch(`Opened ${filename} in VS Code.`, "success");
    } catch (err) {
      debugLog("Open in VS Code failed", { error: err.message }, "error");
      setStatusAndPatch(`VS Code launch failed: ${err.message}`, "error");
    } finally {
      vscodeLaunchController = null;
      vscodeAbortReason = null;
      isLaunchingVscode = false;
      renderAll(false);
      if (modalOpen) {
        renderModal();
      }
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
    renderAll(false);
    if (modalOpen) renderModal();

    let unlocked = false;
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
        unlocked = true;
        abortVscodeLaunch("cancel");
        const solvedKey = problemKey(targetProblem);
        if (cfCache && solvedKey && !cfCache.solvedKeys.includes(solvedKey)) {
          cfCache.solvedKeys.push(solvedKey);
          await persistCfCacheToDisk();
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
      renderAll(unlocked);
      if (modalOpen) renderModal();
    }
  }

  async function handleReroll(targetKind) {
    const isLock = targetKind === "lock";
    const entry = isLock ? state.lock : state.daily;
    if (!canReroll(entry)) return;

    abortVscodeLaunch("cancel");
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

  function mountChromeUI() {
    // Remove any orphaned elements from a previous hot-reload
    document.getElementById("forcecode-toolbar-btn")?.remove();
    document.getElementById("forcecode-viewport-layer")?.remove();
    document.getElementById("forcecode-debug-dock")?.remove();

    // 1. Native-styled Zen toolbar button (dot + quiet label)
    const navTarget =
      document.getElementById("nav-bar-customization-target") ||
      document.getElementById("nav-bar");
    if (navTarget) {
      toolbarBtn = el("button", "toolbarbutton-1");
      toolbarBtn.id = "forcecode-toolbar-btn";
      toolbarBtn.setAttribute("title", "Forcecode");
      toolbarBtn.appendChild(el("span", "fc-tb-dot"));
      toolbarLabel = el("span", "", "Forcecode");
      toolbarBtn.appendChild(toolbarLabel);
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

      // Ambient top heat hairline
      heatEdge = el("div");
      heatEdge.id = "forcecode-heat-edge";
      heatEdgeFill = el("div");
      heatEdgeFill.id = "forcecode-heat-edge-fill";
      heatEdge.appendChild(heatEdgeFill);

      // Quiet Zen-style floating toast (warm / warning / emergency pause)
      toastEl = el("div");
      toastEl.id = "forcecode-toast";
      toastEl.appendChild(el("span", "fc-toast-dot"));
      toastText = el("span", "", "");
      toastActionBtn = el("button", "fc-toast-action", "Details");
      toastActionBtn.addEventListener("click", () => {
        const mode = getEffectiveMode(state, config, Date.now());
        if (mode === "emergency_pause" && state.lock.problem) {
          openProblemTab(state.lock.problem);
        } else {
          modalOpen = true;
          renderModal();
        }
      });
      toastEl.appendChild(toastText);
      toastEl.appendChild(toastActionBtn);

      // Full-canvas Zen Focus Curtain with persistent chrome bar + embedded browser wrapper
      overlayEl = el("div");
      overlayEl.id = "forcecode-overlay";
      overlayChromeEl = el("div", "fc-overlay-chrome");
      overlayBrowserWrapEl = el("div", "fc-overlay-browser-wrap");
      overlayBrowserWrapEl.hidden = true;
      overlayEl.appendChild(overlayChromeEl);
      overlayEl.appendChild(overlayBrowserWrapEl);

      // Zen-native anchored status popover
      popoverBackdropEl = el("div");
      popoverBackdropEl.id = "forcecode-popover-backdrop";
      popoverBackdropEl.addEventListener("click", (ev) => {
        if (ev.target === popoverBackdropEl) {
          modalOpen = false;
          renderModal();
        }
      });
      popoverEl = el("div");
      popoverEl.id = "forcecode-popover";
      popoverBackdropEl.appendChild(popoverEl);

      viewportLayer.appendChild(heatEdge);
      viewportLayer.appendChild(toastEl);
      viewportLayer.appendChild(overlayEl);
      viewportLayer.appendChild(popoverBackdropEl);

      // Persistent open-by-default Zen-native Debug Inspector Dock
      debugDockEl = el("div");
      debugDockEl.id = "forcecode-debug-dock";
      debugDockEl.dataset.collapsed = String(debugDockCollapsed);

      const dockBar = el("div", "fc-debug-dock-bar");
      dockBar.appendChild(
        el(
          "span",
          "",
          typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__
            ? "Forcecode · Debug"
            : "Forcecode · Inspector"
        )
      );

      const barBtns = el("div", "fc-debug-actions");
      const openModalBtn = el("button", "fc-btn-debug", "Popover");
      openModalBtn.addEventListener("click", () => {
        modalOpen = !modalOpen;
        renderModal();
      });
      barBtns.appendChild(openModalBtn);

      const clearLogBtn = el("button", "fc-btn-debug", "Clear");
      clearLogBtn.addEventListener("click", () => {
        debugLogs.length = 0;
        if (debugLogEl) debugLogEl.replaceChildren();
      });
      barBtns.appendChild(clearLogBtn);

      debugCollapseBtn = el("button", "fc-btn-debug", debugDockCollapsed ? "+" : "−");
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
        const b = el("button", "fc-btn-debug", label);
        b.addEventListener("click", onClick);
        actionRow.appendChild(b);
        return b;
      };

      debugHandleBtn = addDockBtn("Handle: tourist", () => {
        try {
          Services.prefs.setStringPref("forcecode.cf.handle", "tourist");
        } catch {}
        config = readPreferences();
        debugLog("Set test handle", { handle: config.handle }, "event");
        ensureRequiredProblemsAssigned();
        renderAll(true);
      });
      addDockBtn("+25% Heat", () => debugAddHeat(25));
      addDockBtn("Lock", () => debugTriggerLock());
      addDockBtn("Daily AC", () => debugMockDailyAC());
      addDockBtn("Lock AC", () => debugMockLockAC());
      debugIdleToggleBtn = addDockBtn("Sim Idle", () => {
        debugMockIdleMs = debugMockIdleMs != null ? null : 40_000;
        debugLog("Toggled mock idle", { debugMockIdleMs }, "event");
        renderAll(true);
      });
      addDockBtn("Reset", () => debugResetState());
      dockBody.appendChild(actionRow);

      debugLogEl = el("div", "fc-debug-log");
      for (const existing of debugLogs) {
        appendDebugLogNode(existing);
      }
      dockBody.appendChild(debugLogEl);
      debugDockEl.appendChild(dockBody);

      const dockHost = document.getElementById("browser") || document.documentElement;
      dockHost.appendChild(debugDockEl);

      viewportHost.appendChild(viewportLayer);
    }
  }

  function renderToolbarAndHud(mode, urlMatch, nowMs) {
    if (toolbarBtn && toolbarLabel) {
      if (mode === "setup") {
        toolbarLabel.textContent = "Forcecode";
        toolbarBtn.dataset.state = "daily-pending";
      } else if (mode === "hard_focus_lock") {
        toolbarLabel.textContent = "Locked";
        toolbarBtn.dataset.state = "locked";
      } else if (mode === "emergency_pause") {
        const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
        toolbarLabel.textContent = `Paused ${Math.ceil(leftSec / 60)}m`;
        toolbarBtn.dataset.state = "paused";
      } else if (mode === "daily_gate") {
        toolbarLabel.textContent =
          state.daily.currentStreak > 0 ? `Daily · ${state.daily.currentStreak}d` : "Daily";
        toolbarBtn.dataset.state = "daily-pending";
      } else {
        const heatPct = Math.round(state.heat);
        toolbarLabel.textContent =
          heatPct >= 20
            ? `${heatPct}%`
            : state.daily.currentStreak > 0
            ? `${state.daily.currentStreak}d`
            : "Forcecode";
        toolbarBtn.dataset.state = heatPct >= 85 ? "locked" : "daily-done";
      }
    }

    if (!heatEdge || !heatEdgeFill || !toastEl) return;

    const zone = getHeatZone(state.heat);
    const showFeedHeat = mode === "active" && urlMatch.kind === "feed" && (zone === "warm" || zone === "warning");
    const beh = state.lastBehavior || { behavior: "idle", label: "Idle", multiplier: 0 };
    const behRateText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;

    if (showFeedHeat) {
      heatEdge.dataset.visible = "true";
      heatEdge.dataset.tone = zone === "warning" ? "danger" : "warn";
      heatEdgeFill.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
    } else {
      heatEdge.dataset.visible = "false";
    }

    if (mode === "emergency_pause" && urlMatch.kind !== "feed") {
      const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
      toastEl.dataset.visible = "true";
      toastEl.dataset.tone = "pause";
      toastText.textContent = `Hard focus resumes in ${formatDuration(leftSec)}`;
      toastActionBtn.textContent = "Open problem";
    } else if (mode === "active" && urlMatch.kind === "feed" && zone === "warning") {
      const effMult = beh.multiplier > 0 ? beh.multiplier : urlMatch.multiplier || 1;
      const secsLeft = estimateSecondsToLock(state.heat, config, effMult);
      toastEl.dataset.visible = "true";
      toastEl.dataset.tone = "danger";
      toastText.textContent = `${Math.round(state.heat)}% · ${behRateText} · ${formatDuration(secsLeft)} left`;
      toastActionBtn.textContent = "Status";
    } else if (mode === "active" && urlMatch.kind === "feed" && zone === "warm") {
      toastEl.dataset.visible = "true";
      toastEl.dataset.tone = "warn";
      toastText.textContent = `${Math.round(state.heat)}% · ${behRateText}`;
      toastActionBtn.textContent = "Status";
    } else {
      toastEl.dataset.visible = "false";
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

  function updateOverlayControlsInPlace(entry) {
    if (!overlayEl) return;

    const statusNode = overlayEl.querySelector("#fc-overlay-status-line");
    if (statusNode) {
      statusNode.textContent = statusFeedback.text || "";
      if (statusFeedback.tone) {
        statusNode.dataset.tone = statusFeedback.tone;
      } else {
        delete statusNode.dataset.tone;
      }
    }

    const vscodeBtn = overlayEl.querySelector("#fc-overlay-vscode-btn");
    if (vscodeBtn) {
      vscodeBtn.disabled = isLaunchingVscode;
      vscodeBtn.textContent = isLaunchingVscode ? "Opening VS Code…" : "Open in VS Code";
    }

    const cppNowBtn = overlayEl.querySelector("#fc-overlay-cpp-now-btn");
    if (cppNowBtn) {
      cppNowBtn.style.display = isLaunchingVscode && config.vscodeUseCph ? "" : "none";
    }

    const verifyBtn = overlayEl.querySelector("#fc-overlay-verify-btn");
    if (verifyBtn) {
      verifyBtn.disabled = isVerifying;
      verifyBtn.textContent = isVerifying ? "Checking…" : "Check submission";
    }

    const rerollBtn = overlayEl.querySelector("#fc-overlay-reroll-btn");
    if (rerollBtn && entry) {
      rerollBtn.disabled = !canReroll(entry) || isVerifying;
      rerollBtn.textContent = canReroll(entry) ? "Reroll (1)" : "Reroll used";
    }
  }

  function renderOverlay(mode, blocked, forceRebuild = false) {
    if (!overlayEl || !overlayChromeEl || !overlayBrowserWrapEl) return;

    const isLock = mode === "hard_focus_lock" || mode === "emergency_pause";
    const gateActive = mode === "daily_gate" || isLock;
    const targetKind = isLock ? "lock" : "daily";
    const entry = isLock ? state.lock : state.daily;
    const problem = gateActive ? entry?.problem || null : null;

    if (!blocked) {
      overlayEl.dataset.visible = "false";
      lastOverlaySignature = "";
      // Keep the embedded Codeforces <browser> alive while a gate/lock is still active so
      // switching to an unlocked tab and back doesn't reload the page or lose scroll position.
      if (!gateActive || !problem) {
        overlayEl.classList.remove("fc-curtain-embedded");
        overlayBrowserWrapEl.hidden = true;
        destroyEmbeddedBrowser();
      }
      return;
    }

    const pKey = problemKey(problem);
    const signature = [
      mode,
      pKey,
      entry?.rerollsUsed || 0,
      emergencyOpen ? "1" : "0",
      isDebugActive() ? "1" : "0",
      debugMockIdleMs ?? "",
    ].join("|");

    overlayEl.dataset.visible = "true";

    if (problem) {
      overlayEl.classList.add("fc-curtain-embedded");
      overlayBrowserWrapEl.hidden = false;
      ensureEmbeddedBrowser(problem);
    } else {
      overlayEl.classList.remove("fc-curtain-embedded");
      overlayBrowserWrapEl.hidden = true;
      destroyEmbeddedBrowser();
    }

    if (!forceRebuild && signature === lastOverlaySignature) {
      updateEmergencyCountdownInPlace(Date.now());
      updateOverlayControlsInPlace(entry);
      return;
    }
    lastOverlaySignature = signature;

    overlayChromeEl.replaceChildren();

    const range = isLock
      ? getEscalatedLockRatingRange(state, config)
      : { minRating: config.dailyMinRating, maxRating: config.dailyMaxRating };

    const modeLabel =
      mode === "hard_focus_lock"
        ? "Hard focus"
        : mode === "emergency_pause"
        ? "Emergency pause · feeds blocked"
        : "Daily social gate";

    if (problem) {
      // Compact Zen-native top bar above the live embedded Codeforces <browser>
      const bar = el("div", "fc-overlay-bar");

      const left = el("div", "fc-overlay-bar-left");
      const stateGroup = el("div", "fc-curtain-state");
      const dot = el("span", "fc-state-dot");
      dot.dataset.mode = mode;
      stateGroup.appendChild(dot);
      stateGroup.appendChild(el("span", "", modeLabel));
      left.appendChild(stateGroup);

      const metaParts = [`CF ${pKey}`];
      if (problem.rating) metaParts.push(String(problem.rating));
      metaParts.push(
        isLock
          ? `Lock ${state.locksCompletedToday + 1} (${range.minRating}–${range.maxRating})`
          : `Streak ${state.daily.currentStreak}d`
      );
      left.appendChild(el("span", "fc-overlay-bar-meta", metaParts.join(" · ")));
      bar.appendChild(left);

      const actions = el("div", "fc-overlay-bar-actions");

      const vscodeBtn = el(
        "button",
        "fc-btn fc-btn-primary fc-btn-sm",
        isLaunchingVscode ? "Opening VS Code…" : "Open in VS Code"
      );
      vscodeBtn.id = "fc-overlay-vscode-btn";
      vscodeBtn.disabled = isLaunchingVscode;
      vscodeBtn.addEventListener("click", () => handleOpenInVscode(problem));
      actions.appendChild(vscodeBtn);

      const cppNowBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open .cpp now");
      cppNowBtn.id = "fc-overlay-cpp-now-btn";
      cppNowBtn.style.display = isLaunchingVscode && config.vscodeUseCph ? "" : "none";
      cppNowBtn.addEventListener("click", () => abortVscodeLaunch("fallback"));
      actions.appendChild(cppNowBtn);

      const submitBtn = el("button", "fc-btn fc-btn-sm", "Submit");
      submitBtn.addEventListener("click", () => {
        const submitUrl = buildSubmitUrl(problem);
        if (!submitUrl) return;
        ensureEmbeddedBrowser(problem);
        if (embeddedBrowserEl) {
          loadUrlIntoEmbeddedBrowser(embeddedBrowserEl, submitUrl);
          debugLog("Navigated embedded CF browser to Submit", {
            key: pKey,
            url: submitUrl,
          });
        }
      });
      actions.appendChild(submitBtn);

      const verifyBtn = el(
        "button",
        "fc-btn fc-btn-sm",
        isVerifying ? "Checking…" : "Check submission"
      );
      verifyBtn.id = "fc-overlay-verify-btn";
      verifyBtn.disabled = isVerifying;
      verifyBtn.addEventListener("click", () => handleVerify(targetKind));
      actions.appendChild(verifyBtn);

      const reloadBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Reload");
      reloadBtn.addEventListener("click", () => {
        ensureEmbeddedBrowser(problem, { forceReload: true });
      });
      actions.appendChild(reloadBtn);

      const openTabBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open in tab");
      openTabBtn.addEventListener("click", () => openProblemTab(problem));
      actions.appendChild(openTabBtn);

      const rerollBtn = el(
        "button",
        "fc-btn fc-btn-ghost fc-btn-sm",
        canReroll(entry) ? "Reroll (1)" : "Reroll used"
      );
      rerollBtn.id = "fc-overlay-reroll-btn";
      rerollBtn.disabled = !canReroll(entry) || isVerifying;
      rerollBtn.addEventListener("click", () => handleReroll(targetKind));
      actions.appendChild(rerollBtn);

      if (mode === "hard_focus_lock") {
        const pauseToggle = el(
          "button",
          "fc-btn fc-btn-ghost fc-btn-sm",
          emergencyOpen ? "Cancel pause" : "Pause 15m"
        );
        pauseToggle.addEventListener("click", () => {
          emergencyOpen = !emergencyOpen;
          emergencyStartedAtMs = emergencyOpen ? Date.now() : 0;
          emergencyTypedPhrase = "";
          renderOverlay(mode, true, true);
        });
        actions.appendChild(pauseToggle);
      }

      bar.appendChild(actions);
      overlayChromeEl.appendChild(bar);

      // Persistent status line patched in-place without touching the <browser>
      const statusLine = el("div", "fc-status-line", statusFeedback.text || "");
      statusLine.id = "fc-overlay-status-line";
      if (statusFeedback.tone) statusLine.dataset.tone = statusFeedback.tone;
      overlayChromeEl.appendChild(statusLine);
    } else {
      // Fallback editorial state while problem is being assigned or CF API failed
      const topRail = el("div", "fc-curtain-top");
      const stateGroup = el("div", "fc-curtain-state");
      const dot = el("span", "fc-state-dot");
      dot.dataset.mode = mode;
      stateGroup.appendChild(dot);
      stateGroup.appendChild(el("span", "", modeLabel));
      topRail.appendChild(stateGroup);
      topRail.appendChild(
        el(
          "span",
          "",
          isLock
            ? `Lock ${state.locksCompletedToday + 1} today · ${range.minRating}–${range.maxRating}`
            : `${state.daily.dateKey} · Streak ${state.daily.currentStreak} (best ${state.daily.bestStreak})`
        )
      );
      overlayChromeEl.appendChild(topRail);

      const main = el("div", "fc-curtain-main");
      const eyebrow = el("div", "fc-eyebrow");
      eyebrow.appendChild(
        el("span", "", isLock ? "Assigning penalty problem…" : "Assigning today's daily problem…")
      );
      main.appendChild(eyebrow);

      main.appendChild(
        el(
          "h1",
          "fc-hero-title",
          isLock ? "Time to solve a problem." : "Start with today's Daily."
        )
      );

      main.appendChild(
        el(
          "p",
          "fc-curtain-desc",
          isLock
            ? "Your doomscroll heat reached 100%. Solve this problem on Codeforces to lift Hard Focus Mode."
            : "Social feeds stay paused until today's Daily Problem is Accepted."
        )
      );

      const actions = el("div", "fc-actions");
      const retryBtn = el("button", "fc-btn fc-btn-primary", "Retry fetch");
      retryBtn.addEventListener("click", () => {
        resetCfAssignBackoff();
        ensureRequiredProblemsAssigned({ force: true });
      });
      actions.appendChild(retryBtn);

      if (mode === "hard_focus_lock") {
        const pauseToggle = el(
          "button",
          "fc-btn fc-btn-ghost",
          emergencyOpen ? "Cancel pause" : "Pause 15m"
        );
        pauseToggle.addEventListener("click", () => {
          emergencyOpen = !emergencyOpen;
          emergencyStartedAtMs = emergencyOpen ? Date.now() : 0;
          emergencyTypedPhrase = "";
          renderOverlay(mode, true, true);
        });
        actions.appendChild(pauseToggle);
      }
      main.appendChild(actions);

      const statusLine = el("div", "fc-status-line", statusFeedback.text || "");
      statusLine.id = "fc-overlay-status-line";
      if (statusFeedback.tone) statusLine.dataset.tone = statusFeedback.tone;
      main.appendChild(statusLine);
      overlayChromeEl.appendChild(main);
    }

    // Hairline-separated Emergency Pause drawer (Hard Focus only, rendered above <browser>)
    if (mode === "hard_focus_lock" && emergencyOpen) {
      const emBox = el("div", "fc-emergency-drawer");
      const waitLabel = el("div", "fc-status-line", "");
      waitLabel.id = "fc-emergency-wait-label";
      emBox.appendChild(waitLabel);

      emBox.appendChild(el("div", "fc-phrase-target", EMERGENCY_PHRASE));

      const input = el("input", "fc-input");
      input.type = "text";
      input.placeholder = "Type the phrase above (paste disabled)…";
      input.value = emergencyTypedPhrase;
      input.addEventListener("paste", (ev) => ev.preventDefault());
      input.addEventListener("input", () => {
        emergencyTypedPhrase = input.value;
        updateEmergencyCountdownInPlace(Date.now());
      });
      emBox.appendChild(input);

      const emActions = el("div", "fc-actions");
      const confirmBtn = el("button", "fc-btn fc-btn-primary", "Confirm 15m pause");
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
          updateOverlayControlsInPlace(entry);
        }
      });
      emActions.appendChild(confirmBtn);

      if (isDebugActive()) {
        const fillBtn = el("button", "fc-btn-debug", "Fill phrase");
        fillBtn.addEventListener("click", () => {
          emergencyTypedPhrase = EMERGENCY_PHRASE;
          input.value = EMERGENCY_PHRASE;
          updateEmergencyCountdownInPlace(Date.now());
        });
        emActions.appendChild(fillBtn);
      }
      emBox.appendChild(emActions);
      overlayChromeEl.appendChild(emBox);
    }

    updateEmergencyCountdownInPlace(Date.now());
  }

  function renderModal() {
    if (!popoverBackdropEl || !popoverEl) return;
    if (!modalOpen) {
      popoverBackdropEl.dataset.visible = "false";
      return;
    }

    popoverBackdropEl.dataset.visible = "true";
    popoverEl.replaceChildren();

    const nowMs = Date.now();
    const mode = getEffectiveMode(state, config, nowMs);

    const header = el("div", "fc-pop-header");
    const titleWrap = el("div", "");
    titleWrap.appendChild(el("div", "fc-pop-title", "Forcecode"));
    if (config.handle) {
      titleWrap.appendChild(el("div", "fc-pop-handle", `@${config.handle}`));
    }
    header.appendChild(titleWrap);

    const closeBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Close");
    closeBtn.addEventListener("click", () => {
      modalOpen = false;
      renderModal();
    });
    header.appendChild(closeBtn);
    popoverEl.appendChild(header);

    if (mode === "setup") {
      popoverEl.appendChild(
        el(
          "p",
          "fc-curtain-desc",
          "Set your Codeforces handle in Sine → Forcecode preferences to enable the Daily Gate and Heat Meter."
        )
      );
      const actions = el("div", "fc-actions");
      const openPrefsBtn = el("button", "fc-btn fc-btn-primary fc-btn-sm", "Open preferences");
      openPrefsBtn.addEventListener("click", () => {
        modalOpen = false;
        renderModal();
        openUrlInTab("about:preferences", { reusePrefix: true });
      });
      actions.appendChild(openPrefsBtn);
      popoverEl.appendChild(actions);
      return;
    }

    // Compact heat meter section
    const meterWrap = el("div", "fc-pop-meter");
    const topRow = el("div", "fc-pop-row");
    const heatLabel = el("span", "", "Heat ");
    const heatStrong = el("strong", "", `${Math.round(state.heat)}%`);
    heatStrong.id = "fc-modal-heat-val";
    heatLabel.appendChild(heatStrong);
    topRow.appendChild(heatLabel);
    topRow.appendChild(
      el("span", "", `Streak ${state.daily.currentStreak}d · Locks ${state.locksCompletedToday}`)
    );
    meterWrap.appendChild(topRow);

    const track = el("div", "fc-meter-track");
    const fill = el("div", "fc-meter-fill");
    fill.id = "fc-modal-meter-fill";
    fill.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
    fill.dataset.tone = state.heat >= 85 ? "danger" : state.heat >= 60 ? "warn" : "";
    track.appendChild(fill);
    meterWrap.appendChild(track);

    const idleSec = Math.floor(getIdleTimeMs() / 1000);
    const beh = state.lastBehavior || { label: "Idle", multiplier: 0 };
    const behText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;
    const liveSummary = el(
      "div",
      "fc-pop-row",
      `${behText} · Idle ${idleSec}s/${config.idleSeconds}s · ${state.recentVisitTimestamps.length} visits (30m)`
    );
    liveSummary.id = "fc-modal-live-summary";
    meterWrap.appendChild(liveSummary);
    popoverEl.appendChild(meterWrap);

    // Daily problem section
    if (config.dailyEnabled) {
      popoverEl.appendChild(el("div", "fc-pop-divider"));

      const dailyWrap = el("div", "fc-pop-problem");
      const metaLine = state.daily.problem
        ? `${state.daily.completed ? "Daily solved" : "Daily"} · ${problemKey(
            state.daily.problem
          )} · ${state.daily.problem.rating || ""}`
        : `Daily · ${state.daily.dateKey}`;
      dailyWrap.appendChild(el("div", "fc-pop-handle", metaLine));
      dailyWrap.appendChild(
        el(
          "div",
          "fc-pop-problem-name",
          state.daily.problem ? state.daily.problem.name : "Fetching problem…"
        )
      );
      popoverEl.appendChild(dailyWrap);

      const dailyActions = el("div", "fc-actions");
      if (state.daily.problem) {
        const vscodeDaily = el(
          "button",
          "fc-btn fc-btn-primary fc-btn-sm",
          isLaunchingVscode ? "Opening…" : "VS Code"
        );
        vscodeDaily.disabled = isLaunchingVscode;
        vscodeDaily.addEventListener("click", () => handleOpenInVscode(state.daily.problem));
        dailyActions.appendChild(vscodeDaily);

        if (isLaunchingVscode && config.vscodeUseCph) {
          const cppNowDaily = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open .cpp now");
          cppNowDaily.addEventListener("click", () => abortVscodeLaunch("fallback"));
          dailyActions.appendChild(cppNowDaily);
        }

        const openDaily = el("button", "fc-btn fc-btn-sm", "Open CF");
        openDaily.addEventListener("click", () => {
          modalOpen = false;
          renderModal();
          openProblemTab(state.daily.problem);
        });
        dailyActions.appendChild(openDaily);

        if (!state.daily.completed) {
          const verifyDaily = el(
            "button",
            "fc-btn fc-btn-sm",
            isVerifying ? "Checking…" : "Check AC"
          );
          verifyDaily.disabled = isVerifying;
          verifyDaily.addEventListener("click", () => handleVerify("daily"));
          dailyActions.appendChild(verifyDaily);

          const rerollDaily = el(
            "button",
            "fc-btn fc-btn-ghost fc-btn-sm",
            canReroll(state.daily) ? "Reroll" : "Used"
          );
          rerollDaily.disabled = !canReroll(state.daily) || isVerifying;
          rerollDaily.addEventListener("click", () => handleReroll("daily"));
          dailyActions.appendChild(rerollDaily);
        }
      }

      const refreshCacheBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Refresh");
      refreshCacheBtn.addEventListener("click", async () => {
        statusFeedback = { text: "Refreshing Codeforces cache…", tone: "" };
        renderModal();
        try {
          await loadOrFetchCfCache(true);
          statusFeedback = { text: "Cache refreshed.", tone: "success" };
        } catch (err) {
          statusFeedback = { text: `Refresh failed: ${err.message}`, tone: "error" };
        }
        renderModal();
      });
      dailyActions.appendChild(refreshCacheBtn);
      popoverEl.appendChild(dailyActions);
    }

    if (statusFeedback.text) {
      const msg = el("div", "fc-status-line", statusFeedback.text);
      if (statusFeedback.tone) msg.dataset.tone = statusFeedback.tone;
      popoverEl.appendChild(msg);
    }
  }

  function renderDebugDock(mode, urlMatch) {
    if (!debugDockEl) return;
    const active = isDebugActive();
    debugDockEl.dataset.visible = String(active);
    if (!active) return;

    if (debugIdleToggleBtn) {
      debugIdleToggleBtn.textContent = debugMockIdleMs != null ? "Real Idle" : "Sim Idle";
    }
    if (debugHandleBtn) {
      debugHandleBtn.style.display = config.handle ? "none" : "";
    }
    if (debugTelemetryEl) {
      const idleSec = Math.floor(getIdleTimeMs() / 1000);
      const beh = state.lastBehavior || { behavior: "idle", multiplier: 0 };
      const tScroll = lastTelemetry ? `${lastTelemetry.recentScrollPx15s}px` : "n/a";
      const tReel = lastTelemetry ? `${lastTelemetry.reelSwitches60s}/m` : "n/a";
      const tChat = lastTelemetry ? String(Boolean(lastTelemetry.isChatTyping)) : "n/a";
      const visits = state.recentVisitTimestamps.length;
      const nextSpike = getRecheckSpikeForVisitCount(visits + 1, config);
      const dwell = Math.round(state.pendingVisitActiveSec || 0);
      const commitSec = config.recheckCommitSeconds;
      const scrollPx = Math.round(state.pendingVisitScrollPx || 0);
      const commitPx = config.recheckCommitScrollPx;
      const dailyInfo = state.daily.completed
        ? `solved (${state.daily.currentStreak}d)`
        : state.daily.problem
        ? problemKey(state.daily.problem)
        : "unassigned";
      const lockInfo = state.lock.active
        ? problemKey(state.lock.problem) || "assigning"
        : "off";
      debugTelemetryEl.textContent =
        `mode=${mode} | heat=${state.heat.toFixed(1)}% | ${beh.behavior}(${beh.multiplier}x) | idle=${idleSec}s/${config.idleSeconds}s${
          debugMockIdleMs != null ? " [SIM]" : ""
        } | tel=${lastTelemetry ? "ok" : "wait"}\n` +
        `url=${urlMatch.kind}${urlMatch.platform ? `(${urlMatch.platform})` : ""} | scroll15s=${tScroll} | reelSw=${tReel} | chat=${tChat} | mom=${Math.round(
          state.continuousScrollSeconds || 0
        )}s\n` +
        `visits30m=${visits} (next +${nextSpike}) | dwell=${dwell}s/${commitSec}s (${scrollPx}/${commitPx}px) | daily=${dailyInfo} | lock=${lockInfo}`;
    }
  }

  function updateModalMetricsInPlace() {
    if (!modalOpen || !popoverEl) return;
    const heatNode = popoverEl.querySelector("#fc-modal-heat-val");
    const fillNode = popoverEl.querySelector("#fc-modal-meter-fill");
    const summaryNode = popoverEl.querySelector("#fc-modal-live-summary");
    if (heatNode) heatNode.textContent = `${Math.round(state.heat)}%`;
    if (fillNode) {
      fillNode.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
      fillNode.dataset.tone = state.heat >= 85 ? "danger" : state.heat >= 60 ? "warn" : "";
    }
    if (summaryNode) {
      const idleSec = Math.floor(getIdleTimeMs() / 1000);
      const beh = state.lastBehavior || { label: "Idle", multiplier: 0 };
      const behText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;
      summaryNode.textContent = `${behText} · Idle ${idleSec}s/${config.idleSeconds}s · ${state.recentVisitTimestamps.length} visits (30m)`;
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
    renderDebugDock(mode, urlMatch);
    if (modalOpen) {
      if (forceOverlay) {
        renderModal();
      } else {
        updateModalMetricsInPlace();
      }
    }
  }

  function ensureTelemetryFrameInjected(browser) {
    if (!browser) return;
    const url = browser.currentURI?.spec || "";
    const match = classifyUrl(url, config);
    if (match.kind !== "feed") return;

    const loader = browser.frameLoader;
    if (!loader || injectedFrameLoaders.has(loader)) return;

    try {
      browser.messageManager?.loadFrameScript(TELEMETRY_FRAME_SCRIPT, false);
      injectedFrameLoaders.add(loader);
      debugLog("Injected telemetry frame", { platform: match.platform, host: match.hostname });
    } catch (err) {
      debugLog("Failed injecting telemetry frame", { error: err.message }, "error");
    }
  }

  function ensureCfFrameInjected(browser) {
    if (!browser) return;
    const url = browser.currentURI?.spec || "";
    const match = classifyUrl(url, config);
    if (match.kind !== "codeforces") return;

    const loader = browser.frameLoader;
    if (!loader || injectedCfFrameLoaders.has(loader)) return;

    try {
      browser.messageManager?.loadFrameScript(CF_CAPTURE_FRAME_SCRIPT, false);
      injectedCfFrameLoaders.add(loader);
      debugLog("Injected CF theme/capture frame", { host: match.hostname });
    } catch (err) {
      debugLog("Failed injecting CF frame", { error: err.message }, "error");
    }
  }

  function consumeTelemetryForBrowser(browser, nowMs = Date.now()) {
    if (!browser) return null;
    const entry = browserTelemetry.get(browser);
    if (!entry || nowMs - entry.ts > TELEMETRY_STALE_MS) {
      return null;
    }

    const snapshot = {
      scrollDeltaPx: entry.consumed ? 0 : entry.scrollDeltaPx,
      recentScrollPx15s: entry.recentScrollPx15s,
      reelSwitches60s: entry.reelSwitches60s,
      isChatTyping: Boolean(entry.isChatTyping),
      url: entry.url,
      ts: entry.ts,
    };
    entry.scrollDeltaPx = 0;
    entry.consumed = true;
    return snapshot;
  }

  const telemetryListener = {
    receiveMessage(message) {
      if (message?.name !== TELEMETRY_MESSAGE) return;
      const browser = message.target;
      if (!browser) return;

      const data = message.data || {};
      const prev = browserTelemetry.get(browser);
      const accumulatedDelta =
        (prev && !prev.consumed ? Number(prev.scrollDeltaPx || 0) : 0) +
        Number(data.scrollDeltaPx || 0);

      browserTelemetry.set(browser, {
        scrollDeltaPx: accumulatedDelta,
        recentScrollPx15s: Number(data.recentScrollPx15s || 0),
        reelSwitches60s: Number(data.reelSwitches60s || 0),
        isChatTyping: Boolean(data.isChatTyping),
        url: String(data.url || ""),
        ts: Number(data.ts || Date.now()),
        consumed: false,
      });
    },
  };

  async function onTick() {
    if (!stateLoaded || isTicking) return;
    isTicking = true;

    try {
      const nowMs = Date.now();
      const isFocusedWindow = Services.focus.activeWindow === window;
      const isPrimary = isPrimaryWindow();

      // Only the focused window (or most recent window when Zen is unfocused) advances the heat/cooldown ticker
      if (isPrimary) {
        const deltaSec =
          lastTickAtMs > 0 ? Math.max(1, Math.round((nowMs - lastTickAtMs) / 1000)) : 1;
        lastTickAtMs = nowMs;

        const selectedBrowser = gBrowser?.selectedBrowser;
        ensureTelemetryFrameInjected(selectedBrowser);
        ensureCfFrameInjected(selectedBrowser);
        const telemetry = consumeTelemetryForBrowser(selectedBrowser, nowMs);
        lastTelemetry = telemetry;

        const result = tickState(
          state,
          {
            nowMs,
            deltaSec,
            windowFocused: isFocusedWindow,
            windowHidden: Boolean(document.hidden),
            idleTimeMs: getIdleTimeMs(),
            url: getCurrentTabUrl(),
            telemetry,
          },
          config
        );

        state = result.state;

        if (result.events.length > 0) {
          debugLog(
            "Events",
            {
              events: result.events,
              mode: result.mode,
              behavior: result.behaviorProfile?.behavior,
              heat: Number(state.heat.toFixed(1)),
            },
            "event"
          );
        } else {
          const tickSig = `${result.mode}|${result.behaviorProfile?.behavior}|${Math.floor(state.heat / 5)}`;
          if (tickSig !== lastLoggedTickSignature) {
            lastLoggedTickSignature = tickSig;
            debugLog("Tick state", {
              mode: result.mode,
              behavior: result.behaviorProfile?.behavior,
              mult: result.behaviorProfile?.multiplier,
              heat: Number(state.heat.toFixed(1)),
              scroll15s: telemetry?.recentScrollPx15s ?? null,
              reelSw: telemetry?.reelSwitches60s ?? null,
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

        await ensureRequiredProblemsAssigned();
      }

      renderAll(false);
    } finally {
      isTicking = false;
    }
  }

  // Event listeners & observers
  const progressListener = {
    onLocationChange(browser) {
      const target = browser || gBrowser?.selectedBrowser;
      ensureTelemetryFrameInjected(target);
      ensureCfFrameInjected(target);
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
      lastTickAtMs = Date.now();
      renderAll(true);
    },
  };

  async function onWindowActivate() {
    if (!stateLoaded) return;
    await loadStateFromDisk();
    lastTickAtMs = Date.now();
    renderAll(false);
  }

  function syncDebugGlobal() {
    if (isDebugActive()) {
      window.ForcecodeDebug = {
        getState: () => structuredClone(state),
        getConfig: () => structuredClone(config),
        getTelemetry: () => (lastTelemetry ? { ...lastTelemetry } : null),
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
      resetCfAssignBackoff();
      syncDebugGlobal();
      debugLog("Preferences updated", config);
      ensureRequiredProblemsAssigned();
      renderAll(true);
    },
  };

  function onTabSelect() {
    const selectedBrowser = gBrowser?.selectedBrowser;
    ensureTelemetryFrameInjected(selectedBrowser);
    ensureCfFrameInjected(selectedBrowser);
    const url = getCurrentTabUrl();
    const match = classifyUrl(url, config);
    debugLog("Tab selected", { kind: match.kind, platform: match.platform, host: match.hostname });
    renderAll(false);
  }

  let tickTimer = null;

  function cleanup() {
    abortVscodeLaunch("cancel");
    destroyEmbeddedBrowser();
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    try {
      gBrowser?.removeTabsProgressListener(progressListener);
      gBrowser?.tabContainer?.removeEventListener("TabSelect", onTabSelect);
      window.removeEventListener("activate", onWindowActivate);
    } catch {}
    try {
      Services.obs.removeObserver(stateObserver, OBS_TOPIC);
      Services.prefs.removeObserver(PREF_BRANCH, prefObserver);
    } catch {}
    try {
      window.messageManager?.removeMessageListener(TELEMETRY_MESSAGE, telemetryListener);
      window.messageManager?.removeMessageListener(CF_PROBLEM_HTML_MESSAGE, cfCaptureListener);
      window.messageManager?.removeMessageListener(CF_CAPTURE_DEBUG_MESSAGE, cfCaptureListener);
      window.messageManager?.broadcastAsyncMessage("Forcecode:StopTelemetry", {});
      window.messageManager?.broadcastAsyncMessage(CF_STOP_CAPTURE_MESSAGE, {});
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

    try {
      window.messageManager?.addMessageListener(TELEMETRY_MESSAGE, telemetryListener);
      window.messageManager?.addMessageListener(CF_PROBLEM_HTML_MESSAGE, cfCaptureListener);
      window.messageManager?.addMessageListener(CF_CAPTURE_DEBUG_MESSAGE, cfCaptureListener);
      ensureTelemetryFrameInjected(gBrowser?.selectedBrowser);
      ensureCfFrameInjected(gBrowser?.selectedBrowser);
      for (const tab of gBrowser?.tabs || []) {
        ensureCfFrameInjected(tab?.linkedBrowser);
      }
      debugLog(
        "Content telemetry listener ready",
        {
          script: TELEMETRY_FRAME_SCRIPT.startsWith("data:")
            ? "inline:telemetry-frame.js"
            : TELEMETRY_FRAME_SCRIPT,
        },
        "event"
      );
    } catch (err) {
      debugLog("Content telemetry listener error", { error: err.message }, "error");
    }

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
    window.addEventListener("activate", onWindowActivate);
    Services.obs.addObserver(stateObserver, OBS_TOPIC);
    Services.prefs.addObserver(PREF_BRANCH, prefObserver);

    if (typeof window.addUnloadListener === "function") {
      window.addUnloadListener(() => cleanup());
    } else {
      window.addEventListener("unload", cleanup, { once: true });
    }

    lastTickAtMs = Date.now();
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
