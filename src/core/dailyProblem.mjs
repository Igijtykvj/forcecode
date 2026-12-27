/**
 * Daily Codeforces Problem lifecycle, midnight rollover, streak math, and reroll helper.
 */

import { problemKey } from "./codeforces.mjs";

export const MAX_REROLLS = 1;

export function getLocalDateKey(nowDate = new Date()) {
  const y = nowDate.getFullYear();
  const m = String(nowDate.getMonth() + 1).padStart(2, "0");
  const d = String(nowDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getPreviousLocalDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  const prev = new Date(y, m - 1, d - 1);
  return getLocalDateKey(prev);
}

export function getStartOfLocalDaySec(nowDate = new Date()) {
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

export function createInitialDailyState(nowDate = new Date()) {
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

export function ensureDailyRollover(dailyState, nowDate = new Date()) {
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

export function markDailyCompleted(dailyState, nowDate = new Date()) {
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

export function canReroll(entry, maxRerolls = MAX_REROLLS) {
  if (!entry) return false;
  return (entry.rerollsUsed || 0) < maxRerolls;
}

export function applyReroll(entry, newProblem, nowSec) {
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
