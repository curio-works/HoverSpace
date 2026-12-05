/* HoverSpace – Pedagogisk spørsmålsmodul (Lærermodal med 1-2-3-flyt, Sveveboble) */
(function () {
  "use strict";

  const DEMO_QUESTIONS = [
    {
      type: "mc3",
      question: "Hvorfor svever astronauter om bord på Den internasjonale romstasjonen (ISS)?",
      options: [
        "Fordi de er i konstant fritt fall rundt jorden",
        "Fordi det ikke finnes tyngdekraft utenfor atmosfæren",
        "Fordi romstasjonen har egne antigravitasjonsmotorer"
      ],
      correctIndex: 0,
      explanation: "Tyngdekraften er nesten like sterk der oppe, men ISS faller rundt jorden i samme fart som den svinger."
    },
    {
      type: "mc3",
      question: "Hvilken kraft bremser en svevefarkost når du slipper gassen i jordens atmosfære?",
      options: ["Magnetisme", "Luftmotstand", "Sentrifugalkraft"],
      correctIndex: 1,
      explanation: "Luftmolekylene presser mot farkosten og gjør bevegelsesenergi om til varme."
    },
    {
      type: "mc3",
      question: "Hvilken gass utgjør omtrent 78 % av luften vi puster inn på jorden?",
      options: ["Oksygen", "Karbondioksid", "Nitrogen"],
      correctIndex: 2,
      explanation: "Atmosfæren består av ca. 78 % nitrogen, 21 % oksygen og 1 % andre gasser."
    },
    {
      type: "mc3",
      question: "Hva måler akselerometeret inne i en BBC micro:bit når du holder den helt stille?",
      options: ["Retningen til tyngdekraften", "Lufttrykket i rommet", "Avstanden til gulvet"],
      correctIndex: 0,
      explanation: "Akselerometeret kjenner hvilken vei tyngdekraften drar, og kan derfor fungere som et digitalt vater."
    },
    {
      type: "yn",
      question: "Påstand: Lydbølger kan bevege seg gjennom tomt verdensrom (vakuum).",
      options: ["Ja", "Nei"],
      correctIndex: 1,
      explanation: "Lyd trenger et medium som luft, vann eller faste stoffer for å forplante seg."
    },
    {
      type: "yn",
      question: "Påstand: En rakett fungerer i verdensrommet på grunn av Newtons 3. lov (kraft og motkraft).",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Når raketten skyter gass bakover, får den en like stor kraft som skyver den fremover."
    },
    {
      type: "yn",
      question: "Påstand: Vann koker ved lavere temperatur på toppen av et høyt fjell enn ved havnivå.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Lavere lufttrykk i høyden gjør at vannmolekylene lettere går over til damp."
    },
    {
      type: "yn",
      question: "Påstand: Månen lyser fordi den produserer sitt eget lys slik som solen.",
      options: ["Ja", "Nei"],
      correctIndex: 1,
      explanation: "Månen reflekterer kun sollyset som treffer overflaten."
    },
    {
      type: "yn",
      question: "Påstand: I vakuum faller en fjær og en hammer like fort mot bakken.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Uten luftmotstand gir tyngdekraften alle gjenstander lik akselerasjon."
    },
    {
      type: "yn",
      question: "Påstand: Solen er den nærmeste stjernen til jorden.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Solen ligger bare omtrent 8 lysminutter unna oss."
    }
  ];

  let callbacks = {};
  let draftQuestions = [];
  let activeQuestions = [];
  let answerLog = [];
  let activeBubble = null;
  let promptCopied = false;
  let autoParseTimer = null;

  const $ = (id) => document.getElementById(id);

  function init(cbs) {
    callbacks = cbs || {};
    bindModalEvents();
    bindBubbleEvents();
    bindSummaryEvents();
    renderPreview();
  }

  function bindModalEvents() {
    $("btn-open-quiz").addEventListener("click", openModal);
    $("btn-modal-close").addEventListener("click", closeModal);

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.tab;
        $("tab-gemini").classList.toggle("hidden", tab !== "gemini");
        $("tab-manual").classList.toggle("hidden", tab !== "manual");
      });
    });

    // Steg 1: Kopier ferdig bestilling
    $("btn-copy-prompt").addEventListener("click", handleCopyPrompt);
    $("btn-toggle-raw").addEventListener("click", toggleRawPromptBox);

    // Nullstill kopieringsstatus hvis brukeren endrer tekst eller innstillinger
    ["gem-text", "gem-count", "gem-type", "gem-grade"].forEach((id) => {
      $(id).addEventListener("input", () => {
        if (promptCopied) resetStepFlowState();
      });
      $(id).addEventListener("change", () => {
        if (promptCopied) resetStepFlowState();
      });
    });

    // Steg 2: Åpne Gemini – kopier automatisk i bakgrunnen hvis brukeren glemte Steg 1
    $("btn-open-gemini").addEventListener("click", (e) => {
      hideModalError();
      const sourceText = $("gem-text").value.trim();
      if (!sourceText) {
        e.preventDefault();
        showModalError("Lim inn en fagtekst i Steg 1 først.");
        return;
      }
      if (!promptCopied) {
        const prompt = buildGeminiPrompt();
        if (prompt && copyTextSync(prompt)) {
          $("raw-prompt-box").value = prompt;
          markStep1Done();
        }
      }
    });

    // Steg 3: Automatisk innlesing når JSON limes inn
    const jsonField = $("gem-json");
    jsonField.addEventListener("paste", () => {
      setTimeout(() => {
        parseAndSet(jsonField.value, true, false);
      }, 30);
    });
    jsonField.addEventListener("input", () => {
      clearTimeout(autoParseTimer);
      autoParseTimer = setTimeout(() => {
        const val = jsonField.value.trim();
        if (val.includes("[") && val.includes("]")) {
          parseAndSet(val, true, true);
        }
      }, 350);
    });

    $("btn-parse-json").addEventListener("click", () => parseAndSet(jsonField.value, true, false));
    $("btn-parse-manual").addEventListener("click", () => parseAndSet($("manual-input").value, false, false));

    $("btn-load-demo").addEventListener("click", () => {
      hideModalError();
      draftQuestions = DEMO_QUESTIONS.map((q) => ({ ...q, options: [...q.options] }));
      renderPreview();
      $("parse-status").textContent = "✓ Demosett lastet inn (4 fyrtårn + 6 ringer).";
      if (callbacks.playSound) callbacks.playSound("tick");
    });

    $("btn-clear-q").addEventListener("click", () => {
      draftQuestions = [];
      hideModalError();
      $("parse-status").textContent = "";
      renderPreview();
    });

    $("btn-apply-quiz").addEventListener("click", applyToWorld);
  }

  function bindBubbleEvents() {
    $("qb-confirm").addEventListener("click", confirmOrCloseBubble);
  }

  function bindSummaryEvents() {
    $("btn-sum-close").addEventListener("click", () => {
      $("summary-overlay").classList.add("hidden");
    });
    $("btn-sum-restart").addEventListener("click", () => {
      $("summary-overlay").classList.add("hidden");
      answerLog = [];
      if (callbacks.onRestartRound) callbacks.onRestartRound();
    });
  }

  function openModal() {
    hideModalError();
    $("parse-status").textContent = "";
    resetStepFlowState();
    draftQuestions = activeQuestions.map((q) => ({ ...q, options: [...q.options] }));
    renderPreview();
    $("teacher-modal").classList.remove("hidden");
  }

  function closeModal() {
    $("teacher-modal").classList.add("hidden");
  }

  function isModalOpen() {
    return !$("teacher-modal").classList.contains("hidden");
  }

  function isQuizActive() {
    return activeBubble !== null;
  }

  function showModalError(msg) {
    const el = $("modal-error");
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function hideModalError() {
    $("modal-error").classList.add("hidden");
  }

  function buildGeminiPrompt() {
    const sourceText = $("gem-text").value.trim();
    if (!sourceText) {
      showModalError("Lim inn en fagtekst i Steg 1 først.");
      return null;
    }

    const count = parseInt($("gem-count").value, 10) || 10;
    const mode = $("gem-type").value;
    const grade = $("gem-grade").value.trim();

    let typeInstruction = "";
    if (mode === "mc3") {
      typeInstruction = `Lag ${count} flervalgsspørsmål med nøyaktig 3 korte svaralternativer (type: "mc3").`;
    } else if (mode === "yn") {
      typeInstruction = `Lag ${count} korte Ja/Nei-påstander med alternativene ["Ja", "Nei"] (type: "yn").`;
    } else {
      const mcCount = Math.min(4, Math.ceil(count * 0.4));
      const ynCount = Math.max(0, count - mcCount);
      typeInstruction = `Lag en blanding på totalt ${count} spørsmål: ${mcCount} flervalgsspørsmål med 3 korte alternativer (type: "mc3") og ${ynCount} korte Ja/Nei-påstander med ["Ja", "Nei"] (type: "yn").`;
    }

    const gradeLine = grade
      ? `Tilpass språk og vanskelighetsgrad til ${grade}.`
      : "Bruk klart, engasjerende norsk skolespråk.";

    const fence = "`".repeat(3);

    return [
      "Lag quiz-spørsmål på norsk basert KUN på fagteksten nederst.",
      typeInstruction,
      gradeLine,
      "Hold både spørsmål og svaralternativer korte og tydelige så de passer på en spillskjerm.",
      `VIKTIG FORMAT: Svar KUN med én JSON-kodeblokk (start med ${fence}json på egen linje og avslutt med ${fence}) uten annen tekst før eller etter, slik at brukeren får en Kopier-knapp oppe i høyre hjørne. Bruk nøyaktig denne strukturen:`,
      `${fence}json`,
      "[",
      "  {",
      '    "type": "mc3",',
      '    "question": "Kort spørsmål?",',
      '    "options": ["Svar A", "Svar B", "Svar C"],',
      '    "correctIndex": 0,',
      '    "explanation": "Kort 1-setnings forklaring."',
      "  }",
      "]",
      fence,
      "",
      "FAGTEKST:",
      sourceText
    ].join("\n");
  }

  /* Synkron kopiering som fungerer stabilt lokalt (file://) til tross for user-select: none på body */
  function copyTextSync(text) {
    const host = $("teacher-modal") || document.body;
    const tmp = document.createElement("textarea");
    tmp.value = text;
    tmp.style.position = "fixed";
    tmp.style.top = "0";
    tmp.style.left = "0";
    tmp.style.width = "1px";
    tmp.style.height = "1px";
    tmp.style.opacity = "0";
    tmp.style.userSelect = "text";
    tmp.style.webkitUserSelect = "text";
    host.appendChild(tmp);

    tmp.focus();
    tmp.select();
    tmp.setSelectionRange(0, text.length);

    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      ok = false;
    }

    host.removeChild(tmp);
    return ok;
  }

  function resetStepFlowState() {
    promptCopied = false;

    const btn1 = $("btn-copy-prompt");
    btn1.textContent = "1. Kopier ferdig bestilling";
    btn1.classList.remove("btn-accent");
    btn1.classList.add("btn-primary");

    const btn2 = $("btn-open-gemini");
    btn2.classList.remove("btn-primary");
    btn2.classList.add("btn-soft");

    $("copy-status").textContent = "";
  }

  function markStep1Done() {
    promptCopied = true;

    const btn1 = $("btn-copy-prompt");
    btn1.textContent = "✓ 1. Kopiert!";
    btn1.classList.remove("btn-primary");
    btn1.classList.add("btn-accent");

    const btn2 = $("btn-open-gemini");
    btn2.classList.remove("btn-soft");
    btn2.classList.add("btn-primary");

    $("copy-status").textContent = "✓ Klar! Klikk «2. Åpne Gemini ↗», trykk Ctrl+V og Enter.";

    if (callbacks.playSound) callbacks.playSound("tick");
  }

  function handleCopyPrompt() {
    hideModalError();
    const prompt = buildGeminiPrompt();
    if (!prompt) return;

    $("raw-prompt-box").value = prompt;

    if (copyTextSync(prompt)) {
      markStep1Done();
      return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(prompt).then(
        () => markStep1Done(),
        () => showManualCopyFallback()
      );
    } else {
      showManualCopyFallback();
    }
  }

  function showManualCopyFallback() {
    $("raw-prompt-wrap").classList.remove("hidden");
    const box = $("raw-prompt-box");
    box.focus();
    box.select();
    $("copy-status").textContent = "Automatisk kopiering ble blokkert – trykk Ctrl+C i boksen over, og åpne Gemini.";
  }

  function toggleRawPromptBox() {
    hideModalError();
    const wrap = $("raw-prompt-wrap");
    const willShow = wrap.classList.contains("hidden");
    if (willShow) {
      const prompt = buildGeminiPrompt();
      if (!prompt) return;
      $("raw-prompt-box").value = prompt;
      wrap.classList.remove("hidden");
      $("btn-toggle-raw").textContent = "Skjul tekst";
      $("raw-prompt-box").focus();
      $("raw-prompt-box").select();
    } else {
      wrap.classList.add("hidden");
      $("btn-toggle-raw").textContent = "Vis ferdig tekst";
    }
  }

  function parseAndSet(raw, replaceAll, silentOnFailure) {
    if (!silentOnFailure) hideModalError();
    const trimmed = raw.trim();
    if (!trimmed) {
      if (!silentOnFailure) showModalError("Tekstfeltet er tomt.");
      return;
    }

    let parsed = tryParseJSON(trimmed);
    if (!parsed) {
      parsed = tryParsePipeLines(trimmed);
    }

    if (!parsed || parsed.length === 0) {
      if (!silentOnFailure) {
        showModalError("Fant ingen gyldige spørsmål. Sjekk at hele JSON-svaret fra Gemini ble med (fra [ til ]).");
      }
      return;
    }

    hideModalError();
    const combined = replaceAll ? parsed : draftQuestions.concat(parsed);
    draftQuestions = combined.slice(0, 10);
    renderPreview();
    $("parse-status").textContent = `✓ Leste inn ${draftQuestions.length} spørsmål! Sjekk listen til høyre.`;
    if (callbacks.playSound) callbacks.playSound("tick");
  }

  function tryParseJSON(text) {
    const cleaned = text.replace(/`{3}json/gi, "").replace(/`{3}/g, "").trim();

    try {
      const direct = JSON.parse(cleaned);
      if (Array.isArray(direct)) {
        return direct.map(normalizeQuestion).filter(Boolean);
      }
      if (direct && typeof direct === "object") {
        const arrProp = Object.values(direct).find((v) => Array.isArray(v));
        if (arrProp) return arrProp.map(normalizeQuestion).filter(Boolean);
      }
    } catch (e) {
      // Fall videre til uttrekk mellom første [ og siste ]
    }

    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start === -1 || end === -1 || end <= start) return null;

    try {
      const arr = JSON.parse(cleaned.slice(start, end + 1));
      if (!Array.isArray(arr)) return null;
      return arr.map(normalizeQuestion).filter(Boolean);
    } catch (e) {
      return null;
    }
  }

  function tryParsePipeLines(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    for (const line of lines) {
      if (!line.includes("|")) continue;
      const parts = line.split("|").map((p) => p.trim()).filter(Boolean);
      if (parts.length < 3) continue;
      const question = parts[0];
      const rawOpts = parts.slice(1, 4);
      let correctIndex = 0;
      const options = rawOpts.map((opt, idx) => {
        if (opt.endsWith("*")) {
          correctIndex = idx;
          return opt.slice(0, -1).trim();
        }
        return opt;
      });
      const type = options.length === 2 ? "yn" : "mc3";
      out.push({ type, question, options, correctIndex, explanation: "" });
    }
    return out;
  }

  function normalizeQuestion(item) {
    if (!item || typeof item.question !== "string" || !Array.isArray(item.options)) return null;
    const options = item.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 3);
    if (options.length < 2) return null;
    let idx = Number(item.correctIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) idx = 0;
    const type = item.type === "yn" || options.length === 2 ? "yn" : "mc3";
    return {
      type,
      question: item.question.trim(),
      options,
      correctIndex: idx,
      explanation: typeof item.explanation === "string" ? item.explanation.trim() : ""
    };
  }

  /* Smart fordeling: 3-valg på fyrtårn (0..3), Ja/Nei på ringer (0..5), med smart overløp */
  function distributeQuestions(list) {
    const beacons = [null, null, null, null];
    const rings = [null, null, null, null, null, null];
    const limited = list.slice(0, 10);

    if (limited.length <= 4) {
      limited.forEach((q, i) => { beacons[i] = q; });
      return { beacons, rings, totalQuestions: limited.length };
    }

    const mc3 = limited.filter((q) => q.type !== "yn");
    const yn = limited.filter((q) => q.type === "yn");
    const overflow = [];

    let bIdx = 0;
    for (const q of mc3) {
      if (bIdx < 4) beacons[bIdx++] = q;
      else overflow.push(q);
    }

    let rIdx = 0;
    for (const q of yn) {
      if (rIdx < 6) rings[rIdx++] = q;
      else overflow.push(q);
    }

    for (const q of overflow) {
      if (bIdx < 4) beacons[bIdx++] = q;
      else if (rIdx < 6) rings[rIdx++] = q;
    }

    return { beacons, rings, totalQuestions: limited.length };
  }

  function renderPreview() {
    $("preview-count").textContent = String(draftQuestions.length);
    const container = $("preview-list");
    container.innerHTML = "";

    if (draftQuestions.length === 0) {
      container.innerHTML =
        '<div class="empty-preview">Ingen spørsmål lastet inn ennå. Prøv demosettet eller følg steg 1–3 til venstre.</div>';
      return;
    }

    const dist = distributeQuestions(draftQuestions);
    const items = [];
    dist.beacons.forEach((q, i) => {
      if (q) items.push({ q, slotLabel: `Fyrtårn ${i + 1}`, isRing: false });
    });
    dist.rings.forEach((q, i) => {
      if (q) items.push({ q, slotLabel: `Ring ${i + 1}`, isRing: true });
    });

    items.forEach(({ q, slotLabel, isRing }) => {
      const origIndex = draftQuestions.indexOf(q);
      const card = document.createElement("div");
      card.className = "pv-item";

      const optsHtml = q.options
        .map((opt, idx) =>
          idx === q.correctIndex
            ? `<span class="pv-ans">✓ ${escapeHtml(opt)}</span>`
            : `<span>• ${escapeHtml(opt)}</span>`
        )
        .join("");

      card.innerHTML = `
        <div class="pv-top">
          <span class="pv-slot ${isRing ? "ring" : ""}">${slotLabel} • ${q.type === "yn" ? "Ja/Nei" : "3 valg"}</span>
          <button class="btn-text" data-del="${origIndex}" title="Fjern">✕</button>
        </div>
        <div class="pv-q">${escapeHtml(q.question)}</div>
        <div class="pv-opts">${optsHtml}</div>
      `;

      card.querySelector("[data-del]").addEventListener("click", () => {
        draftQuestions.splice(origIndex, 1);
        renderPreview();
      });

      container.appendChild(card);
    });
  }

  function applyToWorld() {
    activeQuestions = draftQuestions.map((q) => ({ ...q, options: [...q.options] }));
    answerLog = [];

    const badge = $("quiz-badge");
    badge.textContent = String(activeQuestions.length);
    badge.classList.toggle("hidden", activeQuestions.length === 0);

    const assignments = distributeQuestions(activeQuestions);
    closeModal();

    if (callbacks.onQuestionsApplied) {
      callbacks.onQuestionsApplied(assignments);
    }
  }

  /* Sveveboble-quiz */
  function openBubbleQuiz(targetType, targetIndex, question) {
    activeBubble = {
      targetType,
      targetIndex,
      question,
      selectedIndex: 0,
      locked: false
    };

    $("qb-tag").textContent =
      targetType === "beacon"
        ? `Fyrtårn ${targetIndex + 1} • ${question.type === "yn" ? "Ja/Nei" : "3 valg"}`
        : `Ring ${targetIndex + 1} • ${question.type === "yn" ? "Ja/Nei" : "3 valg"}`;

    $("qb-question").textContent = question.question;
    $("qb-feedback").classList.add("hidden");
    $("qb-confirm").textContent = "Bekreft svar (X)";
    $("qb-hint").innerHTML = "<kbd>↑</kbd>/<kbd>↓</kbd> velg &nbsp;•&nbsp; <kbd>X</kbd> bekreft";

    renderBubbleOptions();
    $("quiz-bubble").classList.remove("hidden");

    if (callbacks.onQuizOpen) callbacks.onQuizOpen();
  }

  function renderBubbleOptions() {
    if (!activeBubble) return;
    const wrap = $("qb-options");
    wrap.innerHTML = "";
    const letters = ["A", "B", "C"];

    activeBubble.question.options.forEach((optText, idx) => {
      const btn = document.createElement("div");
      btn.className = "qb-opt";
      if (!activeBubble.locked && idx === activeBubble.selectedIndex) {
        btn.classList.add("selected");
      }
      if (activeBubble.locked) {
        if (idx === activeBubble.question.correctIndex) btn.classList.add("correct");
        else if (idx === activeBubble.selectedIndex) btn.classList.add("wrong");
      }

      btn.innerHTML = `<span class="qb-opt-idx">${letters[idx] || idx + 1}</span><span>${escapeHtml(optText)}</span>`;
      btn.addEventListener("click", () => {
        if (activeBubble.locked) return;
        activeBubble.selectedIndex = idx;
        renderBubbleOptions();
        if (callbacks.playSound) callbacks.playSound("tick");
      });
      wrap.appendChild(btn);
    });
  }

  function confirmOrCloseBubble() {
    if (!activeBubble) return;

    if (!activeBubble.locked) {
      activeBubble.locked = true;
      const isCorrect = activeBubble.selectedIndex === activeBubble.question.correctIndex;
      const correctText = activeBubble.question.options[activeBubble.question.correctIndex];

      answerLog.push({
        question: activeBubble.question.question,
        correct: isCorrect,
        correctText
      });

      const fb = $("qb-feedback");
      fb.classList.remove("hidden", "ok", "bad");
      fb.classList.add(isCorrect ? "ok" : "bad");
      const extra = activeBubble.question.explanation ? ` ${activeBubble.question.explanation}` : "";
      fb.textContent = isCorrect
        ? `Riktig!${extra}`
        : `Ikke helt – riktig svar er «${correctText}».${extra}`;

      $("qb-confirm").textContent = "Fortsett å sveve (X)";
      $("qb-hint").innerHTML = "Trykk <kbd>X</kbd> for å lukke sveveboblen";
      renderBubbleOptions();

      if (callbacks.playSound) callbacks.playSound(isCorrect ? "correct" : "wrong");
      return;
    }

    const done = activeBubble;
    activeBubble = null;
    $("quiz-bubble").classList.add("hidden");

    if (callbacks.onQuizClose) {
      callbacks.onQuizClose({
        targetType: done.targetType,
        targetIndex: done.targetIndex,
        correct: done.selectedIndex === done.question.correctIndex,
        question: done.question
      });
    }
  }

  function handleKeyDown(code) {
    if (!activeBubble) return false;

    if (!activeBubble.locked) {
      const len = activeBubble.question.options.length;
      if (code === "ArrowUp") {
        activeBubble.selectedIndex = (activeBubble.selectedIndex - 1 + len) % len;
        renderBubbleOptions();
        if (callbacks.playSound) callbacks.playSound("tick");
        return true;
      }
      if (code === "ArrowDown") {
        activeBubble.selectedIndex = (activeBubble.selectedIndex + 1) % len;
        renderBubbleOptions();
        if (callbacks.playSound) callbacks.playSound("tick");
        return true;
      }
    }

    if (code === "KeyX" || code === "Enter") {
      confirmOrCloseBubble();
      return true;
    }
    return false;
  }

  function showSummary(stats) {
    const hasQuiz = stats.totalQuestions > 0;
    const correctCount = answerLog.filter((a) => a.correct).length;

    $("sum-score").textContent = hasQuiz
      ? `${correctCount} av ${stats.totalQuestions} riktige!`
      : "Alle fyrtårn og ringer fullført!";

    $("sum-detail").textContent = `Fyrtårn: ${stats.beaconsDone}/4 • Ringer: ${stats.ringsDone}/6`;

    const listEl = $("sum-list");
    listEl.innerHTML = "";
    answerLog.forEach((entry, i) => {
      const row = document.createElement("div");
      row.className = "sum-item";
      row.innerHTML = `
        <span>${i + 1}. ${escapeHtml(entry.question)}</span>
        <span class="${entry.correct ? "sum-ok" : "sum-bad"}">${entry.correct ? "✓ Riktig" : "✕ Feil"}</span>
      `;
      listEl.appendChild(row);
    });

    $("summary-overlay").classList.remove("hidden");
  }

  function resetProgress() {
    answerLog = [];
    activeBubble = null;
    $("quiz-bubble").classList.add("hidden");
    $("summary-overlay").classList.add("hidden");
  }

  function getQuestionCount() {
    return activeQuestions.length;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.HoverQuiz = {
    init,
    openModal,
    closeModal,
    isModalOpen,
    isQuizActive,
    openBubbleQuiz,
    handleKeyDown,
    showSummary,
    resetProgress,
    getQuestionCount
  };
})();