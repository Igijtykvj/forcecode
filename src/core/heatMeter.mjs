/**
 * Heat Meter v2 — Activity-gated, scroll-aware, session-momentum, and dwell-gated re-check engine.
 */

import { classifyUrl } from "./urlMatcher.mjs";
import {
  createInitialDailyState,
  ensureDailyRollover,
  getLocalDateKey,
  applyReroll,
} from "./dailyProblem.mjs";

export const EMERGENCY_PHRASE = "I am pausing Forcecode for an urgent non-social task";
export const EMERGENCY_WAIT_SECONDS = 60;
export const EMERGENCY_PAUSE_MS = 15 * 60 * 1000;

export const HEAT_RATES = Object.freeze({
  reading: 0.35, // < 150px scroll in 15s (reading 1 post or typing in FB floating chat)
  quickRest: 0.7, // first 2 min of active scrolling
  scrolling: 1.0, // minutes 2-5 of active scrolling
  trance: 1.35, // 5+ min continuous active scrolling
  reels: 2.2, // Reels / Watch short-form video base
  flicking: 3.0, // Reels / Watch rapid flicking (>= 3 switches/min)
});

export const DEFAULT_CONFIG = Object.freeze({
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

export function normalizeConfig(partial = {}) {
  const clampNum = (val, fallback, min, max) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  const rawDailyMin = clampNum(partial.dailyMinRating, DEFAULT_CONFIG.dailyMinRating, 800, 3500);
  const rawDailyMax = clampNum(partial.dailyMaxRating, DEFAULT_CONFIG.dailyMaxRating, 800, 3500);
  const rawLockMin = clampNum(partial.lockMinRating, DEFAULT_CONFIG.lockMinRating, 800, 3500);
  const rawLockMax = clampNum(partial.lockMaxRating, DEFAULT_CONFIG.lockMaxRating, 800, 3500);

  return {
    ...DEFAULT_CONFIG,
    ...partial,
    handle: String(partial.handle ?? DEFAULT_CONFIG.handle).trim(),
    dailyEnabled:
      partial.dailyEnabled !== undefined
        ? Boolean(partial.dailyEnabled)
        : DEFAULT_CONFIG.dailyEnabled,
    dailyMinRating: Math.min(rawDailyMin, rawDailyMax),
    dailyMaxRating: Math.max(rawDailyMin, rawDailyMax),
    lockMinRating: Math.min(rawLockMin, rawLockMax),
    lockMaxRating: Math.max(rawLockMin, rawLockMax),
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

export function createInitialState(nowDate = new Date()) {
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

export function getEffectiveMode(state, config, nowMs = Date.now()) {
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

export function getHeatZone(heat) {
  if (heat >= 100) return "locked";
  if (heat >= 85) return "warning";
  if (heat >= 60) return "warm";
  return "quiet";
}

export function getEscalatedLockRatingRange(state, config) {
  const bump = config.escalateRating ? (state.locksCompletedToday || 0) * 100 : 0;
  const minRating = Math.min(3500, config.lockMinRating + bump);
  const maxRating = Math.min(3500, Math.max(minRating, config.lockMaxRating + bump));
  return { minRating, maxRating };
}

export function estimateSecondsToLock(heat, config, multiplier = 1.0) {
  if (heat >= 100) return 0;
  const basePerSec = 100 / (config.maxMinutes * 60);
  const rate = basePerSec * Math.max(0.1, multiplier);
  return Math.ceil((100 - heat) / rate);
}

/**
 * Computes the live behavioral rate profile from URL classification, content telemetry, and session momentum.
 */
export function computeBehaviorProfile(urlMatch, telemetry, continuousScrollSeconds, config) {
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

export function getRecheckSpikeForVisitCount(visitCount, config) {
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
export function tickState(prevState, sample, rawConfig = {}) {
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
    state.heat = 0;
    state.continuousScrollSeconds = 0;
    state.inactiveSeconds = 0;
    state.wasOnFeed = false;
    state.pendingVisitActiveSec = 0;
    state.pendingVisitScrollPx = 0;
    state.pendingVisitCommitted = false;
    state.recentVisitTimestamps = [];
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
    // Cap active tick duration so waking from laptop sleep never causes a giant heat spike
    const activeDeltaSec = Math.min(deltaSec, 5);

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
      state.pendingVisitActiveSec += activeDeltaSec;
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
      state.continuousScrollSeconds += activeDeltaSec;
    }

    state.inactiveSeconds = 0;
    const gain = baseRatePerSec * profile.multiplier * activeDeltaSec;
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
    // Only apply cooldown to elapsed seconds past cooldownDelaySeconds (accurate across large sleep deltaSec)
    const cooldownSec = Math.min(
      deltaSec,
      state.inactiveSeconds - config.cooldownDelaySeconds
    );
    state.continuousScrollSeconds = 0;
    if (state.heat > 0 && cooldownSec > 0) {
      const drain = baseRatePerSec * config.cooldownRateFactor * cooldownSec;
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

export function completeLock(state) {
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

export function applyLockReroll(state, newProblem, nowSec) {
  return {
    ...state,
    lock: applyReroll(state.lock, newProblem, nowSec),
  };
}

export function startEmergencyPause(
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
