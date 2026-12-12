/* AI-Mentra server: SigmaLock + API (generated from index.html) */
/* SigmaLock · SLMath — математикалық өрнектерді талдау және алгебралық эквиваленттілікті тексеру.
   LaTeX (\frac, \sqrt, ^{}, \cdot, \pi, \sin ...) және қарапайым жазу (1/2, x^2+2x+1, sqrt(x)) қолдайды.
   Эквиваленттілік: екі өрнек айнымалылардың көптеген кездейсоқ мәндерінде бірдей мән қабылдаса — тең
   (CAS жүйелеріндегі «numerical identity testing» әдісі; рационал тұрақтылар үшін нақты салыстыру). */
var SLMath = (function () {
  "use strict";
  var FUNCS = { sin: 1, cos: 1, tan: 1, tg: 1, cot: 1, ctg: 1, sec: 1, csc: 1, cosec: 1, arcsin: 1, arccos: 1, arctan: 1, arctg: 1, arccot: 1, arcctg: 1,
    sinh: 1, cosh: 1, tanh: 1, sh: 1, ch: 1, th: 1, ln: 1, lg: 1, log: 1, exp: 1, sqrt: 1, abs: 1, sgn: 1, sign: 1,
    asin: 1, acos: 1, atan: 1, acot: 1, arcsinh: 1, arccosh: 1, arctanh: 1, arsh: 1, arch: 1, arth: 1, asinh: 1, acosh: 1, atanh: 1,
    floor: 1, ceil: 1, binom: 1, perm: 1, sumop: 1, prodop: 1 };
  var GREEK = ["alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta", "theta", "vartheta", "lambda", "mu", "nu", "xi", "rho", "sigma", "tau", "phi", "varphi", "chi", "psi", "omega"];
  var FNAMES = Object.keys(FUNCS).sort(function (a, b) { return b.length - a.length; });

  function SLErr(msg, pos) { var e = new Error(msg); e.slmath = true; e.pos = pos; return e; }

  /* ---------- 1. LaTeX → бір ізді мәтін ---------- */
  function readGroup(s, i) { // s[i] === '{'  → [content, nextIndex]
    var d = 0, j = i;
    for (; j < s.length; j++) { if (s[j] === "{") d++; else if (s[j] === "}") { d--; if (d === 0) return [s.slice(i + 1, j), j + 1]; } }
    throw SLErr("Жақша жабылмаған: {", i);
  }
  function readArg(s, i) { // аргумент: {…} немесе бір таңба
    while (s[i] === " ") i++;
    if (s[i] === "{") return readGroup(s, i);
    if (s[i] === "\\") { var m = /^\\[a-zA-Z]+/.exec(s.slice(i)); if (m) return [m[0], i + m[0].length]; }
    if (i >= s.length) throw SLErr("Аргумент жоқ", i);
    return [s[i], i + 1];
  }
  function normalize(src) {
    var s = String(src == null ? "" : src);
    s = s.replace(/\\var(phi|epsilon|theta|rho|sigma|kappa)(?![a-zA-Z])/g, "\\$1")
      .replace(/\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|°/g, "*(pi/180)").replace(/\\%|%/g, "*(1/100)")
      .replace(/\\neq(?![a-z])|\\ne(?![a-z])|≠/g, "!=").replace(/\\cup(?![a-z])|∪/g, "∪").replace(/\\in(?![a-z])|∈/g, "∈")
      .replace(/\\lfloor/g, "floor(").replace(/\\rfloor/g, ")").replace(/\\lceil/g, "ceil(").replace(/\\rceil/g, ")")
      .replace(/(^|[^a-zA-Z\\])([CA])_(?:\{([^{}]*)\}|([0-9a-z]+))\^(?:\{([^{}]*)\}|([0-9a-z]))/g, function (m, pre, L, a1, a2, b1, b2) { return pre + (L === "C" ? "binom" : "perm") + "((" + (a1 || a2) + "),(" + (b1 || b2) + "))"; })
      .replace(/\$\$?/g, "").replace(/\\displaystyle|\\textstyle/g, "").replace(/\\left|\\right|\\bigl|\\bigr|\\Bigl|\\Bigr|\\big|\\Big/g, "")
      .replace(/\\[,;:! ]|\\quad|\\qquad|~/g, " ").replace(/\\(?:mathrm|operatorname|text|mathit)\{([^{}]*)\}/g, "$1")
      .replace(/\\(?:cdot|times|ast)/g, "*").replace(/[·×∙]/g, "*").replace(/\\div|÷/g, "/").replace(/−|–/g, "-")
      .replace(/\\lbrace|\\\{/g, "⦃").replace(/\\rbrace|\\\}/g, "⦄").replace(/\\lvert|\\rvert|\\vert|\\mid/g, "|")
      .replace(/\\\[|\\\]/g, "").replace(/\\\(|\\\)/g, "").replace(/π|\\pi(?![a-zA-Z])/g, "pi").replace(/√/g, "sqrt")
      .replace(/(\d),(\d)/g, "$1.$2").replace(/\\infty|∞/g, "Infinity").replace(/\\le(?:q)?(?![a-z])|≤/g, "<=").replace(/\\ge(?:q)?(?![a-z])|≥/g, ">=");
    var out = "", i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (ch === "\\") {
        var m = /^\\([a-zA-Z]+)/.exec(s.slice(i));
        if (!m) { i++; continue; }
        var cmd = m[1]; i += m[0].length;
        if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac" || cmd === "cfrac") {
          var a = readArg(s, i); var b = readArg(s, a[1]); i = b[1];
          out += "((" + normalize(a[0]) + ")/(" + normalize(b[0]) + "))";
        } else if (cmd === "sqrt") {
          while (s[i] === " ") i++;
          if (s[i] === "[") { var k = s.indexOf("]", i); var n = s.slice(i + 1, k); var r = readArg(s, k + 1); i = r[1]; out += "root((" + normalize(r[0]) + "),(" + normalize(n) + "))"; }
          else { var r2 = readArg(s, i); i = r2[1]; out += "sqrt(" + normalize(r2[0]) + ")"; }
        } else if (cmd === "binom" || cmd === "tbinom" || cmd === "dbinom") {
          var ba = readArg(s, i); var bb = readArg(s, ba[1]); i = bb[1];
          out += " binom((" + normalize(ba[0]) + "),(" + normalize(bb[0]) + ")) ";
        } else if (cmd === "sum" || cmd === "prod") {
          while (s[i] === " ") i++;
          var lo = "", hi = "";
          for (var rr = 0; rr < 2; rr++) { while (s[i] === " ") i++; if (s[i] === "_") { var ra = readArg(s, i + 1); lo = ra[0]; i = ra[1]; } else if (s[i] === "^") { var rb = readArg(s, i + 1); hi = rb[0]; i = rb[1]; } }
          var eq = lo.indexOf("="); if (eq < 0 || !hi) throw SLErr("\\" + cmd + " шектері: \\" + cmd + "_{n=1}^{N} түрінде жазыңыз", i);
          out += " " + (cmd === "sum" ? "sumop" : "prodop") + "(" + lo.slice(0, eq).trim() + "," + normalize(lo.slice(eq + 1)) + "," + normalize(hi) + ") ";
        } else if (FUNCS[cmd]) { out += " " + cmd + " ";
        } else if (GREEK.indexOf(cmd) >= 0) { out += " " + cmd + " ";
        } else if (cmd === "e" || cmd === "mathrm") { out += " e ";
        } else { /* таныс емес команда — елемейміз */ }
      } else if (ch === "{") { var g = readGroup(s, i); out += "(" + normalize(g[0]) + ")"; i = g[1];
      } else if (ch === "}") { i++;
      } else if (ch === "[") { out += "["; i++; } else if (ch === "]") { out += "]"; i++;
      } else { out += ch; i++; }
    }
    return out;
  }

  /* ---------- 2. Токенизация ---------- */
  function tokenize(s) {
    var t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
        if (!m) throw SLErr("Сан дұрыс емес", i);
        t.push({ k: "num", v: parseFloat(m[0]), raw: m[0], p: i }); i += m[0].length; continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        var rest = s.slice(i), hit = null;
        if (/^Infinity/.test(rest)) { t.push({ k: "num", v: Infinity, p: i }); i += 8; continue; }
        for (var f = 0; f < FNAMES.length; f++) if (rest.slice(0, FNAMES[f].length).toLowerCase() === FNAMES[f]) { hit = FNAMES[f]; break; }
        if (hit === "root") hit = null;
        if (/^root\(/.test(rest)) { t.push({ k: "fn", v: "root", p: i }); i += 4; continue; }
        if (hit) { t.push({ k: "fn", v: hit, p: i }); i += hit.length; continue; }
        var gr = null; for (var q = 0; q < GREEK.length; q++) if (rest.indexOf(GREEK[q]) === 0 && (!gr || GREEK[q].length > gr.length)) gr = GREEK[q];
        if (gr) { t.push({ k: "var", v: gr, p: i }); i += gr.length; continue; }
        if (/^pi/.test(rest)) { t.push({ k: "const", v: "pi", p: i }); i += 2; continue; }
        if (c === "e") { t.push({ k: "const", v: "e", p: i }); i++; continue; }
        var sub = /^_(?:\((\d+)\)|(\d+))/.exec(s.slice(i + 1));
        if (sub) { t.push({ k: "var", v: c + "_" + (sub[1] || sub[2]), p: i }); i += 1 + sub[0].length; continue; }
        t.push({ k: "var", v: c, p: i }); i++; continue;
      }
      if (c === "<" || c === ">") { var op = s[i + 1] === "=" ? c + "=" : c; t.push({ k: "rel", v: op, p: i }); i += op.length; continue; }
      if (c === "!" && s[i + 1] === "=") { t.push({ k: "rel", v: "!=", p: i }); i += 2; continue; }
      if (c === "=") { t.push({ k: "rel", v: "=", p: i }); i++; continue; }
      if ("+-*/^()!|_,".indexOf(c) >= 0) { t.push({ k: c, p: i }); i++; continue; }
      if (c === ";") { t.push({ k: ";", p: i }); i++; continue; }
      throw SLErr("Түсініксіз таңба: «" + c + "»", i);
    }
    return t;
  }

  /* ---------- 3. Синтаксистік талдау (рекурсивті түсу) ---------- */
  function Parser(tokens) { this.t = tokens; this.i = 0; this.absDepth = 0; }
  Parser.prototype.peek = function () { return this.t[this.i]; };
  Parser.prototype.next = function () { return this.t[this.i++]; };
  Parser.prototype.is = function (k) { var x = this.t[this.i]; return x && x.k === k; };
  Parser.prototype.expect = function (k) { var x = this.next(); if (!x || x.k !== k) throw SLErr("Күтілген таңба: «" + k + "»", x ? x.p : -1); return x; };
  Parser.prototype.startsPrimary = function () {
    var x = this.peek(); if (!x) return false;
    if (x.k === "|") return this.absDepth === 0;
    return x.k === "num" || x.k === "var" || x.k === "const" || x.k === "fn" || x.k === "(";
  };
  Parser.prototype.parseTop = function () {
    var a = this.parseExpr();
    if (this.is("rel")) { var r = this.next().v; var b = this.parseExpr(); a = { t: "rel", op: r, a: a, b: b }; }
    if (this.i < this.t.length) throw SLErr("Артық таңба", this.peek().p);
    return a;
  };
  Parser.prototype.parseExpr = function () {
    var n = this.parseTerm();
    while (this.is("+") || this.is("-")) { var op = this.next().k; var r = this.parseTerm(); n = { t: op === "+" ? "add" : "sub", a: n, b: r }; }
    return n;
  };
  Parser.prototype.parseTerm = function () {
    var n = this.parseUnary();
    for (;;) {
      if (this.is("*") || this.is("/")) { var op = this.next().k; var r = this.parseUnary(); n = { t: op === "*" ? "mul" : "div", a: n, b: r }; }
      else if (this.startsPrimary()) { var r2 = this.parsePower(); n = { t: "mul", a: n, b: r2 }; }
      else break;
    }
    return n;
  };
  Parser.prototype.parseUnary = function () {
    if (this.is("-")) { this.next(); return { t: "neg", a: this.parseUnary() }; }
    if (this.is("+")) { this.next(); return this.parseUnary(); }
    return this.parsePower();
  };
  Parser.prototype.parsePower = function () {
    var b = this.parsePostfix();
    if (this.is("^")) { this.next(); var e = this.parseUnary(); return { t: "pow", a: b, b: e }; }
    return b;
  };
  Parser.prototype.parsePostfix = function () {
    var n = this.parsePrimary();
    while (this.is("!")) { this.next(); n = { t: "fact", a: n }; }
    return n;
  };
  Parser.prototype.parseFnArg = function () {
    if (this.is("(")) { this.next(); var args = [this.parseExpr()]; while (this.is(",")) { this.next(); args.push(this.parseExpr()); } this.expect(")"); return args; }
    // жақшасыз: sin 2x, ln x — келесі көбейткіштер тізбегі
    var n = this.parsePower();
    while (this.peek() && (this.is("num") || this.is("var") || this.is("const"))) n = { t: "mul", a: n, b: this.parsePower() };
    return [n];
  };
  Parser.prototype.parsePrimary = function () {
    var x = this.next();
    if (!x) throw SLErr("Өрнек толық емес", -1);
    if (x.k === "num") return { t: "num", v: x.v, raw: x.raw };
    if (x.k === "const") return { t: "const", v: x.v };
    if (x.k === "var") return { t: "var", v: x.v };
    if (x.k === "(") { var e = this.parseExpr(); this.expect(")"); return e; }
    if (x.k === "|") { this.absDepth++; var a = this.parseExpr(); this.absDepth--; this.expect("|"); return { t: "fn", f: "abs", args: [a] }; }
    if (x.k === "fn") {
      var f = x.v, base = null, pw = null;
      if (f === "sumop" || f === "prodop") {
        var sa = this.parseFnArg();
        if (sa.length !== 3 || sa[0].t !== "var") throw SLErr("Қосынды шектері дұрыс емес", x.p);
        var body = this.parseFnArg();
        return { t: "sum", op: f, v: sa[0].v, a: sa[1], b: sa[2], body: body[0] };
      }
      if (this.is("_")) { this.next(); base = this.is("(") ? (this.next(), (function (p) { var e = p.parseExpr(); p.expect(")"); return e; })(this)) : this.parsePrimary(); }
      if (this.is("^")) { this.next(); pw = this.parseUnary(); }
      var args = this.parseFnArg();
      if (base) args = [args[0], base];
      var node = { t: "fn", f: f, args: args };
      if (pw) node = { t: "pow", a: node, b: pw };
      return node;
    }
    throw SLErr("Күтпеген таңба: «" + (x.v || x.k) + "»", x.p);
  };

  function splitTop(str, seps) { // тек сыртқы деңгейдегі бөлгіштер бойынша бөлу
    var out = [], d = 0, cur = "";
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if ("([⦃".indexOf(ch) >= 0) d++; else if (")]⦄".indexOf(ch) >= 0) d--;
      if (d === 0 && seps.indexOf(ch) >= 0) { out.push(cur); cur = ""; continue; }
      cur += ch;
    }
    out.push(cur); return out;
  }
  function parseExprStr(p) { var tk = tokenize(p.replace(/[⦃\[]/g, "(").replace(/[⦄\]]/g, ")")); if (!tk.length) throw SLErr("Бос өрнек", 0); return new Parser(tk).parseTop(); }
  function parsePart(p) {
    p = p.trim();
    if (!p) throw SLErr("Бос өрнек", 0);
    var un = splitTop(p, "∪");
    if (un.length > 1) return { t: "union", items: un.map(function (x) { return parsePart(x); }) };
    var m = /^([\(\[])([\s\S]*)([\)\]])$/.exec(p);
    if (m) {
      var inner = splitTop(m[2], ";");
      if (inner.length < 2) inner = splitTop(m[2], ",");
      if (inner.length >= 2) return { t: "tuple", l: m[1], r: m[3], items: inner.map(function (x) { return parseExprStr(x); }) };
    }
    var ch = /^([^<>!=]+?)(<=|>=|<|>)\s*([a-zA-Z](?:_\d+)?|alpha|beta|phi|theta|lambda)\s*(<=|>=|<|>)([^<>!=]+)$/.exec(p);
    if (ch) {
      var up1 = ch[2][0] === "<", up2 = ch[4][0] === "<";
      if (up1 !== up2) throw SLErr("Қос теңсіздік бағыты сәйкес емес", 0);
      var lo = parseExprStr(up1 ? ch[1] : ch[5]), hi = parseExprStr(up1 ? ch[5] : ch[1]);
      var loIn = (up1 ? ch[2] : ch[4]).length === 2, hiIn = (up1 ? ch[4] : ch[2]).length === 2;
      return { t: "tuple", l: loIn ? "[" : "(", r: hiIn ? "]" : ")", items: [lo, hi], fromChain: true };
    }
    return parseExprStr(p);
  }
  function parse(src) {
    var raw = String(src == null ? "" : src).trim();
    if (!raw) throw SLErr("Бос жауап", 0);
    if (/^\{[^{}]*[;][^{}]*\}$/.test(raw)) raw = "\\{" + raw.slice(1, -1) + "\\}"; // {2;3} — жиын
    var norm = normalize(raw).trim();
    norm = norm.replace(/^\s*[a-zA-Z](?:_\d+)?\s*∈\s*/, "");
    var isSet = /^⦃[\s\S]*⦄$/.test(norm) && splitTop(norm.slice(1, -1), "").length === 1;
    if (isSet) norm = norm.slice(1, -1);
    var parts = splitTop(norm, ";");
    if (isSet && parts.length === 1) parts = splitTop(norm, ",");
    var trees = parts.map(parsePart);
    return trees.length === 1 && !isSet ? trees[0] : { t: "list", items: trees };
  }

  /* ---------- 4. Есептеу ---------- */
  function fact(n) { if (n < 0 || Math.abs(n - Math.round(n)) > 1e-9 || n > 170) return NaN; var r = 1; for (var k = 2; k <= Math.round(n); k++) r *= k; return r; }
  function powR(a, b) {
    var r = Math.pow(a, b);
    if (isNaN(r) && a < 0) { // (-8)^(1/3) сияқты тақ түбірлер
      var q = 1 / b, qi = Math.round(q);
      if (Math.abs(q - qi) < 1e-9 && qi % 2 !== 0) return -Math.pow(-a, b);
    }
    return r;
  }
  function ev(n, env) {
    switch (n.t) {
      case "num": return n.v;
      case "const": return n.v === "pi" ? Math.PI : Math.E;
      case "var": if (!(n.v in env)) return NaN; return env[n.v];
      case "add": return ev(n.a, env) + ev(n.b, env);
      case "sub": return ev(n.a, env) - ev(n.b, env);
      case "mul": return ev(n.a, env) * ev(n.b, env);
      case "div": return ev(n.a, env) / ev(n.b, env);
      case "neg": return -ev(n.a, env);
      case "pow": return powR(ev(n.a, env), ev(n.b, env));
      case "fact": return fact(ev(n.a, env));
      case "sum": {
        var lo = Math.round(ev(n.a, env)), hi = Math.round(ev(n.b, env)), acc = n.op === "sumop" ? 0 : 1;
        if (!isFinite(lo) || !isFinite(hi) || hi - lo > 20000) return NaN;
        var e2 = Object.assign({}, env);
        for (var kk = lo; kk <= hi; kk++) { e2[n.v] = kk; var vv = ev(n.body, e2); acc = n.op === "sumop" ? acc + vv : acc * vv; }
        return acc;
      }
      case "rel": return ev(n.a, env) - ev(n.b, env);
      case "fn": {
        var a = ev(n.args[0], env), b = n.args[1] ? ev(n.args[1], env) : null;
        switch (n.f) {
          case "sin": return Math.sin(a); case "cos": return Math.cos(a); case "tan": case "tg": return Math.tan(a);
          case "cot": case "ctg": return 1 / Math.tan(a); case "sec": return 1 / Math.cos(a); case "csc": case "cosec": return 1 / Math.sin(a);
          case "arcsin": return Math.asin(a); case "arccos": return Math.acos(a); case "arctan": case "arctg": return Math.atan(a);
          case "arccot": case "arcctg": return Math.PI / 2 - Math.atan(a);
          case "sinh": case "sh": return Math.sinh(a); case "cosh": case "ch": return Math.cosh(a); case "tanh": case "th": return Math.tanh(a);
          case "ln": return Math.log(a); case "lg": return Math.log10(a);
          case "log": return b != null ? Math.log(a) / Math.log(b) : Math.log(a);
          case "exp": return Math.exp(a); case "sqrt": return a < 0 ? NaN : Math.sqrt(a);
          case "root": return powR(a, 1 / b);
          case "abs": return Math.abs(a); case "sgn": case "sign": return Math.sign(a);
          case "asin": return Math.asin(a); case "acos": return Math.acos(a); case "atan": return Math.atan(a); case "acot": return Math.PI / 2 - Math.atan(a);
          case "arcsinh": case "arsh": case "asinh": return Math.asinh(a); case "arccosh": case "arch": case "acosh": return Math.acosh(a); case "arctanh": case "arth": case "atanh": return Math.atanh(a);
          case "floor": return Math.floor(a); case "ceil": return Math.ceil(a);
          case "binom": { if (b == null) return NaN; var bn = Math.round(a), bk = Math.round(b); if (Math.abs(a - bn) > 1e-9 || Math.abs(b - bk) > 1e-9 || bk < 0 || bk > bn) return bk > bn && bk >= 0 ? 0 : NaN; var r1 = 1; for (var q1 = 1; q1 <= bk; q1++) r1 = r1 * (bn - bk + q1) / q1; return Math.round(r1); }
          case "perm": { if (b == null) return NaN; var pn = Math.round(a), pk = Math.round(b); if (pk < 0 || pk > pn) return NaN; var r2 = 1; for (var q2 = 0; q2 < pk; q2++) r2 *= (pn - q2); return r2; }
        }
        return NaN;
      }
    }
    return NaN;
  }
  function vars(n, acc) {
    acc = acc || {};
    if (!n) return acc;
    if (n.t === "var") acc[n.v] = 1;
    if (n.t === "sum") { vars(n.a, acc); vars(n.b, acc); var inner = vars(n.body, {}); delete inner[n.v]; Object.assign(acc, inner); return acc; }
    ["a", "b"].forEach(function (k) { if (n[k]) vars(n[k], acc); });
    if (n.args) n.args.forEach(function (x) { vars(x, acc); });
    if (n.items) n.items.forEach(function (x) { vars(x, acc); });
    return acc;
  }
  function hasRel(n) { return n && n.t === "rel"; }

  /* ---------- 5. Эквиваленттілік ---------- */
  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  function close(a, b, tol) { if (a === b) return true; var d = Math.abs(a - b), m = Math.max(1, Math.abs(a), Math.abs(b)); return d <= tol * m; }
  function noVars(n) { return !Object.keys(vars(n)).length; }
  function loneEq(n) { return n && n.t === "rel" && n.op === "=" && n.a.t === "var" && noVars(n.b); } // x = 2 → 2
  function relToSet(n) { // x < 2 → (−∞; 2),  x ≠ 1 → (−∞;1) ∪ (1;+∞)
    if (!n || n.t !== "rel") return null;
    var a = n.a, b = n.b, op = n.op, flip = { "<": ">", ">": "<", "<=": ">=", ">=": "<=", "!=": "!=", "=": "=" };
    if (b.t === "var" && noVars(a)) { var tmp = a; a = b; b = tmp; op = flip[op]; }
    if (a.t !== "var" || !noVars(b)) return null;
    var NI = { t: "num", v: -Infinity }, PI_ = { t: "num", v: Infinity };
    if (op === "<") return { t: "tuple", l: "(", r: ")", items: [NI, b] };
    if (op === "<=") return { t: "tuple", l: "(", r: "]", items: [NI, b] };
    if (op === ">") return { t: "tuple", l: "(", r: ")", items: [b, PI_] };
    if (op === ">=") return { t: "tuple", l: "[", r: ")", items: [b, PI_] };
    if (op === "!=") return { t: "union", items: [{ t: "tuple", l: "(", r: ")", items: [NI, b] }, { t: "tuple", l: "(", r: ")", items: [b, PI_] }] };
    return null;
  }
  function isInfNode(n) { if (!n) return false; if (n.t === "num") return !isFinite(n.v); if (n.t === "neg") return isInfNode(n.a); return false; }
  function setLike(n) { return n && (n.t === "tuple" || n.t === "union"); }
  /* ---------- 5а. Символдық тексеру: рационал функциялар, дәл бөлшектер (BigInt) ---------- */
  var SEPM = "\u0001", SEPE = "\u0002";
  function bgcd(a, b) { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }
  function Fr(n, d) { if (d === undefined) d = 1n; if (d === 0n) throw SLErr("div0"); if (d < 0n) { n = -n; d = -d; } var g = bgcd(n, d); if (g > 1n) { n /= g; d /= g; } return { n: n, d: d }; }
  function frAdd(a, b) { return Fr(a.n * b.d + b.n * a.d, a.d * b.d); }
  function frMul(a, b) { return Fr(a.n * b.n, a.d * b.d); }
  function frNum(a) { return Number(a.n) / Number(a.d); }
  function frPow(a, k) { var r = Fr(1n); for (var i = 0; i < k; i++) r = frMul(r, a); return r; }
  function toFrac(v) {
    if (!isFinite(v)) return null;
    if (Number.isInteger(v) && Math.abs(v) < 9e15) return Fr(BigInt(v));
    var m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(v)); if (!m) return null;
    var dig = BigInt(m[2] + (m[3] || "")), sc = (m[3] || "").length - Number(m[4] || 0), n = m[1] ? -dig : dig;
    if (sc > 40 || sc < -40) return null;
    return sc >= 0 ? Fr(n, 10n ** BigInt(sc)) : Fr(n * 10n ** BigInt(-sc));
  }
  function mono(k) { var o = {}; if (k) k.split(SEPM).forEach(function (p) { var i = p.lastIndexOf(SEPE); o[p.slice(0, i)] = +p.slice(i + 1); }); return o; }
  function monoKey(o) { return Object.keys(o).filter(function (v) { return o[v]; }).sort().map(function (v) { return v + SEPE + o[v]; }).join(SEPM); }
  function pC(f) { var p = {}; if (f.n !== 0n) p[""] = f; return p; }
  var P1 = function () { return pC(Fr(1n)); };
  function pV(v) { var p = {}; p[v + SEPE + "1"] = Fr(1n); return p; }
  function pAdd(a, b, neg) { var r = Object.assign({}, a); for (var k in b) { var c = neg ? { n: -b[k].n, d: b[k].d } : b[k], s = r[k] ? frAdd(r[k], c) : c; if (s.n === 0n) delete r[k]; else r[k] = s; } return r; }
  function pMul(a, b) { var r = {}, cnt = 0; for (var i in a) { var mi0 = mono(i); for (var j in b) { var mi = Object.assign({}, mi0), mj = mono(j); for (var v in mj) mi[v] = (mi[v] || 0) + mj[v]; var k = monoKey(mi), c = frMul(a[i], b[j]), s = r[k] ? frAdd(r[k], c) : c; if (s.n === 0n) delete r[k]; else r[k] = s; if (++cnt > 30000) throw SLErr("big"); } } return r; }
  function pZero(p) { return !Object.keys(p).length; }
  function pConstVal(p) { var ks = Object.keys(p); if (!ks.length) return Fr(0n); if (ks.length === 1 && ks[0] === "") return p[""]; return null; }
  function pStr(p) { return Object.keys(p).sort().map(function (k) { return k + "=" + p[k].n + "/" + p[k].d; }).join(";"); }
  // R = { n: Poly, d: Poly }; st = { atoms: n, dens: [Poly] }
  function sym(node, st) {
    switch (node.t) {
      case "num": { var f = toFrac(node.v); if (!f) return atom("#" + node.v, st); return { n: pC(f), d: P1() }; }
      case "var": return { n: pV(node.v), d: P1() };
      case "const": return atom("@" + node.v, st);
      case "neg": { var x = sym(node.a, st); return { n: pAdd({}, x.n, true), d: x.d }; }
      case "add": case "sub": { var a = sym(node.a, st), b = sym(node.b, st); return { n: pAdd(pMul(a.n, b.d), pMul(b.n, a.d), node.t === "sub"), d: pMul(a.d, b.d) }; }
      case "mul": { var a2 = sym(node.a, st), b2 = sym(node.b, st); return { n: pMul(a2.n, b2.n), d: pMul(a2.d, b2.d) }; }
      case "div": { var a3 = sym(node.a, st), b3 = sym(node.b, st); if (pZero(b3.n)) throw SLErr("undef"); st.dens.push(b3.n); return { n: pMul(a3.n, b3.d), d: pMul(a3.d, b3.n) }; }
      case "pow": {
        var e = null; try { e = sym(node.b, { atoms: 0, dens: [] }); } catch (z) { e = null; }
        var en = e && !e.atomic ? pConstVal(e.n) : null, ed = e && !e.atomic ? pConstVal(e.d) : null;
        if (en && ed && ed.n !== 0n) { var k = frMul(en, Fr(ed.d, ed.n)); if (k.d === 1n && k.n >= -12n && k.n <= 12n) {
          var base = sym(node.a, st), kk = Number(k.n), r = { n: P1(), d: P1() };
          for (var i = 0; i < Math.abs(kk); i++) r = { n: pMul(r.n, base.n), d: pMul(r.d, base.d) };
          if (kk < 0) { if (pZero(base.n)) throw SLErr("undef"); st.dens.push(base.n); r = { n: r.d, d: r.n }; }
          return r; } }
        return atom("pow(" + canon(node.a, st) + "," + canon(node.b, st) + ")", st);
      }
      case "fn": return atom("@" + node.f + "(" + (node.args || []).map(function (x) { return canon(x, st); }).join(",") + ")", st);
      default: return atom("?" + JSON.stringify(node), st);
    }
  }
  function atom(name, st) { st.atoms++; return { n: pV("@" + name), d: P1(), atomic: true }; }
  function canon(node, st) { try { var s2 = { atoms: 0, dens: [] }, r = sym(node, s2); st.atoms += s2.atoms; var lead = Object.keys(r.d).sort()[0], c = lead !== undefined ? r.d[lead] : Fr(1n), inv = Fr(c.d, c.n), sc = function (p) { var o = {}; for (var k in p) o[k] = frMul(p[k], inv); return o; }; return ("[" + pStr(sc(r.n)) + "|" + pStr(sc(r.d)) + "]").replace(/\u0001/g, "·").replace(/\u0002/g, "^"); } catch (e) { return JSON.stringify(node); } }
  function symEquiv(A, B) {
    try {
      var sa = { atoms: 0, dens: [] }, sb = { atoms: 0, dens: [] }, ra = sym(A, sa), rb = sym(B, sb);
      var diff = pAdd(pMul(ra.n, rb.d), pMul(rb.n, ra.d), true), atoms = sa.atoms + sb.atoms > 0;
      if (!pZero(diff)) return atoms ? null : { equal: false };
      return { equal: true, atoms: atoms, densA: sa.dens, densB: sb.dens };
    } catch (e) { return null; }
  }
  /* ---------- 5б. Нақты түбірлер (бір айнымалы көпмүше) ---------- */
  function horner(c, x) { var s = 0; for (var i = c.length - 1; i >= 0; i--) s = s * x + c[i]; return s; }
  function polyRoots(c) { // c[0..n] — float коэффициенттер, нақты түбірлер
    while (c.length && Math.abs(c[c.length - 1]) < 1e-300) c = c.slice(0, -1);
    var n = c.length - 1; if (n < 1) return []; if (n > 40) return [];
    var bound = 1; for (var i = 0; i < n; i++) bound = Math.max(bound, 1 + Math.abs(c[i] / c[n]));
    var dc = []; for (var j = 1; j <= n; j++) dc.push(c[j] * j);
    var crit = polyRoots(dc).filter(function (x) { return Math.abs(x) < bound; }).sort(function (a, b) { return a - b; });
    var pts = [-bound].concat(crit, [bound]), out = [], sc = function (x) { var s = 0, p = 1; for (var i = 0; i <= n; i++) { s += Math.abs(c[i] * p); p *= Math.abs(x); } return s || 1; };
    crit.forEach(function (x) { if (Math.abs(horner(c, x)) <= 1e-9 * sc(x)) out.push(x); });
    for (var k = 0; k + 1 < pts.length; k++) {
      var lo = pts[k], hi = pts[k + 1], fl = horner(c, lo), fh = horner(c, hi);
      if (fl === 0) { out.push(lo); continue; } if (fl * fh > 0) continue;
      for (var it = 0; it < 200 && hi - lo > 1e-15 * (1 + Math.abs(lo)); it++) { var mid = (lo + hi) / 2, fm = horner(c, mid); if (fm === 0) { lo = hi = mid; break; } if (fl * fm < 0) { hi = mid; } else { lo = mid; fl = fm; } }
      out.push((lo + hi) / 2);
    }
    out.sort(function (a, b) { return a - b; });
    return out.filter(function (x, i) { return i === 0 || Math.abs(x - out[i - 1]) > 1e-9 * (1 + Math.abs(x)); });
  }
  function uniCoeffs(p, v, base) { // көп айнымалы көпмүшені v бойынша бір айнымалыға келтіру (қалғандары — бөлшек мәндер)
    var c = [];
    for (var k in p) { var m = mono(k), f = p[k], e = 0; for (var w in m) { if (w === v) e = m[w]; else f = frMul(f, frPow(base[w], m[w])); } c[e] = c[e] ? frAdd(c[e], f) : f; }
    for (var i = 0; i < c.length; i++) c[i] = c[i] ? frNum(c[i]) : 0;
    return c;
  }
  function pEvalNum(p, env) { var s = 0, mag = 0; for (var k in p) { var t = frNum(p[k]), m = mono(k); for (var v in m) t *= Math.pow(env[v], m[v]); s += t; mag += Math.abs(t); } return { v: s, mag: mag || 1 }; }
  function fmtNum(r) {
    if (Math.abs(r - Math.round(r)) < 1e-9) return String(Math.round(r));
    for (var q = 2; q <= 12; q++) { var p = Math.round(r * q); if (Math.abs(r - p / q) < 1e-9) return p + "/" + q; }
    for (var q2 = 1; q2 <= 12; q2++) { var p2 = Math.round(r * q2 / Math.PI); if (p2 && Math.abs(r - p2 * Math.PI / q2) < 1e-9) return (p2 === 1 ? "" : p2 === -1 ? "−" : p2) + "π" + (q2 > 1 ? "/" + q2 : ""); }
    return (+r.toFixed(4)).toString();
  }
  function symDomainDiff(sy, V, R) {
    var lines = [];
    V.forEach(function (v) { if (V.length === 1) { lines.push({ v: v, base: {} }); return; } for (var t = 0; t < 2; t++) { var b = {}; V.forEach(function (w) { if (w !== v) b[w] = Fr(BigInt(Math.floor(R() * 13) - 6), 3n); }); lines.push({ v: v, base: b }); } });
    for (var li = 0; li < lines.length; li++) {
      var L = lines[li], envN = {}; for (var w in L.base) envN[w] = frNum(L.base[w]);
      var sides = [[sy.densA, sy.densB, "A"], [sy.densB, sy.densA, "B"]];
      for (var s = 0; s < 2; s++) {
        var mine = sides[s][0], other = sides[s][1];
        for (var di = 0; di < mine.length; di++) {
          var roots = polyRoots(uniCoeffs(mine[di], L.v, L.base));
          for (var ri = 0; ri < roots.length; ri++) {
            var env = Object.assign({}, envN); env[L.v] = roots[ri];
            var otherEx = other.some(function (q) { var e = pEvalNum(q, env); return Math.abs(e.v) <= 1e-9 * e.mag; });
            if (!otherEx) return { text: L.v + " = " + fmtNum(roots[ri]) + (V.length > 1 ? " (" + Object.keys(envN).map(function (w) { return w + " = " + fmtNum(envN[w]); }).join(", ") + ")" : ""), point: env };
          }
        }
      }
    }
    return null;
  }
  /* ---------- 5в. Анықталу облысының шекаралары (кез келген өрнек) ---------- */
  function NN(t, a, b) { return { t: t, a: a, b: b }; }
  var ONE = { t: "num", v: 1 };
  function collectBounds(n, out) {
    if (!n || typeof n !== "object") return out;
    if (n.t === "sum") return out;
    if (n.t === "div") out.push({ g: n.b, kind: "nz" });
    if (n.t === "pow") {
      var e = NaN; try { e = noVars(n.b) ? ev(n.b, {}) : NaN; } catch (z) {}
      if (!isFinite(e)) out.push({ g: n.a, kind: "pos" });
      else if (Math.abs(e - Math.round(e)) > 1e-12) { out.push({ g: n.a, kind: e < 0 ? "pos" : "nn" }); }
      else if (e < 0) out.push({ g: n.a, kind: "nz" });
    }
    if (n.t === "fn") {
      var a = n.args && n.args[0];
      switch (n.f) {
        case "sqrt": out.push({ g: a, kind: "nn" }); break;
        case "root": { var ix = n.args[1] && noVars(n.args[1]) ? ev(n.args[1], {}) : NaN; if (!(Math.abs(ix % 2) === 1)) out.push({ g: a, kind: "nn" }); break; }
        case "ln": case "lg": out.push({ g: a, kind: "pos" }); break;
        case "log": out.push({ g: a, kind: "pos" }); if (n.args[1]) { out.push({ g: n.args[1], kind: "pos" }); out.push({ g: NN("sub", n.args[1], ONE), kind: "nz" }); } break;
        case "tan": case "tg": case "sec": out.push({ g: { t: "fn", f: "cos", args: [a] }, kind: "nz" }); break;
        case "cot": case "ctg": case "csc": case "cosec": out.push({ g: { t: "fn", f: "sin", args: [a] }, kind: "nz" }); break;
        case "arcsin": case "arccos": case "asin": case "acos": out.push({ g: NN("sub", ONE, a), kind: "nn" }); out.push({ g: NN("add", a, ONE), kind: "nn" }); break;
        case "arccosh": case "arch": case "acosh": out.push({ g: NN("sub", a, ONE), kind: "nn" }); break;
        case "arctanh": case "arth": case "atanh": out.push({ g: NN("sub", ONE, a), kind: "pos" }); out.push({ g: NN("add", a, ONE), kind: "pos" }); break;
      }
    }
    ["a", "b"].forEach(function (k) { if (n[k]) collectBounds(n[k], out); });
    (n.args || []).forEach(function (x) { collectBounds(x, out); });
    (n.items || []).forEach(function (x) { collectBounds(x, out); });
    return out;
  }
  function scanRoots(f, lo, hi, N) {
    var xs = [], ys = [], out = [], h = (hi - lo) / N;
    for (var i = 0; i <= N; i++) { var x = lo + i * h; xs.push(x); ys.push(f(x)); }
    var push = function (r) { var y = f(r); if (isFinite(y) && Math.abs(y) < 1e-9 && !out.some(function (o) { return Math.abs(o - r) < 1e-7; })) out.push(r); };
    for (var k = 0; k < N && out.length < 60; k++) {
      var a = xs[k], b = xs[k + 1], fa = ys[k], fb = ys[k + 1];
      if (!isFinite(fa) || !isFinite(fb)) continue;
      if (fa === 0) { push(a); continue; }
      if (fa * fb < 0) { for (var it = 0; it < 80; it++) { var m = (a + b) / 2, fm = f(m); if (!isFinite(fm)) break; if (fa * fm <= 0) { b = m; } else { a = m; fa = fm; } } push((a + b) / 2); continue; }
      if (k > 0 && isFinite(ys[k - 1]) && Math.abs(fa) < Math.abs(ys[k - 1]) && Math.abs(fa) <= Math.abs(fb) && Math.abs(fa) < 1e-2) { // жанасу (еселі түбір)
        var l = xs[k - 1], r2 = xs[k + 1], g = 0.381966;
        for (var it2 = 0; it2 < 90; it2++) { var m1 = l + g * (r2 - l), m2 = r2 - g * (r2 - l); if (Math.abs(f(m1)) < Math.abs(f(m2))) r2 = m2; else l = m1; }
        push((l + r2) / 2);
      }
    }
    return out.map(snapNice);
  }
  function snapNice(r) {
    for (var q = 1; q <= 12; q++) { var p = Math.round(r * q); if (Math.abs(r - p / q) < 1e-9) return p / q; }
    for (var q2 = 1; q2 <= 12; q2++) { var p2 = Math.round(r * q2 / Math.PI); if (Math.abs(r - p2 * Math.PI / q2) < 1e-9) return p2 * Math.PI / q2; }
    return r;
  }
  function excludedAt(items, env) {
    return items.some(function (it) { if (it.kind !== "nz" && it.kind !== "pos") return false; var y = ev(it.g, env); return isFinite(y) && Math.abs(y) < 1e-8; });
  }
  function boundaryDiff(A, B, V, IV, R, opt) {
    var bA = collectBounds(A, []), bB = collectBounds(B, []); if (!bA.length && !bB.length) return null;
    var lines = [], free = V.filter(function (v) { return !IV[v]; });
    free.forEach(function (v) { var n = V.length === 1 ? 1 : 2; for (var t = 0; t < n; t++) { var b = {}; V.forEach(function (w) { if (w !== v) b[w] = IV[w] ? 1 + Math.floor(R() * 8) : Math.round((R() * 4 - 2) * 1000) / 1000 || 0.7; }); lines.push({ v: v, base: b }); } });
    var all = bA.concat(bB), at = function (L, x) { var e = Object.assign({}, L.base); e[L.v] = x; return e; };
    for (var li = 0; li < lines.length; li++) {
      var L = lines[li];
      for (var ii = 0; ii < all.length; ii++) {
        var g = all[ii].g, roots = scanRoots(function (x) { return ev(g, at(L, x)); }, -12, 12, 1200).sort(function (u, w) { return Math.abs(u) - Math.abs(w); });
        for (var ri = 0; ri < roots.length; ri++) {
          var r = roots[ri], env = at(L, r), exA = excludedAt(bA, env), exB = excludedAt(bB, env);
          var where = L.v + " = " + fmtNum(r) + (V.length > 1 ? " (" + Object.keys(L.base).map(function (w) { return w + " = " + fmtNum(L.base[w]); }).join(", ") + ")" : "");
          if (exA !== exB && !opt.allowRemovable) return { ok: false, reason: "Анықталу облыстары әртүрлі: " + where, method: "domain", domain: true };
          var d = 1e-4 * (1 + Math.abs(r));
          for (var sgn = -1; sgn <= 1; sgn += 2) {
            var e2 = at(L, r + sgn * d), fa = isFinite(ev(A, e2)), fb = isFinite(ev(B, e2));
            if (fa !== fb) return { ok: false, reason: "Анықталу облыстары әртүрлі: " + L.v + " ≈ " + fmtNum(r + sgn * d) + " маңында", method: "domain", domain: true };
          }
        }
      }
    }
    return null;
  }
  function samplePoints(V, IV, R) {
    var SPEC = [0, 1, -1, 2, -2, 0.5, -0.5, 3, -3, 1 / 3, -2 / 3, 0.1, -0.1, 5, -7, 10, -10, Math.PI / 6, Math.PI / 4, Math.PI / 3, 2.5, 0.73, -1.37], pts = [], n = 0;
    var mk = function (pick) { var e = {}; V.forEach(function (v, j) { e[v] = IV[v] ? 1 + Math.floor(R() * 12) : pick(v, j); }); return e; };
    SPEC.forEach(function (s0, i) { pts.push(mk(function (v, j) { return j === 0 ? s0 : SPEC[(i * 7 + j * 5) % SPEC.length]; })); });
    for (n = 0; n < 22; n++) pts.push(mk(function () { var r; do { r = R() * 6 - 3; } while (Math.abs(r) < 0.15); return Math.round(r * 1000) / 1000; }));
    for (n = 0; n < 8; n++) pts.push(mk(function () { return Math.round((R() * 24 - 12) * 1000) / 1000; }));
    for (n = 0; n < 4; n++) pts.push(mk(function () { return (R() < 0.5 ? -1 : 1) * Math.round((0.01 + R() * 0.2) * 10000) / 10000; }));
    return pts;
  }
  function isolatedDiff(A, B, env, V) {
    return V.every(function (v) { return [-1, 1].every(function (s) { var e = Object.assign({}, env); e[v] = env[v] + s * 1e-4 * (1 + Math.abs(env[v])); return isFinite(ev(A, e)) && isFinite(ev(B, e)); }); });
  }
  function fmtEnv(env) { return Object.keys(env).map(function (v) { return v + " = " + fmtNum(env[v]); }).join(", "); }
  function equivTrees(A, B, opt) {
    opt = opt || {};
    var tol = opt.tol || 1e-8;
    if (setLike(A) || setLike(B)) {
      if (!setLike(A)) A = relToSet(A) || A; if (!setLike(B)) B = relToSet(B) || B;
      if (A.t === "union" && A.items.length === 1) A = A.items[0]; if (B.t === "union" && B.items.length === 1) B = B.items[0];
      if (A.t !== B.t) return { ok: false, reason: "Жауап түрі сәйкес емес (аралық / жиын / нүкте)" };
      if (A.t === "union") {
        if (A.items.length !== B.items.length) return { ok: false, reason: "Аралықтар саны сәйкес емес" };
        var usedU = {};
        for (var ui = 0; ui < A.items.length; ui++) { var fU = false; for (var uj = 0; uj < B.items.length; uj++) if (!usedU[uj] && equivTrees(A.items[ui], B.items[uj], opt).ok) { usedU[uj] = 1; fU = true; break; } if (!fU) return { ok: false, reason: "Аралықтар сәйкес емес" }; }
        return { ok: true };
      }
      if (A.items.length !== B.items.length) return { ok: false, reason: "Координаталар саны сәйкес емес" };
      for (var ti = 0; ti < A.items.length; ti++) { var rt = equivTrees(A.items[ti], B.items[ti], opt); if (!rt.ok) return { ok: false, reason: (A.items.length === 2 ? "Аралық шекаралары" : "Координаталар") + " сәйкес емес" }; }
      if (A.items.length === 2) {
        if (A.l !== B.l && !isInfNode(A.items[0])) return { ok: false, reason: "Сол жақ жақша түрі сәйкес емес: ( немесе [" };
        if (A.r !== B.r && !isInfNode(A.items[1])) return { ok: false, reason: "Оң жақ жақша түрі сәйкес емес: ) немесе ]" };
      } else if (A.l !== B.l || A.r !== B.r) return { ok: false, reason: "Жақша түрі сәйкес емес" };
      return { ok: true };
    }
    if (A.t === "list" || B.t === "list") {
      var unw = function (L) { return L.t === "list" ? { t: "list", items: L.items.map(function (x) { return loneEq(x) ? x.b : x; }) } : L; };
      A = unw(A); B = unw(B);
    }
    if (loneEq(A) && B.t !== "rel" && B.t !== "list") A = A.b;
    if (loneEq(B) && A.t !== "rel" && A.t !== "list") B = B.b;
    if (A.t === "list" || B.t === "list") {
      if (A.t !== "list" || B.t !== "list" || A.items.length !== B.items.length) return { ok: false, reason: "Элементтер саны сәйкес емес" };
      // реті маңызды емес: әр элементке жұп іздейміз
      var used = {};
      for (var i = 0; i < A.items.length; i++) {
        var found = false;
        for (var j = 0; j < B.items.length; j++) if (!used[j] && equivTrees(A.items[i], B.items[j], opt).ok) { used[j] = 1; found = true; break; }
        if (!found) return { ok: false, reason: "Тізім элементтері сәйкес емес" };
      }
      return { ok: true };
    }
    var relA = hasRel(A), relB = hasRel(B);
    if (relA !== relB) return { ok: false, reason: relA ? "Теңдеу күтілмеген" : "Теңдеу түрінде жазу керек" };
    if (relA && A.op !== B.op) {
      var flip = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" };
      if (flip[A.op] === B.op) B = { t: "rel", op: A.op, a: B.b, b: B.a }; else return { ok: false, reason: "Қатынас белгісі сәйкес емес" };
    }
    var V = Object.keys(Object.assign(vars(A), vars(B)));
    var IV = {}; (function walk(n) { if (!n || typeof n !== "object") return; if (n.t === "sum") { Object.assign(IV, vars(n.a), vars(n.b)); } ["a", "b", "body"].forEach(function (k) { walk(n[k]); }); (n.args || []).forEach(walk); (n.items || []).forEach(walk); })(A); (function walk2(n) { if (!n || typeof n !== "object") return; if (n.t === "sum") { Object.assign(IV, vars(n.a), vars(n.b)); } ["a", "b", "body"].forEach(function (k) { walk2(n[k]); }); (n.args || []).forEach(walk2); (n.items || []).forEach(walk2); })(B);
    var R = rng(opt.seed || 12345);
    if (!V.length) {
      var x = ev(A, {}), y = ev(B, {});
      if (!isFinite(x) || !isFinite(y)) return { ok: x === y && !isNaN(x), reason: "Мән анықталмаған" };
      return close(x, y, opt.numTol != null ? opt.numTol : tol) ? { ok: true } : { ok: false, reason: "Мәндері әртүрлі" };
    }
    var symEqual = false;
    if (!relA) {
      // 1) символдық тексеру: рационал функциялар дәл есептеледі
      var sy = symEquiv(A, B);
      if (sy && sy.equal === false) return { ok: false, reason: "Өрнектер тең емес", method: "symbolic" };
      if (sy && sy.equal && !sy.atoms) {
        var dd = symDomainDiff(sy, V, R);
        if (dd && !opt.allowRemovable) return { ok: false, reason: "Анықталу облыстары әртүрлі: " + dd.text, method: "symbolic", domain: true };
        return dd ? { ok: true, method: "symbolic", note: "жойылатын нүкте ескерілмеді: " + dd.text } : { ok: true, method: "symbolic" };
      }
      symEqual = !!(sy && sy.equal);
      // 2) анықталу облысының шекаралары: бөлім нөлдері, түбір/логарифм аргументтері, tg/ctg т.б.
      var bd = boundaryDiff(A, B, V, IV, R, opt);
      if (bd) return bd;
    }
    // 3) сандық тексеру (жалғыз шешім емес: 1–2-қадамдармен бірге)
    var pts = samplePoints(V, IV, R), good = 0, ratio = null, mism = 0;
    for (var pi2 = 0; pi2 < pts.length; pi2++) {
      var env = pts[pi2], p = ev(A, env), q = ev(B, env), fp = isFinite(p), fq = isFinite(q);
      if (!fp && !fq) continue;
      if (fp !== fq) {
        if (relA) { mism++; continue; }
        if (opt.allowRemovable && isolatedDiff(A, B, env, V)) continue;
        return { ok: false, reason: "Анықталу облыстары әртүрлі: " + fmtEnv(env), method: "numeric", domain: true };
      }
      if (Math.abs(p) > 1e14 || Math.abs(q) > 1e14) continue;
      if (relA) { // теңдеулер: L−R өрнектері пропорционал болуы керек
        if (Math.abs(p) < 1e-12 && Math.abs(q) < 1e-12) { good++; continue; }
        if (Math.abs(q) < 1e-12 || Math.abs(p) < 1e-12) return { ok: false, reason: "Теңдеулер мәндес емес", method: "numeric" };
        var rr = p / q;
        if (A.op !== "=" && A.op !== "!=" && rr < 0) return { ok: false, reason: "Теңсіздік бағыты сәйкес емес", method: "numeric" };
        if (ratio === null) ratio = rr; else if (!close(rr, ratio, 1e-6)) return { ok: false, reason: "Теңдеулер мәндес емес", method: "numeric" };
        good++; continue;
      }
      if (!close(p, q, tol)) return { ok: false, reason: "Өрнектер тең емес (" + fmtEnv(env) + ")", at: env, method: "numeric" };
      good++;
    }
    if (relA && mism > pts.length / 3) return { ok: false, reason: "Теңдеулердің анықталу облыстары әртүрлі", method: "numeric", domain: true };
    if (good < 10) return symEqual ? { ok: true, method: "symbolic" } : { ok: false, review: true, reason: "Автоматты тексеру сенімсіз (тексерілетін нүктелер аз) — мұғалім тексереді", method: "numeric" };
    return { ok: true, method: symEqual ? "symbolic+numeric" : "numeric" };
  }
  function equiv(a, b, opt) {
    var A, B;
    try { A = parse(a); } catch (e) { return { ok: false, error: "student", reason: e.message }; }
    try { B = parse(b); } catch (e) { return { ok: false, error: "key", reason: e.message }; }
    return equivTrees(A, B, opt);
  }
  function evalConst(src) { var t; try { t = parse(src); } catch (e) { return NaN; } var v = Object.keys(vars(t)); if (v.length || t.t === "list" || t.t === "rel" || t.t === "tuple" || t.t === "union") return NaN; return ev(t, {}); }
  function check(src) { try { var t = parse(src); return { ok: true, vars: Object.keys(vars(t)) }; } catch (e) { return { ok: false, reason: e.message }; } }
  return { parse: parse, normalize: normalize, evaluate: function (src, env) { return ev(parse(src), env || {}); }, evalConst: evalConst, equiv: equiv, check: check };
})();
if (typeof module !== "undefined") module.exports = SLMath;

/* SigmaLock · серверлік бөлік (AI-Mentra Worker ішінде орындалады: Cloudflare Workers + D1 немесе жергілікті sql.js).
   Барлық уақыт, жауап кілттері, бағалау және анти-читинг шешімдері — тек серверде. */
var SLServer = (function () {
  "use strict";
  var GRACE_MS = 15000, HB_LIMIT_MS = 40000, MAX_ANS = 4000;
  var VIOL = { tab: { kk: "вкладка ауыстыру", ru: "смена вкладки" }, blur: { kk: "басқа терезеге өту", ru: "переход в другое окно" },
    fullscreen: { kk: "толық экраннан шығу", ru: "выход из полноэкранного режима" }, reload: { kk: "бетті жаңарту (F5)", ru: "перезагрузка страницы (F5)" },
    devtools: { kk: "DevTools ашу әрекеті", ru: "попытка открыть DevTools" }, heartbeat: { kk: "байланыс үзілді / бет жабылды", ru: "потеря связи / закрытие страницы" },
    other: { kk: "ереже бұзу", ru: "нарушение правил" }, teacher: { kk: "оқытушы шешімі", ru: "решение преподавателя" } };
  var SEV = { devtools: 3, tab: 2, reload: 1, fullscreen: 1, blur: 1, heartbeat: 1, other: 1 };
  var SCHEMA = [
    "CREATE TABLE IF NOT EXISTS sl_tests (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, discipline_id TEXT NOT NULL, title TEXT NOT NULL, description TEXT, duration_min INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','closed')), grading TEXT NOT NULL DEFAULT '{}', shuffle INTEGER NOT NULL DEFAULT 0, opens_at TEXT, closes_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS idx_sl_tests_owner ON sl_tests(owner_id)",
    "CREATE TABLE IF NOT EXISTS sl_questions (id TEXT PRIMARY KEY, test_id TEXT NOT NULL, position INTEGER NOT NULL, type TEXT NOT NULL CHECK (type IN ('single','multiple','numeric','expression')), prompt TEXT NOT NULL, figure_url TEXT, options TEXT, answer_key TEXT NOT NULL, points REAL NOT NULL DEFAULT 1)",
    "CREATE INDEX IF NOT EXISTS idx_sl_questions_test ON sl_questions(test_id, position)",
    "CREATE TABLE IF NOT EXISTS sl_test_targets (test_id TEXT NOT NULL, target_type TEXT NOT NULL CHECK (target_type IN ('group','student')), target_id TEXT NOT NULL, PRIMARY KEY (test_id, target_type, target_id))",
    "CREATE TABLE IF NOT EXISTS sl_attempts (id TEXT PRIMARY KEY, test_id TEXT NOT NULL, student_id TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('in_progress','submitted','timeout','annulled')), started_ms INTEGER NOT NULL, deadline_ms INTEGER NOT NULL, finished_ms INTEGER, heartbeat_ms INTEGER, answers TEXT NOT NULL DEFAULT '{}', q_order TEXT, score REAL, max_score REAL, percent REAL, grade TEXT, violation TEXT, violation_ms INTEGER, details TEXT, client TEXT, UNIQUE (test_id, student_id))",
    "CREATE INDEX IF NOT EXISTS idx_sl_attempts_student ON sl_attempts(student_id)",
    "CREATE TABLE IF NOT EXISTS sl_attempt_events (id INTEGER PRIMARY KEY AUTOINCREMENT, attempt_id TEXT NOT NULL, at_ms INTEGER NOT NULL, type TEXT NOT NULL, detail TEXT)",
    "CREATE INDEX IF NOT EXISTS idx_sl_events_attempt ON sl_attempt_events(attempt_id)",
    "CREATE TABLE IF NOT EXISTS sl_meta (key TEXT PRIMARY KEY, value TEXT)"];
  var DEFAULT_GRADING = { multiMode: "partial", passPercent: 50, showResult: true, proctor: "review", maxIncidents: 3,
    scale: [{ min: 90, label: "Өте жақсы (5)" }, { min: 75, label: "Жақсы (4)" }, { min: 50, label: "Қанағаттанарлық (3)" }, { min: 0, label: "Қанағаттанарлықсыз (2)" }] };

  var H; // хелперлер (Worker-ден беріледі): g, c, R, E, m, I, G
  var ready = new WeakMap();
  function err(st, code, msg) { return new H.c(st, code, msg); }
  function J(x, d) { return H.E(x, d); }
  function rid(p) { var a = crypto.getRandomValues(new Uint8Array(9)), s = ""; for (var k = 0; k < a.length; k++) s += ("0" + a[k].toString(16)).slice(-2); return p + "_" + s; }
  async function all(env, sql, args) { var st = env.DB.prepare(sql); if (args && args.length) st = st.bind.apply(st, args); return (await st.all()).results || []; }
  async function one(env, sql, args) { var st = env.DB.prepare(sql); if (args && args.length) st = st.bind.apply(st, args); return await st.first(); }
  async function run(env, sql, args) { var st = env.DB.prepare(sql); if (args && args.length) st = st.bind.apply(st, args); return await st.run(); }
  async function ensure(env) {
    if (ready.get(env.DB)) return;
    for (var k = 0; k < SCHEMA.length; k++) await run(env, SCHEMA[k]);
    var cols = (await all(env, "PRAGMA table_info(sl_attempts)")).map(function (c) { return c.name; });
    if (cols.indexOf("incidents") < 0) await run(env, "ALTER TABLE sl_attempts ADD COLUMN incidents INTEGER NOT NULL DEFAULT 0");
    if (cols.indexOf("review") < 0) await run(env, "ALTER TABLE sl_attempts ADD COLUMN review TEXT");
    ready.set(env.DB, true);
  }
  function isStaff(u) { return u.role === "teacher" || u.role === "super_admin"; }
  function udata(u) { return J(u.data, {}); }
  function now() { return Date.now(); }

  /* ---------- тесттер ---------- */
  async function loadTest(env, id) { var t = await one(env, "SELECT * FROM sl_tests WHERE id = ?", [String(id)]); if (!t) throw err(404, "not_found"); return t; }
  async function canManage(env, u, t) { if (u.role === "super_admin") return true; if (u.role === "teacher" && t.owner_id === u.id) return true; throw err(403, "forbidden"); }
  async function loadQuestions(env, testId) { return all(env, "SELECT * FROM sl_questions WHERE test_id = ? ORDER BY position", [testId]); }
  async function targets(env, testId) { var r = await all(env, "SELECT target_type, target_id FROM sl_test_targets WHERE test_id = ?", [testId]); return { groups: r.filter(function (x) { return x.target_type === "group"; }).map(function (x) { return x.target_id; }), students: r.filter(function (x) { return x.target_type === "student"; }).map(function (x) { return x.target_id; }) }; }
  function qFull(q) { return { id: q.id, type: q.type, prompt: q.prompt, figure: q.figure_url || null, options: J(q.options, []), key: J(q.answer_key, {}), points: q.points }; }
  function testOut(t, extra) { return Object.assign({ id: t.id, ownerId: t.owner_id, disciplineId: t.discipline_id, title: t.title, description: t.description || "", durationMin: t.duration_min, status: t.status, grading: Object.assign({}, DEFAULT_GRADING, J(t.grading, {})), shuffle: !!t.shuffle, opensAt: t.opens_at, closesAt: t.closes_at, createdAt: t.created_at, updatedAt: t.updated_at }, extra || {}); }

  async function eligibleStudents(env, testId) {
    var tg = await targets(env, testId), out = {};
    var studs = await all(env, "SELECT * FROM users WHERE role = 'student'");
    studs.forEach(function (s) { var d = udata(s); if (tg.groups.indexOf(d.groupId) >= 0 || tg.students.indexOf(s.id) >= 0) out[s.id] = s; });
    return out;
  }
  async function isEligible(env, t, u) {
    var tg = await targets(env, t.id), d = udata(u);
    return tg.groups.indexOf(d.groupId) >= 0 || tg.students.indexOf(u.id) >= 0;
  }
  function inWindow(t) { var n = now(); if (t.opens_at && Date.parse(t.opens_at) > n) return false; if (t.closes_at && Date.parse(t.closes_at) < n) return false; return true; }

  /* ---------- бағалау ---------- */
  function gradeOne(q, ans, grading) {
    var key = J(q.answer_key, {}), pts = Number(q.points) || 1, res = { qid: q.id, max: pts, got: 0, ok: false, answer: ans == null ? null : ans };
    if (ans == null || ans === "" || (Array.isArray(ans) && !ans.length)) { res.empty = true; return res; }
    if (q.type === "single") { res.ok = String(ans) === String((key.correct || [])[0]); res.got = res.ok ? pts : 0; }
    else if (q.type === "multiple") {
      var cor = key.correct || [], sel = Array.isArray(ans) ? ans.map(String) : [], hit = sel.filter(function (x) { return cor.indexOf(x) >= 0; }).length, wrong = sel.length - hit;
      var exact = hit === cor.length && wrong === 0;
      if (grading.multiMode === "all") res.got = exact ? pts : 0; else res.got = Math.max(0, (hit - wrong) / Math.max(1, cor.length)) * pts;
      res.ok = exact; res.partial = !exact && res.got > 0;
    } else if (q.type === "numeric") {
      var v = NaN; try { v = SLMath.evalConst(String(ans)); } catch (e) { res.reason = "Сан ретінде оқылмады"; }
      var ref = Number(key.value), tol = Math.abs(Number(key.tol) || 0);
      if (isFinite(v)) { var d = Math.abs(v - ref); res.ok = key.tolType === "rel" ? d <= tol * Math.abs(ref) + 1e-12 : d <= tol + 1e-12; res.value = v; }
      res.got = res.ok ? pts : 0;
    } else if (q.type === "expression") {
      var refs = [key.expr].concat(key.alt || []).filter(Boolean), last = null;
      var eopt = { allowRemovable: !!key.allowRemovable }, rev = null;
      for (var k = 0; k < refs.length; k++) { last = SLMath.equiv(String(ans), refs[k], eopt); if (last.ok) break; if (last.review && !rev) rev = last; }
      res.ok = !!(last && last.ok); res.got = res.ok ? pts : 0; if (res.ok && last.method) res.method = last.method;
      if (!res.ok && rev) { res.review = true; res.reason = rev.reason; } else if (!res.ok && last) res.reason = last.reason;
    }
    res.got = Math.round(res.got * 100) / 100;
    return res;
  }
  function gradeLabel(p, g) { var sc = (g.scale || DEFAULT_GRADING.scale).slice().sort(function (a, b) { return b.min - a.min; }); for (var k = 0; k < sc.length; k++) if (p >= sc[k].min) return sc[k].label; return ""; }
  async function finalize(env, a, t, answers, status) {
    var qs = await loadQuestions(env, a.test_id), g = Object.assign({}, DEFAULT_GRADING, J(t.grading, {}));
    var det = qs.map(function (q) { return gradeOne(q, answers[q.id], g); });
    var score = det.reduce(function (s, x) { return s + x.got; }, 0), max = det.reduce(function (s, x) { return s + x.max; }, 0);
    score = Math.round(score * 100) / 100;
    var pct = max ? Math.round(score / max * 1000) / 10 : 0;
    var fin = now();
    var r = await run(env, "UPDATE sl_attempts SET status = ?, finished_ms = ?, answers = ?, score = ?, max_score = ?, percent = ?, grade = ?, details = ? WHERE id = ? AND status = 'in_progress'",
      [status, fin, JSON.stringify(answers), score, max, pct, gradeLabel(pct, g), JSON.stringify(det), a.id]);
    await logEv(env, a.id, status === "timeout" ? "auto_submit" : "submit", { score: score, max: max });
    var nrev = det.filter(function (x) { return x.review; }).length, ninc = a.incidents || 0, nlost = (await one(env, "SELECT COUNT(*) AS n FROM sl_attempt_events WHERE attempt_id = ? AND type = 'connection_lost'", [a.id])).n;
    if (ninc || nlost) { await run(env, "UPDATE sl_attempts SET review = 'pending' WHERE id = ?", [a.id]); await logEv(env, a.id, "suspicious", { incidents: ninc, connectionLost: nlost }); try { var stw = await one(env, "SELECT * FROM users WHERE id = ?", [a.student_id]), nmw = stw ? (udata(stw).fullName || stw.email) : a.student_id; await H.G(env, [t.owner_id], "warning", { kk: "SigmaLock: тексеру керек", ru: "SigmaLock: нужна проверка" }, { kk: nmw + " — «" + t.title + "»: " + ninc + " оқиға" + (nlost ? ", байланыс " + nlost + " рет үзілді" : "") + ". Журналдан уақыт белгілерін қарап, шешім қабылдаңыз.", ru: nmw + " — «" + t.title + "»: событий " + ninc + (nlost ? ", обрывов связи " + nlost : "") + ". Посмотрите хронологию в журнале и примите решение." }); } catch (e) {} }
    if (nrev) { await logEv(env, a.id, "needs_review", { questions: nrev }); try { var stv = await one(env, "SELECT * FROM users WHERE id = ?", [a.student_id]), nmv = stv ? (udata(stv).fullName || stv.email) : a.student_id; await H.G(env, [t.owner_id], "info", { kk: "SigmaLock: жауапты тексеру керек", ru: "SigmaLock: нужна проверка ответа" }, { kk: nmv + " — «" + t.title + "»: " + nrev + " жауапты жүйе сенімді тексере алмады. Журналда бағалаңыз.", ru: nmv + " — «" + t.title + "»: " + nrev + " ответ(ов) система не смогла надёжно проверить. Оцените в журнале." }); } catch (e) {} }
    return await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [a.id]);
  }
  async function annul(env, a, type, detail) {
    if (a.status !== "in_progress") return a;
    var qs = await loadQuestions(env, a.test_id), max = qs.reduce(function (s, q) { return s + (Number(q.points) || 1); }, 0);
    var t = await one(env, "SELECT * FROM sl_tests WHERE id = ?", [a.test_id]);
    var vt = VIOL[type] ? type : "other";
    await run(env, "UPDATE sl_attempts SET status = 'annulled', finished_ms = ?, score = 0, max_score = ?, percent = 0, grade = ?, violation = ?, violation_ms = ?, review = 'pending' WHERE id = ? AND status = 'in_progress'",
      [now(), max, "Аннулировано", vt, now(), a.id]);
    await logEv(env, a.id, "violation", { type: vt, detail: detail || null });
    try {
      var st = await one(env, "SELECT * FROM users WHERE id = ?", [a.student_id]), nm = st ? (udata(st).fullName || st.email) : a.student_id;
      if (t) await H.G(env, [t.owner_id], "warning", { kk: "SigmaLock: ереже бұзылды", ru: "SigmaLock: нарушение правил" },
        { kk: nm + " — «" + t.title + "»: " + VIOL[vt].kk + ". Оқиғалар шегіне жетті, жұмыс аннулировать етілді (0 балл). Журналда тексеріп, қажет болса нәтижені қалпына келтіріңіз.", ru: nm + " — «" + t.title + "»: " + VIOL[vt].ru + ". Достигнут лимит событий, работа аннулирована (0 баллов). Проверьте журнал и при необходимости восстановите результат." });
    } catch (e) {}
    return await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [a.id]);
  }
  async function incident(env, a, t, kind, detail) {
    await run(env, "UPDATE sl_attempts SET incidents = COALESCE(incidents, 0) + 1 WHERE id = ? AND status = 'in_progress'", [a.id]);
    await logEv(env, a.id, "incident", Object.assign({ kind: kind, sev: SEV[kind] || 1 }, detail || {}));
    a = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [a.id]);
    var g = Object.assign({}, DEFAULT_GRADING, J(t.grading, {}));
    if (g.proctor === "strict" && a.status === "in_progress" && (a.incidents || 0) >= Math.max(2, Number(g.maxIncidents) || 3)) a = await annul(env, a, kind, { incidents: a.incidents, limit: Math.max(2, Number(g.maxIncidents) || 3) });
    return a;
  }
  async function logEv(env, aid, type, detail) { await run(env, "INSERT INTO sl_attempt_events (attempt_id, at_ms, type, detail) VALUES (?, ?, ?, ?)", [aid, now(), type, detail ? JSON.stringify(detail).slice(0, 1000) : null]); }
  /* Мерзімі өткен/байланысы үзілген әрекеттерді серверде жабу (клиентке тәуелсіз) */
  async function sweep(env, a, t) {
    if (!a || a.status !== "in_progress") return a;
    var n = now();
    if (n > a.deadline_ms + GRACE_MS) { t = t || await loadTest(env, a.test_id); return finalize(env, a, t, J(a.answers, {}), "timeout"); }
    if (a.heartbeat_ms && n - a.heartbeat_ms > HB_LIMIT_MS) { var lost = await one(env, "SELECT at_ms FROM sl_attempt_events WHERE attempt_id = ? AND type = 'connection_lost' AND at_ms > ? LIMIT 1", [a.id, a.heartbeat_ms]); if (!lost) await logEv(env, a.id, "connection_lost", { lastSeen: new Date(a.heartbeat_ms).toISOString() }); }
    return a;
  }
  function attemptOut(a, t, forStudent) {
    if (!a) return null;
    var g = Object.assign({}, DEFAULT_GRADING, J(t.grading, {})), done = a.status !== "in_progress", show = !forStudent || g.showResult || a.status === "annulled";
    var o = { id: a.id, status: a.status, startedAt: new Date(a.started_ms).toISOString(), deadlineMs: a.deadline_ms, finishedAt: a.finished_ms ? new Date(a.finished_ms).toISOString() : null,
      violation: a.violation || null, violationLabel: a.violation ? (VIOL[a.violation] || VIOL.other) : null, incidents: a.incidents || 0 };
    if (!forStudent) o.review = a.review || null;
    if (done && show) { o.score = a.score; o.maxScore = a.max_score; o.percent = a.percent; o.grade = a.grade; o.passed = a.status !== "annulled" && a.percent >= g.passPercent; }
    return o;
  }

  /* ---------- маршруттар ---------- */
  async function listTests(env, u) {
    if (isStaff(u)) {
      var ts = u.role === "super_admin" ? await all(env, "SELECT * FROM sl_tests ORDER BY updated_at DESC") : await all(env, "SELECT * FROM sl_tests WHERE owner_id = ? ORDER BY updated_at DESC", [u.id]);
      var out = [];
      for (var k = 0; k < ts.length; k++) {
        var t = ts[k], qs = await loadQuestions(env, t.id), tg = await targets(env, t.id);
        var at = await all(env, "SELECT * FROM sl_attempts WHERE test_id = ?", [t.id]);
        for (var j = 0; j < at.length; j++) at[j] = await sweep(env, at[j], t);
        var stats = { total: at.length, inProgress: at.filter(function (x) { return x.status === "in_progress"; }).length, done: at.filter(function (x) { return x.status === "submitted" || x.status === "timeout"; }).length, annulled: at.filter(function (x) { return x.status === "annulled"; }).length };
        out.push(testOut(t, { questions: qs.map(qFull), targets: tg, stats: stats }));
      }
      return H.g({ tests: out, serverNow: now() });
    }
    var all_ = await all(env, "SELECT * FROM sl_tests WHERE status IN ('active','closed')"), res = [];
    for (var i = 0; i < all_.length; i++) {
      var tt = all_[i];
      if (!(await isEligible(env, tt, u))) continue;
      var a = await one(env, "SELECT * FROM sl_attempts WHERE test_id = ? AND student_id = ?", [tt.id, u.id]);
      a = await sweep(env, a, tt);
      // тест бетінен шығып, тізімге оралу — оқиға ретінде тіркелмейді: «Жалғастыру» басылса, сервер оны «бет қайта ашылды» деп жазады
      if (tt.status === "closed" && !a) continue;
      var qs2 = await loadQuestions(env, tt.id);
      res.push(testOut(tt, { grading: undefined, questionCount: qs2.length, maxScore: qs2.reduce(function (s, q) { return s + (Number(q.points) || 1); }, 0), open: tt.status === "active" && inWindow(tt), attempt: attemptOut(a, tt, true) }));
    }
    return H.g({ tests: res, serverNow: now() });
  }
  function cleanQ(q, k) {
    var type = ["single", "multiple", "numeric", "expression"].indexOf(q.type) >= 0 ? q.type : "single";
    var opts = (Array.isArray(q.options) ? q.options : []).slice(0, 10).map(function (o, j) { return { id: String(o.id || "abcdefghij"[j]).slice(0, 8), text: String(o.text || "").slice(0, 2000) }; });
    var key = q.key || {}, k2 = {};
    if (type === "single" || type === "multiple") {
      k2.correct = (key.correct || []).map(String).filter(function (x) { return opts.some(function (o) { return o.id === x; }); });
      if (!opts.length || !k2.correct.length) throw err(400, "bad_question", "Сұрақ " + (k + 1) + ": жауап нұсқалары мен дұрыс жауапты белгілеңіз");
      if (type === "single") k2.correct = k2.correct.slice(0, 1);
    } else if (type === "numeric") {
      k2.value = Number(key.value); k2.tol = Math.abs(Number(key.tol) || 0); k2.tolType = key.tolType === "rel" ? "rel" : "abs";
      if (!isFinite(k2.value)) throw err(400, "bad_question", "Сұрақ " + (k + 1) + ": эталон сан дұрыс емес");
    } else {
      k2.expr = String(key.expr || "").slice(0, 500); k2.alt = (key.alt || []).map(String).filter(Boolean).slice(0, 5); k2.allowRemovable = !!key.allowRemovable;
      var c = SLMath.check(k2.expr); if (!c.ok) throw err(400, "bad_question", "Сұрақ " + (k + 1) + ": эталон формула талданбады — " + c.reason);
    }
    var fig = q.figure ? String(q.figure) : null;
    if (fig && fig.length > 1500000) throw err(413, "too_large", "Сызба файлы тым үлкен (1,5 МБ дейін)");
    if (fig && !/^(data:image\/(png|jpeg|jpg|gif|webp|svg\+xml)[;,]|https?:\/\/)/.test(fig)) throw err(400, "bad_figure");
    return { id: q.id && /^slq_[a-f0-9]+$/.test(q.id) ? q.id : rid("slq"), type: type, prompt: String(q.prompt || "").slice(0, 6000), figure: fig, options: type === "single" || type === "multiple" ? opts : [], key: k2, points: Math.max(0, Math.min(100, Number(q.points) || 1)) };
  }
  async function saveTest(env, u, body) {
    if (!isStaff(u)) throw err(403, "forbidden");
    var t0 = body.test || {}, qs = Array.isArray(body.questions) ? body.questions : [];
    if (!String(t0.title || "").trim()) throw err(400, "bad_request", "Тест атауын жазыңыз");
    if (!qs.length) throw err(400, "bad_request", "Кем дегенде бір сұрақ қосыңыз");
    var dur = Math.round(Number(t0.durationMin)); if (!(dur >= 1 && dur <= 300)) throw err(400, "bad_request", "Уақыт 1–300 минут болуы керек");
    if (u.role === "teacher" && (udata(u).disciplineIds || []).indexOf(t0.disciplineId) < 0) throw err(403, "forbidden", "Бұл пән сізге бекітілмеген");
    var id = t0.id, ex = id ? await one(env, "SELECT * FROM sl_tests WHERE id = ?", [String(id)]) : null;
    if (ex) { await canManage(env, u, ex); var na = await one(env, "SELECT COUNT(*) AS n FROM sl_attempts WHERE test_id = ?", [ex.id]); if (na && na.n > 0 && body.questionsChanged !== false) throw err(409, "has_attempts", "Тестті тапсыру басталған — сұрақтарды өзгертуге болмайды. Көшірмесін жасаңыз."); }
    else id = rid("slt");
    var clean = qs.slice(0, 100).map(cleanQ);
    var g = Object.assign({}, DEFAULT_GRADING, t0.grading || {}); g.passPercent = Math.max(0, Math.min(100, Number(g.passPercent) || 0)); g.multiMode = g.multiMode === "all" ? "all" : "partial"; g.showResult = !!g.showResult; g.proctor = g.proctor === "strict" ? "strict" : "review"; g.maxIncidents = Math.max(2, Math.min(20, Math.round(Number(g.maxIncidents) || 3)));
    g.scale = (Array.isArray(g.scale) ? g.scale : DEFAULT_GRADING.scale).slice(0, 8).map(function (x) { return { min: Math.max(0, Math.min(100, Number(x.min) || 0)), label: String(x.label || "").slice(0, 60) }; });
    var ts = H.m(), stmts = [];
    if (ex) stmts.push(env.DB.prepare("UPDATE sl_tests SET discipline_id = ?, title = ?, description = ?, duration_min = ?, grading = ?, shuffle = ?, opens_at = ?, closes_at = ?, updated_at = ? WHERE id = ?").bind(String(t0.disciplineId || ""), String(t0.title).slice(0, 200), String(t0.description || "").slice(0, 2000), dur, JSON.stringify(g), t0.shuffle ? 1 : 0, t0.opensAt || null, t0.closesAt || null, ts, id));
    else stmts.push(env.DB.prepare("INSERT INTO sl_tests (id, owner_id, discipline_id, title, description, duration_min, status, grading, shuffle, opens_at, closes_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?)").bind(id, u.id, String(t0.disciplineId || ""), String(t0.title).slice(0, 200), String(t0.description || "").slice(0, 2000), dur, JSON.stringify(g), t0.shuffle ? 1 : 0, t0.opensAt || null, t0.closesAt || null, ts, ts));
    if (!ex || body.questionsChanged !== false) {
      stmts.push(env.DB.prepare("DELETE FROM sl_questions WHERE test_id = ?").bind(id));
      clean.forEach(function (q, k) { stmts.push(env.DB.prepare("INSERT INTO sl_questions (id, test_id, position, type, prompt, figure_url, options, answer_key, points) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(q.id, id, k, q.type, q.prompt, q.figure, JSON.stringify(q.options), JSON.stringify(q.key), q.points)); });
    }
    await env.DB.batch(stmts);
    return H.g({ ok: true, id: id });
  }
  async function setStatus(env, u, body) {
    var t = await loadTest(env, body.id); await canManage(env, u, t);
    var st = ["draft", "active", "closed"].indexOf(body.status) >= 0 ? body.status : t.status, stmts = [];
    if (body.targets) {
      var groups = (body.targets.groups || []).map(String), studs = (body.targets.students || []).map(String);
      if (u.role === "teacher") { // оқытушы тек өз топтары мен студенттеріне аша алады
        var gs = (await all(env, "SELECT id, data FROM entities WHERE collection = 'groups'")).map(function (x) { return J(x.data, {}); }).filter(function (gg) { return gg.teacherId === u.id; }).map(function (gg) { return gg.id; });
        groups = groups.filter(function (x) { return gs.indexOf(x) >= 0; });
        var mine = (await all(env, "SELECT id, data FROM users WHERE role = 'student'")).filter(function (s) { var d = udata(s); return d.teacherId === u.id || gs.indexOf(d.groupId) >= 0; }).map(function (s) { return s.id; });
        studs = studs.filter(function (x) { return mine.indexOf(x) >= 0; });
      }
      stmts.push(env.DB.prepare("DELETE FROM sl_test_targets WHERE test_id = ?").bind(t.id));
      groups.forEach(function (x) { stmts.push(env.DB.prepare("INSERT OR IGNORE INTO sl_test_targets (test_id, target_type, target_id) VALUES (?, 'group', ?)").bind(t.id, x)); });
      studs.forEach(function (x) { stmts.push(env.DB.prepare("INSERT OR IGNORE INTO sl_test_targets (test_id, target_type, target_id) VALUES (?, 'student', ?)").bind(t.id, x)); });
      if (st === "active" && !groups.length && !studs.length) throw err(400, "bad_request", "Тестті ашу үшін топ немесе студент таңдаңыз");
    }
    stmts.push(env.DB.prepare("UPDATE sl_tests SET status = ?, updated_at = ? WHERE id = ?").bind(st, H.m(), t.id));
    await env.DB.batch(stmts);
    if (st === "active" && t.status !== "active") {
      try { var el = Object.keys(await eligibleStudents(env, t.id)); if (el.length) await H.G(env, el, "info", { kk: "Жаңа бақылау тесті: " + t.title, ru: "Новый контрольный тест: " + t.title }, { kk: "SigmaLock бөлімінде ашылды. Уақыты: " + t.duration_min + " мин. Тест толық экранда өтеді; басқа вкладкаға өтуге болмайды.", ru: "Открыт в разделе SigmaLock. Время: " + t.duration_min + " мин." }); } catch (e) {}
    }
    return H.g({ ok: true });
  }
  async function delTest(env, u, body) {
    var t = await loadTest(env, body.id); await canManage(env, u, t);
    var n = await one(env, "SELECT COUNT(*) AS n FROM sl_attempts WHERE test_id = ?", [t.id]);
    if (n && n.n > 0 && u.role !== "super_admin") throw err(409, "has_attempts", "Тапсырылған тестті жоюға болмайды — оны жабыңыз");
    await env.DB.batch([env.DB.prepare("DELETE FROM sl_attempt_events WHERE attempt_id IN (SELECT id FROM sl_attempts WHERE test_id = ?)").bind(t.id), env.DB.prepare("DELETE FROM sl_attempts WHERE test_id = ?").bind(t.id), env.DB.prepare("DELETE FROM sl_questions WHERE test_id = ?").bind(t.id), env.DB.prepare("DELETE FROM sl_test_targets WHERE test_id = ?").bind(t.id), env.DB.prepare("DELETE FROM sl_tests WHERE id = ?").bind(t.id)]);
    return H.g({ ok: true });
  }
  async function journal(env, u, testId) {
    var t = await loadTest(env, testId); await canManage(env, u, t);
    var el = await eligibleStudents(env, t.id), at = await all(env, "SELECT * FROM sl_attempts WHERE test_id = ?", [t.id]), rows = [];
    var groups = {}; (await all(env, "SELECT id, data FROM entities WHERE collection = 'groups'")).forEach(function (x) { var d = J(x.data, {}); groups[x.id] = d.name; });
    var qs = await loadQuestions(env, t.id), seen = {};
    for (var k = 0; k < at.length; k++) {
      var a = await sweep(env, at[k], t); seen[a.student_id] = 1;
      var su = el[a.student_id] || await one(env, "SELECT * FROM users WHERE id = ?", [a.student_id]), sd = su ? udata(su) : {};
      var evs = await all(env, "SELECT at_ms, type, detail FROM sl_attempt_events WHERE attempt_id = ? ORDER BY at_ms", [a.id]);
      rows.push({ studentId: a.student_id, name: sd.fullName || (su && su.email) || a.student_id, group: groups[sd.groupId] || "—", attempt: attemptOut(a, t, false),
        usedSec: a.finished_ms ? Math.round((a.finished_ms - a.started_ms) / 1000) : Math.round((now() - a.started_ms) / 1000),
        answers: J(a.answers, {}), details: J(a.details, null), events: evs.map(function (e) { return { at: new Date(e.at_ms).toISOString(), type: e.type, detail: J(e.detail, null) }; }) });
    }
    Object.keys(el).forEach(function (sid) { if (seen[sid]) return; var sd = udata(el[sid]); rows.push({ studentId: sid, name: sd.fullName || el[sid].email, group: groups[sd.groupId] || "—", attempt: null }); });
    rows.sort(function (x, y) { return String(x.name).localeCompare(String(y.name), "kk"); });
    return H.g({ test: testOut(t, { questions: qs.map(qFull) }), rows: rows, serverNow: now() });
  }
  async function reviewAttempt(env, u, body) {
    var a = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [String(body.attemptId)]); if (!a) throw err(404, "not_found");
    var t = await loadTest(env, a.test_id); await canManage(env, u, t);
    if (a.status === "in_progress") throw err(409, "not_finished");
    var dec = body.decision === "confirm" ? "confirm" : body.decision === "clear" ? "clear" : null; if (!dec) throw err(400, "bad_request");
    var note = String(body.note || "").slice(0, 500), g = Object.assign({}, DEFAULT_GRADING, J(t.grading, {}));
    if (dec === "clear") {
      if (a.status === "annulled") {
        var qs = await loadQuestions(env, a.test_id), det = qs.map(function (q) { return gradeOne(q, J(a.answers, {})[q.id], g); });
        var score = Math.round(det.reduce(function (s, x) { return s + x.got; }, 0) * 100) / 100, max = det.reduce(function (s, x) { return s + x.max; }, 0), pct = max ? Math.round(score / max * 1000) / 10 : 0;
        await run(env, "UPDATE sl_attempts SET status = 'submitted', score = ?, max_score = ?, percent = ?, grade = ?, details = ?, review = 'cleared' WHERE id = ?", [score, max, pct, gradeLabel(pct, g), JSON.stringify(det), a.id]);
      } else await run(env, "UPDATE sl_attempts SET review = 'cleared' WHERE id = ?", [a.id]);
      await logEv(env, a.id, "review_cleared", { by: u.id, note: note, prevStatus: a.status });
    } else {
      await run(env, "UPDATE sl_attempts SET status = 'annulled', score = 0, percent = 0, grade = ?, violation = COALESCE(violation, 'teacher'), violation_ms = ?, review = 'confirmed' WHERE id = ?", ["Аннулировано", now(), a.id]);
      await logEv(env, a.id, "review_confirmed", { by: u.id, note: note, prevScore: a.score });
    }
    var b2 = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [a.id]);
    return H.g({ ok: true, attempt: attemptOut(b2, t, false) });
  }
  async function manualGrade(env, u, body) {
    var a = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [String(body.attemptId)]); if (!a) throw err(404, "not_found");
    var t = await loadTest(env, a.test_id); await canManage(env, u, t);
    if (a.status !== "submitted" && a.status !== "timeout") throw err(409, "not_gradable");
    var det = J(a.details, []), d = det.find(function (x) { return x.qid === String(body.qid); }); if (!d) throw err(404, "not_found");
    var got = Number(body.got); if (!isFinite(got) || got < 0 || got > d.max) throw err(400, "bad_request");
    got = Math.round(got * 100) / 100;
    var prev = d.got; d.got = got; d.ok = got >= d.max; d.partial = got > 0 && got < d.max; d.review = false; d.manual = { by: u.id, at: new Date().toISOString(), prev: prev };
    var g = Object.assign({}, DEFAULT_GRADING, J(t.grading, {})), score = Math.round(det.reduce(function (s, x) { return s + x.got; }, 0) * 100) / 100, max = det.reduce(function (s, x) { return s + x.max; }, 0), pct = max ? Math.round(score / max * 1000) / 10 : 0;
    await run(env, "UPDATE sl_attempts SET score = ?, percent = ?, grade = ?, details = ? WHERE id = ?", [score, pct, gradeLabel(pct, g), JSON.stringify(det), a.id]);
    await logEv(env, a.id, "manual_grade", { qid: d.qid, got: got, prev: prev, by: u.id });
    return H.g({ ok: true, score: score, percent: pct });
  }
  async function resetAttempt(env, u, body) {
    var a = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [String(body.attemptId)]); if (!a) throw err(404, "not_found");
    var t = await loadTest(env, a.test_id); await canManage(env, u, t);
    await env.DB.batch([env.DB.prepare("INSERT INTO sl_attempt_events (attempt_id, at_ms, type, detail) VALUES (?, ?, 'reset_by_teacher', ?)").bind(a.id, now(), JSON.stringify({ by: u.id, prev: a.status, score: a.score, violation: a.violation })),
      env.DB.prepare("DELETE FROM sl_attempts WHERE id = ?").bind(a.id)]);
    return H.g({ ok: true });
  }
  function shuffled(arr, seedStr) { var h = 2166136261; for (var k = 0; k < seedStr.length; k++) { h ^= seedStr.charCodeAt(k); h = Math.imul(h, 16777619); } var r = function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; }; var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function studentPayload(t, a, qs) {
    var ord = J(a.q_order, null), map = {}; qs.forEach(function (q) { map[q.id] = q; });
    var ids = ord && ord.q ? ord.q.filter(function (x) { return map[x]; }) : qs.map(function (q) { return q.id; });
    return { test: { id: t.id, title: t.title, description: t.description || "", durationMin: t.duration_min, disciplineId: t.discipline_id },
      attempt: { id: a.id, status: a.status, startedMs: a.started_ms, deadlineMs: a.deadline_ms, serverNow: now() },
      questions: ids.map(function (id) { var q = map[id], opts = J(q.options, []); if (ord && ord.o && ord.o[id]) { var om = {}; opts.forEach(function (o) { om[o.id] = o; }); opts = ord.o[id].map(function (x) { return om[x]; }).filter(Boolean); }
        return { id: q.id, type: q.type, prompt: q.prompt, figure: q.figure_url || null, options: opts, points: q.points }; }), // ← кілттер ЖІБЕРІЛМЕЙДІ
      answers: J(a.answers, {}) };
  }
  async function myAttempt(env, u, id) { var a = await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [String(id)]); if (!a || a.student_id !== u.id) throw err(404, "not_found"); return a; }
  async function start(env, u, body, req) {
    if (u.role !== "student") throw err(403, "forbidden", "Тестті тек студент тапсырады (алдын ала қарау — редакторда)");
    var t = await loadTest(env, body.testId);
    if (t.status !== "active" || !inWindow(t)) throw err(409, "test_closed", "Тест жабық");
    if (!(await isEligible(env, t, u))) throw err(403, "forbidden", "Бұл тест сізге тағайындалмаған");
    var a = await one(env, "SELECT * FROM sl_attempts WHERE test_id = ? AND student_id = ?", [t.id, u.id]);
    a = await sweep(env, a, t);
    if (a && a.status === "in_progress") {
      // Тест жүріп жатқанда «Бастау» қайта шақырылды = бет жаңартылды / басқа вкладкада ашылды → оқиға тіркеліп, тест жалғасады
      a = await incident(env, a, t, "reload", { ua: (req.headers.get("user-agent") || "").slice(0, 160) });
      if (a.status !== "in_progress") return H.g({ annulled: true, attempt: attemptOut(a, t, true) });
      await logEv(env, a.id, "resume", null);
      return H.g(Object.assign(studentPayload(t, a, await loadQuestions(env, t.id)), { resumed: true }));
    }
    if (a) return H.g({ blocked: true, message: "Тест бір рет қана тапсырылады", attempt: attemptOut(a, t, true) });
    if (!body.fullscreen && !body.noFsApi) throw err(400, "fullscreen_required", "Тест тек толық экран режимінде басталады");
    var qs = await loadQuestions(env, t.id); if (!qs.length) throw err(409, "empty_test");
    var id = rid("sla"), n = now(), ord = null;
    if (t.shuffle) { ord = { q: shuffled(qs.map(function (q) { return q.id; }), id), o: {} }; qs.forEach(function (q) { var o = J(q.options, []); if (o.length) ord.o[q.id] = shuffled(o.map(function (x) { return x.id; }), id + q.id); }); }
    var deadline = n + t.duration_min * 60000;
    if (t.closes_at) deadline = Math.min(deadline, Date.parse(t.closes_at));
    try {
      await run(env, "INSERT INTO sl_attempts (id, test_id, student_id, status, started_ms, deadline_ms, heartbeat_ms, answers, q_order, client) VALUES (?, ?, ?, 'in_progress', ?, ?, ?, '{}', ?, ?)",
        [id, t.id, u.id, n, deadline, n, ord ? JSON.stringify(ord) : null, JSON.stringify({ ua: (req.headers.get("user-agent") || "").slice(0, 200), fs: !!body.fullscreen })]);
    } catch (e) { throw err(409, "already_attempted", "Тест бір рет қана тапсырылады"); } // UNIQUE(test_id, student_id) — екі вкладкадан бір мезетте бастау мүмкін емес
    await logEv(env, id, "start", { fullscreen: !!body.fullscreen, noFsApi: !!body.noFsApi });
    return H.g(studentPayload(t, await one(env, "SELECT * FROM sl_attempts WHERE id = ?", [id]), qs));
  }
  function sanitizeAnswers(qs, ans) { var out = {}; ans = ans || {}; qs.forEach(function (q) { var v = ans[q.id]; if (v == null) return; if (q.type === "multiple") { if (Array.isArray(v)) out[q.id] = v.map(String).slice(0, 10); } else out[q.id] = String(v).slice(0, MAX_ANS); }); return out; }
  async function save(env, u, body) {
    var a = await myAttempt(env, u, body.attemptId), t = await loadTest(env, a.test_id);
    a = await sweep(env, a, t);
    if (a.status !== "in_progress") return H.g({ status: a.status, attempt: attemptOut(a, t, true) });
    var qs = await loadQuestions(env, t.id), merged = Object.assign(J(a.answers, {}), sanitizeAnswers(qs, body.answers));
    if (now() > a.deadline_ms) return H.g(await finishOut(env, a, t, J(a.answers, {}), "timeout")); // мерзімнен кейін келген өзгерістер қабылданбайды
    await run(env, "UPDATE sl_attempts SET answers = ?, heartbeat_ms = ? WHERE id = ? AND status = 'in_progress'", [JSON.stringify(merged), now(), a.id]);
    return H.g({ ok: true, serverNow: now(), deadlineMs: a.deadline_ms });
  }
  async function heartbeat(env, u, body) {
    var a = await myAttempt(env, u, body.attemptId), t = await loadTest(env, a.test_id);
    a = await sweep(env, a, t);
    if (a.status === "in_progress") {
      var n0 = now(), bad = body.fs === false ? "fullscreen" : body.vis && body.vis !== "visible" ? "tab" : body.focus === false ? "blur" : null;
      if (a.heartbeat_ms && n0 - a.heartbeat_ms > HB_LIMIT_MS) await logEv(env, a.id, "connection_restored", { gapMs: n0 - a.heartbeat_ms });
      if (bad) { var li = await one(env, "SELECT at_ms FROM sl_attempt_events WHERE attempt_id = ? AND type = 'incident' ORDER BY at_ms DESC LIMIT 1", [a.id]); if (!li || n0 - li.at_ms > 60000) a = await incident(env, a, t, bad, { via: "heartbeat" }); }
      if (a.status === "in_progress") await run(env, "UPDATE sl_attempts SET heartbeat_ms = ? WHERE id = ? AND status = 'in_progress'", [n0, a.id]);
    }
    return H.g({ status: a.status, serverNow: now(), deadlineMs: a.deadline_ms, incidents: a.incidents || 0, attempt: a.status !== "in_progress" ? attemptOut(a, t, true) : null });
  }
  async function violation(env, u, body) {
    var a = await myAttempt(env, u, body.attemptId), t = await loadTest(env, a.test_id);
    a = await sweep(env, a, t);
    if (a.status !== "in_progress") return H.g({ status: a.status, attempt: attemptOut(a, t, true) });
    var kind = String(body.type || "other");
    if (kind === "return") { await logEv(env, a.id, "return", { of: VIOL[String(body.of)] ? String(body.of) : "other", awayMs: Math.max(0, Math.min(864e5, Math.round(Number(body.awayMs) || 0))) }); return H.g({ status: a.status, incidents: a.incidents || 0 }); }
    if (!VIOL[kind] || kind === "teacher") kind = "other";
    var last = await one(env, "SELECT at_ms, detail FROM sl_attempt_events WHERE attempt_id = ? AND type = 'incident' ORDER BY at_ms DESC LIMIT 1", [a.id]);
    if (last && now() - last.at_ms < 2000 && (J(last.detail, {}).kind === kind || kind === "blur")) return H.g({ status: a.status, incidents: a.incidents || 0, duplicate: true });
    a = await incident(env, a, t, kind, { client: String(body.detail || "").slice(0, 200) });
    return H.g({ status: a.status, incidents: a.incidents || 0, attempt: a.status !== "in_progress" ? attemptOut(a, t, true) : null });
  }
  async function finishOut(env, a, t, answers, status) { var f = await finalize(env, a, t, answers, status); return { status: f.status, attempt: attemptOut(f, t, true) }; }
  async function submit(env, u, body) {
    var a = await myAttempt(env, u, body.attemptId), t = await loadTest(env, a.test_id);
    if (a.status === "in_progress" && now() <= a.deadline_ms + GRACE_MS) {
      var qs = await loadQuestions(env, t.id), merged = Object.assign(J(a.answers, {}), sanitizeAnswers(qs, body.answers));
      return H.g(await finishOut(env, a, t, merged, now() > a.deadline_ms ? "timeout" : "submitted"));
    }
    a = await sweep(env, a, t);
    return H.g({ status: a.status, attempt: attemptOut(a, t, true) });
  }

  async function handle(req, env, u, path, method, helpers) {
    H = helpers; await ensure(env);
    var p = path.replace(/^\/api\/sigma/, "");
    if (p === "/tests" && method === "GET") return listTests(env, u);
    if (p === "/tests/save" && method === "POST") return saveTest(env, u, await H.R(req, 1.2e7));
    if (p === "/tests/status" && method === "POST") return setStatus(env, u, await H.R(req));
    if (p === "/tests/delete" && method === "POST") return delTest(env, u, await H.R(req));
    if (p === "/journal" && method === "GET") return journal(env, u, new URL(req.url).searchParams.get("testId"));
    if (p === "/attempts/reset" && method === "POST") return resetAttempt(env, u, await H.R(req));
    if (p === "/attempts/grade" && method === "POST") return manualGrade(env, u, await H.R(req));
    if (p === "/attempts/review" && method === "POST") return reviewAttempt(env, u, await H.R(req));
    if (p === "/attempts/start" && method === "POST") return start(env, u, await H.R(req), req);
    if (p === "/attempts/save" && method === "POST") return save(env, u, await H.R(req, 5e5));
    if (p === "/attempts/heartbeat" && method === "POST") return heartbeat(env, u, await H.R(req));
    if (p === "/attempts/violation" && method === "POST") return violation(env, u, await H.R(req));
    if (p === "/attempts/submit" && method === "POST") return submit(env, u, await H.R(req, 5e5));
    if (p === "/check" && method === "POST") { if (!isStaff(u)) throw err(403, "forbidden"); var b = await H.R(req); return H.g(SLMath.equiv(String(b.answer || ""), String(b.key || ""))); }
    throw err(404, "not_found");
  }
  return { handle: handle, VIOL: VIOL };
})();

;
var AMWorker=(()=>{var z=Object.defineProperty;var ft=Object.getOwnPropertyDescriptor;var Et=Object.getOwnPropertyNames;var wt=Object.prototype.hasOwnProperty;var ht=(e,t)=>{for(var s in t)z(e,s,{get:t[s],enumerable:!0})},_t=(e,t,s,i)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of Et(t))!wt.call(e,a)&&a!==s&&z(e,a,{get:()=>t[a],enumerable:!(i=ft(t,a))||i.enumerable});return e};var gt=e=>_t(z({},"__esModule",{value:!0}),e);var Qt={};ht(Qt,{default:()=>Zt});var v="am_session";var at={teachers:"teacher",students:"student",admins:"super_admin"},mt=["groups","disciplines","materials","assignments","submissions","groupInvites"],ot=["fullName","phone","department","disciplineIds","groupIds","teacherId","groupId","avatarColor","settings","adminLevel","firstName","lastName","specialty","course","groupName"],$=new TextEncoder,m=()=>new Date().toISOString();function g(e,t=200,s={}){return new Response(JSON.stringify(e),{status:t,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...s}})}var st=(e,t,s)=>g({error:t,message:s??t},e),c=class extends Error{constructor(t,s,i){super(i??s),this.status=t,this.code=s}};function Y(e){let t="";for(let s of e)t+=String.fromCharCode(s);return btoa(t).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}function St(e){for(e=e.replace(/-/g,"+").replace(/_/g,"/");e.length%4;)e+="=";return Uint8Array.from(atob(e),t=>t.charCodeAt(0))}function q(e=32){return Y(crypto.getRandomValues(new Uint8Array(e)))}function j(e){return`${e}_${q(9)}`}async function x(e){let t=await crypto.subtle.digest("SHA-256",$.encode(e));return Y(new Uint8Array(t))}function Dt(e,t){if(e.length!==t.length)return!1;let s=0;for(let i=0;i<e.length;i++)s|=e[i]^t[i];return s===0}async function L(e,t=crypto.getRandomValues(new Uint8Array(16)),s=1e5){let i=await crypto.subtle.importKey("raw",$.encode(e),"PBKDF2",!1,["deriveBits"]),a=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:t,iterations:s},i,256);return`pbkdf2$${s}$${Y(t)}$${Y(new Uint8Array(a))}`}async function dt(e,t){if(!t)return!1;let[s,i,a,n]=t.split("$");if(s!=="pbkdf2")return!1;let r=await L(e,St(a),Number(i));return Dt($.encode(r.split("$")[3]),$.encode(n))}function ct(e){let t={};for(let s of(e.headers.get("cookie")||"").split(";")){let i=s.indexOf("=");i>0&&(t[s.slice(0,i).trim()]=decodeURIComponent(s.slice(i+1).trim()))}return t}function J(e,t,s){return e.LOCAL_MODE?{"x-am-session":t}:{"set-cookie":It(t,s)}}function It(e,t){return`${v}=${e}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${t}`}async function R(e,t=2e6){if(Number(e.headers.get("content-length")||0)>t)throw new c(413,"too_large");if(!/json/i.test(e.headers.get("content-type")||""))throw new c(415,"bad_content_type");try{return await e.json()}catch{throw new c(400,"bad_json")}}var E=(e,t)=>{try{return e?JSON.parse(e):t}catch{return t}},H=e=>String(e||"").trim().toLowerCase(),ut=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);function Tt(e=""){let t=/Edg\//.test(e)?"Edge":/Firefox\//.test(e)?"Firefox":/Chrome\//.test(e)?"Chrome":/Safari\//.test(e)?"Safari":"Browser",s=/Windows/.test(e)?"Windows":/Android/.test(e)?"Android":/iPhone|iPad|iOS/.test(e)?"iOS":/Mac OS X/.test(e)?"macOS":/Linux/.test(e)?"Linux":"";return s?`${t} \xB7 ${s}`:t}var Rt=(e="")=>/Mobile|Android|iPhone|iPad/.test(e);function I(e,t=!0){let s=E(e.data,{}),i={id:e.id,role:e.role,status:e.status,fullName:s.fullName||e.email,email:e.email,createdAt:e.created_at,lastLoginAt:e.last_login_at||void 0};s.mustChangePassword&&(i.mustChangePassword=!0);if(!t)return{...i,email:e.role==="student"?void 0:e.email};for(let a of ot)s[a]!==void 0&&a!=="fullName"&&(i[a]=s[a]);return e.role==="teacher"&&(i.disciplineIds=i.disciplineIds||[],i.groupIds=i.groupIds||[]),e.role==="student"&&(i.disciplineIds=i.disciplineIds||[]),i}async function N(e,t){return e.DB.prepare("SELECT * FROM users WHERE id = ?").bind(t).first()}async function Ot(e,t){let s=ct(e)[v]||(t.LOCAL_MODE?e.headers.get("x-am-session"):null);if(!s)return null;let i=await x(s),a=await t.DB.prepare("SELECT u.*, s.last_seen AS am_ls FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?").bind(i,Date.now()).first();if(!a||a.status==="inactive")return null;let amNow=Date.now(),amIdle=(Number(t.SESSION_IDLE_DAYS)||7)*864e5;if(a.am_ls&&amNow-a.am_ls>amIdle)return await t.DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(i).run(),null;(!a.am_ls||amNow-a.am_ls>6e5)&&await t.DB.prepare("UPDATE auth_sessions SET last_seen = ? WHERE token_hash = ?").bind(amNow,i).run();delete a.am_ls;return a}async function X(e,t){let s=q(32);return await e.DB.prepare("INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").bind(await x(s),t,Date.now()+30*864e5,m()).run(),s}async function V(e,t,s,i){await e.DB.prepare("INSERT INTO logins (user_id, at, ip, device, ok) VALUES (?, ?, ?, ?, ?)").bind(s,m(),t.headers.get("cf-connecting-ip")||"",Tt(t.headers.get("user-agent")||""),i?1:0).run()}async function G(e,t,s,i,a){if(!t.length)return;let n=m(),r=e.DB.prepare("INSERT INTO notifications (id, user_id, kind, title, body, created_at, read) VALUES (?, ?, ?, ?, ?, ?, 0)");await e.DB.batch(t.map(l=>r.bind(j("n"),l,s,JSON.stringify(i),JSON.stringify(a),n)))}var amSecReady=!1;async function amSec(t){if(amSecReady)return;await t.DB.batch([t.DB.prepare("CREATE TABLE IF NOT EXISTS auth_failures (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, email TEXT, ip TEXT, at INTEGER NOT NULL)"),t.DB.prepare("CREATE INDEX IF NOT EXISTS idx_auth_failures_email ON auth_failures(kind, email, at)"),t.DB.prepare("CREATE INDEX IF NOT EXISTS idx_auth_failures_ip ON auth_failures(kind, ip, at)")]);amSecReady=!0}var AM_RL={login:{win:9e5,email:5,ip:200},pwchange:{win:9e5,email:5,ip:50},forgot:{win:36e5,email:3,ip:10},invite:{win:9e5,email:0,ip:20},clerk:{win:9e5,email:0,ip:60}};async function amCount(t,k,col,val,since){return val?(await t.DB.prepare(`SELECT COUNT(*) AS n FROM auth_failures WHERE kind = ? AND ${col==="ip"?"ip":"email"} = ? AND at > ?`).bind(k,val,since).first())?.n||0:0}async function amRL(t,k,email,ip){await amSec(t);let L=AM_RL[k],since=Date.now()-L.win;if(L.email&&await amCount(t,k,"email",email,since)>=L.email||L.ip&&await amCount(t,k,"ip",ip,since)>=L.ip)throw new c(429,"too_many_attempts",`too_many_attempts:${Math.round(L.win/6e4)}`)}async function amFail(t,k,email,ip,quiet){await amSec(t);let now=Date.now();await t.DB.prepare("INSERT INTO auth_failures (kind, email, ip, at) VALUES (?, ?, ?, ?)").bind(k,email||null,ip||null,now).run();let L=AM_RL[k];if(!quiet&&L.email&&email&&await amCount(t,k,"email",email,now-L.win)===L.email){let ad=((await t.DB.prepare("SELECT id FROM users WHERE role='super_admin'").all()).results||[]).map(z=>z.id);await G(t,ad,"warning",{kk:"Күдікті кіру әрекеттері",ru:"Подозрительные попытки входа"},{kk:`${email}: ${L.email} сәтсіз әрекет (IP ${ip||"?"}). Кіру ${Math.round(L.win/6e4)} минутқа бұғатталды.`,ru:`${email}: ${L.email} неудачных попыток (IP ${ip||"?"}). Вход заблокирован на ${Math.round(L.win/6e4)} мин.`})}Math.random()<.05&&await t.DB.batch([t.DB.prepare("DELETE FROM auth_failures WHERE at < ?").bind(now-30*864e5),t.DB.prepare("DELETE FROM auth_sessions WHERE expires_at < ?").bind(now)])}async function amOk(t,k,email){await amSec(t);await t.DB.prepare("DELETE FROM auth_failures WHERE kind = ? AND email = ?").bind(k,email).run()}var amIP=e=>e.headers.get("cf-connecting-ip")||"";function amCsp(t){let ch="";try{ch=t&&t.CLERK_PUBLISHABLE_KEY?amClerkHost(t):""}catch{}ch=/^[a-z0-9.-]+$/i.test(ch)?" https://"+ch:"";let cl=ch+" https://*.clerk.accounts.dev https://*.clerk.com";return["default-src 'self'","script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net"+cl+" https://challenges.cloudflare.com","style-src 'self' 'unsafe-inline' https://fonts.googleapis.com","font-src 'self' data: https://fonts.gstatic.com","img-src 'self' data: blob: https://img.clerk.com"+cl,"connect-src 'self' https://cdn.jsdelivr.net"+cl+" https://api.clerk.com https://clerk-telemetry.com","frame-src 'self' blob:"+cl+" https://challenges.cloudflare.com","worker-src 'self' blob:","media-src 'self' data: blob:","manifest-src 'self'","object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'self'","upgrade-insecure-requests","report-uri /api/csp-report"].join("; ")}async function amCspReport(e,t){if(Number(e.headers.get("content-length")||0)>16384)return new Response(null,{status:204});let raw=await e.text().catch(()=>"");if(raw.length>16384)return new Response(null,{status:204});let j=E(raw,null),list=Array.isArray(j)?j.map(x=>x&&x.body).filter(Boolean):j&&j["csp-report"]?[j["csp-report"]]:[],now=m(),cut=new Date(Date.now()-36e5).toISOString();if(!list.length)return new Response(null,{status:204});try{if(((await t.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE type = 'csp_violation' AND at > ?").bind(cut).first())?.n||0)>=200)return new Response(null,{status:204});for(let r of list.slice(0,5)){let p=k=>String(r[k]??r[k.replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]??"").slice(0,200),doc=p("document-uri");try{doc=new URL(doc).pathname}catch{}await t.DB.prepare("INSERT INTO events (user_id, at, type, data) VALUES ('csp', ?, 'csp_violation', ?)").bind(now,JSON.stringify({directive:p("effective-directive")||p("violated-directive"),blocked:p("blocked-uri"),page:doc,source:p("source-file"),line:p("line-number")})).run()}}catch(z){console.error("csp report",z)}return new Response(null,{status:204})}function amSecHeaders(r,t){let h=new Headers(r.headers);h.set("x-content-type-options","nosniff");h.set("x-frame-options","SAMEORIGIN");h.set("referrer-policy","strict-origin-when-cross-origin");h.set("permissions-policy","camera=(), microphone=(), geolocation=(), payment=()");h.set("strict-transport-security","max-age=31536000");/text\/html/.test(h.get("content-type")||"")&&h.set("content-security-policy",amCsp(t));h.set("cross-origin-opener-policy","same-origin-allow-popups");return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})}function amZipNames(b){let n=b.length,eo=-1;for(let k=n-22;k>=Math.max(0,n-65557);k--)if(b[k]===80&&b[k+1]===75&&b[k+2]===5&&b[k+3]===6){eo=k;break}if(eo<0)return null;let dv=new DataView(b.buffer,b.byteOffset,b.byteLength),cnt=dv.getUint16(eo+10,!0),off=dv.getUint32(eo+16,!0),out=[],td=new TextDecoder;for(let k=0,p=off;k<cnt;k++){if(p+46>n||dv.getUint32(p,!0)!==33639248)return null;let nl=dv.getUint16(p+28,!0),xl=dv.getUint16(p+30,!0),cl=dv.getUint16(p+32,!0);out.push(td.decode(b.subarray(p+46,p+46+nl)));p+=46+nl+xl+cl}return out}function amCheckFile(i,b){let bad=()=>{throw new c(400,"bad_file_content")};if(i==="pdf"){(b[0]!==37||b[1]!==80||b[2]!==68||b[3]!==70||b[4]!==45)&&bad();return}(b[0]!==80||b[1]!==75||b[2]!==3||b[3]!==4)&&bad();let nm=amZipNames(b);(!nm||!nm.includes("[Content_Types].xml"))&&bad();let need={docx:"word/",pptx:"ppt/",xlsx:"xl/"}[i];nm.some(z=>z.startsWith(need))||bad();nm.some(z=>/vbaProject\.bin$|(^|\/)activeX\/|embeddings\/oleObject|\.(exe|dll|bat|cmd|com|js|vbs|ps1|scr|jar|msi|sh)$/i.test(z)||z.includes("..")||z.startsWith("/"))&&bad()}var AM_BK_TABLES=["users","entities","progress","events","activity","logins","notifications","conversations","invites","sl_tests","sl_questions","sl_test_targets","sl_attempts","sl_attempt_events","files","file_chunks"];async function amTables(t){return new Set(((await t.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results||[]).map(z=>z.name))}function amIsSuper(s){return s.role==="super_admin"&&E(s.data,{}).adminLevel!=="admin"}async function amSha(o){let h=await crypto.subtle.digest("SHA-256",$.encode(JSON.stringify(o)));return[...new Uint8Array(h)].map(z=>z.toString(16).padStart(2,"0")).join("")}function amB64(u){let s2="";for(let k=0;k<u.length;k+=32768)s2+=String.fromCharCode(...u.subarray(k,k+32768));return btoa(s2)}function amBytes(v){return v instanceof ArrayBuffer?new Uint8Array(v):ArrayBuffer.isView(v)?new Uint8Array(v.buffer,v.byteOffset,v.byteLength):Array.isArray(v)?Uint8Array.from(v):null}var AM_BK_REQ=["users","entities"],AM_BK_ITER=1e5;function amUnB64(s2){let b=atob(s2),u=new Uint8Array(b.length);for(let k=0;k<b.length;k++)u[k]=b.charCodeAt(k);return u}async function amShaS(str){let h=await crypto.subtle.digest("SHA-256",$.encode(str));return[...new Uint8Array(h)].map(z=>z.toString(16).padStart(2,"0")).join("")}async function amKdf(pass,salt){let k=await crypto.subtle.importKey("raw",$.encode(pass),"PBKDF2",!1,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:AM_BK_ITER},k,{name:"AES-GCM",length:256},!1,["encrypt","decrypt"])}function amHdr(b){return JSON.stringify([b.format,b.version,b.createdAt,b.createdBy,b.checksum,b.manifest,b.encryption,b.ciphertext])}async function amHmac(t,msg){if(!t.BACKUP_HMAC_KEY)return null;let k=await crypto.subtle.importKey("raw",$.encode(String(t.BACKUP_HMAC_KEY)),{name:"HMAC",hash:"SHA-256"},!1,["sign"]);return amB64(new Uint8Array(await crypto.subtle.sign("HMAC",k,$.encode(msg))))}function amEq(a,b){a=String(a||"");b=String(b||"");if(a.length!==b.length)return!1;let d=0;for(let k=0;k<a.length;k++)d|=a.charCodeAt(k)^b.charCodeAt(k);return d===0}async function amEv(t,uid,type,data){try{await t.DB.prepare("INSERT INTO events (user_id, at, type, data) VALUES (?, ?, ?, ?)").bind(uid,m(),type,JSON.stringify(data).slice(0,4e3)).run()}catch(z){console.error("event",z)}}async function amCols(t,n){return((await t.DB.prepare(`PRAGMA table_info(${n})`).all()).results||[])}async function amMeta(t){try{let r=await t.DB.prepare("SELECT value FROM am_meta WHERE key = 'rollback'").first();return r?E(r.value,null):null}catch{return null}}async function amDropStage(t){let have=await amTables(t);for(let n of AM_BK_TABLES)have.has("amstg_"+n)&&await t.DB.prepare(`DROP TABLE amstg_${n}`).run()}
async function AMBackup(e,t,s){if(!amIsSuper(s))throw new c(403,"forbidden");if(e.method!=="POST")throw new c(400,"backup_passphrase_required");let b=await R(e),pass=String(b&&b.passphrase||"");if(pass.length<12)throw new c(400,"backup_passphrase_weak");let have=await amTables(t),tables={},manifest={};for(let n of AM_BK_TABLES){if(!have.has(n))continue;let rows=(await t.DB.prepare(`SELECT * FROM ${n}`).all()).results||[];tables[n]=rows.map(r=>{let o={};for(let k in r){let v=r[k],u=v!==null&&typeof v=="object"?amBytes(v):null;o[k]=u?{$b64:amB64(u)}:v}return o});manifest[n]={rows:rows.length,columns:(await amCols(t,n)).map(z=>z.name)}}let plain=JSON.stringify(tables),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await amKdf(pass,salt),ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,$.encode(plain))),out={format:"ai-mentra-backup",version:2,createdAt:m(),createdBy:s.email,checksum:await amShaS(plain),manifest,encryption:{alg:"AES-256-GCM",kdf:"PBKDF2-SHA256",iter:AM_BK_ITER,salt:amB64(salt),iv:amB64(iv)},ciphertext:amB64(ct)},sig=await amHmac(t,amHdr(out));out.signature=sig?{alg:"HMAC-SHA256",value:sig}:null;await amEv(t,s.id,"admin_backup",{rows:Object.fromEntries(Object.entries(manifest).map(([k,v])=>[k,v.rows])),encrypted:!0,signed:!!sig});return new Response(JSON.stringify(out),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-disposition":`attachment; filename="ai-mentra-backup-${m().slice(0,10)}.json"`}})}
async function amValidate(t,tables,manifest){let bad=d=>{throw new c(400,"backup_invalid",d)},have=await amTables(t),counts={},warn=[];if(!tables||typeof tables!="object"||Array.isArray(tables))bad("tables");for(let r of AM_BK_REQ)Array.isArray(tables[r])||bad("missing table "+r);for(let n of Object.keys(tables)){if(!AM_BK_TABLES.includes(n)){warn.push("unknown table ignored: "+n);continue}let rows=tables[n];Array.isArray(rows)||bad(n+": not an array");manifest&&(manifest[n]&&manifest[n].rows===rows.length||bad(n+": row count does not match manifest"));if(!have.has(n)){warn.push("table missing in database, skipped: "+n);continue}let info=await amCols(t,n),col={};for(let ci of info)col[ci.name]=ci;let pk=info.filter(ci=>ci.pk).sort((a,b)=>a.pk-b.pk).map(ci=>ci.name),autoPk=pk.length===1&&/INTEGER/i.test(col[pk[0]].type),seen=new Set,unk=new Set;for(let k=0;k<rows.length;k++){let r=rows[k];(!r||typeof r!="object"||Array.isArray(r))&&bad(`${n}[${k}]: not an object`);for(let ci of info){let v=r[ci.name],ty=String(ci.type||"").toUpperCase();if(v===null||v===void 0){ci.notnull&&ci.dflt_value===null&&!(autoPk&&ci.pk)&&bad(`${n}[${k}].${ci.name}: required`);continue}if((ty.includes("INT")||ty.includes("REAL"))&&!(typeof v=="number"&&Number.isFinite(v)))bad(`${n}[${k}].${ci.name}: number expected`);if(ty.includes("TEXT")&&typeof v!="string")bad(`${n}[${k}].${ci.name}: text expected`);if(ty.includes("BLOB")&&!(typeof v=="object"&&typeof v.$b64=="string"))bad(`${n}[${k}].${ci.name}: blob expected`)}for(let kk of Object.keys(r))col[kk]||unk.add(kk);if(pk.length&&!(autoPk&&r[pk[0]]==null)){let key=JSON.stringify(pk.map(z=>r[z]));seen.has(key)&&bad(`${n}: duplicate key ${key}`);seen.add(key)}}unk.size&&warn.push(`${n}: unknown columns ignored: ${[...unk].slice(0,8).join(", ")}`);counts[n]=rows.length}let us=tables.users,roles=new Set(["super_admin","teacher","student"]),emails=new Set;us.some(u=>u&&u.role==="super_admin"&&u.status!=="inactive")||bad("no active super_admin in backup");for(let u of us){roles.has(u.role)||bad("users: bad role "+u.role);let em=String(u.email||"").toLowerCase();emails.has(em)&&bad("users: duplicate email "+em);emails.add(em);if(u.data!=null)try{JSON.parse(u.data)}catch{bad("users.data is not JSON: "+u.id)}}for(let x of tables.entities)if(x&&x.data!=null)try{JSON.parse(x.data)}catch{bad("entities.data is not JSON: "+x.id)}return{counts,warnings:warn}}
async function AMRestore(e,t,s){if(!amIsSuper(s))throw new c(403,"forbidden");let b=await R(e,8e7)||{},k=b.backup,dry=!!b.dryRun,fail=async(code,detail,st=400)=>{dry||await amEv(t,s.id,"admin_restore_failed",{code,detail:String(detail||"").slice(0,300)});throw new c(st,code,detail||code)};if(!dry&&b.confirm!=="RESTORE")throw new c(400,"confirm_required");(!k||typeof k!="object"||k.format!=="ai-mentra-backup")&&await fail("bad_backup","format");let tables,signed=!1,encrypted=!1,warnings=[];if(k.version===2){(typeof k.ciphertext!="string"||!k.encryption||typeof k.encryption.salt!="string"||typeof k.encryption.iv!="string"||k.encryption.alg!=="AES-256-GCM"||typeof k.checksum!="string")&&await fail("bad_backup","envelope");if(t.BACKUP_HMAC_KEY){let exp=await amHmac(t,amHdr(k));(!k.signature||!amEq(k.signature.value,exp))&&await fail("backup_signature_invalid","HMAC signature is missing or does not match");signed=!0}else k.signature&&warnings.push("signed backup, but BACKUP_HMAC_KEY is not configured: authorship not verified");let pass=String(b.passphrase||"");pass||await fail("backup_passphrase_required");let plain=null;try{let key=await amKdf(pass,amUnB64(k.encryption.salt));plain=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:amUnB64(k.encryption.iv)},key,amUnB64(k.ciphertext)))}catch{}plain===null&&await fail("backup_decrypt_failed","wrong passphrase or damaged file");await amShaS(plain)!==k.checksum&&await fail("backup_checksum_mismatch");tables=E(plain,null);encrypted=!0}else if(k.version===1){await amSha(k.tables)!==k.checksum&&await fail("backup_checksum_mismatch");tables=k.tables;warnings.push("legacy backup v1: not encrypted, not signed")}else await fail("bad_backup","unsupported version "+k.version);let v;try{v=await amValidate(t,tables,k.version===2?k.manifest:null)}catch(z){await fail(z.code||"backup_invalid",z.message)}warnings.push(...v.warnings);let summary={createdAt:k.createdAt||null,createdBy:k.createdBy||null,version:k.version,encrypted,signed,rows:v.counts,warnings:warnings.slice(0,60)};if(dry)return g({ok:!0,dryRun:!0,...summary});let have=await amTables(t);if(Object.keys(tables).some(n=>n.startsWith("sl_")&&!have.has(n))&&typeof SLServer!="undefined"){await SLServer.handle(new Request("https://local/api/sigma/tests"),t,s,"/api/sigma/tests","GET",{g,c,R,E,m,I,G}).catch(()=>{});have=await amTables(t)}let plan=AM_BK_TABLES.filter(n=>Array.isArray(tables[n])&&have.has(n)),cols={};await amDropStage(t);try{for(let n of plan){let ddl=(await t.DB.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name = ?").bind(n).first())?.sql||"",sd=ddl.replace(new RegExp(`^\\s*CREATE\\s+TABLE\\s+(IF\\s+NOT\\s+EXISTS\\s+)?["\`]?${n}["\`]?`,"i"),`CREATE TABLE amstg_${n}`);if(sd===ddl)throw new Error("ddl "+n);await t.DB.prepare(sd).run();let cs=(await amCols(t,n)).map(z=>z.name);cols[n]=cs;let ins=[];for(let r of tables[n]){let ks=Object.keys(r).filter(z=>cs.includes(z));ks.length&&ins.push(t.DB.prepare(`INSERT INTO amstg_${n} (${ks.join(", ")}) VALUES (${ks.map(()=>"?").join(", ")})`).bind(...ks.map(z=>{let x=r[z];return x&&typeof x=="object"&&typeof x.$b64=="string"?amUnB64(x.$b64).buffer:x===void 0?null:x})))}for(let p=0;p<ins.length;p+=300)await t.DB.batch(ins.slice(p,p+300))}}catch(z){console.error("restore staging",z);await amDropStage(t).catch(()=>{});await fail("restore_failed","backup data rejected by the database ("+String(z&&z.message||z).slice(0,160)+"); current data was not changed",500)}let sw=[t.DB.prepare("CREATE TABLE IF NOT EXISTS am_meta (key TEXT PRIMARY KEY, value TEXT)")];for(let n of AM_BK_TABLES)sw.push(t.DB.prepare(`DROP TABLE IF EXISTS amrb_${n}`));for(let n of plan){let cl=cols[n].join(", ");sw.push(t.DB.prepare(`CREATE TABLE amrb_${n} AS SELECT * FROM ${n}`),t.DB.prepare(`DELETE FROM ${n}`),t.DB.prepare(`INSERT INTO ${n} (${cl}) SELECT ${cl} FROM amstg_${n}`),t.DB.prepare(`DROP TABLE amstg_${n}`))}sw.push(t.DB.prepare("INSERT OR REPLACE INTO am_meta (key, value) VALUES ('rollback', ?)").bind(JSON.stringify({at:m(),by:s.email,tables:plan,from:k.createdAt||null})));try{await t.DB.batch(sw)}catch(z){console.error("restore swap",z);await amDropStage(t).catch(()=>{});await fail("restore_failed","database transaction failed and was rolled back; current data was not changed",500)}await amEv(t,s.id,"admin_restore",{from:k.createdAt,rows:v.counts,encrypted,signed});return g({ok:!0,...summary,rollbackAvailable:!0})}
async function AMRestoreStatus(t,s){if(!amIsSuper(s))throw new c(403,"forbidden");return g({rollback:await amMeta(t)})}
async function AMRollback(e,t,s){if(!amIsSuper(s))throw new c(403,"forbidden");let b=await R(e)||{},meta=await amMeta(t);if(!meta)throw new c(404,"no_rollback");let have=await amTables(t);if(b.discard){let q2=meta.tables.filter(n=>have.has("amrb_"+n)).map(n=>t.DB.prepare(`DROP TABLE amrb_${n}`));q2.push(t.DB.prepare("DELETE FROM am_meta WHERE key = 'rollback'"));await t.DB.batch(q2);await amEv(t,s.id,"admin_rollback_discard",{restoreAt:meta.at});return g({ok:!0})}if(b.confirm!=="ROLLBACK")throw new c(400,"confirm_required");let sw=[];for(let n of meta.tables){if(!have.has("amrb_"+n))throw new c(409,"rollback_incomplete");let rc=new Set((await amCols(t,"amrb_"+n)).map(z=>z.name)),cl=(await amCols(t,n)).map(z=>z.name).filter(z=>rc.has(z)).join(", ");sw.push(t.DB.prepare(`DELETE FROM ${n}`),t.DB.prepare(`INSERT INTO ${n} (${cl}) SELECT ${cl} FROM amrb_${n}`),t.DB.prepare(`DROP TABLE amrb_${n}`))}sw.push(t.DB.prepare("DELETE FROM am_meta WHERE key = 'rollback'"));try{await t.DB.batch(sw)}catch(z){console.error("rollback",z);throw new c(500,"rollback_failed","transaction rolled back; data unchanged")}await amEv(t,s.id,"admin_rollback",{restoreAt:meta.at,from:meta.from});return g({ok:!0})}var amMigDone=!1;async function amMig(t){if(amMigDone)return;let cols=async n=>new Set(((await t.DB.prepare(`PRAGMA table_info(${n})`).all()).results||[]).map(z=>z.name));try{let ec=await cols("entities"),uc=await cols("users"),sc=await cols("auth_sessions"),q2=[];ec.size&&!ec.has("updated_by")&&q2.push("ALTER TABLE entities ADD COLUMN updated_by TEXT");uc.size&&!uc.has("updated_at")&&q2.push("ALTER TABLE users ADD COLUMN updated_at TEXT");uc.size&&!uc.has("updated_by")&&q2.push("ALTER TABLE users ADD COLUMN updated_by TEXT");sc.size&&!sc.has("last_seen")&&q2.push("ALTER TABLE auth_sessions ADD COLUMN last_seen INTEGER");for(let z of q2)await t.DB.prepare(z).run();await t.DB.prepare("CREATE INDEX IF NOT EXISTS idx_users_teacher ON users(json_extract(data, '$.teacherId'))").run().catch(()=>{});amMigDone=!0}catch(z){console.error("migrate",z)}}function amConf(since,row,me){if(since&&row&&row.updated_at&&row.updated_at>since&&row.updated_by&&row.updated_by!==me)throw new c(409,"edit_conflict")}async function amUsersFor(e,t){try{if(t.role==="teacher")return(await e.DB.prepare("SELECT * FROM users WHERE role IN ('teacher','super_admin') OR (role = 'student' AND json_extract(data, '$.teacherId') = ?)").bind(t.id).all()).results;if(t.role==="student")return(await e.DB.prepare("SELECT * FROM users WHERE id IN (?, ?)").bind(t.id,E(t.data,{}).teacherId||"").all()).results}catch(z){console.error("users query",z)}return(await e.DB.prepare("SELECT * FROM users").all()).results}async function AMSecurity(t,s){if(!amIsSuper(s))throw new c(403,"forbidden");await amSec(t);let now=Date.now(),rows=(await t.DB.prepare("SELECT kind, email, ip, at FROM auth_failures WHERE at > ? ORDER BY at DESC LIMIT 3000").bind(now-7*864e5).all()).results||[],grp={};for(let r of rows){if(r.kind==="forgot")continue;let k=r.kind+"|"+(r.email||r.ip||""),o=grp[k]??(grp[k]={kind:r.kind,email:r.email||null,ips:[],count:0,last:r.at,recent:0});o.count++;r.ip&&!o.ips.includes(r.ip)&&o.ips.length<5&&o.ips.push(r.ip);let LL=AM_RL[r.kind];LL&&now-r.at<LL.win&&o.recent++}let list=Object.values(grp).map(o=>{let LL=AM_RL[o.kind];return{kind:o.kind,email:o.email,ips:o.ips,count:o.count,last:new Date(o.last).toISOString(),locked:!!(o.email&&LL&&LL.email&&o.recent>=LL.email)}}).sort((a,b)=>b.locked-a.locked||b.count-a.count).slice(0,100),ev=async ty=>{let r=await t.DB.prepare("SELECT at, user_id FROM events WHERE type = ? ORDER BY at DESC LIMIT 1").bind(ty).first();return r?{at:r.at,by:r.user_id}:null};return g({failures:list,total7d:rows.length,lastBackup:await ev("admin_backup"),lastRestore:await ev("admin_restore"),idleDays:Number(t.SESSION_IDLE_DAYS)||7,audit:await amAuditList(t),csp:await amCspList(t)})}async function amCspList(t){let rows=(await t.DB.prepare("SELECT at, data FROM events WHERE type = 'csp_violation' AND at > ? ORDER BY at DESC LIMIT 300").bind(new Date(Date.now()-7*864e5).toISOString()).all()).results||[],g2={};for(let r of rows){let d=E(r.data,{}),k=d.directive+" "+d.blocked;(g2[k]??(g2[k]={directive:d.directive,blocked:d.blocked,page:d.page,count:0,last:r.at})).count++}return{count:rows.length,top:Object.values(g2).sort((a,b)=>b.count-a.count).slice(0,10)}}async function AMUnlock(e,t,s){if(!amIsSuper(s))throw new c(403,"forbidden");let b=await R(e),em=H(b&&b.email);if(!em)throw new c(400,"bad_request");await amSec(t);await t.DB.prepare("DELETE FROM auth_failures WHERE email = ? AND kind IN ('login','pwchange')").bind(em).run();await t.DB.prepare("INSERT INTO events (user_id, at, type, data) VALUES (?, ?, 'admin_unlock', ?)").bind(s.id,m(),JSON.stringify({email:em})).run();return g({ok:!0})}function amPw(p,em){p=String(p||"");return p.length>=8&&p.length<=200&&/\p{L}/u.test(p)&&/\d/.test(p)&&p.toLowerCase()!==String(em||"").trim().toLowerCase()}async function amAudit(t,by,data){try{await t.DB.prepare("INSERT INTO events (user_id, at, type, data) VALUES (?, ?, 'admin_audit', ?)").bind(by,m(),JSON.stringify(data).slice(0,4e3)).run()}catch(z){console.error("audit",z)}}async function amSubsFor(e,uid){try{return(await e.DB.prepare("SELECT id, owner_id, data FROM entities WHERE collection = 'submissions' AND json_extract(data, '$.studentId') = ?").bind(uid).all()).results.map(r=>({...E(r.data,{}),id:r.id,_owner:r.owner_id}))}catch(z){return F(e,"submissions")}}async function amAuditList(t){let rows=(await t.DB.prepare("SELECT user_id, at, type, data FROM events WHERE type IN ('admin_audit','admin_backup','admin_restore','admin_restore_failed','admin_rollback','admin_rollback_discard','admin_unlock') ORDER BY at DESC LIMIT 100").all()).results||[],ids=[...new Set(rows.map(r=>r.user_id))],nm={};for(let k=0;k<ids.length;k+=80){let ch=ids.slice(k,k+80);for(let u of(await t.DB.prepare(`SELECT id, email, data FROM users WHERE id IN (${ch.map(()=>"?").join(",")})`).bind(...ch).all()).results||[])nm[u.id]=E(u.data,{}).fullName||u.email}return rows.map(r=>({at:r.at,type:r.type,by:nm[r.user_id]||r.user_id,data:E(r.data,{})}))}async function yt(e,t){let{email:s,password:i}=await R(e),a=H(s),amI=amIP(e);if(!a||!i)throw new c(400,"missing_credentials");await amRL(t,"login",a,amI);let n=await t.DB.prepare("SELECT * FROM users WHERE email = ?").bind(a).first();if(!n&&t.ADMIN_EMAIL&&t.ADMIN_PASSWORD&&a===H(t.ADMIN_EMAIL)&&!await t.DB.prepare("SELECT 1 FROM users WHERE role = 'super_admin' LIMIT 1").first()&&i===t.ADMIN_PASSWORD){let p=j("admin");await t.DB.prepare("INSERT INTO users (id, email, role, status, password_hash, data, created_at) VALUES (?, ?, 'super_admin', 'active', ?, ?, ?)").bind(p,a,await L(i),JSON.stringify({fullName:t.ADMIN_NAME||"Super Admin"}),m()).run(),n=await N(t,p)}if(!n||!await dt(i,n.password_hash))throw n&&await V(t,e,n.id,!1),await amFail(t,"login",a,amI),new c(401,"invalid_credentials");if(n.status==="inactive")throw new c(403,"account_inactive");await amOk(t,"login",a);let r=m();await t.DB.prepare("UPDATE users SET last_login_at = ?, status = CASE WHEN status = 'invited' THEN 'active' ELSE status END WHERE id = ?").bind(r,n.id).run(),await V(t,e,n.id,!0);let l=await X(t,n.id);return n.last_login_at=r,g({user:I(n)},200,J(t,l,30*86400))}async function Nt(e,t){let s=ct(e)[v]||(t.LOCAL_MODE?e.headers.get("x-am-session"):null);return s&&await t.DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await x(s)).run(),g({ok:!0},200,J(t,"",0))}async function bt(e,t,rq){let amI=rq?amIP(rq):"";await amRL(e,"invite",null,amI);let s=await e.DB.prepare("SELECT * FROM invites WHERE token_hash = ? AND expires_at > ?").bind(await x(t),Date.now()).first();if(!s)throw await amFail(e,"invite",null,amI,1),new c(404,"invite_not_found");let i={kind:s.kind};if(s.kind==="user"){let a=await N(e,s.user_id);if(!a)throw new c(404,"invite_not_found");i.user={fullName:I(a).fullName,email:a.email,role:a.role};let n=E(a.data,{});if(n.groupId){let r=await e.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id=?").bind(n.groupId).first();r&&(i.groupName=E(r.data,{}).name)}}else{let a=await e.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id=?").bind(s.group_id).first();if(!a)throw new c(404,"invite_not_found");let n=E(a.data,{});i.groupName=n.name;let r=n.teacherId?await N(e,n.teacherId):null;r&&(i.teacherName=I(r).fullName)}return g(i)}async function At(e,t){let{token:s,password:i,fullName:a,email:n}=await R(e),amI=amIP(e);await amRL(t,"invite",null,amI);if(!s||!amPw(i,n))throw new c(400,"weak_password");let r=await x(s),l=await t.DB.prepare("SELECT * FROM invites WHERE token_hash = ? AND expires_at > ?").bind(r,Date.now()).first();if(!l)throw await amFail(t,"invite",null,amI,1),new c(404,"invite_not_found");let o;if(l.kind==="user"){let f=await N(t,l.user_id);if(!f)throw new c(404,"invite_not_found");let S=E(f.data,{});delete S.mustChangePassword;a&&String(a).trim()&&(S.fullName=String(a).trim().slice(0,120)),await t.DB.prepare("UPDATE users SET password_hash = ?, status = 'active', data = ? WHERE id = ?").bind(await L(i),JSON.stringify(S),f.id).run(),await t.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(f.id).run(),await t.DB.prepare("DELETE FROM invites WHERE token_hash = ?").bind(r).run(),o=f.id}else{let f=H(n);if(!ut(f)||!a)throw new c(400,"missing_fields");let S=await t.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id=?").bind(l.group_id).first();if(!S)throw new c(404,"invite_not_found");let w=E(S.data,{}),D=await t.DB.prepare("SELECT * FROM users WHERE email = ?").bind(f).first();if(D){let b=E(D.data,{});if(D.role!=="student"||D.password_hash||b.groupId!==l.group_id)throw new c(409,"email_taken");b.fullName=String(a).trim().slice(0,120)||b.fullName,await t.DB.prepare("UPDATE users SET password_hash = ?, status = 'active', data = ? WHERE id = ?").bind(await L(i),JSON.stringify(b),D.id).run(),o=D.id,await t.DB.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").bind(m(),o).run(),await V(t,e,o,!0);let B=await X(t,o);return g({user:I(await N(t,o))},200,J(t,B,30*86400))}o=j("s");let O={fullName:String(a).trim().slice(0,120),teacherId:w.teacherId,groupId:l.group_id,disciplineIds:w.disciplineIds||[]};await t.DB.prepare("INSERT INTO users (id, email, role, status, password_hash, data, created_at) VALUES (?, ?, 'student', 'active', ?, ?, ?)").bind(o,f,await L(i),JSON.stringify(O),m()).run(),w.teacherId&&await G(t,[w.teacherId],"info",{kk:"\u0416\u0430\u04A3\u0430 \u0441\u0442\u0443\u0434\u0435\u043D\u0442",ru:"\u041D\u043E\u0432\u044B\u0439 \u0441\u0442\u0443\u0434\u0435\u043D\u0442"},{kk:`${O.fullName} ${w.name} \u0442\u043E\u0431\u044B\u043D\u0430 \u0448\u0430\u049B\u044B\u0440\u0443 \u0430\u0440\u049B\u044B\u043B\u044B \u049B\u043E\u0441\u044B\u043B\u0434\u044B.`,ru:`${O.fullName} \u043F\u0440\u0438\u0441\u043E\u0435\u0434\u0438\u043D\u0438\u043B\u0441\u044F(\u0430\u0441\u044C) \u043A \u0433\u0440\u0443\u043F\u043F\u0435 ${w.name} \u043F\u043E \u043F\u0440\u0438\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u044E.`})}await t.DB.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").bind(m(),o).run(),await V(t,e,o,!0);let p=await X(t,o),d=await N(t,o);return g({user:I(d)},200,J(t,p,30*86400))}async function Lt(e,t){let{email:s}=await R(e),i=H(s),amI=amIP(e);await amRL(t,"forgot",i,amI),await amFail(t,"forgot",i,amI,1);let a=i&&await t.DB.prepare("SELECT * FROM users WHERE email = ?").bind(i).first();if(a){let n=E(a.data,{}),r=new Set;a.role==="student"&&n.teacherId&&r.add(n.teacherId);let l=await t.DB.prepare("SELECT id FROM users WHERE role='super_admin'").all();for(let p of l.results)r.add(p.id);r.delete(a.id);let o=n.fullName||a.email;await G(t,[...r],"warning",{kk:"\u049A\u04B1\u043F\u0438\u044F\u0441\u04E9\u0437\u0434\u0456 \u049B\u0430\u043B\u043F\u044B\u043D\u0430 \u043A\u0435\u043B\u0442\u0456\u0440\u0443 \u0441\u04B1\u0440\u0430\u0443\u044B",ru:"\u0417\u0430\u043F\u0440\u043E\u0441 \u043D\u0430 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u043F\u0430\u0440\u043E\u043B\u044F"},{kk:`${o} (${a.email}) \u049B\u04B1\u043F\u0438\u044F\u0441\u04E9\u0437\u0434\u0456 \u049B\u0430\u043B\u043F\u044B\u043D\u0430 \u043A\u0435\u043B\u0442\u0456\u0440\u0443\u0434\u0456 \u0441\u04B1\u0440\u0430\u0434\u044B. \u041F\u0430\u0439\u0434\u0430\u043B\u0430\u043D\u0443\u0448\u044B \u0431\u0435\u0442\u0456\u043D\u0435\u043D \u0436\u0430\u04A3\u0430 \u0448\u0430\u049B\u044B\u0440\u0443 \u0441\u0456\u043B\u0442\u0435\u043C\u0435\u0441\u0456\u043D \u0436\u0430\u0441\u0430\u04A3\u044B\u0437.`,ru:`${o} (${a.email}) \u0437\u0430\u043F\u0440\u043E\u0441\u0438\u043B(\u0430) \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u043F\u0430\u0440\u043E\u043B\u044F. \u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043D\u043E\u0432\u0443\u044E \u0441\u0441\u044B\u043B\u043A\u0443-\u043F\u0440\u0438\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u0435 \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F.`})}return g({ok:!0})}async function F(e,t){return(await e.DB.prepare("SELECT id, owner_id, data FROM entities WHERE collection = ?").bind(t).all()).results.map(i=>({...E(i.data,{}),id:i.id,_owner:i.owner_id}))}var C=e=>{let{_owner:t,...s}=e;return s};async function xt(e,t){let i=await amUsersFor(e,t),a=await F(e,"groups"),n=I(t),r,l,o;t.role==="super_admin"?(r=i.filter(d=>d.role==="teacher").map(d=>I(d)),l=i.filter(d=>d.role==="student").map(d=>I(d)),o=a):t.role==="teacher"?(r=i.filter(d=>d.role==="teacher").map(d=>d.id===t.id?I(d):I(d,!1)),l=i.filter(d=>d.role==="student"&&E(d.data,{}).teacherId===t.id).map(d=>I(d)),o=a.filter(d=>d.teacherId===t.id)):(l=[n],r=i.filter(d=>d.role==="teacher"&&d.id===n.teacherId).map(d=>I(d,!1)),o=a.filter(d=>d.id===n.groupId));let p=t.role==="student"?[]:i.filter(d=>d.role==="super_admin").map(d=>({id:d.id,role:d.role,fullName:I(d).fullName,adminLevel:E(d.data,{}).adminLevel}));return{me:n,teachers:r,students:l,groups:o,admins:p}}async function kt(e,t){var tt;let s=await xt(e,t),i=s.students.map(u=>u.id),a=t.role==="student"?[t.id]:i,n=new Date(Date.now()-180*864e5).toISOString(),r=Date.now()-180*864e5,l=async(u,_,K=[])=>{let et=[];for(let P=0;P<_.length;P+=80){let it=_.slice(P,P+80),lt=u.replace("(?)",`(${it.map(()=>"?").join(",")})`),pt=await e.DB.prepare(lt).bind(...it,...K).all();et.push(...pt.results)}return et},o=await F(e,"disciplines"),p=await F(e,"materials"),d=await F(e,"assignments"),f=t.role==="student"?await amSubsFor(e,t.id):await F(e,"submissions"),S=new Set(s.groups.map(u=>u.id));if(t.role==="teacher"){let amD=new Set(s.me.disciplineIds||[]);p=p.filter(_=>_._owner===t.id||amD.has(_.disciplineId));d=d.filter(_=>_._owner===t.id||(_.groupIds||[]).some(K=>S.has(K)));let u=new Set(d.map(_=>_.id));f=f.filter(_=>u.has(_.assignmentId))}else if(t.role==="student"){let u=new Set(s.me.disciplineIds||[]);p=p.filter(_=>_.access!=="teachers"&&u.has(_.disciplineId)),d=d.filter(_=>_.status!=="draft"&&((_.groupIds||[]).includes(s.me.groupId)||(_.studentIds||[]).includes(t.id))),f=f.filter(_=>_.studentId===t.id)}let w=await l("SELECT user_id, topic_id, data FROM progress WHERE user_id IN (?)",a),D={};for(let u of w)(D[tt=u.user_id]??(D[tt]={}))[u.topic_id]=E(u.data,{});let b=(await l("SELECT user_id, at, type, topic_id, exercise_id, correct, score, data FROM events WHERE user_id IN (?) AND at >= ? ORDER BY at",a,[n])).map(u=>{let _={userId:u.user_id,at:u.at,type:u.type};return u.topic_id&&(_.topicId=u.topic_id),u.exercise_id&&(_.exerciseId=u.exercise_id),u.correct!==null&&(_.correct=!!u.correct),u.score!==null&&(_.score=u.score),u.data&&Object.assign(_,{data:E(u.data,void 0)}),_}),T=(await l("SELECT user_id, start_ms, end_ms, active_min, device FROM activity WHERE user_id IN (?) AND end_ms >= ? ORDER BY start_ms",a,[r])).map(u=>({userId:u.user_id,start:u.start_ms,end:u.end_ms,activeMin:u.active_min,device:u.device})),A=(await l("SELECT user_id, at, ip, device, ok FROM logins WHERE user_id IN (?) AND at >= ? ORDER BY at DESC",a,[n])).map(u=>({userId:u.user_id,at:u.at,ip:u.ip,device:u.device,ok:!!u.ok})),U=await l("SELECT id, data FROM entities WHERE collection='diagnostics' AND id IN (?)",a),h={};for(let u of U)h[u.id]=E(u.data,{});let k=await e.DB.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").bind(t.id).all(),M=await e.DB.prepare("SELECT data FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100").bind(t.id).all(),y=await e.DB.prepare("SELECT data FROM entities WHERE collection='settings' AND id='platform'").first();return g({serverTime:m(),me:s.me,admins:s.admins,teachers:s.teachers,students:s.students,groups:s.groups.map(C),disciplines:o.map(C),materials:p.map(C),assignments:d.map(C),submissions:f.map(C),diagnostics:h,progress:D,events:b,activity:T,logins:A,notifications:k.results.map(u=>({id:u.id,kind:u.kind,title:E(u.title,{}),body:E(u.body,{}),createdAt:u.created_at,read:!!u.read})),conversations:M.results.map(u=>E(u.data,{})),settings:y?E(y.data,{}):{},mentor:{live:!!e.GEMINI_API_KEY,model:e.GEMINI_MODEL||"gemini-3.5-flash-lite"},storage:!!e.FILES})}async function Bt(e,t,s){let i=await R(e,4e6),{collection:a}=i,n=Array.isArray(i.upserts)?i.upserts.slice(0,1e3):[],r=Array.isArray(i.deletes)?i.deletes.slice(0,1e3):[],l={ok:!0,invites:{}},amS=typeof i.since=="string"?i.since:"";if(at[a]){l._s=amS;let p=at[a];for(let d of n)await Ct(t,s,p,d,l);for(let d of r)await Ft(t,s,p,d);return delete l._s,g(l)}if(a==="diagnostics"){if(s.role!=="student")throw new c(403,"forbidden");let p=n[0]??{};return await t.DB.prepare("INSERT INTO entities (collection, id, owner_id, data, updated_at) VALUES ('diagnostics', ?, ?, ?, ?) ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(s.id,s.id,JSON.stringify(p),m()).run(),g(l)}if(a==="settings"){if(s.role!=="super_admin")throw new c(403,"forbidden");return await t.DB.prepare("INSERT INTO entities (collection, id, owner_id, data, updated_at) VALUES ('settings', 'platform', ?, ?, ?) ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(s.id,JSON.stringify(n[0]??{}),m()).run(),g(l)}if(!mt.includes(a))throw new c(400,"unknown_collection");let o=[];for(let p of n){if(!p||typeof p!="object"||!p.id)continue;let d=String(p.id).slice(0,120),f=await t.DB.prepare("SELECT owner_id, data, updated_at, updated_by FROM entities WHERE collection = ? AND id = ?").bind(a,d).first(),S=(amConf(amS,f,s.id),f)?{...E(f.data,{}),_owner:f.owner_id}:null,w={...p};delete w._owner;let D=w._invite;delete w._invite,await nt(t,s,a,w,S);let O=S?._owner??s.id;o.push(t.DB.prepare("INSERT INTO entities (collection, id, owner_id, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(a,d,O,JSON.stringify(w),m(),s.id)),a==="groupInvites"&&D&&o.push(t.DB.prepare("INSERT OR REPLACE INTO invites (token_hash, kind, group_id, created_by, expires_at, created_at) VALUES (?, 'group', ?, ?, ?, ?)").bind(await x(D),w.groupId,s.id,new Date(w.expiresAt||Date.now()+7*864e5).getTime(),m())),a==="assignments"&&w.status==="active"&&(!S||S.status!=="active")&&await Mt(t,w)}for(let p of r){let d=await t.DB.prepare("SELECT owner_id, data, updated_at, updated_by FROM entities WHERE collection = ? AND id = ?").bind(a,String(p)).first();if(!d)continue;amConf(amS,d,s.id);let f={...E(d.data,{}),_owner:d.owner_id};await nt(t,s,a,null,f),o.push(t.DB.prepare("DELETE FROM entities WHERE collection = ? AND id = ?").bind(a,String(p))),a==="materials"&&f.fileKey&&t.FILES&&await t.FILES.delete(f.fileKey).catch(()=>{}),a==="groupInvites"&&o.push(t.DB.prepare("DELETE FROM invites WHERE kind='group' AND group_id = ? AND created_at <= ?").bind(f.groupId,m()))}return o.length&&(await t.DB.batch(o),a!=="submissions"&&await amAudit(t,s.id,{action:"sync",collection:a,upserts:n.map(z=>z&&z.id).filter(Boolean).slice(0,50),deletes:r.map(String).slice(0,50)})),g(l)}async function Mt(e,t){let i=(await e.DB.prepare("SELECT id, data FROM users WHERE role = 'student'").all()).results.filter(n=>{let r=E(n.data,{});return((t.groupIds||[]).includes(r.groupId)||(t.studentIds||[]).includes(n.id))&&r.settings?.assignments!==!1}).map(n=>n.id),a=t.title||{};await G(e,i,"info",{kk:"\u0416\u0430\u04A3\u0430 \u0442\u0430\u043F\u0441\u044B\u0440\u043C\u0430",ru:"\u041D\u043E\u0432\u043E\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u0435"},{kk:`\xAB${a.kk||a.ru||""}\xBB \u0442\u0430\u043F\u0441\u044B\u0440\u043C\u0430\u0441\u044B \u0431\u0435\u0440\u0456\u043B\u0434\u0456.`,ru:`\u0412\u044B\u0434\u0430\u043D\u043E \u0437\u0430\u0434\u0430\u043D\u0438\u0435 \xAB${a.ru||a.kk||""}\xBB.`})}async function Z(e,t,s){if(!s)return!1;let i=await e.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id=?").bind(s).first();return!!i&&E(i.data,{}).teacherId===t}async function nt(e,t,s,i,a){if(t.role==="super_admin")return;let n=()=>{throw new c(403,"forbidden")};switch(t.role==="student"&&n(),s){case"disciplines":n();case"groups":a&&a.teacherId!==t.id&&n(),i&&i.teacherId!==t.id&&n();return;case"materials":case"assignments":a&&a._owner!==t.id&&n(),i&&i.disciplineId&&!(E(t.data,{}).disciplineIds||[]).includes(i.disciplineId)&&n();return;case"groupInvites":i&&!await Z(e,t.id,i.groupId)&&n(),a&&!await Z(e,t.id,a.groupId)&&n();return;case"submissions":{let r=async l=>{let o=await N(e,l.studentId);(!o||E(o.data,{}).teacherId!==t.id)&&n()};i&&await r(i),a&&await r(a);return}default:n()}}async function Ct(e,t,s,i,a){if(!i||!i.id)return;let n=String(i.id).slice(0,120),r=await N(e,n);if(r&&r.role!==s)throw new c(400,"role_mismatch");if(s==="super_admin"){if(t.role!=="super_admin"||E(t.data,{}).adminLevel==="admin")throw new c(403,"forbidden");if(r&&r.id!==t.id&&E(r.data,{}).adminLevel!=="admin")throw new c(403,"forbidden");i.adminLevel=r?E(r.data,{}).adminLevel:"admin"}else delete i.adminLevel;if(!(t.role==="super_admin"||t.role==="teacher"&&s==="student")){if(r&&r.id===t.id){let w=E(r.data,{});i.fullName&&r.role!=="student"&&(w.fullName=String(i.fullName).slice(0,120)),i.phone!==void 0&&(w.phone=i.phone?String(i.phone).slice(0,40):void 0),await e.DB.prepare("UPDATE users SET data = ? WHERE id = ?").bind(JSON.stringify(w),n).run();return}throw new c(403,"forbidden")}if(t.role==="teacher"){let w=r?E(r.data,{}).teacherId:void 0;if(r&&w!==t.id)throw new c(403,"forbidden");if(i.teacherId!==t.id)throw new c(403,"forbidden");if(i.groupId&&!await Z(e,t.id,i.groupId))throw new c(403,"forbidden")}r&&amConf(a._s,r,t.id);let o=H(i.email);if(!ut(o))throw new c(400,"bad_email",`Invalid email: ${i.email}`);if(await e.DB.prepare("SELECT id FROM users WHERE email = ? AND id != ?").bind(o,n).first())throw new c(409,"email_taken",`Email already in use: ${o}`);let d=r?E(r.data,{}):{};for(let w of ot)i[w]!==void 0&&(d[w]=i[w]);if(i._password&&!amPw(i._password,o))throw new c(400,"weak_password");let f=["active","inactive","invited"].includes(i.status)?i.status:r?.status??"invited",S=r?.password_hash??null;i._password&&String(i._password).length>=8&&(S=await L(String(i._password)),d.mustChangePassword=!0),r?(await e.DB.prepare("UPDATE users SET email = ?, status = ?, data = ?, password_hash = ?, updated_at = ?, updated_by = ? WHERE id = ?").bind(o,f,JSON.stringify(d),S,m(),t.id,n).run(),(f==="inactive"||i._password&&String(i._password).length>=8)&&await e.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(n).run()):await e.DB.prepare("INSERT INTO users (id, email, role, status, password_hash, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(n,o,s,f,S,JSON.stringify(d),i.createdAt||m()).run(),await amAudit(e,t.id,{action:r?"update":"create",role:s,target:n,email:o,status:f,fields:Object.keys(i).filter(z=>ot.includes(z)).slice(0,20),password:!!i._password,invite:!!i._invite});i._invite&&(await e.DB.prepare("DELETE FROM invites WHERE kind='user' AND user_id = ?").bind(n).run(),await e.DB.prepare("INSERT INTO invites (token_hash, kind, user_id, created_by, expires_at, created_at) VALUES (?, 'user', ?, ?, ?, ?)").bind(await x(String(i._invite)),n,t.id,Date.now()+14*864e5,m()).run(),a.invites[n]=!0)}async function Ft(e,t,s,i){let a=await N(e,String(i));if(!(!a||a.role!==s)){if(t.role==="teacher"){if(s!=="student"||E(a.data,{}).teacherId!==t.id)throw new c(403,"forbidden")}else if(t.role!=="super_admin")throw new c(403,"forbidden");if(s==="super_admin"&&(E(t.data,{}).adminLevel==="admin"||E(a.data,{}).adminLevel!=="admin"||a.id===t.id))throw new c(403,"forbidden");await amAudit(e,t.id,{action:"delete",role:s,target:a.id,email:a.email,name:E(a.data,{}).fullName||""});await e.DB.batch([e.DB.prepare("DELETE FROM users WHERE id = ?").bind(a.id),e.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM invites WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM progress WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM events WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM activity WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM logins WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM notifications WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM conversations WHERE user_id = ?").bind(a.id),e.DB.prepare("DELETE FROM entities WHERE collection='diagnostics' AND id = ?").bind(a.id)])}}async function Ht(e,t,s){let{topicId:i,data:a}=await R(e);if(!i||typeof a!="object")throw new c(400,"bad_request");return await t.DB.prepare("INSERT INTO progress (user_id, topic_id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, topic_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(s.id,String(i).slice(0,80),JSON.stringify(a),m()).run(),g({ok:!0})}var Wt=new Set(["topic","exercise","test","diagnostic","mentor","assignment","exam"]);async function Ut(e,t,s){let i=await R(e),a=(Array.isArray(i.events)?i.events:[i]).slice(0,50),n=t.DB.prepare("INSERT INTO events (user_id, at, type, topic_id, exercise_id, correct, score, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"),r=Date.now(),l=[];for(let o of a){if(!Wt.has(o.type))continue;let p=Date.parse(o.at);(!Number.isFinite(p)||Math.abs(p-r)>864e5)&&(p=r),l.push(n.bind(s.id,new Date(p).toISOString(),o.type,o.topicId?String(o.topicId).slice(0,80):null,o.exerciseId?String(o.exerciseId).slice(0,80):null,typeof o.correct=="boolean"?o.correct?1:0:null,Number.isFinite(o.score)?Math.round(o.score):null,o.data?JSON.stringify(o.data).slice(0,4e3):null))}return l.length&&await t.DB.batch(l),g({ok:!0})}async function Pt(e,t,s){let i=Date.now(),a=Rt(e.headers.get("user-agent")||"")?"mobile":"web",n=await t.DB.prepare("SELECT id, end_ms FROM activity WHERE user_id = ? ORDER BY end_ms DESC LIMIT 1").bind(s.id).first();if(n&&i-n.end_ms<=3e5){let r=Math.min((i-n.end_ms)/6e4,5);await t.DB.prepare("UPDATE activity SET end_ms = ?, active_min = active_min + ? WHERE id = ?").bind(i,r,n.id).run()}else await t.DB.prepare("INSERT INTO activity (user_id, start_ms, end_ms, active_min, device) VALUES (?, ?, ?, 0, ?)").bind(s.id,i,i,a).run();return g({ok:!0})}async function $t(e,t,s){let{ids:i,all:a}=await R(e);return a?await t.DB.prepare("UPDATE notifications SET read = 1 WHERE user_id = ?").bind(s.id).run():Array.isArray(i)&&i.length&&await t.DB.batch(i.slice(0,100).map(n=>t.DB.prepare("UPDATE notifications SET read = 1 WHERE user_id = ? AND id = ?").bind(s.id,String(n)))),g({ok:!0})}async function Yt(e,t,s){let i=await R(e),a=E(s.data,{});return typeof i.fullName=="string"&&i.fullName.trim()&&s.role!=="student"&&(a.fullName=i.fullName.trim().slice(0,120)),i.phone!==void 0&&(a.phone=i.phone?String(i.phone).slice(0,40):void 0),i.settings&&typeof i.settings=="object"&&(a.settings={...a.settings||{},...i.settings}),await t.DB.prepare("UPDATE users SET data = ? WHERE id = ?").bind(JSON.stringify(a),s.id).run(),g({user:I({...s,data:JSON.stringify(a)})})}async function Jt(e,t,s){if(s.role==="student")throw new c(403,"forbidden");let{userIds:i,text:a}=await R(e),n=String(a||"").trim().slice(0,1e3);if(!n||!Array.isArray(i)||!i.length)throw new c(400,"bad_request");let r=[];for(let o of i.slice(0,500)){let p=await N(t,String(o));p&&(s.role==="teacher"&&!(p.role==="student"&&E(p.data,{}).teacherId===s.id)||r.push(p.id))}let l=I(s).fullName;return await G(t,r,"info",{kk:`\u0425\u0430\u0431\u0430\u0440\u043B\u0430\u043C\u0430: ${l}`,ru:`\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435: ${l}`},{kk:n,ru:n}),g({ok:!0,sent:r.length})}async function AMImport(e,t,s){if(s.role!=="super_admin"&&s.role!=="teacher")throw new c(403,"forbidden");let b=await R(e,2e5),role=b.role==="teacher"?"teacher":"student",rows=Array.isArray(b.users)?b.users.slice(0,10):[];if(role==="teacher"&&s.role!=="super_admin")throw new c(403,"forbidden");let grp=null;if(role==="student"){let gid=String(b.groupId||""),gr=gid?await t.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id=?").bind(gid).first():null;if(!gr)throw new c(400,"bad_group");grp={...E(gr.data,{}),id:gid};if(s.role==="teacher"&&grp.teacherId!==s.id)throw new c(403,"forbidden")}let out=[];for(let r of rows){let em=H(r&&r.email),nm=String(r&&r.fullName||"").replace(/\s+/g," ").trim().slice(0,120),pw=String(r&&r.password||"");if(!ut(em)||!nm){out.push({email:em,ok:!1,error:"bad_row"});continue}if(!amPw(pw,em)){out.push({email:em,ok:!1,error:"weak_password"});continue}if(await t.DB.prepare("SELECT id FROM users WHERE email = ?").bind(em).first()){out.push({email:em,ok:!1,error:"email_taken"});continue}let id=j(role==="teacher"?"t":"s"),d={fullName:nm,mustChangePassword:!0};if(role==="student"){d.groupId=grp.id;d.teacherId=grp.teacherId;d.disciplineIds=Array.isArray(grp.disciplineIds)?grp.disciplineIds:[]}else{d.disciplineIds=Array.isArray(b.disciplineIds)?b.disciplineIds.map(String).slice(0,50):[];d.groupIds=[];d.department={kk:"Математика кафедрасы",ru:"Кафедра математики"}}await t.DB.prepare("INSERT INTO users (id, email, role, status, password_hash, data, created_at) VALUES (?, ?, ?, 'active', ?, ?, ?)").bind(id,em,role,await L(pw),JSON.stringify(d),m()).run();out.push({email:em,ok:!0,user:I(await N(t,id))})}return g({results:out})}async function Vt(e,t,s){let{current:i,next:a}=await R(e),amI=amIP(e);if(!amPw(a,s.email))throw new c(400,"weak_password");await amRL(t,"pwchange",s.email,amI);if(!await dt(String(i||""),s.password_hash))throw await amFail(t,"pwchange",s.email,amI),new c(401,"invalid_credentials");let D_=E(s.data,{});delete D_.mustChangePassword;let amCur=ct(e)[v]||(t.LOCAL_MODE?e.headers.get("x-am-session"):null);return await t.DB.prepare("UPDATE users SET password_hash = ?, data = ? WHERE id = ?").bind(await L(String(a)),JSON.stringify(D_),s.id).run(),await t.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?").bind(s.id,amCur?await x(amCur):"").run(),await amOk(t,"pwchange",s.email),g({ok:!0})}var Q={pdf:"application/pdf",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"};async function jt(e,t,s){if(s.role==="student")throw new c(403,"forbidden");if(!t.FILES)throw new c(501,"storage_not_configured");let i=String(new URL(e.url).searchParams.get("ext")||"").toLowerCase();if(!Q[i])throw new c(400,"bad_file_type");const amMax=40*1048576;if(Number(e.headers.get("content-length")||0)>amMax)throw new c(413,"too_large");let amB=new Uint8Array(await e.arrayBuffer());if(amB.length>amMax)throw new c(413,"too_large");if(!amB.length)throw new c(400,"empty_file");amCheckFile(i,amB);let n=`materials/${q(12)}.${i}`;return await t.FILES.put(n,amB,{httpMetadata:{contentType:Q[i]},customMetadata:{uploadedBy:s.id}}),g({key:n,size:amB.length})}async function Gt(e,t,s){if(!e.FILES)throw new c(501,"storage_not_configured");if(!/^materials\/[A-Za-z0-9_-]+\.(pdf|docx|pptx|xlsx)$/.test(s))throw new c(404,"not_found");let amL=(await e.DB.prepare("SELECT owner_id, data FROM entities WHERE collection='materials'").all()).results.map(o=>({...E(o.data,{}),_owner:o.owner_id})).filter(o=>o.fileKey===s);if(!amL.length)throw new c(404,"not_found");let amU=E(t.data,{}),amD=amU.disciplineIds||[],a=amL.find(o=>t.role==="super_admin"||(t.role==="teacher"?o._owner===t.id||amD.includes(o.disciplineId):o.access!=="teachers"&&amD.includes(o.disciplineId)));if(!a)throw new c(403,"forbidden");let n=await e.FILES.get(s);if(!n)throw new c(404,"not_found");let r=s.split(".").pop(),l=`${String(a.title||"material").replace(/[^\p{L}\p{N} ._-]+/gu,"").slice(0,80)||"material"}.${r}`;return new Response(n.body,{headers:{"content-type":Q[r],"content-disposition":`${r==="pdf"?"inline":"attachment"}; filename*=UTF-8''${encodeURIComponent(l)}`,"cache-control":"private, max-age=300","x-content-type-options":"nosniff","x-frame-options":"SAMEORIGIN","content-security-policy":r==="pdf"?"frame-ancestors 'self'":"default-src 'none'; sandbox"}})}var rt={explain:"Explain the theory simply and rigorously, step by step, with a small example.",hints:"Do NOT give the final answer. Give guiding hints step by step and ask the student to try the next step.",check:"Check the student's solution step by step, point out exactly which step is wrong (if any) and why.",mistake:"Explain the student's mistake: where it happens, why it is wrong, and how to fix it.",similar:"Create 2-3 similar practice problems of increasing difficulty (without solutions), in LaTeX.",exam:"Help the student prepare for an exam: identify gaps and propose a short concrete study plan."};const MA_AGENTS={
ma1:{name:"AI-Mentra · Mathematical Analysis 1 agent (Математикалық анализ 1, MAT-1101)",
scope:"Introduction to analysis and differential calculus of functions of ONE variable.",
weeks:["W1 Quantifiers, logical notation, sets","W2 Real numbers, axioms, number line, absolute value","W3 Bounded sets, sup/inf, mathematical induction, Newton binomial","W4 Number sequences and their limit, infinitesimal and infinitely large sequences","W5 Monotone sequences, the number e, Cauchy criterion, Bolzano–Weierstrass","W6 Limit of a function (Heine and Cauchy definitions), one-sided limits, first remarkable limit","W7 Points, intervals, neighbourhoods; colloquium on functions","W8 Classes of functions: elementary, monotone, inverse functions","W9 Comparison of infinitesimals, equivalent infinitesimals, second remarkable limit","W10 Continuity, discontinuity points (I and II kind), continuity of composite and inverse functions, theorems on functions continuous on a segment","W11 Derivative, its meaning, differentiation rules, differentiability and continuity","W12 Differential, approximate calculations, higher-order derivatives","W13 Mean value theorems (Fermat, Rolle, Lagrange, Cauchy), L'Hôpital's rule","W14 Taylor formula (Peano and Lagrange remainders), investigation of functions","W15 Taylor series, Maclaurin expansions, curve sketching"],
books:["Main: Сатығұлова С.С., Искакова А.Қ., Айтжанов С.Е. Математикалық анализ-1, Алматы, 2020 (chapters I–IV)","Жәутіков О.А. Математикалық анализ курсы, Алматы, 2014","Problem books: Демидович Б.П. Сборник задач и упражнений по математическому анализу (2005); Берман Г.Н. Сборник задач по курсу математического анализа (2001), chapters 1–4"],
next:"Integrals and multivariable calculus belong to Mathematical Analysis 2; series and multiple integrals to Mathematical Analysis 3."},
ma2:{name:"AI-Mentra · Mathematical Analysis 2 agent (Математикалық анализ 2, MAT2)",
scope:"Integral calculus of one variable and differential calculus of functions of several variables (4th semester, 7 credits, programme 6B01501 Mathematics; lecturer Iskakova A.K.).",
weeks:["Module 1 — Indefinite integral","W1 Antiderivative and indefinite integral, properties, table of integrals, substitution","W2 Integration methods: by parts; simple fractions and their integration","W3 Method of undetermined coefficients, Ostrogradsky method","W4 Integration of irrational functions, Euler substitutions, binomial differentials; trigonometric functions","Module 2 — Definite integral","W5 Problems leading to the definite integral; existence of the definite integral","W6 Integral with variable upper limit, Newton–Leibniz formula, substitution and integration by parts in the definite integral","W7 Applications of the definite integral in geometry and physics (area, arc length, volume, work, mass)","W8 Approximate computation of definite integrals; improper integrals","Module 3 — Differential calculus of functions of several variables","W9 Functions of several variables: domain, level lines and surfaces, limit and continuity","W10 First-order and higher-order partial derivatives","W11 Scalar field: directional derivative and gradient; tangent plane and normal to a surface","W12 Differentiation of composite and implicit functions","W13 Total differential, higher-order differentials","W14 Extremum of a function of several variables, Lagrange multipliers (conditional extremum)","W15 Review"],
books:["[1] Сатығұлова С., Искакова А.К., Айтжанов С.Е. Математикалық анализ, Алматы, 2020","[2] Фихтенгольц Г.М. Курс дифференциального и интегрального исчислений","[3] Демидович Б.П. Сборник задач и упражнений по математическому анализу","[4] Ильин В.А., Позняк Э.Г. Основы математического анализа","[5] Искакова А.К., Рысбекова Г.А. Математика-2 (дәрістер жинағы), 2022","Also: Жәутіков О.А. Математикалық анализ курсы (2014); Берман Г.Н. Сборник задач (2001), chapters 6–8 and 10"],
next:"Limits/derivatives of one variable are Mathematical Analysis 1; series, double/triple/line/surface integrals are Mathematical Analysis 3."},
ma3:{name:"AI-Mentra · Mathematical Analysis 3 agent (Математикалық анализ 3, BFMPh 304-1)",
scope:"Series, differential calculus of several variables, multiple, line and surface integrals (5th semester 2026–2027, 7 credits, programme 6B01502 Mathematics–Physics; lecturer Iskakova A.K.).",
weeks:["Module 1 — Series","W1 Positive series: necessary and sufficient conditions of convergence, geometric and Dirichlet series, comparison tests, d'Alembert and Cauchy tests (practice: [3] №15–18, 25–30, 56–61, 79–85, 94–99)","W2 Alternating series, absolute and conditional convergence, Leibniz and Dirichlet tests (practice: [3] №140–148)","W3 Functional series: domain of convergence, uniform convergence, Weierstrass test","W4 Power series: radius of convergence, expansion of functions, term-by-term differentiation and integration, Abel's theorem (practice: [3] №158–162, 215–218)","W5 Fourier series: period 2l, even/odd functions, non-periodic functions (practice: [3] №229–234)","Module 2 — Differential calculus of several variables","W6 Functions of several variables, domain, level lines/surfaces, limits and continuity (practice: [4] Берман №2983–3002)","W7 First-order partial derivatives, composite and implicit functions (practice: [4] №3036–3090)","W8 Higher-order partial derivatives, Taylor formula, differentials and their geometric meaning (practice: [4] №3124–3136)","W9 Extrema, largest/smallest values in a closed region, directional derivative and gradient, tangent plane and normal (practice: [4] №3259–3267)","Module 3 — Integral calculus","W10 Double integrals: definition, iterated integrals, change of variables, polar coordinates (practice: [4] №3477–3503)","W11 Applications of double integrals: mass, static moments, centre of gravity, moments of inertia, volume (practice: [4] №3525–3531)","W12 Triple integrals, cylindrical and spherical coordinates, applications (practice: [4] №3517–3524)","W13 Line integrals of the first and second kind, independence of path (practice: [4] №3770–3775)","W14 Surface integrals of the first and second kind, flux of a vector field, Gauss–Ostrogradsky and Stokes theorems (practice: [4] №3876–3884)","W15 Review"],
books:["[1] Жәутіков О.А. Математикалық анализ курсы, Алматы, 2014 (pp. 598–743)","[2] Ибрашев Х.И., Еркегулов Ш.Т. Математикалық анализ курсы, 2-бөлім, 2014","[3] Искакова А.К. Қатарлар. Машықтану курсы","[4] Берман Г.Н. Сборник задач по курсу математического анализа, 2001","[5] Демидович Б.П. Сборник задач и упражнений по математическому анализу","[6] Ильин В.А., Позняк Э.Г. Основы математического анализа, ч. 2","[7] Фихтенгольц Г.М. Курс дифференциального и интегрального исчислений, т. III"],
next:"Single-variable limits and derivatives are Mathematical Analysis 1; indefinite/definite integrals of one variable are Mathematical Analysis 2."}};
function MA_AGENT_LINES(id){const g=MA_AGENTS[id];if(!g)return[];return[`You are ${g.name} — a dedicated tutor for this course only.`,`Course scope: ${g.scope}`,"Syllabus (week by week):\n"+g.weeks.join("\n"),"Course literature:\n"+g.books.join("\n"),"Stay inside this course's syllabus. When the student asks something, relate it to the matching week/topic above and, when useful, point to the textbook or the practice problem numbers listed. Use the notation and terminology of these Kazakh/Russian university textbooks.",`If a question clearly belongs to another course, give a short orienting answer and say which course covers it: ${g.next}`]}function amB64u(s){s=String(s||"").replace(/-/g,"+").replace(/_/g,"/");for(;s.length%4;)s+="=";return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
function amClerkHost(t){try{let k=String(t.CLERK_PUBLISHABLE_KEY||"").split("_")[2]||"";return atob(k).replace(/\$$/,"")}catch{return""}}
async function amClerkVerify(t,tok){let host=amClerkHost(t);if(!host||!t.CLERK_SECRET_KEY)throw new c(503,"clerk_not_configured");let[h,p,sg]=String(tok||"").split(".");if(!sg)throw new c(401,"clerk_bad_token");let td=new TextDecoder,H0=JSON.parse(td.decode(amB64u(h))),P0=JSON.parse(td.decode(amB64u(p))),ks=await(await fetch("https://"+host+"/.well-known/jwks.json")).json(),k=(ks.keys||[]).find(x=>x.kid===H0.kid);if(!k)throw new c(401,"clerk_bad_token");let key=await crypto.subtle.importKey("jwk",k,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},!1,["verify"]),ok=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,amB64u(sg),new TextEncoder().encode(h+"."+p)),now=Date.now()/1e3;if(!ok||!P0.sub||P0.exp<now-5||P0.nbf&&P0.nbf>now+5||P0.iss&&P0.iss!=="https://"+host)throw new c(401,"clerk_bad_token");return P0}
async function AMClerk(e,t){let amI=amIP(e);await amRL(t,"clerk",null,amI);let b=await R(e),P0;try{P0=await amClerkVerify(t,b.token);if(P0.azp&&P0.azp!==new URL(e.url).origin)throw new c(401,"clerk_bad_token")}catch(z){throw await amFail(t,"clerk",null,amI,1),z}let cu=await fetch("https://api.clerk.com/v1/users/"+encodeURIComponent(P0.sub),{headers:{authorization:"Bearer "+t.CLERK_SECRET_KEY}});if(!cu.ok)throw new c(502,"clerk_upstream");let U=await cu.json(),ems=U.email_addresses||[],em=ems.find(x=>x.id===U.primary_email_address_id)||ems[0],mail=H(em&&em.email_address);if(!mail||em.verification&&em.verification.status!=="verified")throw new c(400,"clerk_email_unverified");let nm=[U.first_name,U.last_name].filter(Boolean).join(" ").trim()||mail,u=await t.DB.prepare("SELECT * FROM users WHERE email = ?").bind(mail).first();
if(!u){let role=b.role==="teacher"?"teacher":b.role==="student"?"student":null;if(!role){let gr=((await t.DB.prepare("SELECT id, data FROM entities WHERE collection='groups'").all()).results||[]).map(x=>{let o=E(x.data,{});return{id:x.id,name:o.name||x.id,year:Number(o.year)||null,specialty:o.specialty||null}});return g({needRole:!0,email:mail,firstName:U.first_name||"",lastName:U.last_name||"",groups:gr})}let amClean=x=>String(x||"").replace(/\s+/g," ").trim().slice(0,60),amFirst=amClean(b.firstName),amLast=amClean(b.lastName);if(!amFirst||!amLast)throw new c(400,"name_required");let id=j(role==="teacher"?"t":"s"),d={fullName:(amFirst+" "+amLast).slice(0,120),firstName:amFirst,lastName:amLast,clerkId:P0.sub,disciplineIds:[]},amTeacher=null,amGroupName="";if(role==="teacher"){d.pendingApproval=!0;d.groupIds=[];d.department={kk:"Математика кафедрасы",ru:"Кафедра математики"}}else{d.course=Math.min(6,Math.max(1,Number(b.course)||1));d.specialty=amClean(b.specialty).slice(0,80);if(b.groupId){let gr=await t.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id = ?").bind(String(b.groupId)).first();if(!gr)throw new c(400,"group_not_found");let go=E(gr.data,{});d.groupId=String(b.groupId);go.teacherId&&(d.teacherId=go.teacherId,amTeacher=go.teacherId);amGroupName=go.name||"";go.year&&(d.course=Number(go.year)||d.course);go.specialty&&!d.specialty&&(d.specialty=go.specialty.kk||"")}else{d.groupName=amClean(b.groupName).slice(0,40);amGroupName=d.groupName}}await t.DB.prepare("INSERT INTO users (id, email, role, status, password_hash, data, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?)").bind(id,mail,role,role==="teacher"?"inactive":"active",JSON.stringify(d),m()).run();let ad=((await t.DB.prepare("SELECT id FROM users WHERE role='super_admin'").all()).results||[]).map(x=>x.id);amTeacher&&!ad.includes(amTeacher)&&ad.push(amTeacher);await G(t,ad,role==="teacher"?"warning":"info",{kk:(role==="teacher"?"Оқытушы растауды күтуде: ":"Жаңа студент тіркелді: ")+d.fullName,ru:(role==="teacher"?"Преподаватель ждёт подтверждения: ":"Зарегистрирован новый студент: ")+d.fullName},{kk:mail+(role==="teacher"?" — «Оқытушылар» бетінде белсендіріңіз.":(amGroupName?" · "+amGroupName:"")+" — пәндерді ашыңыз."),ru:mail+(role==="teacher"?" — активируйте на странице «Преподаватели».":(amGroupName?" · "+amGroupName:"")+" — откройте дисциплины.")});if(role==="teacher")return g({pending:!0});u=await N(t,id)}
if(u.status==="inactive"){let dd=E(u.data,{});return g(dd.pendingApproval?{pending:!0}:{blocked:!0})}let r=m();await t.DB.prepare("UPDATE users SET status = 'active', last_login_at = ? WHERE id = ?").bind(r,u.id).run();u.status="active";let l=await X(t,u.id);return u.last_login_at=r,g({user:I(u)},200,J(t,l,30*86400))}
async function AMTokens(t,s){if(s.role!=="super_admin")throw new c(403,"forbidden");let q1=async(w,b=[])=>(await t.DB.prepare("SELECT user_id, COUNT(*) AS n, COALESCE(SUM(score),0) AS total, MAX(at) AS last FROM events WHERE type = 'mentor'"+w+" GROUP BY user_id").bind(...b).all()).results||[];let d=new Date;d.setUTCHours(0,0,0,0);let all=await q1(""),td=await q1(" AND at >= ?",[d.toISOString()]),mo=await q1(" AND at >= ?",[new Date(Date.now()-30*864e5).toISOString()]),u=(await t.DB.prepare("SELECT * FROM users").all()).results||[],M=new Map(u.map(x=>[x.id,x])),T=new Map(td.map(x=>[x.user_id,x.total])),O=new Map(mo.map(x=>[x.user_id,x.total]));return g({limit:Number(t.MENTOR_DAILY_LIMIT||80),rows:all.map(x=>{let k=M.get(x.user_id);return{userId:x.user_id,fullName:k?I(k).fullName:x.user_id,email:k?k.email:void 0,role:k?k.role:void 0,requests:x.n,total:x.total,today:T.get(x.user_id)||0,month:O.get(x.user_id)||0,last:x.last}}).sort((a,b)=>b.total-a.total)})}async function AMAdmins(t,s){if(s.role!=="super_admin"||E(s.data,{}).adminLevel==="admin")throw new c(403,"forbidden");let u=(await t.DB.prepare("SELECT * FROM users WHERE role = 'super_admin' ORDER BY created_at").all()).results||[];return g({admins:u.map(x=>({...I(x),adminLevel:E(x.data,{}).adminLevel||"super"}))})}async function Kt(e,t,s){if(!t.GEMINI_API_KEY)throw new c(503,"mentor_not_configured");let i=await R(e,5e5),a=i.conversation;if(!a||!a.id||!Array.isArray(a.messages)||!a.messages.length)throw new c(400,"bad_request");let n=i.lang==="ru"||i.lang==="en"?i.lang:"kk",r=Number(t.MENTOR_DAILY_LIMIT||80),l=new Date;if(l.setUTCHours(0,0,0,0),((await t.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE user_id = ? AND type = 'mentor' AND at >= ?").bind(s.id,l.toISOString()).first())?.n??0)>=r)throw new c(429,"mentor_daily_limit");let p=await t.DB.prepare("SELECT user_id FROM conversations WHERE id = ?").bind(String(a.id)).first();if(p&&p.user_id!==s.id)throw new c(403,"forbidden");let d=h=>{let M=[h.text&&(h.text[n]||h.text.kk||h.text.ru)||""];return Array.isArray(h.latex)&&h.latex.length&&M.push(h.latex.map(y=>`$$${y}$$`).join(`
`)),Array.isArray(h.steps)&&M.push(h.steps.map(y=>[y.title?.[n]??y.title?.kk,y.latex?`$$${y.latex}$$`:"",y.text?.[n]??y.text?.kk].filter(Boolean).join(`
`)).join(`

`)),M.filter(Boolean).join(`
`)},f=a.messages.slice(-20).map(h=>({role:h.role==="user"?"user":"model",parts:[{text:d(h).slice(0,8e3)}]}));for(;f.length&&f[0].role!=="user";)f.shift();if(!f.length)throw new c(400,"bad_request");let w=[`You are AI-Mentra Mentor, a patient university mathematics tutor. Always answer in ${n==="ru"?"Russian":n==="en"?"English":"Kazakh"}.`,...MA_AGENT_LINES(i.disciplineId||a.disciplineId),`Course: ${i.disciplineTitle||"mathematics"}. Current topic: ${i.topicTitle||"\u2014"}.`,`Mode: ${rt[a.mode]||rt.explain}`,"Write formulas in LaTeX. Inline math inside text must be wrapped as \\( ... \\). Do not use Markdown headings.",'Reply ONLY with JSON: {"text": string, "steps"?: [{"title": string, "latex"?: string, "text"?: string}], "latex"?: [string]}.',"'latex' entries and step 'latex' are display formulas WITHOUT surrounding $ or \\[ \\]. Keep 'steps' to at most 6 items.","If the question is not about mathematics or learning, politely steer back to the course."].join(`
`),D=t.GEMINI_MODEL||"gemini-3.5-flash-lite",O=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(D)}:generateContent`,{method:"POST",headers:{"content-type":"application/json","x-goog-api-key":t.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:w}]},contents:f,generationConfig:{temperature:.4,maxOutputTokens:8192,responseMimeType:"application/json",responseSchema:{type:"OBJECT",properties:{text:{type:"STRING"},steps:{type:"ARRAY",items:{type:"OBJECT",properties:{title:{type:"STRING"},latex:{type:"STRING"},text:{type:"STRING"}},required:["title"]}},latex:{type:"ARRAY",items:{type:"STRING"}}},required:["text"]},.../2\.5/.test(D)?{thinkingConfig:{thinkingBudget:1024}}:{}}})});if(!O.ok){let _t=(await O.text()).slice(0,500);console.error("gemini error",O.status,_t);let _m="";try{_m=JSON.parse(_t).error.message}catch{}throw new c(502,"mentor_upstream_error",`Gemini ${O.status}: ${_m||_t.slice(0,200)}`)}let _J=await O.json(),_U=_J&&_J.usageMetadata||{},B=((_J).candidates?.[0]?.content?.parts||[]).map(h=>h.text||"").join(""),_raw=B.replace(/^```(?:json)?\s*|\s*```$/g,""),T=E(_raw,null)||E(_raw.replace(/\\(\\|["\/]|u[0-9a-fA-F]{4}|[bfnrt](?![a-zA-Z])|)/g,(_m,_g)=>_g?_m:"\\\\"),null);(!T||typeof T.text!="string")&&(T={text:B||(n==="ru"?"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u044C \u043E\u0442\u0432\u0435\u0442.":"\u0416\u0430\u0443\u0430\u043F \u0430\u043B\u0443 \u043C\u04AF\u043C\u043A\u0456\u043D \u0431\u043E\u043B\u043C\u0430\u0434\u044B.")});let W=h=>({kk:String(h??""),ru:String(h??"")}),A={id:j("m"),role:"mentor",createdAt:m(),text:W(T.text)};Array.isArray(T.latex)&&T.latex.length&&(A.latex=T.latex.map(String).slice(0,6)),Array.isArray(T.steps)&&T.steps.length&&(A.steps=T.steps.slice(0,8).map(h=>{let k={title:W(h.title)};return h.latex&&(k.latex=String(h.latex)),h.text&&(k.text=W(h.text)),k}));let U={...a,messages:[...a.messages,A].slice(-100),updatedAt:A.createdAt};return await t.DB.batch([t.DB.prepare("INSERT INTO conversations (id, user_id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(String(a.id),s.id,JSON.stringify(U),U.updatedAt),t.DB.prepare("INSERT INTO events (user_id, at, type, topic_id, score, data) VALUES (?, ?, 'mentor', ?, ?, ?)").bind(s.id,m(),i.topicId||null,Number(_U.totalTokenCount)||0,JSON.stringify({prompt:Number(_U.promptTokenCount)||0,output:(Number(_U.candidatesTokenCount)||0)+(Number(_U.thoughtsTokenCount)||0),total:Number(_U.totalTokenCount)||0}))]),g({message:A})}async function zt(e,t,s){let i=await R(e,5e5);if(!i?.id)throw new c(400,"bad_request");let a=await t.DB.prepare("SELECT user_id FROM conversations WHERE id = ?").bind(String(i.id)).first();if(a&&a.user_id!==s.id)throw new c(403,"forbidden");return await t.DB.prepare("INSERT INTO conversations (id, user_id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(String(i.id),s.id,JSON.stringify(i),i.updatedAt||m()).run(),g({ok:!0})}async function Xt(e,t,s){let i=s.pathname.replace(/\/+$/,""),a=e.method;if(i==="/api/csp-report"&&a==="POST")return amCspReport(e,t);await amMig(t);if(a!=="GET"&&a!=="HEAD"){let r=e.headers.get("origin"),sf=e.headers.get("sec-fetch-site");if(r?r!==s.origin:sf&&sf!=="same-origin"&&sf!=="none")throw new c(403,"bad_origin")}if(i==="/api/health")return await t.DB.prepare("SELECT 1 AS x").first(),g({ok:!0,time:m()});if(i==="/api/auth/login"&&a==="POST")return yt(e,t);if(i==="/api/auth/logout"&&a==="POST")return Nt(e,t);if(i==="/api/auth/forgot"&&a==="POST")return Lt(e,t);if(i==="/api/config"&&a==="GET")return g({clerkPublishableKey:t.CLERK_PUBLISHABLE_KEY&&t.CLERK_SECRET_KEY?String(t.CLERK_PUBLISHABLE_KEY):null});if(i==="/api/auth/clerk"&&a==="POST")return AMClerk(e,t);if(i==="/api/auth/invite/accept"&&a==="POST")return At(e,t);if(i.startsWith("/api/auth/invite/")&&a==="GET")return bt(t,decodeURIComponent(i.slice(17)),e);let n=await Ot(e,t);if(!n&&i==="/api/bootstrap")return g({me:null});if(!n)throw new c(401,"unauthorized");if(i==="/api/auth/me"&&a==="GET")return g({user:I(n)});if(i==="/api/auth/password"&&a==="POST")return Vt(e,t,n);if(i==="/api/users/import"&&a==="POST")return AMImport(e,t,n);if(i==="/api/me"&&a==="POST")return Yt(e,t,n);if(i==="/api/notify"&&a==="POST")return Jt(e,t,n);if(i==="/api/bootstrap"&&a==="GET")return kt(t,n);if(i==="/api/sync"&&a==="POST")return Bt(e,t,n);if(i==="/api/progress"&&a==="POST")return Ht(e,t,n);if(i==="/api/track"&&a==="POST")return Ut(e,t,n);if(i==="/api/ping"&&a==="POST")return Pt(e,t,n);if(i==="/api/notifications/read"&&a==="POST")return $t(e,t,n);if(i==="/api/auth/logout-all"&&a==="POST")return await t.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(n.id).run(),g({ok:!0},200,J(t,"",0));if(i==="/api/admin/security"&&a==="GET")return AMSecurity(t,n);if(i==="/api/admin/unlock"&&a==="POST")return AMUnlock(e,t,n);if(i==="/api/admin/backup"&&(a==="GET"||a==="POST"))return AMBackup(e,t,n);if(i==="/api/admin/restore"&&a==="POST")return AMRestore(e,t,n);if(i==="/api/admin/restore/status"&&a==="GET")return AMRestoreStatus(t,n);if(i==="/api/admin/restore/rollback"&&a==="POST")return AMRollback(e,t,n);if(i==="/api/tokens"&&a==="GET")return AMTokens(t,n);if(i==="/api/admins"&&a==="GET")return AMAdmins(t,n);if(i==="/api/mentor"&&a==="POST")return Kt(e,t,n);if(i==="/api/conversations"&&a==="POST")return zt(e,t,n);if(i==="/api/files"&&a==="POST")return jt(e,t,n);if(i.startsWith("/api/files/")&&a==="GET")return Gt(t,n,decodeURIComponent(i.slice(11)));if(i.startsWith("/api/sigma/"))return SLServer.handle(e,t,n,i,a,{g,c,R,E,m,I,G});throw new c(404,"not_found")}var Zt={async fetch(e,t,s){let i=new URL(e.url);if(i.pathname.startsWith("/api/"))try{return await Xt(e,t,i)}catch(a){return a instanceof c?st(a.status,a.code,a.message):(console.error(a),st(500,"server_error"))}return amSecHeaders(await t.ASSETS.fetch(e),t)},async scheduled(e,t){await t.DB.batch([t.DB.prepare("DELETE FROM auth_sessions WHERE expires_at < ?").bind(Date.now()),t.DB.prepare("DELETE FROM invites WHERE expires_at < ?").bind(Date.now())])}};return gt(Qt);})();
;

/* ===== AI-Mentra · Cloudflare Pages entry (D1 binding: DB) ===== */
const AM_SCHEMA = [
"CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS file_chunks (key TEXT NOT NULL, idx INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (key, idx))",
"CREATE TABLE IF NOT EXISTS users (\n  id TEXT PRIMARY KEY,\n  email TEXT NOT NULL UNIQUE,\n  role TEXT NOT NULL CHECK (role IN ('super_admin','teacher','student')),\n  status TEXT NOT NULL DEFAULT 'invited',\n  password_hash TEXT,\n  data TEXT NOT NULL DEFAULT '{}',\n  created_at TEXT NOT NULL,\n  last_login_at TEXT\n)",
"CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)",
"CREATE TABLE IF NOT EXISTS auth_sessions (\n  token_hash TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  expires_at INTEGER NOT NULL,\n  created_at TEXT NOT NULL\n)",
"CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id)",
"CREATE TABLE IF NOT EXISTS invites (\n  token_hash TEXT PRIMARY KEY,\n  kind TEXT NOT NULL CHECK (kind IN ('user','group')),\n  user_id TEXT,\n  group_id TEXT,\n  created_by TEXT,\n  expires_at INTEGER NOT NULL,\n  created_at TEXT NOT NULL\n)",
"CREATE TABLE IF NOT EXISTS entities (\n  collection TEXT NOT NULL,\n  id TEXT NOT NULL,\n  owner_id TEXT,\n  data TEXT NOT NULL,\n  updated_at TEXT NOT NULL,\n  PRIMARY KEY (collection, id)\n)",
"CREATE INDEX IF NOT EXISTS idx_entities_owner ON entities(collection, owner_id)",
"CREATE TABLE IF NOT EXISTS progress (\n  user_id TEXT NOT NULL,\n  topic_id TEXT NOT NULL,\n  data TEXT NOT NULL,\n  updated_at TEXT NOT NULL,\n  PRIMARY KEY (user_id, topic_id)\n)",
"CREATE TABLE IF NOT EXISTS events (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id TEXT NOT NULL,\n  at TEXT NOT NULL,\n  type TEXT NOT NULL,\n  topic_id TEXT,\n  exercise_id TEXT,\n  correct INTEGER,\n  score INTEGER,\n  data TEXT\n)",
"CREATE INDEX IF NOT EXISTS idx_events_user_at ON events(user_id, at)",
"CREATE TABLE IF NOT EXISTS activity (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id TEXT NOT NULL,\n  start_ms INTEGER NOT NULL,\n  end_ms INTEGER NOT NULL,\n  active_min REAL NOT NULL DEFAULT 0,\n  device TEXT\n)",
"CREATE INDEX IF NOT EXISTS idx_activity_user_end ON activity(user_id, end_ms)",
"CREATE TABLE IF NOT EXISTS logins (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id TEXT NOT NULL,\n  at TEXT NOT NULL,\n  ip TEXT,\n  device TEXT,\n  ok INTEGER NOT NULL\n)",
"CREATE INDEX IF NOT EXISTS idx_logins_user ON logins(user_id, at)",
"CREATE TABLE IF NOT EXISTS notifications (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  kind TEXT NOT NULL,\n  title TEXT NOT NULL,\n  body TEXT NOT NULL,\n  created_at TEXT NOT NULL,\n  read INTEGER NOT NULL DEFAULT 0\n)",
"CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at)",
"CREATE TABLE IF NOT EXISTS conversations (\n  id TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL,\n  data TEXT NOT NULL,\n  updated_at TEXT NOT NULL\n)",
"CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at)"
];
let amSchemaReady = false;
async function amEnsureSchema(env) {
  if (amSchemaReady) return;
  await env.DB.batch(AM_SCHEMA.map((q) => env.DB.prepare(q)));
  amSchemaReady = true;
}
/* Оқу материалдарының файлдары (PDF/DOCX/PPTX/XLSX) D1 ішінде бөліктермен сақталады — R2 қажет емес. */
const AM_FILE_CHUNK = 1000000;
const AM_FILE_MAX = 40 * 1048576;
function amD1Files(DB) {
  return {
    async put(key, body, opts) {
      const buf = new Uint8Array(await new Response(body).arrayBuffer());
      if (buf.length > AM_FILE_MAX) throw new Error("too_large");
      const type = (opts && opts.httpMetadata && opts.httpMetadata.contentType) || "application/octet-stream";
      await DB.prepare("DELETE FROM file_chunks WHERE key = ?").bind(key).run();
      for (let i = 0, n = 0; i < buf.length; i += AM_FILE_CHUNK, n++) {
        await DB.prepare("INSERT INTO file_chunks (key, idx, data) VALUES (?, ?, ?)").bind(key, n, buf.slice(i, i + AM_FILE_CHUNK).buffer).run();
      }
      await DB.prepare("INSERT OR REPLACE INTO files (key, type, size, created_at) VALUES (?, ?, ?, ?)").bind(key, type, buf.length, new Date().toISOString()).run();
    },
    async get(key) {
      const f = await DB.prepare("SELECT key, type, size FROM files WHERE key = ?").bind(key).first();
      if (!f) return null;
      const cnt = await DB.prepare("SELECT COUNT(*) AS n FROM file_chunks WHERE key = ?").bind(key).first();
      const total = (cnt && cnt.n) || 0;
      let idx = 0;
      const body = new ReadableStream({
        async pull(ctrl) {
          if (idx >= total) { ctrl.close(); return; }
          const row = await DB.prepare("SELECT data FROM file_chunks WHERE key = ? AND idx = ?").bind(key, idx++).first();
          if (row && row.data) ctrl.enqueue(row.data instanceof Uint8Array ? row.data : new Uint8Array(row.data));
        },
      });
      return { body, httpMetadata: { contentType: f.type }, size: f.size };
    },
    async delete(key) {
      await DB.batch([DB.prepare("DELETE FROM file_chunks WHERE key = ?").bind(key), DB.prepare("DELETE FROM files WHERE key = ?").bind(key)]);
    },
  };
}
const amJson = (o, s) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (!env.DB) return amJson({ ok: false, error: "db_not_configured" }, 503);
      try { await amEnsureSchema(env); } catch (e) { console.error("schema", e); return amJson({ ok: false, error: "db_error" }, 503); }
      /* Бірінші кіру: дерекқор бос болса, ADMIN_EMAIL поштасымен алғаш кірген адам енгізген құпиясөз әкімшінің құпиясөзі болады. */
      if (url.pathname === "/api/auth/login" && request.method === "POST" && env.ADMIN_EMAIL && !env.ADMIN_PASSWORD) {
        const empty = !(await env.DB.prepare("SELECT 1 AS x FROM users LIMIT 1").first());
        if (empty) {
          const body = await request.clone().json().catch(() => null);
          if (body && String(body.email || "").trim().toLowerCase() === String(env.ADMIN_EMAIL).trim().toLowerCase() && String(body.password || "").length >= 8) {
            env = Object.assign(Object.create(env), { ADMIN_PASSWORD: String(body.password) });
          }
        }
      }
    }
    if (env.DB && !env.FILES) env = Object.assign(Object.create(env), { FILES: amD1Files(env.DB) });
    if (url.pathname === "/api/files" && request.method === "POST" && Number(request.headers.get("content-length") || 0) > AM_FILE_MAX) return amJson({ error: "too_large", message: "too_large" }, 413);
    return AMWorker.default.fetch(request, env, ctx);
  },
};
