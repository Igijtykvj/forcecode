import test from "node:test";
import assert from "node:assert/strict";

import { texToMathml } from "../src/core/texToMathml.mjs";
import {
  fetchProblemStatement,
  isCloudflareChallenge,
  parseProblemStatement,
} from "../src/core/problemParser.mjs";

function collectNodes(node, pred, out = []) {
  if (!node) return out;
  if (pred(node)) out.push(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      collectNodes(child, pred, out);
    }
  }
  return out;
}

function collectText(node) {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.children)) return "";
  return node.children.map(collectText).join("");
}

test("texToMathml: inline & display math, scripts, frac, sqrt, binom, pmod", () => {
  const inline = texToMathml("1 \\le n \\le 10^9", { display: false });
  assert.equal(inline.ns, "mathml");
  assert.equal(inline.tag, "math");
  assert.equal(inline.attrs.display, "inline");
  const ops = collectNodes(inline, (n) => n.tag === "mo").map((n) => n.text);
  assert.deepEqual(ops, ["\u2264", "\u2264"]);
  const sups = collectNodes(inline, (n) => n.tag === "msup");
  assert.equal(sups.length, 1);

  const fracSqrt = texToMathml("\\frac{\\sqrt[3]{x + 1}}{\\binom{n}{k}} \\pmod{10^9 + 7}", {
    display: true,
  });
  assert.equal(fracSqrt.attrs.display, "block");
  assert.equal(collectNodes(fracSqrt, (n) => n.tag === "mfrac").length, 2);
  assert.equal(collectNodes(fracSqrt, (n) => n.tag === "mroot").length, 1);
  assert.ok(collectText(fracSqrt).includes("mod"));
});

test("texToMathml: big operators, fonts, Greek, delimiters, cases, matrices, fallback", () => {
  const sumDisplay = texToMathml("\\sum_{i=1}^{n} a_i \\cdot \\alpha \\in \\mathbb{Z}", {
    display: true,
  });
  assert.equal(collectNodes(sumDisplay, (n) => n.tag === "munderover").length, 1);
  assert.ok(collectText(sumDisplay).includes("\u03B1"));
  assert.ok(collectText(sumDisplay).includes("\u2124"));
  assert.ok(collectText(sumDisplay).includes("\u2208"));

  const sumInline = texToMathml("\\prod_{i=1}^{n} \\lfloor \\frac{x_i}{2} \\rfloor", {
    display: false,
  });
  assert.equal(collectNodes(sumInline, (n) => n.tag === "msubsup").length, 1);
  assert.ok(collectText(sumInline).includes("\u230A"));
  assert.ok(collectText(sumInline).includes("\u230B"));

  const casesNode = texToMathml(
    "f(x) = \\begin{cases} 1 & \\text{if } x \\ge 0 \\\\ 0 & \\text{otherwise} \\end{cases}",
    { display: true }
  );
  const tables = collectNodes(casesNode, (n) => n.tag === "mtable");
  assert.equal(tables.length, 1);
  assert.equal(collectNodes(casesNode, (n) => n.tag === "mtr").length, 2);
  assert.equal(collectNodes(casesNode, (n) => n.tag === "mtd").length, 4);

  const matrixNode = texToMathml("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}");
  assert.equal(collectNodes(matrixNode, (n) => n.tag === "mtable").length, 1);
  const fences = collectNodes(matrixNode, (n) => n.tag === "mo" && n.attrs?.fence === "true").map(
    (n) => n.text
  );
  assert.deepEqual(fences, ["(", ")"]);

  const unknown = texToMathml("x + \\nonexistentmacro + y");
  const fallbacks = collectNodes(unknown, (n) => n.attrs?.class === "fc-tex-fallback");
  assert.equal(fallbacks.length, 1);
  assert.equal(fallbacks[0].text, "\\nonexistentmacro");
});

test("parseProblemStatement: modern .test-example-line samples, math, images, contest group", () => {
  const html = `
  <!DOCTYPE html>
  <html>
    <body>
      <table class="rtable"><tbody><tr><th><a href="/contest/1950">Codeforces Round 937 (Div. 4)</a></th></tr></tbody></table>
      <div class="problem-statement">
        <div class="header">
          <div class="title">D. Product of Binary Decimals</div>
          <div class="time-limit"><div class="property-title">time limit per test</div>1.5 seconds</div>
          <div class="memory-limit"><div class="property-title">memory limit per test</div>256 megabytes</div>
          <div class="input-file"><div class="property-title">input</div>standard input</div>
          <div class="output-file"><div class="property-title">output</div>standard output</div>
        </div>
        <div>
          <p>Given $$$n$$$ ($$$1 \\le n \\le 10^5$$$), check if it can be represented as:</p>
          <p>$$$$$$n = \\prod_{i=1}^{k} b_i$$$$$$</p>
          <center><img class="tex-graphics" src="/predownloaded/ab/cd/fig1.png" alt="diagram" /></center>
          <p>See <a href="/blog/entry/12345">editorial</a> for details.</p>
        </div>
        <div class="input-specification">
          <div class="section-title">Input</div>
          <p>First line contains $$$t$$$.</p>
        </div>
        <div class="output-specification">
          <div class="section-title">Output</div>
          <p>Print <span class="tex-font-style-tt">YES</span> or <span class="tex-font-style-bf">NO</span>.</p>
        </div>
        <div class="sample-tests">
          <div class="section-title">Examples</div>
          <div class="sample-test">
            <div class="input">
              <div class="title">Input</div>
              <pre><div class="test-example-line test-example-line-even test-example-line-0">3</div><div class="test-example-line test-example-line-odd test-example-line-1">121</div><div class="test-example-line test-example-line-even test-example-line-2">10</div><div class="test-example-line test-example-line-odd test-example-line-3">14641</div></pre>
            </div>
            <div class="output">
              <div class="title">Output</div>
              <pre>YES
YES
YES
</pre>
            </div>
          </div>
        </div>
        <div class="note">
          <div class="section-title">Note</div>
          <p>$$$121 = 11 \\times 11$$$.</p>
        </div>
      </div>
    </body>
  </html>`;

  const parsed = parseProblemStatement(html, { contestId: 1950, index: "D" });
  assert.ok(parsed);
  assert.equal(parsed.key, "1950D");
  assert.equal(parsed.name, "D. Product of Binary Decimals");
  assert.equal(parsed.group, "Codeforces - Codeforces Round 937 (Div. 4)");
  assert.equal(parsed.url, "https://codeforces.com/problemset/problem/1950/D");
  assert.equal(parsed.timeLimitMs, 1500);
  assert.equal(parsed.memoryLimitMb, 256);
  assert.equal(parsed.interactive, false);
  assert.deepEqual(parsed.input, { type: "stdin" });
  assert.deepEqual(parsed.output, { type: "stdout" });

  assert.equal(parsed.samples.length, 1);
  assert.equal(parsed.samples[0].input, "3\n121\n10\n14641");
  assert.equal(parsed.samples[0].output, "YES\nYES\nYES");

  const kinds = parsed.sections.map((s) => s.kind);
  assert.deepEqual(kinds, ["statement", "input", "output", "note"]);

  const statementNodes = parsed.sections[0].nodes;
  const mathNodes = collectNodes({ children: statementNodes }, (n) => n.ns === "mathml" && n.tag === "math");
  assert.equal(mathNodes.length, 3);
  assert.equal(mathNodes[0].attrs.display, "inline");
  assert.equal(mathNodes[1].attrs.display, "inline");
  assert.equal(mathNodes[2].attrs.display, "block");

  const imgs = collectNodes({ children: statementNodes }, (n) => n.tag === "img");
  assert.equal(imgs.length, 1);
  assert.equal(imgs[0].attrs.src, "https://codeforces.com/predownloaded/ab/cd/fig1.png");
  assert.equal(imgs[0].attrs.referrerpolicy, "no-referrer");

  const links = collectNodes({ children: statementNodes }, (n) => n.tag === "a");
  assert.equal(links.length, 1);
  assert.equal(links[0].attrs.href, "https://codeforces.com/blog/entry/12345");
});

test("parseProblemStatement: legacy <br> samples, file I/O, and interactive detection", () => {
  const html = `
  <div class="problem-statement">
    <div class="header">
      <div class="title">C. Guess the Number</div>
      <div class="time-limit"><div class="property-title">time limit per test</div>2 seconds</div>
      <div class="memory-limit"><div class="property-title">memory limit per test</div>512 megabytes</div>
      <div class="input-file"><div class="property-title">input</div>guess.in</div>
      <div class="output-file"><div class="property-title">output</div>guess.out</div>
    </div>
    <div><p>Find the hidden integer.</p></div>
    <div class="interaction">
      <div class="section-title">Interaction</div>
      <p>Flush output after each query.</p>
    </div>
    <div class="sample-tests">
      <div class="sample-test">
        <div class="input"><div class="title">Input</div><pre>1 2<br />3 4<br></pre></div>
        <div class="output"><div class="title">Output</div><pre>10<br></pre></div>
        <div class="input"><div class="title">Input</div><pre>5 6</pre></div>
        <div class="output"><div class="title">Output</div><pre>11</pre></div>
      </div>
    </div>
  </div>`;

  const parsed = parseProblemStatement(html, { contestId: 1000, index: "C" });
  assert.ok(parsed);
  assert.equal(parsed.timeLimitMs, 2000);
  assert.equal(parsed.memoryLimitMb, 512);
  assert.equal(parsed.interactive, true);
  assert.deepEqual(parsed.input, { type: "file", fileName: "guess.in" });
  assert.deepEqual(parsed.output, { type: "file", fileName: "guess.out" });
  assert.deepEqual(parsed.samples, [
    { input: "1 2\n3 4", output: "10" },
    { input: "5 6", output: "11" },
  ]);
  assert.ok(parsed.sections.some((s) => s.kind === "interaction" && s.title === "Interaction"));
});

test("parseProblemStatement: strips scripts, svg, event handlers, style, and javascript: URLs", () => {
  const html = `
  <div class="problem-statement">
    <div class="header"><div class="title">A. Safe Test</div></div>
    <div>
      <p onclick="alert(1)" style="color:red">Hello <script>evil()</script><svg onload="pwn()"></svg></p>
      <img src="javascript:alert(1)" onerror="pwn()" />
      <img src="//espresso.codeforces.com/img/ok.png" onerror="pwn()" />
      <a href="javascript:alert(2)" onmouseover="x()">Bad Link</a>
      <iframe src="https://evil.example"></iframe>
    </div>
  </div>`;

  const parsed = parseProblemStatement(html, { contestId: 1, index: "A" });
  assert.ok(parsed);
  const allNodes = collectNodes({ children: parsed.sections[0].nodes }, () => true);

  assert.equal(allNodes.some((n) => n.tag === "script" || n.tag === "svg" || n.tag === "iframe"), false);
  for (const node of allNodes) {
    for (const attr of Object.keys(node.attrs || {})) {
      assert.equal(attr.startsWith("on"), false, `Unexpected event handler attr: ${attr}`);
      assert.notEqual(attr, "style");
    }
  }

  const imgs = allNodes.filter((n) => n.tag === "img");
  assert.equal(imgs.length, 1);
  assert.equal(imgs[0].attrs.src, "https://espresso.codeforces.com/img/ok.png");

  const links = allNodes.filter((n) => n.tag === "a");
  assert.equal(links.length, 1);
  assert.equal(links[0].attrs.href, undefined);
});

test("fetchProblemStatement: handles success, Cloudflare 403, 429 rate-limit, and timeout", async () => {
  let capturedOpts = null;
  const okFetch = async (_url, opts) => {
    capturedOpts = opts;
    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      text: async () =>
        `<div class="problem-statement"><div class="header"><div class="title">A. Watermelon</div></div><div><p>Weight $$$w$$$.</p></div></div>`,
    };
  };

  const okRes = await fetchProblemStatement({ contestId: 4, index: "A" }, okFetch);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.cloudflare, false);
  assert.equal(okRes.statement.name, "A. Watermelon");
  assert.equal(capturedOpts.credentials, "include");

  const cfFetch = async () => ({
    ok: false,
    status: 403,
    headers: new Headers({ "cf-mitigated": "challenge" }),
    text: async () => "<html><title>Just a moment...</title><body>Enable JavaScript and cookies to continue</body></html>",
  });
  const cfRes = await fetchProblemStatement({ contestId: 4, index: "A" }, cfFetch);
  assert.equal(cfRes.ok, false);
  assert.equal(cfRes.cloudflare, true);
  assert.equal(cfRes.status, 403);
  assert.equal(isCloudflareChallenge("Just a moment...", 403, ""), true);

  const rlFetch = async () => ({
    ok: false,
    status: 429,
    headers: new Headers(),
    text: async () => "Too Many Requests",
  });
  const rlRes = await fetchProblemStatement({ contestId: 4, index: "A" }, rlFetch);
  assert.equal(rlRes.ok, false);
  assert.equal(rlRes.cloudflare, false);
  assert.equal(rlRes.rateLimited, true);

  const timeoutFetch = async () => {
    const err = new Error("The operation was aborted due to timeout");
    err.name = "TimeoutError";
    throw err;
  };
  const timeoutRes = await fetchProblemStatement({ contestId: 4, index: "A" }, timeoutFetch);
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.cloudflare, false);
  assert.match(timeoutRes.error, /timed out/i);
});
