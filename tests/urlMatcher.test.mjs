import test from "node:test";
import assert from "node:assert/strict";
import { classifyUrl, isUrlBlocked, parseAllowlist } from "../src/core/urlMatcher.mjs";

test("classifies all 4 social platforms and high-hook feeds", () => {
  const xFeed = classifyUrl("https://x.com/home");
  assert.equal(xFeed.kind, "feed");
  assert.equal(xFeed.platform, "x");
  assert.equal(xFeed.multiplier, 1.0);

  const twitterExplore = classifyUrl("https://mobile.twitter.com/explore");
  assert.equal(twitterExplore.kind, "feed");
  assert.equal(twitterExplore.platform, "x");
  assert.equal(twitterExplore.multiplier, 1.5);

  const fbFeed = classifyUrl("https://www.facebook.com/");
  assert.equal(fbFeed.kind, "feed");
  assert.equal(fbFeed.platform, "facebook");
  assert.equal(fbFeed.multiplier, 1.0);

  const fbReel = classifyUrl("https://www.facebook.com/reel/12345");
  assert.equal(fbReel.kind, "feed");
  assert.equal(fbReel.multiplier, 1.5);

  const igReels = classifyUrl("https://www.instagram.com/reels/abc/");
  assert.equal(igReels.kind, "feed");
  assert.equal(igReels.platform, "instagram");
  assert.equal(igReels.multiplier, 1.5);

  const threadsNet = classifyUrl("https://www.threads.net/@zuck");
  assert.equal(threadsNet.kind, "feed");
  assert.equal(threadsNet.platform, "threads");
  assert.equal(threadsNet.multiplier, 1.0);

  const threadsCom = classifyUrl("https://threads.com/search?q=cp");
  assert.equal(threadsCom.kind, "feed");
  assert.equal(threadsCom.platform, "threads");
  assert.equal(threadsCom.multiplier, 1.5);
});

test("exempts DMs when exemptDMs is true and treats them as feed when false", () => {
  assert.equal(classifyUrl("https://www.facebook.com/messages/t/123").kind, "dm");
  assert.equal(classifyUrl("https://www.instagram.com/direct/inbox/").kind, "dm");
  assert.equal(classifyUrl("https://x.com/messages/compose").kind, "dm");

  const nonExempt = classifyUrl("https://www.facebook.com/messages/t/123", {
    exemptDMs: false,
  });
  assert.equal(nonExempt.kind, "feed");
  assert.equal(nonExempt.multiplier, 1.0);
});

test("respects reelsMultiplier toggle", () => {
  const normalReel = classifyUrl("https://www.instagram.com/reels/xyz", {
    reelsMultiplier: false,
  });
  assert.equal(normalReel.kind, "feed");
  assert.equal(normalReel.multiplier, 1.0);
});

test("blocking matrix matches Daily Gate, Hard Focus Mode, and Emergency Pause", () => {
  const opts = { allowlist: parseAllowlist("cppreference.com, https://github.com/user") };
  const fbFeed = classifyUrl("https://facebook.com/", opts);
  const fbDm = classifyUrl("https://facebook.com/messages/t/1", opts);
  const cf = classifyUrl("https://codeforces.com/problemset/problem/1900/C", opts);
  const cppRef = classifyUrl("https://en.cppreference.com/w/", opts);
  const youtube = classifyUrl("https://www.youtube.com/watch?v=1", opts);
  const prefs = classifyUrl("about:preferences#sine", opts);

  // Daily Gate: social feeds blocked, DMs & other sites open
  assert.equal(isUrlBlocked(fbFeed, "daily_gate"), true);
  assert.equal(isUrlBlocked(fbDm, "daily_gate"), false);
  assert.equal(isUrlBlocked(youtube, "daily_gate"), false);
  assert.equal(isUrlBlocked(cf, "daily_gate"), false);

  // Hard Focus Mode: everything blocked except codeforces.com + allowlist (and settings unless guarded)
  assert.equal(isUrlBlocked(fbFeed, "hard_focus_lock", { guardSettings: false }), true);
  assert.equal(isUrlBlocked(fbDm, "hard_focus_lock", { guardSettings: false }), true);
  assert.equal(isUrlBlocked(youtube, "hard_focus_lock", { guardSettings: false }), true);
  assert.equal(isUrlBlocked(cf, "hard_focus_lock", { guardSettings: false }), false);
  assert.equal(isUrlBlocked(cppRef, "hard_focus_lock", { guardSettings: false }), false);
  assert.equal(isUrlBlocked(prefs, "hard_focus_lock", { guardSettings: false }), false);
  assert.equal(isUrlBlocked(prefs, "hard_focus_lock", { guardSettings: true }), true);

  // Emergency Pause: non-social sites unlocked, social feeds STILL blocked
  assert.equal(isUrlBlocked(fbFeed, "emergency_pause"), true);
  assert.equal(isUrlBlocked(youtube, "emergency_pause"), false);
  assert.equal(isUrlBlocked(cf, "emergency_pause"), false);
});
