/* HoverSpace – Differensiert trinnvelger (window.HoverGradeMode)
   Tilpasser tilgjengelige verdener, lærerbrytere, språknivå i SolarSpace-minikurs
   og klassetrinn-feltet i Gemini-modalen for 3.–4. trinn, 5.–7. trinn (standard) og 8.–10. trinn.
   Støtter direktelenke via ?trinn=3-4, ?trinn=5-7 eller ?trinn=8-10. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const GRADE_CONFIGS = {
    "3-4": {
      id: "3-4",
      label: "3.–4. trinn",
      startWorld: "default",
      defaultWorldLabel: "SkyHolms",
      allowSensory: true,
      showIslandLife: true,
      showChristmas: true,
      showSolarPhenomena: false,
      showSolarGalaxies: false,
      showEarthTectonics: false,
      showEarthMagneto: false,
      lessonFilter: (def) => Boolean(def && typeof def.order === "number" && def.order >= 1 && def.order <= 4),
      toast: "3.–4. trinn aktiv: alle 4 verdener, enkel meny og 4 konkrete minikurs i SolarSpace."
    },
    "5-7": {
      id: "5-7",
      label: "5.–7. trinn",
      startWorld: "solar",
      defaultWorldLabel: "SkyHolms",
      allowSensory: true,
      showIslandLife: true,
      showChristmas: false,
      showSolarPhenomena: true,
      showSolarGalaxies: true,
      showEarthTectonics: true,
      showEarthMagneto: true,
      lessonFilter: null,
      toast: "5.–7. trinn aktiv: alle 4 verdener, alle 10 minikurs og alle 4 jordlag tilgjengelige."
    },
    "8-10": {
      id: "8-10",
      label: "8.–10. trinn",
      startWorld: "solar",
      defaultWorldLabel: "Quiz-arena",
      allowSensory: false,
      showIslandLife: false,
      showChristmas: false,
      showSolarPhenomena: true,
      showSolarGalaxies: true,
      showEarthTectonics: true,
      showEarthMagneto: true,
      lessonFilter: null,
      toast: "8.–10. trinn aktiv: rent realfagsoppsett med SolarSpace, EarthSpace og nøytral Quiz-arena."
    }
  };

  const AUTO_GRADE_LABELS = Object.keys(GRADE_CONFIGS).map((k) => GRADE_CONFIGS[k].label);

  let initialized = false;
  let hostCtx = {};
  let currentGrade = "5-7";
  let galaxiesDisabledByGrade = false;
  const listeners = [];

  function parseGradeFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const raw = (params.get("trinn") || params.get("grade") || "").trim().toLowerCase();
      if (!raw) return null;
      if (raw === "3-4" || raw === "3–4" || raw === "34" || raw === "barneskole" || raw === "smaskole") {
        return "3-4";
      }
      if (raw === "5-7" || raw === "5–7" || raw === "57" || raw === "mellomtrinn") {
        return "5-7";
      }
      if (raw === "8-10" || raw === "8–10" || raw === "810" || raw === "ungdom" || raw === "ungdomsskole" || raw === "ungdomstrinn") {
        return "8-10";
      }
    } catch (_) {}
    return null;
  }

  function setBlockHidden(controlId, hidden) {
    const el = $(controlId);
    if (!el) return;
    const block = el.closest(".mode-block");
    if (block) block.classList.toggle("hidden", Boolean(hidden));
  }

  function syncButtons() {
    const btn34 = $("btn-grade-34");
    const btn57 = $("btn-grade-57");
    const btn810 = $("btn-grade-810");
    if (btn34) btn34.classList.toggle("active", currentGrade === "3-4");
    if (btn57) btn57.classList.toggle("active", currentGrade === "5-7");
    if (btn810) btn810.classList.toggle("active", currentGrade === "8-10");
  }

  function syncLessonCountLabel() {
    const countEl = $("solar-lessons-count");
    if (!countEl) return;
    const lessons = window.HoverSolarLessons;
    const count = lessons && typeof lessons.getVisibleCount === "function"
      ? lessons.getVisibleCount()
      : (currentGrade === "3-4" ? 4 : 10);
    countEl.textContent = `${count} temaer`;
  }

  function syncGeminiGradeInput(cfg) {
    const input = $("gem-grade");
    if (!input || !cfg) return;
    const cur = (input.value || "").trim();
    if (!cur || AUTO_GRADE_LABELS.indexOf(cur) !== -1) {
      input.value = cfg.label;
    }
  }

  function notifyListeners(gradeId) {
    for (let i = 0; i < listeners.length; i++) {
      try {
        listeners[i](gradeId);
      } catch (_) {}
    }
  }

  function applyVisibilityAndState(cfg, isInitial) {
    // 1. Verdensvelger: etikett og synlighet
    const btnDefault = $("btn-world-default");
    const btnSensory = $("btn-world-sensory");
    if (btnDefault) {
      btnDefault.textContent = cfg.defaultWorldLabel;
      btnDefault.style.gridColumn = cfg.allowSensory ? "" : "1 / -1";
    }
    if (btnSensory) {
      btnSensory.classList.toggle("hidden", !cfg.allowSensory);
    }

    // 2. SkyHolms-innstillinger (Liv på øyene og Jul)
    setBlockHidden("btn-life-off", !cfg.showIslandLife);
    setBlockHidden("btn-christmas-off", !cfg.showChristmas);

    if (!cfg.showChristmas && window.HoverIslandChristmas && typeof window.HoverIslandChristmas.setEnabled === "function") {
      window.HoverIslandChristmas.setEnabled(false);
    }

    if (typeof hostCtx.setIslandLife === "function") {
      if (!cfg.showIslandLife) {
        hostCtx.setIslandLife("off", true, true);
      } else if (cfg.id === "5-7") {
        // På 5.–7. trinn starter Liv på øyene avslått som standard, men er valgbar
        hostCtx.setIslandLife("off", true, true);
      } else if (cfg.id === "3-4") {
        const curLife = typeof hostCtx.getIslandLife === "function" ? hostCtx.getIslandLife() : "off";
        if (curLife === "off") {
          hostCtx.setIslandLife("medium", true, true);
        }
      }
    }

    // 3. SolarSpace-innstillinger (Meteorer/kometer, Galakser, Minikurs-filter og språknivå)
    setBlockHidden("btn-solar-phenomena-off", !cfg.showSolarPhenomena);
    setBlockHidden("btn-solar-galaxies-off", !cfg.showSolarGalaxies);

    if (!cfg.showSolarPhenomena && window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.setEnabled === "function") {
      window.HoverSolarPhenomena.setEnabled(false);
    }

    if (window.HoverSolarGalaxies && typeof window.HoverSolarGalaxies.setEnabled === "function") {
      if (!cfg.showSolarGalaxies) {
        const wasOn = typeof window.HoverSolarGalaxies.isEnabled === "function"
          ? window.HoverSolarGalaxies.isEnabled()
          : true;
        if (wasOn) galaxiesDisabledByGrade = true;
        window.HoverSolarGalaxies.setEnabled(false);
      } else if (galaxiesDisabledByGrade) {
        window.HoverSolarGalaxies.setEnabled(true);
        galaxiesDisabledByGrade = false;
      }
    }

    if (window.HoverSolarLessons) {
      if (typeof window.HoverSolarLessons.setLessonFilter === "function") {
        window.HoverSolarLessons.setLessonFilter(cfg.lessonFilter);
      }
      if (typeof window.HoverSolarLessons.refreshLanguage === "function") {
        window.HoverSolarLessons.refreshLanguage();
      }
    }
    syncLessonCountLabel();

    // 4. EarthSpace-innstillinger (Platetektonikk og Magnetfelt & nordlys)
    setBlockHidden("btn-earth-tectonics-off", !cfg.showEarthTectonics);
    setBlockHidden("btn-earth-magneto-off", !cfg.showEarthMagneto);

    const earth = window.HoverWorlds && window.HoverWorlds.earth;
    if (earth && typeof earth.setLayerEnabled === "function") {
      if (!cfg.showEarthTectonics) earth.setLayerEnabled("tectonics", false);
      if (!cfg.showEarthMagneto) earth.setLayerEnabled("magnetosphere", false);
    }

    // 5. Automatisk klassetrinn-forslag i Gemini-quizmodalen
    syncGeminiGradeInput(cfg);

    // 6. Trygt verdensbytte dersom aktiv verden ikke er synlig på valgt trinn
    if (!isInitial && !cfg.allowSensory && typeof hostCtx.getWorldId === "function" && typeof hostCtx.setWorld === "function") {
      if (hostCtx.getWorldId() === "sensory") {
        hostCtx.setWorld(cfg.startWorld, true);
      }
    }

    if (typeof hostCtx.syncControls === "function") {
      hostCtx.syncControls();
    }

    notifyListeners(cfg.id);
  }

  function setGrade(gradeId, silent, isInitial) {
    const cfg = GRADE_CONFIGS[gradeId];
    if (!cfg) return;
    const changed = currentGrade !== cfg.id;
    currentGrade = cfg.id;

    syncButtons();
    applyVisibilityAndState(cfg, Boolean(isInitial));

    if (changed && !silent) {
      if (typeof hostCtx.playSound === "function") hostCtx.playSound("tick");
      if (typeof hostCtx.showToast === "function") hostCtx.showToast(cfg.toast);
    }
  }

  function bindButtons() {
    const bind = (id, gradeId) => {
      const btn = $(id);
      if (!btn) return;
      btn.addEventListener("click", () => {
        setGrade(gradeId, false, false);
        btn.blur();
      });
    };
    bind("btn-grade-34", "3-4");
    bind("btn-grade-57", "5-7");
    bind("btn-grade-810", "8-10");
  }

  window.HoverGradeMode = {
    init(ctx) {
      if (initialized) return currentGrade;
      initialized = true;
      hostCtx = ctx || {};
      bindButtons();

      // Starter alltid på 5.–7. trinn med mindre ?trinn= er angitt i URL-en
      const initialGrade = parseGradeFromUrl() || "5-7";
      currentGrade = initialGrade;
      setGrade(initialGrade, true, true);
      return currentGrade;
    },

    setGrade(gradeId, silent) {
      setGrade(gradeId, Boolean(silent), false);
    },

    getGrade() {
      return currentGrade;
    },

    getLabel() {
      const cfg = GRADE_CONFIGS[currentGrade] || GRADE_CONFIGS["5-7"];
      return cfg.label;
    },

    getInitialWorld() {
      const cfg = GRADE_CONFIGS[currentGrade] || GRADE_CONFIGS["5-7"];
      return cfg.startWorld;
    },

    getDefaultWorldLabel() {
      const cfg = GRADE_CONFIGS[currentGrade] || GRADE_CONFIGS["5-7"];
      return cfg.defaultWorldLabel;
    },

    isWorldAllowed(worldId) {
      const cfg = GRADE_CONFIGS[currentGrade] || GRADE_CONFIGS["5-7"];
      if (worldId === "sensory" && !cfg.allowSensory) return false;
      return true;
    },

    onChange(fn) {
      if (typeof fn === "function" && listeners.indexOf(fn) === -1) {
        listeners.push(fn);
      }
    },

    refresh() {
      syncButtons();
      syncLessonCountLabel();
      if (window.HoverSolarLessons && typeof window.HoverSolarLessons.refreshLanguage === "function") {
        window.HoverSolarLessons.refreshLanguage();
      }
    }
  };
})();