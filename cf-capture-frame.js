/**
 * Forcecode read-only Codeforces statement capture frame script.
 * Loaded into the visible embedded Codeforces <browser> inside #forcecode-overlay.
 * Passively reads .problem-statement once the user's visible page finishes loading so
 * "Open in VS Code" can forward parsed sample test cases to CPH.
 * Styling is handled globally for all codeforces.com tabs via userContent.css.
 * Never interacts with or attempts to bypass Cloudflare.
 */
(function ForcecodeCfCaptureFrame() {
  "use strict";

  const frameGlobal = this;
  if (typeof frameGlobal.__forcecodeCfCaptureCleanup === "function") {
    try {
      frameGlobal.__forcecodeCfCaptureCleanup();
    } catch {}
  }

  let cleanedUp = false;
  let lastSentKey = "";
  let retryTimer = null;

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

  function isCodeforcesHost(hostname) {
    if (!hostname) return false;
    const h = hostname.toLowerCase().replace(/\.$/, "");
    return h === "codeforces.com" || h.endsWith(".codeforces.com");
  }

  function tryCapture() {
    if (cleanedUp) return false;
    const win = getWin();
    if (!win) return false;

    let href = "";
    let hostname = "";
    try {
      href = String(win.location?.href || "");
      hostname = String(win.location?.hostname || "");
    } catch {
      return false;
    }

    if (!isCodeforcesHost(hostname)) return false;

    const doc = win.document;
    if (!doc || !doc.documentElement) return false;

    const statementEl = doc.querySelector(".problem-statement");
    if (!statementEl) return false;

    const html = doc.documentElement.outerHTML;
    if (!html) return false;

    const sendKey = `${href}|${html.length}`;
    if (sendKey === lastSentKey) return true;
    lastSentKey = sendKey;

    try {
      sendAsyncMessage("Forcecode:ProblemHtml", {
        url: href,
        html,
      });
    } catch {}
    return true;
  }

  function scheduleShortCheck() {
    if (cleanedUp) return;
    if (retryTimer) {
      try {
        retryTimer.cancel();
      } catch {}
      retryTimer = null;
    }
    try {
      const _Cc = typeof Cc !== "undefined" ? Cc : Components.classes;
      const _Ci = typeof Ci !== "undefined" ? Ci : Components.interfaces;
      retryTimer = _Cc["@mozilla.org/timer;1"].createInstance(_Ci.nsITimer);
      retryTimer.initWithCallback(
        {
          notify() {
            retryTimer = null;
            tryCapture();
          },
        },
        600,
        _Ci.nsITimer.TYPE_ONE_SHOT
      );
    } catch {
      retryTimer = null;
    }
  }

  function onPageReady() {
    if (cleanedUp) return;
    if (!tryCapture()) {
      scheduleShortCheck();
    }
  }

  addEventListener("DOMContentLoaded", onPageReady, true);
  addEventListener("load", onPageReady, true);
  addEventListener("pageshow", onPageReady, true);

  // Attempt an immediate capture if the document is already loaded
  onPageReady();

  const stopListener = () => cleanup();
  addMessageListener("Forcecode:StopCapture", stopListener);

  function onUnload(event) {
    if (event && event.target !== frameGlobal) return;
    cleanup();
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    if (retryTimer) {
      try {
        retryTimer.cancel();
      } catch {}
      retryTimer = null;
    }
    try {
      removeEventListener("DOMContentLoaded", onPageReady, true);
      removeEventListener("load", onPageReady, true);
      removeEventListener("pageshow", onPageReady, true);
      removeEventListener("unload", onUnload, false);
      removeMessageListener("Forcecode:StopCapture", stopListener);
    } catch {}
    if (frameGlobal.__forcecodeCfCaptureCleanup === cleanup) {
      try {
        delete frameGlobal.__forcecodeCfCaptureCleanup;
      } catch {}
    }
  }

  addEventListener("unload", onUnload, false);
  frameGlobal.__forcecodeCfCaptureCleanup = cleanup;
}).call(this);
