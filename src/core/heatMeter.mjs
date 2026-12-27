/**
 * Activity-gated Heat Meter, Hard Focus Mode, and Emergency Pause state machine.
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
  recheckWindowMs: 30 * 60 * 1000,
  recheckAwayThresholdMs: 15 * 1000,
  recheckFreeVisits: 3,
  recheckSpikeHeat: 8,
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

  return {
    ...DEFAULT_CONFIG,
    ...partial,
    handle: String(partial.handle ?? DEFAULT_CONFIG.handle).trim(),
    dailyEnabled: partial.dailyEnabled !== undefined ? Boolean(partial.dailyEnabled) : DEFAULT_CONFIG.dailyEnabled,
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
    exemptDMs: partial.exemptDMs !== undefined ? Boolean(partial.exemptDMs) : DEFAULT_CONFIG.exemptDMs,
    reelsMultiplier:
      partial.reelsMultiplier !== undefined ? Boolean(partial.reelsMultiplier) : DEFAULT_CONFIG.reelsMultiplier,
    recheckPenalty:
      partial.recheckPenalty !== undefined ? Boolean(partial.recheckPenalty) : DEFAULT_CONFIG.recheckPenalty,
    escalateRating:
      partial.escalateRating !== undefined ? Boolean(partial.escalateRating) : DEFAULT_CONFIG.escalateRating,
    guardSettings:
      partial.guardSettings !== undefined ? Boolean(partial.guardSettings) : DEFAULT_CONFIG.guardSettings,
    debugEnabled:
      partial.debugEnabled !== undefined ? Boolean(partial.debugEnabled) : DEFAULT_CONFIG.debugEnabled,
  };
}

export function createInitialState(nowDate = new Date()) {
  const dateKey = getLocalDateKey(nowDate);
  return {
    version: 1,
    dateKey,
    heat: 0,
    inactiveSeconds: 0,
    wasOnFeed: false,
    lastLeftFeedAtMs: 0,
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
 * Pure 1-tick transition of the Forcecode state machine.
 */
export function tickState(prevState, sample, rawConfig = {}) {
  const config = normalizeConfig(rawConfig);
  const nowMs = Number.isFinite(sample.nowMs) ? sample.nowMs : Date.now();
  const deltaSec = Number.isFinite(sample.deltaSec) && sample.deltaSec > 0 ? sample.deltaSec : 1;
  const nowDate = new Date(nowMs);
  const todayKey = getLocalDateKey(nowDate);
  const events = [];

  // Deep-enough clone of mutable top-level slices
  let state = {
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

  // Handle Emergency Pause expiration -> resume Hard Focus Mode with the same problem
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
    return { state, mode, events, isActivelyDoomscrolling: false };
  }

  // Prune compulsive-check visits outside the rolling window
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
    // Detect a fresh return to a social feed after being away >= recheckAwayThresholdMs
    if (!state.wasOnFeed) {
      const awayDuration =
        state.lastLeftFeedAtMs > 0 ? nowMs - state.lastLeftFeedAtMs : Infinity;
      if (awayDuration >= config.recheckAwayThresholdMs) {
        state.recentVisitTimestamps.push(nowMs);
        if (
          config.recheckPenalty &&
          state.recentVisitTimestamps.length > config.recheckFreeVisits
        ) {
          state.heat = Math.min(100, state.heat + config.recheckSpikeHeat);
          events.push("recheck_spike");
        }
      }
      state.wasOnFeed = true;
    }

    state.inactiveSeconds = 0;
    const gain = baseRatePerSec * urlMatch.multiplier * deltaSec;
    state.heat = Math.min(100, state.heat + gain);

    if (state.heat >= 100) {
      state.heat = 100;
      state.wasOnFeed = false;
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
  } else {
    // Idle tab (e.g. left Facebook open & walked away), unfocused Zen, DM, or non-social tab -> 0 heat gain
    if (state.wasOnFeed) {
      state.wasOnFeed = false;
      state.lastLeftFeedAtMs = nowMs;
    }

    state.inactiveSeconds += deltaSec;
    if (state.inactiveSeconds >= config.cooldownDelaySeconds && state.heat > 0) {
      const drain = baseRatePerSec * config.cooldownRateFactor * deltaSec;
      state.heat = Math.max(0, state.heat - drain);
    }
  }

  return {
    state,
    mode: getEffectiveMode(state, config, nowMs),
    events,
    isActivelyDoomscrolling,
  };
}

export function completeLock(state) {
  return {
    ...state,
    heat: 0,
    inactiveSeconds: 0,
    wasOnFeed: false,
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
