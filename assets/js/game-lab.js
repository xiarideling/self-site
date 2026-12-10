/* ============================================================
   博弈页：棋盘、对局流程、搜索统计、两个算法的对比
   ============================================================ */
(function () {
  "use strict";
  var E = window.GameEngine;
  if (!E) return;

  var $ = function (s) { return document.querySelector(s); };
  var boardEl = $("#board");
  if (!boardEl) return;

  var state = {
    board: E.empty(),
    turn: 1,          // 1 人，2 AI
    over: false,
    aiFirst: false,
    prune: true,
    lastStats: null,
  };

  var el = {
    turnLine: $("#turnLine"),
    first: $("#ctlFirst"),
    prune: $("#ctlPrune"),
    pruneState: $("#pruneState"),
    reset: $("#btnReset"),
    compare: $("#btnCompare"),
    nodes: $("#stNodes"),
    cut: $("#stCut"),
    ms: $("#stMs"),
    score: $("#stScore"),
    barOn: $("#barOn"),
    barOff: $("#barOff"),
    numOn: $("#numOn"),
    numOff: $("#numOff"),
    cmpNote: $("#cmpNote"),
    codeBody: $("#codeBody"),
  };

  /* ---------------- 棋盘渲染 ---------------- */
  var cells = [];
  for (var i = 0; i < 9; i++) {
    (function (idx) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cell";
      b.setAttribute("role", "gridcell");
      b.setAttribute("aria-label", "第 " + (idx + 1) + " 格");
      b.addEventListener("click", function () { onCell(idx); });
      boardEl.appendChild(b);
      cells.push(b);
    })(i);
  }

  function winLine(b) {
    for (var i = 0; i < E.LINES.length; i++) {
      var l = E.LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return l;
    }
    return null;
  }

  function render() {
    var wl = winLine(state.board);
    for (var i = 0; i < 9; i++) {
      var c = cells[i], v = state.board[i];
      c.textContent = v === 1 ? "×" : v === 2 ? "○" : "";
      c.classList.toggle("o", v === 2);
      c.classList.toggle("win", !!(wl && wl.indexOf(i) >= 0));
      c.disabled = state.over || v !== 0 || state.turn !== 1;
    }
  }

  function say(html) { el.turnLine.innerHTML = html; }

  /* ---------------- 对局 ---------------- */
  function finishIfNeeded() {
    var w = E.winner(state.board);
    if (w) {
      state.over = true;
      say(w === 1 ? "<b>你赢了</b>？这不该发生，AI 可能没算完。" : "<b>AI 赢了。</b>它把每一种可能都算过了。");
      render();
      return true;
    }
    if (E.isFull(state.board)) {
      state.over = true;
      say("<b>平局。</b>这是双方都不出错时的唯一结果。");
      render();
      return true;
    }
    return false;
  }

  function onCell(idx) {
    if (state.over || state.turn !== 1 || state.board[idx]) return;
    state.board[idx] = 1;
    state.turn = 2;
    render();
    if (finishIfNeeded()) return;
    aiTurn();
  }

  function aiTurn() {
    say("AI 在想…");
    setTimeout(function () {
      var res = E.search(state.board.slice(), 2, { prune: state.prune });
      state.board[res.move] = 2;
      state.turn = 1;
      showStats(res);
      render();
      if (finishIfNeeded()) return;
      say("轮到你了");
    }, 140);
  }

  function showStats(r) {
    state.lastStats = r;
    el.nodes.textContent = r.nodes.toLocaleString("zh-CN");
    el.cut.textContent = r.branches.toLocaleString("zh-CN") + " 支";
    el.ms.textContent = r.ms < 1 ? "<1 ms" : r.ms.toFixed(0) + " ms";
    var s = r.value;
    el.score.textContent = (s > 0 ? "+" : "") + s;
    el.score.style.color = s > 0 ? "var(--cyan)" : s < 0 ? "var(--red)" : "var(--text)";
  }

  function reset() {
    state.board = E.empty();
    state.over = false;
    state.turn = 1;
    state.aiFirst = el.first.value === "ai";
    el.nodes.textContent = "—";
    el.cut.textContent = "—";
    el.ms.textContent = "—";
    el.score.textContent = "—";
    el.score.style.color = "";
    el.numOn.textContent = "—";
    el.numOff.textContent = "—";
    el.barOn.style.width = "0";
    el.barOff.style.width = "0";
    el.cmpNote.textContent = "点「对比两种搜索」，拿当前局面各跑一遍。";
    render();
    if (state.aiFirst) {
      say("AI 先走，它在想要不要占中间…");
      aiTurn();
    } else {
      say("轮到你了。先手有优势，但赢不了。");
    }
  }

  /* ---------------- 对比 ---------------- */
  function compare() {
    if (E.winner(state.board) || E.isFull(state.board)) {
      el.cmpNote.textContent = "这局已经结束了，点「重新开局」再比。";
      return;
    }
    var on = E.search(state.board.slice(), 2, { prune: true });
    var off = E.search(state.board.slice(), 2, { prune: false });
    var max = Math.max(on.nodes, off.nodes);
    el.barOn.style.width = (on.nodes / max) * 100 + "%";
    el.barOff.style.width = (off.nodes / max) * 100 + "%";
    el.numOn.textContent = on.nodes.toLocaleString("zh-CN");
    el.numOff.textContent = off.nodes.toLocaleString("zh-CN");
    var ratio = (off.nodes / on.nodes).toFixed(1);
    el.cmpNote.innerHTML =
      "剪枝把节点数压到 <b>" + (100 / ratio).toFixed(1) + "%</b>，快了约 <b>" + ratio + " 倍</b>，走法完全一样。";
  }

  /* ---------------- 控件 ---------------- */
  el.first.addEventListener("change", reset);
  el.prune.addEventListener("change", function () {
    state.prune = el.prune.value === "on";
    el.pruneState.textContent = state.prune ? "开" : "关";
  });
  el.reset.addEventListener("click", reset);
  el.compare.addEventListener("click", compare);

  /* ---------------- 代码 tabs ---------------- */
  var CODE = {
    minimax:
      "// 极小极大：AI 要最大，对手要最小\n" +
      "function walk(board, player, depth) {\n" +
      "  const w = winner(board);\n" +
      "  if (w) return w === AI ? 10 - depth : depth - 10;\n" +
      "  if (full(board)) return 0;\n" +
      "\n" +
      "  const moves = legal(board);\n" +
      "  let best = player === AI ? -Infinity : Infinity;\n" +
      "  for (const m of moves) {\n" +
      "    board[m] = player;\n" +
      "    const v = walk(board, other(player), depth + 1);\n" +
      "    board[m] = 0;\n" +
      "    best = player === AI ? Math.max(best, v) : Math.min(best, v);\n" +
      "  }\n" +
      "  return best;\n" +
      "}",
    prune:
      "// 加上 α-β：只多四个变量和两个判断\n" +
      "function walk(board, player, depth, alpha, beta) {\n" +
      "  /* 终止判断同上 */\n" +
      "  for (const m of legal(board)) {\n" +
      "    board[m] = player;\n" +
      "    const v = walk(board, other(player), depth + 1, alpha, beta);\n" +
      "    board[m] = 0;\n" +
      "\n" +
      "    if (player === AI) alpha = Math.max(alpha, v);\n" +
      "    else                beta = Math.min(beta, v);\n" +
      "\n" +
      "    if (beta <= alpha) break;   // 这条分支不影响结论，扔掉\n" +
      "  }\n" +
      "  return player === AI ? alpha : beta;\n" +
      "}",
    score:
      "// 根节点：对每个候选走法算一个分，挑最高的\n" +
      "let bestValue = -Infinity, bestMoves = [];\n" +
      "for (const m of legal(board)) {\n" +
      "  board[m] = AI;\n" +
      "  const v = walk(board, HUMAN, 1, -Infinity, Infinity);\n" +
      "  board[m] = 0;\n" +
      "  if (v > bestValue) { bestValue = v; bestMoves = [m]; }\n" +
      "  else if (v === bestValue) bestMoves.push(m);\n" +
      "}\n" +
      "// 同分的走法随机挑一个，免得每盘都一模一样\n" +
      "const move = bestMoves[Math.floor(Math.random() * bestMoves.length)];",
  };

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlight(src) {
    var s = esc(src);
    s = s.replace(/(\/\/[^\n]*)/g, '<span class="c">$1</span>');
    s = s.replace(/\b(const|let|for|of|return|if|else|function|new|while|break)\b/g, '<span class="k">$1</span>');
    s = s.replace(/(^|[^\w.])(\d+(?:\.\d+)?)(?![\w])/g, '$1<span class="n">$2</span>');
    return s;
  }

  var tabs = document.querySelectorAll(".code-tab");
  function showCode(key) {
    if (!el.codeBody) return;
    el.codeBody.innerHTML = highlight(CODE[key] || "");
    tabs.forEach(function (t) {
      var on = t.dataset.code === key;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () { showCode(t.dataset.code); });
  });
  if (tabs.length) showCode(tabs[0].dataset.code);

  reset();
})();
