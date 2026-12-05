/* HoverSpace – EarthSpace Epoker, Medaljonger og Asteroidenedslag (window.HoverEarthEras)
   Høyoppløste prosedyrelle epokekart (2048×1024 + bump/specular), myk overgang,
   store klikkbare 512×512-medaljonger koblet til earth-specimens.js,
   samt utrykkende Chicxulub-nedslag i Kritt med eget asteroide-faktakort. */
(function () {
  "use strict";

  const ERA_VISUALS = [
    { id: "hadean",     atmoHex: 0xfb923c, atmoOpacity: 0.20, cloudOpacity: 0.26, cloudHex: 0x7c4a3a, emissiveHex: 0xff621f, emissiveInt: 0.85, bumpScale: 0.62, shininess: 8  },
    { id: "cambrian",   atmoHex: 0x38bdf8, atmoOpacity: 0.13, cloudOpacity: 0.58, cloudHex: 0xffffff, emissiveHex: 0x000000, emissiveInt: 0.0,  bumpScale: 0.42, shininess: 22 },
    { id: "pangaea",    atmoHex: 0x7dd3fc, atmoOpacity: 0.12, cloudOpacity: 0.54, cloudHex: 0xfff7ed, emissiveHex: 0x000000, emissiveInt: 0.0,  bumpScale: 0.50, shininess: 20 },
    { id: "cretaceous", atmoHex: 0x4ade80, atmoOpacity: 0.12, cloudOpacity: 0.64, cloudHex: 0xffffff, emissiveHex: 0x000000, emissiveInt: 0.0,  bumpScale: 0.45, shininess: 24 },
    { id: "iceage",     atmoHex: 0xbae6fd, atmoOpacity: 0.14, cloudOpacity: 0.56, cloudHex: 0xf0f9ff, emissiveHex: 0x000000, emissiveInt: 0.0,  bumpScale: 0.52, shininess: 20 },
    { id: "today",      atmoHex: 0x60c5ff, atmoOpacity: 0.11, cloudOpacity: 0.74, cloudHex: 0xffffff, emissiveHex: 0xffd27d, emissiveInt: 0.28, bumpScale: 0.45, shininess: 22 }
  ];

  // Faktakort som vises under asteroidenedslaget i Kritt
  const IMPACT_FACT_CARD = {
    title: "Chicxulub-asteroiden",
    badge: "Kritt • 66 mill. år siden",
    dotColor: "#f97316",
    forceShow: true,
    facts: [
      "Sprengkraften tilsvarte ca. 6–7 milliarder Hiroshima-bomber – over 100 millioner megatonn TNT.",
      "Nedslaget ved Yucatán-halvøya i dagens Mexico gravde ut et 180–200 km bredt krater og utløste megatsunamier.",
      "Enorme mengder støv, sot og svovel la seg rundt hele kloden, blokkerte sollyset i årevis og utryddet rundt 75 % av alle arter – inkludert de store dinosaurene."
    ],
    stats: [
      { label: "Diameter", value: "10–15 km" },
      { label: "Fart", value: "~20 km/s (72 000 km/t)" },
      { label: "Energi", value: "~100 mill. Mt TNT" }
    ]
  };

  // Chicxulub-nedslagspunktet (Yucatán-halvøya i Mexico)
  const IMPACT_LON = -89;
  const IMPACT_LAT = 21;
  const IMPACT_HIT_T = 3.2;      // lang nok innflyging til å se hele asteroiden nærme seg
  const IMPACT_DURATION = 11.8;  // total sekvensvarighet

  let ctx = null;
  let initialized = false;
  let active = false;
  let currentEra = 5;

  // Tekstur-cacher (genereres kun ved behov og gjenbrukes)
  const eraBundles = {};

  // Overgangsskall for myk kryssfade mellom epoker
  let crossfadeMesh = null;
  let crossfadeTimer = 0;
  const CROSSFADE_DUR = 0.45;

  // Medaljong-gruppe + raycasting (hover + klikk)
  let medallionGroup = null;
  let activeMedallions = [];
  let hoveredMedallion = null;
  let proximityMedallion = null;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-10, -10);
  let pointerInside = false;
  let pointerDownPos = null;

  // Nedslagsanimasjon (Kritt)
  let impactGroup = null;
  let impactState = null;
  let asteroidGroup = null;
  let asteroidCore = null;
  let asteroidGlow = null;
  let asteroidTail = null;
  let shockwaveMesh = null;
  let shockwaveOuterMesh = null;
  let craterGlowSprite = null;
  let fireballSprite = null;
  let dustShellMesh = null;

  // Hjelpevektorer (ingen allokering i update-løkka)
  const tmpMedWorld = new THREE.Vector3();
  const tmpDirMed = new THREE.Vector3();
  const tmpDirCam = new THREE.Vector3();
  const tmpCamLocal = new THREE.Vector3();
  const tmpRad = new THREE.Vector3();
  const invTiltQuat = new THREE.Quaternion();

  /* -------------------------------------------------------------
     Hjelpefunksjoner for koordinater og prosedyrell tegning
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

  function finishTexture(canvas, isColor) {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor !== false) tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  function lonLatToXY(lon, lat, w, h) {
    return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
  }

  function lonLatToVec3(lon, lat, radius, out) {
    const lonRad = THREE.MathUtils.degToRad(lon);
    const latRad = THREE.MathUtils.degToRad(lat);
    const cosLat = Math.cos(latRad);
    const target = out || new THREE.Vector3();
    target.set(
      radius * cosLat * Math.cos(lonRad),
      radius * Math.sin(latRad),
      -radius * cosLat * Math.sin(lonRad)
    );
    return target;
  }

  function drawPoly(c2d, pts, w, h) {
    if (!pts || pts.length < 3) return;
    c2d.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const xy = lonLatToXY(pts[i][0], pts[i][1], w, h);
      if (i === 0) c2d.moveTo(xy[0], xy[1]);
      else c2d.lineTo(xy[0], xy[1]);
    }
    c2d.closePath();
  }

  function normalizeAngle(rad) {
    return Math.atan2(Math.sin(rad), Math.cos(rad));
  }

  function buildLandBumpAndSpec(landPolys, mountainChains, seed) {
    const bw = 1024;
    const bh = 512;
    const rng = makeRng(seed);

    const bumpC = makeCanvas(bw, bh);
    const bCtx = bumpC.getContext("2d");
    bCtx.fillStyle = "#202020";
    bCtx.fillRect(0, 0, bw, bh);

    landPolys.forEach((pts) => {
      drawPoly(bCtx, pts, bw, bh);
      bCtx.fillStyle = "#646464";
      bCtx.fill();
      bCtx.strokeStyle = "#444444";
      bCtx.lineWidth = 3;
      bCtx.stroke();
    });

    if (mountainChains && mountainChains.length) {
      bCtx.lineCap = "round";
      bCtx.lineJoin = "round";
      mountainChains.forEach((chain) => {
        const trace = () => {
          bCtx.beginPath();
          chain.pts.forEach((p, i) => {
            const xy = lonLatToXY(p[0], p[1], bw, bh);
            if (i === 0) bCtx.moveTo(xy[0], xy[1]);
            else bCtx.lineTo(xy[0], xy[1]);
          });
        };
        trace();
        bCtx.strokeStyle = "#adadad";
        bCtx.lineWidth = chain.width;
        bCtx.stroke();
        trace();
        bCtx.strokeStyle = "#eeeeee";
        bCtx.lineWidth = chain.width * 0.42;
        bCtx.stroke();
      });
    }

    bCtx.save();
    bCtx.beginPath();
    landPolys.forEach((pts) => {
      for (let i = 0; i < pts.length; i++) {
        const xy = lonLatToXY(pts[i][0], pts[i][1], bw, bh);
        if (i === 0) bCtx.moveTo(xy[0], xy[1]);
        else bCtx.lineTo(xy[0], xy[1]);
      }
      bCtx.closePath();
    });
    bCtx.clip();
    for (let i = 0; i < 260; i++) {
      bCtx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";
      bCtx.beginPath();
      bCtx.ellipse(rng() * bw, rng() * bh, 4 + rng() * 16, 2 + rng() * 9, rng() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.restore();

    const specC = makeCanvas(bw, bh);
    const sCtx = specC.getContext("2d");
    sCtx.fillStyle = "#c4c4c4";
    sCtx.fillRect(0, 0, bw, bh);
    landPolys.forEach((pts) => {
      drawPoly(sCtx, pts, bw, bh);
      sCtx.fillStyle = "#121212";
      sCtx.fill();
    });

    return {
      bumpMap: finishTexture(bumpC, false),
      specularMap: finishTexture(specC, false)
    };
  }

  /* -------------------------------------------------------------
     Høyoppløste epokekart (2048×1024 + bumpMap + specularMap)
     ------------------------------------------------------------- */
  function buildHadeanBundle() {
    const w = 2048;
    const h = 1024;
    const diffC = makeCanvas(w, h);
    const dCtx = diffC.getContext("2d");
    const emC = makeCanvas(1024, 512);
    const eCtx = emC.getContext("2d");
    const bumpC = makeCanvas(1024, 512);
    const bCtx = bumpC.getContext("2d");
    const specC = makeCanvas(512, 256);
    const sCtx = specC.getContext("2d");
    const rng = makeRng(450011);

    const baseGrad = dCtx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, "#19100e");
    baseGrad.addColorStop(0.5, "#2b1813");
    baseGrad.addColorStop(1, "#19100e");
    dCtx.fillStyle = baseGrad;
    dCtx.fillRect(0, 0, w, h);

    eCtx.fillStyle = "#080200";
    eCtx.fillRect(0, 0, 1024, 512);
    bCtx.fillStyle = "#787878";
    bCtx.fillRect(0, 0, 1024, 512);
    sCtx.fillStyle = "#181818";
    sCtx.fillRect(0, 0, 512, 256);

    // Basalt-plater og vulkansk tekstur
    for (let i = 0; i < 360; i++) {
      const x = rng() * w;
      const y = 30 + rng() * (h - 60);
      const rx = 12 + rng() * 58;
      const ry = 8 + rng() * 28;
      dCtx.fillStyle = i % 2 === 0 ? "rgba(68, 42, 34, 0.24)" : "rgba(12, 6, 5, 0.34)";
      dCtx.beginPath();
      dCtx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      dCtx.fill();

      bCtx.fillStyle = i % 2 === 0 ? "rgba(220,220,220,0.16)" : "rgba(25,25,25,0.16)";
      bCtx.beginPath();
      bCtx.ellipse(x * 0.5, y * 0.5, rx * 0.5, ry * 0.5, rng() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Store glødende lavahav
    for (let i = 0; i < 42; i++) {
      const cx = rng() * w;
      const cy = 70 + rng() * (h - 140);
      const rx = 44 + rng() * 145;
      const ry = 22 + rng() * 68;
      const rot = (rng() - 0.5) * 1.1;

      const drawPool = (targetCtx, scale, outerCol, innerCol) => {
        const px = cx * scale;
        const py = cy * scale;
        const prx = rx * scale;
        const pry = ry * scale;
        const g = targetCtx.createRadialGradient(px, py, 4 * scale, px, py, prx);
        g.addColorStop(0, innerCol);
        g.addColorStop(0.55, outerCol);
        g.addColorStop(1, "rgba(0,0,0,0)");
        targetCtx.save();
        targetCtx.translate(px, py);
        targetCtx.rotate(rot);
        targetCtx.scale(1, pry / prx);
        targetCtx.translate(-px, -py);
        targetCtx.fillStyle = g;
        targetCtx.beginPath();
        targetCtx.arc(px, py, prx, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      };

      drawPool(dCtx, 1, "rgba(234, 88, 12, 0.88)", "rgba(254, 240, 138, 0.96)");
      drawPool(eCtx, 0.5, "rgba(234, 88, 12, 0.82)", "rgba(253, 224, 71, 0.96)");
      drawPool(bCtx, 0.5, "rgba(30, 30, 30, 0.7)", "rgba(18, 18, 18, 0.85)");
    }

    // Glødende magmasprekker
    for (let i = 0; i < 58; i++) {
      let x = rng() * w;
      let y = 50 + rng() * (h - 100);
      const steps = 6 + Math.floor(rng() * 9);
      const pts = [[x, y]];
      for (let s = 0; s < steps; s++) {
        x += (rng() - 0.5) * 125;
        y += (rng() - 0.5) * 82;
        pts.push([x, y]);
      }

      const strokeCrack = (targetCtx, scale, col, width) => {
        targetCtx.strokeStyle = col;
        targetCtx.lineWidth = width;
        targetCtx.lineCap = "round";
        targetCtx.lineJoin = "round";
        targetCtx.beginPath();
        pts.forEach((p, idx) => {
          if (idx === 0) targetCtx.moveTo(p[0] * scale, p[1] * scale);
          else targetCtx.lineTo(p[0] * scale, p[1] * scale);
        });
        targetCtx.stroke();
      };

      strokeCrack(dCtx, 1, "rgba(249, 115, 22, 0.82)", 7.5);
      strokeCrack(dCtx, 1, "rgba(254, 240, 138, 0.95)", 2.6);
      strokeCrack(eCtx, 0.5, "rgba(234, 88, 12, 0.78)", 4.4);
      strokeCrack(eCtx, 0.5, "rgba(253, 224, 71, 0.96)", 1.6);
      strokeCrack(bCtx, 0.5, "#141414", 3.5);
    }

    // Nedslagskratre med opphøyd kraterrand i bumpMap
    for (let i = 0; i < 85; i++) {
      const x = rng() * w;
      const y = 44 + rng() * (h - 88);
      const r = 8 + rng() * 28;
      dCtx.strokeStyle = "rgba(96, 62, 50, 0.78)";
      dCtx.lineWidth = 3.5;
      dCtx.beginPath();
      dCtx.arc(x, y, r, 0, Math.PI * 2);
      dCtx.stroke();

      bCtx.strokeStyle = "#e8e8e8";
      bCtx.lineWidth = 3;
      bCtx.beginPath();
      bCtx.arc(x * 0.5, y * 0.5, r * 0.5, 0, Math.PI * 2);
      bCtx.stroke();

      if (rng() > 0.42) {
        dCtx.fillStyle = "rgba(251, 146, 60, 0.8)";
        dCtx.beginPath();
        dCtx.arc(x, y, r * 0.42, 0, Math.PI * 2);
        dCtx.fill();

        eCtx.fillStyle = "rgba(251, 146, 60, 0.84)";
        eCtx.beginPath();
        eCtx.arc(x * 0.5, y * 0.5, r * 0.21, 0, Math.PI * 2);
        eCtx.fill();
      }
    }

    return {
      map: finishTexture(diffC, true),
      emissiveMap: finishTexture(emC, true),
      bumpMap: finishTexture(bumpC, false),
      specularMap: finishTexture(specC, false)
    };
  }

  function buildCambrianBundle() {
    const w = 2048;
    const h = 1024;
    const c = makeCanvas(w, h);
    const c2d = c.getContext("2d");
    const rng = makeRng(500022);

    const ocean = c2d.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, "#104c6d");
    ocean.addColorStop(0.5, "#167a99");
    ocean.addColorStop(1, "#104c6d");
    c2d.fillStyle = ocean;
    c2d.fillRect(0, 0, w, h);

    const landmasses = [
      {
        col: "#b38961",
        pts: [
          [-58, -16], [-34, -22], [-12, -26], [14, -28], [46, -20], [78, -15],
          [112, -22], [134, -36], [132, -52], [112, -68], [64, -75], [8, -73],
          [-40, -62], [-66, -40], [-68, -24]
        ]
      },
      {
        col: "#a67e58",
        pts: [[-122, 16], [-96, 25], [-74, 20], [-62, 6], [-74, -12], [-104, -12], [-128, 2]]
      },
      {
        col: "#af8864",
        pts: [[-24, -1], [-4, 6], [12, 3], [22, -10], [6, -19], [-18, -15]]
      },
      {
        col: "#a47c57",
        pts: [[94, 15], [124, 24], [144, 14], [148, 2], [126, -10], [96, 0]]
      }
    ];

    c2d.lineJoin = "round";
    landmasses.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.strokeStyle = "rgba(56, 189, 248, 0.25)";
      c2d.lineWidth = 48;
      c2d.stroke();
      c2d.strokeStyle = "rgba(103, 232, 249, 0.44)";
      c2d.lineWidth = 20;
      c2d.stroke();
    });

    landmasses.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.fillStyle = m.col;
      c2d.fill();
    });

    c2d.save();
    c2d.beginPath();
    landmasses.forEach((m) => {
      for (let i = 0; i < m.pts.length; i++) {
        const xy = lonLatToXY(m.pts[i][0], m.pts[i][1], w, h);
        if (i === 0) c2d.moveTo(xy[0], xy[1]);
        else c2d.lineTo(xy[0], xy[1]);
      }
      c2d.closePath();
    });
    c2d.clip();
    for (let i = 0; i < 320; i++) {
      c2d.fillStyle = i % 3 === 0 ? "rgba(124, 78, 48, 0.30)" : (i % 3 === 1 ? "rgba(224, 194, 152, 0.26)" : "rgba(82, 58, 44, 0.22)");
      c2d.beginPath();
      c2d.ellipse(rng() * w, rng() * h, 14 + rng() * 54, 8 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.restore();

    landmasses.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.strokeStyle = "rgba(255, 247, 237, 0.28)";
      c2d.lineWidth = 2.5;
      c2d.stroke();
    });

    const bs = buildLandBumpAndSpec(landmasses.map((m) => m.pts), [
      { width: 20, pts: [[-30, -48], [16, -54], [64, -46], [102, -40]] }
    ], 500023);

    return { map: finishTexture(c, true), emissiveMap: null, bumpMap: bs.bumpMap, specularMap: bs.specularMap };
  }

  function buildPangaeaBundle() {
    const w = 2048;
    const h = 1024;
    const c = makeCanvas(w, h);
    const c2d = c.getContext("2d");
    const rng = makeRng(250033);

    const ocean = c2d.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, "#103562");
    ocean.addColorStop(0.5, "#175494");
    ocean.addColorStop(1, "#103562");
    c2d.fillStyle = ocean;
    c2d.fillRect(0, 0, w, h);

    const pangaeaPts = [
      [-66, 52], [-46, 65], [-16, 70], [22, 71], [66, 63], [106, 48],
      [112, 36], [94, 27], [62, 26], [36, 17], [18, 4], [24, -12],
      [56, -15], [92, -21], [114, -38], [104, -56], [76, -68], [38, -75],
      [-12, -73], [-54, -56], [-72, -28], [-64, -5], [-78, 18], [-74, 38]
    ];

    c2d.lineJoin = "round";
    drawPoly(c2d, pangaeaPts, w, h);
    c2d.strokeStyle = "rgba(56, 189, 248, 0.24)";
    c2d.lineWidth = 36;
    c2d.stroke();
    c2d.strokeStyle = "rgba(103, 232, 249, 0.36)";
    c2d.lineWidth = 14;
    c2d.stroke();

    drawPoly(c2d, pangaeaPts, w, h);
    c2d.fillStyle = "#568b4b";
    c2d.fill();

    const centralRidge = { width: 22, pts: [[-52, -10], [-24, 4], [4, 18], [32, 34], [58, 46]] };

    c2d.save();
    drawPoly(c2d, pangaeaPts, w, h);
    c2d.clip();

    const aridZones = [
      { lon: -18, lat: 20,  rx: 270, ry: 104, col: "rgba(198, 138, 78, 0.88)" },
      { lon: -14, lat: -16, rx: 240, ry: 112, col: "rgba(206, 152, 92, 0.84)" },
      { lon: 48,  lat: 44,  rx: 180, ry: 64,  col: "rgba(182, 138, 86, 0.66)" },
      { lon: 42,  lat: -44, rx: 210, ry: 76,  col: "rgba(176, 146, 94, 0.58)" }
    ];
    aridZones.forEach((z) => {
      const xy = lonLatToXY(z.lon, z.lat, w, h);
      c2d.fillStyle = z.col;
      c2d.beginPath();
      c2d.ellipse(xy[0], xy[1], z.rx, z.ry, 0, 0, Math.PI * 2);
      c2d.fill();
    });

    // Sentral super-fjellkjede
    const traceRidge = () => {
      c2d.beginPath();
      centralRidge.pts.forEach((p, idx) => {
        const xy = lonLatToXY(p[0], p[1], w, h);
        if (idx === 0) c2d.moveTo(xy[0], xy[1]);
        else c2d.lineTo(xy[0], xy[1]);
      });
    };
    c2d.lineCap = "round";
    traceRidge();
    c2d.strokeStyle = "rgba(112, 74, 48, 0.7)";
    c2d.lineWidth = 36;
    c2d.stroke();
    traceRidge();
    c2d.strokeStyle = "rgba(232, 224, 212, 0.55)";
    c2d.lineWidth = 8;
    c2d.stroke();

    for (let i = 0; i < 300; i++) {
      c2d.fillStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.05)" : "rgba(68, 42, 22, 0.08)";
      c2d.beginPath();
      c2d.ellipse(rng() * w, rng() * h, 14 + rng() * 54, 8 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.restore();

    drawPoly(c2d, pangaeaPts, w, h);
    c2d.strokeStyle = "rgba(241, 245, 249, 0.24)";
    c2d.lineWidth = 2.5;
    c2d.stroke();

    const bs = buildLandBumpAndSpec([pangaeaPts], [centralRidge], 250034);
    return { map: finishTexture(c, true), emissiveMap: null, bumpMap: bs.bumpMap, specularMap: bs.specularMap };
  }

  function buildCretaceousBundle() {
    const w = 2048;
    const h = 1024;
    const c = makeCanvas(w, h);
    const c2d = c.getContext("2d");
    const rng = makeRng(660044);

    const ocean = c2d.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, "#145384");
    ocean.addColorStop(0.5, "#1b7ab0");
    ocean.addColorStop(1, "#145384");
    c2d.fillStyle = ocean;
    c2d.fillRect(0, 0, w, h);

    const continents = [
      { col: "#42904a", pts: [[-156, 62], [-134, 67], [-116, 64], [-104, 52], [-100, 32], [-90, 20], [-88, 22], [-104, 21], [-122, 40], [-142, 54]] },
      { col: "#4b9852", pts: [[-86, 54], [-64, 67], [-44, 63], [-54, 44], [-74, 30], [-88, 38]] },
      { col: "#3d8b46", pts: [[-73, 5], [-50, -1], [-34, -18], [-44, -42], [-64, -56], [-72, -32], [-75, -12]] },
      { col: "#5d964f", pts: [[-14, 24], [12, 29], [34, 21], [44, 2], [36, -24], [20, -38], [6, -22], [2, 2], [-14, 10]] },
      { col: "#4d9854", pts: [[-5, 42], [16, 48], [32, 42], [16, 36], [-2, 37]] },
      { col: "#519c57", pts: [[4, 56], [28, 65], [40, 56], [22, 52]] },
      { col: "#46914c", pts: [[44, 56], [76, 69], [126, 71], [164, 62], [148, 42], [122, 24], [94, 20], [64, 34], [46, 42]] },
      { col: "#589d52", pts: [[56, -22], [68, -18], [72, -32], [60, -36]] },
      { col: "#549554", pts: [[94, -44], [136, -42], [156, -54], [132, -74], [40, -78], [-32, -74], [-48, -64], [14, -64], [74, -58]] }
    ];

    c2d.lineJoin = "round";
    continents.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.strokeStyle = "rgba(56, 219, 232, 0.24)";
      c2d.lineWidth = 38;
      c2d.stroke();
      c2d.strokeStyle = "rgba(103, 232, 249, 0.44)";
      c2d.lineWidth = 14;
      c2d.stroke();
    });

    continents.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.fillStyle = m.col;
      c2d.fill();
    });

    c2d.save();
    c2d.beginPath();
    continents.forEach((m) => {
      for (let i = 0; i < m.pts.length; i++) {
        const xy = lonLatToXY(m.pts[i][0], m.pts[i][1], w, h);
        if (i === 0) c2d.moveTo(xy[0], xy[1]);
        else c2d.lineTo(xy[0], xy[1]);
      }
      c2d.closePath();
    });
    c2d.clip();
    for (let i = 0; i < 340; i++) {
      c2d.fillStyle = i % 3 === 0 ? "rgba(28, 120, 60, 0.34)" : (i % 3 === 1 ? "rgba(132, 204, 22, 0.18)" : "rgba(180, 148, 92, 0.14)");
      c2d.beginPath();
      c2d.ellipse(rng() * w, rng() * h, 14 + rng() * 52, 8 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.restore();

    continents.forEach((m) => {
      drawPoly(c2d, m.pts, w, h);
      c2d.strokeStyle = "rgba(241, 245, 249, 0.22)";
      c2d.lineWidth = 2;
      c2d.stroke();
    });

    const bs = buildLandBumpAndSpec(continents.map((m) => m.pts), [
      { width: 18, pts: [[-136, 62], [-116, 48], [-104, 30]] },
      { width: 16, pts: [[-70, -8], [-68, -28], [-64, -50]] }
    ], 660045);

    return { map: finishTexture(c, true), emissiveMap: null, bumpMap: bs.bumpMap, specularMap: bs.specularMap };
  }

  function buildIceAgeBundle() {
    const w = 2048;
    const h = 1024;
    const c = makeCanvas(w, h);
    const c2d = c.getContext("2d");

    if (ctx && ctx.todayTexture && ctx.todayTexture.image) {
      c2d.drawImage(ctx.todayTexture.image, 0, 0, w, h);
    } else {
      c2d.fillStyle = "#195394";
      c2d.fillRect(0, 0, w, h);
    }

    c2d.fillStyle = "rgba(186, 230, 253, 0.14)";
    c2d.fillRect(0, 0, w, h);

    // Landbroer ved −120 m lavere havnivå
    const bridges = [
      [[-2, 51], [8, 53], [6, 57], [-2, 56]],
      [[-176, 62], [-158, 62], [-158, 69], [-176, 69]],
      [[168, 62], [180, 62], [180, 69], [168, 69]]
    ];
    bridges.forEach((pts) => {
      drawPoly(c2d, pts, w, h);
      c2d.fillStyle = "#8a9a7a";
      c2d.fill();
    });

    const iceSheets = [
      [[-146, 68], [-126, 74], [-72, 74], [-54, 52], [-66, 42], [-86, 41], [-108, 44], [-126, 48], [-142, 58]],
      [[-68, 84], [-10, 84], [-4, 62], [-28, 56], [-56, 58]],
      [[-8, 54], [4, 53], [24, 54], [48, 62], [72, 72], [44, 78], [8, 76], [-8, 64]],
      [[5, 45], [15, 45], [16, 48], [6, 48]],
      [[74, 29], [98, 28], [100, 36], [76, 36]],
      [[-75, -40], [-69, -40], [-67, -55], [-74, -55]]
    ];

    c2d.lineJoin = "round";
    iceSheets.forEach((pts) => {
      drawPoly(c2d, pts, w, h);
      c2d.strokeStyle = "rgba(186, 230, 253, 0.72)";
      c2d.lineWidth = 18;
      c2d.stroke();
      c2d.fillStyle = "#f1f7fd";
      c2d.fill();
    });

    c2d.fillStyle = "#e8f2fc";
    c2d.beginPath();
    c2d.moveTo(0, 0);
    c2d.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 20) {
      const edge = 94 + Math.sin(x * 0.01 + 0.5) * 22 + Math.cos(x * 0.025) * 10;
      c2d.lineTo(x, edge);
    }
    c2d.closePath();
    c2d.fill();

    c2d.fillStyle = "#eef6fd";
    c2d.beginPath();
    c2d.moveTo(0, h);
    c2d.lineTo(w, h);
    for (let x = w; x >= 0; x -= 20) {
      const edge = h - (130 + Math.sin(x * 0.009 + 1.8) * 20 + Math.cos(x * 0.025) * 8);
      c2d.lineTo(x, edge);
    }
    c2d.closePath();
    c2d.fill();

    // Oppdatert bumpMap og specularMap med tykke, matte isbreer over dagens kart
    const bw = 1024;
    const bh = 512;
    const bumpC = makeCanvas(bw, bh);
    const bCtx = bumpC.getContext("2d");
    if (ctx && ctx.todayBumpMap && ctx.todayBumpMap.image) {
      bCtx.drawImage(ctx.todayBumpMap.image, 0, 0, bw, bh);
    } else {
      bCtx.fillStyle = "#333333";
      bCtx.fillRect(0, 0, bw, bh);
    }
    iceSheets.forEach((pts) => {
      drawPoly(bCtx, pts, bw, bh);
      bCtx.fillStyle = "#c8c8c8";
      bCtx.fill();
    });

    const specC = makeCanvas(bw, bh);
    const sCtx = specC.getContext("2d");
    if (ctx && ctx.todaySpecularMap && ctx.todaySpecularMap.image) {
      sCtx.drawImage(ctx.todaySpecularMap.image, 0, 0, bw, bh);
    } else {
      sCtx.fillStyle = "#bbbbbb";
      sCtx.fillRect(0, 0, bw, bh);
    }
    iceSheets.forEach((pts) => {
      drawPoly(sCtx, pts, bw, bh);
      sCtx.fillStyle = "#1c1c1c";
      sCtx.fill();
    });
    sCtx.fillStyle = "#222222";
    sCtx.fillRect(0, 0, bw, 52);
    sCtx.fillRect(0, bh - 70, bw, 70);

    return {
      map: finishTexture(c, true),
      emissiveMap: null,
      bumpMap: finishTexture(bumpC, false),
      specularMap: finishTexture(specC, false)
    };
  }

  function getEraBundle(idx) {
    if (idx === 5) {
      return {
        map: ctx ? ctx.todayTexture : null,
        emissiveMap: ctx ? ctx.todayNightMap : null,
        bumpMap: ctx ? ctx.todayBumpMap : null,
        specularMap: ctx ? ctx.todaySpecularMap : null
      };
    }
    if (!eraBundles[idx]) {
      if (idx === 0) eraBundles[idx] = buildHadeanBundle();
      else if (idx === 1) eraBundles[idx] = buildCambrianBundle();
      else if (idx === 2) eraBundles[idx] = buildPangaeaBundle();
      else if (idx === 3) eraBundles[idx] = buildCretaceousBundle();
      else if (idx === 4) eraBundles[idx] = buildIceAgeBundle();
    }
    return eraBundles[idx] || {
      map: ctx ? ctx.todayTexture : null,
      emissiveMap: null,
      bumpMap: ctx ? ctx.todayBumpMap : null,
      specularMap: ctx ? ctx.todaySpecularMap : null
    };
  }

  /* -------------------------------------------------------------
     Store klikkbare 3D-medaljonger (koblet til HoverEarthSpecimens)
     ------------------------------------------------------------- */
  function clearMedallions() {
    if (!medallionGroup) return;
    while (medallionGroup.children.length > 0) {
      const child = medallionGroup.children[0];
      medallionGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      // OBS: Ikke dispose child.material.map her – teksturen er cachet i HoverEarthSpecimens!
      if (child.material) child.material.dispose();
    }
    activeMedallions = [];
    hoveredMedallion = null;
    proximityMedallion = null;
    if (window.HoverEarthSpecimens && typeof window.HoverEarthSpecimens.setHighlighted === "function") {
      window.HoverEarthSpecimens.setHighlighted(null);
    }
    if (!impactState && ctx && ctx.setHoverOverride) {
      ctx.setHoverOverride(null);
    }
  }

  function buildMedallionsForEra(eraIdx) {
    clearMedallions();
    if (!ctx || !medallionGroup || !window.HoverEarthSpecimens) return;

    const defs = window.HoverEarthSpecimens.getSpecimensForEra(eraIdx) || [];
    const R = ctx.radius;

    defs.forEach((def, idx) => {
      const surfPos = lonLatToVec3(def.lon, def.lat, R + 0.16);
      const normal = surfPos.clone().normalize();
      const baseAnchor = normal.clone().multiplyScalar(R + (def.alt || 5.2));

      const lineGeo = new THREE.BufferGeometry().setFromPoints([surfPos, baseAnchor]);
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(def.dotColor),
        transparent: true,
        opacity: 0.82
      });
      const line = new THREE.Line(lineGeo, lineMat);
      medallionGroup.add(line);

      const pinGeo = new THREE.SphereGeometry(0.42, 12, 8);
      const pinMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(def.dotColor),
        transparent: true,
        opacity: 0.95
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.copy(surfPos);
      medallionGroup.add(pin);

      const spriteMat = new THREE.SpriteMaterial({
        map: window.HoverEarthSpecimens.createMedallionTexture(def),
        transparent: true,
        opacity: 1.0,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.copy(baseAnchor);
      sprite.scale.set(8.0, 8.0, 1);
      medallionGroup.add(sprite);

      activeMedallions.push({
        def,
        index: idx,
        normal,
        surfPos,
        baseAnchor,
        sprite,
        line,
        pin,
        frontFactor: 1,
        scaleCurrent: 8.0
      });
    });
  }

  /* -------------------------------------------------------------
     Chicxulub-nedslag i Kritt (utrykking, synlig innflyging & faktakort)
     ------------------------------------------------------------- */
  function createRadialGlowTexture(c0, c1, c2) {
    const c = makeCanvas(128, 128);
    const c2d = c.getContext("2d");
    const g = c2d.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0.0, c0);
    g.addColorStop(0.42, c1);
    g.addColorStop(1.0, c2);
    c2d.fillStyle = g;
    c2d.fillRect(0, 0, 128, 128);
    return finishTexture(c, true);
  }

  function buildImpactRig() {
    if (!ctx || !ctx.spinGroup) return;
    impactGroup = new THREE.Group();
    impactGroup.visible = false;

    // Asteroidegruppe (kantete stein + lyssterk plasma-koma + glødende hale)
    asteroidGroup = new THREE.Group();
    const rockGeo = new THREE.DodecahedronGeometry(1.55, 1);
    const rockMat = new THREE.MeshLambertMaterial({
      color: 0x9a6c4c,
      emissive: 0xf97316,
      emissiveIntensity: 0.55
    });
    asteroidCore = new THREE.Mesh(rockGeo, rockMat);
    asteroidGroup.add(asteroidCore);

    const komaMat = new THREE.SpriteMaterial({
      map: createRadialGlowTexture("rgba(255,253,220,0.95)", "rgba(251,146,60,0.68)", "rgba(234,88,12,0)"),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    asteroidGlow = new THREE.Sprite(komaMat);
    asteroidGlow.scale.set(8.5, 8.5, 1);
    asteroidGroup.add(asteroidGlow);

    const tailGeo = new THREE.ConeGeometry(1.9, 20, 12, 1, true);
    tailGeo.translate(0, 10, 0);
    const tailMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    asteroidTail = new THREE.Mesh(tailGeo, tailMat);
    asteroidGroup.add(asteroidTail);

    impactGroup.add(asteroidGroup);

    // Dobbel ekspanderende sjokkbølgering
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    shockwaveMesh = new THREE.Mesh(ringGeo, ringMat);
    impactGroup.add(shockwaveMesh);

    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    shockwaveOuterMesh = new THREE.Mesh(ringGeo, ringOuterMat);
    impactGroup.add(shockwaveOuterMesh);

    // Glødende kratermerke i Yucatán etter nedslaget
    const craterMat = new THREE.SpriteMaterial({
      map: createRadialGlowTexture("rgba(254,240,138,0.95)", "rgba(234,88,12,0.8)", "rgba(124,45,18,0)"),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    craterGlowSprite = new THREE.Sprite(craterMat);
    craterGlowSprite.scale.set(6.5, 6.5, 1);
    impactGroup.add(craterGlowSprite);

    // Lyssterk nedslags-ildkule
    const fireMat = new THREE.SpriteMaterial({
      map: createRadialGlowTexture("rgba(255,255,240,1)", "rgba(251,146,60,0.88)", "rgba(234,88,12,0)"),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    fireballSprite = new THREE.Sprite(fireMat);
    impactGroup.add(fireballSprite);

    // Globalt støv- og askeslør som brer seg utover og klarner igjen
    const dustGeo = new THREE.SphereGeometry(ctx.radius * 1.028, 40, 26);
    const dustMat = new THREE.MeshLambertMaterial({
      color: 0x3b2a22,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    dustShellMesh = new THREE.Mesh(dustGeo, dustMat);
    impactGroup.add(dustShellMesh);

    ctx.spinGroup.add(impactGroup);
  }

  function playImpactSound(audioCtx) {
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 1.05);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 1.35);
    } catch (_) {}
  }

  function startAsteroidImpact() {
    if (!ctx || !impactGroup) return;
    const R = ctx.radius;
    const hitPoint = lonLatToVec3(IMPACT_LON, IMPACT_LAT, R + 0.2);
    const hitNormal = hitPoint.clone().normalize();
    // Lang, godt synlig innflyging skrått fra høyre/over kloden
    const approachDir = hitNormal.clone().add(new THREE.Vector3(0.58, 0.42, 0.34)).normalize();
    const startPoint = hitPoint.clone().addScaledVector(approachDir, 62);

    shockwaveMesh.position.copy(hitPoint).addScaledVector(hitNormal, 0.22);
    shockwaveMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hitNormal);
    shockwaveMesh.scale.set(0.1, 0.1, 1);

    shockwaveOuterMesh.position.copy(hitPoint).addScaledVector(hitNormal, 0.28);
    shockwaveOuterMesh.quaternion.copy(shockwaveMesh.quaternion);
    shockwaveOuterMesh.scale.set(0.1, 0.1, 1);

    fireballSprite.position.copy(hitPoint).addScaledVector(hitNormal, 0.7);
    craterGlowSprite.position.copy(hitPoint).addScaledVector(hitNormal, 0.45);

    // Beregn ønsket rotasjon så Yucatán glir tydelig frem mot kameraet
    let targetSpinY = ctx.spinGroup.rotation.y;
    if (ctx.camera && ctx.tiltGroup) {
      invTiltQuat.setFromEuler(ctx.tiltGroup.rotation).invert();
      tmpCamLocal.subVectors(ctx.camera.position, ctx.center).applyQuaternion(invTiltQuat);
      const angCam = Math.atan2(tmpCamLocal.x, tmpCamLocal.z);
      const angHit = Math.atan2(hitPoint.x, hitPoint.z);
      const delta = normalizeAngle(angCam - angHit - ctx.spinGroup.rotation.y);
      targetSpinY = ctx.spinGroup.rotation.y + delta;
    }

    impactState = {
      t: 0,
      hitPoint,
      hitNormal,
      startPoint,
      approachDir,
      targetSpinY,
      boomed: false
    };

    impactGroup.visible = true;
    asteroidGroup.visible = true;
    shockwaveMesh.material.opacity = 0;
    shockwaveOuterMesh.material.opacity = 0;
    fireballSprite.material.opacity = 0;
    craterGlowSprite.material.opacity = 0;
    dustShellMesh.material.opacity = 0;

    if (ctx.setHoverOverride) {
      ctx.setHoverOverride(IMPACT_FACT_CARD);
    }
  }

  function stopAsteroidImpact() {
    const wasActive = Boolean(impactState);
    impactState = null;
    if (impactGroup) impactGroup.visible = false;
    if (wasActive) {
      syncHoverCard();
    }
  }

  function updateAsteroidImpact(dt, state) {
    if (!impactState || !impactGroup) return;
    impactState.t += dt;
    const t = impactState.t;

    // 1. Rygg rolig ut til ~74 m de første 2 sekundene så hele kloden og asteroiden er godt synlig
    if (t < 2.2 && state && state.craftPos) {
      tmpRad.set(state.craftPos.x - ctx.center.x, 0, state.craftPos.z - ctx.center.z);
      let horizDist = tmpRad.length();
      if (horizDist < 0.01) {
        tmpRad.set(0, 0, 1);
        horizDist = 1;
      } else {
        tmpRad.divideScalar(horizDist);
      }
      const targetDist = 74;
      if (horizDist < targetDist) {
        const nextDist = THREE.MathUtils.lerp(horizDist, targetDist, 1 - Math.exp(-2.8 * dt));
        state.craftPos.x = ctx.center.x + tmpRad.x * nextDist;
        state.craftPos.z = ctx.center.z + tmpRad.z * nextDist;
      }
      const targetY = ctx.center.y + 4;
      state.craftPos.y = THREE.MathUtils.lerp(state.craftPos.y, targetY, 1 - Math.exp(-2.4 * dt));
    }

    // 2. Innflyging (0 .. IMPACT_HIT_T)
    if (t < IMPACT_HIT_T) {
      const u = t / IMPACT_HIT_T;
      // Lett akselererende innflyging som lar eleven følge asteroiden hele veien inn
      const eased = 0.25 * u + 0.75 * u * u;
      asteroidGroup.position.lerpVectors(impactState.startPoint, impactState.hitPoint, eased);
      asteroidCore.rotation.x += dt * 2.8;
      asteroidCore.rotation.y += dt * 3.4;
      asteroidTail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), impactState.approachDir);

      // Halen flammer mer opp når asteroiden treffer øvre atmosfære
      const heat = THREE.MathUtils.clamp((u - 0.35) / 0.65, 0, 1);
      const glowSize = 6.5 + heat * 6.0;
      asteroidGlow.scale.set(glowSize, glowSize, 1);
      asteroidTail.material.opacity = 0.45 + heat * 0.48;

      if (ctx.spinGroup) {
        ctx.spinGroup.rotation.y = THREE.MathUtils.lerp(
          ctx.spinGroup.rotation.y,
          impactState.targetSpinY,
          1 - Math.exp(-2.6 * dt)
        );
      }
      return;
    }

    // 3. Selve nedslaget ved t = IMPACT_HIT_T
    if (!impactState.boomed) {
      impactState.boomed = true;
      asteroidGroup.visible = false;
      if (state && state.soundOn && state.getAudioCtx) {
        playImpactSound(state.getAudioCtx());
      }
    }

    const post = t - IMPACT_HIT_T;

    // Ildkule-blaff (0 .. 2.5 s etter nedslag)
    if (post < 2.5) {
      const k = post / 2.5;
      const s = 4.5 + Math.sin(Math.min(1, k * 2.3) * Math.PI * 0.5) * 16.5;
      fireballSprite.scale.set(s, s, 1);
      fireballSprite.material.opacity = Math.max(0, 1 - k * k);
    } else {
      fireballSprite.material.opacity = 0;
    }

    // Dobbel ekspanderende sjokkbølge (0 .. 3.2 s)
    if (post < 3.2) {
      const k = post / 3.2;
      const rScale = 1.0 + k * 20.0;
      shockwaveMesh.scale.set(rScale, rScale, 1);
      shockwaveMesh.material.opacity = Math.max(0, (1 - k) * 0.88);

      const k2 = Math.max(0, (post - 0.25) / 2.95);
      const rScale2 = 1.0 + k2 * 16.0;
      shockwaveOuterMesh.scale.set(rScale2, rScale2, 1);
      shockwaveOuterMesh.material.opacity = k2 > 0 ? Math.max(0, (1 - k2) * 0.65) : 0;
    } else {
      shockwaveMesh.material.opacity = 0;
      shockwaveOuterMesh.material.opacity = 0;
    }

    // Glødende kratermerke som dempes gradvis
    craterGlowSprite.material.opacity = Math.max(0, 0.88 * (1 - post / (IMPACT_DURATION - IMPACT_HIT_T)));

    // Globalt støv- og askeslør
    let dustAlpha = 0;
    if (post > 0.45 && post < 2.8) {
      dustAlpha = ((post - 0.45) / 2.35) * 0.58;
    } else if (post >= 2.8 && post < 5.6) {
      dustAlpha = 0.58;
    } else if (post >= 5.6 && post < 8.4) {
      dustAlpha = (1 - (post - 5.6) / 2.8) * 0.58;
    }
    dustShellMesh.material.opacity = Math.max(0, dustAlpha);

    if (t >= IMPACT_DURATION) {
      stopAsteroidImpact();
    }
  }

  /* -------------------------------------------------------------
     Epoke-skifte med myk kryssfade + relieff/atmosfære-tilpasning
     ------------------------------------------------------------- */
  function applyEraVisuals(eraIdx, instant) {
    if (!ctx) return;
    const prevMap = ctx.surfaceMesh && ctx.surfaceMesh.material ? ctx.surfaceMesh.material.map : null;
    const bundle = getEraBundle(eraIdx);
    const vis = ERA_VISUALS[eraIdx] || ERA_VISUALS[5];

    if (!instant && crossfadeMesh && prevMap && prevMap !== bundle.map) {
      crossfadeMesh.material.map = prevMap;
      crossfadeMesh.material.opacity = 1.0;
      crossfadeMesh.material.needsUpdate = true;
      crossfadeMesh.visible = true;
      crossfadeTimer = CROSSFADE_DUR;
    }

    if (typeof ctx.applySurfaceTexture === "function") {
      ctx.applySurfaceTexture(
        bundle.map,
        bundle.emissiveMap,
        vis.emissiveHex,
        vis.emissiveInt,
        bundle.bumpMap,
        vis.bumpScale,
        bundle.specularMap,
        vis.shininess
      );
    }

    if (ctx.cloudMesh && ctx.cloudMesh.material) {
      ctx.cloudMesh.material.opacity = vis.cloudOpacity;
      ctx.cloudMesh.material.color.setHex(vis.cloudHex);
      ctx.cloudMesh.visible = vis.cloudOpacity > 0.02;
    }

    if (ctx.atmoMesh && ctx.atmoMesh.material) {
      ctx.atmoMesh.material.color.setHex(vis.atmoHex);
      ctx.atmoMesh.material.opacity = vis.atmoOpacity;
    }

    if (ctx.haloSprite && ctx.haloSprite.material) {
      ctx.haloSprite.material.color.setHex(vis.atmoHex);
    }

    if (eraIdx !== 3) {
      stopAsteroidImpact();
    }

    buildMedallionsForEra(eraIdx);
  }

  /* -------------------------------------------------------------
     Mus-hover, klikk for stor visning og nærhetsfokus på medaljonger
     ------------------------------------------------------------- */
  function pickMedallionAtPointer() {
    if (!ctx || !ctx.camera || !activeMedallions.length) return null;
    raycaster.setFromCamera(pointerNdc, ctx.camera);
    const candidates = [];
    for (let i = 0; i < activeMedallions.length; i++) {
      if (activeMedallions[i].frontFactor > -0.1) {
        candidates.push(activeMedallions[i].sprite);
      }
    }
    if (!candidates.length) return null;
    const hits = raycaster.intersectObjects(candidates, false);
    if (!hits.length) return null;
    return activeMedallions.find((m) => m.sprite === hits[0].object) || null;
  }

  function bindPointerEvents(domElement) {
    if (!domElement) return;

    domElement.addEventListener("pointermove", (e) => {
      if (!active) return;
      const rect = domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerInside = true;
    });

    domElement.addEventListener("pointerleave", () => {
      pointerInside = false;
      pointerDownPos = null;
      pointerNdc.set(-10, -10);
      if (hoveredMedallion) {
        hoveredMedallion = null;
        domElement.style.cursor = "";
        syncHoverCard();
      }
    });

    domElement.addEventListener("pointerdown", (e) => {
      if (!active || e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    domElement.addEventListener("pointerup", (e) => {
      if (!active || e.button !== 0 || !pointerDownPos) return;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (moved > 8) return;

      const rect = domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const hit = pickMedallionAtPointer();
      if (hit && window.HoverEarthSpecimens && typeof window.HoverEarthSpecimens.openModal === "function") {
        window.HoverEarthSpecimens.openModal(hit.def);
      }
    });
  }

  function syncHoverCard() {
    if (!ctx || !ctx.setHoverOverride) return;
    if (impactState) {
      ctx.setHoverOverride(IMPACT_FACT_CARD);
      return;
    }
    const chosen = hoveredMedallion || proximityMedallion;
    if (window.HoverEarthSpecimens && typeof window.HoverEarthSpecimens.setHighlighted === "function") {
      window.HoverEarthSpecimens.setHighlighted(chosen ? chosen.def.id : null);
    }
    if (!chosen) {
      ctx.setHoverOverride(null);
      return;
    }
    const d = chosen.def;
    ctx.setHoverOverride({
      title: d.title,
      badge: d.badge,
      dotColor: d.dotColor,
      facts: d.facts,
      subLabel: d.subLabel,
      sub: `${d.sub} • Klikk på bildet for stor visning`
    });
  }

  function updateMedallions(dt, state) {
    if (!ctx || !activeMedallions.length) return;
    const cam = ctx.camera;
    const t = (state && state.hoverTime) || 0;
    const craftPos = state ? state.craftPos : null;

    if (cam) {
      tmpDirCam.subVectors(cam.position, ctx.center).normalize();
    }

    let nearestProx = null;
    let nearestDist = 11.2;

    for (let i = 0; i < activeMedallions.length; i++) {
      const m = activeMedallions[i];
      const bob = Math.sin(t * 1.9 + m.index * 2.1) * 0.38;
      m.sprite.position.copy(m.baseAnchor).addScaledVector(m.normal, bob);

      m.sprite.getWorldPosition(tmpMedWorld);
      tmpDirMed.subVectors(tmpMedWorld, ctx.center).normalize();
      const dot = cam ? tmpDirMed.dot(tmpDirCam) : 1;
      m.frontFactor = dot;

      const visAlpha = THREE.MathUtils.clamp((dot + 0.30) / 0.50, 0, 1);
      m.sprite.material.opacity = 0.10 + visAlpha * 0.90;
      m.line.material.opacity = 0.05 + visAlpha * 0.77;
      m.pin.material.opacity = 0.12 + visAlpha * 0.84;

      const isFocused = (hoveredMedallion === m) || (proximityMedallion === m);
      const targetScale = isFocused ? 9.4 : 8.0;
      m.scaleCurrent = THREE.MathUtils.lerp(m.scaleCurrent, targetScale, 1 - Math.exp(-10 * dt));
      m.sprite.scale.set(m.scaleCurrent, m.scaleCurrent, 1);

      if (craftPos && dot > -0.05) {
        const d = craftPos.distanceTo(tmpMedWorld);
        if (d < nearestDist) {
          nearestDist = d;
          nearestProx = m;
        }
      }
    }

    let nextHover = null;
    const modalOpen = window.HoverEarthSpecimens &&
      typeof window.HoverEarthSpecimens.isModalOpen === "function" &&
      window.HoverEarthSpecimens.isModalOpen();

    if (pointerInside && cam && !(state && state.isPaused) && !modalOpen) {
      nextHover = pickMedallionAtPointer();
    }

    const changed = nextHover !== hoveredMedallion || nearestProx !== proximityMedallion;
    hoveredMedallion = nextHover;
    proximityMedallion = nearestProx;

    if (ctx.domElement) {
      ctx.domElement.style.cursor = hoveredMedallion ? "pointer" : "";
    }
    if (changed) {
      syncHoverCard();
    }
  }

  /* -------------------------------------------------------------
     Offentlig API (window.HoverEarthEras)
     ------------------------------------------------------------- */
  window.HoverEarthEras = {
    init(globeCtx) {
      if (initialized) return;
      initialized = true;
      ctx = globeCtx;

      const fadeGeo = new THREE.SphereGeometry(ctx.radius * 1.003, 56, 36);
      const fadeMat = new THREE.MeshLambertMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      crossfadeMesh = new THREE.Mesh(fadeGeo, fadeMat);
      crossfadeMesh.visible = false;
      ctx.spinGroup.add(crossfadeMesh);

      medallionGroup = new THREE.Group();
      ctx.spinGroup.add(medallionGroup);

      buildImpactRig();
      bindPointerEvents(ctx.domElement);

      currentEra = typeof ctx.getEraIndex === "function" ? ctx.getEraIndex() : 5;
      applyEraVisuals(currentEra, true);
    },

    setActive(isActive) {
      active = Boolean(isActive);
      if (!active) {
        hoveredMedallion = null;
        proximityMedallion = null;
        stopAsteroidImpact();
        if (ctx && ctx.domElement) ctx.domElement.style.cursor = "";
        if (ctx && ctx.setHoverOverride) ctx.setHoverOverride(null);
      }
    },

    setEra(eraIdx) {
      const clamped = Math.max(0, Math.min(5, Math.round(Number(eraIdx))));
      if (clamped === currentEra && activeMedallions.length > 0) return;
      currentEra = clamped;
      applyEraVisuals(currentEra, false);
    },

    triggerImpact() {
      if (currentEra !== 3) {
        currentEra = 3;
        applyEraVisuals(3, false);
      }
      startAsteroidImpact();
    },

    update(dt, state) {
      if (!active || !initialized) return;

      if (crossfadeTimer > 0 && crossfadeMesh) {
        crossfadeTimer = Math.max(0, crossfadeTimer - dt);
        crossfadeMesh.material.opacity = crossfadeTimer / CROSSFADE_DUR;
        if (crossfadeTimer <= 0) {
          crossfadeMesh.visible = false;
        }
      }

      updateMedallions(dt, state);
      updateAsteroidImpact(dt, state);
    }
  };
})();