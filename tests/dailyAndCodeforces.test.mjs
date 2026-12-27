import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchSolvedSet,
  pickProblem,
  problemKey,
  verifySubmission,
} from "../src/core/codeforces.mjs";
import {
  applyReroll,
  canReroll,
  createInitialDailyState,
  ensureDailyRollover,
  markDailyCompleted,
} from "../src/core/dailyProblem.mjs";

const SAMPLE_PROBLEMS = [
  { contestId: 1900, index: "C", name: "Tree Jumps", rating: 1700, tags: ["trees", "dfs"] },
  { contestId: 1901, index: "D", name: "Yet Another Monster", rating: 1900, tags: ["greedy"] },
  { contestId: 1902, index: "E", name: "Collapsing Strings", rating: 2000, tags: ["strings", "trie"] },
  { contestId: 1903, index: "F", name: "April Fools Special", rating: 1900, tags: ["*special"] },
  { contestId: 1904, index: "D", name: "Set To Max", rating: 2100, tags: ["dp"] },
];

test("pickProblem excludes solved, *special, and rerolled problems", () => {
  const solved = new Set(["1901D"]);
  const picked = pickProblem(SAMPLE_PROBLEMS, solved, {
    minRating: 1800,
    maxRating: 2200,
    excludeKeys: ["1902E"],
    rng: () => 0,
  });

  // 1901D is solved, 1902E is excluded, 1903F is *special -> only 1904D remains!
  assert.equal(problemKey(picked), "1904D");
});

test("Daily Problem tracks consecutive streaks, resets on missed day, and enforces 1 reroll", () => {
  const day1 = new Date(2026, 11, 28, 9, 0, 0);
  const day2 = new Date(2026, 11, 29, 9, 0, 0);
  const day4 = new Date(2026, 11, 31, 9, 0, 0);

  let daily = createInitialDailyState(day1);
  daily.problem = SAMPLE_PROBLEMS[1];
  daily.assignedAtSec = Math.floor(day1.getTime() / 1000);

  // 1 free reroll allowed
  assert.equal(canReroll(daily), true);
  daily = applyReroll(daily, SAMPLE_PROBLEMS[2], Math.floor(day1.getTime() / 1000) + 10);
  assert.equal(problemKey(daily.problem), "1902E");
  assert.deepEqual(daily.excludedKeys, ["1901D"]);
  assert.equal(canReroll(daily), false);
  assert.throws(() => applyReroll(daily, SAMPLE_PROBLEMS[4], 12345));

  // Complete Day 1 -> streak = 1
  daily = markDailyCompleted(daily, day1);
  assert.equal(daily.completed, true);
  assert.equal(daily.currentStreak, 1);
  assert.equal(daily.bestStreak, 1);

  // Rollover to Day 2 -> streak preserved (1), completed reset
  let rolled = ensureDailyRollover(daily, day2);
  assert.equal(rolled.rolledOver, true);
  assert.equal(rolled.daily.completed, false);
  assert.equal(rolled.daily.currentStreak, 1);

  // Complete Day 2 -> streak = 2
  daily = markDailyCompleted(rolled.daily, day2);
  assert.equal(daily.currentStreak, 2);
  assert.equal(daily.bestStreak, 2);

  // Skip Day 3 -> Day 4 rollover resets currentStreak to 0, keeps bestStreak = 2
  rolled = ensureDailyRollover(daily, day4);
  assert.equal(rolled.daily.currentStreak, 0);
  assert.equal(rolled.daily.bestStreak, 2);
});

test("verifySubmission rejects pre-lock old ACs, reports non-OK verdicts, and accepts fresh OK", async () => {
  const target = { contestId: 1901, index: "D", name: "Test", rating: 1900 };
  const lockAssignedAt = 1_700_000_500;

  // Mock with an old AC (before lock) and a fresh WRONG_ANSWER
  const mockFetchFail = async () => ({
    ok: true,
    json: async () => ({
      status: "OK",
      result: [
        {
          id: 2,
          creationTimeSeconds: lockAssignedAt + 30,
          verdict: "WRONG_ANSWER",
          problem: { contestId: 1901, index: "D" },
        },
        {
          id: 1,
          creationTimeSeconds: lockAssignedAt - 100,
          verdict: "OK",
          problem: { contestId: 1901, index: "D" },
        },
      ],
    }),
  });

  const failRes = await verifySubmission("tourist", target, lockAssignedAt, mockFetchFail, {
    lastCheckAtMs: 0,
    nowMs: 10000,
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.latestVerdict, "WRONG_ANSWER");

  // Rate limit check (< 5s since last check)
  const limited = await verifySubmission("tourist", target, lockAssignedAt, mockFetchFail, {
    lastCheckAtMs: 10000,
    nowMs: 12000,
  });
  assert.equal(limited.ok, false);
  assert.equal(limited.rateLimited, true);

  // Fresh OK after lockAssignedAt
  const mockFetchPass = async () => ({
    ok: true,
    json: async () => ({
      status: "OK",
      result: [
        {
          id: 3,
          creationTimeSeconds: lockAssignedAt + 95,
          verdict: "OK",
          problem: { contestId: 1901, index: "D" },
        },
      ],
    }),
  });

  const passRes = await verifySubmission("tourist", target, lockAssignedAt, mockFetchPass, {
    lastCheckAtMs: 10000,
    nowMs: 20000,
  });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.submissionId, 3);
});

test("Codeforces API client parses HTTP 400 JSON comment, handles non-JSON 503, and passes AbortSignal", async () => {
  let receivedSignal = null;
  const mockHttp400 = async (_url, opts) => {
    receivedSignal = opts?.signal || null;
    return {
      ok: false,
      status: 400,
      json: async () => ({
        status: "FAILED",
        comment: "handles: User with handle no_such_user_xyz not found",
      }),
    };
  };

  await assert.rejects(
    () => fetchSolvedSet("no_such_user_xyz", mockHttp400),
    /User with handle no_such_user_xyz not found/
  );
  assert.ok(receivedSignal, "expected AbortSignal timeout to be passed to fetchFn");

  const mockHtml503 = async () => ({
    ok: false,
    status: 503,
    json: async () => {
      throw new SyntaxError("Unexpected token <");
    },
  });

  await assert.rejects(() => fetchSolvedSet("tourist", mockHtml503), /Codeforces API HTTP 503/);
});
