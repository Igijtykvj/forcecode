// GENERATED FILE [DEBUG] — Do not edit directly. Edit files in src/ and run "npm run build" or "npm run build:debug".
// Forcecode Sine Mod for Zen Browser / Firefox

(function ForcecodeSineMod() {
  "use strict";

  const __FORCECODE_DEBUG_BUILD__ = true;

  // --- src/core/urlMatcher.mjs ---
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

  function normalizeDomain(raw) {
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

  function parseAllowlist(raw) {
    if (Array.isArray(raw)) {
      return raw.map(normalizeDomain).filter(Boolean);
    }
    if (typeof raw !== "string") return [];
    return raw
      .split(/[\s,;]+/)
      .map(normalizeDomain)
      .filter(Boolean);
  }

  function hostMatchesDomain(hostname, domain) {
    if (!hostname || !domain) return false;
    return hostname === domain || hostname.endsWith("." + domain);
  }

  function pathMatchesPrefix(pathname, prefix) {
    return pathname === prefix || pathname.startsWith(prefix + "/");
  }

  function classifyUrl(rawUrl, options = {}) {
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
  function isUrlBlocked(urlMatch, mode, options = {}) {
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

  // --- src/core/codeforces.mjs ---
  /**
   * Public Codeforces API client, unsolved problem selector, and AC verifier.
   * Accepts an injectable fetchFn for deterministic unit tests and browser chrome compatibility.
   */

  const CF_API_BASE = "https://codeforces.com/api";
  const CF_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const CF_MIN_VERIFY_INTERVAL_MS = 5000;

  function problemKey(problem) {
    if (!problem || problem.contestId == null || !problem.index) return "";
    return `${problem.contestId}${String(problem.index).trim().toUpperCase()}`;
  }

  function problemUrl(problem) {
    if (!problem || problem.contestId == null || !problem.index) {
      return "https://codeforces.com/problemset";
    }
    return `https://codeforces.com/problemset/problem/${problem.contestId}/${encodeURIComponent(
      String(problem.index).trim()
    )}`;
  }

  async function fetchCfJson(url, fetchFn) {
    const res = await fetchFn(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Codeforces API HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!data || data.status !== "OK") {
      throw new Error(data?.comment || "Codeforces API returned non-OK status");
    }
    return data.result;
  }

  async function fetchProblemset(fetchFn = globalThis.fetch) {
    const result = await fetchCfJson(`${CF_API_BASE}/problemset.problems`, fetchFn);
    const rawProblems = Array.isArray(result?.problems) ? result.problems : [];

    return rawProblems
      .filter((p) => {
        if (!p || p.contestId == null || !p.index || !Number.isFinite(p.rating)) {
          return false;
        }
        const tags = Array.isArray(p.tags) ? p.tags : [];
        return !tags.includes("*special");
      })
      .map((p) => ({
        contestId: p.contestId,
        index: String(p.index).toUpperCase(),
        name: p.name || `${p.contestId}${p.index}`,
        rating: p.rating,
        tags: Array.isArray(p.tags) ? p.tags : [],
      }));
  }

  async function fetchSolvedSet(handle, fetchFn = globalThis.fetch, count = 2000) {
    const cleanHandle = String(handle || "").trim();
    if (!cleanHandle) return new Set();

    const url = `${CF_API_BASE}/user.status?handle=${encodeURIComponent(
      cleanHandle
    )}&from=1&count=${count}`;
    const submissions = await fetchCfJson(url, fetchFn);
    const solved = new Set();

    if (Array.isArray(submissions)) {
      for (const sub of submissions) {
        if (sub?.verdict === "OK" && sub?.problem) {
          const key = problemKey(sub.problem);
          if (key) solved.add(key);
        }
      }
    }
    return solved;
  }

  function pickProblem(problems, solvedSet, options = {}) {
    const minR = Number.isFinite(options.minRating) ? options.minRating : 1600;
    const maxR = Number.isFinite(options.maxRating) ? options.maxRating : 2000;
    const low = Math.min(minR, maxR);
    const high = Math.max(minR, maxR);
    const rng = typeof options.rng === "function" ? options.rng : Math.random;

    const solved = solvedSet instanceof Set ? solvedSet : new Set(solvedSet || []);
    const excluded = new Set(
      (options.excludeKeys || []).map((k) => String(k).toUpperCase())
    );

    const filterRange = (lo, hi) =>
      (problems || []).filter((p) => {
        if (!p || !Number.isFinite(p.rating)) return false;
        if (p.rating < lo || p.rating > hi) return false;
        const tags = Array.isArray(p.tags) ? p.tags : [];
        if (tags.includes("*special")) return false;
        const key = problemKey(p);
        if (!key || solved.has(key) || excluded.has(key)) return false;
        return true;
      });

    let candidates = filterRange(low, high);
    if (candidates.length === 0) {
      // Graceful fallback if user solved every problem in a narrow band
      candidates = filterRange(Math.max(800, low - 100), Math.min(3500, high + 100));
    }
    if (candidates.length === 0) {
      return null;
    }

    const idx = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
    return candidates[idx];
  }

  async function verifySubmission(
    handle,
    targetProblem,
    minTimestampSec,
    fetchFn = globalThis.fetch,
    options = {}
  ) {
    const cleanHandle = String(handle || "").trim();
    if (!cleanHandle) {
      return {
        ok: false,
        rateLimited: false,
        message: "Set your Codeforces handle in Sine preferences first.",
      };
    }
    if (!targetProblem) {
      return {
        ok: false,
        rateLimited: false,
        message: "No problem assigned yet.",
      };
    }

    const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const lastCheckAtMs = Number.isFinite(options.lastCheckAtMs) ? options.lastCheckAtMs : 0;
    const minIntervalMs = Number.isFinite(options.minIntervalMs)
      ? options.minIntervalMs
      : CF_MIN_VERIFY_INTERVAL_MS;

    if (lastCheckAtMs > 0 && nowMs - lastCheckAtMs < minIntervalMs) {
      const retryAfterMs = minIntervalMs - (nowMs - lastCheckAtMs);
      return {
        ok: false,
        rateLimited: true,
        retryAfterMs,
        message: `Please wait ${Math.ceil(retryAfterMs / 1000)}s before checking again.`,
      };
    }

    const targetKey = problemKey(targetProblem);
    const url = `${CF_API_BASE}/user.status?handle=${encodeURIComponent(
      cleanHandle
    )}&from=1&count=20`;
    const submissions = await fetchCfJson(url, fetchFn);

    let latestNonOk = null;
    if (Array.isArray(submissions)) {
      for (const sub of submissions) {
        if (!sub || !sub.problem) continue;
        if (problemKey(sub.problem) !== targetKey) continue;
        const createdAt = Number(sub.creationTimeSeconds || 0);
        if (createdAt < minTimestampSec) continue;

        if (sub.verdict === "OK") {
          return {
            ok: true,
            rateLimited: false,
            submissionId: sub.id,
            creationTimeSeconds: createdAt,
            message: `Accepted on ${targetKey}!`,
          };
        }
        if (!latestNonOk) {
          latestNonOk = sub;
        }
      }
    }

    if (latestNonOk) {
      const verdict = latestNonOk.verdict || "IN_QUEUE";
      return {
        ok: false,
        rateLimited: false,
        latestVerdict: verdict,
        message: `Latest attempt on ${targetKey}: ${verdict}. Keep going!`,
      };
    }

    return {
      ok: false,
      rateLimited: false,
      message: `No new Accepted submission found for ${targetKey} yet.`,
    };
  }

  // --- src/core/dailyProblem.mjs ---
  /**
   * Daily Codeforces Problem lifecycle, midnight rollover, streak math, and reroll helper.
   */

  const MAX_REROLLS = 1;

  function getLocalDateKey(nowDate = new Date()) {
    const y = nowDate.getFullYear();
    const m = String(nowDate.getMonth() + 1).padStart(2, "0");
    const d = String(nowDate.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getPreviousLocalDateKey(dateKey) {
    const [y, m, d] = String(dateKey).split("-").map(Number);
    const prev = new Date(y, m - 1, d - 1);
    return getLocalDateKey(prev);
  }

  function getStartOfLocalDaySec(nowDate = new Date()) {
    const start = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
      0,
      0,
      0,
      0
    );
    return Math.floor(start.getTime() / 1000);
  }

  function createInitialDailyState(nowDate = new Date()) {
    return {
      dateKey: getLocalDateKey(nowDate),
      problem: null,
      assignedAtSec: 0,
      completed: false,
      completedAtSec: 0,
      rerollsUsed: 0,
      excludedKeys: [],
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
    };
  }

  function ensureDailyRollover(dailyState, nowDate = new Date()) {
    const todayKey = getLocalDateKey(nowDate);
    const yesterdayKey = getPreviousLocalDateKey(todayKey);

    const prev = dailyState || createInitialDailyState(nowDate);
    const streakStillAlive =
      prev.lastCompletedDate === todayKey || prev.lastCompletedDate === yesterdayKey;

    if (prev.dateKey === todayKey) {
      if (!streakStillAlive && prev.currentStreak !== 0) {
        return {
          daily: { ...prev, currentStreak: 0 },
          rolledOver: false,
        };
      }
      return { daily: prev, rolledOver: false };
    }

    return {
      daily: {
        dateKey: todayKey,
        problem: null,
        assignedAtSec: 0,
        completed: false,
        completedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        currentStreak: streakStillAlive ? prev.currentStreak : 0,
        bestStreak: prev.bestStreak || 0,
        lastCompletedDate: prev.lastCompletedDate || null,
      },
      rolledOver: true,
    };
  }

  function markDailyCompleted(dailyState, nowDate = new Date()) {
    const { daily } = ensureDailyRollover(dailyState, nowDate);
    const todayKey = getLocalDateKey(nowDate);
    const yesterdayKey = getPreviousLocalDateKey(todayKey);
    const nowSec = Math.floor(nowDate.getTime() / 1000);

    if (daily.completed && daily.lastCompletedDate === todayKey) {
      return daily;
    }

    const nextStreak =
      daily.lastCompletedDate === yesterdayKey ? (daily.currentStreak || 0) + 1 : 1;
    const nextBest = Math.max(daily.bestStreak || 0, nextStreak);

    return {
      ...daily,
      completed: true,
      completedAtSec: nowSec,
      currentStreak: nextStreak,
      bestStreak: nextBest,
      lastCompletedDate: todayKey,
    };
  }

  function canReroll(entry, maxRerolls = MAX_REROLLS) {
    if (!entry) return false;
    return (entry.rerollsUsed || 0) < maxRerolls;
  }

  function applyReroll(entry, newProblem, nowSec) {
    if (!canReroll(entry)) {
      throw new Error("No rerolls remaining");
    }
    const excluded = Array.isArray(entry.excludedKeys) ? [...entry.excludedKeys] : [];
    const oldKey = problemKey(entry.problem);
    if (oldKey && !excluded.includes(oldKey)) {
      excluded.push(oldKey);
    }
    return {
      ...entry,
      problem: newProblem,
      assignedAtSec: nowSec,
      rerollsUsed: (entry.rerollsUsed || 0) + 1,
      excludedKeys: excluded,
    };
  }

  // --- src/core/heatMeter.mjs ---
  /**
   * Heat Meter v2 — Activity-gated, scroll-aware, session-momentum, and dwell-gated re-check engine.
   */

  const EMERGENCY_PHRASE = "I am pausing Forcecode for an urgent non-social task";
  const EMERGENCY_WAIT_SECONDS = 60;
  const EMERGENCY_PAUSE_MS = 15 * 60 * 1000;

  const HEAT_RATES = Object.freeze({
    reading: 0.35, // < 150px scroll in 15s (reading 1 post or typing in FB floating chat)
    quickRest: 0.7, // first 2 min of active scrolling
    scrolling: 1.0, // minutes 2-5 of active scrolling
    trance: 1.35, // 5+ min continuous active scrolling
    reels: 2.2, // Reels / Watch short-form video base
    flicking: 3.0, // Reels / Watch rapid flicking (>= 3 switches/min)
  });

  const DEFAULT_CONFIG = Object.freeze({
    handle: "",
    dailyEnabled: true,
    dailyMinRating: 1800,
    dailyMaxRating: 2200,
    lockMinRating: 1600,
    lockMaxRating: 2000,
    maxMinutes: 10,
    idleSeconds: 30,
    cooldownDelaySeconds: 60,
    cooldownRateFactor: 0.5,
    // Dwell-gated compulsive re-check (stricter preset: >= 10s active OR >= 800px scroll)
    recheckWindowMs: 30 * 60 * 1000,
    recheckAwayThresholdMs: 15 * 1000,
    recheckCommitSeconds: 10,
    recheckCommitScrollPx: 800,
    recheckFreeVisits: 2,
    recheckSpikeSchedule: [6, 10, 14], // visit 3: +6, visit 4: +10, visit 5+: +14
    // Scroll & momentum thresholds
    readingScrollThresholdPx: 150,
    quickRestMaxSeconds: 120,
    tranceMinSeconds: 300,
    rapidFlickSwitchesPerMin: 3,
    // Feature flags
    exemptDMs: true,
    reelsMultiplier: true,
    recheckPenalty: true,
    escalateRating: true,
    allowlist: [],
    guardSettings: false,
    debugEnabled: false,
  });

  function normalizeConfig(partial = {}) {
    const clampNum = (val, fallback, min, max) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    return {
      ...DEFAULT_CONFIG,
      ...partial,
      handle: String(partial.handle ?? DEFAULT_CONFIG.handle).trim(),
      dailyEnabled:
        partial.dailyEnabled !== undefined
          ? Boolean(partial.dailyEnabled)
          : DEFAULT_CONFIG.dailyEnabled,
      dailyMinRating: clampNum(partial.dailyMinRating, DEFAULT_CONFIG.dailyMinRating, 800, 3500),
      dailyMaxRating: clampNum(partial.dailyMaxRating, DEFAULT_CONFIG.dailyMaxRating, 800, 3500),
      lockMinRating: clampNum(partial.lockMinRating, DEFAULT_CONFIG.lockMinRating, 800, 3500),
      lockMaxRating: clampNum(partial.lockMaxRating, DEFAULT_CONFIG.lockMaxRating, 800, 3500),
      maxMinutes: clampNum(partial.maxMinutes, DEFAULT_CONFIG.maxMinutes, 0.25, 180),
      idleSeconds: clampNum(partial.idleSeconds, DEFAULT_CONFIG.idleSeconds, 5, 600),
      cooldownDelaySeconds: clampNum(
        partial.cooldownDelaySeconds,
        DEFAULT_CONFIG.cooldownDelaySeconds,
        0,
        600
      ),
      cooldownRateFactor: clampNum(
        partial.cooldownRateFactor,
        DEFAULT_CONFIG.cooldownRateFactor,
        0.1,
        5
      ),
      recheckCommitSeconds: clampNum(
        partial.recheckCommitSeconds,
        DEFAULT_CONFIG.recheckCommitSeconds,
        1,
        120
      ),
      recheckCommitScrollPx: clampNum(
        partial.recheckCommitScrollPx,
        DEFAULT_CONFIG.recheckCommitScrollPx,
        100,
        10000
      ),
      exemptDMs:
        partial.exemptDMs !== undefined ? Boolean(partial.exemptDMs) : DEFAULT_CONFIG.exemptDMs,
      reelsMultiplier:
        partial.reelsMultiplier !== undefined
          ? Boolean(partial.reelsMultiplier)
          : DEFAULT_CONFIG.reelsMultiplier,
      recheckPenalty:
        partial.recheckPenalty !== undefined
          ? Boolean(partial.recheckPenalty)
          : DEFAULT_CONFIG.recheckPenalty,
      escalateRating:
        partial.escalateRating !== undefined
          ? Boolean(partial.escalateRating)
          : DEFAULT_CONFIG.escalateRating,
      guardSettings:
        partial.guardSettings !== undefined
          ? Boolean(partial.guardSettings)
          : DEFAULT_CONFIG.guardSettings,
      debugEnabled:
        partial.debugEnabled !== undefined
          ? Boolean(partial.debugEnabled)
          : DEFAULT_CONFIG.debugEnabled,
    };
  }

  function createInitialState(nowDate = new Date()) {
    const dateKey = getLocalDateKey(nowDate);
    return {
      version: 2,
      dateKey,
      heat: 0,
      inactiveSeconds: 0,
      continuousScrollSeconds: 0,
      wasOnFeed: false,
      lastLeftFeedAtMs: 0,
      pendingVisitActiveSec: 0,
      pendingVisitScrollPx: 0,
      pendingVisitCommitted: false,
      lastBehavior: { behavior: "idle", label: "Idle", multiplier: 0 },
      recentVisitTimestamps: [],
      locksCompletedToday: 0,
      emergencyPausesToday: 0,
      daily: createInitialDailyState(nowDate),
      lock: {
        active: false,
        problem: null,
        assignedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        emergencyPauseUntilMs: 0,
      },
    };
  }

  function getEffectiveMode(state, config, nowMs = Date.now()) {
    if (!config.handle) return "setup";
    if (state.lock?.active) {
      if (state.lock.emergencyPauseUntilMs && nowMs < state.lock.emergencyPauseUntilMs) {
        return "emergency_pause";
      }
      return "hard_focus_lock";
    }
    if (config.dailyEnabled && !state.daily?.completed) {
      return "daily_gate";
    }
    return "active";
  }

  function getHeatZone(heat) {
    if (heat >= 100) return "locked";
    if (heat >= 85) return "warning";
    if (heat >= 60) return "warm";
    return "quiet";
  }

  function getEscalatedLockRatingRange(state, config) {
    const bump = config.escalateRating ? (state.locksCompletedToday || 0) * 100 : 0;
    const minRating = Math.min(3500, config.lockMinRating + bump);
    const maxRating = Math.min(3500, Math.max(minRating, config.lockMaxRating + bump));
    return { minRating, maxRating };
  }

  function estimateSecondsToLock(heat, config, multiplier = 1.0) {
    if (heat >= 100) return 0;
    const basePerSec = 100 / (config.maxMinutes * 60);
    const rate = basePerSec * Math.max(0.1, multiplier);
    return Math.ceil((100 - heat) / rate);
  }

  /**
   * Computes the live behavioral rate profile from URL classification, content telemetry, and session momentum.
   */
  function computeBehaviorProfile(urlMatch, telemetry, continuousScrollSeconds, config) {
    if (!urlMatch || urlMatch.kind !== "feed") {
      return { behavior: "idle", label: "Idle", multiplier: 0, advancesMomentum: false };
    }

    // Short-form video feeds (Reels / Watch)
    if (urlMatch.feedType === "reel" && config.reelsMultiplier) {
      const switches = Number(telemetry?.reelSwitches60s || 0);
      if (switches >= config.rapidFlickSwitchesPerMin) {
        return {
          behavior: "flicking",
          label: "Rapid flicking",
          multiplier: HEAT_RATES.flicking,
          advancesMomentum: true,
        };
      }
      return {
        behavior: "reels",
        label: "Reels",
        multiplier: HEAT_RATES.reels,
        advancesMomentum: true,
      };
    }

    // Standard feed: if content telemetry is available and user barely scrolled (<150px in 15s),
    // treat as floating chat or slow reading (0.35x, does not advance trance momentum or re-check dwell).
    if (telemetry && Number.isFinite(telemetry.recentScrollPx15s)) {
      if (telemetry.isChatTyping && telemetry.recentScrollPx15s < config.readingScrollThresholdPx) {
        return {
          behavior: "chatting",
          label: "Chatting",
          multiplier: HEAT_RATES.reading,
          advancesMomentum: false,
        };
      }
      if (telemetry.recentScrollPx15s < config.readingScrollThresholdPx) {
        return {
          behavior: "reading",
          label: "Reading / still",
          multiplier: HEAT_RATES.reading,
          advancesMomentum: false,
        };
      }
    }

    // Active feed scrolling -> session momentum curve (quick rest -> scrolling -> trance)
    const scrollSec = Number(continuousScrollSeconds || 0);
    if (scrollSec < config.quickRestMaxSeconds) {
      return {
        behavior: "quick_rest",
        label: "Quick rest",
        multiplier: HEAT_RATES.quickRest,
        advancesMomentum: true,
      };
    }
    if (scrollSec >= config.tranceMinSeconds) {
      return {
        behavior: "trance",
        label: "Trance",
        multiplier: HEAT_RATES.trance,
        advancesMomentum: true,
      };
    }
    return {
      behavior: "scrolling",
      label: "Scrolling",
      multiplier: HEAT_RATES.scrolling,
      advancesMomentum: true,
    };
  }

  function getRecheckSpikeForVisitCount(visitCount, config) {
    if (!config.recheckPenalty || visitCount <= config.recheckFreeVisits) {
      return 0;
    }
    const schedule = Array.isArray(config.recheckSpikeSchedule) && config.recheckSpikeSchedule.length
      ? config.recheckSpikeSchedule
      : DEFAULT_CONFIG.recheckSpikeSchedule;
    const idx = Math.min(schedule.length - 1, visitCount - config.recheckFreeVisits - 1);
    return schedule[idx];
  }

  /**
   * Pure 1-tick transition of the Forcecode v2 state machine.
   */
  function tickState(prevState, sample, rawConfig = {}) {
    const config = normalizeConfig(rawConfig);
    const nowMs = Number.isFinite(sample.nowMs) ? sample.nowMs : Date.now();
    const deltaSec = Number.isFinite(sample.deltaSec) && sample.deltaSec > 0 ? sample.deltaSec : 1;
    const nowDate = new Date(nowMs);
    const todayKey = getLocalDateKey(nowDate);
    const events = [];

    let state = {
      ...createInitialState(nowDate),
      ...prevState,
      recentVisitTimestamps: Array.isArray(prevState.recentVisitTimestamps)
        ? [...prevState.recentVisitTimestamps]
        : [],
      lock: { ...(prevState.lock || createInitialState(nowDate).lock) },
      daily: prevState.daily || createInitialDailyState(nowDate),
    };

    // Local midnight rollover
    const dailyRoll = ensureDailyRollover(state.daily, nowDate);
    state.daily = dailyRoll.daily;
    if (dailyRoll.rolledOver || state.dateKey !== todayKey) {
      state.dateKey = todayKey;
      state.locksCompletedToday = 0;
      state.emergencyPausesToday = 0;
      events.push("daily_rollover");
    }

    // Emergency Pause expiration -> resume Hard Focus Mode with the same problem
    if (
      state.lock.active &&
      state.lock.emergencyPauseUntilMs > 0 &&
      nowMs >= state.lock.emergencyPauseUntilMs
    ) {
      state.lock.emergencyPauseUntilMs = 0;
      events.push("emergency_pause_expired");
    }

    const mode = getEffectiveMode(state, config, nowMs);
    if (mode !== "active") {
      state.wasOnFeed = false;
      state.lastBehavior = { behavior: "idle", label: "Idle", multiplier: 0 };
      return {
        state,
        mode,
        events,
        isActivelyDoomscrolling: false,
        behaviorProfile: state.lastBehavior,
      };
    }

    // Prune compulsive-check visits outside the rolling 30m window
    state.recentVisitTimestamps = state.recentVisitTimestamps.filter(
      (ts) => nowMs - ts <= config.recheckWindowMs
    );

    const urlMatch = classifyUrl(sample.url, config);
    const idleThresholdMs = config.idleSeconds * 1000;
    const isActivelyDoomscrolling = Boolean(
      sample.windowFocused &&
        !sample.windowHidden &&
        Number(sample.idleTimeMs || 0) < idleThresholdMs &&
        urlMatch.kind === "feed"
    );

    const baseRatePerSec = 100 / (config.maxMinutes * 60);

    if (isActivelyDoomscrolling) {
      const telemetry = sample.telemetry || null;

      // Entering a social feed after being away >= recheckAwayThresholdMs starts a pending dwell-gated visit
      if (!state.wasOnFeed) {
        const awayDuration =
          state.lastLeftFeedAtMs > 0 ? nowMs - state.lastLeftFeedAtMs : Infinity;
        if (awayDuration >= config.recheckAwayThresholdMs) {
          state.pendingVisitActiveSec = 0;
          state.pendingVisitScrollPx = 0;
          state.pendingVisitCommitted = false;
        }
        state.wasOnFeed = true;
      }

      // Compute live behavioral multiplier (chatting/reading 0.35x, quick rest 0.7x, scrolling 1.0x, trance 1.35x, reels 2.2x-3.0x)
      const profile = computeBehaviorProfile(
        urlMatch,
        telemetry,
        state.continuousScrollSeconds,
        config
      );
      state.lastBehavior = {
        behavior: profile.behavior,
        label: profile.label,
        multiplier: profile.multiplier,
      };

      // Only count re-check dwell when actually scrolling the feed or watching Reels (never when chatting/reading still at 0.35x)
      if (!state.pendingVisitCommitted && profile.advancesMomentum) {
        state.pendingVisitActiveSec += deltaSec;
        state.pendingVisitScrollPx += Math.max(0, Number(telemetry?.scrollDeltaPx || 0));

        if (
          state.pendingVisitActiveSec >= config.recheckCommitSeconds ||
          state.pendingVisitScrollPx >= config.recheckCommitScrollPx
        ) {
          state.pendingVisitCommitted = true;
          state.recentVisitTimestamps.push(nowMs);
          events.push("visit_committed");

          const spike = getRecheckSpikeForVisitCount(state.recentVisitTimestamps.length, config);
          if (spike > 0) {
            state.heat = Math.min(100, state.heat + spike);
            events.push("recheck_spike");
          }
        }
      }

      if (profile.advancesMomentum) {
        state.continuousScrollSeconds += deltaSec;
      }

      state.inactiveSeconds = 0;
      const gain = baseRatePerSec * profile.multiplier * deltaSec;
      state.heat = Math.min(100, state.heat + gain);

      if (state.heat >= 100) {
        state.heat = 100;
        state.wasOnFeed = false;
        state.continuousScrollSeconds = 0;
        state.lock = {
          active: true,
          problem: null,
          assignedAtSec: Math.floor(nowMs / 1000),
          rerollsUsed: 0,
          excludedKeys: [],
          emergencyPauseUntilMs: 0,
        };
        events.push("lock_triggered");
      }

      return {
        state,
        mode: getEffectiveMode(state, config, nowMs),
        events,
        isActivelyDoomscrolling: true,
        behaviorProfile: state.lastBehavior,
      };
    }

    // Inactive (abandoned idle tab >= 30s, unfocused Zen, DM, or non-social tab) -> 0 heat gain
    if (state.wasOnFeed) {
      state.wasOnFeed = false;
      state.lastLeftFeedAtMs = nowMs;
    }

    state.inactiveSeconds += deltaSec;
    state.lastBehavior = { behavior: "idle", label: "Idle", multiplier: 0 };

    if (state.inactiveSeconds >= config.cooldownDelaySeconds) {
      // Genuine break resets session trance momentum and cools heat down
      state.continuousScrollSeconds = 0;
      if (state.heat > 0) {
        const drain = baseRatePerSec * config.cooldownRateFactor * deltaSec;
        state.heat = Math.max(0, state.heat - drain);
      }
    }

    return {
      state,
      mode: getEffectiveMode(state, config, nowMs),
      events,
      isActivelyDoomscrolling: false,
      behaviorProfile: state.lastBehavior,
    };
  }

  function completeLock(state) {
    return {
      ...state,
      heat: 0,
      inactiveSeconds: 0,
      continuousScrollSeconds: 0,
      wasOnFeed: false,
      pendingVisitActiveSec: 0,
      pendingVisitScrollPx: 0,
      pendingVisitCommitted: false,
      lastBehavior: { behavior: "idle", label: "Idle", multiplier: 0 },
      locksCompletedToday: (state.locksCompletedToday || 0) + 1,
      lock: {
        active: false,
        problem: null,
        assignedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        emergencyPauseUntilMs: 0,
      },
    };
  }

  function applyLockReroll(state, newProblem, nowSec) {
    return {
      ...state,
      lock: applyReroll(state.lock, newProblem, nowSec),
    };
  }

  function startEmergencyPause(
    state,
    typedPhrase,
    waitedSeconds,
    nowMs = Date.now(),
    minWaitSeconds = EMERGENCY_WAIT_SECONDS
  ) {
    if (!state.lock?.active) {
      return { ok: false, reason: "Not currently locked." };
    }
    if (Number(waitedSeconds) < minWaitSeconds) {
      return {
        ok: false,
        reason: `Wait ${minWaitSeconds - Math.floor(waitedSeconds)}s more before pausing.`,
      };
    }
    if (String(typedPhrase || "").trim() !== EMERGENCY_PHRASE) {
      return {
        ok: false,
        reason: "Confirmation phrase does not match exactly.",
      };
    }

    return {
      ok: true,
      state: {
        ...state,
        emergencyPausesToday: (state.emergencyPausesToday || 0) + 1,
        lock: {
          ...state.lock,
          emergencyPauseUntilMs: nowMs + EMERGENCY_PAUSE_MS,
        },
      },
    };
  }

  // --- src/chrome/runtime.mjs ---
  /**
   * Zen Browser / Firefox Sine privileged chrome runtime for Forcecode.
   * Bundled with src/core/* into forcecode.uc.mjs via scripts/build.mjs.
   */

  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const OBS_TOPIC = "forcecode:state-changed";
  const PREF_BRANCH = "forcecode.";
  const TELEMETRY_FRAME_SCRIPT = "chrome://sine/content/forcecode/telemetry-frame.js";
  const TELEMETRY_MESSAGE = "Forcecode:Telemetry";
  const TELEMETRY_STALE_MS = 5000;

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
    const browserTelemetry = new WeakMap();
    let stateLoaded = false;
    let isAssigningProblem = false;
    let isVerifying = false;
    let lastVerifyAtMs = 0;
    let lastDiskSaveAtMs = 0;
    let lastSavedHeat = 0;
    let modalOpen = false;
    let lastOverlaySignature = "";
    let statusFeedback = { text: "", tone: "" };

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
        await IOUtils.writeJSON(statePath, state, { tmpPath: `${statePath}.tmp` });
        lastDiskSaveAtMs = Date.now();
        lastSavedHeat = state.heat;
        if (broadcast) {
          Services.obs.notifyObservers(null, OBS_TOPIC, winId);
        }
      } catch (err) {
        console.error("[Forcecode] Failed writing state:", err);
      }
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

      try {
        await IOUtils.writeJSON(cachePath, cfCache, { tmpPath: `${cachePath}.tmp` });
      } catch (err) {
        console.warn("[Forcecode] Cache write failed:", err);
      }
      return cfCache;
    }

    async function ensureRequiredProblemsAssigned() {
      if (!config.handle || isAssigningProblem) return;

      const needsDaily = config.dailyEnabled && !state.daily.problem;
      const needsLock = state.lock.active && !state.lock.problem;
      if (!needsDaily && !needsLock) return;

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

        if (changed) {
          statusFeedback = { text: "", tone: "" };
          await saveStateToDisk(true);
          renderAll(true);
        }
      } catch (err) {
        debugLog("CF problem assignment failed", { error: err.message }, "error");
        statusFeedback = {
          text: `Codeforces fetch failed: ${err.message}. Click Retry.`,
          tone: "error",
        };
        renderAll(true);
      } finally {
        isAssigningProblem = false;
      }
    }

    function openProblemTab(problem) {
      const url = problemUrl(problem);
      try {
        // Reuse existing tab if already open to this exact problem
        for (const tab of gBrowser.tabs) {
          const spec = tab.linkedBrowser?.currentURI?.spec || "";
          if (spec.startsWith(url)) {
            gBrowser.selectedTab = tab;
            return;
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
        debugLog("Could not open problem tab", { error: err.message }, "error");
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
      renderAll(true);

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
          const solvedKey = problemKey(targetProblem);
          if (cfCache && solvedKey && !cfCache.solvedKeys.includes(solvedKey)) {
            cfCache.solvedKeys.push(solvedKey);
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
        renderAll(true);
      }
    }

    async function handleReroll(targetKind) {
      const isLock = targetKind === "lock";
      const entry = isLock ? state.lock : state.daily;
      if (!canReroll(entry)) return;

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

        // Full-canvas Zen Focus Curtain (no card box)
        overlayEl = el("div");
        overlayEl.id = "forcecode-overlay";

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

    function renderOverlay(mode, blocked, forceRebuild = false) {
      if (!overlayEl) return;

      if (!blocked) {
        overlayEl.dataset.visible = "false";
        lastOverlaySignature = "";
        return;
      }

      const isLock = mode === "hard_focus_lock" || mode === "emergency_pause";
      const targetKind = isLock ? "lock" : "daily";
      const entry = isLock ? state.lock : state.daily;
      const problem = entry?.problem || null;
      const signature = [
        mode,
        problemKey(problem),
        entry?.rerollsUsed || 0,
        isVerifying ? "1" : "0",
        emergencyOpen ? "1" : "0",
        isDebugActive() ? "1" : "0",
        debugMockIdleMs ?? "",
        statusFeedback.text,
        statusFeedback.tone,
      ].join("|");

      overlayEl.dataset.visible = "true";
      if (!forceRebuild && signature === lastOverlaySignature) {
        updateEmergencyCountdownInPlace(Date.now());
        return;
      }
      lastOverlaySignature = signature;

      overlayEl.replaceChildren();

      // Top quiet status rail (no boxed card)
      const topRail = el("div", "fc-curtain-top");
      const stateGroup = el("div", "fc-curtain-state");
      const dot = el("span", "fc-state-dot");
      dot.dataset.mode = mode;
      stateGroup.appendChild(dot);
      stateGroup.appendChild(
        el(
          "span",
          "",
          mode === "hard_focus_lock"
            ? "Hard focus"
            : mode === "emergency_pause"
            ? "Emergency pause · feeds blocked"
            : "Daily social gate"
        )
      );
      topRail.appendChild(stateGroup);

      const range = isLock
        ? getEscalatedLockRatingRange(state, config)
        : { minRating: config.dailyMinRating, maxRating: config.dailyMaxRating };
      topRail.appendChild(
        el(
          "span",
          "",
          isLock
            ? `Lock ${state.locksCompletedToday + 1} today · ${range.minRating}–${range.maxRating}`
            : `${state.daily.dateKey} · Streak ${state.daily.currentStreak} (best ${state.daily.bestStreak})`
        )
      );
      overlayEl.appendChild(topRail);

      // Center open editorial workspace
      const main = el("div", "fc-curtain-main");

      const eyebrow = el("div", "fc-eyebrow");
      if (problem) {
        eyebrow.appendChild(el("span", "", `Codeforces ${problemKey(problem)}`));
        if (problem.rating) {
          eyebrow.appendChild(el("span", "", "·"));
          eyebrow.appendChild(el("span", "fc-rating-text", String(problem.rating)));
        }
      } else {
        eyebrow.appendChild(
          el("span", "", isLock ? "Assigning penalty problem…" : "Assigning today's daily problem…")
        );
      }
      main.appendChild(eyebrow);

      main.appendChild(
        el(
          "h1",
          "fc-hero-title",
          problem
            ? problem.name
            : isLock
            ? "Time to solve a problem."
            : "Start with today's Daily."
        )
      );

      if (problem && Array.isArray(problem.tags) && problem.tags.length > 0) {
        main.appendChild(el("p", "fc-tags-inline", problem.tags.slice(0, 6).join("  ·  ")));
      }

      main.appendChild(
        el(
          "p",
          "fc-curtain-desc",
          isLock
            ? "Your doomscroll heat reached 100%. Solve this problem on Codeforces to lift Hard Focus Mode."
            : "Social feeds stay paused until today's Daily Problem is Accepted."
        )
      );

      // Native Zen action bar
      const actions = el("div", "fc-actions");
      if (problem) {
        const openBtn = el("button", "fc-btn fc-btn-primary", "Open on Codeforces");
        openBtn.addEventListener("click", () => openProblemTab(problem));
        actions.appendChild(openBtn);

        const verifyBtn = el(
          "button",
          "fc-btn",
          isVerifying ? "Checking…" : "Check submission"
        );
        verifyBtn.disabled = isVerifying;
        verifyBtn.addEventListener("click", () => handleVerify(targetKind));
        actions.appendChild(verifyBtn);

        const rerollBtn = el(
          "button",
          "fc-btn fc-btn-ghost",
          canReroll(entry) ? "Reroll (1)" : "Reroll used"
        );
        rerollBtn.disabled = !canReroll(entry) || isVerifying;
        rerollBtn.addEventListener("click", () => handleReroll(targetKind));
        actions.appendChild(rerollBtn);
      } else {
        const retryBtn = el("button", "fc-btn fc-btn-primary", "Retry fetch");
        retryBtn.addEventListener("click", () => ensureRequiredProblemsAssigned());
        actions.appendChild(retryBtn);
      }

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

      if (statusFeedback.text) {
        const msg = el("div", "fc-status-line", statusFeedback.text);
        if (statusFeedback.tone) msg.dataset.tone = statusFeedback.tone;
        main.appendChild(msg);
      }

      // Hairline-separated Emergency Pause drawer (Hard Focus only)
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
            renderOverlay(mode, true, true);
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
        main.appendChild(emBox);
      }

      overlayEl.appendChild(main);

      // Bottom quiet whisper line
      overlayEl.appendChild(
        el(
          "div",
          "fc-curtain-foot",
          isLock
            ? "Codeforces stays open — switch to your Codeforces tab whenever you're ready."
            : "Direct messages and all non-social tabs remain open."
        )
      );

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
          try {
            if (typeof gBrowser.addTrustedTab === "function") {
              gBrowser.selectedTab = gBrowser.addTrustedTab("about:preferences");
            } else {
              gBrowser.selectedTab = gBrowser.addTab("about:preferences", {
                triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
              });
            }
          } catch {}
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
          const openDaily = el("button", "fc-btn fc-btn-primary fc-btn-sm", "Open");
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

    function renderDebugDock(mode, urlMatch, blocked) {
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
      renderDebugDock(mode, urlMatch, blocked);
      if (modalOpen) {
        if (forceOverlay) {
          renderModal();
        } else {
          updateModalMetricsInPlace(mode);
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
      if (!stateLoaded) return;

      const nowMs = Date.now();
      const isFocusedWindow = Services.focus.activeWindow === window;
      const isMostRecent = Services.wm.getMostRecentWindow("navigator:browser") === window;

      // Only the focused window (or most recent window when Zen is unfocused) advances the heat/cooldown ticker
      if (isFocusedWindow || (!Services.focus.activeWindow && isMostRecent)) {
        const selectedBrowser = gBrowser?.selectedBrowser;
        ensureTelemetryFrameInjected(selectedBrowser);
        const telemetry = consumeTelemetryForBrowser(selectedBrowser, nowMs);
        lastTelemetry = telemetry;

        const result = tickState(
          state,
          {
            nowMs,
            deltaSec: 1,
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
      }

      await ensureRequiredProblemsAssigned();
      renderAll(false);
    }

    // Event listeners & observers
    const progressListener = {
      onLocationChange(browser) {
        ensureTelemetryFrameInjected(browser || gBrowser?.selectedBrowser);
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
        renderAll(true);
      },
    };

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
        syncDebugGlobal();
        debugLog("Preferences updated", config);
        ensureRequiredProblemsAssigned();
        renderAll(true);
      },
    };

    function onTabSelect() {
      ensureTelemetryFrameInjected(gBrowser?.selectedBrowser);
      const url = getCurrentTabUrl();
      const match = classifyUrl(url, config);
      debugLog("Tab selected", { kind: match.kind, platform: match.platform, host: match.hostname });
      renderAll(false);
    }

    let tickTimer = null;

    function cleanup() {
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      try {
        gBrowser?.removeTabsProgressListener(progressListener);
        gBrowser?.tabContainer?.removeEventListener("TabSelect", onTabSelect);
      } catch {}
      try {
        Services.obs.removeObserver(stateObserver, OBS_TOPIC);
        Services.prefs.removeObserver(PREF_BRANCH, prefObserver);
      } catch {}
      try {
        window.messageManager?.removeMessageListener(TELEMETRY_MESSAGE, telemetryListener);
        window.messageManager?.broadcastAsyncMessage("Forcecode:StopTelemetry", {});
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
        ensureTelemetryFrameInjected(gBrowser?.selectedBrowser);
        debugLog("Content telemetry listener ready", { script: TELEMETRY_FRAME_SCRIPT }, "event");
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
      Services.obs.addObserver(stateObserver, OBS_TOPIC);
      Services.prefs.addObserver(PREF_BRANCH, prefObserver);

      if (typeof window.addUnloadListener === "function") {
        window.addUnloadListener(() => cleanup());
      } else {
        window.addEventListener("unload", cleanup, { once: true });
      }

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
})();
