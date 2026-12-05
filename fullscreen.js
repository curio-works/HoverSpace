/* HoverSpace – Fullskjerm og ren visningsmodus (window.HoverFullscreen)
   SkyHolms: beholder kun kartet.
   SensorySpace & SolarSpace: skjuler alle menyer inkl. kart og vater
   (faktakortet i SolarSpace forblir synlig når «Vis fakta» er På). */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  let active = false;
  let enteredNative = false;
  let hideExitTimer = null;
  let hoverOverExit = false;
  let opts = {};

  function getNativeFullscreenEl() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function requestNativeFullscreen() {
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) {
        return el.requestFullscreen();
      }
      if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
        return Promise.resolve();
      }
    } catch (_) {}
    return Promise.reject(new Error("Fullscreen ikke tilgjengelig"));
  }

  function exitNativeFullscreen() {
    if (!getNativeFullscreenEl()) return;
    try {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (_) {}
  }

  function setExitBtnOpacity(visible) {
    const exitBtn = $("btn-exit-fullscreen");
    if (!exitBtn) return;
    exitBtn.style.opacity = visible ? "0.94" : "0";
    exitBtn.style.pointerEvents = visible ? "auto" : "none";
  }

  function clearHideTimer() {
    if (hideExitTimer) {
      clearTimeout(hideExitTimer);
      hideExitTimer = null;
    }
  }

  function revealExitButton() {
    if (!active) return;
    setExitBtnOpacity(true);
    clearHideTimer();
    if (!hoverOverExit) {
      hideExitTimer = setTimeout(() => {
        if (active && !hoverOverExit) {
          setExitBtnOpacity(false);
        }
      }, 2200);
    }
  }

  function applyHudVisibility() {
    const worldId = typeof opts.getWorldId === "function" ? opts.getWorldId() : "default";
    const mapVisible = typeof opts.getMapVisible === "function" ? opts.getMapVisible() : true;
    const vaterVisible = typeof opts.getVaterVisible === "function" ? opts.getVaterVisible() : true;
    const hideMapInFullscreen = worldId === "sensory" || worldId === "solar";

    const hudTl = $("hud-tl");
    const hudTr = $("hud-tr");
    const hudMb = $("hud-mb");
    const hudMap = $("hud-map");
    const btnFs = $("btn-fullscreen");
    const exitBtn = $("btn-exit-fullscreen");

    if (hudTl) hudTl.classList.toggle("hidden", active);
    if (hudTr) hudTr.classList.toggle("hidden", active);
    if (hudMb) hudMb.classList.toggle("hidden", active || !vaterVisible);

    if (hudMap) {
      const hideMap = active ? (hideMapInFullscreen || !mapVisible) : !mapVisible;
      hudMap.classList.toggle("hidden", hideMap);
    }

    if (btnFs) {
      btnFs.textContent = active ? "Avslutt fullskjerm (H)" : "Fullskjerm (H)";
    }

    if (exitBtn) {
      exitBtn.classList.toggle("hidden", !active);
      if (!active) {
        clearHideTimer();
        setExitBtnOpacity(false);
      }
    }
  }

  function enter() {
    if (active) return;
    active = true;
    enteredNative = false;
    applyHudVisibility();
    revealExitButton();

    if (typeof opts.playSound === "function") opts.playSound("tick");

    requestNativeFullscreen()
      .then(() => {
        if (getNativeFullscreenEl()) enteredNative = true;
      })
      .catch(() => {
        enteredNative = false;
      });
  }

  function exit(fromNativeEvent) {
    if (!active) return;
    active = false;
    enteredNative = false;
    clearHideTimer();
    applyHudVisibility();

    if (!fromNativeEvent) {
      exitNativeFullscreen();
    }

    if (typeof opts.playSound === "function") opts.playSound("tick");
    if (typeof opts.showToast === "function") {
      opts.showToast("Fullskjerm avsluttet – alle menyer er synlige.");
    }
  }

  function handleNativeFullscreenChange() {
    const fsEl = getNativeFullscreenEl();
    if (fsEl && active) {
      enteredNative = true;
    } else if (!fsEl && active && enteredNative) {
      exit(true);
    }
  }

  window.HoverFullscreen = {
    init(config) {
      opts = config || {};

      const btnFs = $("btn-fullscreen");
      if (btnFs) {
        btnFs.addEventListener("click", () => {
          this.toggle();
          btnFs.blur();
        });
      }

      const exitBtn = $("btn-exit-fullscreen");
      if (exitBtn) {
        exitBtn.addEventListener("click", () => {
          exit(false);
          exitBtn.blur();
        });
        exitBtn.addEventListener("mouseenter", () => {
          hoverOverExit = true;
          clearHideTimer();
          setExitBtnOpacity(true);
        });
        exitBtn.addEventListener("mouseleave", () => {
          hoverOverExit = false;
          revealExitButton();
        });
      }

      window.addEventListener("mousemove", revealExitButton, { passive: true });
      window.addEventListener("touchstart", revealExitButton, { passive: true });

      document.addEventListener("fullscreenchange", handleNativeFullscreenChange);
      document.addEventListener("webkitfullscreenchange", handleNativeFullscreenChange);

      window.addEventListener("keydown", (e) => {
        if (e.code === "Escape" && active) {
          const modalOpen = typeof opts.isModalOpen === "function" && opts.isModalOpen();
          const quizActive = typeof opts.isQuizActive === "function" && opts.isQuizActive();
          if (!modalOpen && !quizActive) {
            exit(false);
          }
        }
      });

      applyHudVisibility();
    },

    toggle() {
      if (active) exit(false);
      else enter();
    },

    enter,
    exit: () => exit(false),
    isActive: () => active,
    sync: applyHudVisibility
  };
})();