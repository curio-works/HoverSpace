/* HoverSpace – SolarSpace: Følg Jorda & live månefaser (window.HoverSolarEarthFollow)
   Selvforsynt modul med raycast-klikk på Jorda, mørk glassmorfisme-dialog,
   skjult farkost i låst modus, automatisk topp-oversikt over Jorda/Månen og
   venstrestilt live månefase-infoboks. */
(function () {
  "use strict";

  const FOLLOW_HEIGHT = 16.0;      // usynlig farkost-anker over Jorda (trygg avstand når låsen slippes)
  const EARTH_HIT_MULT = 1.42;     // raus klikk-sone rundt jordkloden
  const GRACE_TIME = 0.65;         // sekunder rett etter lås før bevegelse kan slippe låsen
  const RELEASE_HOLD_TIME = 0.45;  // sekunder sammenhengende styreinput for å slippe låsen

  let initialized = false;
  let activeWorldId = "default";
  let cameraRef = null;
  let domElementRef = null;
  let craftGroupRef = null;
  let isPausedFn = () => false;
  let playSoundFn = () => {};
  let showToastFn = () => {};

  let dialogOpen = false;
  let locked = false;
  let glideActive = false;
  let camTransitionInitialized = false;
  let graceTimer = 0;
  let releaseHoldTimer = 0;
  let pointerHoveringEarth = false;

  let downX = 0;
  let downY = 0;
  let pointerDownValid = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const toEarthVec = new THREE.Vector3();
  const lastEarthPos = new THREE.Vector3();
  const targetCraftPos = new THREE.Vector3();

  // Egen kameratilstand for myk topp-oversikt uten lag langs jordbanen
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3();
  const camDesiredPos = new THREE.Vector3();
  const camDesiredLook = new THREE.Vector3();

  // Beregnet fri skjermflate (til høyre for kortet, klar av HUD-paneler)
  let lastLayoutKey = "";
  const viewportBox = {
    freeCenterX: window.innerWidth * 0.55,
    freeCenterY: window.innerHeight * 0.5,
    freeWidthPx: window.innerWidth * 0.65,
    freeHeightPx: window.innerHeight * 0.85
  };

  // DOM-elementer (selvforsynt stil slik at style.css forblir låst)
  let dialogBackdropEl = null;
  let liveCardEl = null;
  let liveSvgEl = null;
  let liveNameEl = null;
  let livePctEl = null;
  let liveBarFillEl = null;
  let liveReleaseWrapEl = null;
  let liveReleaseFillEl = null;
  let lastRenderedPhaseKey = "";

  function getSolarWorld() {
    return (window.HoverWorlds && window.HoverWorlds.solar) || null;
  }

  function getEarthInfo() {
    const solar = getSolarWorld();
    if (!solar || typeof solar.getEarthFollowInfo !== "function") return null;
    return solar.getEarthFollowInfo();
  }

  function setSolarCardSuppressed(suppressed) {
    const solar = getSolarWorld();
    if (solar && typeof solar.setExternalFollowActive === "function") {
      solar.setExternalFollowActive(Boolean(suppressed));
    }
  }

  function setCraftHidden(hidden) {
    if (!craftGroupRef) return;
    if (hidden) {
      craftGroupRef.visible = false;
    } else {
      const camMode = window.HoverCamera && typeof window.HoverCamera.getMode === "function"
        ? window.HoverCamera.getMode()
        : "chase";
      if (camMode !== "cockpit") {
        craftGroupRef.visible = true;
      }
    }
  }

  function getVisibleRect(el) {
    if (!el || el.classList.contains("hidden")) return null;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return null;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return r;
  }

  /* -------------------------------------------------------------
     Adaptiv venstre-plassering av live-kortet + fri sone for Jorda
     ------------------------------------------------------------- */
  function syncCardAndViewportLayout(force) {
    if (!liveCardEl) return;

    const tlRect = getVisibleRect(document.getElementById("hud-tl"));
    const mbRect = getVisibleRect(document.getElementById("hud-mb"));
    const trRect = getVisibleRect(document.getElementById("hud-tr"));
    const mapRect = getVisibleRect(document.getElementById("hud-map"));

    const key = [
      window.innerWidth,
      window.innerHeight,
      tlRect ? Math.round(tlRect.right) : 0,
      mbRect ? Math.round(mbRect.top) : 0,
      trRect ? Math.round(trRect.left) : 0,
      mapRect ? Math.round(mapRect.bottom) : 0
    ].join("|");

    if (!force && key === lastLayoutKey) return;
    lastLayoutKey = key;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = liveCardEl.offsetWidth || 264;
    const cardH = liveCardEl.offsetHeight || 204;

    // Legg kortet på venstre side: rett ved siden av #hud-tl i vanlig modus, helt til venstre i fullskjerm
    let cardLeft = tlRect ? Math.round(tlRect.right + 14) : 22;
    if (cardLeft + cardW > vw - 16) {
      cardLeft = Math.max(14, vw - cardW - 16);
    }

    let cardTop;
    if (mbRect) {
      // Plasser pent over micro:bit-vateret på venstre side
      const maxTop = Math.max(18, Math.round(mbRect.top - cardH - 16));
      cardTop = Math.max(18, Math.min(Math.round((mbRect.top - cardH) * 0.52), maxTop));
    } else {
      cardTop = Math.max(18, Math.round((vh - cardH) * 0.5));
    }

    liveCardEl.style.left = `${cardLeft}px`;
    liveCardEl.style.top = `${cardTop}px`;

    // Beregn fri skjermflate for Jorda + hele månebanen (til høyre for kortet, under evt. kart)
    let freeLeft = cardLeft + cardW + 20;
    let freeRight = trRect ? (trRect.left - 18) : (vw - 22);

    if (freeRight - freeLeft < 240) {
      // Fallback på svært små vinduer
      freeLeft = tlRect ? tlRect.right + 12 : 16;
      freeRight = trRect ? trRect.left - 12 : vw - 16;
    }

    let freeTop = 22;
    if (mapRect && mapRect.right > freeLeft && mapRect.left < freeRight) {
      freeTop = Math.min(vh * 0.34, mapRect.bottom + 14);
    }
    const freeBottom = vh - 20;

    viewportBox.freeCenterX = (freeLeft + freeRight) * 0.5;
    viewportBox.freeCenterY = (freeTop + freeBottom) * 0.5;
    viewportBox.freeWidthPx = Math.max(220, freeRight - freeLeft);
    viewportBox.freeHeightPx = Math.max(220, freeBottom - freeTop);
  }

  function computeTopCameraTarget(info, camera) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const aspect = camera.aspect || (vw / vh);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad((camera.fov || 60) * 0.5));

    const mr = info.moonOrbitRadius || 13.0;
    const orbitSpanRadius = mr + 3.2; // hele månebanen + Månen + luft rundt

    const freeRatioW = Math.min(1, viewportBox.freeWidthPx / vw);
    const freeRatioH = Math.min(1, viewportBox.freeHeightPx / vh);

    const camHVert = orbitSpanRadius / (0.80 * freeRatioH * tanHalfFov);
    const camHHoriz = orbitSpanRadius / (0.84 * freeRatioW * tanHalfFov * aspect);
    const camH = Math.max(26, Math.min(72, Math.max(camHVert, camHHoriz)));

    const visibleHalfH = camH * tanHalfFov;
    const visibleHalfW = visibleHalfH * aspect;

    // Forskyv siktepunktet slik at Jorda og Månen havner midt i den frie flaten til høyre for kortet
    const ndcShiftX = (viewportBox.freeCenterX / vw) * 2 - 1;
    const ndcShiftY = 1 - (viewportBox.freeCenterY / vh) * 2;

    const worldOffsetX = -ndcShiftX * visibleHalfW;
    const worldOffsetZ = ndcShiftY * visibleHalfH;

    const lookX = info.earthPos.x + worldOffsetX;
    const lookY = info.earthPos.y;
    const lookZ = info.earthPos.z + worldOffsetZ;

    // Nesten helt loddrett ovenfra (~3,4° sør-offset for stabil Nord-opp orientering uten å endre camera.up)
    camDesiredLook.set(lookX, lookY, lookZ);
    camDesiredPos.set(lookX, lookY + camH, lookZ + camH * 0.06);
  }

  /* -------------------------------------------------------------
     Selvforsynt mørk glassmorfisme-UI (dialog + venstrestilt kort)
     ------------------------------------------------------------- */
  function ensureDom() {
    if (dialogBackdropEl && liveCardEl) return;

    if (!document.getElementById("solar-earth-follow-styles")) {
      const style = document.createElement("style");
      style.id = "solar-earth-follow-styles";
      style.textContent = `
        #solar-earth-dialog-backdrop {
          position: fixed;
          inset: 0;
          z-index: 45;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(2, 6, 23, 0.36);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.22s ease;
          font-family: "Poppins", system-ui, -apple-system, sans-serif;
        }
        #solar-earth-dialog-backdrop.visible {
          opacity: 1;
          pointer-events: auto;
        }
        .sef-dialog {
          width: min(410px, calc(100vw - 32px));
          padding: 18px 20px 18px;
          border-radius: 18px;
          background: rgba(12, 20, 38, 0.88);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(148, 197, 255, 0.34);
          box-shadow: 0 18px 46px rgba(2, 6, 23, 0.58);
          color: #f1f5f9;
          transform: translateY(8px) scale(0.98);
          transition: transform 0.22s ease;
        }
        #solar-earth-dialog-backdrop.visible .sef-dialog {
          transform: translateY(0) scale(1);
        }
        .sef-dialog-head {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 10px;
        }
        .sef-earth-dot {
          width: 11px;
          height: 11px;
          border-radius: 50%;
          background: #3882d6;
          color: #60a5fa;
          box-shadow: 0 0 11px currentColor;
          flex-shrink: 0;
        }
        .sef-dialog-kicker {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #93c5fd;
        }
        .sef-dialog-question {
          margin: 0 0 8px;
          font-size: 15.5px;
          font-weight: 600;
          line-height: 1.42;
          color: #ffffff;
        }
        .sef-dialog-sub {
          margin: 0 0 16px;
          font-size: 12px;
          line-height: 1.48;
          color: #cbd5e1;
        }
        .sef-dialog-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 9px;
        }
        .sef-btn {
          border-radius: 11px;
          padding: 8px 14px;
          font-family: inherit;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
        }
        .sef-btn:active {
          transform: scale(0.97);
        }
        .sef-btn-cancel {
          background: rgba(148, 163, 184, 0.14);
          border: 1px solid rgba(148, 163, 184, 0.3);
          color: #e2e8f0;
        }
        .sef-btn-cancel:hover {
          background: rgba(148, 163, 184, 0.24);
        }
        .sef-btn-confirm {
          background: linear-gradient(135deg, #0284c7, #2563eb);
          border: 1px solid rgba(125, 211, 252, 0.45);
          color: #ffffff;
          box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
        }
        .sef-btn-confirm:hover {
          background: linear-gradient(135deg, #0ea5e9, #3b82f6);
        }

        #solar-earth-live-card {
          position: fixed;
          left: 22px;
          top: 120px;
          z-index: 26;
          width: min(264px, calc(100vw - 28px));
          padding: 14px 15px 13px;
          border-radius: 16px;
          background: rgba(12, 20, 38, 0.84);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1px solid rgba(148, 197, 255, 0.34);
          box-shadow: 0 14px 38px rgba(2, 6, 23, 0.5);
          color: #f1f5f9;
          font-family: "Poppins", system-ui, -apple-system, sans-serif;
          opacity: 0;
          transform: translateX(-10px);
          pointer-events: none;
          transition: opacity 0.24s ease, transform 0.24s ease;
        }
        #solar-earth-live-card.visible {
          opacity: 1;
          transform: translateX(0);
          pointer-events: auto;
        }
        .sef-live-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 12px;
        }
        .sef-live-title-wrap {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }
        .sef-live-title {
          margin: 0;
          font-size: 13.5px;
          font-weight: 600;
          color: #ffffff;
          white-space: nowrap;
        }
        .sef-btn-release {
          padding: 4px 10px;
          border-radius: 9px;
          font-size: 11px;
          font-weight: 600;
          font-family: inherit;
          background: rgba(239, 68, 68, 0.16);
          border: 1px solid rgba(248, 113, 113, 0.42);
          color: #fecaca;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.16s ease, border-color 0.16s ease;
        }
        .sef-btn-release:hover {
          background: rgba(239, 68, 68, 0.3);
          border-color: rgba(252, 165, 165, 0.65);
          color: #ffffff;
        }
        .sef-live-body {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 10px;
        }
        .sef-live-svg {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border-radius: 50%;
          background: rgba(15, 23, 42, 0.72);
          border: 1px solid rgba(148, 197, 255, 0.24);
        }
        .sef-live-svg svg {
          width: 38px;
          height: 38px;
        }
        .sef-live-meta {
          flex: 1;
          min-width: 0;
        }
        .sef-live-kicker {
          display: block;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #93c5fd;
          margin-bottom: 2px;
        }
        .sef-live-pct {
          display: block;
          font-size: 17px;
          font-weight: 700;
          line-height: 1.15;
          color: #7dd3fc;
          margin-bottom: 2px;
        }
        .sef-live-phase {
          display: block;
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1.28;
          color: #ffffff;
        }
        .sef-bar-track {
          height: 6px;
          border-radius: 999px;
          background: rgba(148, 163, 184, 0.22);
          overflow: hidden;
          margin-bottom: 8px;
        }
        .sef-bar-fill {
          height: 100%;
          width: 50%;
          border-radius: 999px;
          background: linear-gradient(90deg, #38bdf8, #f8fafc);
          transition: width 0.14s linear;
        }
        .sef-live-hint {
          font-size: 10.5px;
          color: #94a3b8;
          line-height: 1.38;
        }
        .sef-release-track {
          margin-top: 7px;
          height: 3px;
          border-radius: 999px;
          background: rgba(248, 113, 113, 0.18);
          overflow: hidden;
          opacity: 0;
          transition: opacity 0.12s ease;
        }
        .sef-release-track.active {
          opacity: 1;
        }
        .sef-release-fill {
          height: 100%;
          width: 0%;
          background: #f87171;
        }
      `;
      document.head.appendChild(style);
    }

    dialogBackdropEl = document.createElement("div");
    dialogBackdropEl.id = "solar-earth-dialog-backdrop";
    dialogBackdropEl.setAttribute("role", "dialog");
    dialogBackdropEl.setAttribute("aria-modal", "true");
    dialogBackdropEl.setAttribute("aria-label", "Følg Jorda");
    dialogBackdropEl.innerHTML = `
      <div class="sef-dialog">
        <div class="sef-dialog-head">
          <span class="sef-earth-dot"></span>
          <span class="sef-dialog-kicker">Jorda • Månefaser</span>
        </div>
        <p class="sef-dialog-question">Vil du følge med jordkloden gjennom rommet for å se månefaser?</p>
        <p class="sef-dialog-sub">Kameraet glir rett ovenfor Jorda og Månen mens farkosten skjules, slik at du ser månefasene krystallklart live.</p>
        <div class="sef-dialog-actions">
          <button id="sef-btn-cancel" class="sef-btn sef-btn-cancel" type="button">Avbryt</button>
          <button id="sef-btn-confirm" class="sef-btn sef-btn-confirm" type="button">Ja, følg Jorda</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialogBackdropEl);

    dialogBackdropEl.addEventListener("click", (e) => {
      if (e.target === dialogBackdropEl) closeDialog();
    });
    dialogBackdropEl.querySelector("#sef-btn-cancel").addEventListener("click", closeDialog);
    dialogBackdropEl.querySelector("#sef-btn-confirm").addEventListener("click", () => {
      closeDialog();
      lockToEarth();
    });

    liveCardEl = document.createElement("aside");
    liveCardEl.id = "solar-earth-live-card";
    liveCardEl.setAttribute("aria-live", "polite");
    liveCardEl.innerHTML = `
      <div class="sef-live-head">
        <div class="sef-live-title-wrap">
          <span class="sef-earth-dot"></span>
          <h3 class="sef-live-title">Følger Jorda</h3>
        </div>
        <button id="sef-btn-release" class="sef-btn-release" type="button">Slipp lås</button>
      </div>
      <div class="sef-live-body">
        <div class="sef-live-svg" id="sef-live-svg"></div>
        <div class="sef-live-meta">
          <span class="sef-live-kicker">Månefase akkurat nå</span>
          <span class="sef-live-pct" id="sef-live-pct">50 % opplyst</span>
          <span class="sef-live-phase" id="sef-live-name">Månefase</span>
        </div>
      </div>
      <div class="sef-bar-track">
        <div class="sef-bar-fill" id="sef-bar-fill"></div>
      </div>
      <div class="sef-live-hint">Sett rett ovenfra • Slipp med knappen, <strong>Esc</strong> eller styring</div>
      <div class="sef-release-track" id="sef-release-track">
        <div class="sef-release-fill" id="sef-release-fill"></div>
      </div>
    `;
    document.body.appendChild(liveCardEl);

    liveSvgEl = liveCardEl.querySelector("#sef-live-svg");
    liveNameEl = liveCardEl.querySelector("#sef-live-name");
    livePctEl = liveCardEl.querySelector("#sef-live-pct");
    liveBarFillEl = liveCardEl.querySelector("#sef-bar-fill");
    liveReleaseWrapEl = liveCardEl.querySelector("#sef-release-track");
    liveReleaseFillEl = liveCardEl.querySelector("#sef-release-fill");

    liveCardEl.querySelector("#sef-btn-release").addEventListener("click", () => {
      unlock("Slapp posisjonslåsen over Jorda – du flyr fritt igjen.");
    });
  }

  function updateLiveCard() {
    if (!locked || !liveCardEl) return;
    const solar = getSolarWorld();
    if (!solar || typeof solar.getMoonPhaseInfo !== "function") return;

    const phase = solar.getMoonPhaseInfo();
    if (!phase) return;

    const svgBucket = Math.round(((phase.phaseRad || 0) * 180) / Math.PI / 2);
    const phaseKey = `${phase.name}|${phase.pct}|${svgBucket}`;
    if (phaseKey !== lastRenderedPhaseKey) {
      lastRenderedPhaseKey = phaseKey;
      if (liveSvgEl) liveSvgEl.innerHTML = phase.svg || "";
      if (liveNameEl) liveNameEl.textContent = phase.name;
      if (livePctEl) livePctEl.textContent = `${phase.pct} % opplyst`;
      if (liveBarFillEl) liveBarFillEl.style.width = `${Math.max(0, Math.min(100, phase.pct))}%`;
    }

    if (liveReleaseWrapEl && liveReleaseFillEl) {
      const ratio = Math.max(0, Math.min(1, releaseHoldTimer / RELEASE_HOLD_TIME));
      liveReleaseWrapEl.classList.toggle("active", ratio > 0.04);
      liveReleaseFillEl.style.width = `${Math.round(ratio * 100)}%`;
    }
  }

  /* -------------------------------------------------------------
     Dialog- og låsstyring
     ------------------------------------------------------------- */
  function openDialog() {
    if (activeWorldId !== "solar" || locked || dialogOpen || isPausedFn()) return;
    ensureDom();
    dialogOpen = true;
    setSolarCardSuppressed(true);
    setCraftHidden(true);
    setHoverCursor(false);
    dialogBackdropEl.classList.add("visible");
    playSoundFn("tick");
  }

  function closeDialog() {
    if (!dialogOpen) return;
    dialogOpen = false;
    if (dialogBackdropEl) dialogBackdropEl.classList.remove("visible");
    if (!locked) {
      setSolarCardSuppressed(false);
      setCraftHidden(false);
    }
  }

  function lockToEarth() {
    const info = getEarthInfo();
    if (!info || activeWorldId !== "solar") return;

    ensureDom();
    dialogOpen = false;
    if (dialogBackdropEl) dialogBackdropEl.classList.remove("visible");

    locked = true;
    glideActive = true;
    camTransitionInitialized = false;
    graceTimer = GRACE_TIME;
    releaseHoldTimer = 0;
    lastRenderedPhaseKey = "";
    lastLayoutKey = "";
    lastEarthPos.copy(info.earthPos);

    setHoverCursor(false);
    setSolarCardSuppressed(true);
    setCraftHidden(true);
    updateLiveCard();
    liveCardEl.classList.add("visible");
    syncCardAndViewportLayout(true);

    playSoundFn("tick");
    showToastFn("Følger Jorda rett ovenfra – studer månefasene live! Slipp med knappen, Esc eller styring.");
  }

  function unlock(toastMessage) {
    const wasActive = locked || dialogOpen;
    dialogOpen = false;
    locked = false;
    glideActive = false;
    camTransitionInitialized = false;
    graceTimer = 0;
    releaseHoldTimer = 0;
    lastRenderedPhaseKey = "";
    lastLayoutKey = "";

    if (dialogBackdropEl) dialogBackdropEl.classList.remove("visible");
    if (liveCardEl) liveCardEl.classList.remove("visible");
    if (liveReleaseWrapEl) liveReleaseWrapEl.classList.remove("active");
    if (liveReleaseFillEl) liveReleaseFillEl.style.width = "0%";
    setSolarCardSuppressed(false);
    setCraftHidden(false);

    if (wasActive && toastMessage) {
      playSoundFn("tick");
      showToastFn(toastMessage);
    }
  }

  /* -------------------------------------------------------------
     Raycast mot Jorda på 3D-lerretet
     ------------------------------------------------------------- */
  function setHoverCursor(isHovering) {
    if (pointerHoveringEarth === isHovering) return;
    pointerHoveringEarth = isHovering;
    if (domElementRef) {
      domElementRef.style.cursor = isHovering ? "pointer" : "";
    }
  }

  function hitsEarthAtClientPos(clientX, clientY) {
    if (!cameraRef || !domElementRef || activeWorldId !== "solar") return false;
    if (locked || dialogOpen || isPausedFn()) return false;

    const info = getEarthInfo();
    if (!info || !info.earthPos) return false;

    const rect = domElementRef.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, cameraRef);

    toEarthVec.subVectors(info.earthPos, raycaster.ray.origin);
    if (toEarthVec.dot(raycaster.ray.direction) <= 0) return false;

    const hitRadius = info.earthRadius * EARTH_HIT_MULT;
    return raycaster.ray.distanceSqToPoint(info.earthPos) <= hitRadius * hitRadius;
  }

  function bindEvents() {
    if (!domElementRef) return;

    domElementRef.addEventListener("pointermove", (e) => {
      if (activeWorldId !== "solar" || locked || dialogOpen || isPausedFn()) {
        setHoverCursor(false);
        return;
      }
      setHoverCursor(hitsEarthAtClientPos(e.clientX, e.clientY));
    });

    domElementRef.addEventListener("pointerleave", () => {
      setHoverCursor(false);
    });

    domElementRef.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || activeWorldId !== "solar" || locked || dialogOpen || isPausedFn()) {
        pointerDownValid = false;
        return;
      }
      pointerDownValid = true;
      downX = e.clientX;
      downY = e.clientY;
    });

    domElementRef.addEventListener("pointerup", (e) => {
      if (!pointerDownValid || e.button !== 0) return;
      pointerDownValid = false;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      if (hitsEarthAtClientPos(e.clientX, e.clientY)) {
        openDialog();
      }
    });

    window.addEventListener("resize", () => {
      if (locked) syncCardAndViewportLayout(true);
    });

    // Fanger Esc / Enter før fullskjerm eller annen tastaturlogikk når dialog/lås er aktiv
    window.addEventListener(
      "keydown",
      (e) => {
        if (dialogOpen) {
          if (e.code === "Escape") {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeDialog();
          } else if (e.code === "Enter" || e.code === "KeyX") {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeDialog();
            lockToEarth();
          }
          return;
        }
        if (locked && e.code === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          unlock("Slapp posisjonslåsen over Jorda – du flyr fritt igjen.");
        }
      },
      true
    );
  }

  /* -------------------------------------------------------------
     Offentlig API for app.js
     ------------------------------------------------------------- */
  window.HoverSolarEarthFollow = {
    init(ctx) {
      if (initialized) return;
      initialized = true;

      cameraRef = ctx.camera || null;
      domElementRef = ctx.domElement || null;
      isPausedFn = typeof ctx.isPaused === "function" ? ctx.isPaused : () => false;
      playSoundFn = typeof ctx.playSound === "function" ? ctx.playSound : () => {};
      showToastFn = typeof ctx.showToast === "function" ? ctx.showToast : () => {};

      ensureDom();
      bindEvents();
    },

    setWorld(worldId) {
      activeWorldId = worldId;
      if (worldId !== "solar") {
        setHoverCursor(false);
        unlock(null);
      }
    },

    isDialogOpen() {
      return dialogOpen;
    },

    isLocked() {
      return locked;
    },

    release(silent) {
      unlock(silent ? null : "Slapp posisjonslåsen over Jorda.");
    },

    stop() {
      unlock(null);
    },

    // Kalles fra app.js i updatePhysics() før vanlig farkostfysikk og kamera
    handlePhysics(dt, state) {
      if (activeWorldId !== "solar") return false;

      if (dialogOpen) {
        const damp = Math.exp(-6.0 * dt);
        state.craftVel.multiplyScalar(damp);
        state.craftPos.addScaledVector(state.craftVel, dt);
        return true;
      }

      if (!locked) return false;

      if (state.isPaused) {
        unlock(null);
        return false;
      }

      if (graceTimer > 0) {
        graceTimer = Math.max(0, graceTimer - dt);
      } else if (!state.clutchActive) {
        const k = state.keys || {};
        const hasKeyMove = Boolean(
          k["ArrowUp"] || k["ArrowDown"] || k["ArrowLeft"] || k["ArrowRight"] ||
          k["KeyW"] || k["KeyA"] || k["KeyS"] || k["KeyD"] ||
          k["Space"] || k["ShiftLeft"] || k["ShiftRight"]
        );
        const mb = state.mb;
        const hasMbMove = Boolean(
          mb && (Math.hypot(mb.tiltX, mb.tiltY) > 0.45 || Math.abs(mb.altInput) > 0.5)
        );

        if (hasKeyMove || hasMbMove) {
          releaseHoldTimer += dt;
          if (releaseHoldTimer >= RELEASE_HOLD_TIME) {
            unlock("Slapp posisjonslåsen over Jorda – du flyr fritt igjen.");
            return false;
          }
        } else {
          releaseHoldTimer = Math.max(0, releaseHoldTimer - dt * 2.6);
        }
      }

      const info = getEarthInfo();
      if (!info) return true;

      state.craftVel.set(0, 0, 0);
      targetCraftPos.set(info.earthPos.x, info.earthPos.y + FOLLOW_HEIGHT, info.earthPos.z);

      if (glideActive) {
        const blend = 1 - Math.exp(-5.5 * dt);
        state.craftPos.lerp(targetCraftPos, blend);
        if (state.craftPos.distanceTo(targetCraftPos) < 0.08) {
          state.craftPos.copy(targetCraftPos);
          glideActive = false;
        }
      } else {
        state.craftPos.copy(targetCraftPos);
      }

      lastEarthPos.copy(info.earthPos);
      return true;
    },

    // Kalles fra app.js ETTER updateCamera() og updateObjectives()
    update(dt, state) {
      if (state && state.craftGroup) {
        craftGroupRef = state.craftGroup;
      }
      if (activeWorldId !== "solar") return;
      if (state.isPaused) {
        if (dialogOpen) closeDialog();
        if (locked) unlock(null);
        return;
      }
      if (dialogOpen || locked) {
        // Skjul micro:bit-farkosten umiddelbart så den ikke svever over Jorda
        if (state.craftGroup) {
          state.craftGroup.visible = false;
        }
      }
      if (!locked) return;

      const info = getEarthInfo();
      if (!info) return;

      // Følg jordbanens forflytning i denne ruten med null etterslep
      const dx = info.earthPos.x - lastEarthPos.x;
      const dy = info.earthPos.y - lastEarthPos.y;
      const dz = info.earthPos.z - lastEarthPos.z;
      lastEarthPos.copy(info.earthPos);

      if (dx !== 0 || dy !== 0 || dz !== 0) {
        if (glideActive) {
          state.craftPos.x += dx;
          state.craftPos.y += dy;
          state.craftPos.z += dz;
        } else {
          state.craftPos.set(info.earthPos.x, info.earthPos.y + FOLLOW_HEIGHT, info.earthPos.z);
        }
        if (camTransitionInitialized) {
          camCurrentPos.x += dx;
          camCurrentPos.y += dy;
          camCurrentPos.z += dz;
          camCurrentLook.x += dx;
          camCurrentLook.y += dy;
          camCurrentLook.z += dz;
        }
      }

      syncCardAndViewportLayout(false);

      // Styr kameraet automatisk mykt rett ovenfor Jorda og månebanen
      if (state.camera) {
        computeTopCameraTarget(info, state.camera);
        if (!camTransitionInitialized) {
          camCurrentPos.copy(state.camera.position);
          camCurrentLook.copy(info.earthPos);
          camTransitionInitialized = true;
        }
        const blend = 1 - Math.exp(-4.6 * dt);
        camCurrentPos.lerp(camDesiredPos, blend);
        camCurrentLook.lerp(camDesiredLook, blend);

        state.camera.position.copy(camCurrentPos);
        state.camera.lookAt(camCurrentLook);
      }

      updateLiveCard();
    }
  };
})();