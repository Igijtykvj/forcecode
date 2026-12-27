/**
 * Public Codeforces API client, unsolved problem selector, and AC verifier.
 * Accepts an injectable fetchFn for deterministic unit tests and browser chrome compatibility.
 */

export const CF_API_BASE = "https://codeforces.com/api";
export const CF_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const CF_MIN_VERIFY_INTERVAL_MS = 5000;
export const CF_REQUEST_TIMEOUT_MS = 10_000;

export function problemKey(problem) {
  if (!problem || problem.contestId == null || !problem.index) return "";
  return `${problem.contestId}${String(problem.index).trim().toUpperCase()}`;
}

export function problemUrl(problem) {
  if (!problem || problem.contestId == null || !problem.index) {
    return "https://codeforces.com/problemset";
  }
  return `https://codeforces.com/problemset/problem/${problem.contestId}/${encodeURIComponent(
    String(problem.index).trim()
  )}`;
}

async function fetchCfJson(url, fetchFn, timeoutMs = CF_REQUEST_TIMEOUT_MS) {
  const fetchOptions = { cache: "no-store" };
  let controller = null;
  let timerId = null;

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      fetchOptions.signal = AbortSignal.timeout(timeoutMs);
    } else if (typeof AbortController !== "undefined") {
      controller = new AbortController();
      fetchOptions.signal = controller.signal;
      timerId = setTimeout(() => controller.abort(), timeoutMs);
    }
  }

  try {
    const res = await fetchFn(url, fetchOptions);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      const comment = data && typeof data.comment === "string" ? data.comment.trim() : "";
      throw new Error(comment || `Codeforces API HTTP ${res.status}`);
    }
    if (!data || data.status !== "OK") {
      throw new Error(data?.comment || "Codeforces API returned non-OK status");
    }
    return data.result;
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

export async function fetchProblemset(fetchFn = globalThis.fetch) {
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

export async function fetchSolvedSet(handle, fetchFn = globalThis.fetch, count = 2000) {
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

export function pickProblem(problems, solvedSet, options = {}) {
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

export async function verifySubmission(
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
