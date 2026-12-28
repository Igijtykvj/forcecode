# core

## Overview
Platform-independent domain logic for Forcecode with zero external npm dependencies. Implements URL classification and blocking rules (`urlMatcher.mjs`), Codeforces API access and problem selection (`codeforces.mjs`), Daily Problem rollover and streak tracking (`dailyProblem.mjs`), Heat Meter v2 behavioral scoring and Hard Focus Lock state transitions (`heatMeter.mjs`), safe Codeforces problem statement HTML parsing (`problemParser.mjs`), TeX-to-MathML AST conversion (`texToMathml.mjs`), and VS Code / Competitive Programming Helper (CPH) payload construction and retry delivery (`vscodeCph.mjs`).

## Interface
- **URL Matching (`urlMatcher.mjs`)**:
  - `[urlMatcher.mjs:normalizeDomain]` `(raw) -> string`
  - `[urlMatcher.mjs:parseAllowlist]` `(raw) -> string[]`
  - `[urlMatcher.mjs:hostMatchesDomain]` `(hostname, domain) -> boolean`
  - `[urlMatcher.mjs:classifyUrl]` `(rawUrl, options = {}) -> { kind, platform, feedType, multiplier, hostname, highHook? }`
  - `[urlMatcher.mjs:isUrlBlocked]` `(urlMatch, mode, options = {}) -> boolean`
- **Codeforces API (`codeforces.mjs`)**:
  - Constants: `[codeforces.mjs:CF_API_BASE]` (`"https://codeforces.com/api"`), `[codeforces.mjs:CF_CACHE_TTL_MS]` (`604800000`), `[codeforces.mjs:CF_MIN_VERIFY_INTERVAL_MS]` (`5000`), `[codeforces.mjs:CF_REQUEST_TIMEOUT_MS]` (`10000`).
  - `[codeforces.mjs:problemKey]` `(problem) -> string`, `[codeforces.mjs:problemUrl]` `(problem) -> string`.
  - `[codeforces.mjs:fetchProblemset]` `async (fetchFn = globalThis.fetch) -> Array<{ contestId, index, name, rating, tags }>`.
  - `[codeforces.mjs:fetchSolvedSet]` `async (handle, fetchFn = globalThis.fetch, count = 2000) -> Set<string>`.
  - `[codeforces.mjs:pickProblem]` `(problems, solvedSet, options = {}) -> problem | null`.
  - `[codeforces.mjs:verifySubmission]` `async (handle, targetProblem, minTimestampSec, fetchFn = globalThis.fetch, options = {}) -> { ok, rateLimited, message, retryAfterMs?, submissionId?, creationTimeSeconds?, latestVerdict? }`.
- **Daily Problem (`dailyProblem.mjs`)**:
  - Constant: `[dailyProblem.mjs:MAX_REROLLS]` (`1`).
  - `[dailyProblem.mjs:getLocalDateKey]`, `[dailyProblem.mjs:getPreviousLocalDateKey]`, `[dailyProblem.mjs:getStartOfLocalDaySec]`.
  - `[dailyProblem.mjs:createInitialDailyState]`, `[dailyProblem.mjs:ensureDailyRollover]`, `[dailyProblem.mjs:markDailyCompleted]`, `[dailyProblem.mjs:canReroll]`, `[dailyProblem.mjs:applyReroll]`.
- **Heat Meter v2 & Hard Focus Lock (`heatMeter.mjs`)**:
  - Constants: `[heatMeter.mjs:EMERGENCY_PHRASE]`, `[heatMeter.mjs:EMERGENCY_WAIT_SECONDS]` (`60`), `[heatMeter.mjs:EMERGENCY_PAUSE_MS]` (`900000`), `[heatMeter.mjs:HEAT_RATES]` (`{ reading: 0.35, quickRest: 0.7, scrolling: 1.0, trance: 1.35, reels: 2.2, flicking: 3.0 }`), `[heatMeter.mjs:DEFAULT_CONFIG]`.
  - `[heatMeter.mjs:normalizeConfig]`, `[heatMeter.mjs:createInitialState]`, `[heatMeter.mjs:getEffectiveMode]`, `[heatMeter.mjs:getHeatZone]`, `[heatMeter.mjs:getEscalatedLockRatingRange]`, `[heatMeter.mjs:estimateSecondsToLock]`, `[heatMeter.mjs:computeBehaviorProfile]`, `[heatMeter.mjs:getRecheckSpikeForVisitCount]`, `[heatMeter.mjs:tickState]`, `[heatMeter.mjs:completeLock]`, `[heatMeter.mjs:applyLockReroll]`, `[heatMeter.mjs:startEmergencyPause]`.
- **Problem Statement Parser (`problemParser.mjs`)**:
  - `[problemParser.mjs:isCloudflareChallenge]` `(html, status = 200, cfMitigatedHeader = "") -> boolean`.
  - `[problemParser.mjs:parseProblemStatement]` `(html, problemMeta = {}) -> { key, contestId, index, name, group, url, timeLimitMs, memoryLimitMb, interactive, input, output, samples, sections } | null`.
  - `[problemParser.mjs:fetchProblemStatement]` `async (problem, fetchFn = globalThis.fetch, options = {}) -> Promise<{ ok, cloudflare, status?, rateLimited?, statement?, error? }>`.
- **TeX to MathML (`texToMathml.mjs`)**:
  - `[texToMathml.mjs:texToMathml]` `(tex, options = {}) -> { ns: "mathml", tag: "math", attrs: { display: "block" | "inline" }, children: Array }`.
- **VS Code & CPH Integration (`vscodeCph.mjs`)**:
  - Constants: `[vscodeCph.mjs:CPH_DEFAULT_PORT]` (`27121`), `[vscodeCph.mjs:CPH_DEFAULT_TIMEOUT_MS]` (`45000`), `[vscodeCph.mjs:CPH_DEFAULT_INTERVAL_MS]` (`750`), `[vscodeCph.mjs:CPH_DEFAULT_ATTEMPT_TIMEOUT_MS]` (`1500`).
  - `[vscodeCph.mjs:buildVscodeFileUri]`, `[vscodeCph.mjs:sanitizeProblemFilename]`, `[vscodeCph.mjs:buildCphPayload]`, `[vscodeCph.mjs:postToCphWithRetry]`, `[vscodeCph.mjs:buildFallbackCppContent]`.

## Invariants
- `[urlMatcher.mjs:classifyUrl]` Evaluates `ALWAYS_ALLOWED_DOMAINS` (`codeforces.com`) before `SOCIAL_PLATFORMS` (`x.com`, `twitter.com`, `facebook.com`, `instagram.com`, `threads.net`, `threads.com`), and `SOCIAL_PLATFORMS` before custom allowlists; classifies `about:preferences*` and `about:addons*` as `"settings"`; exempts platform `dmPrefixes` as `"dm"` unless `options.exemptDMs === false`; flags `reelPrefixes` as `feedType: "reel"` (`multiplier: 2.2`) unless `options.reelsMultiplier === false`.
- `[urlMatcher.mjs:isUrlBlocked]` Never blocks in `"setup"` or `"active"`; blocks only `kind === "feed"` in `"daily_gate"` and `"emergency_pause"`; in `"hard_focus_lock"` allows only `"codeforces"`, `"allowlisted"`, and `"settings"` (when `!options.guardSettings`).
- `[codeforces.mjs:fetchProblemset]` / `[codeforces.mjs:pickProblem]` Exclude problems missing `contestId`, `index`, or finite `rating`, and exclude problems tagged `"*special"`; `pickProblem` excludes `solvedSet` and `options.excludeKeys`, expanding bounds once to `[max(800, low - 100), min(3500, high + 100)]` if the initial range is empty.
- `[codeforces.mjs:verifySubmission]` Enforces minimum interval `CF_MIN_VERIFY_INTERVAL_MS` (`5000ms`) via `lastCheckAtMs`; inspects only the latest 20 submissions matching `targetKey` with `creationTimeSeconds >= minTimestampSec` and `verdict === "OK"`.
- `[dailyProblem.mjs:ensureDailyRollover]` / `[dailyProblem.mjs:markDailyCompleted]` / `[dailyProblem.mjs:applyReroll]` Preserve `currentStreak` only when `lastCompletedDate` is today or yesterday; `markDailyCompleted` is idempotent for the same local day and maintains `bestStreak >= currentStreak`; `applyReroll` throws `Error("No rerolls remaining")` when `rerollsUsed >= MAX_REROLLS`.
- `[heatMeter.mjs:getEffectiveMode]` Mode precedence is strictly `"setup"` > `"emergency_pause"` > `"hard_focus_lock"` > `"daily_gate"` > `"active"`.
- `[heatMeter.mjs:normalizeConfig]` Clamps rating bounds to `[800, 3500]` (`min <= max`), `maxMinutes` to `[0.25, 180]`, `idleSeconds` to `[5, 600]`, `cooldownDelaySeconds` to `[0, 600]`, `cooldownRateFactor` to `[0.1, 5]`, `recheckCommitSeconds` to `[1, 120]`, and `recheckCommitScrollPx` to `[100, 10000]`.
- `[heatMeter.mjs:tickState]` Clamps `heat` to `[0, 100]`, caps active `deltaSec` to `Math.min(deltaSec, 5)`, accrues heat/re-check dwell only when `mode === "active"`, `windowFocused`, `!windowHidden`, `idleTimeMs < idleSeconds * 1000`, and `urlMatch.kind === "feed"`, triggers `lock.active = true` at `heat >= 100`, and resets momentum / drains heat only after `inactiveSeconds >= cooldownDelaySeconds`.
- `[heatMeter.mjs:startEmergencyPause]` Requires `state.lock?.active`, `Number(waitedSeconds) >= minWaitSeconds` (default `60`), and trimmed `typedPhrase === EMERGENCY_PHRASE`.
- `[problemParser.mjs:cfSanitizeNode]` / `[problemParser.mjs:cfResolveHttpsUrl]` Emits only allowlisted XHTML tags (`CF_ALLOWED_TAGS`) and MathML AST nodes; strips `script`/`style`/`iframe`/`object`/`embed`/`svg`/`form`/`input`/`button`; accepts only `https:` URLs resolved against `CF_ORIGIN`; enforces `referrerpolicy="no-referrer"` on `img` and `rel="noopener noreferrer"` on links; disables math splitting inside `pre`/`code`.
- `[texToMathml.mjs:texToMathml]` Never throws on malformed TeX; falls back to `<math><mtext class="fc-tex-fallback">...</mtext></math>` and tags every AST node with `ns: "mathml"`.
- `[vscodeCph.mjs:buildVscodeFileUri]` / `[vscodeCph.mjs:sanitizeProblemFilename]` Rejects non-Windows-drive paths, control characters, and `.`/`..` segments; forces filenames to match `^[A-Za-z0-9_-]+\.cpp$`.
- `[vscodeCph.mjs:postToCphWithRetry]` Clamps port to `[1, 65535]` (default `27121`), defaults host to `"127.0.0.1"`, honors `options.signal.aborted`, and treats HTTP 2xx as success.

## Side Effects
- `[codeforces.mjs:fetchProblemset]` / `[codeforces.mjs:fetchSolvedSet]` / `[codeforces.mjs:verifySubmission]` Perform outbound HTTP GET requests to `https://codeforces.com/api/...` via `fetchFn` with `cache: "no-store"` and timeout timers (`AbortSignal.timeout` or `setTimeout`/`clearTimeout`).
- `[problemParser.mjs:fetchProblemStatement]` Performs outbound HTTP GET request to Codeforces problem URLs via `fetchFn` with `credentials: "include"`, `cache: "no-store"`, and timeout signal.
- `[vscodeCph.mjs:postToCphWithRetry]` Performs repeated outbound HTTP POST requests to `http://${host}:${port}/`, schedules `setTimeout` timers, attaches/detaches `AbortSignal` listeners, and invokes optional `onProgress`/`sleepFn` callbacks.
- `[vscodeCph.mjs:_generateBatchUuid]` Reads randomness from `globalThis.crypto.randomUUID()` (or `Math.random()` fallback) when `buildCphPayload` is called without `options.batchId`.

## Verification
- Run: `npm test`
