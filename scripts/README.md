# scripts

## Overview
Build tooling for Forcecode. Contains a single zero-dependency Node.js bundler (`build.mjs`) that concatenates the `src/` ES modules in fixed dependency order into the standalone Sine-compatible script `forcecode.uc.mjs` in the repository root.

## Interface
- `[build.mjs:isDebugBuild]` CLI entrypoint (`node scripts/build.mjs` / `node scripts/build.mjs --debug`, no ES exports); checks `process.argv.includes("--debug")` to toggle `DEBUG` vs `PROD` output and inject `const __FORCECODE_DEBUG_BUILD__ = true|false`.
- `[package.json:scripts.build]` Runs `node scripts/build.mjs` (production bundle).
- `[package.json:scripts.build:debug]` Runs `node scripts/build.mjs --debug` (debug bundle).
- `[package.json:scripts.check]` Runs `node --check forcecode.uc.mjs` (syntax validation of the built bundle).

## Invariants
- `[build.mjs:MODULE_ORDER]` Source files are strictly concatenated in fixed dependency order: `src/core/urlMatcher.mjs`, `src/core/codeforces.mjs`, `src/core/texToMathml.mjs`, `src/core/problemParser.mjs`, `src/core/vscodeCph.mjs`, `src/core/dailyProblem.mjs`, `src/core/heatMeter.mjs`, `src/chrome/runtime.mjs`.
- `[build.mjs:transformModule]` Strips only relative ES `import` statements (`from ".*"`) and leading `export` keywords before `async function`, `function`, `const`, `let`, `var`, or `class` declarations; all bundled modules share one IIFE scope and therefore must not have colliding top-level symbol names.
- `[build.mjs:bundle]` Always wraps output in `(function ForcecodeSineMod() { "use strict"; const __FORCECODE_DEBUG_BUILD__ = <boolean>; ... })();` with a generated `[DEBUG]` or `[PROD]` header.
- `[package.json:engines]` Requires Node.js `>=20.0.0` with ESM enabled (`[package.json:type]` = `"module"`).

## Side Effects
- `[build.mjs:chunks]` Synchronously reads all 8 UTF-8 source files listed in `MODULE_ORDER` via `fs.readFileSync`.
- `[build.mjs:outPath]` Synchronously writes/overwrites `forcecode.uc.mjs` in the repository root via `fs.writeFileSync`.
- `[build.mjs:console.log]` Logs the relative output path, build mode label (`DEBUG`/`PROD`), and byte length to stdout.

## Verification
- Run: `npm run build && npm run check && npm test`
