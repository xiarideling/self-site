/* ============================================================
   井字棋 + 极小极大 / Alpha-Beta
   纯逻辑，浏览器挂到 window.GameEngine，node 里可 require
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GameEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  // 1 = 人（X），2 = AI（O）
  function winner(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return b[l[0]];
    }
    return 0;
  }

  function isFull(b) {
    for (var i = 0; i < 9; i++) if (!b[i]) return false;
    return true;
  }

  function legal(b) {
    var m = [];
    for (var i = 0; i < 9; i++) if (!b[i]) m.push(i);
    return m;
  }

  function other(p) { return p === 1 ? 2 : 1; }

  /* 叶子评分：赢 +10（越早赢分越高），输 10 分（越晚输越好），和 0 */
  function terminalScore(b, depth, ai) {
    var w = winner(b);
    if (w === ai) return 10 - depth;
    if (w !== 0) return depth - 10;
    return 0;
  }

  /* 核心搜索：prune=false 时退化成纯极小极大（不剪枝），用于对比 */
  function search(board, ai, opts) {
    opts = opts || {};
    var prune = opts.prune !== false;
    var ctx = { nodes: 0, branches: 0, ai: ai };

    function walk(b, player, depth, alpha, beta) {
      ctx.nodes++;
      var w = winner(b);
      if (w) return terminalScore(b, depth, ai);
      if (isFull(b)) return 0;

      var moves = legal(b);
      var maximizing = player === ai;
      var best = maximizing ? -Infinity : Infinity;

      for (var i = 0; i < moves.length; i++) {
        b[moves[i]] = player;
        var v = walk(b, other(player), depth + 1, alpha, beta);
        b[moves[i]] = 0;

        if (maximizing) {
          if (v > best) best = v;
          if (prune && best > alpha) alpha = best;
        } else {
          if (v < best) best = v;
          if (prune && best < beta) beta = best;
        }

        if (prune && beta <= alpha) {
          ctx.branches += moves.length - i - 1; // 剩下的兄弟分支不用再看
          break;
        }
      }
      return best;
    }

    var t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());
    // 根节点单独处理，顺便记下每个候选走法的分数
    ctx.nodes++;
    var rootMoves = legal(board);
    var aiPlayer = ai;
    var bestValue = -Infinity;
    var bestMoves = [];
    var scores = [];

    // 每个候选走法都用完整窗口 (-∞, +∞) 算一遍，拿到精确分值。
    // 如果像纯搜索那样在根节点收窄 α，失败低的分支会返回一个"上界"，
    // 看起来和当前最好的一样大，就会被误当成同分走法随机选中——这就是 AI 会输的原因。
    for (var i = 0; i < rootMoves.length; i++) {
      board[rootMoves[i]] = aiPlayer;
      var v = walk(board, other(aiPlayer), 1, -Infinity, Infinity);
      board[rootMoves[i]] = 0;
      scores.push({ move: rootMoves[i], value: v });

      if (v > bestValue) { bestValue = v; bestMoves = [rootMoves[i]]; }
      else if (v === bestValue) bestMoves.push(rootMoves[i]);
    }

    var t1 = (typeof performance !== "undefined" ? performance.now() : Date.now());
    var move = bestMoves[Math.floor(Math.random() * bestMoves.length)];

    return {
      move: move,
      value: bestValue,
      nodes: ctx.nodes,
      branches: ctx.branches,
      ms: t1 - t0,
      scores: scores,
    };
  }

  return {
    LINES: LINES,
    winner: winner,
    isFull: isFull,
    legal: legal,
    other: other,
    search: search,
    empty: function () { return [0, 0, 0, 0, 0, 0, 0, 0, 0]; },
  };
});
