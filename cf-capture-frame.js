/**
 * Forcecode Codeforces frame script (loaded into both normal codeforces.com tabs and
 * Forcecode's embedded Codeforces <browser>).
 * 1. Injects the Zen-native transparent Codeforces stylesheet via windowUtils.loadSheet(USER_SHEET)
 *    (immune to CSP and works reliably in Zen's webIsolated Fission processes).
 * 2. Passively captures .problem-statement HTML once loaded so "Open in VS Code" can send
 *    parsed sample test cases to CPH.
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

  const CF_EMBED_CSS = `
    html:has(#body),
    html:has(#body) body,
    #body,
    #body #pageContent,
    #body #sidebar,
    #body #footer,
    #body .roundbox,
    #body .sidebox,
    #body .second-level-menu,
    #body .datatable,
    #body .datatable > div,
    #body .problem-statement,
    #body .ttypography {
      background: transparent !important;
      background-color: transparent !important;
      background-image: none !important;
    }

    /* Strip Codeforces LavaLamp & roundbox white corner sprites */
    #body .second-level-menu-list li.backLava,
    #body .second-level-menu-list li.backLava div,
    #body .leftLava,
    #body .rightLava,
    #body .bottomLava,
    #body .roundbox-lt,
    #body .roundbox-rt,
    #body .roundbox-lb,
    #body .roundbox-rb,
    #body .lt,
    #body .rt,
    #body .lb,
    #body .rb {
      background-image: none !important;
      background-color: transparent !important;
    }

    #body .second-level-menu-list li.backLava {
      border-radius: 6px !important;
    }

    /* Zero-Jump Fixed Top Pop-Out (#header + .menu-box) with 72px Hover Cushion & 450ms Grace Delay */
    #body {
      padding-top: 18px !important;
    }

    #body::before {
      content: "" !important;
      position: fixed !important;
      top: 5px !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      width: 44px !important;
      height: 3px !important;
      border-radius: 999px !important;
      z-index: 9997 !important;
      pointer-events: none !important;
      opacity: 0.45 !important;
      transition: opacity 150ms ease !important;
    }

    #body:has(#header:hover, #header:focus-within, .menu-box:hover, .menu-box:focus-within)::before {
      opacity: 0 !important;
    }

    #body #header {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      height: 66px !important;
      margin: 0 !important;
      padding: 6px 20px !important;
      box-sizing: border-box !important;
      z-index: 9999 !important;
      transform: translateY(-50px) !important;
      opacity: 0 !important;
      pointer-events: auto !important;
      backdrop-filter: blur(14px) saturate(135%) !important;
      transition: transform 200ms ease 450ms, opacity 180ms ease 450ms !important;
    }

    #body .menu-box {
      position: fixed !important;
      top: 66px !important;
      left: 0 !important;
      right: 0 !important;
      margin: 0 !important;
      padding: 4px 20px !important;
      box-sizing: border-box !important;
      border-radius: 0 0 10px 10px !important;
      border-top: 0 !important;
      border-left: 0 !important;
      border-right: 0 !important;
      z-index: 9998 !important;
      transform: translateY(-14px) !important;
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: auto !important;
      backdrop-filter: blur(14px) saturate(135%) !important;
      transition: transform 200ms ease 450ms, opacity 180ms ease 450ms, visibility 0s linear 650ms !important;
    }

    #body #header::after {
      content: "" !important;
      position: absolute !important;
      left: 0 !important;
      right: 0 !important;
      top: 100% !important;
      height: 16px !important;
      background: transparent !important;
      visibility: hidden !important;
      pointer-events: auto !important;
      transition: visibility 0s linear 650ms !important;
    }

    #body .menu-box::after {
      content: "" !important;
      position: absolute !important;
      left: 0 !important;
      right: 0 !important;
      top: 100% !important;
      height: 72px !important;
      background: transparent !important;
      visibility: hidden !important;
      pointer-events: auto !important;
      transition: visibility 0s linear 650ms !important;
    }

    #body:has(#header:hover, #header:focus-within, .menu-box:hover, .menu-box:focus-within) #header,
    #body:has(#header:hover, #header:focus-within, .menu-box:hover, .menu-box:focus-within) .menu-box {
      transform: translateY(0) !important;
      opacity: 1 !important;
      visibility: visible !important;
      pointer-events: auto !important;
      transition: transform 170ms ease 0ms, opacity 150ms ease 0ms, visibility 0s linear 0ms !important;
    }

    #body:has(#header:hover, #header:focus-within, .menu-box:hover, .menu-box:focus-within) #header::after,
    #body:has(#header:hover, #header:focus-within, .menu-box:hover, .menu-box:focus-within) .menu-box::after {
      visibility: visible !important;
      transition: visibility 0s linear 0ms !important;
    }

    /* Quiet hover-reveal for sub-nav and sidebar; hide footer */
    #body .second-level-menu {
      opacity: 0.18 !important;
      transition: opacity 180ms ease 200ms !important;
    }

    #body .second-level-menu:hover,
    #body .second-level-menu:focus-within {
      opacity: 1 !important;
      transition: opacity 150ms ease 0ms !important;
    }

    #body #sidebar {
      opacity: 0.1 !important;
      transition: opacity 200ms ease 300ms !important;
    }

    #body #sidebar:hover,
    #body #sidebar:focus-within {
      opacity: 1 !important;
      transition: opacity 150ms ease 0ms !important;
    }

    #body #footer {
      display: none !important;
    }

    #body .problem-statement .sample-tests .sample-test .input,
    #body .problem-statement .sample-tests .sample-test .output {
      border-radius: 7px !important;
      overflow: hidden !important;
      margin-bottom: 10px !important;
    }

    @media (prefers-color-scheme: dark) {
      #body::before {
        background: rgba(244, 244, 246, 0.4) !important;
      }
      #body #header,
      #body .menu-box {
        background-color: rgba(20, 20, 24, 0.86) !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.14) !important;
      }
      #body #header {
        border-bottom-color: rgba(255, 255, 255, 0.08) !important;
      }
      html:has(#body),
      html:has(#body) body,
      #body,
      #body #header,
      #body #pageContent,
      #body #sidebar,
      #body #footer,
      #body .roundbox,
      #body .sidebox,
      #body .problem-statement,
      #body .ttypography,
      #body .problem-statement .header,
      #body .problem-statement .section-title,
      #body .caption,
      #body .titled,
      #body .menu-list li a,
      #body .second-level-menu-list li a,
      #body mjx-container,
      #body .MathJax,
      #body .MathJax_Display {
        color: #f4f4f6 !important;
      }
      #body .problem-statement .header .property-title,
      #body .problem-statement .epigraph,
      #body .smaller {
        color: rgba(244, 244, 246, 0.65) !important;
      }
      #body a,
      #body #header a,
      #body #pageContent a,
      #body #sidebar a {
        color: #e4e4e7 !important;
        text-decoration-color: rgba(244, 244, 246, 0.35) !important;
      }
      #body #sidebar a:hover,
      #body .sidebox a:hover,
      #body .roundbox a:hover {
        color: #ffffff !important;
      }
      #body .second-level-menu-list li.backLava {
        background-color: rgba(255, 255, 255, 0.12) !important;
      }
      #body .menu-list li.current {
        border-bottom-color: rgba(255, 255, 255, 0.6) !important;
      }
      #body .roundbox,
      #body .sidebox,
      #body .datatable {
        border-color: rgba(255, 255, 255, 0.14) !important;
      }
      #body .roundbox .titled,
      #body .sidebox .titled {
        border-bottom-color: rgba(255, 255, 255, 0.12) !important;
      }
      #body .sidebox ul li,
      #body .sidebox li,
      #body .roundbox ul li,
      #body .roundbox li {
        background-color: transparent !important;
        border-color: rgba(255, 255, 255, 0.1) !important;
        color: #f4f4f6 !important;
      }
      #body .sidebox ul li:hover,
      #body .sidebox li:hover,
      #body .roundbox ul li:hover,
      #body .roundbox li:hover,
      #body .sidebox .highlighted,
      #body .roundbox .highlighted {
        background-color: rgba(255, 255, 255, 0.08) !important;
        border-color: rgba(255, 255, 255, 0.16) !important;
        color: #f4f4f6 !important;
      }
      #body .sidebox .rtable td,
      #body .sidebox .rtable th {
        background: transparent !important;
        border-color: rgba(255, 255, 255, 0.12) !important;
      }
      #body .tag-box {
        background-color: rgba(255, 255, 255, 0.08) !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        color: #f4f4f6 !important;
        border-radius: 5px !important;
      }
      #body .alert,
      #body .alert-info,
      #body .alert-success,
      #body .alert-warning {
        background-color: rgba(255, 255, 255, 0.07) !important;
        border-color: rgba(255, 255, 255, 0.16) !important;
        color: #f4f4f6 !important;
      }
      #body .problem-statement .sample-tests .sample-test .input,
      #body .problem-statement .sample-tests .sample-test .output {
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        background: rgba(255, 255, 255, 0.04) !important;
      }
      #body .problem-statement .sample-tests .sample-test .title {
        background: rgba(255, 255, 255, 0.07) !important;
        color: #f4f4f6 !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12) !important;
      }
      #body .problem-statement .sample-tests .sample-test pre,
      #body .problem-statement pre,
      #body .problem-statement code,
      #body .ttypography .tex-font-style-tt {
        background: rgba(255, 255, 255, 0.05) !important;
        color: #f4f4f6 !important;
        border-color: rgba(255, 255, 255, 0.12) !important;
      }
      #body .problem-statement .test-example-line-even {
        background: rgba(255, 255, 255, 0.04) !important;
      }
      #body .problem-statement .test-example-line-odd {
        background: transparent !important;
      }
      #body table,
      #body th,
      #body td,
      #body .datatable td,
      #body .datatable th,
      #body .datatable td.dark,
      #body .datatable tr.dark td {
        border-color: rgba(255, 255, 255, 0.14) !important;
        background: transparent !important;
        color: #f4f4f6 !important;
      }
      #body .datatable tr.dark td,
      #body .datatable td.dark {
        background: rgba(255, 255, 255, 0.04) !important;
      }
      #body .problem-statement img {
        background: #fcfcfd !important;
        padding: 6px !important;
        border-radius: 7px !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
      }
      #body .sidebox ul li img {
        background: transparent !important;
        padding: 0 !important;
        border: 0 !important;
        vertical-align: middle !important;
      }
      #body .problem-statement .input-output-copier {
        background: rgba(255, 255, 255, 0.1) !important;
        color: #f4f4f6 !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 5px !important;
      }
      #body .problem-statement .input-output-copier:hover {
        background: rgba(255, 255, 255, 0.18) !important;
      }
      #body .submit-form,
      #body .table-form,
      #body .table-form td,
      #body .field-name,
      #body .shiftUp,
      #body .notice {
        color: #f4f4f6 !important;
        background: transparent !important;
      }
      #body select,
      #body textarea,
      #body input[type="text"],
      #body input[type="password"],
      #body input[type="file"],
      #body input[type="number"],
      #body input[type="search"] {
        background: rgba(24, 24, 27, 0.85) !important;
        color: #f4f4f6 !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
        border-radius: 6px !important;
      }
      #body select option {
        background: #18181b !important;
        color: #f4f4f6 !important;
      }
      #body input[type="submit"],
      #body button,
      #body .submit {
        background: #ededf0 !important;
        color: #121214 !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
        border-radius: 6px !important;
      }
    }

    @media (prefers-color-scheme: light) {
      #body::before {
        background: rgba(24, 24, 27, 0.28) !important;
      }
      #body #header,
      #body .menu-box {
        background-color: rgba(248, 248, 250, 0.92) !important;
        border-bottom: 1px solid rgba(0, 0, 0, 0.12) !important;
      }
      #body #header {
        border-bottom-color: rgba(0, 0, 0, 0.06) !important;
      }
      html:has(#body),
      html:has(#body) body,
      #body,
      #body #header,
      #body #pageContent,
      #body #sidebar,
      #body .problem-statement,
      #body .ttypography,
      #body mjx-container,
      #body .MathJax,
      #body .MathJax_Display {
        color: #18181b !important;
      }
      #body .second-level-menu-list li.backLava {
        background-color: rgba(0, 0, 0, 0.08) !important;
      }
      #body .sidebox ul li:hover,
      #body .sidebox li:hover,
      #body .roundbox ul li:hover,
      #body .roundbox li:hover {
        background-color: rgba(0, 0, 0, 0.05) !important;
        border-color: rgba(0, 0, 0, 0.12) !important;
      }
      #body .problem-statement .sample-tests .sample-test .input,
      #body .problem-statement .sample-tests .sample-test .output {
        border: 1px solid rgba(0, 0, 0, 0.12) !important;
        background: rgba(0, 0, 0, 0.03) !important;
      }
      #body .problem-statement .sample-tests .sample-test .title {
        background: rgba(0, 0, 0, 0.05) !important;
        color: #18181b !important;
        border-bottom: 1px solid rgba(0, 0, 0, 0.1) !important;
      }
      #body .problem-statement .sample-tests .sample-test pre,
      #body .problem-statement pre,
      #body .problem-statement code,
      #body .ttypography .tex-font-style-tt {
        background: rgba(0, 0, 0, 0.04) !important;
        color: #18181b !important;
        border-color: rgba(0, 0, 0, 0.1) !important;
      }
      #body select,
      #body textarea,
      #body input[type="text"],
      #body input[type="password"],
      #body input[type="file"],
      #body input[type="number"],
      #body input[type="search"] {
        background: rgba(255, 255, 255, 0.85) !important;
        color: #18181b !important;
        border: 1px solid rgba(0, 0, 0, 0.2) !important;
        border-radius: 6px !important;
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
      cachedSheetUri = io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(CF_EMBED_CSS));
      return cachedSheetUri;
    } catch {
      return null;
    }
  }

  function injectEmbedStyle(win, doc) {
    try {
      if (!win || !doc || !doc.documentElement) return false;
      // Only style actual Codeforces pages; never touch Cloudflare challenge widgets
      if (
        !doc.querySelector("#body") &&
        !doc.querySelector("#pageContent") &&
        !doc.querySelector(".problem-statement")
      ) {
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
