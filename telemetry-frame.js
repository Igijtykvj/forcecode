/**
 * Forcecode content telemetry frame script (loaded into social tabs via browser.messageManager.loadFrameScript).
 * Uses a frame script instead of a runtime JSWindowActor because Zen/Gecko Fission blocks runtime-registered
 * actors from attaching to webIsolated content processes.
 */
(function ForcecodeTelemetryFrame() {
  "use strict";

  // Support clean hot-reload by tearing down any previous instance in this frame global
  const frameGlobal = this;
  if (typeof frameGlobal.__forcecodeTelemetryCleanup === "function") {
    try {
      frameGlobal.__forcecodeTelemetryCleanup();
    } catch {}
  }

  let cleanedUp = false;

  const SOCIAL_DOMAINS = [
    "facebook.com",
    "instagram.com",
    "x.com",
    "twitter.com",
    "threads.net",
    "threads.com",
  ];
  const REEL_PATH_RE = /^\/(?:reels?|watch)(?:\/|$)/i;
  const SCROLL_WINDOW_MS = 15_000;
  const REEL_SWITCH_WINDOW_MS = 60_000;
  const CHAT_TYPING_WINDOW_MS = 15_000;
  const FLICK_DEBOUNCE_MS = 900;

  let lastScrollY = 0;
  let lastHref = "";
  let lastPath = "";
  let pendingScrollPx = 0;
  let scrollBuckets = []; // { ts, px }
  let reelSwitchTimestamps = [];
  let lastFlickAtMs = 0;
  let lastChatInputAtMs = 0;
  const containerScrollTops = new WeakMap();

  function isSocialHost(hostname) {
    if (!hostname) return false;
    const h = hostname.toLowerCase().replace(/\.$/, "");
    return SOCIAL_DOMAINS.some((d) => h === d || h.endsWith("." + d));
  }

  function getWin() {
    try {
      if (cleanedUp || typeof content === "undefined" || !content) return null;
      if (typeof Components !== "undefined" && Components.utils?.isDeadWrapper?.(content)) {
        return null;
      }
      return content;
    } catch {
      return null;
    }
  }

  function isReelPage(win) {
    try {
      return REEL_PATH_RE.test(String(win?.location?.pathname || ""));
    } catch {
      return false;
    }
  }

  function looksLikeChatInput(target) {
    try {
      let el = target;
      if (!el || el.nodeType !== 1) return false;
      const isEditable =
        el.isContentEditable ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "INPUT" ||
        el.getAttribute?.("role") === "textbox";
      if (!isEditable) return false;

      // Walk up ancestors looking for Messenger / DM / Chat dock hints
      let depth = 0;
      while (el && depth < 14) {
        const aria = String(el.getAttribute?.("aria-label") || "").toLowerCase();
        const pagelet = String(el.getAttribute?.("data-pagelet") || "").toLowerCase();
        const role = String(el.getAttribute?.("role") || "").toLowerCase();
        if (
          aria.includes("messenger") ||
          aria.includes("message") ||
          aria.includes("chat") ||
          pagelet.includes("chat") ||
          pagelet.includes("mwchat") ||
          (role === "complementary" && aria.includes("chat"))
        ) {
          return true;
        }
        el = el.parentElement;
        depth++;
      }
      return false;
    } catch {
      return false;
    }
  }

  function recordScroll(deltaPx) {
    const clean = Math.abs(Number(deltaPx || 0));
    if (clean < 1 || clean > 20000) return;
    const now = Date.now();
    pendingScrollPx += clean;
    scrollBuckets.push({ ts: now, px: clean });
  }

  function recordReelSwitch(now = Date.now()) {
    if (now - lastFlickAtMs < FLICK_DEBOUNCE_MS) return;
    lastFlickAtMs = now;
    reelSwitchTimestamps.push(now);
  }

  function onScroll(event) {
    try {
      const win = getWin();
      if (!win || !isSocialHost(win.location?.hostname)) return;

      const target = event.target;
      // Main document / window scroll
      if (
        target === win ||
        target === win.document ||
        target === win.document?.documentElement ||
        target === win.document?.body
      ) {
        const curY = Number(win.scrollY || 0);
        const delta = Math.abs(curY - lastScrollY);
        lastScrollY = curY;
        if (delta > 0) {
          recordScroll(delta);
          if (isReelPage(win) && delta >= win.innerHeight * 0.45) {
            recordReelSwitch();
          }
        }
        return;
      }

      // Large inner feed scroll container (e.g. Instagram / X custom scroller) — ignore small floating chat popups!
      if (target && target.nodeType === 1) {
        const w = Number(target.clientWidth || 0);
        const h = Number(target.clientHeight || 0);
        if (w < win.innerWidth * 0.5 || h < win.innerHeight * 0.5) {
          return;
        }
        const curTop = Number(target.scrollTop || 0);
        const prevTop = containerScrollTops.get(target);
        containerScrollTops.set(target, curTop);
        if (prevTop !== undefined) {
          const delta = Math.abs(curTop - prevTop);
          if (delta > 0) {
            recordScroll(delta);
            if (isReelPage(win) && delta >= win.innerHeight * 0.45) {
              recordReelSwitch();
            }
          }
        }
      }
    } catch {}
  }

  function onWheel(event) {
    try {
      const win = getWin();
      if (!win || !isSocialHost(win.location?.hostname)) return;
      if (!isReelPage(win)) return;
      if (Math.abs(Number(event.deltaY || 0)) >= 60) {
        recordReelSwitch();
      }
    } catch {}
  }

  function onKeyDown(event) {
    try {
      const win = getWin();
      if (!win || !isSocialHost(win.location?.hostname)) return;

      if (looksLikeChatInput(event.target)) {
        lastChatInputAtMs = Date.now();
        return;
      }

      if (!isReelPage(win)) return;
      const active = win.document?.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.isContentEditable)
      ) {
        return;
      }
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "j" ||
        event.key === "k"
      ) {
        recordReelSwitch();
      }
    } catch {}
  }

  function onInput(event) {
    try {
      const win = getWin();
      if (!win || !isSocialHost(win.location?.hostname)) return;
      if (looksLikeChatInput(event.target)) {
        lastChatInputAtMs = Date.now();
      }
    } catch {}
  }

  function flush() {
    try {
      const win = getWin();
      if (!win || !win.location || !isSocialHost(win.location.hostname)) return;

      const now = Date.now();
      const curHref = String(win.location.href || "");
      const curPath = String(win.location.pathname || "");

      // Reset scroll baseline when navigating to a new page
      if (curHref !== lastHref) {
        const wasReel = REEL_PATH_RE.test(lastPath);
        const nowReel = REEL_PATH_RE.test(curPath);
        lastHref = curHref;
        lastPath = curPath;
        lastScrollY = Number(win.scrollY || 0);
        if (wasReel && nowReel) {
          recordReelSwitch(now);
        }
      }

      scrollBuckets = scrollBuckets.filter((b) => now - b.ts <= SCROLL_WINDOW_MS);
      reelSwitchTimestamps = reelSwitchTimestamps.filter(
        (ts) => now - ts <= REEL_SWITCH_WINDOW_MS
      );

      const recentScrollPx15s = Math.round(
        scrollBuckets.reduce((sum, b) => sum + b.px, 0)
      );
      const scrollDeltaPx = Math.round(pendingScrollPx);
      pendingScrollPx = 0;

      const isChatTyping =
        now - lastChatInputAtMs <= CHAT_TYPING_WINDOW_MS && recentScrollPx15s < 150;

      sendAsyncMessage("Forcecode:Telemetry", {
        scrollDeltaPx,
        recentScrollPx15s,
        reelSwitches60s: reelSwitchTimestamps.length,
        isChatTyping,
        url: curHref,
        ts: now,
      });
    } catch {}
  }

  addEventListener("scroll", onScroll, true);
  addEventListener("wheel", onWheel, true);
  addEventListener("keydown", onKeyDown, true);
  addEventListener("input", onInput, true);

  // Use nsITimer so the 1Hz pulse survives navigations inside this tab's content process
  let timer = null;
  try {
    const _Cc = typeof Cc !== "undefined" ? Cc : Components.classes;
    const _Ci = typeof Ci !== "undefined" ? Ci : Components.interfaces;
    timer = _Cc["@mozilla.org/timer;1"].createInstance(_Ci.nsITimer);
    timer.initWithCallback({ notify: flush }, 1000, _Ci.nsITimer.TYPE_REPEATING_SLACK);
  } catch {
    timer = null;
  }

  // Send an immediate pulse right away so second 1 already has telemetry (0px scroll -> 0.35x!)
  flush();

  const stopListener = () => cleanup();
  addMessageListener("Forcecode:StopTelemetry", stopListener);

  function onUnload(event) {
    // Only tear down when the frame script global itself unloads, not on document navigations/reloads
    if (event && event.target !== frameGlobal) return;
    cleanup();
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    if (timer) {
      try {
        timer.cancel();
      } catch {}
      timer = null;
    }
    try {
      removeEventListener("scroll", onScroll, true);
      removeEventListener("wheel", onWheel, true);
      removeEventListener("keydown", onKeyDown, true);
      removeEventListener("input", onInput, true);
      removeEventListener("unload", onUnload, false);
      removeMessageListener("Forcecode:StopTelemetry", stopListener);
    } catch {}
    if (frameGlobal.__forcecodeTelemetryCleanup === cleanup) {
      try {
        delete frameGlobal.__forcecodeTelemetryCleanup;
      } catch {}
    }
  }

  addEventListener("unload", onUnload, false);
  frameGlobal.__forcecodeTelemetryCleanup = cleanup;
}).call(this);
