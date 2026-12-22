/* ============================================================
   马尔可夫 n-gram 语言模型 —— 纯手写，无依赖
   浏览器挂到 window.Markov，node 里可 require
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.Markov = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SEP = "\u0001";
  var WORD = /^[A-Za-z0-9']+$/;
  var SENTENCE_END = { "\n": 1, "。": 1, "！": 1, "？": 1, "!": 1, "?": 1, ".": 1 };

  /* 中文按单字切，英文按单词切，标点单独成 token */
  function tokenize(text) {
    return String(text || "").match(/[\u4e00-\u9fff]|[A-Za-z0-9']+|\n|[^\s]/g) || [];
  }

  function isWord(t) { return WORD.test(t); }

  /* 把 token 拼回可读文本：英文词之间补空格，中文不加 */
  function join(tokens) {
    var out = "";
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], p = tokens[i - 1];
      if (t === "\n") { out += "\n"; continue; }
      if (i > 0 && p !== "\n" && isWord(p) && isWord(t)) out += " ";
      out += t;
    }
    return out;
  }

  /* 建模型：tables[len] 把「前 len 个 token」映射到「下一个 token -> 次数」 */
  function build(tokens, order) {
    order = Math.max(1, Math.min(6, order || 3));
    var tables = [];
    for (var l = 0; l <= order; l++) tables[l] = new Map();

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      var uni = tables[0];
      uni.set(tok, (uni.get(tok) || 0) + 1);

      for (var len = 1; len <= order; len++) {
        if (i - len < 0) break;
        var key = tokens.slice(i - len, i).join(SEP);
        var m = tables[len].get(key);
        if (!m) { m = new Map(); tables[len].set(key, m); }
        m.set(tok, (m.get(tok) || 0) + 1);
      }
    }

    var startSet = new Set();
    if (tokens.length > order) startSet.add(tokens.slice(0, order).join(SEP));
    for (var j = order; j < tokens.length; j++) {
      if (SENTENCE_END[tokens[j - 1]]) startSet.add(tokens.slice(j - order, j).join(SEP));
    }

    return {
      order: order,
      tokens: tokens,
      tables: tables,
      unigram: tables[0],
      vocab: tables[0].size,
      starts: Array.from(startSet),
    };
  }

  /* 从长到短找上下文；实在没接过的就退回单字频率 */
  function lookup(model, ctx) {
    for (var len = Math.min(ctx.length, model.order); len >= 1; len--) {
      var key = ctx.slice(-len).join(SEP);
      var d = model.tables[len].get(key);
      if (d) return { dist: d, len: len };
    }
    return { dist: model.unigram, len: 0 };
  }

  /* 生成：返回 tokens / 文本 / 每一步的候选分布（给界面做“它在想什么”） */
  function generate(model, opts) {
    opts = opts || {};
    var maxLen = opts.maxTokens || 80;
    var T = opts.temperature == null ? 1 : opts.temperature;
    var rng = opts.rng || Math.random;

    var startKey = null;
    if (model.starts.length) {
      startKey = model.starts[Math.floor(rng() * model.starts.length)];
    } else if (model.order > 0 && model.tables[model.order]) {
      var keys = Array.from(model.tables[model.order].keys());
      if (keys.length) startKey = keys[Math.floor(rng() * keys.length)];
    }

    var ctx = startKey ? startKey.split(SEP) : [];
    var outTokens = ctx.slice();
    var steps = [];

    for (var n = 0; n < maxLen; n++) {
      var res = lookup(model, outTokens.slice(-model.order));
      var entries = [];
      res.dist.forEach(function (count, token) {
        entries.push({ token: token, count: count });
      });
      if (!entries.length) break;

      var maxC = 0;
      for (var i = 0; i < entries.length; i++) if (entries[i].count > maxC) maxC = entries[i].count;

      var tEff = Math.max(0.02, T);
      var sum = 0;
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        e.w = Math.pow(e.count / maxC, 1 / tEff);
        sum += e.w;
      }

      var sorted = entries.slice().sort(function (a, b) { return (b.w - a.w) || (b.count - a.count); });
      var r = rng() * sum;
      var acc = 0, chosen = sorted[0];
      for (var k = 0; k < sorted.length; k++) {
        acc += sorted[k].w;
        if (r <= acc) { chosen = sorted[k]; break; }
      }

      for (var q = 0; q < sorted.length; q++) sorted[q].p = sorted[q].w / sum;

      var usedCtx = res.len > 0 ? outTokens.slice(-res.len) : [];
      steps.push({
        context: usedCtx.slice(),
        candidates: sorted.slice(0, 6).map(function (e) {
          return { token: e.token, p: e.p, count: e.count };
        }),
        chosen: chosen.token,
      });

      outTokens.push(chosen.token);
    }

    return { tokens: outTokens, steps: steps, text: join(outTokens) };
  }

  /* 模型规模统计 */
  function stats(model) {
    var ctx = 0, trans = 0;
    for (var l = 1; l <= model.order; l++) {
      model.tables[l].forEach(function (m) { ctx++; trans += m.size; });
    }
    return {
      tokens: model.tokens.length,
      vocab: model.vocab,
      contexts: ctx,
      transitions: trans,
      avgBranch: ctx ? trans / ctx : 0,
    };
  }

  return {
    tokenize: tokenize,
    join: join,
    build: build,
    generate: generate,
    stats: stats,
    lookup: lookup,
  };
});
