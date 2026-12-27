import test from "node:test";
import assert from "node:assert/strict";
import {
  EMERGENCY_PHRASE,
  EMERGENCY_PAUSE_MS,
  EMERGENCY_WAIT_SECONDS,
  completeLock,
  createInitialState,
  getEffectiveMode,
  getEscalatedLockRatingRange,
  startEmergencyPause,
  tickState,
} from "../src/core/heatMeter.mjs";
import { markDailyCompleted } from "../src/core/dailyProblem.mjs";

function makeActiveState(startMs) {
  const base = createInitialState(new Date(startMs));
  return {
    ...base,
    daily: markDailyCompleted(base.daily, new Date(startMs)),
  };
}

const BASE_CONFIG = {
  handle: "tourist",
  maxMinutes: 10, // +10 heat/min = 0.16667 heat/sec
  idleSeconds: 30,
  cooldownDelaySeconds: 60,
  cooldownRateFactor: 0.5,
  dailyEnabled: true,
};

test("starts in setup mode without handle, daily_gate when daily is unsolved", () => {
  const nowMs = Date.parse("2026-12-28T10:00:00");
  const st = createInitialState(new Date(nowMs));
  assert.equal(getEffectiveMode(st, { ...BASE_CONFIG, handle: "" }, nowMs), "setup");
  assert.equal(getEffectiveMode(st, BASE_CONFIG, nowMs), "daily_gate");
});

test("leaving Facebook open with no OS activity (>= 30s idle) adds 0 heat and cools down", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // Actively scroll Facebook for 60s -> +10 heat
  for (let i = 0; i < 60; i++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 2000,
        url: "https://www.facebook.com/",
      },
      BASE_CONFIG
    );
    state = res.state;
  }
  assert.ok(Math.abs(state.heat - 10) < 0.01, `expected ~10 heat, got ${state.heat}`);

  // User leaves Facebook open and walks away (OS idle >= 30s) for 60s -> 0 heat gained, holds during cooldown delay
  const heatBeforeAway = state.heat;
  for (let i = 0; i < 59; i++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 35000 + i * 1000,
        url: "https://www.facebook.com/",
      },
      BASE_CONFIG
    );
    state = res.state;
    assert.equal(res.isActivelyDoomscrolling, false);
  }
  assert.equal(state.heat, heatBeforeAway);

  // Stay away 120 more seconds -> cools down at 0.5x (-5 heat/min -> drains 10 heat back to 0)
  for (let i = 0; i < 121; i++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 100000 + i * 1000,
        url: "https://www.facebook.com/",
      },
      BASE_CONFIG
    );
    state = res.state;
  }
  assert.equal(state.heat, 0);
});

test("unfocused Zen window on Facebook adds 0 heat", () => {
  const nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  const res = tickState(
    state,
    {
      nowMs: nowMs + 1000,
      deltaSec: 1,
      windowFocused: false,
      windowHidden: false,
      idleTimeMs: 0,
      url: "https://www.facebook.com/",
    },
    BASE_CONFIG
  );
  assert.equal(res.state.heat, 0);
  assert.equal(res.isActivelyDoomscrolling, false);
});

test("Reels 1.5x multiplier heats faster and triggers Hard Focus Mode at 100", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // 10 min base at 1.5x = 400 seconds to hit 100
  let lockedAtSec = -1;
  for (let sec = 1; sec <= 405; sec++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 500,
        url: "https://www.instagram.com/reels/12345/",
      },
      BASE_CONFIG
    );
    state = res.state;
    if (res.events.includes("lock_triggered")) {
      lockedAtSec = sec;
      break;
    }
  }
  assert.equal(lockedAtSec, 400);
  assert.equal(state.lock.active, true);
  assert.equal(getEffectiveMode(state, BASE_CONFIG, nowMs), "hard_focus_lock");
});

test("compulsive re-checking adds +8 heat spike starting on 4th visit within 30 min", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  let spikeCount = 0;

  for (let visit = 1; visit <= 4; visit++) {
    // Visit X for 1s
    nowMs += 1000;
    let res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 0,
        url: "https://x.com/home",
      },
      BASE_CONFIG
    );
    state = res.state;
    if (res.events.includes("recheck_spike")) spikeCount++;

    // Leave to Codeforces for 20s (>= 15s away threshold, < 60s cooldown delay)
    nowMs += 1000;
    res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 0,
        url: "https://codeforces.com/",
      },
      BASE_CONFIG
    );
    state = res.state;
    nowMs += 20000;
  }

  assert.equal(spikeCount, 1);
  assert.ok(state.heat >= 8, `expected >= 8 heat after 4th visit spike, got ${state.heat}`);
});

test("Emergency Pause requires 60s wait + exact phrase and auto-resumes Hard Focus after 15m", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  state.lock.active = true;
  state.lock.assignedAtSec = Math.floor(nowMs / 1000);

  // Too early (prod 60s wait)
  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 30, nowMs).ok, false);
  // Debug fast 3s wait succeeds at 3s with exact phrase, still rejects wrong phrase
  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 2, nowMs, 3).ok, false);
  assert.equal(startEmergencyPause(state, "wrong phrase", 3, nowMs, 3).ok, false);
  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 3, nowMs, 3).ok, true);
  // Wrong phrase
  assert.equal(startEmergencyPause(state, "wrong phrase", EMERGENCY_WAIT_SECONDS, nowMs).ok, false);

  // Valid pause
  const paused = startEmergencyPause(state, EMERGENCY_PHRASE, EMERGENCY_WAIT_SECONDS, nowMs);
  assert.equal(paused.ok, true);
  state = paused.state;
  assert.equal(getEffectiveMode(state, BASE_CONFIG, nowMs + 1000), "emergency_pause");

  // After 15 minutes -> Hard Focus Mode resumes automatically
  const afterPauseMs = nowMs + EMERGENCY_PAUSE_MS + 1000;
  const resumed = tickState(
    state,
    {
      nowMs: afterPauseMs,
      deltaSec: 1,
      windowFocused: true,
      windowHidden: false,
      idleTimeMs: 0,
      url: "https://www.youtube.com/",
    },
    BASE_CONFIG
  );
  assert.equal(resumed.events.includes("emergency_pause_expired"), true);
  assert.equal(resumed.mode, "hard_focus_lock");
});

test("completing a lock resets heat and escalates same-day lock rating by +100", () => {
  const nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  state.heat = 100;
  state.lock.active = true;

  const cfg = { ...BASE_CONFIG, lockMinRating: 1600, lockMaxRating: 2000, escalateRating: true };
  assert.deepEqual(getEscalatedLockRatingRange(state, cfg), { minRating: 1600, maxRating: 2000 });

  state = completeLock(state);
  assert.equal(state.heat, 0);
  assert.equal(state.lock.active, false);
  assert.equal(state.locksCompletedToday, 1);
  assert.deepEqual(getEscalatedLockRatingRange(state, cfg), { minRating: 1700, maxRating: 2100 });
});
