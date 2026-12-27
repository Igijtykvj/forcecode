/**
 * ForcecodeTelemetryChild — lightweight read-only JSWindowActorChild for X, Facebook, Instagram, Threads.
 * Measures main feed scroll distance (ignoring small floating chat popups) and Reels/Watch video switches.
 */

const REEL_PATH_RE = /^\/(?:reels?|watch)(?:\/|$)/i;
const SCROLL_WINDOW_MS = 15_000;
const REEL_SWITCH_WINDOW_MS = 60_000;
const FLICK_DEBOUNCE_MS = 900;

export class ForcecodeTelemetryChild extends JSWindowActorChild {
  #attached = false;
  #timer = null;
  #lastScrollY = 0;
  #containerScrollTops = new WeakMap();
  #pendingScrollPx = 0;
  #scrollBuckets = []; // { ts, px }
  #reelSwitchTimestamps = [];
  #lastReelUrl = "";
  #lastFlickAtMs = 0;

  handleEvent(event) {
    if (event.type === "DOMContentLoaded" || event.type === "pageshow") {
      this.#attach();
    }
  }

  #attach() {
    if (this.#attached) return;
    const win = this.contentWindow;
    const doc = this.document;
    if (!win || !doc) return;

    this.#attached = true;
    this.#lastScrollY = Number(win.scrollY || 0);
    this.#lastReelUrl = String(win.location?.pathname || "");

    win.addEventListener("scroll", this.#onWindowScroll, { passive: true });
    doc.addEventListener("scroll", this.#onCaptureScroll, { passive: true, capture: true });
    win.addEventListener("wheel", this.#onWheel, { passive: true });
    win.addEventListener("keydown", this.#onKeyDown, { passive: true });

    this.#timer = win.setInterval(() => this.#flush(), 1000);
    this.#flush();
  }

  #isReelPage() {
    const pathname = String(this.contentWindow?.location?.pathname || "");
    return REEL_PATH_RE.test(pathname);
  }

  #recordScroll(deltaPx) {
    const clean = Math.abs(Number(deltaPx || 0));
    if (clean < 1 || clean > 20000) return;
    const now = Date.now();
    this.#pendingScrollPx += clean;
    this.#scrollBuckets.push({ ts: now, px: clean });
  }

  #recordReelSwitch(now = Date.now()) {
    if (now - this.#lastFlickAtMs < FLICK_DEBOUNCE_MS) return;
    this.#lastFlickAtMs = now;
    this.#reelSwitchTimestamps.push(now);
  }

  #onWindowScroll = () => {
    const win = this.contentWindow;
    if (!win) return;
    const curY = Number(win.scrollY || 0);
    const delta = Math.abs(curY - this.#lastScrollY);
    this.#lastScrollY = curY;
    if (delta > 0) {
      this.#recordScroll(delta);
    }
  };

  #onCaptureScroll = (event) => {
    const win = this.contentWindow;
    const target = event.target;
    if (!win || !target || target === this.document || target === win) return;

    // Ignore small inner scroll containers such as Facebook's floating Messenger chat popups
    const w = Number(target.clientWidth || 0);
    const h = Number(target.clientHeight || 0);
    if (w < win.innerWidth * 0.5 || h < win.innerHeight * 0.5) {
      return;
    }

    const curTop = Number(target.scrollTop || 0);
    const prevTop = this.#containerScrollTops.get(target);
    this.#containerScrollTops.set(target, curTop);
    if (prevTop !== undefined) {
      const delta = Math.abs(curTop - prevTop);
      if (delta > 0) {
        this.#recordScroll(delta);
        if (this.#isReelPage() && delta >= win.innerHeight * 0.45) {
          this.#recordReelSwitch();
        }
      }
    }
  };

  #onWheel = (event) => {
    if (!this.#isReelPage()) return;
    if (Math.abs(Number(event.deltaY || 0)) >= 60) {
      this.#recordReelSwitch();
    }
  };

  #onKeyDown = (event) => {
    if (!this.#isReelPage()) return;
    const active = this.document?.activeElement;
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
      this.#recordReelSwitch();
    }
  };

  #flush() {
    const win = this.contentWindow;
    if (!win) return;

    const now = Date.now();
    const curPath = String(win.location?.pathname || "");

    // Detect SPA Reel URL changes (e.g. /reels/111 -> /reels/222)
    if (curPath !== this.#lastReelUrl) {
      const wasReel = REEL_PATH_RE.test(this.#lastReelUrl);
      const isReel = REEL_PATH_RE.test(curPath);
      this.#lastReelUrl = curPath;
      if (wasReel && isReel) {
        this.#recordReelSwitch(now);
      }
    }

    this.#scrollBuckets = this.#scrollBuckets.filter((b) => now - b.ts <= SCROLL_WINDOW_MS);
    this.#reelSwitchTimestamps = this.#reelSwitchTimestamps.filter(
      (ts) => now - ts <= REEL_SWITCH_WINDOW_MS
    );

    const recentScrollPx15s = Math.round(
      this.#scrollBuckets.reduce((sum, b) => sum + b.px, 0)
    );
    const scrollDeltaPx = Math.round(this.#pendingScrollPx);
    this.#pendingScrollPx = 0;

    try {
      this.sendAsyncMessage("Forcecode:Telemetry", {
        scrollDeltaPx,
        recentScrollPx15s,
        reelSwitches60s: this.#reelSwitchTimestamps.length,
        url: String(win.location?.href || ""),
        ts: now,
      });
    } catch {
      // Actor may be shutting down
    }
  }

  didDestroy() {
    const win = this.contentWindow;
    const doc = this.document;
    if (this.#timer && win) {
      try {
        win.clearInterval(this.#timer);
      } catch {}
    }
    this.#timer = null;
    if (this.#attached && win && doc) {
      try {
        win.removeEventListener("scroll", this.#onWindowScroll);
        doc.removeEventListener("scroll", this.#onCaptureScroll, { capture: true });
        win.removeEventListener("wheel", this.#onWheel);
        win.removeEventListener("keydown", this.#onKeyDown);
      } catch {}
    }
    this.#attached = false;
  }
}
