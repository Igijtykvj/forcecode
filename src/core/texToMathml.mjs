/**
 * Zero-dependency recursive-descent TeX -> MathML AST converter for Forcecode.
 * Outputs a safe structured MathML node tree ({ ns: "mathml", tag, attrs, children, text })
 * so browser.xhtml can render via document.createElementNS without innerHTML or CSP issues.
 */

const TEX_GREEK_LOWER = {
  alpha: "\u03B1",
  beta: "\u03B2",
  gamma: "\u03B3",
  delta: "\u03B4",
  epsilon: "\u03F5",
  varepsilon: "\u03B5",
  zeta: "\u03B6",
  eta: "\u03B7",
  theta: "\u03B8",
  vartheta: "\u03D1",
  iota: "\u03B9",
  kappa: "\u03BA",
  lambda: "\u03BB",
  mu: "\u03BC",
  nu: "\u03BD",
  xi: "\u03BE",
  pi: "\u03C0",
  varpi: "\u03D6",
  rho: "\u03C1",
  varrho: "\u03F1",
  sigma: "\u03C3",
  varsigma: "\u03C2",
  tau: "\u03C4",
  upsilon: "\u03C5",
  phi: "\u03D5",
  varphi: "\u03C6",
  chi: "\u03C7",
  psi: "\u03C8",
  omega: "\u03C9",
};

const TEX_GREEK_UPPER = {
  Gamma: "\u0393",
  Delta: "\u0394",
  Theta: "\u0398",
  Lambda: "\u039B",
  Xi: "\u039E",
  Pi: "\u03A0",
  Sigma: "\u03A3",
  Upsilon: "\u03A5",
  Phi: "\u03A6",
  Psi: "\u03A8",
  Omega: "\u03A9",
};

const TEX_OPERATORS = {
  le: "\u2264",
  leq: "\u2264",
  leqslant: "\u2264",
  ge: "\u2265",
  geq: "\u2265",
  geqslant: "\u2265",
  ne: "\u2260",
  neq: "\u2260",
  approx: "\u2248",
  equiv: "\u2261",
  sim: "\u223C",
  simeq: "\u2243",
  cong: "\u2245",
  propto: "\u221D",
  cdot: "\u22C5",
  cdotp: "\u22C5",
  cdots: "\u22EF",
  ldots: "\u2026",
  dots: "\u2026",
  vdots: "\u22EE",
  ddots: "\u22F1",
  times: "\u00D7",
  div: "\u00F7",
  pm: "\u00B1",
  mp: "\u2213",
  oplus: "\u2295",
  otimes: "\u2297",
  odot: "\u2299",
  ast: "\u2217",
  star: "\u22C6",
  circ: "\u2218",
  bullet: "\u2022",
  to: "\u2192",
  rightarrow: "\u2192",
  longrightarrow: "\u27F6",
  leftarrow: "\u2190",
  longleftarrow: "\u27F5",
  leftrightarrow: "\u2194",
  longleftrightarrow: "\u27F7",
  Rightarrow: "\u21D2",
  implies: "\u21D2",
  Leftarrow: "\u21D0",
  Leftrightarrow: "\u21D4",
  iff: "\u21D4",
  mapsto: "\u21A6",
  uparrow: "\u2191",
  downarrow: "\u2193",
  in: "\u2208",
  notin: "\u2209",
  ni: "\u220B",
  subset: "\u2282",
  subseteq: "\u2286",
  supset: "\u2283",
  supseteq: "\u2287",
  nsubseteq: "\u2288",
  cup: "\u222A",
  cap: "\u2229",
  setminus: "\u2216",
  forall: "\u2200",
  exists: "\u2203",
  nexists: "\u2204",
  neg: "\u00AC",
  lnot: "\u00AC",
  land: "\u2227",
  wedge: "\u2227",
  lor: "\u2228",
  vee: "\u2228",
  mid: "\u2223",
  nmid: "\u2224",
  parallel: "\u2225",
  perp: "\u22A5",
  angle: "\u2220",
  triangle: "\u25B3",
  partial: "\u2202",
  nabla: "\u2207",
  prime: "\u2032",
  lfloor: "\u230A",
  rfloor: "\u230B",
  lceil: "\u2308",
  rceil: "\u2309",
  langle: "\u27E8",
  rangle: "\u27E9",
  lbrace: "{",
  rbrace: "}",
  vert: "|",
  Vert: "\u2016",
  backslash: "\\",
  colon: ":",
  lt: "<",
  gt: ">",
  ll: "\u226A",
  gg: "\u226B",
  prec: "\u227A",
  succ: "\u227B",
  preceq: "\u2AAF",
  succeq: "\u2AB0",
};

const TEX_CONSTANTS = {
  infty: "\u221E",
  emptyset: "\u2205",
  varnothing: "\u2205",
  ell: "\u2113",
  aleph: "\u2135",
  hbar: "\u210F",
};

const TEX_BIG_OPERATORS = {
  sum: "\u2211",
  prod: "\u220F",
  coprod: "\u2210",
  int: "\u222B",
  iint: "\u222C",
  iiint: "\u222D",
  oint: "\u222E",
  bigcup: "\u22C3",
  bigcap: "\u22C2",
  bigoplus: "\u2A01",
  bigotimes: "\u2A02",
  bigwedge: "\u22C0",
  bigvee: "\u22C1",
  bigsqcup: "\u2A06",
};

const TEX_NAMED_FUNCTIONS = new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "lg",
  "exp",
  "min",
  "max",
  "inf",
  "sup",
  "lim",
  "limsup",
  "liminf",
  "gcd",
  "lcm",
  "deg",
  "det",
  "dim",
  "ker",
  "arg",
  "Pr",
  "hom",
  "sgn",
  "mex",
]);

const TEX_ACCENTS = {
  overline: { tag: "mover", op: "\u00AF", stretchy: true },
  underline: { tag: "munder", op: "\u0332", stretchy: true },
  bar: { tag: "mover", op: "\u00AF", stretchy: false },
  hat: { tag: "mover", op: "^", stretchy: false },
  widehat: { tag: "mover", op: "^", stretchy: true },
  tilde: { tag: "mover", op: "~", stretchy: false },
  widetilde: { tag: "mover", op: "~", stretchy: true },
  vec: { tag: "mover", op: "\u2192", stretchy: false },
  overrightarrow: { tag: "mover", op: "\u2192", stretchy: true },
  overleftarrow: { tag: "mover", op: "\u2190", stretchy: true },
  dot: { tag: "mover", op: "\u02D9", stretchy: false },
  ddot: { tag: "mover", op: "\u00A8", stretchy: false },
  overbrace: { tag: "mover", op: "\u23DE", stretchy: true },
  underbrace: { tag: "munder", op: "\u23DF", stretchy: true },
};

const TEX_FONT_VARIANTS = {
  mathrm: "normal",
  rm: "normal",
  mathbf: "bold",
  bf: "bold",
  boldsymbol: "bold",
  mathit: "italic",
  it: "italic",
  mathcal: "script",
  mathbb: "double-struck",
  mathsf: "sans-serif",
  mathtt: "monospace",
  mathfrak: "fraktur",
};

const TEX_BLACKBOARD_MAP = {
  C: "\u2102",
  H: "\u210D",
  N: "\u2115",
  P: "\u2119",
  Q: "\u211A",
  R: "\u211D",
  Z: "\u2124",
};

const TEX_SPACES = {
  ",": "0.167em",
  ":": "0.222em",
  ";": "0.278em",
  "!": "-0.167em",
  " ": "0.25em",
  quad: "1em",
  qquad: "2em",
  enspace: "0.5em",
  thinspace: "0.167em",
};

const TEX_ESCAPED_CHARS = {
  "{": "{",
  "}": "}",
  "%": "%",
  "_": "_",
  "&": "&",
  "$": "$",
  "#": "#",
  "|": "\u2016",
};

const TEX_MATRIX_DELIMS = {
  pmatrix: ["(", ")"],
  bmatrix: ["[", "]"],
  Bmatrix: ["{", "}"],
  vmatrix: ["|", "|"],
  Vmatrix: ["\u2016", "\u2016"],
  matrix: [null, null],
  smallmatrix: [null, null],
  array: [null, null],
  aligned: [null, null],
  align: [null, null],
  "align*": [null, null],
  gathered: [null, null],
  gather: [null, null],
  cases: ["{", null],
};

const TEX_IGNORED_COMMANDS = new Set([
  "displaystyle",
  "textstyle",
  "scriptstyle",
  "scriptscriptstyle",
  "limits",
  "nolimits",
  "big",
  "Big",
  "bigg",
  "Bigg",
  "bigl",
  "bigr",
  "Bigl",
  "Bigr",
  "biggl",
  "biggr",
  "Biggl",
  "Biggr",
  "bigm",
  "Bigm",
  "relax",
  "nonumber",
  "notag",
  "mathstrut",
]);

function texEl(tag, children = [], attrs = {}) {
  return { ns: "mathml", tag, attrs, children };
}

function texLeaf(tag, text, attrs = {}) {
  return { ns: "mathml", tag, attrs, text };
}

function texWrapRow(nodes) {
  if (!nodes || nodes.length === 0) return texEl("mrow", []);
  if (nodes.length === 1) return nodes[0];
  return texEl("mrow", nodes);
}

function texTokenize(input) {
  const tokens = [];
  const src = String(input || "");
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    // Skip whitespace
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    // Comment to end of line
    if (ch === "%") {
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }

    // Command
    if (ch === "\\") {
      if (i + 1 >= src.length) {
        tokens.push({ type: "op", value: "\\" });
        i += 1;
        continue;
      }
      const next = src[i + 1];
      if (/[a-zA-Z]/.test(next)) {
        let j = i + 2;
        while (j < src.length && /[a-zA-Z]/.test(src[j])) j += 1;
        const name = src.slice(i + 1, j);
        // Capture raw brace content for text commands to preserve spaces
        if (
          name === "text" ||
          name === "textrm" ||
          name === "textbf" ||
          name === "textit" ||
          name === "texttt" ||
          name === "mbox" ||
          name === "operatorname"
        ) {
          let k = j;
          while (k < src.length && (src[k] === " " || src[k] === "\t")) k += 1;
          if (src[k] === "{") {
            let depth = 1;
            let m = k + 1;
            while (m < src.length && depth > 0) {
              if (src[m] === "\\" && m + 1 < src.length) {
                m += 2;
                continue;
              }
              if (src[m] === "{") depth += 1;
              else if (src[m] === "}") depth -= 1;
              m += 1;
            }
            const rawText = src.slice(k + 1, Math.max(k + 1, m - 1));
            tokens.push({ type: "rawtext", cmd: name, value: rawText });
            i = m;
            continue;
          }
        }
        tokens.push({ type: "cmd", value: name });
        i = j;
        continue;
      }

      if (next === "\\") {
        tokens.push({ type: "newline", value: "\\\\" });
        i += 2;
        continue;
      }

      tokens.push({ type: "cmd", value: next });
      i += 2;
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[0-9]/.test(src[j])) j += 1;
      if (src[j] === "." && j + 1 < src.length && /[0-9]/.test(src[j + 1])) {
        j += 1;
        while (j < src.length && /[0-9]/.test(src[j])) j += 1;
      }
      tokens.push({ type: "num", value: src.slice(i, j) });
      i = j;
      continue;
    }

    // ASCII identifier letter
    if (/[a-zA-Z]/.test(ch)) {
      tokens.push({ type: "ident", value: ch });
      i += 1;
      continue;
    }

    // Structural punctuation
    if (ch === "{" || ch === "}" || ch === "^" || ch === "_" || ch === "&" || ch === "'") {
      tokens.push({ type: ch, value: ch });
      i += 1;
      continue;
    }

    // Other symbols/operators
    tokens.push({ type: "op", value: ch });
    i += 1;
  }

  return tokens;
}

function texApplyVariant(node, variant) {
  if (!node) return node;
  if (node.tag === "mi" || node.tag === "mn" || node.tag === "mtext") {
    let text = node.text || "";
    if (variant === "double-struck" && TEX_BLACKBOARD_MAP[text]) {
      return texLeaf("mi", TEX_BLACKBOARD_MAP[text], { ...node.attrs });
    }
    return texLeaf(node.tag, text, { ...node.attrs, mathvariant: variant });
  }
  if (Array.isArray(node.children)) {
    return texEl(
      node.tag,
      node.children.map((c) => texApplyVariant(c, variant)),
      { ...node.attrs }
    );
  }
  return node;
}

function texCreateParser(tokens, display) {
  let pos = 0;

  function peek(offset = 0) {
    return tokens[pos + offset] || null;
  }

  function next() {
    return tokens[pos++] || null;
  }

  function readDelimiter() {
    const tok = next();
    if (!tok) return null;
    if (tok.type === "op") {
      if (tok.value === ".") return "";
      return tok.value;
    }
    if (tok.type === "cmd") {
      if (TEX_ESCAPED_CHARS[tok.value]) return TEX_ESCAPED_CHARS[tok.value];
      if (TEX_OPERATORS[tok.value]) return TEX_OPERATORS[tok.value];
      return tok.value;
    }
    return tok.value || "";
  }

  function parseGroupOrAtom() {
    const tok = peek();
    if (!tok) return texEl("mrow", []);
    if (tok.type === "{") {
      next();
      const inner = parseSequence((t) => t.type === "}");
      if (peek()?.type === "}") next();
      return texWrapRow(inner);
    }
    const atom = parseAtom();
    return atom || texEl("mrow", []);
  }

  function parseOptionalBracket() {
    if (peek()?.type === "op" && peek().value === "[") {
      next();
      const inner = parseSequence((t) => t.type === "op" && t.value === "]");
      if (peek()?.type === "op" && peek().value === "]") next();
      return texWrapRow(inner);
    }
    return null;
  }

  function parseEnvironment(envName) {
    // Skip column alignment specifier for \begin{array}{cc}
    if (envName === "array" && peek()?.type === "{") {
      parseGroupOrAtom();
    }

    const rows = [];
    let currentRow = [];
    let currentCell = [];

    while (pos < tokens.length) {
      const tok = peek();
      if (tok.type === "cmd" && tok.value === "end") {
        next();
        const endNameNode = parseGroupOrAtom();
        void endNameNode;
        break;
      }
      if (tok.type === "&") {
        next();
        currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
        currentCell = [];
        continue;
      }
      if (tok.type === "newline") {
        next();
        currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
        rows.push(texEl("mtr", currentRow));
        currentRow = [];
        currentCell = [];
        continue;
      }
      const expr = parseExpressionItem();
      if (expr) currentCell.push(expr);
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
      rows.push(texEl("mtr", currentRow));
    }

    const tableAttrs = envName === "cases" ? { columnalign: "left left" } : {};
    const table = texEl("mtable", rows, tableAttrs);
    const delims = TEX_MATRIX_DELIMS[envName];
    if (delims) {
      const children = [];
      if (delims[0]) children.push(texLeaf("mo", delims[0], { stretchy: "true", fence: "true" }));
      children.push(table);
      if (delims[1]) children.push(texLeaf("mo", delims[1], { stretchy: "true", fence: "true" }));
      return texWrapRow(children);
    }
    return table;
  }

  function parseAtom() {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === "{") {
      next();
      const inner = parseSequence((t) => t.type === "}");
      if (peek()?.type === "}") next();
      return texWrapRow(inner);
    }

    if (tok.type === "num") {
      next();
      return texLeaf("mn", tok.value);
    }

    if (tok.type === "ident") {
      next();
      return texLeaf("mi", tok.value);
    }

    if (tok.type === "op") {
      next();
      const val = tok.value === "-" ? "\u2212" : tok.value;
      return texLeaf("mo", val);
    }

    if (tok.type === "rawtext") {
      next();
      const variant =
        tok.cmd === "textbf"
          ? "bold"
          : tok.cmd === "textit"
          ? "italic"
          : tok.cmd === "texttt"
          ? "monospace"
          : null;
      const attrs = variant ? { mathvariant: variant } : {};
      if (tok.cmd === "operatorname") {
        return texLeaf("mi", tok.value.trim(), { mathvariant: "normal" });
      }
      return texLeaf("mtext", tok.value, attrs);
    }

    if (tok.type === "cmd") {
      next();
      const cmd = tok.value;

      if (TEX_IGNORED_COMMANDS.has(cmd)) {
        return null;
      }

      if (TEX_SPACES[cmd]) {
        return texEl("mspace", [], { width: TEX_SPACES[cmd] });
      }

      if (TEX_ESCAPED_CHARS[cmd]) {
        return texLeaf("mo", TEX_ESCAPED_CHARS[cmd]);
      }

      if (TEX_GREEK_LOWER[cmd]) {
        return texLeaf("mi", TEX_GREEK_LOWER[cmd]);
      }

      if (TEX_GREEK_UPPER[cmd]) {
        return texLeaf("mi", TEX_GREEK_UPPER[cmd], { mathvariant: "normal" });
      }

      if (TEX_CONSTANTS[cmd]) {
        return texLeaf("mi", TEX_CONSTANTS[cmd], { mathvariant: "normal" });
      }

      if (TEX_BIG_OPERATORS[cmd]) {
        return texLeaf("mo", TEX_BIG_OPERATORS[cmd], {
          largeop: "true",
          movablelimits: display ? "false" : "true",
          "data-bigop": "true",
        });
      }

      if (TEX_OPERATORS[cmd]) {
        return texLeaf("mo", TEX_OPERATORS[cmd]);
      }

      if (TEX_NAMED_FUNCTIONS.has(cmd)) {
        return texLeaf("mi", cmd, { mathvariant: "normal" });
      }

      if (cmd === "bmod") {
        return texLeaf("mo", "mod", { lspace: "0.22em", rspace: "0.22em" });
      }

      if (cmd === "pmod") {
        const arg = parseGroupOrAtom();
        return texEl("mrow", [
          texEl("mspace", [], { width: "0.45em" }),
          texLeaf("mo", "("),
          texLeaf("mi", "mod", { mathvariant: "normal" }),
          texEl("mspace", [], { width: "0.25em" }),
          arg,
          texLeaf("mo", ")"),
        ]);
      }

      if (cmd === "mod") {
        const arg = parseGroupOrAtom();
        return texEl("mrow", [
          texEl("mspace", [], { width: "0.45em" }),
          texLeaf("mi", "mod", { mathvariant: "normal" }),
          texEl("mspace", [], { width: "0.25em" }),
          arg,
        ]);
      }

      if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac" || cmd === "cfrac") {
        const num = parseGroupOrAtom();
        const den = parseGroupOrAtom();
        return texEl("mfrac", [num, den]);
      }

      if (cmd === "binom" || cmd === "dbinom" || cmd === "tbinom") {
        const top = parseGroupOrAtom();
        const bot = parseGroupOrAtom();
        return texEl("mrow", [
          texLeaf("mo", "(", { stretchy: "true", fence: "true" }),
          texEl("mfrac", [top, bot], { linethickness: "0" }),
          texLeaf("mo", ")", { stretchy: "true", fence: "true" }),
        ]);
      }

      if (cmd === "sqrt") {
        const opt = parseOptionalBracket();
        const body = parseGroupOrAtom();
        if (opt) {
          return texEl("mroot", [body, opt]);
        }
        return texEl("msqrt", [body]);
      }

      if (cmd === "left") {
        const openDelim = readDelimiter();
        const inner = parseSequence((t) => t.type === "cmd" && t.value === "right");
        let closeDelim = "";
        if (peek()?.type === "cmd" && peek().value === "right") {
          next();
          closeDelim = readDelimiter() || "";
        }
        const children = [];
        if (openDelim) {
          children.push(texLeaf("mo", openDelim, { stretchy: "true", fence: "true" }));
        }
        children.push(...inner);
        if (closeDelim) {
          children.push(texLeaf("mo", closeDelim, { stretchy: "true", fence: "true" }));
        }
        return texEl("mrow", children);
      }

      if (cmd === "right") {
        // Stray \right without matching \left
        const d = readDelimiter();
        return d ? texLeaf("mo", d) : null;
      }

      if (TEX_ACCENTS[cmd]) {
        const spec = TEX_ACCENTS[cmd];
        const base = parseGroupOrAtom();
        return texEl(
          spec.tag,
          [base, texLeaf("mo", spec.op, { stretchy: spec.stretchy ? "true" : "false" })],
          { accent: spec.tag === "mover" ? "true" : "false" }
        );
      }

      if (TEX_FONT_VARIANTS[cmd]) {
        const variant = TEX_FONT_VARIANTS[cmd];
        const arg = parseGroupOrAtom();
        return texApplyVariant(arg, variant);
      }

      if (cmd === "begin") {
        let envName = "";
        if (peek()?.type === "{") {
          next();
          while (peek() && peek().type !== "}") {
            envName += next().value;
          }
          if (peek()?.type === "}") next();
        }
        return parseEnvironment(envName.trim());
      }

      if (cmd === "not") {
        const nextTok = peek();
        if (nextTok?.type === "cmd" && nextTok.value === "in") {
          next();
          return texLeaf("mo", "\u2209");
        }
        if (nextTok?.type === "op" && nextTok.value === "=") {
          next();
          return texLeaf("mo", "\u2260");
        }
        return texLeaf("mo", "\u00AC");
      }

      // Graceful fallback for unknown commands: never throw or drop content
      return texLeaf("mtext", `\\${cmd}`, { class: "fc-tex-fallback" });
    }

    // Consume unexpected token safely
    next();
    return texLeaf("mtext", tok.value || "");
  }

  function parseExpressionItem() {
    let base = parseAtom();
    if (!base) return null;

    let sub = null;
    let sup = null;

    while (pos < tokens.length) {
      const tok = peek();
      if (tok.type === "'") {
        let primes = "";
        while (peek()?.type === "'") {
          next();
          primes += "\u2032";
        }
        const primeNode = texLeaf("mo", primes);
        sup = sup ? texEl("mrow", [sup, primeNode]) : primeNode;
        continue;
      }
      if (tok.type === "_") {
        next();
        sub = parseGroupOrAtom();
        continue;
      }
      if (tok.type === "^") {
        next();
        sup = parseGroupOrAtom();
        continue;
      }
      if (tok.type === "cmd" && (tok.value === "limits" || tok.value === "nolimits")) {
        next();
        continue;
      }
      break;
    }

    if (sub || sup) {
      const isBigOp = base.attrs && base.attrs["data-bigop"] === "true";
      const cleanBase = isBigOp
        ? texLeaf(base.tag, base.text, {
            largeop: base.attrs.largeop,
            movablelimits: base.attrs.movablelimits,
          })
        : base;

      if (isBigOp && display) {
        if (sub && sup) return texEl("munderover", [cleanBase, sub, sup]);
        if (sub) return texEl("munder", [cleanBase, sub]);
        return texEl("mover", [cleanBase, sup]);
      }

      if (sub && sup) return texEl("msubsup", [cleanBase, sub, sup]);
      if (sub) return texEl("msub", [cleanBase, sub]);
      return texEl("msup", [cleanBase, sup]);
    }

    if (base.attrs && base.attrs["data-bigop"]) {
      return texLeaf(base.tag, base.text, {
        largeop: base.attrs.largeop,
        movablelimits: base.attrs.movablelimits,
      });
    }

    return base;
  }

  function parseSequence(stopPredicate) {
    const items = [];
    while (pos < tokens.length) {
      const tok = peek();
      if (stopPredicate && stopPredicate(tok)) break;
      if (tok.type === "}" || tok.type === "&" || tok.type === "newline") break;
      if (tok.type === "cmd" && tok.value === "end") break;

      const item = parseExpressionItem();
      if (item) items.push(item);
    }
    return items;
  }

  return {
    parse() {
      return parseSequence(null);
    },
  };
}

/**
 * Convert a TeX math expression (without surrounding $$$ delimiters) into a safe MathML node tree.
 * @param {string} tex
 * @param {{ display?: boolean }} [options]
 * @returns {{ ns: "mathml", tag: "math", attrs: Record<string, string>, children: Array }}
 */
export function texToMathml(tex, options = {}) {
  const display = Boolean(options.display);
  const cleaned = String(tex ?? "").trim();
  const attrs = { display: display ? "block" : "inline" };

  if (!cleaned) {
    return texEl("math", [], attrs);
  }

  try {
    const tokens = texTokenize(cleaned);
    const parser = texCreateParser(tokens, display);
    const children = parser.parse();
    return texEl("math", children, attrs);
  } catch {
    return texEl("math", [texLeaf("mtext", cleaned, { class: "fc-tex-fallback" })], attrs);
  }
}
