/* HoverSpace – SolarSpace Minikurs-kjerne (window.HoverSolarLessons)
   Styrer lærerpanel, stegvis gjennomgang, avspilling, felles 3D-hjelpere og ren
   minikurs-scene i SolarSpace. Temapakkene (solar-lessons-earth.js og
   solar-lessons-space.js) registrerer sine leksjoner via HoverSolarLessons.register(). */
(function () {
  "use strict";

  const ECLIPTIC_Y = 32;
  const STAGE_ORIGIN = new THREE.Vector3(0, ECLIPTIC_Y, 0);
  const GROUP_ORDER = [
    "Jord, Måne & Sol",
    "Romfart & planlegging",
    "Ekstreme fenomener"
  ];

  const registry = [];
  const registryById = {};
  const builtCache = {};

  let initialized = false;
  let activeWorldId = "default";
  let sceneRef = null;
  let hostCtx = null;

  // 3D-rot for minikurs (kun synlig når et minikurs er aktivt)
  let stageRoot = null;
  let lessonContainer = null;
  let stageAmbient = null;
  let stageDirLight = null;
  let stagePointLight = null;

  // Aktiv tilstand
  let pickerOpen = false;
  let activeLessonDef = null;
  let activeLessonInst = null;
  let currentStepIdx = 0;
  let playing = true;
  let speedMult = 1.0;
  let lessonTime = 0;
  let cardCompact = false;
  let savedCraftState = null;
  let lessonFilterFn = null;

  // DOM-elementer (selvforsynt stil slik at style.css forblir låst)
  let pickerEl = null;
  let cardEl = null;
  let lastReadoutText = "";

  /* -------------------------------------------------------------
     Felles hjelpefunksjoner for temapakkene (lette og gjenbrukbare)
     ------------------------------------------------------------- */
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function finishTexture(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeGlowTexture(innerRgba, midRgba, outerRgba) {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, innerRgba || "rgba(255, 248, 210, 0.96)");
    g.addColorStop(0.35, midRgba || "rgba(255, 184, 48, 0.45)");
    g.addColorStop(0.72, outerRgba || "rgba(255, 130, 30, 0.12)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return finishTexture(c);
  }

  let cachedEarthTex = null;
  function makeEarthAtlasTexture() {
    if (cachedEarthTex) return cachedEarthTex;
    const w = 1024;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");

    const lonToX = (lon) => ((lon + 180) / 360) * w;
    const latToY = (lat) => ((90 - lat) / 180) * h;

    ctx.fillStyle = "#4b8ec4";
    ctx.fillRect(0, 0, w, h);

    // Ekvatorlinje for tydelig geografi i bl.a. Årstider og Tidevann
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, latToY(0));
    ctx.lineTo(w, latToY(0));
    ctx.stroke();

    const mapData = window.HoverEarthMapData;
    if (mapData && Array.isArray(mapData.land)) {
      const traceRings = (rings) => {
        ctx.beginPath();
        for (let r = 0; r < rings.length; r++) {
          const ring = rings[r];
          if (!Array.isArray(ring) || ring.length < 4) continue;
          for (let i = 0; i + 1 < ring.length; i += 2) {
            const x = lonToX(ring[i]);
            const y = latToY(ring[i + 1]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        }
      };

      ctx.fillStyle = "#d9e4c9";
      ctx.strokeStyle = "#5f7460";
      ctx.lineWidth = 1.2;
      ctx.lineJoin = "round";

      for (let i = 0; i < mapData.land.length; i++) {
        traceRings(mapData.land[i]);
        ctx.fill("nonzero");
        ctx.stroke();
      }

      if (Array.isArray(mapData.lakes)) {
        ctx.fillStyle = "#4b8ec4";
        for (let i = 0; i < mapData.lakes.length; i++) {
          const lake = mapData.lakes[i];
          if (!Array.isArray(lake) || lake.length < 4) continue;
          ctx.beginPath();
          for (let k = 0; k + 1 < lake.length; k += 2) {
            const x = lonToX(lake[k]);
            const y = latToY(lake[k + 1]);
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    cachedEarthTex = finishTexture(c);
    return cachedEarthTex;
  }

  function makeCraterTexture(seed, baseHex, darkHex, lightHex, mariaCount) {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext("2d");
    const rng = makeRng(seed || 707);

    ctx.fillStyle = baseHex || "#d4d4ce";
    ctx.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < (mariaCount || 7); i++) {
      ctx.fillStyle = darkHex || "#6b7078";
      ctx.globalAlpha = 0.34 + rng() * 0.22;
      ctx.beginPath();
      ctx.ellipse(
        rng() * c.width,
        16 + rng() * (c.height - 32),
        14 + rng() * 26,
        10 + rng() * 18,
        rng() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    for (let i = 0; i < 65; i++) {
      const x = rng() * c.width;
      const y = 8 + rng() * (c.height - 16);
      const r = 1.5 + rng() * 6;
      ctx.fillStyle = lightHex || "#efefef";
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(x - 0.6, y - 0.6, r + 0.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkHex || "#6b7078";
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return finishTexture(c);
  }

  function makeOrbitRing(radius, colorHex, opacity, segments) {
    const pts = [];
    const segs = segments || 96;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex || 0x93c5fd,
      transparent: true,
      opacity: typeof opacity === "number" ? opacity : 0.35
    });
    return new THREE.LineLoop(geo, mat);
  }

  function makeCurveLine(points, colorHex, opacity, dashed) {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = dashed
      ? new THREE.LineDashedMaterial({
          color: colorHex || 0x38bdf8,
          dashSize: 1.1,
          gapSize: 0.65,
          transparent: true,
          opacity: typeof opacity === "number" ? opacity : 0.8
        })
      : new THREE.LineBasicMaterial({
          color: colorHex || 0x38bdf8,
          transparent: true,
          opacity: typeof opacity === "number" ? opacity : 0.85
        });
    const line = new THREE.Line(geo, mat);
    if (dashed) line.computeLineDistances();
    return line;
  }

  function makeLabelSprite(text, textColor, bgRgba, scaleW) {
    const c = makeCanvas(320, 76);
    const ctx = c.getContext("2d");

    ctx.clearRect(0, 0, c.width, c.height);
    const pad = 10;
    const r = 18;
    ctx.fillStyle = bgRgba || "rgba(12, 20, 38, 0.82)";
    ctx.strokeStyle = "rgba(148, 197, 255, 0.45)";
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(c.width - pad - r, pad);
    ctx.quadraticCurveTo(c.width - pad, pad, c.width - pad, pad + r);
    ctx.lineTo(c.width - pad, c.height - pad - r);
    ctx.quadraticCurveTo(c.width - pad, c.height - pad, c.width - pad - r, c.height - pad);
    ctx.lineTo(pad + r, c.height - pad);
    ctx.quadraticCurveTo(pad, c.height - pad, pad, c.height - pad - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor || "#f8fafc";
    ctx.font = "600 26px Poppins, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, c.width / 2, c.height / 2 + 1);

    const tex = finishTexture(c);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const w = scaleW || 8.5;
    sp.scale.set(w, w * (c.height / c.width), 1);
    return sp;
  }

  function makeSunVisual(radius) {
    const group = new THREE.Group();
    const r = radius || 5.0;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 28, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd15c })
    );
    group.add(mesh);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture("rgba(255, 250, 214, 0.96)", "rgba(255, 190, 58, 0.52)", "rgba(255, 120, 20, 0.14)"),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    }));
    glow.scale.set(r * 4.2, r * 4.2, 1);
    group.add(glow);
    return group;
  }

  function makeSpacecraftMarker(scale) {
    const g = new THREE.Group();
    const s = scale || 1.0;

    // Hvit romkapsel / sonde
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.55 * s, 1.55 * s, 8),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc, emissive: 0x334155, emissiveIntensity: 0.45 })
    );
    body.rotation.x = Math.PI / 2;
    g.add(body);

    // Blå solcellepaneler
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(2.6 * s, 0.08 * s, 0.55 * s),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 })
    );
    wing.position.z = -0.25 * s;
    g.add(wing);

    // Liten varm motor-glød bak
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture("rgba(186, 230, 253, 0.95)", "rgba(56, 189, 248, 0.5)", "rgba(56, 189, 248, 0)"),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    }));
    glow.position.z = -0.95 * s;
    glow.scale.set(1.8 * s, 1.8 * s, 1);
    g.add(glow);

    return g;
  }

  const sharedHelpers = {
    ECLIPTIC_Y,
    makeRng,
    makeCanvas,
    finishTexture,
    makeGlowTexture,
    makeEarthAtlasTexture,
    makeCraterTexture,
    makeOrbitRing,
    makeCurveLine,
    makeLabelSprite,
    makeSunVisual,
    makeSpacecraftMarker
  };

  /* -------------------------------------------------------------
     3D-bakgrunn og lys for ren minikurs-scene
     ------------------------------------------------------------- */
  function buildStageRoot() {
    stageRoot = new THREE.Group();
    stageRoot.visible = false;

    // Lett stjernebakgrunn (1 Points-kall, 700 stjerner)
    const rng = makeRng(31415);
    const count = 700;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const rad = 420 + rng() * 340;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      pos[i * 3] = rad * s * Math.cos(theta);
      pos[i * 3 + 1] = ECLIPTIC_Y + rad * u;
      pos[i * 3 + 2] = rad * s * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2ecff,
      size: 2.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    stageRoot.add(new THREE.Points(starGeo, starMat));

    stageAmbient = new THREE.AmbientLight(0x334155, 0.35);
    stageDirLight = new THREE.DirectionalLight(0xfff7e6, 1.4);
    stageDirLight.position.set(-90, 14, 0);
    stagePointLight = new THREE.PointLight(0xfff6dc, 0, 0, 0);
    stagePointLight.position.copy(STAGE_ORIGIN);

    stageRoot.add(stageAmbient, stageDirLight, stagePointLight);

    lessonContainer = new THREE.Group();
    lessonContainer.position.copy(STAGE_ORIGIN);
    stageRoot.add(lessonContainer);

    if (sceneRef) sceneRef.add(stageRoot);
  }

  function applyLessonLighting(def) {
    if (!stageAmbient || !stageDirLight || !stagePointLight) return;
    const cfg = (def && def.lighting) || {};
    stageAmbient.intensity = typeof cfg.ambient === "number" ? cfg.ambient : 0.32;
    stageDirLight.intensity = typeof cfg.dirIntensity === "number" ? cfg.dirIntensity : 1.45;
    const dp = cfg.dirPos || [-90, 12, 0];
    stageDirLight.position.set(dp[0], ECLIPTIC_Y + dp[1], dp[2]);
    stagePointLight.intensity = typeof cfg.pointIntensity === "number" ? cfg.pointIntensity : 0;
    const pp = cfg.pointPos || [0, 0, 0];
    stagePointLight.position.set(pp[0], ECLIPTIC_Y + pp[1], pp[2]);
  }

  /* -------------------------------------------------------------
     Selvforsynt glassmorfisme-UI (style.css forblir låst)
     ------------------------------------------------------------- */
  function ensureDom() {
    if (pickerEl) return;

    const style = document.createElement("style");
    style.id = "solar-lessons-styles";
    style.textContent = `
      #sl-picker {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 42;
        width: min(680px, calc(100vw - 32px));
        max-height: calc(100vh - 76px);
        overflow-y: auto;
        padding: 18px 20px 20px;
        border-radius: 18px;
        background: rgba(10, 18, 34, 0.90);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(148, 197, 255, 0.30);
        box-shadow: 0 20px 48px rgba(2, 6, 23, 0.62);
        color: #f1f5f9;
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
        display: none;
      }
      #sl-picker.open { display: block; }
      .sl-phead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 10px;
      }
      .sl-ptitle {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
        color: #ffffff;
      }
      .sl-psub {
        margin: 0 0 14px;
        font-size: 12px;
        color: #94a3b8;
        line-height: 1.45;
      }
      .sl-group-title {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #7dd3fc;
        margin: 12px 0 7px;
      }
      .sl-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
        gap: 8px;
      }
      .sl-tile {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: flex-start;
        gap: 5px;
        width: 100%;
        text-align: left;
        padding: 11px 13px;
        border-radius: 12px;
        border: 1px solid rgba(148, 197, 255, 0.22);
        background: rgba(30, 41, 59, 0.56);
        color: #f8fafc;
        cursor: pointer;
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
      }
      .sl-tile:hover {
        background: rgba(51, 65, 85, 0.82);
        border-color: rgba(125, 211, 252, 0.55);
        transform: translateY(-1px);
      }
      .sl-tile.active {
        border-color: #38bdf8;
        background: rgba(14, 116, 144, 0.38);
      }
      .sl-tile-name {
        display: block;
        width: 100%;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.3;
        color: #ffffff;
        margin: 0;
      }
      .sl-tile-desc {
        display: block;
        width: 100%;
        font-size: 11.5px;
        color: #cbd5e1;
        line-height: 1.4;
        margin: 0;
      }

      #sl-card {
        position: fixed;
        left: 50%;
        bottom: 18px;
        transform: translateX(-50%);
        z-index: 36;
        width: min(560px, calc(100vw - 28px));
        padding: 13px 16px 14px;
        border-radius: 16px;
        background: rgba(10, 18, 34, 0.84);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(148, 197, 255, 0.30);
        box-shadow: 0 14px 36px rgba(2, 6, 23, 0.52);
        color: #f1f5f9;
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
        display: none;
      }
      #sl-card.open { display: block; }
      .sl-chead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }
      .sl-ctitle-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sl-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        flex-shrink: 0;
        box-shadow: 0 0 10px currentColor;
      }
      .sl-cname {
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        color: #ffffff;
      }
      .sl-cbadge {
        font-size: 10.5px;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(125, 211, 252, 0.28);
        color: #bae6fd;
      }
      .sl-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .sl-btn {
        border: 1px solid rgba(148, 197, 255, 0.28);
        background: rgba(30, 41, 59, 0.78);
        color: #e2e8f0;
        border-radius: 8px;
        padding: 4px 9px;
        font-size: 11px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .sl-btn:hover {
        background: rgba(51, 65, 85, 0.94);
        color: #ffffff;
        border-color: rgba(186, 230, 253, 0.5);
      }
      .sl-btn.primary {
        background: rgba(14, 165, 233, 0.28);
        border-color: rgba(56, 189, 248, 0.55);
        color: #e0f2fe;
      }
      .sl-btn.danger {
        background: rgba(153, 27, 27, 0.35);
        border-color: rgba(248, 113, 113, 0.42);
        color: #fecaca;
      }
      .sl-step-title {
        font-size: 13px;
        font-weight: 600;
        color: #7dd3fc;
        margin: 0 0 4px;
      }
      .sl-step-text {
        margin: 0 0 8px;
        font-size: 12.5px;
        line-height: 1.48;
        color: #e2e8f0;
      }
      .sl-highlight {
        margin: 0 0 9px;
        padding: 7px 10px;
        border-radius: 10px;
        background: rgba(56, 189, 248, 0.12);
        border-left: 3px solid #38bdf8;
        font-size: 11.5px;
        line-height: 1.4;
        color: #e0f2fe;
      }
      .sl-readout {
        margin: 0 0 9px;
        padding: 6px 10px;
        border-radius: 9px;
        background: rgba(15, 23, 42, 0.72);
        border: 1px solid rgba(148, 163, 184, 0.22);
        font-size: 11.5px;
        color: #fde68a;
        font-weight: 500;
        display: none;
      }
      .sl-readout.show { display: block; }
      .sl-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding-top: 8px;
        border-top: 1px solid rgba(148, 197, 255, 0.18);
      }
      .sl-step-nav, .sl-play-nav {
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .sl-dots {
        display: flex;
        align-items: center;
        gap: 5px;
        margin: 0 4px;
      }
      .sl-step-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        border: none;
        padding: 0;
        background: rgba(148, 163, 184, 0.45);
        cursor: pointer;
      }
      .sl-step-dot.active {
        background: #38bdf8;
        transform: scale(1.25);
      }
    `;
    document.head.appendChild(style);

    pickerEl = document.createElement("section");
    pickerEl.id = "sl-picker";
    pickerEl.setAttribute("aria-label", "Minikurs i SolarSpace");
    pickerEl.addEventListener("click", onPickerClick);
    document.body.appendChild(pickerEl);

    cardEl = document.createElement("aside");
    cardEl.id = "sl-card";
    cardEl.setAttribute("aria-live", "polite");
    cardEl.addEventListener("click", onCardClick);
    document.body.appendChild(cardEl);
  }

  function onPickerClick(ev) {
    ev.stopPropagation();
    const closeBtn = ev.target.closest("[data-sl-close-picker]");
    if (closeBtn) {
      pickerOpen = false;
      renderPicker();
      notifyHost();
      return;
    }
    const tile = ev.target.closest("[data-sl-id]");
    if (tile) {
      startLesson(tile.getAttribute("data-sl-id"));
    }
  }

  function onCardClick(ev) {
    ev.stopPropagation();
    const el = ev.target.closest("[data-sl-act]");
    if (!el) return;
    const act = el.getAttribute("data-sl-act");

    if (act === "exit") {
      closeAll();
    } else if (act === "picker") {
      pickerOpen = !pickerOpen;
      renderPicker();
    } else if (act === "reset-view") {
      positionCraftForLesson(activeLessonDef);
    } else if (act === "compact") {
      cardCompact = !cardCompact;
      renderCard();
    } else if (act === "prev") {
      setStep(currentStepIdx - 1);
    } else if (act === "next") {
      setStep(currentStepIdx + 1);
    } else if (act === "step") {
      setStep(parseInt(el.getAttribute("data-sl-step"), 10) || 0);
    } else if (act === "play") {
      playing = !playing;
      renderCard();
    } else if (act === "speed") {
      speedMult = speedMult < 0.75 ? 1.0 : (speedMult < 1.5 ? 2.0 : 0.5);
      renderCard();
    }
  }

  function getVisibleLessons() {
    const sorted = registry.slice().sort((a, b) => (a.order || 99) - (b.order || 99));
    return typeof lessonFilterFn === "function" ? sorted.filter(lessonFilterFn) : sorted;
  }

  function getLessonCopy(def) {
    if (!def) return { title: "", subtitle: "", steps: [] };
    if (window.HoverGradeLessonTexts && typeof window.HoverGradeLessonTexts.getLessonCopy === "function") {
      return window.HoverGradeLessonTexts.getLessonCopy(def);
    }
    return {
      title: def.title,
      subtitle: def.subtitle || "",
      steps: def.steps || []
    };
  }

  function renderPicker() {
    ensureDom();
    if (!pickerOpen) {
      pickerEl.classList.remove("open");
      return;
    }

    const sorted = getVisibleLessons();
    let groupsHtml = "";

    GROUP_ORDER.forEach((groupName) => {
      const items = sorted.filter((d) => d.group === groupName);
      if (items.length === 0) return;
      const tiles = items.map((d) => {
        const copy = getLessonCopy(d);
        const isCurrent = activeLessonDef && activeLessonDef.id === d.id;
        return `
          <button type="button" class="sl-tile${isCurrent ? " active" : ""}" data-sl-id="${d.id}">
            <span class="sl-tile-name">${d.order ? d.order + ". " : ""}${copy.title}</span>
            <span class="sl-tile-desc">${copy.subtitle}</span>
          </button>
        `;
      }).join("");
      groupsHtml += `<div class="sl-group-title">${groupName}</div><div class="sl-grid">${tiles}</div>`;
    });

    pickerEl.innerHTML = `
      <div class="sl-phead">
        <h3 class="sl-ptitle">Minikurs i SolarSpace (${sorted.length} temaer)</h3>
        <button type="button" class="sl-btn" data-sl-close-picker="1">Lukk ✕</button>
      </div>
      <p class="sl-psub">Velg et tema på lærer-PC-en. Det vanlige solsystemet og romskipet skjules midlertidig slik at temaet ligger midt i vinduet med fri sikt.</p>
      ${groupsHtml}
    `;
    pickerEl.classList.add("open");
  }

  function renderCard() {
    ensureDom();
    if (!activeLessonDef) {
      cardEl.classList.remove("open");
      return;
    }

    const copy = getLessonCopy(activeLessonDef);
    const steps = copy.steps || [];
    const step = steps[currentStepIdx] || { title: copy.title, text: "" };
    const dotsHtml = steps.map((_, idx) =>
      `<button type="button" class="sl-step-dot${idx === currentStepIdx ? " active" : ""}" data-sl-act="step" data-sl-step="${idx}" title="Steg ${idx + 1}"></button>`
    ).join("");

    const bodyHtml = cardCompact
      ? ""
      : `
        <div class="sl-step-title">${step.title}</div>
        <p class="sl-step-text">${step.text}</p>
        ${step.highlight ? `<div class="sl-highlight">${step.highlight}</div>` : ""}
        <div class="sl-readout${lastReadoutText ? " show" : ""}" data-sl-readout="1">${lastReadoutText}</div>
      `;

    cardEl.innerHTML = `
      <div class="sl-chead">
        <div class="sl-ctitle-wrap">
          <span class="sl-dot" style="background:${activeLessonDef.accent || "#38bdf8"}; color:${activeLessonDef.accent || "#38bdf8"};"></span>
          <h3 class="sl-cname">${copy.title}</h3>
          <span class="sl-cbadge">${currentStepIdx + 1} / ${Math.max(1, steps.length)}</span>
        </div>
        <div class="sl-actions">
          <button type="button" class="sl-btn" data-sl-act="picker">Bytt tema</button>
          <button type="button" class="sl-btn" data-sl-act="reset-view" title="Sentrer kameraet på beste utsiktspunkt og standard zoom">Utsikt</button>
          <button type="button" class="sl-btn" data-sl-act="compact">${cardCompact ? "Vis tekst" : "Minimer"}</button>
          <button type="button" class="sl-btn danger" data-sl-act="exit">Avslutt ✕</button>
        </div>
      </div>
      ${bodyHtml}
      <div class="sl-controls">
        <div class="sl-step-nav">
          <button type="button" class="sl-btn" data-sl-act="prev">← Forrige</button>
          <div class="sl-dots">${dotsHtml}</div>
          <button type="button" class="sl-btn primary" data-sl-act="next">Neste →</button>
        </div>
        <div class="sl-play-nav">
          <button type="button" class="sl-btn" data-sl-act="play">${playing ? "⏸ Pause" : "▶ Spill"}</button>
          <button type="button" class="sl-btn" data-sl-act="speed">Fart: ${speedMult}×</button>
        </div>
      </div>
    `;
    cardEl.classList.add("open");
  }

  function updateReadoutDom(text) {
    const clean = text || "";
    if (clean === lastReadoutText) return;
    lastReadoutText = clean;
    if (!cardEl) return;
    const el = cardEl.querySelector("[data-sl-readout]");
    if (!el) return;
    el.textContent = clean;
    el.classList.toggle("show", Boolean(clean));
  }

  /* -------------------------------------------------------------
     Start, bytt steg og avslutt minikurs
     ------------------------------------------------------------- */
  function positionCraftForLesson(def) {
    if (!def || !hostCtx || typeof hostCtx.setCraftPose !== "function") return;
    const p = def.recommendedPos || [0, 12, 34];
    const fc = Array.isArray(def.focusCenter) ? def.focusCenter : [0, 0, 0];
    const x = p[0];
    const y = ECLIPTIC_Y + p[1];
    const z = p[2];
    const yaw = Math.atan2(x - fc[0], z - fc[2]);
    hostCtx.setCraftPose(x, y, z, yaw);
    if (window.HoverCamera && typeof window.HoverCamera.snapToLesson === "function") {
      window.HoverCamera.snapToLesson();
    }
  }

  function setSolarWorldHidden(hidden) {
    const solar = window.HoverWorlds && window.HoverWorlds.solar;
    if (solar) {
      if (typeof solar.setExternalFollowActive === "function") {
        solar.setExternalFollowActive(hidden);
      }
      if (typeof solar.setLessonMode === "function") {
        solar.setLessonMode(hidden);
      }
    }
    if (hidden && window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.stop === "function") {
      window.HoverSolarEarthFollow.stop();
    }
  }

  function notifyHost() {
    if (hostCtx && typeof hostCtx.onStateChange === "function") {
      const title = activeLessonDef ? getLessonCopy(activeLessonDef).title : null;
      hostCtx.onStateChange(Boolean(activeLessonDef || pickerOpen), title);
    }
  }

  function getOrBuildLesson(def) {
    if (builtCache[def.id]) return builtCache[def.id];
    const inst = def.build({ THREE, helpers: sharedHelpers });
    if (inst && inst.group) {
      inst.group.visible = false;
      lessonContainer.add(inst.group);
    }
    builtCache[def.id] = inst;
    return inst;
  }

  function setStep(nextIdx) {
    if (!activeLessonDef) return;
    const steps = activeLessonDef.steps || [];
    if (steps.length === 0) return;
    currentStepIdx = ((nextIdx % steps.length) + steps.length) % steps.length;
    if (activeLessonInst && typeof activeLessonInst.onStepChange === "function") {
      activeLessonInst.onStepChange(currentStepIdx, lessonTime);
    }
    renderCard();
  }

  function startLesson(lessonId) {
    if (!initialized || activeWorldId !== "solar") return;
    const def = registryById[lessonId];
    if (!def) return;
    if (typeof lessonFilterFn === "function" && !lessonFilterFn(def)) return;

    if (!activeLessonDef && hostCtx && typeof hostCtx.getCraftPose === "function") {
      savedCraftState = hostCtx.getCraftPose();
    }

    if (activeLessonInst && activeLessonInst.group) {
      activeLessonInst.group.visible = false;
    }

    activeLessonDef = def;
    activeLessonInst = getOrBuildLesson(def);
    currentStepIdx = 0;
    lessonTime = 0;
    playing = true;
    speedMult = 1.0;
    cardCompact = false;
    lastReadoutText = "";
    pickerOpen = false;

    setSolarWorldHidden(true);
    stageRoot.visible = true;
    applyLessonLighting(def);

    if (activeLessonInst && activeLessonInst.group) {
      activeLessonInst.group.visible = true;
    }
    if (activeLessonInst && typeof activeLessonInst.onStepChange === "function") {
      activeLessonInst.onStepChange(0, 0);
    }

    positionCraftForLesson(def);
    renderPicker();
    renderCard();
    notifyHost();
  }

  function closeAll() {
    const wasLessonActive = Boolean(activeLessonDef);
    pickerOpen = false;

    if (activeLessonInst && activeLessonInst.group) {
      activeLessonInst.group.visible = false;
    }
    activeLessonDef = null;
    activeLessonInst = null;
    lastReadoutText = "";

    if (stageRoot) stageRoot.visible = false;

    if (wasLessonActive) {
      setSolarWorldHidden(false);
      if (savedCraftState && hostCtx && typeof hostCtx.setCraftPose === "function") {
        hostCtx.setCraftPose(savedCraftState.x, savedCraftState.y, savedCraftState.z, savedCraftState.yaw);
      }
      savedCraftState = null;
    }

    renderPicker();
    renderCard();
    notifyHost();
  }

  /* -------------------------------------------------------------
     Offentlig API (window.HoverSolarLessons)
     ------------------------------------------------------------- */
  const api = {
    register(def) {
      if (!def || !def.id || registryById[def.id]) return;
      registry.push(def);
      registryById[def.id] = def;
      if (pickerOpen) renderPicker();
    },

    init(ctx) {
      if (initialized) return;
      initialized = true;
      hostCtx = ctx || {};
      sceneRef = hostCtx.scene || null;
      buildStageRoot();
      ensureDom();
    },

    setLessonFilter(fn) {
      lessonFilterFn = typeof fn === "function" ? fn : null;
      if (activeLessonDef && lessonFilterFn && !lessonFilterFn(activeLessonDef)) {
        closeAll();
      } else if (pickerOpen) {
        renderPicker();
      }
    },

    getVisibleCount() {
      return getVisibleLessons().length;
    },

    refreshLanguage() {
      if (pickerOpen) renderPicker();
      if (activeLessonDef) renderCard();
    },

    isActive() {
      return Boolean(activeLessonDef);
    },

    isOpen() {
      return Boolean(activeLessonDef || pickerOpen);
    },

    getStageCenter() {
      const fc = activeLessonDef && Array.isArray(activeLessonDef.focusCenter)
        ? activeLessonDef.focusCenter
        : null;
      return {
        x: STAGE_ORIGIN.x + (fc ? fc[0] : 0),
        y: STAGE_ORIGIN.y + (fc ? fc[1] : 0),
        z: STAGE_ORIGIN.z + (fc ? fc[2] : 0)
      };
    },

    getCameraConfig() {
      const def = activeLessonDef;
      return {
        center: api.getStageCenter(),
        liftY: def && typeof def.cameraLiftY === "number" ? def.cameraLiftY : 0,
        overviewHeight: def && typeof def.overviewHeight === "number" ? def.overviewHeight : 54
      };
    },

    openPicker() {
      if (activeWorldId !== "solar") return;
      pickerOpen = true;
      renderPicker();
      notifyHost();
    },

    toggle() {
      if (activeWorldId !== "solar") return;
      if (activeLessonDef || pickerOpen) {
        closeAll();
      } else {
        pickerOpen = true;
        renderPicker();
        notifyHost();
      }
    },

    startLesson,
    closeAll,

    setWorld(worldId) {
      activeWorldId = worldId || "default";
      if (activeWorldId !== "solar") {
        closeAll();
      }
    },

    getSolidBodies() {
      if (!activeLessonInst || typeof activeLessonInst.getSolidBodies !== "function") return null;
      const list = activeLessonInst.getSolidBodies();
      if (!Array.isArray(list)) return null;
      return list.map((b) => ({
        x: b.x,
        y: ECLIPTIC_Y + (b.y || 0),
        z: b.z,
        r: b.r
      }));
    },

    update(dt, state) {
      if (!initialized || activeWorldId !== "solar" || !activeLessonInst) return;
      if (state && state.isPaused) return;

      const stepDt = playing ? dt * speedMult : 0;
      lessonTime += stepDt;

      if (typeof activeLessonInst.update === "function") {
        activeLessonInst.update(stepDt, {
          time: lessonTime,
          stepIdx: currentStepIdx,
          playing,
          speedMult,
          craftPos: state ? state.craftPos : null
        });
      }

      if (typeof activeLessonInst.getLiveReadout === "function") {
        const text = activeLessonInst.getLiveReadout({
          time: lessonTime,
          stepIdx: currentStepIdx
        });
        updateReadoutDom(text);
      }
    },

    drawMinimap(ctx, map) {
      if (!activeLessonDef) return false;
      const { toMap } = map;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#040712";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();

      const c = toMap(0, 0);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(c.mx, c.my, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = activeLessonDef.accent || "#38bdf8";
      ctx.beginPath();
      ctx.arc(c.mx, c.my, 4.2, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
  };

  window.HoverSolarLessons = api;
})();