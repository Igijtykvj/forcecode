/**
 * Zero-dependency bundler for Forcecode Sine Mod.
 * Concatenates modular src/ files in dependency order into a single self-contained forcecode.uc.mjs.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const isDebugBuild = process.argv.includes("--debug");

const MODULE_ORDER = [
  "src/core/urlMatcher.mjs",
  "src/core/codeforces.mjs",
  "src/core/texToMathml.mjs",
  "src/core/problemParser.mjs",
  "src/core/vscodeCph.mjs",
  "src/core/dailyProblem.mjs",
  "src/core/heatMeter.mjs",
  "src/chrome/runtime.mjs",
];

function transformModule(source) {
  // Remove local ES import statements (single-line and multi-line)
  let out = source.replace(/^import\s+[\s\S]*?\s+from\s+["']\.[^"']+["'];?\s*\r?\n/gm, "");
  // Strip leading export keywords while keeping declarations intact
  out = out.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "");
  return out.trim();
}

const chunks = MODULE_ORDER.map((relPath) => {
  const absPath = path.join(rootDir, relPath);
  const raw = fs.readFileSync(absPath, "utf8");
  const body = transformModule(raw);
  return `  // --- ${relPath} ---\n${body
    .split(/\r?\n/)
    .map((line) => (line ? `  ${line}` : ""))
    .join("\n")}`;
});

const modeLabel = isDebugBuild ? "DEBUG" : "PROD";
const bundle = `// GENERATED FILE [${modeLabel}] — Do not edit directly. Edit files in src/ and run "npm run build" or "npm run build:debug".
// Forcecode Sine Mod for Zen Browser / Firefox

(function ForcecodeSineMod() {
  "use strict";

  const __FORCECODE_DEBUG_BUILD__ = ${isDebugBuild};

${chunks.join("\n\n")}
})();
`;

const outPath = path.join(rootDir, "forcecode.uc.mjs");
fs.writeFileSync(outPath, bundle, "utf8");
console.log(`Built ${path.relative(rootDir, outPath)} [${modeLabel}] (${bundle.length} bytes)`);
