/**
 * Pure ESM VS Code URI + Competitive Programming Helper (CPH) integration helpers.
 * Zero external dependencies; compatible with both Node unit tests and Firefox/Zen chrome runtime.
 */

import { problemKey, problemUrl } from "./codeforces.mjs";

export const CPH_DEFAULT_PORT = 27121;
export const CPH_DEFAULT_TIMEOUT_MS = 45000;
export const CPH_DEFAULT_INTERVAL_MS = 750;
export const CPH_DEFAULT_ATTEMPT_TIMEOUT_MS = 1500;

function _generateBatchUuid() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  // Fallback RFC4122 v4-like UUID if crypto.randomUUID is unavailable
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function _toJavaTaskClass(name) {
  const cleaned = String(name || "")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  if (!cleaned) return "Task";
  return /^[0-9]/.test(cleaned) ? `Task${cleaned}` : cleaned;
}

function _ensureTrailingNewline(value) {
  const str = String(value ?? "").replace(/\r\n/g, "\n");
  if (!str) return "";
  return str.endsWith("\n") ? str : `${str}\n`;
}

function _normalizeIoSpec(spec, defaultType) {
  if (
    spec &&
    typeof spec === "object" &&
    spec.type === "file" &&
    typeof spec.fileName === "string" &&
    spec.fileName.trim()
  ) {
    return {
      type: "file",
      fileName: spec.fileName.trim(),
    };
  }
  return { type: defaultType };
}

function _normalizePort(port) {
  const parsed = Number.parseInt(String(port ?? ""), 10);
  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
    return parsed;
  }
  return CPH_DEFAULT_PORT;
}

/**
 * Normalizes a local Windows filesystem path into a VS Code URI (`vscode://file/D:/...`).
 * Returns an empty string if the path is empty, invalid, lacks a drive prefix, or contains traversal segments.
 */
export function buildVscodeFileUri(localPath) {
  if (typeof localPath !== "string") return "";
  const trimmed = localPath.trim();
  if (!trimmed || /[\x00-\x1f]/.test(trimmed)) return "";

  let normalized = trimmed.replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  if (!/^[A-Za-z]:\//.test(normalized)) {
    return "";
  }

  // Strip trailing slashes unless it's literally a drive root like "D:/"
  if (normalized.length > 3) {
    normalized = normalized.replace(/\/+$/, "");
  }

  const parts = normalized.split("/");
  const drive = parts[0]; // e.g. "D:"
  const rest = parts.slice(1).filter((seg) => seg.length > 0);

  for (const seg of rest) {
    if (seg === "." || seg === "..") {
      return "";
    }
  }

  if (rest.length === 0) {
    return `vscode://file/${drive}/`;
  }

  const encoded = rest.map((seg) => encodeURIComponent(seg)).join("/");
  return `vscode://file/${drive}/${encoded}`;
}

/**
 * Produces a safe `${contestId}${index}.cpp` filename strictly matching `^[A-Za-z0-9_-]+\.cpp$`.
 */
export function sanitizeProblemFilename(problem) {
  const rawContest =
    problem && problem.contestId != null
      ? String(problem.contestId).replace(/[^A-Za-z0-9_-]/g, "")
      : "";
  const rawIndex =
    problem && problem.index != null
      ? String(problem.index).trim().toUpperCase().replace(/[^A-Za-z0-9_-]/g, "")
      : "";

  let base = `${rawContest}${rawIndex}`;
  if (!base && problem && typeof problem.name === "string") {
    base = problem.name.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  }
  if (!base) {
    base = "solution";
  }

  return `${base}.cpp`;
}

/**
 * Builds the exact Competitive Companion JSON payload expected by CPH (`POST http://127.0.0.1:27121/`).
 * Works cleanly even when `parsedStatement` is null or partial.
 */
export function buildCphPayload(parsedStatement, problemMeta, options = {}) {
  const stmt = parsedStatement && typeof parsedStatement === "object" ? parsedStatement : null;
  const meta = problemMeta && typeof problemMeta === "object" ? problemMeta : null;

  const key = problemKey(meta) || (stmt?.key ? String(stmt.key) : "");
  const fallbackName =
    meta?.index && meta?.name
      ? `${String(meta.index).trim().toUpperCase()}. ${meta.name}`
      : meta?.name || key || "Codeforces Problem";

  const name =
    typeof stmt?.name === "string" && stmt.name.trim() ? stmt.name.trim() : fallbackName;
  const group =
    typeof stmt?.group === "string" && stmt.group.trim()
      ? stmt.group.trim()
      : "Codeforces - Problemset";
  const url =
    typeof stmt?.url === "string" && stmt.url.trim()
      ? stmt.url.trim()
      : problemUrl(meta);

  const rawTime = Number(stmt?.timeLimitMs ?? stmt?.timeLimit);
  const timeLimit =
    Number.isFinite(rawTime) && rawTime > 0 ? Math.round(rawTime) : 2000;

  const rawMemory = Number(stmt?.memoryLimitMb ?? stmt?.memoryLimit);
  const memoryLimit =
    Number.isFinite(rawMemory) && rawMemory > 0 ? Math.round(rawMemory) : 256;

  const rawSamples = Array.isArray(stmt?.samples)
    ? stmt.samples
    : Array.isArray(stmt?.tests)
    ? stmt.tests
    : [];

  const tests = rawSamples
    .filter((t) => t && typeof t === "object")
    .map((t) => ({
      input: _ensureTrailingNewline(t.input),
      output: _ensureTrailingNewline(t.output),
    }));

  const batchId =
    typeof options.batchId === "string" && options.batchId.trim()
      ? options.batchId.trim()
      : _generateBatchUuid();

  return {
    name,
    group,
    url,
    interactive: Boolean(stmt?.interactive),
    memoryLimit,
    timeLimit,
    tests,
    testType: "single",
    input: _normalizeIoSpec(stmt?.input, "stdin"),
    output: _normalizeIoSpec(stmt?.output, "stdout"),
    languages: {
      java: {
        mainClass: "Main",
        taskClass: _toJavaTaskClass(name),
      },
    },
    batch: {
      id: batchId,
      size: 1,
    },
  };
}

function _sleepAbortable(ms, signal) {
  if (signal?.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) {
        try {
          signal.removeEventListener("abort", onAbort);
        } catch {}
      }
      resolve();
    };
    const onAbort = () => finish();
    const timer = setTimeout(finish, Math.max(0, ms));
    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

function _createAttemptAbortControl(outerSignal, attemptTimeoutMs) {
  if (typeof AbortController !== "function") {
    return { signal: outerSignal, cleanup: () => {} };
  }
  const controller = new AbortController();
  const onOuterAbort = () => {
    try {
      controller.abort(outerSignal?.reason);
    } catch {}
  };

  if (outerSignal?.aborted) {
    onOuterAbort();
    return { signal: controller.signal, cleanup: () => {} };
  }

  if (outerSignal) {
    outerSignal.addEventListener("abort", onOuterAbort, { once: true });
  }

  let timer = null;
  if (Number.isFinite(attemptTimeoutMs) && attemptTimeoutMs > 0) {
    timer = setTimeout(() => {
      try {
        controller.abort(new Error(`CPH attempt timed out after ${attemptTimeoutMs}ms`));
      } catch {}
    }, attemptTimeoutMs);
  }

  const cleanup = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (outerSignal) {
      try {
        outerSignal.removeEventListener("abort", onOuterAbort);
      } catch {}
    }
  };

  return { signal: controller.signal, cleanup };
}

/**
 * Retries POSTing a Competitive Companion JSON payload to CPH on localhost until it succeeds, is aborted, or times out.
 */
export async function postToCphWithRetry(payload, options = {}) {
  const port = _normalizePort(options.port);
  const host =
    typeof options.host === "string" && options.host.trim()
      ? options.host.trim()
      : "127.0.0.1";
  const fetchFn = typeof options.fetchFn === "function" ? options.fetchFn : globalThis.fetch;
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && options.timeoutMs >= 0
      ? options.timeoutMs
      : CPH_DEFAULT_TIMEOUT_MS;
  const intervalMs =
    Number.isFinite(options.intervalMs) && options.intervalMs > 0
      ? options.intervalMs
      : CPH_DEFAULT_INTERVAL_MS;
  const attemptTimeoutMs =
    Number.isFinite(options.attemptTimeoutMs) && options.attemptTimeoutMs > 0
      ? options.attemptTimeoutMs
      : CPH_DEFAULT_ATTEMPT_TIMEOUT_MS;
  const signal = options.signal || null;
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : null;
  const customSleepFn = typeof options.sleepFn === "function" ? options.sleepFn : null;
  const nowFn = typeof options.nowFn === "function" ? options.nowFn : () => Date.now();

  if (typeof fetchFn !== "function") {
    return { ok: false, aborted: false, error: "fetch is not available", attempts: 0 };
  }

  if (signal?.aborted) {
    return { ok: false, aborted: true, attempts: 0 };
  }

  const endpoint = `http://${host}:${port}/`;
  const body = JSON.stringify(payload);
  const startMs = nowFn();
  let attempts = 0;
  let lastError = "";

  while (true) {
    if (signal?.aborted) {
      return { ok: false, aborted: true, attempts };
    }

    attempts += 1;
    const attemptControl = _createAttemptAbortControl(signal, attemptTimeoutMs);
    try {
      const res = await fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body,
        signal: attemptControl.signal,
      });

      if (signal?.aborted) {
        return { ok: false, aborted: true, attempts };
      }

      if (res && (res.ok || (res.status >= 200 && res.status < 300))) {
        return { ok: true, attempts, status: res.status ?? 200 };
      }
      lastError = `CPH returned HTTP ${res?.status ?? "unknown"}`;
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, aborted: true, attempts };
      }
      lastError = err?.message || String(err);
    } finally {
      attemptControl.cleanup();
    }

    const elapsedMs = Math.max(0, nowFn() - startMs);
    const remainingMs = Math.max(0, timeoutMs - elapsedMs);

    if (onProgress) {
      try {
        onProgress({ elapsedMs, remainingMs, attempts });
      } catch {}
    }

    if (remainingMs <= 0) {
      return {
        ok: false,
        aborted: false,
        error: lastError || "Timed out waiting for CPH",
        attempts,
      };
    }

    const waitMs = Math.min(intervalMs, remainingMs);
    if (customSleepFn) {
      await customSleepFn(waitMs, signal);
    } else {
      await _sleepAbortable(waitMs, signal);
    }

    if (signal?.aborted) {
      return { ok: false, aborted: true, attempts };
    }
  }
}

/**
 * Returns user template content (if non-empty) or a minimal C++20 starter for the IOUtils fallback.
 */
export function buildFallbackCppContent(problem, templateContent = "") {
  if (typeof templateContent === "string" && templateContent.trim().length > 0) {
    return templateContent;
  }

  const key = problemKey(problem);
  const title = problem?.name ? `${key ? `${key} - ` : ""}${problem.name}` : key || "Codeforces Problem";
  const ratingSuffix = Number.isFinite(problem?.rating) ? ` (${problem.rating})` : "";
  const url = problemUrl(problem);

  return [
    `// ${title}${ratingSuffix}`,
    `// ${url}`,
    "",
    "#include <bits/stdc++.h>",
    "using namespace std;",
    "",
    "int main() {",
    "    ios::sync_with_stdio(false);",
    "    cin.tie(nullptr);",
    "",
    "    ",
    "    return 0;",
    "}",
    "",
  ].join("\n");
}
