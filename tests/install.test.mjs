import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  checkAllowUnsafeJs,
  parseProfilesIni,
  registerInModsJson,
  resolveZenProfile,
  unregisterFromModsJson,
} from "../scripts/install.mjs";
import { DIST_DIR, buildForcecode } from "../scripts/build.mjs";

test("parseProfilesIni & resolveZenProfile prefer [Install*] default over Default=1", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fc-zen-ini-"));
  try {
    const ini = `
[Install1234ABCD]
Default=Profiles/active.Default (release)
Locked=1

[Profile0]
Name=old-default
IsRelative=1
Path=Profiles/old.default
Default=1

[Profile1]
Name=Default (release)
IsRelative=1
Path=Profiles/active.Default (release)
`;
    fs.writeFileSync(path.join(tmpDir, "profiles.ini"), ini, "utf8");

    const parsed = parseProfilesIni(ini, tmpDir);
    assert.equal(parsed.installDefaults.length, 1);
    assert.equal(parsed.profiles.length, 2);

    const auto = resolveZenProfile({ zenBaseDir: tmpDir });
    assert.equal(auto.name, "Default (release)");
    assert.equal(auto.source, "install-default");
    assert.equal(auto.path, path.resolve(tmpDir, "Profiles", "active.Default (release)"));

    const byName = resolveZenProfile({ zenBaseDir: tmpDir, profileArg: "old-default" });
    assert.equal(byName.name, "old-default");
    assert.equal(byName.source, "profile-arg");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("registerInModsJson backs up mods.json, preserves enabled state, and unregister removes cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fc-mods-json-"));
  try {
    const modsJsonPath = path.join(tmpDir, "mods.json");
    fs.writeFileSync(
      modsJsonPath,
      JSON.stringify({ otherMod: { enabled: true }, forcecode: { enabled: false } }, null, 2),
      "utf8"
    );

    const manifest = { id: "forcecode", name: "Forcecode", version: "0.3.11" };
    const reg = registerInModsJson(modsJsonPath, manifest);
    assert.equal(reg.backedUp, true);
    assert.equal(reg.updated, true);
    assert.equal(fs.existsSync(`${modsJsonPath}.bak`), true);

    const saved = JSON.parse(fs.readFileSync(modsJsonPath, "utf8"));
    assert.equal(saved.otherMod.enabled, true);
    assert.equal(saved.forcecode.enabled, false);
    assert.equal(saved.forcecode.origin, "local");
    assert.equal(saved.forcecode["no-updates"], true);
    assert.equal(saved.forcecode.version, "0.3.11");

    const unreg = unregisterFromModsJson(modsJsonPath);
    assert.equal(unreg.removed, true);
    const afterRemove = JSON.parse(fs.readFileSync(modsJsonPath, "utf8"));
    assert.equal("forcecode" in afterRemove, false);
    assert.equal(afterRemove.otherMod.enabled, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("checkAllowUnsafeJs reads prefs.js and lets user.js override", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fc-prefs-"));
  try {
    assert.equal(checkAllowUnsafeJs(tmpDir), "unset");

    fs.writeFileSync(
      path.join(tmpDir, "prefs.js"),
      'user_pref("sine.allow-unsafe-js", false);\n',
      "utf8"
    );
    assert.equal(checkAllowUnsafeJs(tmpDir), "false");

    fs.writeFileSync(
      path.join(tmpDir, "user.js"),
      'user_pref("sine.allow-unsafe-js", true);\n',
      "utf8"
    );
    assert.equal(checkAllowUnsafeJs(tmpDir), "true");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildForcecode emits clean 4-file dist/ with inlined frame script data: URIs", () => {
  const result = buildForcecode({ debug: false, silent: true });
  assert.equal(result.modeLabel, "PROD");

  const distFiles = fs.readdirSync(DIST_DIR).sort();
  assert.deepEqual(distFiles, ["chrome.css", "forcecode.uc.mjs", "preferences.json", "theme.json"]);

  const bundle = fs.readFileSync(result.distOutPath, "utf8");
  assert.match(
    bundle,
    /const __FORCECODE_TELEMETRY_FRAME_URI__ = "data:application\/javascript;charset=utf-8,/
  );
  assert.match(
    bundle,
    /const __FORCECODE_CF_CAPTURE_FRAME_URI__ = "data:application\/javascript;charset=utf-8,/
  );
  assert.ok(bundle.includes(encodeURIComponent("//# sourceURL=forcecode-telemetry-frame.js")));
  assert.ok(bundle.includes(encodeURIComponent("//# sourceURL=forcecode-cf-capture-frame.js")));
});
