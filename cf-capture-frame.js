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
    :root, html, body, #body, #header, #pageContent, #sidebar, #footer,
    .roundbox, .sidebox, .menu-box, .second-level-menu,
    .datatable, .datatable > div, .problem-statement, .ttypography {
      background: transparent !important;
      background-color: transparent !important;
      background-image: none !important;
    }
    .second-level-menu-list li.backLava,
    .second-level-menu-list li.backLava div,
    .leftLava, .rightLava, .bottomLava,
    .roundbox-lt, .roundbox-rt, .roundbox-lb, .roundbox-rb,
    .lt, .rt, .lb, .rb {
      background-image: none !important;
      background-color: transparent !important;
    }
    .second-level-menu-list li.backLava {
      border-radius: 6px !important;
    }
    /* Zen Compact Mode style hover pop-out for Codeforces top chrome (#header + .menu-box) */
    #body {
      padding-top: 4px !important;
    }
    #header {
      position: relative !important;
      max-height: 14px !important;
      min-height: 14px !important;
      opacity: 0.08 !important;
      overflow: hidden !important;
      margin-bottom: 4px !important;
      padding: 0 10px !important;
      border-radius: 10px !important;
      transition: max-height 180ms ease, opacity 160ms ease, padding 160ms ease, background-color 160ms ease !important;
    }
    .menu-box {
      max-height: 0 !important;
      opacity: 0 !important;
      overflow: hidden !important;
      margin: 0 !important;
      padding-top: 0 !important;
      padding-bottom: 0 !important;
      border-width: 0 !important;
      border-radius: 10px !important;
      transition: max-height 180ms ease, opacity 160ms ease, padding 160ms ease, margin 160ms ease, background-color 160ms ease !important;
    }
    #header:hover,
    #header:focus-within,
    #header:has(+ .menu-box:hover),
    #header:has(+ .menu-box:focus-within) {
      max-height: 160px !important;
      opacity: 1 !important;
      overflow: visible !important;
      padding: 8px 12px !important;
      backdrop-filter: blur(12px) !important;
    }
    .menu-box:hover,
    .menu-box:focus-within,
    #header:hover + .menu-box,
    #header:focus-within + .menu-box {
      max-height: 120px !important;
      opacity: 1 !important;
      overflow: visible !important;
      margin: 4px 0 8px !important;
      padding: 4px 8px !important;
      border-width: 1px !important;
      backdrop-filter: blur(12px) !important;
    }
    .second-level-menu {
      opacity: 0.45 !important;
      transition: opacity 160ms ease !important;
    }
    .second-level-menu:hover,
    .second-level-menu:focus-within {
      opacity: 1 !important;
    }
    #sidebar {
      opacity: 0.22 !important;
      transition: opacity 160ms ease !important;
    }
    #sidebar:hover,
    #sidebar:focus-within {
      opacity: 1 !important;
    }
    #footer {
      opacity: 0.15 !important;
      transition: opacity 160ms ease !important;
    }
    #footer:hover,
    #footer:focus-within {
      opacity: 0.85 !important;
    }
    .problem-statement .sample-tests .sample-test .input,
    .problem-statement .sample-tests .sample-test .output {
      border-radius: 7px !important;
      overflow: hidden !important;
      margin-bottom: 10px !important;
    }
    @media (prefers-color-scheme: dark) {
      :root, html, body, #body, #header, #pageContent, #sidebar, #footer,
      .roundbox, .sidebox, .problem-statement, .ttypography,
      .problem-statement .header, .problem-statement .section-title,
      .caption, .titled, .menu-list li a, .second-level-menu-list li a,
      mjx-container, .MathJax, .MathJax_Display {
        color: #f4f4f6 !important;
      }
      .problem-statement .header .property-title,
      .problem-statement .epigraph, #footer, .smaller {
        color: rgba(244, 244, 246, 0.65) !important;
      }
      #body a, #header a, #pageContent a, #sidebar a, #footer a {
        color: #e4e4e7 !important;
        text-decoration-color: rgba(244, 244, 246, 0.35) !important;
      }
      #sidebar a:hover, .sidebox a:hover, .roundbox a:hover {
        color: #ffffff !important;
      }
      #header {
        border-bottom: 1px solid rgba(255, 255, 255, 0.14) !important;
      }
      #header:hover,
      #header:focus-within,
      #header:has(+ .menu-box:hover),
      #header:has(+ .menu-box:focus-within),
      .menu-box:hover,
      .menu-box:focus-within,
      #header:hover + .menu-box,
      #header:focus-within + .menu-box {
        background-color: rgba(20, 20, 24, 0.85) !important;
        border-color: rgba(255, 255, 255, 0.16) !important;
      }
      .second-level-menu-list li.backLava {
        background-color: rgba(255, 255, 255, 0.12) !important;
      }
      .menu-list li.current {
        border-bottom-color: rgba(255, 255, 255, 0.6) !important;
      }
      .roundbox, .sidebox, .menu-box, .datatable {
        border-color: rgba(255, 255, 255, 0.14) !important;
      }
      .roundbox .titled, .sidebox .titled {
        border-bottom-color: rgba(255, 255, 255, 0.12) !important;
      }
      .sidebox ul li, .sidebox li, .roundbox ul li, .roundbox li {
        background-color: transparent !important;
        border-color: rgba(255, 255, 255, 0.1) !important;
        color: #f4f4f6 !important;
      }
      .sidebox ul li:hover, .sidebox li:hover,
      .roundbox ul li:hover, .roundbox li:hover,
      .sidebox .highlighted, .roundbox .highlighted {
        background-color: rgba(255, 255, 255, 0.08) !important;
        border-color: rgba(255, 255, 255, 0.16) !important;
        color: #f4f4f6 !important;
      }
      .sidebox .rtable td, .sidebox .rtable th {
        background: transparent !important;
        border-color: rgba(255, 255, 255, 0.12) !important;
      }
      .tag-box {
        background-color: rgba(255, 255, 255, 0.08) !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        color: #f4f4f6 !important;
        border-radius: 5px !important;
      }
      .alert, .alert-info, .alert-success, .alert-warning {
        background-color: rgba(255, 255, 255, 0.07) !important;
        border-color: rgba(255, 255, 255, 0.16) !important;
        color: #f4f4f6 !important;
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
      table, th, td, .datatable td, .datatable th,
      .datatable td.dark, .datatable tr.dark td {
        border-color: rgba(255, 255, 255, 0.14) !important;
        background: transparent !important;
        color: #f4f4f6 !important;
      }
      .datatable tr.dark td, .datatable td.dark {
        background: rgba(255, 255, 255, 0.04) !important;
      }
      .problem-statement img {
        background: #fcfcfd !important;
        padding: 6px !important;
        border-radius: 7px !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
      }
      .sidebox ul li img {
        background: transparent !important;
        padding: 0 !important;
        border: 0 !important;
        vertical-align: middle !important;
      }
      .problem-statement .input-output-copier {
        background: rgba(255, 255, 255, 0.1) !important;
        color: #f4f4f6 !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 5px !important;
      }
      .problem-statement .input-output-copier:hover {
        background: rgba(255, 255, 255, 0.18) !important;
      }
      #body .submit-form, #body .table-form, #body .table-form td,
      #body .field-name, #body .shiftUp, #body .notice {
        color: #f4f4f6 !important;
        background: transparent !important;
      }
      #body select, #body textarea,
      #body input[type="text"], #body input[type="password"],
      #body input[type="file"], #body input[type="number"],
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
      #body input[type="submit"], #body button, #body .submit {
        background: #ededf0 !important;
        color: #121214 !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
        border-radius: 6px !important;
      }
    }
    @media (prefers-color-scheme: light) {
      :root, html, body, #body, #header, #pageContent, #sidebar, #footer,
      .problem-statement, .ttypography,
      mjx-container, .MathJax, .MathJax_Display {
        color: #18181b !important;
      }
      .second-level-menu-list li.backLava {
        background-color: rgba(0, 0, 0, 0.08) !important;
      }
      #header {
        border-bottom: 1px solid rgba(0, 0, 0, 0.1) !important;
      }
      #header:hover,
      #header:focus-within,
      #header:has(+ .menu-box:hover),
      #header:has(+ .menu-box:focus-within),
      .menu-box:hover,
      .menu-box:focus-within,
      #header:hover + .menu-box,
      #header:focus-within + .menu-box {
        background-color: rgba(248, 248, 250, 0.92) !important;
        border-color: rgba(0, 0, 0, 0.12) !important;
      }
      .sidebox ul li:hover, .sidebox li:hover,
      .roundbox ul li:hover, .roundbox li:hover {
        background-color: rgba(0, 0, 0, 0.05) !important;
        border-color: rgba(0, 0, 0, 0.12) !important;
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
      #body select, #body textarea,
      #body input[type="text"], #body input[type="password"],
      #body input[type="file"], #body input[type="number"],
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
      cachedSheetUri = io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(EMBED_CSS));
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
