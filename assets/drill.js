/* Spanish Practice Hub — shared drill engine.
 *
 * Each level page defines its own data and problem generators, then calls
 *   Drill.init({ id: "s1", topics: { key: { label, gens: [fn, ...] } } })
 *
 * A generator returns a problem object:
 *   category  plain-text label shown in the badge
 *   prompt    HTML for the question
 *   hints     array of HTML strings, revealed one at a time
 *   answer    the correct answer (plain text)
 *   accept    optional array of accepted typed answers (defaults to variants of `answer`)
 *   choices   optional array of options -> shown as multiple choice (must include `answer`)
 *   note      optional HTML shown after answering (extra explanation)
 *   say       optional Spanish text to read aloud before answering
 *   sayAnswer optional Spanish text to read aloud after answering
 */
(function () {
  "use strict";

  /* ============================ random helpers ============================ */
  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function randChoice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  /* n distinct items from arr, never equal to `exclude` */
  function sample(arr, n, exclude) {
    const seen = new Set([exclude]);
    const pool = shuffle(arr).filter(x => (seen.has(x) ? false : (seen.add(x), true)));
    return pool.slice(0, n);
  }
  /* answer + up to 3 distractors from pool, shuffled */
  function choicesFrom(answer, pool, n) {
    return shuffle([answer].concat(sample(pool, (n || 4) - 1, answer)));
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  /* "yo → soy, tú → eres, ..." */
  function formTable(pronouns, forms) {
    return pronouns.map((p, i) => `${p[0]} → <b>${forms[i]}</b>`).join(", ");
  }

  /* "buenos días" -> "b _ _ _ _ s   d _ _ s" (first and last letter of each word) */
  function mask(text) {
    return String(text).split(" ").map(w => {
      const letters = [...w];
      return letters.map((ch, i) =>
        (i === 0 || i === letters.length - 1 || !/\p{L}/u.test(ch)) ? ch : "_"
      ).join(" ");
    }).join("&nbsp;&nbsp;&nbsp;");
  }

  /* ============================ shared generators ============================ */
  /* Vocabulary card from a bank of [spanish, english] pairs.
     English -> Spanish is typed; Spanish -> English is multiple choice. */
  function vocab(bank, label) {
    const [es, en] = randChoice(bank);
    const toSpanish = Math.random() < 0.5;
    const category = `Vocabulary · ${label}`;
    if (toSpanish) {
      const firstAlt = es.split(" / ")[0].replace(/(\p{L}+)\/\p{L}{1,2}(?!\p{L})/u, "$1");
      const art = firstAlt.match(/^(el|la|los|las)\s/);
      const bare = firstAlt.replace(/^(el|la|los|las)\s/, "");
      const isVerb = /^to /.test(en) && /(ar|er|ir|ír|se)$/.test(firstAlt);
      return {
        category,
        prompt: `Say it in Spanish:<br><span class="es">${esc(en)}</span>`,
        hints: [
          art ? `It takes the article <b>${art[1]}</b>.`
            : isVerb ? "It's a verb, so give the infinitive (it ends in -ar, -er or -ir)."
            : `It's from your <b>${esc(label)}</b> list.`,
          `It starts with <b>${esc(bare.slice(0, 2))}…</b>`,
          `Fill in the blanks: <b>${art ? art[1] + " " : ""}${mask(bare)}</b>`
        ],
        answer: es,
        sayAnswer: firstAlt
      };
    }
    return {
      category,
      prompt: `What does this mean?<br><span class="es">${esc(es)}</span>`,
      hints: [
        "Say it out loud — many Spanish words look or sound like their English cousins.",
        `The English starts with <b>${esc(en.slice(0, 1))}…</b>`
      ],
      answer: en,
      choices: choicesFrom(en, bank.map(b => b[1])),
      say: es.split(" / ")[0]
    };
  }

  /* One conjugation problem.
     o: { category, verb, en, tense, pronoun:[es,en], answer, hints, note } */
  function conj(o) {
    const prs = expand(o.pronoun[0]);
    return {
      category: o.category,
      prompt: `Conjugate <span class="es">${o.verb}</span> ${o.tense ? `in the <b>${o.tense}</b> ` : ""}for <span class="es">${o.pronoun[0]}</span>` +
        `<small>${o.verb} = ${o.en} · ${o.pronoun[0]} = ${o.pronoun[1]}</small>`,
      hints: o.hints,
      answer: o.answer,
      accept: [o.answer].concat(prs.map(p => `${p} ${o.answer}`)),
      note: o.note,
      sayAnswer: o.answer
    };
  }

  /* ============================ answer checking ============================ */
  function norm(s) {
    return String(s)
      .normalize("NFC")
      .toLowerCase()
      .replace(/[’‘`´]/g, "'")
      .replace(/[¿?¡!.,;:"“”«»…]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function loose(s) {
    return norm(s).normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  /* Turn "el jefe / la jefa", "tío/a", "molar (me mola)", "job/work"
     into the list of individual answers they stand for. */
  function expand(answer) {
    const out = new Set();
    const queue = [String(answer).replace(/\.\.\.|…/g, "")];
    let guard = 0;
    while (queue.length && guard++ < 200) {
      const s = queue.pop().replace(/\s+/g, " ").trim();
      if (!s || out.has(s)) continue;
      let m = s.match(/^(.*?)\s*\(([^)]*)\)\s*(.*)$/);
      if (m) {
        queue.push(`${m[1]} ${m[3]}`, m[2], `${m[1]} ${m[2]} ${m[3]}`);
        continue;
      }
      if (/\s\/\s/.test(s)) { s.split(/\s\/\s/).forEach(p => queue.push(p)); continue; }
      m = s.match(/^(.*?)(\p{L}+)\/(\p{L}{1,2})(?!\p{L})(.*)$/u);
      if (m) {
        const [, pre, word, suf, post] = m;
        queue.push(pre + word + post, pre + word.slice(0, -suf.length) + suf + post);
        continue;
      }
      m = s.match(/^(.*?)(\p{L}+)\/(\p{L}{3,})(.*)$/u);
      if (m) { queue.push(m[1] + m[2] + m[4], m[1] + m[3] + m[4]); continue; }
      out.add(s);
    }
    for (const r of [...out]) {
      const a = r.match(/^(el|la|los|las|un|una|to)\s+(.+)$/i);
      if (a) out.add(a[2]);
    }
    return [...out];
  }
  /* -> "correct" | "accent" | "wrong" | "empty" */
  function check(input, accepted) {
    const n = norm(input);
    if (!n) return "empty";
    if (accepted.some(a => norm(a) === n)) return "correct";
    const l = loose(input);
    if (accepted.some(a => loose(a) === l)) return "accent";
    return "wrong";
  }

  /* ============================ speech ============================ */
  const synth = window.speechSynthesis;
  let esVoice = null;
  function pickVoice() {
    if (!synth) return;
    const voices = synth.getVoices();
    esVoice =
      voices.find(v => /^es[-_](MX|US|419)/i.test(v.lang)) ||
      voices.find(v => /^es/i.test(v.lang)) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!synth || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/___/g, "…"));
    u.lang = esVoice ? esVoice.lang : "es-MX";
    if (esVoice) u.voice = esVoice;
    u.rate = 0.9;
    synth.speak(u);
  }

  /* ============================ storage ============================ */
  const LS = "spanishhub";
  function load(key, fallback) {
    try {
      const v = localStorage.getItem(`${LS}:${key}`);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(`${LS}:${key}`, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function freshStats() {
    return { seen: 0, correct: 0, streak: 0, best: 0, time: 0, timed: 0, topics: {}, last: 0 };
  }

  /* ============================ app ============================ */
  function init(config) {
    const id = config.id;
    const TOPICS = config.topics;
    const root = document.getElementById("drill");

    let stats = Object.assign(freshStats(), load(`${id}:stats`, {}));
    let prefs = Object.assign(
      { mode: "type", strictAccents: true, autoSpeak: false, topics: null },
      load(`${id}:prefs`, {})
    );

    const allKeys = Object.keys(TOPICS);
    let enabled = new Set((prefs.topics || allKeys).filter(k => TOPICS[k]));
    if (!enabled.size) enabled = new Set(allKeys);

    let current = null, currentKey = null, isReview = false;
    let hintsShown = 0, state = "asking";
    let timerStart = 0, timerInterval = null, elapsed = 0;
    let counter = 0;
    let lastTopic = null;
    const reviewQueue = []; // { problem, key, due }

    /* ---------- render shell ---------- */
    root.innerHTML = `
      <div class="statsbar" aria-label="Your stats">
        <div class="stat"><div class="num" id="stSeen">0</div><div class="lbl">Answered</div></div>
        <div class="stat"><div class="num" id="stAcc">–</div><div class="lbl">Accuracy</div></div>
        <div class="stat"><div class="num" id="stStreak">0</div><div class="lbl">Streak</div></div>
        <div class="stat"><div class="num" id="stBest">0</div><div class="lbl">Best streak</div></div>
        <div class="stat"><div class="num" id="stAvg">–</div><div class="lbl">Avg time</div></div>
        <div class="stat"><div class="num" id="stReview">0</div><div class="lbl">To review</div></div>
      </div>

      <details class="panel" id="settings">
        <summary>Settings &amp; topics</summary>
        <div class="settings-row">
          <span>Mode:</span>
          <span class="seg" role="group" aria-label="Practice mode">
            <button type="button" data-mode="type">Type / choose</button>
            <button type="button" data-mode="flash">Flashcards</button>
          </span>
          <label class="check"><input type="checkbox" id="optAccents"> Require accents</label>
          <label class="check" id="optSpeakWrap"><input type="checkbox" id="optSpeak"> Read answers aloud</label>
        </div>
        <div class="filter-tools">
          <button type="button" class="small" id="selAll">Select all</button>
          <button type="button" class="small" id="selNone">Clear all</button>
          <button type="button" class="small" id="selWeak">Only my weakest</button>
          <button type="button" class="small ghost" id="resetStats">Reset progress</button>
        </div>
        <div class="filter-grid" id="filterGrid"></div>
      </details>

      <section class="card" aria-live="polite">
        <div class="card-top">
          <div class="left">
            <span class="badge" id="catBadge">Loading…</span>
            <span class="badge review" id="reviewBadge" hidden>Review</span>
          </div>
          <div class="right">
            <button type="button" class="iconbtn ghost" id="speakBtn" title="Listen (P)" aria-label="Listen to the Spanish">🔊</button>
            <span class="timer" id="timer">0:00</span>
          </div>
        </div>
        <div class="problem" id="problem"></div>

        <div class="answer-zone" id="typeZone" hidden>
          <form class="input-row" id="typeForm" autocomplete="off">
            <label for="answerInput" class="sr-only">Your answer</label>
            <input id="answerInput" type="text" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Type your answer…">
            <button type="submit" class="primary" id="checkBtn">Check</button>
          </form>
          <div class="accents" id="accents" aria-label="Insert special characters"></div>
        </div>
        <div class="answer-zone choices" id="choiceZone" hidden></div>

        <div class="hint-area" id="hintArea"></div>
        <div id="feedback"></div>

        <div class="controls" id="askControls">
          <button type="button" id="hintBtn">Hint</button>
          <button type="button" id="answerBtn">Show answer</button>
          <button type="button" class="ghost" id="skipBtn">Skip</button>
        </div>
        <div class="controls" id="assessControls" hidden>
          <button type="button" class="right" id="rightBtn">✓ I got it</button>
          <button type="button" class="wrong" id="wrongBtn">✗ I missed it</button>
        </div>
        <div class="controls" id="doneControls" hidden>
          <button type="button" class="primary" id="nextBtn">Next →</button>
          <button type="button" class="ghost" id="overrideBtn" hidden>I was actually right</button>
        </div>
      </section>

      <footer>
        <p>Shortcuts: <kbd>Enter</kbd> check / next · <kbd>H</kbd> hint · <kbd>A</kbd> show answer · <kbd>S</kbd> skip · <kbd>1</kbd>–<kbd>4</kbd> pick a choice · <kbd>P</kbd> listen</p>
        <p>Progress is saved in this browser. Missed problems come back a few questions later for review.</p>
      </footer>`;

    const $ = sel => root.querySelector(sel);
    const els = {
      seen: $("#stSeen"), acc: $("#stAcc"), streak: $("#stStreak"), best: $("#stBest"),
      avg: $("#stAvg"), review: $("#stReview"),
      grid: $("#filterGrid"), badge: $("#catBadge"), reviewBadge: $("#reviewBadge"),
      timer: $("#timer"), speakBtn: $("#speakBtn"), problem: $("#problem"),
      typeZone: $("#typeZone"), typeForm: $("#typeForm"), input: $("#answerInput"),
      accents: $("#accents"), choiceZone: $("#choiceZone"),
      hintArea: $("#hintArea"), feedback: $("#feedback"),
      ask: $("#askControls"), assess: $("#assessControls"), done: $("#doneControls"),
      hintBtn: $("#hintBtn"), answerBtn: $("#answerBtn"), skipBtn: $("#skipBtn"),
      rightBtn: $("#rightBtn"), wrongBtn: $("#wrongBtn"),
      nextBtn: $("#nextBtn"), overrideBtn: $("#overrideBtn")
    };

    if (!synth) { els.speakBtn.hidden = true; $("#optSpeakWrap").hidden = true; }

    ["á", "é", "í", "ó", "ú", "ü", "ñ", "¿", "¡"].forEach(ch => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = ch;
      b.setAttribute("aria-label", `Insert ${ch}`);
      b.addEventListener("mousedown", e => e.preventDefault());
      b.addEventListener("click", () => insertChar(ch));
      els.accents.appendChild(b);
    });
    function insertChar(ch) {
      const inp = els.input;
      if (inp.disabled) return;
      const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length;
      inp.value = inp.value.slice(0, s) + ch + inp.value.slice(e);
      inp.focus();
      inp.setSelectionRange(s + ch.length, s + ch.length);
    }

    /* ---------- topic filters ---------- */
    allKeys.forEach(key => {
      const label = document.createElement("label");
      label.innerHTML = `<input type="checkbox" data-topic="${key}"> <span>${TOPICS[key].label}</span> <span class="pct" data-pct="${key}"></span>`;
      label.querySelector("input").checked = enabled.has(key);
      els.grid.appendChild(label);
    });
    function readFilters() {
      enabled = new Set([...els.grid.querySelectorAll("input:checked")].map(cb => cb.dataset.topic));
      prefs.topics = [...enabled];
      save(`${id}:prefs`, prefs);
    }
    function setFilters(keys) {
      els.grid.querySelectorAll("input").forEach(cb => { cb.checked = keys.includes(cb.dataset.topic); });
      readFilters();
      if (current && !enabled.has(currentKey) && state === "asking") newProblem();
    }
    els.grid.addEventListener("change", () => {
      readFilters();
      if (current && !enabled.has(currentKey) && state === "asking" && enabled.size) newProblem();
    });
    $("#selAll").addEventListener("click", () => setFilters(allKeys));
    $("#selNone").addEventListener("click", () => setFilters([]));
    $("#selWeak").addEventListener("click", () => {
      const scored = allKeys.map(k => {
        const t = stats.topics[k] || [0, 0];
        return { k, acc: t[0] ? t[1] / t[0] : -1 };
      });
      const tried = scored.filter(s => s.acc >= 0).sort((a, b) => a.acc - b.acc);
      const untried = scored.filter(s => s.acc < 0).map(s => s.k);
      const pick = tried.slice(0, 3).map(s => s.k);
      setFilters(pick.length ? pick : untried.slice(0, 3));
    });
    $("#resetStats").addEventListener("click", () => {
      if (!confirm("Reset all saved progress for this page?")) return;
      stats = freshStats();
      reviewQueue.length = 0;
      persist();
      updateStats();
    });

    /* ---------- settings ---------- */
    const modeBtns = root.querySelectorAll("[data-mode]");
    function applyMode() {
      modeBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === prefs.mode)));
    }
    modeBtns.forEach(b => b.addEventListener("click", () => {
      prefs.mode = b.dataset.mode;
      save(`${id}:prefs`, prefs);
      applyMode();
      if (state === "asking" && current) renderProblem();
    }));
    const optAccents = $("#optAccents"), optSpeak = $("#optSpeak");
    optAccents.checked = prefs.strictAccents;
    optSpeak.checked = prefs.autoSpeak;
    optAccents.addEventListener("change", () => { prefs.strictAccents = optAccents.checked; save(`${id}:prefs`, prefs); });
    optSpeak.addEventListener("change", () => { prefs.autoSpeak = optSpeak.checked; save(`${id}:prefs`, prefs); });
    applyMode();

    /* ---------- stats ---------- */
    function fmtTime(sec) {
      const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      return `${m}:${String(s).padStart(2, "0")}`;
    }
    function persist() { stats.last = Date.now(); save(`${id}:stats`, stats); }
    function updateStats() {
      els.seen.textContent = stats.seen;
      els.acc.textContent = stats.seen ? `${Math.round((100 * stats.correct) / stats.seen)}%` : "–";
      els.streak.textContent = stats.streak;
      els.best.textContent = stats.best;
      els.avg.textContent = stats.timed ? fmtTime(stats.time / stats.timed) : "–";
      els.review.textContent = reviewQueue.length;
      allKeys.forEach(k => {
        const el = els.grid.querySelector(`[data-pct="${k}"]`);
        const t = stats.topics[k];
        if (!t || !t[0]) { el.textContent = ""; el.className = "pct"; return; }
        const pct = Math.round((100 * t[1]) / t[0]);
        el.textContent = `${pct}% of ${t[0]}`;
        el.className = "pct " + (pct < 60 ? "low" : pct < 85 ? "mid" : "high");
      });
    }

    /* ---------- timer ---------- */
    function startTimer() {
      timerStart = Date.now();
      elapsed = 0;
      els.timer.classList.add("running");
      els.timer.textContent = "0:00";
      clearInterval(timerInterval);
      timerInterval = setInterval(() => { els.timer.textContent = fmtTime((Date.now() - timerStart) / 1000); }, 250);
    }
    function stopTimer() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
        elapsed = (Date.now() - timerStart) / 1000;
      }
      els.timer.classList.remove("running");
      return elapsed;
    }

    /* ---------- choosing a problem ---------- */
    function pickTopic() {
      const keys = [...(enabled.size ? enabled : new Set(allKeys))];
      if (keys.length > 1 && lastTopic) {
        const others = keys.filter(k => k !== lastTopic);
        // avoid the same topic twice in a row most of the time
        if (Math.random() < 0.8) return randChoice(others);
      }
      return randChoice(keys);
    }
    function newProblem() {
      counter++;
      isReview = false;
      const dueIdx = reviewQueue.findIndex(r => r.due <= counter && (enabled.has(r.key) || !enabled.size));
      if (dueIdx >= 0) {
        const r = reviewQueue.splice(dueIdx, 1)[0];
        current = r.problem;
        currentKey = r.key;
        isReview = true;
        if (current.choices && current.choices.length > 2) current.choices = shuffle(current.choices);
      } else {
        let attempts = 0, p;
        do {
          currentKey = pickTopic();
          p = randChoice(TOPICS[currentKey].gens)();
          attempts++;
        } while (current && p.prompt === current.prompt && attempts < 6);
        current = p;
      }
      lastTopic = currentKey;
      if (!current.accept) current.accept = expand(current.answer);
      renderProblem();
      updateStats();
    }

    function renderProblem() {
      state = "asking";
      hintsShown = 0;
      els.badge.textContent = current.category;
      els.reviewBadge.hidden = !isReview;
      els.problem.innerHTML = current.prompt;
      els.hintArea.innerHTML = "";
      els.feedback.innerHTML = "";
      els.speakBtn.disabled = !current.say;

      els.ask.hidden = false;
      els.assess.hidden = true;
      els.done.hidden = true;
      els.overrideBtn.hidden = true;
      updateHintBtn();
      els.answerBtn.disabled = false;

      const flash = prefs.mode === "flash";
      const useChoices = !flash && Array.isArray(current.choices) && current.choices.length > 1;
      els.typeZone.hidden = flash || useChoices;
      els.choiceZone.hidden = !useChoices;
      els.answerBtn.textContent = flash ? "Show answer" : "Give up";

      if (!els.typeZone.hidden) {
        els.input.value = "";
        els.input.disabled = false;
        els.input.className = "";
        $("#checkBtn").disabled = false;
        if (matchMedia("(hover: hover)").matches) els.input.focus({ preventScroll: true });
      }
      if (useChoices) {
        els.choiceZone.innerHTML = "";
        current.choices.forEach((c, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.value = c;
          b.innerHTML = `<span class="key">${i + 1}</span><span>${esc(c)}</span>`;
          b.addEventListener("click", () => pickChoice(b));
          els.choiceZone.appendChild(b);
        });
      }
      startTimer();
    }

    function updateHintBtn() {
      const total = current.hints.length;
      if (hintsShown >= total) {
        els.hintBtn.disabled = true;
        els.hintBtn.textContent = "No more hints";
      } else {
        els.hintBtn.disabled = false;
        els.hintBtn.textContent = `Hint (${hintsShown + 1}/${total})`;
      }
    }
    function showHint() {
      if (state !== "asking" || hintsShown >= current.hints.length) return;
      const box = document.createElement("div");
      box.className = "hint-box";
      box.innerHTML = `<span class="hnum">Hint ${hintsShown + 1}:</span>${current.hints[hintsShown]}`;
      els.hintArea.appendChild(box);
      hintsShown++;
      updateHintBtn();
    }

    /* ---------- answering ---------- */
    function submitTyped() {
      if (state !== "asking") return;
      const result = check(els.input.value, current.accept);
      if (result === "empty") {
        els.input.classList.remove("shake");
        void els.input.offsetWidth;
        els.input.classList.add("shake");
        els.input.focus();
        return;
      }
      const correct = result === "correct" || (result === "accent" && !prefs.strictAccents);
      let msg = "";
      if (result === "accent") {
        msg = prefs.strictAccents
          ? "So close! Just the accents (or ñ) are off."
          : "Correct, but check the accents.";
      }
      els.input.disabled = true;
      $("#checkBtn").disabled = true;
      els.input.className = correct ? "correct" : "wrong";
      finish(correct, { message: msg, typed: els.input.value, allowOverride: !correct });
    }
    function pickChoice(btn) {
      if (state !== "asking") return;
      const correct = btn.dataset.value === current.answer;
      els.choiceZone.querySelectorAll("button").forEach(b => {
        b.disabled = true;
        if (b.dataset.value === current.answer) b.classList.add("is-correct");
      });
      if (!correct) btn.classList.add("is-wrong");
      finish(correct, {});
    }
    function giveUp() {
      if (state !== "asking") return;
      if (prefs.mode === "flash") {
        stopTimer();
        state = "assessing";
        showAnswerBox(null, {});
        els.ask.hidden = true;
        els.assess.hidden = false;
        els.rightBtn.focus();
        afterReveal();
        return;
      }
      if (!els.choiceZone.hidden) {
        els.choiceZone.querySelectorAll("button").forEach(b => {
          b.disabled = true;
          if (b.dataset.value === current.answer) b.classList.add("is-correct");
        });
      } else {
        els.input.disabled = true;
        $("#checkBtn").disabled = true;
      }
      finish(false, { gaveUp: true });
    }

    function showAnswerBox(correct, opts) {
      const div = document.createElement("div");
      if (correct === null) {
        div.className = "feedback neutral";
        div.innerHTML = `<span class="flbl">Answer:</span><span class="ans">${esc(current.answer)}</span>`;
      } else if (correct) {
        div.className = "feedback good";
        div.innerHTML = `<span class="flbl">${randChoice(["¡Correcto!", "¡Muy bien!", "¡Excelente!", "¡Eso es!", "¡Perfecto!"])}</span>` +
          (opts.message ? `${esc(opts.message)} ` : "") +
          `<span class="ans">${esc(current.answer)}</span>`;
      } else {
        div.className = "feedback bad";
        const lead = opts.gaveUp ? "The answer:" : (opts.message ? "Almost." : "Not quite.");
        div.innerHTML = `<span class="flbl">${lead}</span>` +
          (opts.message ? `${esc(opts.message)} ` : "") +
          (opts.typed ? `You wrote <i>${esc(opts.typed)}</i>. ` : "") +
          `${opts.gaveUp ? "" : "Answer: "}<span class="ans">${esc(current.answer)}</span>`;
      }
      if (current.note) div.innerHTML += `<span class="note">${current.note}</span>`;
      els.feedback.innerHTML = "";
      els.feedback.appendChild(div);
      els.speakBtn.disabled = !(current.sayAnswer || current.say);
    }
    function afterReveal() {
      if (prefs.autoSpeak) speak(current.sayAnswer || current.say);
    }

    function record(correct, delta) {
      // delta: +1 normal record; used again by override to flip a miss to a hit
      const t = stats.topics[currentKey] || [0, 0];
      if (delta === "override") {
        stats.correct++;
        t[1]++;
        stats.streak = (stats._prevStreak || 0) + 1;
        if (stats.streak > stats.best) stats.best = stats.streak;
      } else {
        stats.seen++;
        t[0]++;
        stats.time += elapsed;
        stats.timed++;
        stats._prevStreak = stats.streak;
        if (correct) {
          stats.correct++;
          t[1]++;
          stats.streak++;
          if (stats.streak > stats.best) stats.best = stats.streak;
        } else {
          stats.streak = 0;
        }
      }
      stats.topics[currentKey] = t;
      persist();
      updateStats();
    }

    function finish(correct, opts) {
      stopTimer();
      state = "done";
      record(correct);
      if (!correct) reviewQueue.push({ problem: current, key: currentKey, due: counter + randInt(3, 6) });
      showAnswerBox(correct, opts);
      els.ask.hidden = true;
      els.assess.hidden = true;
      els.done.hidden = false;
      els.overrideBtn.hidden = !opts.allowOverride;
      els.nextBtn.focus({ preventScroll: true });
      updateStats();
      afterReveal();
    }

    function selfAssess(correct) {
      if (state !== "assessing") return;
      state = "done";
      record(correct);
      if (!correct) reviewQueue.push({ problem: current, key: currentKey, due: counter + randInt(3, 6) });
      newProblem();
    }

    function override() {
      if (state !== "done") return;
      record(true, "override");
      // remove the review entry we just added
      const i = reviewQueue.findIndex(r => r.problem === current);
      if (i >= 0) reviewQueue.splice(i, 1);
      els.overrideBtn.hidden = true;
      const fb = els.feedback.querySelector(".feedback");
      if (fb) { fb.className = "feedback good"; fb.querySelector(".flbl").textContent = "Counted as correct."; }
      els.input.className = "correct";
      updateStats();
      els.nextBtn.focus();
    }

    /* ---------- wiring ---------- */
    els.typeForm.addEventListener("submit", e => { e.preventDefault(); submitTyped(); });
    els.hintBtn.addEventListener("click", showHint);
    els.answerBtn.addEventListener("click", giveUp);
    els.skipBtn.addEventListener("click", () => { stopTimer(); newProblem(); });
    els.rightBtn.addEventListener("click", () => selfAssess(true));
    els.wrongBtn.addEventListener("click", () => selfAssess(false));
    els.nextBtn.addEventListener("click", newProblem);
    els.overrideBtn.addEventListener("click", override);
    els.speakBtn.addEventListener("click", () => {
      speak(state === "asking" ? current.say : (current.sayAnswer || current.say));
    });

    document.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target.tagName || "").toLowerCase();
      const typing = tag === "input" && e.target.type === "text";
      if (typing) return; // the form handles Enter
      if (tag === "summary" || (tag === "input" && e.target.type === "checkbox")) return;
      const k = e.key.toLowerCase();
      if (k === "enter" && state === "done" && tag !== "button") { e.preventDefault(); newProblem(); return; }
      if (state === "asking") {
        if (k === "h") { e.preventDefault(); showHint(); }
        else if (k === "a") { e.preventDefault(); giveUp(); }
        else if (k === "s") { e.preventDefault(); stopTimer(); newProblem(); }
        else if (/^[1-9]$/.test(k) && !els.choiceZone.hidden) {
          const b = els.choiceZone.querySelectorAll("button")[Number(k) - 1];
          if (b) { e.preventDefault(); pickChoice(b); }
        }
      } else if (state === "assessing") {
        if (k === "y" || k === "1") selfAssess(true);
        else if (k === "n" || k === "2") selfAssess(false);
      } else if (state === "done" && (k === "n" || k === "arrowright")) {
        newProblem();
      }
      if (k === "p" && !els.speakBtn.disabled) els.speakBtn.click();
    });
    // Enter inside the input after the answer is shown -> next
    els.input.addEventListener("keydown", e => {
      if (e.key === "Enter" && state === "done") { e.preventDefault(); newProblem(); }
    });

    updateStats();
    newProblem();
  }

  window.Drill = { init, vocab, conj, mask, randInt, randChoice, shuffle, sample, choicesFrom, esc, formTable, expand, check, norm, speak };
})();
