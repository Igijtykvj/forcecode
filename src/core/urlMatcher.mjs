/**
 * URL classifier and blocking matrix for Forcecode.
 * Covers X, Facebook, Instagram, Threads, Reels/Watch short-form video, DMs, Codeforces, allowlists, and settings pages.
 */

const SOCIAL_PLATFORMS = [
  {
    id: "x",
    domains: ["x.com", "twitter.com"],
    dmPrefixes: ["/messages"],
    reelPrefixes: [],
  },
  {
    id: "facebook",
    domains: ["facebook.com"],
    dmPrefixes: ["/messages", "/messenger"],
    reelPrefixes: ["/reel", "/reels", "/watch"],
  },
  {
    id: "instagram",
    domains: ["instagram.com"],
    dmPrefixes: ["/direct"],
    reelPrefixes: ["/reels", "/reel"],
  },
  {
    id: "threads",
    domains: ["threads.net", "threads.com"],
    dmPrefixes: [],
    reelPrefixes: [],
  },
];

const ALWAYS_ALLOWED_DOMAINS = ["codeforces.com"];

export function normalizeDomain(raw) {
  if (!raw || typeof raw !== "string") return "";
  let text = raw.trim().toLowerCase();
  if (!text) return "";
  try {
    if (text.includes("://")) {
      text = new URL(text).hostname.toLowerCase();
    } else {
      text = text.split("/")[0].split(":")[0];
    }
  } catch {
    text = text.split("/")[0].split(":")[0];
  }
  return text.replace(/^\.+|\.+$/g, "");
}

export function parseAllowlist(raw) {
  if (Array.isArray(raw)) {
    return raw.map(normalizeDomain).filter(Boolean);
  }
  if (typeof raw !== "string") return [];
  return raw
    .split(/[\s,;]+/)
    .map(normalizeDomain)
    .filter(Boolean);
}

export function hostMatchesDomain(hostname, domain) {
  if (!hostname || !domain) return false;
  return hostname === domain || hostname.endsWith("." + domain);
}

function pathMatchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

export function classifyUrl(rawUrl, options = {}) {
  const exemptDMs = options.exemptDMs !== false;
  const reelsMultiplier = options.reelsMultiplier !== false;
  const allowlist = parseAllowlist(options.allowlist);

  if (!rawUrl || typeof rawUrl !== "string") {
    return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
  }

  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();

  if (lower.startsWith("about:preferences") || lower.startsWith("about:addons")) {
    return { kind: "settings", platform: null, feedType: null, multiplier: 0, hostname: "" };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const pathname = (parsed.pathname || "/").toLowerCase();

  // Codeforces is always allowed so users can read and submit solutions.
  if (ALWAYS_ALLOWED_DOMAINS.some((d) => hostMatchesDomain(hostname, d))) {
    return {
      kind: "codeforces",
      platform: "codeforces",
      feedType: null,
      multiplier: 0,
      hostname,
    };
  }

  // Evaluate monitored social platforms before custom allowlist.
  for (const platform of SOCIAL_PLATFORMS) {
    if (platform.domains.some((d) => hostMatchesDomain(hostname, d))) {
      if (exemptDMs && platform.dmPrefixes.some((p) => pathMatchesPrefix(pathname, p))) {
        return { kind: "dm", platform: platform.id, feedType: null, multiplier: 0, hostname };
      }

      const isReel =
        reelsMultiplier && platform.reelPrefixes.some((p) => pathMatchesPrefix(pathname, p));

      return {
        kind: "feed",
        platform: platform.id,
        feedType: isReel ? "reel" : "standard",
        multiplier: isReel ? 2.2 : 1.0,
        highHook: isReel,
        hostname,
      };
    }
  }

  if (allowlist.some((d) => hostMatchesDomain(hostname, d))) {
    return { kind: "allowlisted", platform: null, feedType: null, multiplier: 0, hostname };
  }

  return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname };
}

/**
 * Determines whether a classified URL should be blocked under the current Forcecode mode.
 */
export function isUrlBlocked(urlMatch, mode, options = {}) {
  const guardSettings = Boolean(options.guardSettings);

  if (mode === "setup" || mode === "active") {
    return false;
  }

  if (mode === "daily_gate" || mode === "emergency_pause") {
    return urlMatch.kind === "feed";
  }

  if (mode === "hard_focus_lock") {
    if (urlMatch.kind === "codeforces" || urlMatch.kind === "allowlisted") {
      return false;
    }
    if (urlMatch.kind === "settings") {
      return guardSettings;
    }
    return true;
  }

  return false;
}
