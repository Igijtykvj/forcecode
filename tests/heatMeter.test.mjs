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
  normalizeConfig,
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
  maxMinutes: 10, // +10 heat/min at 1.0x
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

test("not scrolling on facebook.com (floating chat / slow reading) heats at 0.35x, does not advance momentum, and commits 0 re-check visits", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // Reading / still (not scrolling) for 25s
  for (let i = 0; i < 25; i++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 1000,
        url: "https://www.facebook.com/",
        telemetry: { scrollDeltaPx: 0, recentScrollPx15s: 0, reelSwitches60s: 0, isChatTyping: false },
      },
      BASE_CONFIG
    );
    state = res.state;
    assert.equal(res.behaviorProfile.behavior, "reading");
    assert.equal(res.behaviorProfile.multiplier, 0.35);
    assert.equal(res.events.includes("visit_committed"), false);
    assert.equal(res.events.includes("recheck_spike"), false);
  }
  assert.equal(state.continuousScrollSeconds, 0);
  assert.equal(state.pendingVisitActiveSec, 0);
  assert.equal(state.recentVisitTimestamps.length, 0);

  // Multiple 35s visits typing in a floating Messenger popup on facebook.com/ -> 0.35x chatting, 0 committed visits, 0 spikes
  for (let visit = 0; visit < 4; visit++) {
    nowMs += 20000;
    state = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 500,
        url: "https://codeforces.com/",
      },
      BASE_CONFIG
    ).state;
    nowMs += 20000;

    for (let i = 0; i < 35; i++) {
      nowMs += 1000;
      const res = tickState(
        state,
        {
          nowMs,
          deltaSec: 1,
          windowFocused: true,
          windowHidden: false,
          idleTimeMs: 500,
          url: "https://www.facebook.com/",
          telemetry: { scrollDeltaPx: 0, recentScrollPx15s: 0, reelSwitches60s: 0, isChatTyping: true },
        },
        BASE_CONFIG
      );
      state = res.state;
      assert.equal(res.behaviorProfile.behavior, "chatting");
      assert.equal(res.behaviorProfile.multiplier, 0.35);
      assert.equal(res.events.includes("visit_committed"), false);
      assert.equal(res.events.includes("recheck_spike"), false);
    }
  }

  assert.equal(state.continuousScrollSeconds, 0);
  assert.equal(state.pendingVisitActiveSec, 0);
  assert.equal(state.recentVisitTimestamps.length, 0);
});

test("dedicated DM pages (/messages) for 60s+ add 0 heat, commit 0 visits, and trigger 0 spikes", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  for (let i = 0; i < 65; i++) {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 500,
        url: "https://www.facebook.com/messages/t/123",
      },
      BASE_CONFIG
    );
    state = res.state;
    assert.equal(res.isActivelyDoomscrolling, false);
    assert.equal(res.events.includes("visit_committed"), false);
    assert.equal(res.events.includes("recheck_spike"), false);
  }

  assert.equal(state.heat, 0);
  assert.equal(state.continuousScrollSeconds, 0);
  assert.equal(state.recentVisitTimestamps.length, 0);
});

test("session momentum ramps from 0.7x quick rest -> 1.0x scrolling -> 1.35x trance after 5m", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  const scrollingTelemetry = { scrollDeltaPx: 60, recentScrollPx15s: 600, reelSwitches60s: 0 };

  const tickOnce = () => {
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 500,
        url: "https://x.com/home",
        telemetry: scrollingTelemetry,
      },
      BASE_CONFIG
    );
    state = res.state;
    return res;
  };

  // First 120s -> quick_rest (0.7x)
  let r = tickOnce();
  assert.equal(r.behaviorProfile.behavior, "quick_rest");
  assert.equal(r.behaviorProfile.multiplier, 0.7);
  for (let i = 1; i < 120; i++) r = tickOnce();
  assert.ok(Math.abs(state.heat - 14) < 0.05, `expected ~14 heat after 2m at 0.7x, got ${state.heat}`);

  // Next 180s (2m -> 5m) -> scrolling (1.0x)
  r = tickOnce();
  assert.equal(r.behaviorProfile.behavior, "scrolling");
  assert.equal(r.behaviorProfile.multiplier, 1.0);
  for (let i = 1; i < 180; i++) r = tickOnce();
  assert.ok(Math.abs(state.heat - 44) < 0.05, `expected ~44 heat after 5m, got ${state.heat}`);

  // Past 300s (5m+) -> trance (1.35x)
  r = tickOnce();
  assert.equal(r.behaviorProfile.behavior, "trance");
  assert.equal(r.behaviorProfile.multiplier, 1.35);
});

test("leaving Facebook open with no OS activity (>= 30s idle) adds 0 heat and cools down", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // Actively scroll Facebook for 60s (quick_rest 0.7x -> +7 heat)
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
        telemetry: { scrollDeltaPx: 80, recentScrollPx15s: 600, reelSwitches60s: 0 },
      },
      BASE_CONFIG
    );
    state = res.state;
  }
  assert.ok(Math.abs(state.heat - 7) < 0.02, `expected ~7 heat, got ${state.heat}`);

  // User leaves Facebook open and walks away (OS idle >= 30s) for 59s -> 0 heat gained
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

  // Stay away 90 more seconds -> cools down at 0.5x (-5 heat/min) back to 0 and resets momentum
  for (let i = 0; i < 95; i++) {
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
  assert.equal(state.continuousScrollSeconds, 0);
});

test("unfocused Zen window on Facebook adds 0 heat", () => {
  const nowMs = Date.parse("2026-12-28T10:00:00");
  const state = makeActiveState(nowMs);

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

test("Reels heats at 2.2x base and escalates to 3.0x when rapid-flicking (>= 3 switches/min)", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // 1s on Reels with 1 switch -> 2.2x
  nowMs += 1000;
  let res = tickState(
    state,
    {
      nowMs,
      deltaSec: 1,
      windowFocused: true,
      windowHidden: false,
      idleTimeMs: 200,
      url: "https://www.instagram.com/reels/12345/",
      telemetry: { scrollDeltaPx: 0, recentScrollPx15s: 0, reelSwitches60s: 1 },
    },
    BASE_CONFIG
  );
  state = res.state;
  assert.equal(res.behaviorProfile.behavior, "reels");
  assert.equal(res.behaviorProfile.multiplier, 2.2);

  // Rapid flicking (>= 3 switches/min) -> 3.0x -> locks in ~200s
  let lockedAtSec = -1;
  for (let sec = 2; sec <= 210; sec++) {
    nowMs += 1000;
    res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 200,
        url: "https://www.instagram.com/reels/12345/",
        telemetry: { scrollDeltaPx: 0, recentScrollPx15s: 0, reelSwitches60s: 4 },
      },
      BASE_CONFIG
    );
    state = res.state;
    if (res.events.includes("lock_triggered")) {
      lockedAtSec = sec;
      break;
    }
  }
  assert.equal(res.behaviorProfile.behavior, "flicking");
  assert.equal(res.behaviorProfile.multiplier, 3.0);
  assert.ok(lockedAtSec > 190 && lockedAtSec <= 202, `expected lock around ~200s, got ${lockedAtSec}`);
  assert.equal(state.lock.active, true);
});

test("dwell-gated re-checks ignore brief <10s peeks and escalate +6/+10/+14 on committed visits 3/4/5", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);

  // 4 brief 5-second peeks with little scroll -> 0 committed visits, 0 spikes!
  for (let peek = 0; peek < 4; peek++) {
    for (let s = 0; s < 5; s++) {
      nowMs += 1000;
      const res = tickState(
        state,
        {
          nowMs,
          deltaSec: 1,
          windowFocused: true,
          windowHidden: false,
          idleTimeMs: 0,
          url: "https://x.com/home",
          telemetry: { scrollDeltaPx: 50, recentScrollPx15s: 200, reelSwitches60s: 0 },
        },
        BASE_CONFIG
      );
      state = res.state;
      assert.equal(res.events.includes("recheck_spike"), false);
    }
    // Leave for 20s
    nowMs += 1000;
    state = tickState(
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
    ).state;
    nowMs += 20000;
  }
  assert.equal(state.recentVisitTimestamps.length, 0);

  // Now do 5 committed visits (each scrolls >= 800px on second 1 or stays 10s) -> spikes on 3rd (+6), 4th (+10), 5th (+14)
  const observedSpikes = [];
  for (let visit = 1; visit <= 5; visit++) {
    const heatBefore = state.heat;
    nowMs += 1000;
    const res = tickState(
      state,
      {
        nowMs,
        deltaSec: 1,
        windowFocused: true,
        windowHidden: false,
        idleTimeMs: 0,
        url: "https://x.com/home",
        telemetry: { scrollDeltaPx: 850, recentScrollPx15s: 850, reelSwitches60s: 0 },
      },
      BASE_CONFIG
    );
    state = res.state;
    if (res.events.includes("recheck_spike")) {
      // Subtract the tiny 1s base gain (~0.1167) to inspect spike magnitude
      observedSpikes.push(Math.round(state.heat - heatBefore));
    }
    // Leave for 20s
    nowMs += 1000;
    state = tickState(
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
    ).state;
    nowMs += 20000;
  }

  assert.equal(state.recentVisitTimestamps.length, 5);
  assert.deepEqual(observedSpikes, [6, 10, 14]);
});

test("Emergency Pause requires 60s wait (or custom 3s debug wait) + exact phrase and auto-resumes after 15m", () => {
  let nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  state.lock.active = true;
  state.lock.assignedAtSec = Math.floor(nowMs / 1000);

  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 30, nowMs).ok, false);
  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 2, nowMs, 3).ok, false);
  assert.equal(startEmergencyPause(state, "wrong phrase", 3, nowMs, 3).ok, false);
  assert.equal(startEmergencyPause(state, EMERGENCY_PHRASE, 3, nowMs, 3).ok, true);
  assert.equal(startEmergencyPause(state, "wrong phrase", EMERGENCY_WAIT_SECONDS, nowMs).ok, false);

  const paused = startEmergencyPause(state, EMERGENCY_PHRASE, EMERGENCY_WAIT_SECONDS, nowMs);
  assert.equal(paused.ok, true);
  state = paused.state;
  assert.equal(getEffectiveMode(state, BASE_CONFIG, nowMs + 1000), "emergency_pause");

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

test("completing a lock resets heat, momentum, and escalates same-day lock rating by +100", () => {
  const nowMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(nowMs);
  state.heat = 100;
  state.continuousScrollSeconds = 400;
  state.lock.active = true;

  const cfg = { ...BASE_CONFIG, lockMinRating: 1600, lockMaxRating: 2000, escalateRating: true };
  assert.deepEqual(getEscalatedLockRatingRange(state, cfg), { minRating: 1600, maxRating: 2000 });

  state = completeLock(state);
  assert.equal(state.heat, 0);
  assert.equal(state.continuousScrollSeconds, 0);
  assert.equal(state.lock.active, false);
  assert.equal(state.locksCompletedToday, 1);
  assert.deepEqual(getEscalatedLockRatingRange(state, cfg), { minRating: 1700, maxRating: 2100 });
});

test("midnight daily_rollover resets heat, momentum, pending visits, and recentVisitTimestamps", () => {
  const day1Ms = Date.parse("2026-12-28T23:59:50");
  let state = makeActiveState(day1Ms);
  state.heat = 88;
  state.continuousScrollSeconds = 360;
  state.inactiveSeconds = 45;
  state.wasOnFeed = true;
  state.pendingVisitActiveSec = 8;
  state.pendingVisitScrollPx = 500;
  state.pendingVisitCommitted = true;
  state.recentVisitTimestamps = [day1Ms - 60_000, day1Ms - 30_000];
  state.locksCompletedToday = 2;

  const day2Ms = Date.parse("2026-12-29T00:00:05");
  const res = tickState(
    state,
    {
      nowMs: day2Ms,
      deltaSec: 1,
      windowFocused: true,
      windowHidden: false,
      idleTimeMs: 0,
      url: "https://codeforces.com/",
    },
    BASE_CONFIG
  );

  assert.equal(res.events.includes("daily_rollover"), true);
  assert.equal(res.state.heat, 0);
  assert.equal(res.state.continuousScrollSeconds, 0);
  assert.equal(res.state.inactiveSeconds, 0);
  assert.equal(res.state.wasOnFeed, false);
  assert.equal(res.state.pendingVisitActiveSec, 0);
  assert.equal(res.state.pendingVisitScrollPx, 0);
  assert.equal(res.state.pendingVisitCommitted, false);
  assert.deepEqual(res.state.recentVisitTimestamps, []);
  assert.equal(res.state.locksCompletedToday, 0);
});

test("normalizeConfig swaps inverted minRating > maxRating for daily and lock ranges", () => {
  const cfg = normalizeConfig({
    dailyMinRating: 2200,
    dailyMaxRating: 1800,
    lockMinRating: 2100,
    lockMaxRating: 1600,
  });

  assert.equal(cfg.dailyMinRating, 1800);
  assert.equal(cfg.dailyMaxRating, 2200);
  assert.equal(cfg.lockMinRating, 1600);
  assert.equal(cfg.lockMaxRating, 2100);

  const st = createInitialState(new Date());
  st.locksCompletedToday = 1;
  assert.deepEqual(getEscalatedLockRatingRange(st, cfg), { minRating: 1700, maxRating: 2200 });
});

test("large sleep deltaSec cools down inactive heat accurately and caps active heat spikes", () => {
  const startMs = Date.parse("2026-12-28T10:00:00");
  let state = makeActiveState(startMs);
  state.heat = 50;
  state.continuousScrollSeconds = 200;

  // Laptop sleeps for 10 minutes (600s) while inactive -> 60s delay + 540s cooldown at 0.5x (-5 heat/min = -45 heat)
  const afterSleep = tickState(
    state,
    {
      nowMs: startMs + 600_000,
      deltaSec: 600,
      windowFocused: false,
      windowHidden: false,
      idleTimeMs: 600_000,
      url: "https://www.facebook.com/",
    },
    BASE_CONFIG
  );
  assert.ok(Math.abs(afterSleep.state.heat - 5) < 0.05, `expected ~5 heat after 10m sleep, got ${afterSleep.state.heat}`);
  assert.equal(afterSleep.state.continuousScrollSeconds, 0);

  // If a huge deltaSec somehow arrives on an active doomscroll tick, heat gain is capped (<= 5s)
  let activeState = makeActiveState(startMs);
  const resActive = tickState(
    activeState,
    {
      nowMs: startMs + 3600_000,
      deltaSec: 3600,
      windowFocused: true,
      windowHidden: false,
      idleTimeMs: 0,
      url: "https://x.com/home",
      telemetry: { scrollDeltaPx: 200, recentScrollPx15s: 600, reelSwitches60s: 0 },
    },
    BASE_CONFIG
  );
  assert.ok(resActive.state.heat < 2, `expected capped small heat gain, got ${resActive.state.heat}`);
  assert.equal(resActive.state.lock.active, false);
});
