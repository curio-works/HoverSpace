/* HoverSpace – SolarSpace-galakser (window.HoverSolarGalaxies)
   Lettvektsmodul for skole-PC: 5 kjente galakser tegnet prosedyrelt på stjernehimmelen,
   med selvforsynt mørkt glassmorfisme-faktakort når musepekeren hviler over en galakse. */
(function () {
  "use strict";

  const STORAGE_KEY = "hoverspace_solar_galaxies";
  const ECLIPTIC_Y = 32;

  const GALAXIES = [
    {
      id: "lmc",
      name: "Store magellanske sky",
      type: "Irregulær dverggalakse",
      distance: "ca. 163 000 lysår",
      fact: "En av Melkeveiens nærmeste nabogalakser – synlig med det blotte øye fra den sørlige halvkule.",
      style: "dwarf",
      tint: "#93c5fd",
      coreTint: "#e0f2fe",
      pos: [-1120, 420, -1080],
      scale: 210,
      tilt: -0.35
    },
    {
      id: "smc",
      name: "Lille magellanske sky",
      type: "Irregulær dverggalakse",
      distance: "ca. 200 000 lysår",
      fact: "Inneholder flere hundre millioner stjerner og danner et par sammen med Store magellanske sky.",
      style: "dwarf",
      tint: "#a5b4fc",
      coreTint: "#eef2ff",
      pos: [-1290, 290, -840],
      scale: 155,
      tilt: 0.42
    },
    {
      id: "andromeda",
      name: "Andromedagalaksen (M31)",
      type: "Spiralgalakse",
      distance: "ca. 2,5 millioner lysår",
      fact: "Vår nærmeste store nabogalakse med rundt 1 000 milliarder stjerner – på sakte kollisjonskurs med Melkeveien om 4,5 mrd. år.",
      style: "spiralTilted",
      tint: "#93c5fd",
      coreTint: "#fef3c7",
      pos: [1180, 520, -1020],
      scale: 310,
      tilt: 0.48
    },
    {
      id: "triangulum",
      name: "Triangelgalaksen (M33)",
      type: "Spiralgalakse",
      distance: "ca. 2,7 millioner lysår",
      fact: "Den tredje største galaksen i vår lokale galaksehop, full av områder der det fødes nye stjerner.",
      style: "spiralFace",
      tint: "#7dd3fc",
      coreTint: "#e0f2fe",
      pos: [1320, 260, -640],
      scale: 210,
      tilt: -0.2
    },
    {
      id: "sombrero",
      name: "Sombrerogalaksen (M104)",
      type: "Spiralgalakse (sett fra kanten)",
      distance: "ca. 31 millioner lysår",
      fact: "Kjent for sin lyssterke kjerne og det tydelige, mørke støvbåndet som får den til å ligne en meksikansk hatt.",
      style: "sombrero",
      tint: "#fde68a",
      coreTint: "#fffbeb",
      pos: [220, 590, 1420],
      scale: 250,
      tilt: -0.18
    }
  ];

  let initialized = false;
  let rootGroup = null;
  let cameraRef = null;
  let domElementRef = null;
  let activeWorldId = "default";
  let enabled = true;

  let galaxySprites = [];
  let hoveredSprite = null;
  let tooltipEl = null;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-99, -99);
  let lastPointerX = 0;
  let lastPointerY = 0;
  let pointerActive = false;

  function loadEnabled() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === "0") return false;
      return true; // Starter i "På"
    } catch (_) {
      return true;
    }
  }

  function saveEnabled(val) {
    try {
      localStorage.setItem(STORAGE_KEY, val ? "1" : "0");
    } catch (_) {}
  }

  function ensureTooltip() {
    if (tooltipEl) return tooltipEl;
    const el = document.createElement("div");
    el.id = "solar-galaxy-tooltip";
    el.style.cssText = [
      "position: fixed",
      "z-index: 42",
      "pointer-events: none",
      "display: none",
      "max-width: 280px",
      "padding: 12px 14px",
      "border-radius: 14px",
      "background: rgba(10, 17, 34, 0.86)",
      "backdrop-filter: blur(12px)",
      "-webkit-backdrop-filter: blur(12px)",
      "border: 1px solid rgba(148, 197, 255, 0.34)",
      "box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42)",
      "color: #f8fafc",
      "font-family: Poppins, system-ui, -apple-system, sans-serif",
      "line-height: 1.4",
      "transition: opacity 0.14s ease"
    ].join(";");
    document.body.appendChild(el);
    tooltipEl = el;
    return el;
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.style.display = "none";
    hoveredSprite = null;
    if (domElementRef) domElementRef.style.cursor = "";
  }

  function showTooltip(g, clientX, clientY) {
    const el = ensureTooltip();
    const copy =
      window.HoverGradeFactTexts && typeof window.HoverGradeFactTexts.getSolarGalaxyCopy === "function"
        ? window.HoverGradeFactTexts.getSolarGalaxyCopy(g)
        : g;

    el.innerHTML =
      '<div style="font-size:13.5px;font-weight:600;color:#f8fafc;margin-bottom:2px;">' +
      (copy.name || g.name) +
      "</div>" +
      '<div style="font-size:11px;font-weight:500;color:#93c5fd;margin-bottom:6px;">' +
      (copy.type || g.type) +
      " &bull; " +
      (copy.distance || g.distance) +
      "</div>" +
      '<div style="font-size:11.5px;color:#cbd5e1;">' +
      (copy.fact || g.fact) +
      "</div>";

    el.style.display = "block";

    const pad = 16;
    const rect = el.getBoundingClientRect();
    let left = clientX + 16;
    let top = clientY + 16;

    if (left + rect.width + pad > window.innerWidth) {
      left = clientX - rect.width - 16;
    }
    if (top + rect.height + pad > window.innerHeight) {
      top = clientY - rect.height - 16;
    }
    el.style.left = Math.max(pad, left) + "px";
    el.style.top = Math.max(pad, top) + "px";
  }

  function refreshOpenTooltip() {
    if (!hoveredSprite || !tooltipEl || tooltipEl.style.display === "none") return;
    if (hoveredSprite.userData && hoveredSprite.userData.galaxy) {
      showTooltip(hoveredSprite.userData.galaxy, lastPointerX, lastPointerY);
    }
  }

  function createGalaxyTexture(g) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const cx = size / 2;
    const cy = size / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.tilt || 0);

    if (g.style === "sombrero") {
      // Lys halo rundt kjernen
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
      halo.addColorStop(0, "rgba(255, 251, 235, 0.96)");
      halo.addColorStop(0.28, "rgba(253, 230, 138, 0.58)");
      halo.addColorStop(0.62, "rgba(251, 191, 36, 0.16)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();

      // Lys skive sett nesten rett fra kanten
      ctx.save();
      ctx.scale(1.0, 0.2);
      const disk = ctx.createRadialGradient(0, 0, 6, 0, 0, 114);
      disk.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      disk.addColorStop(0.45, "rgba(254, 240, 138, 0.68)");
      disk.addColorStop(0.82, "rgba(147, 197, 253, 0.24)");
      disk.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.arc(0, 0, 114, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Karakteristisk mørkt støvbånd langs kanten
      ctx.strokeStyle = "rgba(10, 12, 22, 0.84)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 3, 98, 10, 0, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    } else if (g.style === "spiralTilted" || g.style === "spiralFace") {
      const yScale = g.style === "spiralTilted" ? 0.36 : 0.78;
      ctx.save();
      ctx.scale(1.0, yScale);

      // Ytre myk glød
      const outer = ctx.createRadialGradient(0, 0, 4, 0, 0, 112);
      outer.addColorStop(0, "rgba(255, 251, 235, 0.95)");
      outer.addColorStop(0.24, "rgba(254, 243, 199, 0.62)");
      outer.addColorStop(0.55, "rgba(147, 197, 253, 0.28)");
      outer.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(0, 0, 112, 0, Math.PI * 2);
      ctx.fill();

      // Spiralarmer (2 hovedarmer + stjerneprikker)
      const arms = g.style === "spiralFace" ? 3 : 2;
      for (let a = 0; a < arms; a++) {
        const baseAngle = (a * Math.PI * 2) / arms;
        for (let i = 0; i < 42; i++) {
          const t = i / 41;
          const r = 10 + t * 94;
          const ang = baseAngle + t * 4.4;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          const alpha = (1 - t) * 0.48;
          const rad = 3.2 + (1 - t) * 6.5;

          const sg = ctx.createRadialGradient(x, y, 0, x, y, rad);
          sg.addColorStop(0, "rgba(191, 219, 254, " + alpha.toFixed(2) + ")");
          sg.addColorStop(1, "rgba(147, 197, 253, 0)");
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Lys kjerne
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
      core.addColorStop(0, "rgba(255, 255, 255, 1)");
      core.addColorStop(0.45, "rgba(254, 243, 199, 0.85)");
      core.addColorStop(1, "rgba(254, 243, 199, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else {
      // Irregulær dverggalakse (Magellanske skyer): myke stjerneskyer
      const puffs = [
        [-22, -6, 54, 0.34],
        [18, 8, 48, 0.30],
        [0, 0, 62, 0.38],
        [-36, 12, 34, 0.22],
        [34, -10, 32, 0.20]
      ];
      for (let i = 0; i < puffs.length; i++) {
        const [px, py, pr, pa] = puffs[i];
        const pg = ctx.createRadialGradient(px, py, 2, px, py, pr);
        pg.addColorStop(0, "rgba(224, 242, 254, " + pa + ")");
        pg.addColorStop(0.55, "rgba(147, 197, 253, " + (pa * 0.45).toFixed(2) + ")");
        pg.addColorStop(1, "rgba(147, 197, 253, 0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine stjerneprikker i skyen (deterministisk mønster)
      for (let i = 0; i < 36; i++) {
        const a = i * 2.39996;
        const r = 8 + ((i * 19) % 58);
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r * 0.65;
        ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.85)" : "rgba(186,230,253,0.65)";
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function buildGalaxies() {
    galaxySprites = [];
    for (let i = 0; i < GALAXIES.length; i++) {
      const g = GALAXIES[i];
      const tex = createGalaxyTexture(g);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(g.pos[0], ECLIPTIC_Y + g.pos[1], g.pos[2]);
      sprite.scale.set(g.scale, g.scale, 1);
      sprite.userData.galaxy = g;
      sprite.userData.baseScale = g.scale;
      rootGroup.add(sprite);
      galaxySprites.push(sprite);
    }
  }

  function updateVisibility() {
    const shouldShow = activeWorldId === "solar" && enabled;
    if (rootGroup) rootGroup.visible = shouldShow;
    if (!shouldShow) {
      hideTooltip();
    }
  }

  function checkHover() {
    if (!initialized || !enabled || activeWorldId !== "solar" || !cameraRef || !pointerActive) {
      if (hoveredSprite) hideTooltip();
      return;
    }

    raycaster.setFromCamera(pointerNdc, cameraRef);
    const hits = raycaster.intersectObjects(galaxySprites, false);

    if (hits.length > 0) {
      const hitSprite = hits[0].object;
      hoveredSprite = hitSprite;
      if (domElementRef) domElementRef.style.cursor = "pointer";
      showTooltip(hitSprite.userData.galaxy, lastPointerX, lastPointerY);
    } else if (hoveredSprite) {
      hideTooltip();
    }
  }

  function onPointerMove(e) {
    if (!domElementRef || activeWorldId !== "solar" || !enabled) {
      pointerActive = false;
      if (hoveredSprite) hideTooltip();
      return;
    }
    const rect = domElementRef.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      pointerActive = false;
      if (hoveredSprite) hideTooltip();
      return;
    }
    pointerActive = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    checkHover();
  }

  function onPointerLeave() {
    pointerActive = false;
    hideTooltip();
  }

  window.HoverSolarGalaxies = {
    init(ctx) {
      if (initialized || !ctx || !ctx.scene) return;
      initialized = true;
      enabled = loadEnabled();
      cameraRef = ctx.camera || null;
      domElementRef = ctx.domElement || null;

      rootGroup = new THREE.Group();
      rootGroup.visible = false;
      buildGalaxies();
      ctx.scene.add(rootGroup);

      if (domElementRef) {
        domElementRef.addEventListener("pointermove", onPointerMove);
        domElementRef.addEventListener("pointerleave", onPointerLeave);
      }

      if (window.HoverGradeMode && typeof window.HoverGradeMode.onChange === "function") {
        window.HoverGradeMode.onChange(refreshOpenTooltip);
      }
    },

    setWorld(worldId) {
      activeWorldId = worldId || "default";
      updateVisibility();
    },

    isEnabled() {
      return enabled;
    },

    setEnabled(val) {
      enabled = Boolean(val);
      saveEnabled(enabled);
      updateVisibility();
    },

    update(dt, state) {
      if (!initialized || !enabled || activeWorldId !== "solar") return;
      // Lett visuell fremheving når musepekeren hviler på en galakse
      for (let i = 0; i < galaxySprites.length; i++) {
        const sp = galaxySprites[i];
        const target = sp === hoveredSprite ? sp.userData.baseScale * 1.12 : sp.userData.baseScale;
        const cur = sp.scale.x + (target - sp.scale.x) * Math.min(1, dt * 10);
        sp.scale.set(cur, cur, 1);
      }
    }
  };
})();