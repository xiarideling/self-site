/* ============================================================
   一棵 3 层示意树：逐步演示 α / β 与剪枝
   叶子值固定：A 3,12,8 / B 2,4,6 / C 14,5,2
   ============================================================ */
(function () {
  "use strict";

  var canvas = document.getElementById("treeCanvas");
  if (!canvas) return;
  var caption = document.getElementById("treeCaption");
  var btnNext = document.getElementById("treeNext");
  var btnReset = document.getElementById("treeReset");

  var PARENTS = ["A", "B", "C"];
  var LEAVES = { A: [3, 12, 8], B: [2, 4, 6], C: [14, 5, 2] };

  var STEPS = [
    {
      text: "根节点要挑<b>最大</b>的走法，它下面三个 min 节点各要挑<b>最小</b>的。先点「下一步」。",
      leaves: [], vals: {}, cut: [], alpha: null, beta: null, focus: "R",
    },
    {
      text: "从左边的 A 开始。它的第一个叶子是 <b>3</b>，先记下。",
      leaves: ["A0"], vals: {}, cut: [], alpha: null, beta: null, focus: "A",
    },
    {
      text: "A 剩下的 12、8 都比 3 大，min 还是 <b>3</b>。根的 α 升到 3 —— 意思是「我至少能拿 3 分」。",
      leaves: ["A0", "A1", "A2"], vals: { A: 3 }, cut: [], alpha: 3, beta: null, focus: "R",
    },
    {
      text: "轮到 B。第一个叶子是 <b>2</b>，B 是 min，β 降到 2。",
      leaves: ["A0", "A1", "A2", "B0"], vals: { A: 3 }, cut: [], alpha: 3, beta: 2, focus: "B",
    },
    {
      text: "2 已经比 α=3 小了：B 后面无论剩什么，都不可能让根换掉 A。剩下的 4、6 <span class=\"cut\">直接剪掉</span>。",
      leaves: ["A0", "A1", "A2", "B0"], vals: { A: 3, B: 2 }, cut: ["B1", "B2"], alpha: 3, beta: 2, focus: "B",
    },
    {
      text: "C 运气不好：14 → 5 → 2，到 2 时 β 又压到 α 下面，照样剪。C 的值是 <b>2</b>。",
      leaves: ["A0", "A1", "A2", "B0", "C0", "C1", "C2"], vals: { A: 3, B: 2, C: 2 }, cut: ["B1", "B2"], alpha: 3, beta: 2, focus: "C",
    },
    {
      text: "三个走法算完：<b>3 / 2 / 2</b>，根选 A。少算了 2 个叶子，结论和全算一遍完全相同。",
      leaves: ["A0", "A1", "A2", "B0", "C0", "C1", "C2"], vals: { A: 3, B: 2, C: 2, R: 3 }, cut: ["B1", "B2"], alpha: 3, beta: 3, focus: "R",
    },
  ];

  var step = 0;
  var size = { w: 0, h: 0, ctx: null };

  function fit() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || canvas.parentElement.clientWidth;
    if (!w) return;
    var h = Math.max(280, Math.min(380, w * 0.42));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    size = { w: w, h: h, ctx: ctx };
  }

  function theme() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    return dark
      ? { ink: "#e7eaf0", sub: "rgba(182,190,201,0.8)", line: "rgba(255,255,255,0.18)",
          node: "#141920", max: "#5eead4", min: "#f6b95c", cut: "rgba(148,158,172,0.45)", cutInk: "rgba(148,158,172,0.75)" }
      : { ink: "#2e2721", sub: "rgba(87,76,66,0.85)", line: "rgba(63,47,34,0.22)",
          node: "#fffdf9", max: "#0f9c8b", min: "#d9821b", cut: "rgba(120,104,88,0.3)", cutInk: "rgba(120,104,88,0.7)" };
  }

  function draw() {
    if (!size.ctx) fit();
    if (!size.ctx) return;
    var T = theme();
    var s = STEPS[step];
    var ctx = size.ctx, w = size.w, h = size.h;

    var topY = 46, midY = h * 0.46, botY = h - 62;
    var rootX = w / 2;
    var xs = { A: w * 0.2, B: w * 0.5, C: w * 0.8 };
    var leafGap = Math.min(74, w * 0.075);

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1.4;
    ctx.font = "13px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    var shown = {};
    s.leaves.forEach(function (id) { shown[id] = true; });
    var cut = {};
    s.cut.forEach(function (id) { cut[id] = true; });

    // 边：根 -> 三个 min
    PARENTS.forEach(function (p) {
      ctx.strokeStyle = T.line;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(rootX, topY + 22);
      ctx.lineTo(xs[p], midY - 20);
      ctx.stroke();
    });

    // 边 + 叶子
    PARENTS.forEach(function (p) {
      for (var i = 0; i < 3; i++) {
        var id = p + i;
        var lx = xs[p] + (i - 1) * leafGap;
        var isCut = !!cut[id];
        ctx.strokeStyle = isCut ? T.cut : T.line;
        ctx.setLineDash(isCut ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(xs[p], midY + 20);
        ctx.lineTo(lx, botY - 18);
        ctx.stroke();
        ctx.setLineDash([]);

        var isShown = !!shown[id];
        var val = LEAVES[p][i];
        var label = isCut ? "✕" : isShown ? String(val) : "?";
        leafNode(ctx, lx, botY, label, {
          T: T, cut: isCut, shown: isShown,
          color: isCut ? T.cutInk : isShown ? T.ink : T.sub,
          fill: isCut ? "transparent" : T.node,
          dashed: isCut,
        });
      }
    });

    // 三个 min 节点
    PARENTS.forEach(function (p) {
      var v = s.vals[p];
      var focus = s.focus === p;
      node(ctx, xs[p], midY, v === undefined ? "?" : String(v), {
        T: T, focus: focus, accent: T.min, r: 24,
        color: v === undefined ? T.sub : T.ink,
      });
    });

    // 根
    var rv = s.vals.R;
    node(ctx, rootX, topY, rv === undefined ? "?" : String(rv), {
      T: T, focus: s.focus === "R", accent: T.max, r: 26,
      color: rv === undefined ? T.sub : T.ink,
    });

    // α / β 标注
    ctx.font = "11px ui-monospace, Consolas, monospace";
    if (s.alpha !== null) {
      ctx.fillStyle = T.max;
      ctx.textAlign = "right";
      ctx.fillText("α = " + s.alpha, rootX - 34, topY - 2);
    }
    if (s.beta !== null) {
      ctx.fillStyle = T.min;
      ctx.textAlign = "left";
      ctx.fillText("β = " + s.beta, xs.B + 34, midY - 2);
    }

    // 图例
    ctx.textAlign = "left";
    ctx.font = "11px ui-monospace, Consolas, monospace";
    ctx.fillStyle = T.sub;
    ctx.fillText("max", 10, 16);
    ctx.fillStyle = T.max;
    ctx.fillRect(38, 12, 10, 10);
    ctx.fillStyle = T.sub;
    ctx.fillText("min", 58, 16);
    ctx.fillStyle = T.min;
    ctx.fillRect(84, 12, 10, 10);
  }

  function node(ctx, x, y, label, o) {
    var T = o.T, r = o.r;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = T.node;
    ctx.fill();
    ctx.lineWidth = o.focus ? 2.4 : 1.4;
    ctx.strokeStyle = o.focus ? o.accent : T.line;
    ctx.stroke();
    ctx.fillStyle = o.color;
    ctx.font = "15px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 0.5);
  }

  function leafNode(ctx, x, y, label, o) {
    var r = 17;
    ctx.beginPath();
    if (o.dashed) {
      ctx.setLineDash([3, 3]);
    }
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (o.dashed) ctx.setLineDash([]);
    ctx.fillStyle = o.fill;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = o.dashed ? "rgba(120,104,88,0.55)" : o.T.line;
    ctx.stroke();
    ctx.fillStyle = o.color;
    ctx.font = "13px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 0.5);
  }

  function render() {
    caption.innerHTML = STEPS[step].text;
    btnNext.textContent = step >= STEPS.length - 1 ? "再看一遍" : "下一步";
    btnNext.disabled = false;
    draw();
  }

  btnNext.addEventListener("click", function () {
    step = step >= STEPS.length - 1 ? 0 : step + 1;
    render();
  });
  btnReset.addEventListener("click", function () { step = 0; render(); });

  window.addEventListener("resize", function () { fit(); draw(); });
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-theme-toggle]")) setTimeout(draw, 0);
  });

  fit();
  render();
})();
