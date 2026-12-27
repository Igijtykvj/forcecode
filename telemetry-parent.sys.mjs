/**
 * ForcecodeTelemetryParent — parent-process receiver & actor lifecycle manager for Heat Meter v2.
 */

const ACTOR_NAME = "ForcecodeTelemetry";
const TELEMETRY_STALE_MS = 5000;

const browserTelemetry = new WeakMap();
let refCount = 0;
let registered = false;

export class ForcecodeTelemetryParent extends JSWindowActorParent {
  receiveMessage(message) {
    if (message.name !== "Forcecode:Telemetry") return;
    const browser = this.browsingContext?.top?.embedderElement;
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
      url: String(data.url || ""),
      ts: Number(data.ts || Date.now()),
      consumed: false,
    });
  }
}

export function registerTelemetryActor() {
  refCount += 1;
  if (registered) return true;
  try {
    ChromeUtils.registerWindowActor(ACTOR_NAME, {
      parent: {
        esModuleURI: "chrome://sine/content/forcecode/telemetry-parent.sys.mjs",
      },
      child: {
        esModuleURI: "chrome://sine/content/forcecode/telemetry-child.sys.mjs",
        events: {
          DOMContentLoaded: {},
          pageshow: {},
        },
      },
      allFrames: false,
      matches: [
        "*://*.facebook.com/*",
        "*://*.instagram.com/*",
        "*://*.x.com/*",
        "*://*.twitter.com/*",
        "*://*.threads.net/*",
        "*://*.threads.com/*",
      ],
    });
    registered = true;
    return true;
  } catch (err) {
    // May already be registered across hot-reloads; try re-registering cleanly
    try {
      ChromeUtils.unregisterWindowActor(ACTOR_NAME);
      ChromeUtils.registerWindowActor(ACTOR_NAME, {
        parent: {
          esModuleURI: "chrome://sine/content/forcecode/telemetry-parent.sys.mjs",
        },
        child: {
          esModuleURI: "chrome://sine/content/forcecode/telemetry-child.sys.mjs",
          events: {
            DOMContentLoaded: {},
            pageshow: {},
          },
        },
        allFrames: false,
        matches: [
          "*://*.facebook.com/*",
          "*://*.instagram.com/*",
          "*://*.x.com/*",
          "*://*.twitter.com/*",
          "*://*.threads.net/*",
          "*://*.threads.com/*",
        ],
      });
      registered = true;
      return true;
    } catch {
      return false;
    }
  }
}

export function unregisterTelemetryActor() {
  refCount = Math.max(0, refCount - 1);
  if (refCount === 0 && registered) {
    try {
      ChromeUtils.unregisterWindowActor(ACTOR_NAME);
    } catch {}
    registered = false;
  }
}

/**
 * Returns the latest fresh telemetry snapshot for a tab's <browser> element, consuming scrollDeltaPx.
 */
export function consumeTelemetryForBrowser(browser, nowMs = Date.now()) {
  if (!browser) return null;
  const entry = browserTelemetry.get(browser);
  if (!entry || nowMs - entry.ts > TELEMETRY_STALE_MS) {
    return null;
  }

  const snapshot = {
    scrollDeltaPx: entry.consumed ? 0 : entry.scrollDeltaPx,
    recentScrollPx15s: entry.recentScrollPx15s,
    reelSwitches60s: entry.reelSwitches60s,
    url: entry.url,
    ts: entry.ts,
  };
  entry.scrollDeltaPx = 0;
  entry.consumed = true;
  return snapshot;
}
