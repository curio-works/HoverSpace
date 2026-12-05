/* HoverSpace – Kameramodul (Følge, Oversikt, Cockpit, minikurs-sentrering & fugleperspektiv, automatisk høyde-tilt, muse-scroll og micro:bit V2 touch-logo) */
(function (global) {
  "use strict";

  const MODES = ["chase", "overview", "cockpit"];
  const MODE_LABELS = {
    chase:    "Kamera: Følge (C)",
    overview: "Kamera: Oversikt (C)",
    cockpit:  "Kamera: Cockpit (C)"
  };

  // Vinkelgrenser i grader (negativ = ser nedover, positiv = ser oppover)
  const MIN_PITCH_DEG = -78;
  const MAX_PITCH_DEG = 38;
  const COCKPIT_MIN_PITCH_DEG = -62;
  const COCKPIT_MAX_PITCH_DEG = 48;

  const BASE_BACK = 16.5;
  const BASE_UP = 6.5;
  const BASE_RADIUS = Math.hypot(BASE_BACK, BASE_UP);
  const BASE_ELEV = Math.atan2(BASE_UP, BASE_BACK);

  const SOLAR_ECLIPTIC_Y = 32;
  const OVERVIEW_MIN_ZOOM = 0.62;
  const OVERVIEW_MAX_ZOOM_DEFAULT = 1.65;
  const OVERVIEW_MAX_ZOOM_SOLAR = 22.0;

  let mode = "chase";
  let currentWorldId = "default";
  let manualActive = false;
  let manualPitchDeg = 0;
  let currentPitchDeg = 0;

  let overviewZoom = 1.0;
  let smoothOverviewZoom = 1.0;

  // Tilstand for minikurs i SolarSpace (skjult romskip + låst sikt mot midten av modellen)
  let lessonZoom = 1.0;
  let smoothLessonZoom = 1.0;
  let wasLessonActive = false;
  let snapNextFrame = false;

  // Tilstand for micro:bit V2 touch-logo («kamera-clutch»)
  let clutchActive = false;
  let clutchMoved = false;
  let clutchStartManual = false;

  // Koblinger fra app.js
  let domElement = null;
  let isPausedFn = () => false;
  let playSoundFn = () => {};
  let showToastFn = () => {};
  let initialized = false;

  const desiredCamPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const smoothLookTarget = new THREE.Vector3();
  let hasLookTarget = false;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function isLessonActive() {
    return Boolean(
      global.HoverSolarLessons &&
      typeof global.HoverSolarLessons.isActive === "function" &&
      global.HoverSolarLessons.isActive()
    );
  }

  function getOverviewMaxZoom() {
    return currentWorldId === "solar" ? OVERVIEW_MAX_ZOOM_SOLAR : OVERVIEW_MAX_ZOOM_DEFAULT;
  }

  // Automatisk, verdens-tilpasset høyde-tilt i Følge-modus (kun når manuell vinkel ikke er låst)
  function getAutoPitchDeg(worldId, altitude) {
    if (worldId === "solar") {
      // Planetene ligger i y = 32 m – hold helt vannrett gjennom planetplanet, tilt ned over 41 m
      return -56 * smoothstep(41, 64, altitude);
    }
    if (worldId === "sensory") {
      // Hold helt vannrett under vann (< 24 m) og blant fargeskyene, tilt ned høyt oppe
      return -44 * smoothstep(38, 64, altitude);
    }
    // SkyHolms (øyer i 9–29 m)
    return -48 * smoothstep(36, 64, altitude);
  }

  function getPitchBounds() {
    if (mode === "cockpit") {
      return { min: COCKPIT_MIN_PITCH_DEG, max: COCKPIT_MAX_PITCH_DEG };
    }
    return { min: MIN_PITCH_DEG, max: MAX_PITCH_DEG };
  }

  function formatAngleLabel(deg) {
    const rounded = Math.round(deg);
    if (Math.abs(rounded) < 3) return "Vannrett";
    return rounded < 0 ? `${Math.abs(rounded)}° ned` : `${rounded}° opp`;
  }

  function snapToLesson() {
    lessonZoom = 1.0;
    smoothLessonZoom = 1.0;
    snapNextFrame = true;
    hasLookTarget = false;
  }

  function resetTilt(silent) {
    if (isLessonActive()) {
      const hadZoom = Math.abs(lessonZoom - 1.0) > 0.04;
      lessonZoom = 1.0;
      if (hadZoom && !silent) {
        playSoundFn("tick");
        showToastFn("Minikurs-zoom nullstilt.");
      }
      return;
    }

    const hadManual = manualActive || Math.abs(manualPitchDeg) > 1 || Math.abs(overviewZoom - 1) > 0.04;
    manualActive = false;
    manualPitchDeg = 0;
    overviewZoom = 1.0;

    if (hadManual && !silent) {
      playSoundFn("tick");
      showToastFn(
        mode === "overview"
          ? "Oversiktskamera nullstilt."
          : "Kamera glir tilbake til vannrett."
      );
    }
  }

  function handleWheel(e) {
    if (isPausedFn()) return;
    e.preventDefault();

    const dir = Math.sign(e.deltaY);
    if (dir === 0) return;

    // Skaler trinn mykt slik at både klikkhjul og styreflate føles jevne
    const stepFactor = clamp(Math.abs(e.deltaY) / 100, 0.35, 1.5);

    if (isLessonActive()) {
      lessonZoom = clamp(lessonZoom + dir * 0.1 * stepFactor, 0.45, 2.2);
      return;
    }

    if (mode === "overview") {
      // I Oversikt justerer scroll kamerahøyden (zoom ut/inn)
      if (currentWorldId === "solar") {
        // Eksponentiell zoom i SolarSpace slik at man når hele solsystemet jevnt og raskt
        overviewZoom = clamp(
          overviewZoom * Math.pow(1.18, dir * stepFactor),
          OVERVIEW_MIN_ZOOM,
          OVERVIEW_MAX_ZOOM_SOLAR
        );
      } else {
        overviewZoom = clamp(
          overviewZoom + dir * 0.09 * stepFactor,
          OVERVIEW_MIN_ZOOM,
          OVERVIEW_MAX_ZOOM_DEFAULT
        );
      }
      return;
    }

    // Følge & Cockpit: skyv bort/ned (deltaY < 0) = se nedover, rull mot deg (deltaY > 0) = se oppover
    if (!manualActive) {
      manualPitchDeg = currentPitchDeg;
      manualActive = true;
    }

    const bounds = getPitchBounds();
    manualPitchDeg = clamp(manualPitchDeg + dir * 5.0 * stepFactor, bounds.min, bounds.max);

    // Smett rent inn i 0° når man ruller helt tilbake til vannrett
    if (Math.abs(manualPitchDeg) < 2.2) {
      manualPitchDeg = 0;
      manualActive = false;
    }
  }

  function handleDblClick() {
    if (isPausedFn()) return;
    resetTilt(false);
  }

  function handleAuxClick(e) {
    if (e.button === 1 && !isPausedFn()) {
      e.preventDefault();
      resetTilt(false);
    }
  }

  function init(opts) {
    if (initialized) return;
    opts = opts || {};
    domElement = opts.domElement || null;
    if (typeof opts.isPaused === "function") isPausedFn = opts.isPaused;
    if (typeof opts.playSound === "function") playSoundFn = opts.playSound;
    if (typeof opts.showToast === "function") showToastFn = opts.showToast;

    if (domElement) {
      domElement.addEventListener("wheel", handleWheel, { passive: false });
      domElement.addEventListener("dblclick", handleDblClick);
      domElement.addEventListener("auxclick", handleAuxClick);
    }
    initialized = true;
  }

  function getMode() {
    return mode;
  }

  function getModeLabel() {
    return MODE_LABELS[mode] || MODE_LABELS.chase;
  }

  function setMode(nextMode, silent) {
    if (MODES.indexOf(nextMode) === -1) return mode;
    mode = nextMode;
    hasLookTarget = false;

    if (!silent) {
      playSoundFn("tick");
      if (isLessonActive()) {
        showToastFn(
          mode === "overview"
            ? "Minikurs i rett-ovenfra fugleperspektiv – bruk musehjulet for å zoome."
            : "Fri vinkel rundt minikurs-modellen – bruk WASD/piltaster eller musehjul."
        );
      } else if (mode === "overview") {
        showToastFn(
          currentWorldId === "solar"
            ? "Oversiktskamera aktivt – rull ut med musehjulet for å se hele solsystemet ovenfra."
            : "Oversiktskamera aktivt – svev over verdenen i fugleperspektiv."
        );
      } else if (mode === "cockpit") {
        showToastFn("Cockpit-kamera aktivt – bruk musehjulet eller logoen for å kikke opp/ned.");
      } else {
        showToastFn("Følgekamera aktivt – stig høyt, bruk musehjulet eller touch-logoen for å vippe blikket.");
      }
    }
    return mode;
  }

  function cycleMode(silent) {
    const nextIdx = (MODES.indexOf(mode) + 1) % MODES.length;
    return setMode(MODES[nextIdx], silent);
  }

  // Oppdater micro:bit V2 touch-logo («kamera-clutch»)
  function updateMicrobitClutch(dt, mbState, paused) {
    const receiving = Boolean(mbState && mbState.receiving);
    const logoDown = receiving && !paused && Boolean(mbState.buttons && mbState.buttons.logo === 1);
    const inLesson = isLessonActive();

    if (!receiving || paused) {
      clutchActive = false;
      clutchMoved = false;
      return {
        clutchActive: false,
        pitchDeg: currentPitchDeg,
        manualActive: manualActive,
        label: inLesson
          ? `Zoom ${Math.round(lessonZoom * 100)} %`
          : formatAngleLabel(currentPitchDeg)
      };
    }

    // Start på berøring
    if (logoDown && !clutchActive) {
      clutchActive = true;
      clutchMoved = false;
      clutchStartManual = manualActive;
    }

    // Holdes inne: tilt fremover (tiltY > 0) = se ned / zoom inn, tilt bakover (tiltY < 0) = se opp / zoom ut
    if (logoDown && clutchActive) {
      const tiltY = mbState.tiltY || 0;
      if (Math.abs(tiltY) > 0.06) {
        clutchMoved = true;

        if (inLesson) {
          lessonZoom = clamp(lessonZoom - tiltY * 1.05 * dt, 0.45, 2.2);
        } else if (mode === "overview") {
          if (currentWorldId === "solar") {
            overviewZoom = clamp(
              overviewZoom * Math.exp(-tiltY * 1.45 * dt),
              OVERVIEW_MIN_ZOOM,
              OVERVIEW_MAX_ZOOM_SOLAR
            );
          } else {
            overviewZoom = clamp(
              overviewZoom - tiltY * 0.95 * dt,
              OVERVIEW_MIN_ZOOM,
              OVERVIEW_MAX_ZOOM_DEFAULT
            );
          }
        } else {
          if (!manualActive) {
            manualPitchDeg = currentPitchDeg;
            manualActive = true;
          }
          const bounds = getPitchBounds();
          manualPitchDeg = clamp(manualPitchDeg - tiltY * 62 * dt, bounds.min, bounds.max);
        }
      }
    }

    // Sluppet: nytt trykk uten vipping => rett opp til vannrett / nullstill zoom; ellers behold ny vinkel
    if (!logoDown && clutchActive) {
      clutchActive = false;

      if (!clutchMoved) {
        if (inLesson) {
          if (Math.abs(lessonZoom - 1.0) > 0.04) {
            resetTilt(false);
          }
        } else if (mode === "overview") {
          if (Math.abs(overviewZoom - 1.0) > 0.04) {
            resetTilt(false);
          }
        } else if (clutchStartManual || Math.abs(manualPitchDeg) > 1.5) {
          resetTilt(false);
        }
      } else if (!inLesson && mode !== "overview") {
        if (Math.abs(manualPitchDeg) < 2.5) {
          manualPitchDeg = 0;
          manualActive = false;
        }
      }
    }

    return {
      clutchActive: clutchActive,
      pitchDeg: currentPitchDeg,
      manualActive: manualActive,
      label: inLesson
        ? `Zoom ${Math.round(lessonZoom * 100)} %`
        : (mode === "overview"
          ? `Zoom ${Math.round(overviewZoom * 100)} %`
          : formatAngleLabel(currentPitchDeg))
    };
  }

  function isClutchActive() {
    return clutchActive;
  }

  function getStatusText() {
    if (!clutchActive) return "";
    if (isLessonActive()) return `Minikurs-zoom: ${Math.round(lessonZoom * 100)} %`;
    if (mode === "overview") return `Kamera-zoom: ${Math.round(overviewZoom * 100)} %`;
    return `Kamera: ${formatAngleLabel(currentPitchDeg)}`;
  }

  function getPitchNorm() {
    if (isLessonActive()) {
      return clamp((1.0 - lessonZoom) / 0.75, -1, 1);
    }
    // Normalisert -1 (maks ned) til +1 (maks opp) for ev. 5x5-visning
    if (currentPitchDeg < 0) return clamp(currentPitchDeg / Math.abs(MIN_PITCH_DEG), -1, 0);
    return clamp(currentPitchDeg / MAX_PITCH_DEG, 0, 1);
  }

  function update(dt, ctx) {
    if (!ctx || !ctx.camera || !ctx.craftPos) return;

    const camera = ctx.camera;
    const craftGroup = ctx.craftGroup;
    const craftPos = ctx.craftPos;
    const craftYaw = ctx.craftYaw || 0;
    const hoverTime = ctx.hoverTime || 0;
    const worldId = ctx.worldId || "default";
    currentWorldId = worldId;

    const maxOverviewZoom = getOverviewMaxZoom();
    if (overviewZoom > maxOverviewZoom) overviewZoom = maxOverviewZoom;

    const pitchBlend = 1 - Math.exp(-7.5 * dt);
    const camBlend = 1 - Math.exp(-6.2 * dt);

    // Minikurs-modus i SolarSpace: skjul romskipet og hold 3D-temaet sentrert i vinduet
    const lessonNow = worldId === "solar" && isLessonActive();
    if (lessonNow !== wasLessonActive) {
      wasLessonActive = lessonNow;
      lessonZoom = 1.0;
      smoothLessonZoom = 1.0;
      hasLookTarget = false;
      if (lessonNow) snapNextFrame = true;
    }

    if (lessonNow) {
      if (craftGroup) craftGroup.visible = false;

      const camCfg = (global.HoverSolarLessons && typeof global.HoverSolarLessons.getCameraConfig === "function")
        ? global.HoverSolarLessons.getCameraConfig()
        : null;
      const center = camCfg && camCfg.center
        ? camCfg.center
        : ((global.HoverSolarLessons && typeof global.HoverSolarLessons.getStageCenter === "function")
          ? global.HoverSolarLessons.getStageCenter()
          : null);
      const cx = center ? center.x : 0;
      const cy = center ? center.y : SOLAR_ECLIPTIC_Y;
      const cz = center ? center.z : 0;
      const liftY = camCfg && typeof camCfg.liftY === "number" ? camCfg.liftY : 0;
      const overviewH = camCfg && typeof camCfg.overviewHeight === "number" ? camCfg.overviewHeight : 54;

      smoothLessonZoom = THREE.MathUtils.lerp(smoothLessonZoom, lessonZoom, pitchBlend);
      lookTarget.set(cx, cy, cz);

      if (mode === "overview") {
        const distY = overviewH * smoothLessonZoom;
        desiredCamPos.set(cx, cy + distY, cz + Math.max(4, distY * 0.12));
      } else {
        let ox = craftPos.x - cx;
        let oy = (craftPos.y + liftY) - cy;
        let oz = craftPos.z - cz;
        let dist = Math.hypot(ox, oy, oz);
        if (dist < 0.001) {
          ox = 0;
          oy = 12 + liftY;
          oz = 34;
          dist = Math.hypot(ox, oy, oz);
        }
        const scaledDist = Math.max(7.5, dist * smoothLessonZoom);
        const factor = scaledDist / dist;
        desiredCamPos.set(cx + ox * factor, cy + oy * factor, cz + oz * factor);
      }

      if (snapNextFrame) {
        camera.position.copy(desiredCamPos);
        smoothLookTarget.copy(lookTarget);
        hasLookTarget = true;
        snapNextFrame = false;
      } else {
        camera.position.lerp(desiredCamPos, camBlend);
        if (!hasLookTarget) {
          smoothLookTarget.copy(lookTarget);
          hasLookTarget = true;
        } else {
          smoothLookTarget.lerp(lookTarget, 1 - Math.exp(-10.0 * dt));
        }
      }
      camera.lookAt(smoothLookTarget);
      return;
    }

    const forwardX = -Math.sin(craftYaw);
    const forwardZ = -Math.cos(craftYaw);
    const bob = Math.sin(hoverTime * 2.4) * 0.18;

    const targetPitch = manualActive
      ? manualPitchDeg
      : (mode === "chase" ? getAutoPitchDeg(worldId, craftPos.y) : 0);

    currentPitchDeg = THREE.MathUtils.lerp(currentPitchDeg, targetPitch, pitchBlend);
    smoothOverviewZoom = THREE.MathUtils.lerp(smoothOverviewZoom, overviewZoom, pitchBlend);

    if (mode === "cockpit") {
      if (craftGroup) craftGroup.visible = false;

      const cPitch = THREE.MathUtils.degToRad(clamp(currentPitchDeg, COCKPIT_MIN_PITCH_DEG, COCKPIT_MAX_PITCH_DEG));
      const camX = craftPos.x + forwardX * 1.3;
      const camY = craftPos.y + 1.0 + bob;
      const camZ = craftPos.z + forwardZ * 1.3;

      camera.position.set(camX, camY, camZ);
      lookTarget.set(
        camX + forwardX * 32 * Math.cos(cPitch),
        camY + 32 * Math.sin(cPitch) - 0.6 * Math.cos(cPitch),
        camZ + forwardZ * 32 * Math.cos(cPitch)
      );
      camera.lookAt(lookTarget);
      smoothLookTarget.copy(lookTarget);
      hasLookTarget = true;
      return;
    }

    if (craftGroup) craftGroup.visible = true;

    if (mode === "overview") {
      // Høyt, stabilt fugleperspektiv (~80° nedover) som skalerer mykt med høyde og zoom
      const baseHeight = worldId === "solar" ? 34 : 28;
      const heightAbove = (baseHeight + Math.max(0, craftPos.y - 10) * 0.48) * smoothOverviewZoom;
      const backDist = heightAbove * 0.17;

      if (worldId === "solar") {
        // Glir mykt fra farkosten og inn over Solen (0, 32, 0) når man zoomer langt ut
        const solarCenterBlend = smoothstep(2.2, 10.0, smoothOverviewZoom);
        const craftCamX = craftPos.x - forwardX * backDist;
        const craftCamZ = craftPos.z - forwardZ * backDist;
        const sunCamZ = heightAbove * 0.14;
        const baseY = THREE.MathUtils.lerp(craftPos.y, SOLAR_ECLIPTIC_Y, solarCenterBlend);

        desiredCamPos.set(
          THREE.MathUtils.lerp(craftCamX, 0, solarCenterBlend),
          baseY + heightAbove,
          THREE.MathUtils.lerp(craftCamZ, sunCamZ, solarCenterBlend)
        );
        lookTarget.set(
          THREE.MathUtils.lerp(craftPos.x + forwardX * 1.8, 0, solarCenterBlend),
          THREE.MathUtils.lerp(craftPos.y, SOLAR_ECLIPTIC_Y, solarCenterBlend),
          THREE.MathUtils.lerp(craftPos.z + forwardZ * 1.8, 0, solarCenterBlend)
        );
      } else {
        desiredCamPos.set(
          craftPos.x - forwardX * backDist,
          craftPos.y + heightAbove,
          craftPos.z - forwardZ * backDist
        );
        lookTarget.set(
          craftPos.x + forwardX * 1.8,
          craftPos.y,
          craftPos.z + forwardZ * 1.8
        );
      }

      camera.position.lerp(desiredCamPos, camBlend);
      if (!hasLookTarget) {
        smoothLookTarget.copy(lookTarget);
        hasLookTarget = true;
      } else {
        smoothLookTarget.lerp(lookTarget, 1 - Math.exp(-9.0 * dt));
      }
      camera.lookAt(smoothLookTarget);
      return;
    }

    // Standard: Følge-modus med myk «kamerakran»-bue opp/ned rundt farkosten
    const pDeg = clamp(currentPitchDeg, MIN_PITCH_DEG, MAX_PITCH_DEG);
    const pRad = THREE.MathUtils.degToRad(pDeg);

    if (pDeg <= 0) {
      const downFrac = Math.abs(pDeg) / Math.abs(MIN_PITCH_DEG);
      const elev = Math.min(THREE.MathUtils.degToRad(83.5), BASE_ELEV + Math.abs(pRad) * 0.86);
      const arm = BASE_RADIUS + downFrac * 14.5;

      desiredCamPos.set(
        craftPos.x - forwardX * (Math.cos(elev) * arm),
        craftPos.y + Math.sin(elev) * arm,
        craftPos.z - forwardZ * (Math.cos(elev) * arm)
      );

      const lookBlend = Math.min(1, Math.abs(pDeg) / 65);
      const lookAhead = THREE.MathUtils.lerp(10.0, 1.4, lookBlend);
      const lookY = THREE.MathUtils.lerp(1.4, -0.4, lookBlend);

      lookTarget.set(
        craftPos.x + forwardX * lookAhead,
        craftPos.y + lookY,
        craftPos.z + forwardZ * lookAhead
      );
    } else {
      const upFrac = pDeg / MAX_PITCH_DEG;
      const elev = Math.max(-0.24, BASE_ELEV - pRad * 0.88);
      const camY = Math.max(1.6, craftPos.y + Math.sin(elev) * BASE_RADIUS);

      desiredCamPos.set(
        craftPos.x - forwardX * (Math.cos(elev) * BASE_RADIUS),
        camY,
        craftPos.z - forwardZ * (Math.cos(elev) * BASE_RADIUS)
      );

      const lookAhead = 10.0 + upFrac * 7.0;
      const lookY = 1.4 + Math.tan(pRad) * 18.5;

      lookTarget.set(
        craftPos.x + forwardX * lookAhead,
        craftPos.y + lookY,
        craftPos.z + forwardZ * lookAhead
      );
    }

    camera.position.lerp(desiredCamPos, camBlend);
    if (!hasLookTarget) {
      smoothLookTarget.copy(lookTarget);
      hasLookTarget = true;
    } else {
      smoothLookTarget.lerp(lookTarget, 1 - Math.exp(-9.5 * dt));
    }
    camera.lookAt(smoothLookTarget);
  }

  function onWorldChange() {
    resetTilt(true);
    lessonZoom = 1.0;
    smoothLessonZoom = 1.0;
    wasLessonActive = false;
    snapNextFrame = false;
    hasLookTarget = false;
  }

  global.HoverCamera = {
    init: init,
    getMode: getMode,
    getModeLabel: getModeLabel,
    setMode: setMode,
    cycleMode: cycleMode,
    resetTilt: resetTilt,
    snapToLesson: snapToLesson,
    updateMicrobitClutch: updateMicrobitClutch,
    isClutchActive: isClutchActive,
    getStatusText: getStatusText,
    getPitchNorm: getPitchNorm,
    update: update,
    onWorldChange: onWorldChange
  };
})(window);