/* HoverSpace – SolarSpace (window.HoverWorlds.solar)
   Pedagogisk 3D-solsystem med ekte sollys, månefaser i sanntid, asteroidebelte,
   heliosentrisk oversiktskart, glassmorfisme-faktakort og valgfri solsystem-quiz. */
(function () {
  "use strict";

  window.HoverWorlds = window.HoverWorlds || {};

  const ECLIPTIC_Y = 32;
  const FACTS_STORAGE_KEY = "hoverspace_solar_facts";
  const ORBITS_STORAGE_KEY = "hoverspace_solar_orbits";
  const ASTEROID_COUNT = 280;
  const STAR_COUNT = 1800;
  const QUIZ_HOLD_TIME = 1.4; // sekunder nær himmellegeme før Sveveboble-quiz åpnes

  // Deterministisk mapping fra quiz.js-spor (4 beacons + 6 rings) til de 10 himmellegemene
  const QUIZ_SLOT_MAP = [
    { targetType: "beacon", targetIndex: 0, bodyId: "earth" },
    { targetType: "beacon", targetIndex: 1, bodyId: "moon" },
    { targetType: "beacon", targetIndex: 2, bodyId: "sun" },
    { targetType: "beacon", targetIndex: 3, bodyId: "mars" },
    { targetType: "ring",   targetIndex: 0, bodyId: "mercury" },
    { targetType: "ring",   targetIndex: 1, bodyId: "venus" },
    { targetType: "ring",   targetIndex: 2, bodyId: "jupiter" },
    { targetType: "ring",   targetIndex: 3, bodyId: "saturn" },
    { targetType: "ring",   targetIndex: 4, bodyId: "uranus" },
    { targetType: "ring",   targetIndex: 5, bodyId: "neptune" }
  ];

  // Innebygd 10-spørsmåls standardquiz for SolarSpace (erstattes dersom lærer legger inn egne spørsmål)
  const DEFAULT_SOLAR_QUIZ = {
    earth: {
      type: "mc3",
      question: "Hva er hovedårsaken til at vi har årstider på Jorda?",
      options: [
        "Jordas aksehelling på 23,4°",
        "At Jorda er nærmest Solen om sommeren",
        "At Månen skygger for Solen"
      ],
      correctIndex: 0,
      explanation: "Aksehellingen gjør at nordlige og sørlige halvkule veksler på å helle mot og bort fra Solen."
    },
    moon: {
      type: "mc3",
      question: "Hvorfor ser vi ulike månefaser fra Jorda?",
      options: [
        "Vi ser ulik andel av Månens belyste dagside",
        "Jorda kaster alltid skygge på Månen",
        "Månen skifter form i løpet av måneden"
      ],
      correctIndex: 0,
      explanation: "Halve Månen er alltid belyst av Solen, men vinkelen vi ser den fra endrer seg gjennom omløpet."
    },
    sun: {
      type: "mc3",
      question: "Hvilken prosess får Solen til å lyse og varme?",
      options: [
        "Kjernefusjon av hydrogen til helium",
        "Forbrenning av oksygen og kull",
        "Elektriske lynstormer på overflaten"
      ],
      correctIndex: 0,
      explanation: "I Solens kjerne smelter hydrogenatomer sammen til helium og frigjør enorme mengder energi."
    },
    mars: {
      type: "mc3",
      question: "Hvorfor kalles Mars «den røde planeten»?",
      options: [
        "Overflaten er rik på jernoksid (rust)",
        "Den er dekket av glødende lava",
        "Atmosfæren består av rød svovelgass"
      ],
      correctIndex: 0,
      explanation: "Støv og bergarter med mye jernoksid gir Mars den karakteristiske rødbrune fargen."
    },
    mercury: {
      type: "yn",
      question: "Påstand: Merkur er den planeten som ligger nærmest Solen.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Merkur er innerst i solsystemet og bruker bare 88 jorddøgn på én runde rundt Solen."
    },
    venus: {
      type: "yn",
      question: "Påstand: Venus roterer baklengs rundt sin egen akse sammenlignet med Jorda.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Venus har retrograd rotasjon, slik at Solen står opp i vest og går ned i øst."
    },
    jupiter: {
      type: "yn",
      question: "Påstand: Jupiter har en fast steinoverflate man kan lande på.",
      options: ["Ja", "Nei"],
      correctIndex: 1,
      explanation: "Jupiter er en gasskjempe som hovedsakelig består av hydrogen og helium uten fast overflate."
    },
    saturn: {
      type: "yn",
      question: "Påstand: Saturns ringer består hovedsakelig av milliarder av is- og steinbiter.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Ringsystemet består av alt fra små støvkorn til store isblokker som går i bane rundt planeten."
    },
    uranus: {
      type: "yn",
      question: "Påstand: Uranus vipper nesten sidelengs (97,8°) i banen sin rundt Solen.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Den ekstreme aksehellingen gjør at Uranus nærmest ruller sidelengs gjennom verdensrommet."
    },
    neptune: {
      type: "yn",
      question: "Påstand: Neptun er den ytterste planeten i solsystemet vårt.",
      options: ["Ja", "Nei"],
      correctIndex: 0,
      explanation: "Neptun ligger over 30 ganger lenger fra Solen enn Jorda og bruker 165 jordår på ett omløp."
    }
  };

  let rootGroup = null;
  let sunLight = null;
  let ambientLight = null;
  let sunMesh = null;
  let asteroidMesh = null;
  let asteroidSeeds = [];

  let worldScale = 1.0;
  let showFacts = true;
  let orbitsEnabled = false;
  let quizEnabled = false; // Starter i fri utforsking uten quiz-ringer
  let externalFollowActive = false; // Undertrykker standard faktakort og quiz-hold under «Følg Jorda»
  let lessonMode = false; // Skjuler hele solsystemet mens et minikurs kjører
  let active = false;
  let initialized = false;

  const bodies = [];
  const bodyById = {};
  let sunBody = null;
  let earthBody = null;
  let moonBody = null;
  let moonOrbitLine = null;
  let moonAngle = 0.85; // Starter i voksende fase så månen er tydelig belyst

  // Quiz-tilstand per himmellegeme (bodyId -> { targetType, targetIndex, question, answered })
  let quizSlots = {};
  let quizTotal = 0;
  let quizDone = 0;
  let activeHoldBodyId = null;
  let holdTimer = 0;
  let lastHoverTime = 0;

  // Faktakort-DOM (selvforsynt stil slik at style.css forblir låst)
  let factCardEl = null;
  let currentFactId = null;
  let dismissedBodyId = null;
  let lastPhaseKey = "";
  let lastFactGrade = "";

  const tempMatrix = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();
  const tempEuler = new THREE.Euler();

  // Pedagogiske planetdata og konsise realfagsfakta
  const PLANET_DEFS = [
    {
      id: "mercury",
      name: "Merkur",
      type: "Steinplanet",
      radius: 2.0,
      orbitRadius: 42,
      startAngle: 2.25,
      orbitPeriod: 90,
      rotSpeed: 0.14,
      tiltDeg: 0.03,
      triggerDist: 15,
      mapColor: "#b8b3ac",
      facts: [
        "Nærmest Solen og minst av de åtte planetene.",
        "Har nesten ingen atmosfære – fra −180 °C om natten til +430 °C om dagen.",
        "Ett år på Merkur tar bare 88 jorddøgn."
      ]
    },
    {
      id: "venus",
      name: "Venus",
      type: "Steinplanet",
      radius: 3.2,
      orbitRadius: 64,
      startAngle: -0.25,
      orbitPeriod: 140,
      rotSpeed: -0.08,
      tiltDeg: 177.4,
      triggerDist: 16,
      mapColor: "#e6cf99",
      facts: [
        "Varmeste planet i solsystemet (ca. 465 °C) på grunn av ekstrem drivhuseffekt.",
        "Roterer baklengs rundt egen akse sammenlignet med de fleste andre planeter.",
        "Nesten like stor som Jorda og dekkes av tette skyer av svovelsyre."
      ]
    },
    {
      id: "earth",
      name: "Jorda",
      type: "Steinplanet",
      radius: 3.6,
      orbitRadius: 104,
      startAngle: 0.62,
      orbitPeriod: 200,
      rotSpeed: (Math.PI * 2) / 24, // ~24 s per døgn for tydelig dag/natt
      tiltDeg: 23.4,
      triggerDist: 19,
      mapColor: "#3882d6",
      facts: [
        "Eneste kjente planet med flytende vann på overflaten og liv.",
        "Aksehellingen på 23,4° gir oss årstidene gjennom året.",
        "Roterer én gang rundt egen akse i døgnet – slik oppstår dag og natt."
      ]
    },
    {
      id: "mars",
      name: "Mars",
      type: "Steinplanet",
      radius: 2.5,
      orbitRadius: 142,
      startAngle: 1.78,
      orbitPeriod: 280,
      rotSpeed: 0.25,
      tiltDeg: 25.2,
      triggerDist: 16,
      mapColor: "#d96b43",
      facts: [
        "Kalles den røde planeten fordi overflaten er rik på jernoksid (rust).",
        "Har solsystemets høyeste vulkan, Olympus Mons (ca. 22 km høy).",
        "Har tynn CO₂-atmosfære, hvite polkalotter og to små måner."
      ]
    },
    {
      id: "jupiter",
      name: "Jupiter",
      type: "Gasskjempe",
      radius: 9.0,
      orbitRadius: 218,
      startAngle: 2.85,
      orbitPeriod: 420,
      rotSpeed: 0.42,
      tiltDeg: 3.1,
      triggerDist: 24,
      mapColor: "#d49a6a",
      facts: [
        "Solsystemets største planet – over 1 300 jordkloder får plass inni.",
        "Består mest av hydrogen og helium, og mangler fast overflate.",
        "Den store røde flekken er en gigantisk storm som har rast i flere hundre år."
      ]
    },
    {
      id: "saturn",
      name: "Saturn",
      type: "Gasskjempe",
      radius: 7.6,
      orbitRadius: 278,
      startAngle: 1.08,
      orbitPeriod: 560,
      rotSpeed: 0.38,
      tiltDeg: 26.7,
      triggerDist: 26,
      mapColor: "#e8d29c",
      ring: { inner: 10.2, outer: 17.5, style: "saturn" },
      facts: [
        "Berømt for sitt brede ringsystem av milliarder av is- og steinbiter.",
        "Har lavere gjennomsnittlig tetthet enn vann.",
        "Har over 140 kjente måner, blant annet Titan med egen tykk atmosfære."
      ]
    },
    {
      id: "uranus",
      name: "Uranus",
      type: "Iskjempe",
      radius: 5.4,
      orbitRadius: 332,
      startAngle: -0.95,
      orbitPeriod: 720,
      rotSpeed: -0.3,
      tiltDeg: 97.8,
      triggerDist: 22,
      mapColor: "#78d2de",
      ring: { inner: 7.2, outer: 8.8, style: "uranus" },
      facts: [
        "Vipper hele 97,8° og ruller nærmest sidelengs i banen sin rundt Solen.",
        "Metangass i øvre atmosfære gir den kjølige turkisblå fargen.",
        "Har et tynt, mørkt ringsystem og temperaturer ned mot −220 °C."
      ]
    },
    {
      id: "neptune",
      name: "Neptun",
      type: "Iskjempe",
      radius: 5.2,
      orbitRadius: 380,
      startAngle: -2.25,
      orbitPeriod: 900,
      rotSpeed: 0.32,
      tiltDeg: 28.3,
      triggerDist: 22,
      mapColor: "#3b6ef0",
      facts: [
        "Ytterste planet i solsystemet – over 30 ganger lenger fra Solen enn Jorda.",
        "Har solsystemets sterkeste vinder, over 2 000 km/t.",
        "Bruker hele 165 jordår på én runde rundt Solen."
      ]
    }
  ];

  const SUN_META = {
    id: "sun",
    name: "Solen",
    type: "Stjerne (G-type)",
    radius: 13.0,
    triggerDist: 28,
    mapColor: "#fbbf24",
    facts: [
      "Utgjør hele 99,86 % av all masse i solsystemet.",
      "Produserer lys og varme ved kjernefusjon av hydrogen til helium.",
      "Overflaten er rundt 5 500 °C – lyset bruker ca. 8 minutter til Jorda."
    ]
  };

  const MOON_META = {
    id: "moon",
    name: "Månen",
    type: "Jordas naturlige satellitt",
    radius: 1.6,
    baseOrbitRadius: 13.0,
    orbitPeriod: 48, // ~48 s per runde – behagelig for å studere faser
    triggerDist: 11,
    mapColor: "#cbd5e1",
    facts: [
      "Lyser ikke selv – vi ser sollys som reflekteres fra månens overflate.",
      "Månefasene oppstår når vi ser ulik andel av dagsiden under månens omløp.",
      "Tyngdekraften fra Månen skaper flo og fjære på Jorda."
    ]
  };

  /* -------------------------------------------------------------
     Lagring av lærerinnstillinger
     ------------------------------------------------------------- */
  function loadBool(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      if (v === "1") return true;
      if (v === "0") return false;
    } catch (_) {}
    return fallback;
  }

  function saveBool(key, value) {
    try {
      localStorage.setItem(key, value ? "1" : "0");
    } catch (_) {}
  }

  function getActiveGradeId() {
    if (window.HoverGradeMode && typeof window.HoverGradeMode.getGrade === "function") {
      return window.HoverGradeMode.getGrade();
    }
    return "5-7";
  }

  /* -------------------------------------------------------------
     Deterministisk pseudo-tilfeldig tallgenerator for teksturer
     ------------------------------------------------------------- */
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* -------------------------------------------------------------
     Prosedyrelle CanvasTexture-overflater (null eksterne filer)
     ------------------------------------------------------------- */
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

  function createSunTexture() {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext("2d");
    const rng = makeRng(101);

    const grad = ctx.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0, "#ff8b1f");
    grad.addColorStop(0.5, "#ffd04d");
    grad.addColorStop(1, "#ff8b1f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < 420; i++) {
      const x = rng() * c.width;
      const y = rng() * c.height;
      const r = 4 + rng() * 18;
      const bright = rng() > 0.42;
      ctx.fillStyle = bright
        ? `rgba(255, 248, 204, ${0.14 + rng() * 0.22})`
        : `rgba(234, 88, 12, ${0.12 + rng() * 0.18})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return finishTexture(c);
  }

  function createGlowTexture(innerHex, midHex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    g.addColorStop(0, innerHex);
    g.addColorStop(0.32, midHex);
    g.addColorStop(0.7, "rgba(255, 130, 30, 0.12)");
    g.addColorStop(1, "rgba(255, 100, 10, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return finishTexture(c);
  }

  function createCrateredTexture(seed, baseHex, darkHex, lightHex, mariaCount) {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext("2d");
    const rng = makeRng(seed);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < mariaCount; i++) {
      const x = rng() * c.width;
      const y = 30 + rng() * (c.height - 60);
      const rx = 24 + rng() * 52;
      const ry = 16 + rng() * 34;
      ctx.fillStyle = darkHex;
      ctx.globalAlpha = 0.34 + rng() * 0.28;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    for (let i = 0; i < 110; i++) {
      const x = rng() * c.width;
      const y = 14 + rng() * (c.height - 28);
      const r = 2.2 + rng() * 11;
      ctx.fillStyle = lightHex;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.8, r + 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkHex;
      ctx.globalAlpha = 0.32 + rng() * 0.22;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return finishTexture(c);
  }

  function createBandedTexture(seed, palette, hasRedSpot, softClouds) {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext("2d");
    const rng = makeRng(seed);

    const bands = softClouds ? 14 : 22;
    for (let i = 0; i < bands; i++) {
      const y0 = (i / bands) * c.height;
      const h = c.height / bands + 2;
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(0, y0, c.width, h);
    }

    for (let i = 0; i < 36; i++) {
      const y = rng() * c.height;
      const amp = softClouds ? 3 + rng() * 6 : 2 + rng() * 4;
      const freq = 0.02 + rng() * 0.03;
      const phase = rng() * Math.PI * 2;
      ctx.strokeStyle = palette[Math.floor(rng() * palette.length)];
      ctx.globalAlpha = softClouds ? 0.32 : 0.42;
      ctx.lineWidth = 2 + rng() * 8;
      ctx.beginPath();
      for (let x = 0; x <= c.width; x += 8) {
        const yy = y + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    if (hasRedSpot) {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#c84b31";
      ctx.beginPath();
      ctx.ellipse(320, 154, 30, 17, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f2dec4";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    return finishTexture(c);
  }

  // Tegner Jorda i flat skandinavisk atlas-stil (1024×512) én gang ved oppstart
  function createEarthAtlasTexture() {
    const w = 1024;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");

    const lonToX = (lon) => ((lon + 180) / 360) * w;
    const latToY = (lat) => ((90 - lat) / 180) * h;

    // 1. Havflate i ren skandinavisk atlas-blå
    ctx.fillStyle = "#8ab4d8";
    ctx.fillRect(0, 0, w, h);

    // Subtil breddegradslinje (ekvator)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = 1;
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

      // Myk kystskyggeslag
      ctx.save();
      ctx.shadowColor = "rgba(30, 64, 104, 0.22)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 1.5;
      ctx.fillStyle = "#dfe6d5";
      ctx.strokeStyle = "#6c7f6e";
      ctx.lineWidth = 1.15;
      ctx.lineJoin = "round";

      for (let i = 0; i < mapData.land.length; i++) {
        traceRings(mapData.land[i]);
        ctx.fill("nonzero");
        ctx.stroke();
      }
      ctx.restore();

      // Store innsjøer i havblå tone
      if (Array.isArray(mapData.lakes)) {
        ctx.fillStyle = "#8ab4d8";
        ctx.strokeStyle = "#6c7f6e";
        ctx.lineWidth = 0.85;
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
          ctx.stroke();
        }
      }
    }

    return finishTexture(c);
  }

  function createMarsTexture() {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext("2d");
    const rng = makeRng(404);

    ctx.fillStyle = "#c9643b";
    ctx.fillRect(0, 0, c.width, c.height);

    for (let i = 0; i < 38; i++) {
      ctx.fillStyle = i % 3 === 0 ? "#8f3d22" : "#e08b5e";
      ctx.globalAlpha = 0.26 + rng() * 0.24;
      ctx.beginPath();
      ctx.ellipse(
        rng() * c.width,
        20 + rng() * (c.height - 40),
        16 + rng() * 46,
        10 + rng() * 22,
        rng() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, c.width, 10);
    ctx.fillRect(0, c.height - 10, c.width, 10);
    ctx.globalAlpha = 1;
    return finishTexture(c);
  }

  function createRingTexture(style) {
    const c = makeCanvas(256, 16);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);

    if (style === "saturn") {
      for (let x = 0; x < 256; x++) {
        const u = x / 255;
        let alpha = 0;
        let col = "#e6d2a4";
        if (u > 0.05 && u < 0.22) {
          alpha = 0.32;
          col = "#b8a37e";
        } else if (u >= 0.22 && u < 0.62) {
          alpha = 0.78 + 0.14 * Math.sin(u * 90);
          col = u > 0.45 ? "#f5e9cb" : "#e3cca0";
        } else if (u >= 0.62 && u < 0.68) {
          alpha = 0.06;
          col = "#3b3428";
        } else if (u >= 0.68 && u < 0.96) {
          alpha = 0.62 + 0.14 * Math.cos(u * 110);
          col = "#dcc79c";
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillRect(x, 0, 1, 16);
      }
    } else {
      for (let x = 0; x < 256; x++) {
        const u = x / 255;
        const band = Math.sin(u * 55) > 0.45 && u > 0.12 && u < 0.92;
        ctx.fillStyle = "#a5e8f0";
        ctx.globalAlpha = band ? 0.34 : 0.05;
        ctx.fillRect(x, 0, 1, 16);
      }
    }
    ctx.globalAlpha = 1;
    return finishTexture(c);
  }

  function createRadialRingGeometry(innerR, outerR, segments) {
    const geo = new THREE.RingGeometry(innerR, outerR, segments || 64, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const u = (v.length() - innerR) / (outerR - innerR);
      uv.setXY(i, Math.max(0, Math.min(1, u)), 0.5);
    }
    uv.needsUpdate = true;
    return geo;
  }

  function createPlanetTexture(id) {
    if (id === "mercury") return createCrateredTexture(11, "#aba69e", "#6d6861", "#d4d0c8", 5);
    if (id === "venus") return createBandedTexture(22, ["#f3e7c8", "#e8d5a8", "#d7b574", "#ebdcb8"], false, true);
    if (id === "earth") return createEarthAtlasTexture();
    if (id === "mars") return createMarsTexture();
    if (id === "jupiter") return createBandedTexture(55, ["#e8dac3", "#c98e5b", "#f0e3ce", "#a65e3e", "#d6a77a"], true, false);
    if (id === "saturn") return createBandedTexture(66, ["#f4e8c6", "#e8d4a2", "#d8be85", "#efe1bc"], false, true);
    if (id === "uranus") return createBandedTexture(77, ["#95e4ec", "#78ceda", "#65becb", "#88dce6"], false, true);
    if (id === "neptune") return createBandedTexture(88, ["#3c6ff0", "#2653d1", "#5a8bf5", "#1f45b5"], false, false);
    return createCrateredTexture(99, "#cfcfc9", "#787c82", "#eaeae4", 9);
  }

  function createOrbitLine(radius, colorHex, opacity, segments) {
    const pts = [];
    const segs = segments || 128;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: opacity
    });
    return new THREE.LineLoop(geo, mat);
  }

  // Lettkjørt 3D-quizmarkør rundt hvert himmellegeme (kun synlig når quiz-modus er på)
  function createQuizMarkerRing(bodyRadius, extraOuter) {
    const ringR = Math.max(bodyRadius * 1.48, bodyRadius + 1.8, extraOuter || 0);
    const tubeR = Math.max(0.14, Math.min(0.38, bodyRadius * 0.045));
    const geo = new THREE.TorusGeometry(ringR, tubeR, 10, 48);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.visible = false;
    return mesh;
  }

  function registerBody(entry) {
    bodies.push(entry);
    bodyById[entry.id] = entry;
  }

  function loadDefaultQuiz() {
    quizSlots = {};
    quizTotal = 0;
    quizDone = 0;
    activeHoldBodyId = null;
    holdTimer = 0;

    QUIZ_SLOT_MAP.forEach((m) => {
      const q = DEFAULT_SOLAR_QUIZ[m.bodyId];
      if (q) {
        quizSlots[m.bodyId] = {
          targetType: m.targetType,
          targetIndex: m.targetIndex,
          question: { ...q, options: [...q.options] },
          answered: false
        };
        quizTotal += 1;
      }
    });
    syncQuizMarkerVisuals(lastHoverTime);
  }

  /* -------------------------------------------------------------
     Bygg 3D-verdenen (1 stjernekall + 1 asteroidekall + 10 kropper)
     ------------------------------------------------------------- */
  function buildStarfield() {
    const rng = makeRng(2026);
    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xcfe4ff),
      new THREE.Color(0xffe8c2),
      new THREE.Color(0xdbeafe)
    ];

    for (let i = 0; i < STAR_COUNT; i++) {
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const sqrtOneMinusU2 = Math.sqrt(Math.max(0, 1 - u * u));
      const dist = 920 + rng() * 520;

      positions[i * 3] = dist * sqrtOneMinusU2 * Math.cos(theta);
      positions[i * 3 + 1] = ECLIPTIC_Y + dist * u;
      positions[i * 3 + 2] = dist * sqrtOneMinusU2 * Math.sin(theta);

      const c = palette[Math.floor(rng() * palette.length)];
      const dim = 0.6 + rng() * 0.4;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.8,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });

    const stars = new THREE.Points(geo, mat);
    rootGroup.add(stars);
  }

  function buildSun() {
    const sunGroup = new THREE.Group();
    sunGroup.position.set(0, ECLIPTIC_Y, 0);

    const sunGeo = new THREE.SphereGeometry(SUN_META.radius, 36, 24);
    const sunMat = new THREE.MeshBasicMaterial({ map: createSunTexture() });
    sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunGroup.add(sunMesh);

    const glowMat = new THREE.SpriteMaterial({
      map: createGlowTexture("rgba(255, 248, 210, 0.95)", "rgba(255, 184, 48, 0.45)"),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(SUN_META.radius * 4.4, SUN_META.radius * 4.4, 1);
    sunGroup.add(glow);

    const quizRing = createQuizMarkerRing(SUN_META.radius, SUN_META.radius + 5.5);
    sunGroup.add(quizRing);

    sunLight = new THREE.PointLight(0xfff6e0, 1.9, 0, 0);
    sunLight.position.set(0, 0, 0);
    sunGroup.add(sunLight);

    ambientLight = new THREE.AmbientLight(0x243452, 0.24);
    rootGroup.add(ambientLight);

    rootGroup.add(sunGroup);

    sunBody = {
      id: SUN_META.id,
      meta: SUN_META,
      radius: SUN_META.radius,
      triggerDist: SUN_META.triggerDist,
      pos: new THREE.Vector3(0, ECLIPTIC_Y, 0),
      group: sunGroup,
      quizRing
    };
    registerBody(sunBody);
  }

  function buildPlanetsAndMoon() {
    PLANET_DEFS.forEach((def) => {
      const orbitLine = createOrbitLine(def.orbitRadius, 0x8bb8ff, 0.16, 128);
      orbitLine.position.y = ECLIPTIC_Y;
      rootGroup.add(orbitLine);

      const planetGroup = new THREE.Group();
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(def.tiltDeg);
      planetGroup.add(tiltGroup);

      // Per-piksel belysning (specular: 0 = helt matt) gir jevn dag/natt-grense uten hakker
      const geo = new THREE.SphereGeometry(def.radius, 48, 32);
      const mat = new THREE.MeshPhongMaterial({
        map: createPlanetTexture(def.id),
        specular: 0x000000,
        shininess: 0
      });
      const mesh = new THREE.Mesh(geo, mat);
      tiltGroup.add(mesh);

      if (def.id === "earth") {
        const atmoGeo = new THREE.SphereGeometry(def.radius * 1.055, 48, 32);
        const atmoMat = new THREE.MeshBasicMaterial({
          color: 0x6cc4ff,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        tiltGroup.add(new THREE.Mesh(atmoGeo, atmoMat));
      }

      if (def.ring) {
        const ringGeo = createRadialRingGeometry(def.ring.inner, def.ring.outer, 72);
        const ringMat = new THREE.MeshBasicMaterial({
          map: createRingTexture(def.ring.style),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: def.ring.style === "saturn" ? 0.92 : 0.72,
          depthWrite: false
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        tiltGroup.add(ringMesh);
      }

      const extraOuter = def.ring ? def.ring.outer + 1.4 : 0;
      const quizRing = createQuizMarkerRing(def.radius, extraOuter);
      planetGroup.add(quizRing);

      rootGroup.add(planetGroup);

      const entry = {
        id: def.id,
        meta: def,
        radius: def.radius,
        baseOrbitRadius: def.orbitRadius,
        angle: def.startAngle,
        angularSpeed: (Math.PI * 2) / def.orbitPeriod,
        rotSpeed: def.rotSpeed,
        triggerDist: def.triggerDist,
        pos: new THREE.Vector3(),
        group: planetGroup,
        mesh,
        orbitLine,
        quizRing
      };
      registerBody(entry);

      if (def.id === "earth") {
        earthBody = entry;

        moonOrbitLine = createOrbitLine(MOON_META.baseOrbitRadius, 0xcbd5e1, 0.34, 64);
        planetGroup.add(moonOrbitLine);

        const moonGroup = new THREE.Group();
        const moonGeo = new THREE.SphereGeometry(MOON_META.radius, 36, 24);
        const moonMat = new THREE.MeshPhongMaterial({
          map: createCrateredTexture(707, "#d4d4ce", "#6b7078", "#efefef", 10),
          specular: 0x000000,
          shininess: 0
        });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonGroup.add(moonMesh);

        const moonQuizRing = createQuizMarkerRing(MOON_META.radius, MOON_META.radius + 1.5);
        moonGroup.add(moonQuizRing);

        rootGroup.add(moonGroup);

        moonBody = {
          id: MOON_META.id,
          meta: MOON_META,
          radius: MOON_META.radius,
          triggerDist: MOON_META.triggerDist,
          pos: new THREE.Vector3(),
          group: moonGroup,
          mesh: moonMesh,
          quizRing: moonQuizRing
        };
        registerBody(moonBody);
      }
    });
  }

  function buildAsteroidBelt() {
    const rng = makeRng(808);
    const geo = new THREE.DodecahedronGeometry(0.65, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x9b9388 });
    asteroidMesh = new THREE.InstancedMesh(geo, mat, ASTEROID_COUNT);
    asteroidSeeds = [];

    for (let i = 0; i < ASTEROID_COUNT; i++) {
      asteroidSeeds.push({
        baseR: 166 + rng() * 20,
        angle: rng() * Math.PI * 2,
        yOff: (rng() - 0.5) * 7.0,
        sx: 0.45 + rng() * 1.15,
        sy: 0.4 + rng() * 0.95,
        sz: 0.45 + rng() * 1.15,
        rx: rng() * Math.PI * 2,
        ry: rng() * Math.PI * 2,
        rz: rng() * Math.PI * 2
      });
    }

    updateAsteroidMatrices(0);
    rootGroup.add(asteroidMesh);
  }

  function updateAsteroidMatrices(beltAngleOffset) {
    if (!asteroidMesh) return;
    for (let i = 0; i < asteroidSeeds.length; i++) {
      const a = asteroidSeeds[i];
      const r = a.baseR * worldScale;
      const ang = a.angle + beltAngleOffset;
      tempPos.set(Math.cos(ang) * r, ECLIPTIC_Y + a.yOff, -Math.sin(ang) * r);
      tempEuler.set(a.rx, a.ry + beltAngleOffset * 2, a.rz);
      tempQuat.setFromEuler(tempEuler);
      tempScale.set(a.sx, a.sy, a.sz);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      asteroidMesh.setMatrixAt(i, tempMatrix);
    }
    asteroidMesh.instanceMatrix.needsUpdate = true;
  }

  function getMoonOrbitRadius() {
    return MOON_META.baseOrbitRadius * (0.75 + 0.25 * worldScale);
  }

  function updateBodyPositions() {
    bodies.forEach((b) => {
      if (b.id === "sun" || b.id === "moon") return;
      const r = b.baseOrbitRadius * worldScale;
      const x = Math.cos(b.angle) * r;
      const z = -Math.sin(b.angle) * r;
      b.pos.set(x, ECLIPTIC_Y, z);
      b.group.position.copy(b.pos);
      if (b.orbitLine) {
        b.orbitLine.scale.set(worldScale, 1, worldScale);
      }
    });

    if (earthBody && moonBody) {
      const mr = getMoonOrbitRadius();
      const mx = earthBody.pos.x + Math.cos(moonAngle) * mr;
      const mz = earthBody.pos.z - Math.sin(moonAngle) * mr;
      moonBody.pos.set(mx, ECLIPTIC_Y, mz);
      moonBody.group.position.copy(moonBody.pos);
      moonBody.mesh.rotation.y = moonAngle + Math.PI;
      if (moonOrbitLine) {
        const ratio = mr / MOON_META.baseOrbitRadius;
        moonOrbitLine.scale.set(ratio, 1, ratio);
      }
    }
  }

  /* -------------------------------------------------------------
     Quiz-håndtering i SolarSpace (3D-markører, sveveteller, status)
     ------------------------------------------------------------- */
  function syncQuizMarkerVisuals(hoverTime) {
    const pulse = 0.5 + 0.5 * Math.sin((hoverTime || 0) * 3.8);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.quizRing) continue;
      const slot = quizSlots[b.id];
      if (!quizEnabled || !slot) {
        b.quizRing.visible = false;
        continue;
      }
      b.quizRing.visible = true;
      if (slot.answered) {
        // Grønn ring på besvarte spørsmål
        b.quizRing.material.color.setHex(0x10b981);
        b.quizRing.material.opacity = 0.55;
        b.quizRing.scale.set(1, 1, 1);
      } else {
        // Rød pulserende ring på ubesvarte spørsmål
        b.quizRing.material.color.setHex(0xef4444);
        b.quizRing.material.opacity = 0.55 + pulse * 0.4;
        const s = 1 + pulse * 0.08;
        b.quizRing.scale.set(s, s, 1);
      }
    }
  }

  function updateQuizProximity(dt, state) {
    if (!active || lessonMode || !quizEnabled || quizTotal === 0 || state.isPaused || externalFollowActive) {
      activeHoldBodyId = null;
      holdTimer = 0;
      if (state.hideProgress) state.hideProgress();
      return;
    }

    let chosen = null;
    let bestScore = Infinity;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const slot = quizSlots[b.id];
      if (!slot || slot.answered) continue;

      const surfaceDist = state.craftPos.distanceTo(b.pos) - b.radius;
      const limit = b.triggerDist + (activeHoldBodyId === b.id ? 2.0 : 0);
      if (surfaceDist <= limit) {
        const score = b.id === "moon" ? surfaceDist * 0.72 : surfaceDist;
        if (score < bestScore) {
          bestScore = score;
          chosen = b;
        }
      }
    }

    if (chosen) {
      if (activeHoldBodyId !== chosen.id) {
        activeHoldBodyId = chosen.id;
        holdTimer = 0;
      }
      holdTimer += dt;
      const ratio = Math.min(1, holdTimer / QUIZ_HOLD_TIME);
      if (state.showProgress) {
        state.showProgress(ratio, `Åpner quiz ved ${chosen.meta.name}… ${Math.round(ratio * 100)} %`);
      }

      if (holdTimer >= QUIZ_HOLD_TIME) {
        const slot = quizSlots[chosen.id];
        activeHoldBodyId = null;
        holdTimer = 0;
        if (state.hideProgress) state.hideProgress();
        hideFactCard();
        if (state.openQuiz && slot) {
          state.openQuiz(slot.targetType, slot.targetIndex, slot.question, chosen.meta.name);
        }
      }
    } else {
      activeHoldBodyId = null;
      holdTimer = 0;
      if (state.hideProgress) state.hideProgress();
    }
  }

  /* -------------------------------------------------------------
     Sanntidsberegning av månefase ut fra 3D-vinkelen Sol–Jord–Måne
     ------------------------------------------------------------- */
  function computeMoonPhase() {
    if (!sunBody || !earthBody || !moonBody) {
      return { name: "Voksende halvmåne", pct: 50, phaseRad: Math.PI / 2 };
    }
    const ux = sunBody.pos.x - earthBody.pos.x;
    const uz = sunBody.pos.z - earthBody.pos.z;
    const uLen = Math.hypot(ux, uz) || 1;
    const vx = moonBody.pos.x - earthBody.pos.x;
    const vz = moonBody.pos.z - earthBody.pos.z;
    const vLen = Math.hypot(vx, vz) || 1;

    const nux = ux / uLen;
    const nuz = uz / uLen;
    const nvx = vx / vLen;
    const nvz = vz / vLen;

    const dot = nux * nvx + nuz * nvz;
    const crossY = nuz * nvx - nux * nvz;
    let phaseRad = Math.atan2(crossY, dot);
    if (phaseRad < 0) phaseRad += Math.PI * 2;

    const pct = Math.round(((1 - Math.cos(phaseRad)) * 0.5) * 100);
    const deg = (phaseRad * 180) / Math.PI;

    let name = "Nymåne";
    if (deg < 22.5 || deg >= 337.5) name = "Nymåne";
    else if (deg < 67.5) name = "Voksende sigd";
    else if (deg < 112.5) name = "Første kvarter (voksende halvmåne)";
    else if (deg < 157.5) name = "Voksende måne";
    else if (deg < 202.5) name = "Fullmåne";
    else if (deg < 247.5) name = "Minkende måne";
    else if (deg < 292.5) name = "Siste kvarter (minkende halvmåne)";
    else name = "Minkende sigd";

    return { name, pct, phaseRad };
  }

  function buildMoonPhaseSvg(phaseRad) {
    const p = ((phaseRad / (Math.PI * 2)) % 1 + 1) % 1;
    const rx = Math.abs(Math.cos(phaseRad)) * 10;
    let litShape = "";

    if (p > 0.02 && p < 0.98) {
      if (Math.abs(p - 0.5) < 0.02) {
        litShape = '<circle cx="12" cy="12" r="10" fill="#f8fafc" />';
      } else if (p < 0.5) {
        const sweepInner = p < 0.25 ? 0 : 1;
        litShape = `<path d="M 12 2 A 10 10 0 0 1 12 22 A ${rx.toFixed(2)} 10 0 0 ${sweepInner} 12 2 Z" fill="#f8fafc" />`;
      } else {
        const sweepInner = p < 0.75 ? 0 : 1;
        litShape = `<path d="M 12 2 A 10 10 0 0 0 12 22 A ${rx.toFixed(2)} 10 0 0 ${sweepInner} 12 2 Z" fill="#f8fafc" />`;
      }
    }

    return `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#1e293b" stroke="rgba(148,163,184,0.55)" stroke-width="1" />
      ${litShape}
    </svg>`;
  }

  /* -------------------------------------------------------------
     Selvforsynt glassmorfisme-faktakort (vises også i fullskjerm)
     ------------------------------------------------------------- */
  function ensureFactCardDom() {
    if (factCardEl) return;

    const style = document.createElement("style");
    style.id = "solar-fact-styles";
    style.textContent = `
      #solar-fact-card {
        position: fixed;
        left: 50%;
        bottom: 22px;
        transform: translateX(-50%) translateY(10px);
        z-index: 25;
        width: min(440px, calc(100vw - 32px));
        padding: 14px 18px 15px;
        border-radius: 16px;
        background: rgba(12, 20, 38, 0.78);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(148, 197, 255, 0.28);
        box-shadow: 0 12px 34px rgba(2, 6, 23, 0.45);
        color: #f1f5f9;
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.28s ease, transform 0.28s ease;
      }
      #solar-fact-card.visible {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .sf-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 8px;
      }
      .sf-title-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .sf-dot {
        width: 11px;
        height: 11px;
        border-radius: 50%;
        box-shadow: 0 0 10px currentColor;
        flex-shrink: 0;
      }
      .sf-name {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: #ffffff;
      }
      .sf-head-right {
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .sf-type {
        font-size: 11px;
        font-weight: 500;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(125, 211, 252, 0.28);
        color: #bae6fd;
        white-space: nowrap;
      }
      .sf-close-btn {
        pointer-events: auto;
        border: 1px solid rgba(148, 197, 255, 0.26);
        background: rgba(30, 41, 59, 0.72);
        color: #cbd5e1;
        border-radius: 8px;
        padding: 3px 8px;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.2;
        cursor: pointer;
        transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
      }
      .sf-close-btn:hover {
        background: rgba(51, 65, 85, 0.92);
        color: #ffffff;
        border-color: rgba(186, 230, 253, 0.45);
      }
      .sf-list {
        margin: 0;
        padding-left: 16px;
        font-size: 12.5px;
        line-height: 1.48;
        color: #e2e8f0;
      }
      .sf-list li {
        margin-bottom: 3px;
      }
      .sf-list li:last-child {
        margin-bottom: 0;
      }
      .sf-phase-row {
        margin-top: 10px;
        padding-top: 9px;
        border-top: 1px solid rgba(148, 197, 255, 0.2);
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .sf-phase-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .sf-phase-meta {
        display: flex;
        flex-direction: column;
        line-height: 1.25;
      }
      .sf-phase-label {
        font-size: 10.5px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #93c5fd;
        font-weight: 600;
      }
      .sf-phase-val {
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);

    factCardEl = document.createElement("aside");
    factCardEl.id = "solar-fact-card";
    factCardEl.setAttribute("aria-live", "polite");
    factCardEl.addEventListener("click", (ev) => {
      const btn = ev.target && ev.target.closest && ev.target.closest("[data-sf-close]");
      if (!btn) return;
      if (currentFactId) {
        dismissedBodyId = currentFactId;
      }
      hideFactCard();
    });
    document.body.appendChild(factCardEl);
  }

  function hideFactCard() {
    currentFactId = null;
    lastPhaseKey = "";
    lastFactGrade = "";
    if (factCardEl) {
      factCardEl.classList.remove("visible");
    }
  }

  function renderFactCard(body) {
    ensureFactCardDom();
    const meta = body.meta;
    const gradeId = getActiveGradeId();
    const copy =
      window.HoverGradeFactTexts && typeof window.HoverGradeFactTexts.getSolarBodyCopy === "function"
        ? window.HoverGradeFactTexts.getSolarBodyCopy(meta, gradeId)
        : meta;

    const isEarthMoon = body.id === "earth" || body.id === "moon";
    const phase = isEarthMoon ? computeMoonPhase() : null;
    const phaseKey = phase ? `${phase.name}|${phase.pct}` : "";

    if (currentFactId === body.id && phaseKey === lastPhaseKey && gradeId === lastFactGrade) {
      factCardEl.classList.add("visible");
      return;
    }

    currentFactId = body.id;
    lastPhaseKey = phaseKey;
    lastFactGrade = gradeId;

    const listHtml = (copy.facts || meta.facts).map((f) => `<li>${f}</li>`).join("");
    const phaseHtml = phase
      ? `<div class="sf-phase-row">
           <div class="sf-phase-icon">${buildMoonPhaseSvg(phase.phaseRad)}</div>
           <div class="sf-phase-meta">
             <span class="sf-phase-label">Månefase akkurat nå (sett fra Jorda)</span>
             <span class="sf-phase-val">${phase.name} • ${phase.pct} % belyst</span>
           </div>
         </div>`
      : "";

    factCardEl.innerHTML = `
      <div class="sf-head">
        <div class="sf-title-wrap">
          <span class="sf-dot" style="background:${meta.mapColor}; color:${meta.mapColor};"></span>
          <h3 class="sf-name">${copy.name || meta.name}</h3>
        </div>
        <div class="sf-head-right">
          <span class="sf-type">${copy.type || meta.type}</span>
          <button type="button" class="sf-close-btn" data-sf-close="1" aria-label="Lukk faktakort">Lukk ✕</button>
        </div>
      </div>
      <ul class="sf-list">${listHtml}</ul>
      ${phaseHtml}
    `;
    factCardEl.classList.add("visible");
  }

  function refreshOpenFactCard() {
    if (!active || !currentFactId || !factCardEl || !factCardEl.classList.contains("visible")) return;
    const body = bodyById[currentFactId];
    if (body) renderFactCard(body);
  }

  function updateFactProximity(craftPos, isPaused) {
    if (!active || lessonMode || !showFacts || isPaused || externalFollowActive) {
      hideFactCard();
      return;
    }

    // Nullstill lukket-flagg når farkosten har beveget seg tydelig bort fra det lukkede himmellegemet
    if (dismissedBodyId && bodyById[dismissedBodyId]) {
      const dBody = bodyById[dismissedBodyId];
      const leaveDist = dBody.triggerDist + 6.0;
      if (craftPos.distanceTo(dBody.pos) - dBody.radius > leaveDist) {
        dismissedBodyId = null;
      }
    }

    let chosen = null;
    let bestScore = Infinity;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.id === dismissedBodyId) continue;

      // Ikke avslør fakta på et himmellegeme som har et ubesvart quiz-spørsmål når quiz-modus er på
      const slot = quizSlots[b.id];
      if (quizEnabled && slot && !slot.answered) continue;

      const surfaceDist = craftPos.distanceTo(b.pos) - b.radius;
      const limit = b.triggerDist + (currentFactId === b.id ? 2.5 : 0);
      if (surfaceDist <= limit) {
        const score = b.id === "moon" ? surfaceDist * 0.72 : surfaceDist;
        if (score < bestScore) {
          bestScore = score;
          chosen = b;
        }
      }
    }

    if (chosen) {
      renderFactCard(chosen);
    } else {
      hideFactCard();
    }
  }

  /* -------------------------------------------------------------
     Offentlig API for app.js
     ------------------------------------------------------------- */
  let beltAngle = 0;

  window.HoverWorlds.solar = {
    init(ctx) {
      if (initialized) return;
      initialized = true;

      showFacts = loadBool(FACTS_STORAGE_KEY, true);
      orbitsEnabled = loadBool(ORBITS_STORAGE_KEY, false);
      quizEnabled = false;

      rootGroup = new THREE.Group();
      rootGroup.visible = false;

      buildStarfield();
      buildSun();
      buildPlanetsAndMoon();
      buildAsteroidBelt();
      updateBodyPositions();
      loadDefaultQuiz();

      ctx.scene.add(rootGroup);
      ensureFactCardDom();

      if (window.HoverGradeMode && typeof window.HoverGradeMode.onChange === "function") {
        window.HoverGradeMode.onChange(refreshOpenFactCard);
      }
    },

    enter(ctx) {
      active = true;
      dismissedBodyId = null;
      if (rootGroup) rootGroup.visible = !lessonMode;

      ctx.scene.background = new THREE.Color(0x040712);
      ctx.scene.fog = null;

      if (ctx.defaultHemi) ctx.defaultHemi.intensity = 0;
      if (ctx.defaultSun) {
        ctx.defaultSun.intensity = 0;
        ctx.defaultSun.visible = false;
      }
      if (ctx.craftGlowLight) ctx.craftGlowLight.intensity = 0;

      updateBodyPositions();
      syncQuizMarkerVisuals(lastHoverTime);
    },

    leave(ctx) {
      active = false;
      externalFollowActive = false;
      lessonMode = false;
      dismissedBodyId = null;
      activeHoldBodyId = null;
      holdTimer = 0;
      if (rootGroup) rootGroup.visible = false;
      if (ctx && ctx.defaultSun) ctx.defaultSun.visible = true;
      hideFactCard();
    },

    setSpacing(scale) {
      worldScale = scale;
      updateBodyPositions();
      updateAsteroidMatrices(beltAngle);
    },

    getStartPos(scale) {
      const s = typeof scale === "number" ? scale : worldScale;
      return new THREE.Vector3(28 * s, ECLIPTIC_Y + 3, 68 * s);
    },

    getMapRange(scale) {
      if (lessonMode) return 65;
      const s = typeof scale === "number" ? scale : worldScale;
      return Math.round(420 * s);
    },

    getCameraFar() {
      return 2800;
    },

    getSolidBodies() {
      if (lessonMode) {
        if (window.HoverSolarLessons && typeof window.HoverSolarLessons.getSolidBodies === "function") {
          return window.HoverSolarLessons.getSolidBodies() || [];
        }
        return [];
      }
      return bodies.map((b) => ({
        x: b.pos.x,
        y: b.pos.y,
        z: b.pos.z,
        r: b.radius
      }));
    },

    getEarthFollowInfo() {
      if (!earthBody) return null;
      return {
        earthPos: earthBody.pos,
        earthRadius: earthBody.radius,
        earthMesh: earthBody.mesh,
        moonPos: moonBody ? moonBody.pos : null,
        moonOrbitRadius: getMoonOrbitRadius()
      };
    },

    getMoonPhaseInfo() {
      const phase = computeMoonPhase();
      return {
        name: phase.name,
        pct: phase.pct,
        phaseRad: phase.phaseRad,
        svg: buildMoonPhaseSvg(phase.phaseRad)
      };
    },

    setExternalFollowActive(enabled) {
      externalFollowActive = Boolean(enabled);
      if (externalFollowActive) {
        activeHoldBodyId = null;
        holdTimer = 0;
        hideFactCard();
      }
    },

    setLessonMode(enabled) {
      lessonMode = Boolean(enabled);
      if (rootGroup) rootGroup.visible = active && !lessonMode;
      if (lessonMode) {
        activeHoldBodyId = null;
        holdTimer = 0;
        hideFactCard();
      }
    },

    isFactsVisible() {
      return showFacts;
    },

    setFactsVisible(enabled) {
      showFacts = Boolean(enabled);
      saveBool(FACTS_STORAGE_KEY, showFacts);
      if (!showFacts) hideFactCard();
    },

    isOrbitsEnabled() {
      return orbitsEnabled;
    },

    setOrbitsEnabled(enabled) {
      orbitsEnabled = Boolean(enabled);
      saveBool(ORBITS_STORAGE_KEY, orbitsEnabled);
    },

    isQuizEnabled() {
      return quizEnabled;
    },

    setQuizEnabled(enabled) {
      quizEnabled = Boolean(enabled);
      activeHoldBodyId = null;
      holdTimer = 0;
      if (quizEnabled && quizTotal === 0) {
        loadDefaultQuiz();
      }
      syncQuizMarkerVisuals(lastHoverTime);
    },

    setQuizAssignments(assignments) {
      quizSlots = {};
      quizTotal = 0;
      quizDone = 0;
      activeHoldBodyId = null;
      holdTimer = 0;

      if (assignments) {
        QUIZ_SLOT_MAP.forEach((m) => {
          const list = m.targetType === "beacon" ? assignments.beacons : assignments.rings;
          const q = list && list[m.targetIndex];
          if (q) {
            quizSlots[m.bodyId] = {
              targetType: m.targetType,
              targetIndex: m.targetIndex,
              question: q,
              answered: false
            };
            quizTotal += 1;
          }
        });
      }
      quizEnabled = quizTotal > 0;
      syncQuizMarkerVisuals(lastHoverTime);
    },

    completeQuizTarget(targetType, targetIndex) {
      const found = QUIZ_SLOT_MAP.find(
        (m) => m.targetType === targetType && m.targetIndex === targetIndex
      );
      if (!found) return null;
      const slot = quizSlots[found.bodyId];
      if (!slot || slot.answered) return null;
      slot.answered = true;
      quizDone += 1;
      syncQuizMarkerVisuals(lastHoverTime);
      const body = bodyById[found.bodyId];
      return body ? body.meta.name : null;
    },

    resetQuizProgress() {
      quizDone = 0;
      activeHoldBodyId = null;
      holdTimer = 0;
      Object.keys(quizSlots).forEach((id) => {
        quizSlots[id].answered = false;
      });
      syncQuizMarkerVisuals(lastHoverTime);
    },

    getQuizStats() {
      if (!quizEnabled) return { done: 0, total: 0 };
      return { done: quizDone, total: quizTotal };
    },

    update(dt, state) {
      if (!active) return null;
      lastHoverTime = state.hoverTime || 0;

      if (lessonMode) {
        activeHoldBodyId = null;
        holdTimer = 0;
        if (state.hideProgress) state.hideProgress();
        hideFactCard();
        return {
          dragMult: 1.0,
          glowIntensity: 0
        };
      }

      if (!state.isPaused) {
        if (sunMesh) sunMesh.rotation.y += dt * 0.08;

        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (b.id === "sun" || b.id === "moon") continue;
          if (b.mesh) b.mesh.rotation.y += b.rotSpeed * dt;
          if (orbitsEnabled) {
            b.angle = (b.angle + b.angularSpeed * dt) % (Math.PI * 2);
          }
        }

        // Månen går ALLTID i bane rundt Jorda for enkel studie av månefaser
        moonAngle = (moonAngle + ((Math.PI * 2) / MOON_META.orbitPeriod) * dt) % (Math.PI * 2);

        if (orbitsEnabled) {
          beltAngle = (beltAngle + dt * 0.014) % (Math.PI * 2);
          updateAsteroidMatrices(beltAngle);
        }

        updateBodyPositions();
      }

      syncQuizMarkerVisuals(lastHoverTime);
      updateQuizProximity(dt, state);
      updateFactProximity(state.craftPos, state.isPaused);

      return {
        dragMult: 1.0,
        glowIntensity: 0
      };
    },

    drawMinimap(ctx, map) {
      if (lessonMode && window.HoverSolarLessons && typeof window.HoverSolarLessons.drawMinimap === "function") {
        if (window.HoverSolarLessons.drawMinimap(ctx, map)) return;
      }

      const { toMap, scale } = map;
      const center = toMap(0, 0);
      const pulse = 0.5 + 0.5 * Math.sin(lastHoverTime * 4.5);

      // Svart rombakgrunn så planeter, kometer og meteorer «popper»
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#040712";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();

      // Planetbaner
      ctx.strokeStyle = "rgba(148, 197, 255, 0.22)";
      ctx.lineWidth = 1;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (!b.baseOrbitRadius) continue;
        ctx.beginPath();
        ctx.arc(center.mx, center.my, b.baseOrbitRadius * worldScale * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Diskret asteroidebelte-ring
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.36)";
      ctx.beginPath();
      ctx.arc(center.mx, center.my, 176 * worldScale * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Hjelper for å tegne quiz-glorie på det heliosentriske kartet (kun i quiz-modus)
      const drawQuizHalo = (mx, my, baseR, bodyId) => {
        if (!quizEnabled) return;
        const slot = quizSlots[bodyId];
        if (!slot) return;
        if (slot.answered) {
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mx, my, baseR + 2.6, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(239, 68, 68, ${0.22 + pulse * 0.28})`;
          ctx.beginPath();
          ctx.arc(mx, my, baseR + 3.2 + pulse * 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mx, my, baseR + 2.6, 0, Math.PI * 2);
          ctx.stroke();
        }
      };

      // Solen i midten
      drawQuizHalo(center.mx, center.my, 5.4, "sun");
      ctx.fillStyle = "rgba(251, 191, 36, 0.34)";
      ctx.beginPath();
      ctx.arc(center.mx, center.my, 9.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fbbf24";
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.mx, center.my, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Planeter og Månen
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.id === "sun") continue;
        const p = toMap(b.pos.x, b.pos.z);

        if (b.id === "moon") {
          drawQuizHalo(p.mx, p.my, 2.2, "moon");
          ctx.fillStyle = "#e2e8f0";
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(p.mx, p.my, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          continue;
        }

        const dotR = b.radius >= 7 ? 4.1 : (b.radius >= 5 ? 3.4 : (b.id === "earth" ? 3.1 : 2.4));

        if (b.id === "earth") {
          ctx.strokeStyle = "rgba(96, 165, 250, 0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.mx, p.my, Math.max(5.5, getMoonOrbitRadius() * scale), 0, Math.PI * 2);
          ctx.stroke();
        } else if (b.id === "saturn") {
          ctx.strokeStyle = "#e2c785";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(p.mx, p.my, 6.8, 2.5, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }

        drawQuizHalo(p.mx, p.my, dotR, b.id);

        ctx.fillStyle = b.meta.mapColor;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(p.mx, p.my, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Aktiv komet (hvis Meteorer og kometer er på)
      if (window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.drawMinimap === "function") {
        window.HoverSolarPhenomena.drawMinimap(ctx, map);
      }
    }
  };
})();