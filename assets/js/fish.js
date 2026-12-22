/* ============================================================
   马尔可夫鱼：喂文字 → 数 n-gram → 按温度抽字
   ============================================================ */
(function () {
  "use strict";
  var M = window.Markov;
  if (!M) return;
  var $ = function (s) { return document.querySelector(s); };

  var SAMPLES = [
    "我家门口住着一只橘猫。每天早上它都蹲在台阶上，看见我就叫一声，像是在问今天有没有罐头。我有时候给它开一个罐头，有时候假装没听见。它也不生气，只是换一个地方继续蹲着。\n\n" +
      "下午的时候它喜欢趴在窗台上晒太阳。尾巴一下一下地拍着玻璃，好像在数时间。窗外的雨停了又下，下了又停。我在屋里拆机器，它就在旁边看着，看着看着就睡着了。\n\n" +
      "晚上它又开始在门口叫。我起身去开罐头，它就跟在我后面，一步也不落。我说，你这一天到晚就知道吃饭。它抬头看我一眼，好像在说，不然呢？",
    "盼望着，盼望着，东风来了，春天的脚步近了。一切都像刚睡醒的样子，欣欣然张开了眼。山朗润起来了，水涨起来了，太阳的脸红起来了。",
    "The rain kept falling on the window. I watched the cat sleeping by the door. The cat woke up, stretched, and asked for food. I opened a can for the cat and it purred. The rain stopped and the sun came out.",
  ];

  var el = {
    corpus: $("#corpus"),
    btnSample: $("#btnSample"),
    btnTeach: $("#btnTeach"),
    btnSpeak: $("#btnSpeak"),
    order: $("#order"), orderOut: $("#orderOut"),
    temp: $("#temp"), tempOut: $("#tempOut"),
    len: $("#len"), lenOut: $("#lenOut"),
    speech: $("#speech"),
    candCtx: $("#candCtx"), candBox: $("#candBox"), candChosen: $("#candChosen"),
    stTokens: $("#stTokens"), stVocab: $("#stVocab"), stCtx: $("#stCtx"), stBranch: $("#stBranch"),
    stModel: $("#stModel"),
    codeBody: $("#codeBody"),
  };
  if (!el.corpus) return;

  var state = { order: 3, temp: 0.9, len: 80 };
  var model = null, dirty = true, sampleIdx = 0, timer = null;

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function say(t) { el.speech.textContent = t; }

  function stopAnim() { if (timer) { clearInterval(timer); timer = null; } }

  function setFill(input) {
    if (!input) return;
    var min = parseFloat(input.min), max = parseFloat(input.max), v = parseFloat(input.value);
    input.style.setProperty("--fill", ((v - min) / (max - min)) * 100 + "%");
  }

  function setLabel(input, text) { setFill(input); }

  /* ---------------- 训练 ---------------- */
  function train(quiet) {
    var tokens = M.tokenize(el.corpus.value || "");
    if (tokens.length < 10) {
      say("文字太短了，再多喂一点（至少 10 个字符）。");
      return false;
    }
    model = M.build(tokens, state.order);
    dirty = false;
    updateStats();
    if (!quiet) say("记住了。点「让它说一句」听听看。");
    return true;
  }

  function updateStats() {
    if (!model) return;
    var st = M.stats(model);
    el.stTokens.textContent = st.tokens.toLocaleString("zh-CN");
    el.stVocab.textContent = st.vocab.toLocaleString("zh-CN");
    el.stCtx.textContent = st.contexts.toLocaleString("zh-CN");
    el.stBranch.textContent = st.avgBranch.toFixed(1);
    el.stModel.textContent = model.order + "-gram · 看前 " + model.order + " 个字";
  }

  /* ---------------- 说话 ---------------- */
  function showCandidates(step) {
    var ctx = step.context && step.context.length
      ? "「" + M.join(step.context) + "」"
      : "（什么都不看，只按字频）";
    el.candCtx.textContent = "看见" + ctx + "，它以为下一个可能是：";
    var html = "";
    for (var i = 0; i < step.candidates.length; i++) {
      var c = step.candidates[i];
      var label = c.token === "\n" ? "⏎" : c.token;
      html +=
        '<div class="cand' + (c.token === step.chosen ? " chosen" : "") + '">' +
        '<span class="tok">' + esc(label) + "</span>" +
        '<span class="bar"><i style="width:' + (c.p * 100).toFixed(1) + '%"></i></span>' +
        '<span class="pct">' + (c.p * 100).toFixed(1) + "%</span>" +
        "</div>";
    }
    el.candBox.innerHTML = html;
    el.candChosen.textContent = "这次抽中了：" + (step.chosen === "\n" ? "换行" : step.chosen);
  }

  function speak() {
    if (dirty || !model) { if (!train(true)) return; }
    stopAnim();
    var out = M.generate(model, { maxTokens: state.len, temperature: state.temp, rng: Math.random });
    if (!out.steps.length) { say("它还没学会怎么开口。"); return; }

    var baseLen = out.tokens.length - out.steps.length;
    el.candBox.innerHTML = "";
    el.candCtx.textContent = "它正在想……";
    el.candChosen.textContent = "";
    say(M.join(out.tokens.slice(0, baseLen)) || "……");

    var i = 0;
    var delay = out.steps.length > 90 ? 22 : 36;
    timer = setInterval(function () {
      if (i >= out.steps.length) { stopAnim(); return; }
      var st = out.steps[i];
      say(M.join(out.tokens.slice(0, baseLen + i + 1)));
      showCandidates(st);
      i++;
    }, delay);
  }

  /* ---------------- 控件 ---------------- */
  el.order.addEventListener("input", function () {
    state.order = parseInt(el.order.value, 10);
    el.orderOut.textContent = String(state.order);
    setFill(el.order);
  });
  el.order.addEventListener("change", function () {
    stopAnim();
    dirty = true;
    if (train(true)) say("记忆长度改成 " + state.order + " 了，我重新数了一遍。");
  });

  el.temp.addEventListener("input", function () {
    state.temp = parseFloat(el.temp.value);
    el.tempOut.textContent = state.temp.toFixed(1);
    setFill(el.temp);
  });

  el.len.addEventListener("input", function () {
    state.len = parseInt(el.len.value, 10);
    el.lenOut.textContent = String(state.len);
    setFill(el.len);
  });

  el.corpus.addEventListener("input", function () {
    dirty = true;
    say("喂了新文字？点「教它」，我重新学一遍。");
  });

  el.btnTeach.addEventListener("click", function () {
    stopAnim();
    el.candBox.innerHTML = "";
    el.candCtx.textContent = "还没开口。";
    el.candChosen.textContent = "";
    train(false);
  });

  el.btnSample.addEventListener("click", function () {
    stopAnim();
    sampleIdx = (sampleIdx + 1) % SAMPLES.length;
    el.corpus.value = SAMPLES[sampleIdx];
    el.candBox.innerHTML = "";
    el.candCtx.textContent = "还没开口。";
    el.candChosen.textContent = "";
    train(true);
    say("换了一段文字喂我，点「让它说一句」听听看。");
  });

  el.btnSpeak.addEventListener("click", speak);

  /* ---------------- 代码 tabs ---------------- */
  var CODE = {
    learn:
      "// 学：数一数前面 k 个字后面，通常接什么\n" +
      "const table = new Map();          // 上下文 -> (下一个字 -> 次数)\n" +
      "for (let i = k; i < tokens.length; i++) {\n" +
      "  const key = tokens.slice(i - k, i).join('');\n" +
      "  if (!table.has(key)) table.set(key, new Map());\n" +
      "  const next = tokens[i];\n" +
      "  const m = table.get(key);\n" +
      "  m.set(next, (m.get(next) || 0) + 1);\n" +
      "}",
    speak:
      "// 说：看一眼前 k 个字，按次数抽下一个字\n" +
      "const m = table.get(tokens.slice(-k).join(''));\n" +
      "const total = [...m.values()].reduce((a, b) => a + b, 0);\n" +
      "let r = Math.random() * total, acc = 0;\n" +
      "for (const [ch, count] of m) {\n" +
      "  acc += count;\n" +
      "  if (r <= acc) { output += ch; break; }\n" +
      "}",
    temp:
      "// 温度：把每个候选的次数开 1/T 次方\n" +
      "const w = Math.pow(count / maxCount, 1 / T);\n" +
      "\n" +
      "// T = 0.2  →  只敢说最常见的那一个\n" +
      "// T = 1    →  按真实频率抽\n" +
      "// T = 2    →  冷门字也有机会，开始胡说",
  };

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

  /* ---------------- 启动 ---------------- */
  el.order.value = String(state.order);
  el.orderOut.textContent = String(state.order);
  el.temp.value = String(state.temp);
  el.tempOut.textContent = state.temp.toFixed(1);
  el.len.value = String(state.len);
  el.lenOut.textContent = String(state.len);
  setFill(el.order); setFill(el.temp); setFill(el.len);

  el.corpus.value = SAMPLES[0];
  train(true);
  say("点「让它说一句」看看我会说什么。");
  el.candCtx.textContent = "还没开口。";
})();
