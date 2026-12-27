import test from "node:test";
import assert from "node:assert/strict";
import {
  CPH_DEFAULT_INTERVAL_MS,
  CPH_DEFAULT_PORT,
  CPH_DEFAULT_TIMEOUT_MS,
  buildCphPayload,
  buildFallbackCppContent,
  buildVscodeFileUri,
  postToCphWithRetry,
  sanitizeProblemFilename,
} from "../src/core/vscodeCph.mjs";

test("buildVscodeFileUri normalizes Windows paths, spaces, trailing slashes, and rejects invalid paths", () => {
  assert.equal(
    buildVscodeFileUri("D:\\Projekt\\Coding\\helloworld\\algorithm\\codeforces"),
    "vscode://file/D:/Projekt/Coding/helloworld/algorithm/codeforces"
  );

  // Trailing slashes, duplicate separators, and spaces
  assert.equal(
    buildVscodeFileUri("C:\\Users\\Alice\\My Problems\\CF #1\\"),
    "vscode://file/C:/Users/Alice/My%20Problems/CF%20%231"
  );

  // Forward slashes + lowercase drive + .cpp file
  assert.equal(
    buildVscodeFileUri("d:/code/1842C.cpp"),
    "vscode://file/d:/code/1842C.cpp"
  );

  // Drive root
  assert.equal(buildVscodeFileUri("D:\\"), "vscode://file/D:/");

  // Invalid / traversal / relative paths rejected
  assert.equal(buildVscodeFileUri(""), "");
  assert.equal(buildVscodeFileUri("relative/path/codeforces"), "");
  assert.equal(buildVscodeFileUri("/unix/path/codeforces"), "");
  assert.equal(buildVscodeFileUri("D:\\code\\..\\secret\\file.cpp"), "");
  assert.equal(buildVscodeFileUri("D:\\code\\bad\npath"), "");
});

test("sanitizeProblemFilename creates safe contestId+index .cpp names", () => {
  assert.equal(
    sanitizeProblemFilename({ contestId: 1842, index: "c", name: "Tenzing and Balls" }),
    "1842C.cpp"
  );
  assert.equal(
    sanitizeProblemFilename({ contestId: 1950, index: "D2" }),
    "1950D2.cpp"
  );

  // Strips traversal / unsafe characters
  const sanitized = sanitizeProblemFilename({
    contestId: "../1842",
    index: "C;rm -rf",
  });
  assert.match(sanitized, /^[A-Za-z0-9_-]+\.cpp$/);
  assert.equal(sanitized, "1842CRM-RF.cpp");

  // Fallback when metadata is missing
  assert.equal(sanitizeProblemFilename({ name: "My Problem!" }), "My_Problem.cpp");
  assert.equal(sanitizeProblemFilename(null), "solution.cpp");
});

test("buildCphPayload produces exact Competitive Companion schema for normal, interactive, file IO, and null fallback", () => {
  const meta = {
    contestId: 954,
    index: "G",
    name: "Castle Defense",
    rating: 2000,
  };

  // Full parsed statement
  const payload = buildCphPayload(
    {
      name: "G. Castle Defense",
      group: "Codeforces - Educational Codeforces Round 40",
      url: "https://codeforces.com/problemset/problem/954/G",
      interactive: false,
      timeLimitMs: 1500,
      memoryLimitMb: 256,
      input: { type: "stdin" },
      output: { type: "stdout" },
      samples: [
        { input: "3 2\n1 2 3", output: "3\n" },
        { input: "5 1\r\n1 2 3 4 5", output: "6" },
      ],
    },
    meta,
    { batchId: "123e4567-e89b-12d3-a456-426614174000" }
  );

  assert.deepEqual(payload, {
    name: "G. Castle Defense",
    group: "Codeforces - Educational Codeforces Round 40",
    url: "https://codeforces.com/problemset/problem/954/G",
    interactive: false,
    memoryLimit: 256,
    timeLimit: 1500,
    tests: [
      { input: "3 2\n1 2 3\n", output: "3\n" },
      { input: "5 1\n1 2 3 4 5\n", output: "6\n" },
    ],
    testType: "single",
    input: { type: "stdin" },
    output: { type: "stdout" },
    languages: {
      java: {
        mainClass: "Main",
        taskClass: "GCastleDefense",
      },
    },
    batch: {
      id: "123e4567-e89b-12d3-a456-426614174000",
      size: 1,
    },
  });

  // Interactive + file I/O
  const fileIoPayload = buildCphPayload(
    {
      name: "A. Interactive File",
      interactive: true,
      input: { type: "file", fileName: "input.txt" },
      output: { type: "file", fileName: "output.txt" },
      samples: [],
    },
    { contestId: 1200, index: "A", name: "Interactive File" }
  );
  assert.equal(fileIoPayload.interactive, true);
  assert.deepEqual(fileIoPayload.input, { type: "file", fileName: "input.txt" });
  assert.deepEqual(fileIoPayload.output, { type: "file", fileName: "output.txt" });
  assert.equal(fileIoPayload.batch.size, 1);
  assert.ok(fileIoPayload.batch.id.length > 0);

  // Null / partial statement fallback
  const fallback = buildCphPayload(null, meta);
  assert.equal(fallback.name, "G. Castle Defense");
  assert.equal(fallback.group, "Codeforces - Problemset");
  assert.equal(fallback.url, "https://codeforces.com/problemset/problem/954/G");
  assert.equal(fallback.timeLimit, 2000);
  assert.equal(fallback.memoryLimit, 256);
  assert.equal(fallback.interactive, false);
  assert.deepEqual(fallback.tests, []);
  assert.equal(fallback.testType, "single");
  assert.deepEqual(fallback.input, { type: "stdin" });
  assert.deepEqual(fallback.output, { type: "stdout" });
});

test("postToCphWithRetry retries connection refused until CPH comes up", async () => {
  let now = 1000;
  let calls = 0;
  const seenRequests = [];

  const mockFetch = async (url, init) => {
    calls += 1;
    seenRequests.push({ url, init });
    if (calls < 3) {
      throw new TypeError("fetch failed: ECONNREFUSED");
    }
    return { ok: true, status: 200 };
  };

  const mockSleep = async (ms) => {
    now += ms;
  };

  const payload = buildCphPayload(null, { contestId: 1842, index: "C", name: "Test" });
  const res = await postToCphWithRetry(payload, {
    port: CPH_DEFAULT_PORT,
    fetchFn: mockFetch,
    sleepFn: mockSleep,
    nowFn: () => now,
    timeoutMs: 3000,
    intervalMs: 500,
  });

  assert.equal(res.ok, true);
  assert.equal(res.attempts, 3);
  assert.equal(seenRequests[0].url, "http://127.0.0.1:27121/");
  assert.equal(seenRequests[0].init.method, "POST");
  assert.equal(seenRequests[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(seenRequests[0].init.body), payload);
});

test("postToCphWithRetry returns failure cleanly on timeout", async () => {
  let now = 0;
  const mockFetch = async () => {
    throw new TypeError("ECONNREFUSED");
  };
  const mockSleep = async (ms) => {
    now += ms;
  };

  const res = await postToCphWithRetry(
    { name: "Test" },
    {
      port: 27121,
      fetchFn: mockFetch,
      sleepFn: mockSleep,
      nowFn: () => now,
      timeoutMs: 1200,
      intervalMs: 500,
    }
  );

  assert.equal(res.ok, false);
  assert.equal(res.attempts, 4); // t=0, t=500, t=1000, t=1200
  assert.match(res.error, /ECONNREFUSED/);
});

test("buildFallbackCppContent uses custom template when provided, else C++20 starter", () => {
  const problem = {
    contestId: 1842,
    index: "C",
    name: "Tenzing and Balls",
    rating: 1500,
  };

  const custom = "// custom template\nint main() {}\n";
  assert.equal(buildFallbackCppContent(problem, custom), custom);

  const starter = buildFallbackCppContent(problem, "   ");
  assert.match(starter, /\/\/ 1842C - Tenzing and Balls \(1500\)/);
  assert.match(starter, /https:\/\/codeforces\.com\/problemset\/problem\/1842\/C/);
  assert.match(starter, /#include <bits\/stdc\+\+\.h>/);
});

test("postToCphWithRetry uses 45s cold-start defaults and reports onProgress", async () => {
  assert.equal(CPH_DEFAULT_TIMEOUT_MS, 45000);
  assert.equal(CPH_DEFAULT_INTERVAL_MS, 750);

  let now = 1000;
  let calls = 0;
  const progressEvents = [];

  const mockFetch = async (_url, init) => {
    calls += 1;
    assert.ok(init.signal instanceof AbortSignal);
    if (calls < 3) {
      throw new TypeError("ECONNREFUSED");
    }
    return { ok: true, status: 200 };
  };

  const mockSleep = async (ms) => {
    now += ms;
  };

  const res = await postToCphWithRetry(
    { name: "Cold Start" },
    {
      fetchFn: mockFetch,
      sleepFn: mockSleep,
      nowFn: () => now,
      timeoutMs: 3000,
      intervalMs: 750,
      onProgress: (info) => progressEvents.push(info),
    }
  );

  assert.equal(res.ok, true);
  assert.equal(res.attempts, 3);
  assert.deepEqual(progressEvents, [
    { elapsedMs: 0, remainingMs: 3000, attempts: 1 },
    { elapsedMs: 750, remainingMs: 2250, attempts: 2 },
  ]);
});

test("postToCphWithRetry respects AbortSignal before first attempt and mid-sleep", async () => {
  // 1. Pre-aborted signal -> 0 attempts
  const preAborted = new AbortController();
  preAborted.abort();
  let fetchCalled = false;
  const preRes = await postToCphWithRetry(
    { name: "Pre-aborted" },
    {
      signal: preAborted.signal,
      fetchFn: async () => {
        fetchCalled = true;
        return { ok: true, status: 200 };
      },
    }
  );
  assert.equal(fetchCalled, false);
  assert.deepEqual(preRes, { ok: false, aborted: true, attempts: 0 });

  // 2. Abort mid-sleep using real default abortable sleep (must resolve immediately, not wait 10s)
  const controller = new AbortController();
  const startWallMs = Date.now();
  const midRes = await postToCphWithRetry(
    { name: "Mid-sleep abort" },
    {
      signal: controller.signal,
      timeoutMs: 45000,
      intervalMs: 10000,
      fetchFn: async () => {
        setTimeout(() => controller.abort(), 20);
        throw new TypeError("ECONNREFUSED");
      },
    }
  );
  const elapsedWallMs = Date.now() - startWallMs;

  assert.deepEqual(midRes, { ok: false, aborted: true, attempts: 1 });
  assert.ok(elapsedWallMs < 1000, `Expected immediate abort, took ${elapsedWallMs}ms`);
});
