/**
 * Windows Zen Browser local installer CLI for Forcecode (Sine mod).
 *
 * Usage:
 *   node scripts/install.mjs [install] [--debug] [--profile <name|path>] [--force]
 *   node scripts/install.mjs uninstall [--profile <name|path>] [--force]
 *   node scripts/install.mjs status [--profile <name|path>]
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DIST_DIR, ROOT_DIR, buildForcecode } from "./build.mjs";

const MOD_ID = "forcecode";

/**
 * Parse a Firefox/Zen profiles.ini file into structured install defaults and profiles.
 */
export function parseProfilesIni(iniText, zenBaseDir) {
  const sections = [];
  let current = null;

  for (const rawLine of String(iniText || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith(";") || line.startsWith("#")) continue;
    const secMatch = line.match(/^\[(.+)\]$/);
    if (secMatch) {
      current = { name: secMatch[1], values: {} };
      sections.push(current);
      continue;
    }
    if (!current) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    current.values[key] = val;
  }

  const installDefaults = [];
  const profiles = [];

  for (const sec of sections) {
    if (/^Install/i.test(sec.name) && sec.values.Default) {
      installDefaults.push(sec.values.Default);
    } else if (/^Profile\d+$/i.test(sec.name) && sec.values.Path) {
      const isRelative = sec.values.IsRelative !== "0";
      const normalizedRel = sec.values.Path.replace(/\//g, path.sep);
      const absPath = isRelative ? path.resolve(zenBaseDir, normalizedRel) : path.resolve(normalizedRel);
      profiles.push({
        section: sec.name,
        name: sec.values.Name || path.basename(absPath),
        rawPath: sec.values.Path,
        path: absPath,
        isDefault: sec.values.Default === "1",
      });
    }
  }

  return { installDefaults, profiles };
}

/**
 * Resolve which Zen profile to target.
 */
export function resolveZenProfile({ profileArg, zenBaseDir, existsSync = fs.existsSync, readFileSync = fs.readFileSync } = {}) {
  if (profileArg && existsSync(profileArg)) {
    const resolved = path.resolve(profileArg);
    return { name: path.basename(resolved), path: resolved, source: "explicit-path" };
  }

  const baseDir =
    zenBaseDir ||
    (process.env.APPDATA ? path.join(process.env.APPDATA, "zen") : null);

  if (!baseDir) {
    throw new Error("Could not determine %APPDATA%\\zen directory. Pass --profile <path> explicitly.");
  }

  const iniPath = path.join(baseDir, "profiles.ini");
  if (!existsSync(iniPath)) {
    throw new Error(`Zen profiles.ini not found at ${iniPath}. Pass --profile <path> explicitly.`);
  }

  const iniText = readFileSync(iniPath, "utf8");
  const { installDefaults, profiles } = parseProfilesIni(iniText, baseDir);

  if (profiles.length === 0) {
    throw new Error(`No profiles found in ${iniPath}. Pass --profile <path> explicitly.`);
  }

  if (profileArg) {
    const needle = profileArg.toLowerCase();
    const match = profiles.find(
      (p) =>
        p.name.toLowerCase() === needle ||
        path.basename(p.path).toLowerCase() === needle ||
        p.rawPath.toLowerCase() === needle
    );
    if (!match) {
      const available = profiles.map((p) => `  - ${p.name} (${p.path})`).join("\n");
      throw new Error(`Profile "${profileArg}" not found.\nAvailable Zen profiles:\n${available}`);
    }
    return { ...match, source: "profile-arg" };
  }

  // 1. Prefer [Install*] Default path
  for (const defRaw of installDefaults) {
    const defAbs = path.resolve(baseDir, defRaw.replace(/\//g, path.sep));
    const matched = profiles.find(
      (p) => p.rawPath.toLowerCase() === defRaw.toLowerCase() || p.path.toLowerCase() === defAbs.toLowerCase()
    );
    if (matched) return { ...matched, source: "install-default" };
    if (existsSync(defAbs)) {
      return { name: path.basename(defAbs), path: defAbs, source: "install-default" };
    }
  }

  // 2. Fall back to [Profile*] Default=1
  const defaultFlagged = profiles.find((p) => p.isDefault);
  if (defaultFlagged) return { ...defaultFlagged, source: "profile-default" };

  // 3. Single profile fallback
  if (profiles.length === 1) return { ...profiles[0], source: "single-profile" };

  const available = profiles.map((p) => `  - ${p.name} (${p.path})`).join("\n");
  throw new Error(
    `Multiple Zen profiles found and no default could be determined. Re-run with --profile <name|path>:\n${available}`
  );
}

/**
 * Inspect prefs.js / user.js for sine.allow-unsafe-js.
 * Returns "true" | "false" | "unset".
 */
export function checkAllowUnsafeJs(profileDir) {
  let state = "unset";
  for (const fileName of ["prefs.js", "user.js"]) {
    const filePath = path.join(profileDir, fileName);
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, "utf8");
    const matches = [...text.matchAll(/user_pref\(\s*["']sine\.allow-unsafe-js["']\s*,\s*(true|false)\s*\)/g)];
    if (matches.length > 0) {
      state = matches[matches.length - 1][1];
    }
  }
  return state;
}

/**
 * Build the mods.json registration entry from theme.json while preserving existing enabled state.
 */
export function buildModsJsonEntry(themeManifest, existingEntry = null) {
  return {
    ...themeManifest,
    enabled: typeof existingEntry?.enabled === "boolean" ? existingEntry.enabled : true,
    origin: "local",
    "no-updates": true,
  };
}

/**
 * Safely register/update forcecode inside <profile>/chrome/sine-mods/mods.json.
 */
export function registerInModsJson(modsJsonPath, themeManifest) {
  let mods = {};
  let backedUp = false;

  if (fs.existsSync(modsJsonPath)) {
    const raw = fs.readFileSync(modsJsonPath, "utf8");
    fs.writeFileSync(`${modsJsonPath}.bak`, raw, "utf8");
    backedUp = true;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        mods = parsed;
      }
    } catch (err) {
      throw new Error(
        `Existing mods.json at ${modsJsonPath} is not valid JSON (${err.message}). Backup saved to ${modsJsonPath}.bak.`
      );
    }
  }

  const existing = mods[MOD_ID] || null;
  mods[MOD_ID] = buildModsJsonEntry(themeManifest, existing);

  const tmpPath = `${modsJsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(mods, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, modsJsonPath);

  return { backedUp, updated: Boolean(existing), entry: mods[MOD_ID] };
}

/**
 * Safely remove forcecode from <profile>/chrome/sine-mods/mods.json.
 */
export function unregisterFromModsJson(modsJsonPath) {
  if (!fs.existsSync(modsJsonPath)) {
    return { existed: false, removed: false };
  }
  const raw = fs.readFileSync(modsJsonPath, "utf8");
  let mods;
  try {
    mods = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Could not parse ${modsJsonPath}: ${err.message}`);
  }
  if (!mods || typeof mods !== "object" || !(MOD_ID in mods)) {
    return { existed: true, removed: false };
  }
  fs.writeFileSync(`${modsJsonPath}.bak`, raw, "utf8");
  delete mods[MOD_ID];
  const tmpPath = `${modsJsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(mods, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, modsJsonPath);
  return { existed: true, removed: true };
}

function isZenRunning() {
  if (process.platform !== "win32") return false;
  try {
    const out = execFileSync("tasklist", ["/FI", "IMAGENAME eq zen.exe", "/NH"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return /zen\.exe/i.test(out);
  } catch {
    return false;
  }
}

function inspectLink(targetPath) {
  try {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      const resolvedTarget = path.resolve(path.dirname(targetPath), fs.readlinkSync(targetPath));
      return { kind: "symlink", target: resolvedTarget };
    }
    if (stat.isDirectory()) {
      return { kind: "directory", target: null };
    }
    return { kind: "file", target: null };
  } catch {
    return { kind: "missing", target: null };
  }
}

function readBundleMode(bundlePath) {
  if (!fs.existsSync(bundlePath)) return "MISSING";
  const head = fs.readFileSync(bundlePath, "utf8").slice(0, 200);
  if (head.includes("[DEBUG]")) return "DEBUG";
  if (head.includes("[PROD]")) return "PROD";
  return "UNKNOWN";
}

function parseCliArgs(argv) {
  let command = "install";
  let debug = false;
  let force = false;
  let profileArg = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "install" || arg === "uninstall" || arg === "status") {
      command = arg;
    } else if (arg === "--debug") {
      debug = true;
    } else if (arg === "--force") {
      force = true;
    } else if (arg === "--profile") {
      profileArg = argv[++i] || null;
    } else if (arg.startsWith("--profile=")) {
      profileArg = arg.slice("--profile=".length);
    } else if (arg === "-h" || arg === "--help") {
      command = "help";
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { command, debug, force, profileArg };
}

function printHelp() {
  console.log(`Forcecode Zen Browser Local Installer (Windows)

Usage:
  npm run install:zen              Build PROD -> dist/, link junction, register in mods.json
  npm run install:zen:debug        Same as above with DEBUG build
  npm run uninstall:zen            Remove junction and mods.json entry (keeps user state & dist/)
  npm run status:zen               Show detected Zen profile, junction, build mode, and Sine checks

Options:
  --profile <name|path>            Target a specific Zen profile name or directory path
  --debug                          Build debug bundle (install only)
  --force                          Create chrome\\sine-mods if missing / remove non-symlink dir on uninstall`);
}

function runInstall({ debug, force, profileArg }) {
  const profile = resolveZenProfile({ profileArg });
  const sineModsDir = path.join(profile.path, "chrome", "sine-mods");
  const modLinkPath = path.join(sineModsDir, MOD_ID);
  const modsJsonPath = path.join(sineModsDir, "mods.json");

  if (!fs.existsSync(sineModsDir)) {
    if (!force) {
      throw new Error(
        `Sine mods folder not found at ${sineModsDir}.\nInstall Sine in Zen Browser first, or re-run with --force to create it.`
      );
    }
    fs.mkdirSync(sineModsDir, { recursive: true });
  }

  // 1. Build self-contained bundle + clean 4-file dist/
  const buildResult = buildForcecode({ debug });

  // 2. Create or update junction -> dist/
  const existing = inspectLink(modLinkPath);
  let backupPath = null;
  if (existing.kind === "symlink") {
    if (existing.target.toLowerCase() !== DIST_DIR.toLowerCase()) {
      fs.unlinkSync(modLinkPath);
      fs.symlinkSync(DIST_DIR, modLinkPath, "junction");
    }
  } else if (existing.kind === "directory" || existing.kind === "file") {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupPath = `${modLinkPath}.backup-${stamp}`;
    fs.renameSync(modLinkPath, backupPath);
    fs.symlinkSync(DIST_DIR, modLinkPath, "junction");
  } else {
    fs.symlinkSync(DIST_DIR, modLinkPath, "junction");
  }

  // 3. Register in Sine's mods.json (with .bak backup)
  const themeManifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "theme.json"), "utf8"));
  const reg = registerInModsJson(modsJsonPath, themeManifest);

  // 4. Preflight checks & summary
  const allowUnsafeJs = checkAllowUnsafeJs(profile.path);
  const zenRunning = isZenRunning();

  console.log("");
  console.log(`Installed Forcecode [${buildResult.modeLabel}] v${themeManifest.version}`);
  console.log(`  Profile:    ${profile.name} (${profile.path})`);
  console.log(`  Junction:   ${modLinkPath} -> ${DIST_DIR}`);
  if (backupPath) {
    console.log(`  Backed up:  ${backupPath}`);
  }
  console.log(
    `  mods.json:  ${reg.updated ? "updated" : "registered"} (enabled=${reg.entry.enabled}, no-updates=true${
      reg.backedUp ? ", backup: mods.json.bak" : ""
    })`
  );
  console.log(`  unsafe-js:  sine.allow-unsafe-js = ${allowUnsafeJs}`);

  if (allowUnsafeJs !== "true") {
    console.log("");
    console.log(
      "  [WARN] sine.allow-unsafe-js is not set to true in prefs.js/user.js."
    );
    console.log(
      "         Enable 'Allow external/unsafe JS' in Sine settings (or set sine.allow-unsafe-js = true in about:config)."
    );
  }
  if (zenRunning) {
    console.log("");
    console.log("  [NOTE] Zen Browser is currently running. Restart Zen to load the updated build.");
  }
}

function runUninstall({ force, profileArg }) {
  const profile = resolveZenProfile({ profileArg });
  const sineModsDir = path.join(profile.path, "chrome", "sine-mods");
  const modLinkPath = path.join(sineModsDir, MOD_ID);
  const modsJsonPath = path.join(sineModsDir, "mods.json");

  const existing = inspectLink(modLinkPath);
  let removedLink = false;

  if (existing.kind === "symlink") {
    fs.unlinkSync(modLinkPath);
    removedLink = true;
  } else if (existing.kind === "directory") {
    if (force) {
      fs.rmSync(modLinkPath, { recursive: true, force: true });
      removedLink = true;
    } else {
      console.log(
        `[SKIP] ${modLinkPath} is a real directory (not a junction). Pass --force to delete it.`
      );
    }
  }

  const reg = unregisterFromModsJson(modsJsonPath);

  console.log(`Uninstalled Forcecode from ${profile.name} (${profile.path})`);
  console.log(`  Junction:   ${removedLink ? "removed" : existing.kind}`);
  console.log(
    `  mods.json:  ${reg.removed ? "removed forcecode entry (backup: mods.json.bak)" : "no forcecode entry found"}`
  );
  console.log("  User state: preserved (forcecode-state.json untouched)");
  if (isZenRunning()) {
    console.log("  [NOTE] Zen Browser is running. Restart Zen to unload Forcecode.");
  }
}

function runStatus({ profileArg }) {
  const profile = resolveZenProfile({ profileArg });
  const sineModsDir = path.join(profile.path, "chrome", "sine-mods");
  const modLinkPath = path.join(sineModsDir, MOD_ID);
  const modsJsonPath = path.join(sineModsDir, "mods.json");
  const distBundlePath = path.join(DIST_DIR, "forcecode.uc.mjs");

  const linkInfo = inspectLink(modLinkPath);
  const distMode = readBundleMode(distBundlePath);
  const allowUnsafeJs = checkAllowUnsafeJs(profile.path);
  const zenRunning = isZenRunning();

  let modsEntry = null;
  if (fs.existsSync(modsJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(modsJsonPath, "utf8"));
      modsEntry = parsed?.[MOD_ID] || null;
    } catch {
      modsEntry = "(invalid JSON)";
    }
  }

  console.log("Forcecode Zen Install Status");
  console.log(`  Profile:    ${profile.name} (${profile.path}) [${profile.source}]`);
  console.log(`  Sine dir:   ${fs.existsSync(sineModsDir) ? "present" : "MISSING"} (${sineModsDir})`);
  if (linkInfo.kind === "symlink") {
    const matchesDist = linkInfo.target.toLowerCase() === DIST_DIR.toLowerCase();
    console.log(`  Junction:   ${modLinkPath} -> ${linkInfo.target} (${matchesDist ? "OK: dist/" : "STALE TARGET"})`);
  } else {
    console.log(`  Junction:   ${linkInfo.kind}`);
  }
  console.log(`  dist build: ${distMode}`);
  if (modsEntry && typeof modsEntry === "object") {
    console.log(
      `  mods.json:  registered (v${modsEntry.version || "?"}, enabled=${modsEntry.enabled}, no-updates=${Boolean(modsEntry["no-updates"])})`
    );
  } else {
    console.log(`  mods.json:  ${modsEntry || "not registered"}`);
  }
  console.log(`  unsafe-js:  sine.allow-unsafe-js = ${allowUnsafeJs}`);
  console.log(`  Zen proc:   ${zenRunning ? "running" : "not running"}`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.command === "help") {
      printHelp();
    } else if (opts.command === "install") {
      runInstall(opts);
    } else if (opts.command === "uninstall") {
      runUninstall(opts);
    } else if (opts.command === "status") {
      runStatus(opts);
    }
  } catch (err) {
    console.error(`[Forcecode install error] ${err.message}`);
    process.exit(1);
  }
}
