/**
 * Zero-dependency Codeforces problem statement parser & fetcher for Forcecode.
 * Works identically in Node (unit tests) and Firefox/Zen chrome (browser.xhtml).
 * Outputs a strict allowlisted AST ({ ns: "xhtml"|"mathml", tag, attrs, children, text })
 * so privileged chrome UI never touches innerHTML on untrusted remote HTML.
 */

import { problemKey, problemUrl } from "./codeforces.mjs";
import { texToMathml } from "./texToMathml.mjs";

const CF_ORIGIN = "https://codeforces.com";
const CF_STATEMENT_TIMEOUT_MS = 10000;

const CF_VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const CF_RAWTEXT_TAGS = new Set(["script", "style", "noscript", "template"]);

const CF_BLOCK_CLOSES_P = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
]);

const CF_NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00A0",
  ndash: "\u2013",
  mdash: "\u2014",
  minus: "\u2212",
  times: "\u00D7",
  le: "\u2264",
  ge: "\u2265",
  ne: "\u2260",
  hellip: "\u2026",
  laquo: "\u00AB",
  raquo: "\u00BB",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201C",
  rdquo: "\u201D",
  copy: "\u00A9",
  deg: "\u00B0",
  pm: "\u00B1",
  middot: "\u00B7",
};

const CF_ALLOWED_TAGS = new Set([
  "p",
  "div",
  "span",
  "ul",
  "ol",
  "li",
  "pre",
  "code",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "del",
  "sub",
  "sup",
  "br",
  "hr",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "blockquote",
  "img",
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "center",
]);

const CF_CLASS_MAP = {
  "tex-font-style-bf": "fc-cf-bf",
  "tex-font-style-it": "fc-cf-it",
  "tex-font-style-tt": "fc-cf-tt",
  "tex-font-style-striked": "fc-cf-strike",
  "tex-font-style-underline": "fc-cf-underline",
  "tex-font-style-sl": "fc-cf-it",
  "tex-font-style-sc": "fc-cf-sc",
  "tex-span": "fc-cf-tex-span",
  "tex-formula": "fc-cf-img-formula",
  "tex-graphics": "fc-cf-img",
  "epigraph-text": "fc-cf-epigraph-text",
  "epigraph-source": "fc-cf-epigraph-source",
};

const CF_CLOUDFLARE_MARKERS = [
  "just a moment...",
  "enable javascript and cookies to continue",
  "cf-browser-verification",
  "challenges.cloudflare.com",
  "attention required! | cloudflare",
  "checking your browser before accessing",
];

function cfDecodeEntities(str) {
  if (!str || !str.includes("&")) return str || "";
  return str.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }
    return Object.prototype.hasOwnProperty.call(CF_NAMED_ENTITIES, body)
      ? CF_NAMED_ENTITIES[body]
      : match;
  });
}

function cfParseAttributes(attrText) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    const name = m[1].toLowerCase();
    const rawVal = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[name] = cfDecodeEntities(rawVal);
  }
  return attrs;
}

/**
 * Inert pure-JS HTML parser (handles rawtext script/style, void tags, optional close tags).
 */
function cfParseHtml(html) {
  const src = String(html || "");
  const root = { type: "element", tag: "#document", attrs: {}, children: [] };
  const stack = [root];
  let i = 0;

  function current() {
    return stack[stack.length - 1];
  }

  function pushText(raw) {
    if (!raw) return;
    const decoded = cfDecodeEntities(raw);
    if (!decoded) return;
    const parent = current();
    const prev = parent.children[parent.children.length - 1];
    if (prev && prev.type === "text") {
      prev.text += decoded;
    } else {
      parent.children.push({ type: "text", text: decoded });
    }
  }

  while (i < src.length) {
    const lt = src.indexOf("<", i);
    if (lt === -1) {
      pushText(src.slice(i));
      break;
    }
    if (lt > i) {
      pushText(src.slice(i, lt));
    }

    // Comment <!-- ... -->
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      i = end === -1 ? src.length : end + 3;
      continue;
    }

    // Doctype / processing instruction <! ... > or <? ... >
    if (src[lt + 1] === "!" || src[lt + 1] === "?") {
      const end = src.indexOf(">", lt + 2);
      i = end === -1 ? src.length : end + 1;
      continue;
    }

    // Closing tag </tag>
    if (src[lt + 1] === "/") {
      const end = src.indexOf(">", lt + 2);
      if (end === -1) {
        i = src.length;
        break;
      }
      const closeTag = src.slice(lt + 2, end).trim().toLowerCase();
      for (let k = stack.length - 1; k >= 1; k -= 1) {
        if (stack[k].tag === closeTag) {
          stack.length = k;
          break;
        }
      }
      i = end + 1;
      continue;
    }

    // Opening tag <tag ...>
    const tagMatch = /^<([a-zA-Z][a-zA-Z0-9:-]*)/.exec(src.slice(lt));
    if (!tagMatch) {
      pushText("<");
      i = lt + 1;
      continue;
    }

    const tag = tagMatch[1].toLowerCase();
    let j = lt + tagMatch[0].length;
    let quote = null;
    while (j < src.length) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      j += 1;
    }

    if (j >= src.length) {
      i = src.length;
      break;
    }

    const inner = src.slice(lt + tagMatch[0].length, j);
    const selfClosing = /\/\s*$/.test(inner) || CF_VOID_TAGS.has(tag);
    const attrStr = inner.replace(/\/\s*$/, "").trim();
    const attrs = attrStr ? cfParseAttributes(attrStr) : {};
    i = j + 1;

    // Skip rawtext content of script/style/noscript/template completely
    if (CF_RAWTEXT_TAGS.has(tag)) {
      if (!selfClosing) {
        const closeRe = new RegExp(`</${tag}\\s*>`, "i");
        const rest = src.slice(i);
        const cm = closeRe.exec(rest);
        i = cm ? i + cm.index + cm[0].length : src.length;
      }
      continue;
    }

    // HTML optional end-tag auto-closing
    if (CF_BLOCK_CLOSES_P.has(tag) && current().tag === "p") {
      stack.pop();
    } else if (tag === "li" && current().tag === "li") {
      stack.pop();
    } else if ((tag === "td" || tag === "th") && (current().tag === "td" || current().tag === "th")) {
      stack.pop();
    } else if (tag === "tr" && (current().tag === "td" || current().tag === "th")) {
      stack.pop();
      if (current().tag === "tr") stack.pop();
    } else if (tag === "tr" && current().tag === "tr") {
      stack.pop();
    }

    const node = { type: "element", tag, attrs, children: [] };
    current().children.push(node);
    if (!selfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function cfHasClass(node, cls) {
  if (!node || node.type !== "element" || !node.attrs.class) return false;
  return node.attrs.class.split(/\s+/).includes(cls);
}

function cfFindFirst(root, predicate) {
  if (!root) return null;
  if (predicate(root)) return root;
  if (!root.children) return null;
  for (const child of root.children) {
    if (child.type === "element") {
      const found = cfFindFirst(child, predicate);
      if (found) return found;
    }
  }
  return null;
}

function cfFindAll(root, predicate, out = []) {
  if (!root) return out;
  if (predicate(root)) out.push(root);
  if (root.children) {
    for (const child of root.children) {
      if (child.type === "element") {
        cfFindAll(child, predicate, out);
      }
    }
  }
  return out;
}

function cfTextContent(node) {
  if (!node) return "";
  if (node.type === "text") return node.text;
  if (!node.children) return "";
  return node.children.map(cfTextContent).join("");
}

function cfTextWithoutClass(node, excludedClass) {
  if (!node) return "";
  if (node.type === "text") return node.text;
  if (node.type === "element" && cfHasClass(node, excludedClass)) return "";
  if (!node.children) return "";
  return node.children.map((c) => cfTextWithoutClass(c, excludedClass)).join("");
}

function cfResolveHttpsUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const resolved = new URL(trimmed, CF_ORIGIN);
    if (resolved.protocol !== "https:") return null;
    return resolved.href;
  } catch {
    return null;
  }
}

function cfParseTimeLimitMs(text) {
  const clean = String(text || "").trim().toLowerCase();
  const msMatch = /([\d.]+)\s*(?:ms|millisecond)/i.exec(clean);
  if (msMatch) {
    const val = Number.parseFloat(msMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val);
  }
  const secMatch = /([\d.]+)\s*(?:s|sec|second)/i.exec(clean);
  if (secMatch) {
    const val = Number.parseFloat(secMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val * 1000);
  }
  return 2000;
}

function cfParseMemoryLimitMb(text) {
  const clean = String(text || "").trim().toLowerCase();
  const gbMatch = /([\d.]+)\s*(?:gb|gigabyte)/i.exec(clean);
  if (gbMatch) {
    const val = Number.parseFloat(gbMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val * 1024);
  }
  const mbMatch = /([\d.]+)\s*(?:mb|megabyte)/i.exec(clean);
  if (mbMatch) {
    const val = Number.parseFloat(mbMatch[1]);
    if (Number.isFinite(val) && val > 0) return Math.round(val);
  }
  return 256;
}

function cfParseIoSpec(text, isInput) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return isInput ? { type: "stdin" } : { type: "stdout" };
  }
  const lower = clean.toLowerCase();
  if (
    lower.includes("standard input") ||
    lower.includes("standard output") ||
    lower === "stdin" ||
    lower === "stdout"
  ) {
    return isInput ? { type: "stdin" } : { type: "stdout" };
  }
  return { type: "file", fileName: clean };
}

function cfExtractPreText(preNode) {
  if (!preNode) return "";
  const lineDivs = cfFindAll(preNode, (n) => n.type === "element" && cfHasClass(n, "test-example-line"));
  if (lineDivs.length > 0) {
    const lines = lineDivs.map((div) => cfTextContent(div).replace(/\r\n?/g, "\n"));
    return lines.join("\n").replace(/^\n+|\n+$/g, "");
  }

  // Legacy format: <br> tags or raw newlines inside <pre>
  function walkPre(n) {
    if (n.type === "text") return n.text;
    if (n.type === "element") {
      if (n.tag === "br") return "\n";
      const inner = (n.children || []).map(walkPre).join("");
      if (n.tag === "div" || n.tag === "p") return `${inner}\n`;
      return inner;
    }
    return "";
  }

  return walkPre(preNode)
    .replace(/\r\n?/g, "\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
}

function cfExtractSamples(problemStatementNode) {
  const samples = [];
  const sampleTestsRoot = cfFindFirst(
    problemStatementNode,
    (n) => n.type === "element" && cfHasClass(n, "sample-tests")
  );
  if (!sampleTestsRoot) return samples;

  const sampleBlocks = cfFindAll(
    sampleTestsRoot,
    (n) => n.type === "element" && cfHasClass(n, "sample-test")
  );

  for (const block of sampleBlocks) {
    const inputs = cfFindAll(block, (n) => n.type === "element" && cfHasClass(n, "input"));
    const outputs = cfFindAll(block, (n) => n.type === "element" && cfHasClass(n, "output"));
    const count = Math.max(inputs.length, outputs.length);

    for (let idx = 0; idx < count; idx += 1) {
      const inPre = inputs[idx] ? cfFindFirst(inputs[idx], (n) => n.tag === "pre") : null;
      const outPre = outputs[idx] ? cfFindFirst(outputs[idx], (n) => n.tag === "pre") : null;
      const inputText = inPre ? cfExtractPreText(inPre) : "";
      const outputText = outPre ? cfExtractPreText(outPre) : "";
      samples.push({ input: inputText, output: outputText });
    }
  }

  return samples;
}

/**
 * Split plain text containing Codeforces $$$$$$...$$$$$$ (display) and $$$...$$$ (inline)
 * math delimiters into safe XHTML text nodes and MathML AST nodes.
 */
function cfSplitMathText(text) {
  const src = String(text || "");
  if (!src.includes("$$$")) {
    return src ? [{ ns: "xhtml", tag: "#text", attrs: {}, text: src }] : [];
  }

  const out = [];
  const re = /\$\$\$\$\$\$([\s\S]+?)\$\$\$\$\$\$|\$\$\$([\s\S]+?)\$\$\$/g;
  let lastIdx = 0;
  let match;

  while ((match = re.exec(src)) !== null) {
    if (match.index > lastIdx) {
      out.push({
        ns: "xhtml",
        tag: "#text",
        attrs: {},
        text: src.slice(lastIdx, match.index),
      });
    }
    const isDisplay = match[1] !== undefined;
    const tex = isDisplay ? match[1] : match[2];
    out.push(texToMathml(tex, { display: isDisplay }));
    lastIdx = re.lastIndex;
  }

  if (lastIdx < src.length) {
    out.push({
      ns: "xhtml",
      tag: "#text",
      attrs: {},
      text: src.slice(lastIdx),
    });
  }

  return out;
}

function cfSanitizeNode(node, insidePre = false) {
  if (!node) return [];

  if (node.type === "text") {
    if (insidePre) {
      return [{ ns: "xhtml", tag: "#text", attrs: {}, text: node.text }];
    }
    return cfSplitMathText(node.text);
  }

  if (node.type !== "element") return [];

  const tag = node.tag;

  // Drop dangerous / unsupported containers completely
  if (
    tag === "script" ||
    tag === "style" ||
    tag === "iframe" ||
    tag === "object" ||
    tag === "embed" ||
    tag === "svg" ||
    tag === "form" ||
    tag === "input" ||
    tag === "button"
  ) {
    return [];
  }

  // Skip section-title inside sections since we hoist it into section.title
  if (cfHasClass(node, "section-title")) {
    return [];
  }

  const nextInsidePre = insidePre || tag === "pre" || tag === "code";

  // Unwrap unknown non-dangerous wrapper tags into their sanitized children
  if (!CF_ALLOWED_TAGS.has(tag)) {
    const flat = [];
    for (const child of node.children || []) {
      flat.push(...cfSanitizeNode(child, nextInsidePre));
    }
    return flat;
  }

  const safeTag = tag === "center" ? "div" : tag;
  const safeAttrs = {};

  // Map allowlisted CF classes to safe fc-cf-* classes
  const mappedClasses = [];
  if (tag === "center") mappedClasses.push("fc-cf-center");
  if (node.attrs.class) {
    for (const cls of node.attrs.class.split(/\s+/)) {
      if (CF_CLASS_MAP[cls] && !mappedClasses.includes(CF_CLASS_MAP[cls])) {
        mappedClasses.push(CF_CLASS_MAP[cls]);
      }
    }
  }
  if (mappedClasses.length > 0) {
    safeAttrs.class = mappedClasses.join(" ");
  }

  if (safeTag === "img") {
    const resolved = cfResolveHttpsUrl(node.attrs.src);
    if (!resolved) return [];
    safeAttrs.src = resolved;
    if (node.attrs.alt) safeAttrs.alt = node.attrs.alt;
    safeAttrs.referrerpolicy = "no-referrer";
    return [{ ns: "xhtml", tag: "img", attrs: safeAttrs, children: [] }];
  }

  if (safeTag === "a") {
    const resolved = cfResolveHttpsUrl(node.attrs.href);
    if (resolved) {
      safeAttrs.href = resolved;
      safeAttrs.rel = "noopener noreferrer";
    }
  }

  if (safeTag === "td" || safeTag === "th") {
    const colspan = Number.parseInt(node.attrs.colspan, 10);
    const rowspan = Number.parseInt(node.attrs.rowspan, 10);
    if (Number.isFinite(colspan) && colspan > 1 && colspan <= 20) {
      safeAttrs.colspan = String(colspan);
    }
    if (Number.isFinite(rowspan) && rowspan > 1 && rowspan <= 50) {
      safeAttrs.rowspan = String(rowspan);
    }
  }

  if (safeTag === "br" || safeTag === "hr") {
    return [{ ns: "xhtml", tag: safeTag, attrs: safeAttrs, children: [] }];
  }

  const children = [];
  for (const child of node.children || []) {
    children.push(...cfSanitizeNode(child, nextInsidePre));
  }

  return [{ ns: "xhtml", tag: safeTag, attrs: safeAttrs, children }];
}

function cfHasMeaningfulContent(nodes) {
  for (const n of nodes || []) {
    if (n.tag === "#text" && n.text && n.text.trim()) return true;
    if (n.tag === "img" || n.ns === "mathml") return true;
    if (n.children && cfHasMeaningfulContent(n.children)) return true;
  }
  return false;
}

function cfExtractSectionTitle(sectionNode, fallbackTitle) {
  const titleEl = cfFindFirst(
    sectionNode,
    (n) => n.type === "element" && cfHasClass(n, "section-title")
  );
  const text = titleEl ? cfTextContent(titleEl).replace(/\s+/g, " ").trim() : "";
  return text || fallbackTitle;
}

function cfExtractContestGroup(doc, fallbackGroup) {
  const rtable = cfFindFirst(doc, (n) => n.type === "element" && cfHasClass(n, "rtable"));
  if (rtable) {
    const link = cfFindFirst(rtable, (n) => n.type === "element" && n.tag === "a");
    const contestName = link ? cfTextContent(link).replace(/\s+/g, " ").trim() : "";
    if (contestName) return `Codeforces - ${contestName}`;
  }
  return fallbackGroup || "Codeforces";
}

/**
 * Detect Cloudflare challenge / anti-bot HTML pages.
 * @param {string} html
 * @param {number} [status]
 * @param {string} [cfMitigatedHeader]
 * @returns {boolean}
 */
export function isCloudflareChallenge(html, status = 200, cfMitigatedHeader = "") {
  if (String(cfMitigatedHeader || "").toLowerCase().includes("challenge")) {
    return true;
  }
  const lower = String(html || "").toLowerCase();
  if ((status === 403 || status === 503) && lower.includes("cloudflare")) {
    return true;
  }
  for (const marker of CF_CLOUDFLARE_MARKERS) {
    if (lower.includes(marker)) return true;
  }
  return false;
}

/**
 * Parse a Codeforces problem HTML page into a safe structured problem object.
 * Returns null if `.problem-statement` is not found in the HTML.
 *
 * @param {string} html
 * @param {{ contestId?: number, index?: string, name?: string, group?: string, url?: string }} [problemMeta]
 */
export function parseProblemStatement(html, problemMeta = {}) {
  const doc = cfParseHtml(html);
  const root = cfFindFirst(
    doc,
    (n) => n.type === "element" && cfHasClass(n, "problem-statement")
  );
  if (!root) return null;

  const header = cfFindFirst(root, (n) => n.type === "element" && cfHasClass(n, "header"));
  const titleNode = header
    ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "title"))
    : null;
  const timeNode = header
    ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "time-limit"))
    : null;
  const memNode = header
    ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "memory-limit"))
    : null;
  const inFileNode = header
    ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "input-file"))
    : null;
  const outFileNode = header
    ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "output-file"))
    : null;

  const rawTitle = titleNode ? cfTextContent(titleNode).replace(/\s+/g, " ").trim() : "";
  const key = problemKey(problemMeta) || "";
  const name = rawTitle || problemMeta.name || key || "Codeforces Problem";
  const url = problemMeta.url || problemUrl(problemMeta);
  const group = cfExtractContestGroup(doc, problemMeta.group);

  const timeText = timeNode ? cfTextWithoutClass(timeNode, "property-title") : "";
  const memText = memNode ? cfTextWithoutClass(memNode, "property-title") : "";
  const inFileText = inFileNode ? cfTextWithoutClass(inFileNode, "property-title") : "";
  const outFileText = outFileNode ? cfTextWithoutClass(outFileNode, "property-title") : "";

  const timeLimitMs = cfParseTimeLimitMs(timeText);
  const memoryLimitMb = cfParseMemoryLimitMb(memText);
  const input = cfParseIoSpec(inFileText, true);
  const output = cfParseIoSpec(outFileText, false);
  const samples = cfExtractSamples(root);

  const sections = [];
  let interactive = false;

  for (const child of root.children || []) {
    if (child.type !== "element") continue;
    if (cfHasClass(child, "header") || cfHasClass(child, "sample-tests")) continue;

    let kind = "statement";
    let title = "";

    if (cfHasClass(child, "epigraph")) {
      kind = "epigraph";
      title = "";
    } else if (cfHasClass(child, "input-specification")) {
      kind = "input";
      title = cfExtractSectionTitle(child, "Input");
    } else if (cfHasClass(child, "output-specification")) {
      kind = "output";
      title = cfExtractSectionTitle(child, "Output");
    } else if (cfHasClass(child, "interaction")) {
      kind = "interaction";
      title = cfExtractSectionTitle(child, "Interaction");
      interactive = true;
    } else if (cfHasClass(child, "scoring")) {
      kind = "scoring";
      title = cfExtractSectionTitle(child, "Scoring");
    } else if (cfHasClass(child, "note")) {
      kind = "note";
      title = cfExtractSectionTitle(child, "Note");
    } else {
      kind = "statement";
      title = cfExtractSectionTitle(child, "");
    }

    const sanitizedChildren = [];
    for (const sub of child.children || []) {
      sanitizedChildren.push(...cfSanitizeNode(sub, false));
    }

    if (cfHasMeaningfulContent(sanitizedChildren)) {
      sections.push({ kind, title, nodes: sanitizedChildren });
    }
  }

  // Secondary interactive heuristic: some older CF interactive problems omit .interaction class
  if (!interactive) {
    const rawStatementText = cfTextContent(root).toLowerCase();
    if (
      rawStatementText.includes("this is an interactive problem") ||
      rawStatementText.includes("this is an interactive task")
    ) {
      interactive = true;
    }
  }

  return {
    key,
    contestId: problemMeta.contestId ?? null,
    index: problemMeta.index ? String(problemMeta.index).trim().toUpperCase() : "",
    name,
    group,
    url,
    timeLimitMs,
    memoryLimitMb,
    interactive,
    input,
    output,
    samples,
    sections,
  };
}

function cfCreateTimeoutSignal(timeoutMs) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(timeoutMs);
  }
  return undefined;
}

/**
 * Fetch and parse a Codeforces problem statement with graceful Cloudflare/403/timeout handling.
 * @param {{ contestId: number, index: string, name?: string }} problem
 * @param {typeof fetch} [fetchFn]
 * @param {{ timeoutMs?: number }} [options]
 */
export async function fetchProblemStatement(
  problem,
  fetchFn = globalThis.fetch,
  options = {}
) {
  if (!problem || problem.contestId == null || !problem.index) {
    return {
      ok: false,
      cloudflare: false,
      error: "Invalid problem metadata.",
    };
  }

  const url = problemUrl(problem);
  const timeoutMs = Number.isFinite(options.timeoutMs)
    ? options.timeoutMs
    : CF_STATEMENT_TIMEOUT_MS;

  try {
    const fetchOpts = {
      credentials: "include",
      cache: "no-store",
    };
    const signal = cfCreateTimeoutSignal(timeoutMs);
    if (signal) fetchOpts.signal = signal;

    const res = await fetchFn(url, fetchOpts);
    const html = await res.text();
    const cfMitigated =
      typeof res.headers?.get === "function" ? res.headers.get("cf-mitigated") || "" : "";

    if (res.status === 429) {
      return {
        ok: false,
        cloudflare: false,
        rateLimited: true,
        status: 429,
        error: "Codeforces rate limit reached. Please try again in a moment.",
      };
    }

    if (isCloudflareChallenge(html, res.status, cfMitigated)) {
      return {
        ok: false,
        cloudflare: true,
        status: res.status,
        error: "Codeforces requires a browser check to load this statement.",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        cloudflare: false,
        status: res.status,
        error: `Codeforces returned HTTP ${res.status}.`,
      };
    }

    const statement = parseProblemStatement(html, { ...problem, url });
    if (!statement) {
      return {
        ok: false,
        cloudflare: false,
        status: res.status,
        error: "Problem statement was not found in the Codeforces response.",
      };
    }

    return {
      ok: true,
      cloudflare: false,
      status: res.status,
      statement,
    };
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return {
      ok: false,
      cloudflare: false,
      error: isTimeout
        ? "Timed out while loading problem statement from Codeforces."
        : `Failed to fetch problem statement: ${err?.message || String(err)}`,
    };
  }
}
