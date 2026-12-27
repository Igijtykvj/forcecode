/**
 * URL classifier and blocking matrix for Forcecode.
 * Covers X, Facebook, Instagram, Threads, Codeforces, custom allowlists, and settings pages.
 */

const SOCIAL_PLATFORMS = [
  {
    id: "x",
    domains: ["x.com", "twitter.com"],
    dmPrefixes: ["/messages"],
    highHookPrefixes: ["/explore", "/i/trends"],
  },
  {
    id: "facebook",
    domains: ["facebook.com"],
    dmPrefixes: ["/messages", "/messenger"],
    highHookPrefixes: ["/reel", "/reels", "/watch"],
  },
  {
    id: "instagram",
    domains: ["instagram.com"],
    dmPrefixes: ["/direct"],
    highHookPrefixes: ["/reels", "/explore"],
  },
  {
    id: "threads",
    domains: ["threads.net", "threads.com"],
    dmPrefixes: [],
    highHookPrefixes: ["/search", "/activity"],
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
    return { kind: "other", platform: null, multiplier: 0, hostname: "" };
  }

  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();

  if (lower.startsWith("about:preferences") || lower.startsWith("about:addons")) {
    return { kind: "settings", platform: null, multiplier: 0, hostname: "" };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: "other", platform: null, multiplier: 0, hostname: "" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { kind: "other", platform: null, multiplier: 0, hostname: "" };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const pathname = (parsed.pathname || "/").toLowerCase();

  // Codeforces is always allowed so users can read and submit solutions.
  if (ALWAYS_ALLOWED_DOMAINS.some((d) => hostMatchesDomain(hostname, d))) {
    return { kind: "codeforces", platform: "codeforces", multiplier: 0, hostname };
  }

  // Evaluate monitored social platforms before custom allowlist so social feeds cannot be accidentally bypassed.
  for (const platform of SOCIAL_PLATFORMS) {
    if (platform.domains.some((d) => hostMatchesDomain(hostname, d))) {
      if (exemptDMs && platform.dmPrefixes.some((p) => pathMatchesPrefix(pathname, p))) {
        return { kind: "dm", platform: platform.id, multiplier: 0, hostname };
      }

      const isHighHook =
        reelsMultiplier &&
        platform.highHookPrefixes.some((p) => pathMatchesPrefix(pathname, p));

      return {
        kind: "feed",
        platform: platform.id,
        multiplier: isHighHook ? 1.5 : 1.0,
        highHook: isHighHook,
        hostname,
      };
    }
  }

  if (allowlist.some((d) => hostMatchesDomain(hostname, d))) {
    return { kind: "allowlisted", platform: null, multiplier: 0, hostname };
  }

  return { kind: "other", platform: null, multiplier: 0, hostname };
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
