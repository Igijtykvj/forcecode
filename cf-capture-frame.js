/**
 * Forcecode read-only Codeforces statement capture frame script.
 * Loaded into the visible embedded Codeforces <browser> inside #forcecode-overlay.
 * Passively reads .problem-statement once the user's visible page finishes loading so
 * "Open in VS Code" can forward parsed sample test cases to CPH.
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
  const styledWindows = new WeakSet();
  let lastStyledWin = null;
  let cachedSheetUri = null;

  const EMBED_CSS = `
    :root, html, body, #body, #pageContent, .problem-statement, .ttypography {
      background: transparent !important;
      background-color: transparent !important;
      background-image: none !important;
    }
    #header, #sidebar, #footer, .menu-box, .second-level-menu,
    .lang-chooser, .alert, .roundbox.sidebox {
      display: none !important;
    }
    #body {
      padding-top: 0 !important;
      min-width: 0 !important;
    }
    #pageContent {
      margin: 0 auto !important;
      max-width: 780px !important;
      width: 100% !important;
      padding: 16px 20px 40px !important;
      float: none !important;
      box-sizing: border-box !important;
    }
    .problem-statement {
      margin: 0 !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif !important;
      font-size: 14.5px !important;
      line-height: 1.65 !important;
    }
    .problem-statement .header .title {
      font-size: 1.6em !important;
      font-weight: 600 !important;
      letter-spacing: -0.02em !important;
    }
    .problem-statement .sample-tests .sample-test .input,
    .problem-statement .sample-tests .sample-test .output {
      border-radius: 7px !important;
      overflow: hidden !important;
      margin-bottom: 10px !important;
    }
    .problem-statement .sample-tests .sample-test pre {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace !important;
      font-size: 12.5px !important;
      line-height: 1.5 !important;
      padding: 10px 12px !important;
    }
    @media (prefers-color-scheme: dark) {
      :root, html, body, #pageContent, .problem-statement, .ttypography,
      .problem-statement .header, .problem-statement .section-title,
      mjx-container, .MathJax, .MathJax_Display {
        color: #f4f4f6 !important;
      }
      .problem-statement .header .property-title,
      .problem-statement .epigraph {
        color: rgba(244, 244, 246, 0.65) !important;
      }
      #pageContent a, .problem-statement a {
        color: #e4e4e7 !important;
        text-decoration-color: rgba(244, 244, 246, 0.35) !important;
      }
      .problem-statement .sample-tests .sample-test .input,
      .problem-statement .sample-tests .sample-test .output {
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        background: rgba(255, 255, 255, 0.04) !important;
      }
      .problem-statement .sample-tests .sample-test .title {
        background: rgba(255, 255, 255, 0.07) !important;
        color: #f4f4f6 !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12) !important;
      }
      .problem-statement .sample-tests .sample-test pre,
      .problem-statement pre, .problem-statement code, .ttypography .tex-font-style-tt {
        background: rgba(255, 255, 255, 0.05) !important;
        color: #f4f4f6 !important;
        border-color: rgba(255, 255, 255, 0.12) !important;
      }
      .problem-statement .test-example-line-even {
        background: rgba(255, 255, 255, 0.04) !important;
      }
      .problem-statement .test-example-line-odd {
        background: transparent !important;
      }
      .problem-statement table, .problem-statement th, .problem-statement td,
      #pageContent table, #pageContent th, #pageContent td {
        border-color: rgba(255, 255, 255, 0.16) !important;
        background: transparent !important;
        color: #f4f4f6 !important;
      }
      .problem-statement img {
        background: #fcfcfd !important;
        padding: 6px !important;
        border-radius: 7px !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
      }
      .problem-statement .input-output-copier {
        background: rgba(255, 255, 255, 0.1) !important;
        color: #f4f4f6 !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 5px !important;
      }
      #pageContent .submit-form, #pageContent .table-form,
      #pageContent .table-form td, #pageContent .field-name,
      #pageContent .shiftUp, #pageContent .notice {
        color: #f4f4f6 !important;
        background: transparent !important;
      }
      #pageContent select, #pageContent textarea,
      #pageContent input[type="text"], #pageContent input[type="file"],
      #pageContent input[type="number"] {
        background: rgba(24, 24, 27, 0.85) !important;
        color: #f4f4f6 !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
      }
      #pageContent select option {
        background: #18181b !important;
        color: #f4f4f6 !important;
      }
      #pageContent input[type="submit"], #pageContent button, #pageContent .submit {
        background: #ededf0 !important;
        color: #121214 !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
        border-radius: 6px !important;
        padding: 5px 14px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
    }
    @media (prefers-color-scheme: light) {
      :root, html, body, #pageContent, .problem-statement, .ttypography,
      mjx-container, .MathJax, .MathJax_Display {
        color: #18181b !important;
      }
      .problem-statement .sample-tests .sample-test .input,
      .problem-statement .sample-tests .sample-test .output {
        border: 1px solid rgba(0, 0, 0, 0.12) !important;
        background: rgba(0, 0, 0, 0.03) !important;
      }
      .problem-statement .sample-tests .sample-test .title {
        background: rgba(0, 0, 0, 0.05) !important;
        color: #18181b !important;
        border-bottom: 1px solid rgba(0, 0, 0, 0.1) !important;
      }
      .problem-statement .sample-tests .sample-test pre,
      .problem-statement pre, .problem-statement code, .ttypography .tex-font-style-tt {
        background: rgba(0, 0, 0, 0.04) !important;
        color: #18181b !important;
        border-color: rgba(0, 0, 0, 0.1) !important;
      }
      #pageContent select, #pageContent textarea,
      #pageContent input[type="text"], #pageContent input[type="file"],
      #pageContent input[type="number"] {
        background: rgba(255, 255, 255, 0.85) !important;
        color: #18181b !important;
        border: 1px solid rgba(0, 0, 0, 0.2) !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
      }
      #pageContent input[type="submit"], #pageContent button, #pageContent .submit {
        background: #18181b !important;
        color: #ffffff !important;
        border: 1px solid rgba(0, 0, 0, 0.2) !important;
        border-radius: 6px !important;
        padding: 5px 14px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
    }
  `;

  function getSheetUri() {
    if (cachedSheetUri) return cachedSheetUri;
    try {
      const io =
        typeof Services !== "undefined" && Services.io
          ? Services.io
          : (typeof Cc !== "undefined" ? Cc : Components.classes)[
              "@mozilla.org/network/io-service;1"
            ].getService(
              (typeof Ci !== "undefined" ? Ci : Components.interfaces).nsIIOService
            );
      cachedSheetUri = io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(EMBED_CSS));
      return cachedSheetUri;
    } catch {
      return null;
    }
  }

  function injectEmbedStyle(win, doc) {
    try {
      if (!win || !doc || !doc.documentElement) return false;
      // Only style actual Codeforces content pages; never hide Cloudflare challenge widgets
      if (!doc.querySelector("#pageContent") && !doc.querySelector(".problem-statement")) {
        return false;
      }
      if (styledWindows.has(win)) return true;

      const sheetUri = getSheetUri();
      const wu = win.windowUtils;
      if (sheetUri && wu && typeof wu.loadSheet === "function") {
        wu.loadSheet(sheetUri, wu.USER_SHEET);
        styledWindows.add(win);
        lastStyledWin = win;
        try {
          sendAsyncMessage("Forcecode:CaptureDebug", {
            event: "sheet_loaded",
            url: String(win.location?.href || ""),
          });
        } catch {}
        return true;
      }
    } catch (err) {
      try {
        sendAsyncMessage("Forcecode:CaptureDebug", {
          event: "sheet_error",
          error: err?.message || String(err),
        });
      } catch {}
    }
    return false;
  }

  function removeEmbedStyle() {
    try {
      const win = lastStyledWin || getWin();
      if (!win) return;
      if (typeof Components !== "undefined" && Components.utils?.isDeadWrapper?.(win)) return;
      const sheetUri = getSheetUri();
      const wu = win.windowUtils;
      if (sheetUri && wu && typeof wu.removeSheet === "function") {
        wu.removeSheet(sheetUri, wu.USER_SHEET);
      }
    } catch {}
    lastStyledWin = null;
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

    const styled = injectEmbedStyle(win, doc);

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
        styled,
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
    removeEmbedStyle();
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
