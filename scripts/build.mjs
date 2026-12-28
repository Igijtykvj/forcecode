/**
 * Zero-dependency bundler for Forcecode Sine Mod.
 * Concatenates modular src/ files in dependency order and inlines frame scripts as data: URIs
 * into a self-contained forcecode.uc.mjs, then emits a clean 4-file runtime package in dist/.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");
export const DIST_DIR = path.join(ROOT_DIR, "dist");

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

const RUNTIME_ASSETS = ["theme.json", "chrome.css", "preferences.json"];

function transformModule(source) {
  // Remove local ES import statements (single-line and multi-line)
  let out = source.replace(/^import\s+[\s\S]*?\s+from\s+["']\.[^"']+["'];?\s*\r?\n/gm, "");
  // Strip leading export keywords while keeping declarations intact
  out = out.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "");
  return out.trim();
}

function buildInlineFrameScriptUri(relPath, sourceName) {
  const absPath = path.join(ROOT_DIR, relPath);
  const raw = fs.readFileSync(absPath, "utf8").trimEnd();
  const annotated = `${raw}\n//# sourceURL=${sourceName}\n`;
  return `data:application/javascript;charset=utf-8,${encodeURIComponent(annotated)}`;
}

export function buildForcecode({ debug = false, silent = false } = {}) {
  const telemetryFrameUri = buildInlineFrameScriptUri(
    "telemetry-frame.js",
    "forcecode-telemetry-frame.js"
  );
  const cfCaptureFrameUri = buildInlineFrameScriptUri(
    "cf-capture-frame.js",
    "forcecode-cf-capture-frame.js"
  );

  const chunks = MODULE_ORDER.map((relPath) => {
    const absPath = path.join(ROOT_DIR, relPath);
    const raw = fs.readFileSync(absPath, "utf8");
    const body = transformModule(raw);
    return `  // --- ${relPath} ---\n${body
      .split(/\r?\n/)
      .map((line) => (line ? `  ${line}` : ""))
      .join("\n")}`;
  });

  const modeLabel = debug ? "DEBUG" : "PROD";
  const bundle = `// GENERATED FILE [${modeLabel}] — Do not edit directly. Edit files in src/ and run "npm run build" or "npm run build:debug".
// Forcecode Sine Mod for Zen Browser / Firefox

(function ForcecodeSineMod() {
  "use strict";

  const __FORCECODE_DEBUG_BUILD__ = ${debug};
  const __FORCECODE_TELEMETRY_FRAME_URI__ = ${JSON.stringify(telemetryFrameUri)};
  const __FORCECODE_CF_CAPTURE_FRAME_URI__ = ${JSON.stringify(cfCaptureFrameUri)};

${chunks.join("\n\n")}
})();
`;

  const rootOutPath = path.join(ROOT_DIR, "forcecode.uc.mjs");
  fs.writeFileSync(rootOutPath, bundle, "utf8");

  // Emit clean 4-file runtime package in dist/
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const distOutPath = path.join(DIST_DIR, "forcecode.uc.mjs");
  fs.writeFileSync(distOutPath, bundle, "utf8");
  for (const asset of RUNTIME_ASSETS) {
    fs.copyFileSync(path.join(ROOT_DIR, asset), path.join(DIST_DIR, asset));
  }

  const byteLen = Buffer.byteLength(bundle, "utf8");
  if (!silent) {
    console.log(
      `Built ${path.relative(ROOT_DIR, rootOutPath)} + dist/ [${modeLabel}] (${byteLen} bytes)`
    );
  }
  return { rootOutPath, distDir: DIST_DIR, distOutPath, modeLabel, byteLen };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const isDebugBuild = process.argv.includes("--debug");
  buildForcecode({ debug: isDebugBuild });
}
