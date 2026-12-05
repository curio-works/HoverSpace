/* HoverSpace – Myke, eventyraktige nordiske vesener, Nøkken i store kildedammer, mosegrønne øyer, dypblått hav og tid på døgnet */
(function () {
  "use strict";

  const LEVELS = {
    off:    { tier: 0, label: "Av" },
    low:    { tier: 1, label: "Litt" },
    medium: { tier: 2, label: "Middels" },
    high:   { tier: 3, label: "Mye" }
  };

  const TIME_PRESETS = {
    morning: {
      label: "Morgen",
      bg: 0xc9d7e4,
      fogColor: 0xcfdbe5,
      fogDensity: 0.0033,
      hemiSky: 0xffecc2,
      hemiGround: 0x36526d,
      hemiIntensity: 0.50,
      sunColor: 0xffd382,
      sunIntensity: 1.02,
      sunPos: [155, 28, 78],
      gridOpacity: 0.14,
      gridTint: 0x4b7499,
      glowBoost: 1.18,
      craftGlow: 0
    },
    noon: {
      label: "Middag",
      bg: 0xdcebf5,
      fogColor: 0xdcebf5,
      fogDensity: 0.0028,
      hemiSky: 0xf8fcff,
      hemiGround: 0x5c7f99,
      hemiIntensity: 0.84,
      sunColor: 0xfff6e6,
      sunIntensity: 0.96,
      sunPos: [85, 130, 65],
      gridOpacity: 0.17,
      gridTint: 0x4c7ba0,
      glowBoost: 1.0,
      craftGlow: 0
    },
    evening: {
      label: "Kveld",
      bg: 0x0e1b30,
      fogColor: 0x0e1b30,
      fogDensity: 0.0031,
      hemiSky: 0x243d63,
      hemiGround: 0x081120,
      hemiIntensity: 0.30,
      sunColor: 0x7ca6db,
      sunIntensity: 0.25,
      sunPos: [-90, 58, -70],
      gridOpacity: 0.08,
      gridTint: 0x284769,
      glowBoost: 1.55,
      craftGlow: 0.72
    }
  };

  const SURFACE_Y = 1.2; // Lokal gresshøyde på toppen av øyene i buildIslands()
  const MAX_WISPS = 210;

  let initialized = false;
  let activeWorldId = "default";
  let currentLevel = "medium";    // "off" | "low" | "medium" | "high"
  let currentTimeOfDay = "noon";  // "morning" | "noon" | "evening"

  let sceneRef = null;
  let defaultHemiRef = null;
  let defaultSunRef = null;
  let craftGlowRef = null;
  let seaGridRef = null;
  let eveningStars = null;
  let paletteRef = null;

  const islandEntries = [];
  const creatures = [];       // Tusser, lysånder, skogsånder, nisser og Nøkken
  const staticColliders = []; // Eventyrlykter (faste detaljer oppå øyene)
  const wisps = [];           // Svevende lyktemenn (InstancedMesh)

  let wispCoreMesh = null;
  let wispGlowMesh = null;
  let wispGlowMat = null;
  let wispTierCounts = [0, 0, 0, 0];

  const dummy = new THREE.Object3D();

  // Deterministisk PRNG for ryddig og reproduserbar plassering
  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Myk radial glød-tekstur (null eksterne filer)
  function createGlowTexture(innerRgba, midRgba) {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.42, midRgba);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // Myk prosedyrell mose- og gresstekstur for øytoppene
  function createMossGrassTexture() {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const rng = createRng(991122);

    ctx.fillStyle = "#4c7246";
    ctx.fillRect(0, 0, size, size);

    const tones = [
      "rgba(54, 86, 48, 0.38)",
      "rgba(66, 102, 56, 0.34)",
      "rgba(96, 128, 70, 0.28)",
      "rgba(42, 70, 44, 0.34)",
      "rgba(112, 138, 76, 0.20)"
    ];
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 10 + rng() * 34;
      ctx.fillStyle = tones[Math.floor(rng() * tones.length)];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() < 0.5 ? "rgba(38, 64, 38, 0.24)" : "rgba(130, 158, 92, 0.18)";
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // Hjelper: Slå sammen statiske del-geometrier til én BufferGeometry (sparer 65%+ tegnekall)
  function mergeGeos(items) {
    const prepared = [];
    let totalVerts = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const base = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
      const pos = it.pos ? new THREE.Vector3(it.pos[0], it.pos[1], it.pos[2]) : new THREE.Vector3();
      const rot = it.rot ? new THREE.Euler(it.rot[0], it.rot[1], it.rot[2], "XYZ") : new THREE.Euler();
      const scl = it.scale ? new THREE.Vector3(it.scale[0], it.scale[1], it.scale[2]) : new THREE.Vector3(1, 1, 1);
      const quat = new THREE.Quaternion().setFromEuler(rot);
      const m = new THREE.Matrix4().compose(pos, quat, scl);
      base.applyMatrix4(m);
      if (!base.attributes.normal) base.computeVertexNormals();
      totalVerts += base.attributes.position.count;
      prepared.push(base);
    }

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;

    for (let i = 0; i < prepared.length; i++) {
      const g = prepared[i];
      const pArr = g.attributes.position.array;
      const nArr = g.attributes.normal.array;
      positions.set(pArr, offset);
      normals.set(nArr, offset);
      offset += pArr.length;
      g.dispose();
    }

    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    return out;
  }

  // Hjelper: Drei myk profil med LatheGeometry
  function makeLathe(profile, segments, bendX, bendZ) {
    const pts = profile.map((p) => new THREE.Vector2(Math.max(0.002, p[0]), p[1]));
    const geo = new THREE.LatheGeometry(pts, segments || 12);

    if (bendX || bendZ) {
      const pos = geo.attributes.position;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const span = Math.max(0.001, maxY - minY);
      for (let i = 0; i < pos.count; i++) {
        const t = (pos.getY(i) - minY) / span;
        const curve = t * t;
        pos.setX(i, pos.getX(i) + (bendX || 0) * curve);
        pos.setZ(i, pos.getZ(i) + (bendZ || 0) * curve);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  }

  // Hjelper: Mykt, organisk lem (avrundet topp og bunn)
  function makeSoftLimb(topR, botR, length, curveX, curveZ) {
    const h = length;
    const profile = [
      [0.002, -h],
      [botR * 0.72, -h + botR * 0.25],
      [botR, -h + botR * 0.75],
      [(topR + botR) * 0.52, -h * 0.5],
      [topR, -topR * 0.65],
      [topR * 0.72, -topR * 0.15],
      [0.002, 0]
    ];
    const geo = makeLathe(profile, 8);
    if (curveX || curveZ) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const t = Math.max(0, Math.min(1, -pos.getY(i) / Math.max(0.001, h)));
        const curve = t * t;
        pos.setX(i, pos.getX(i) + (curveX || 0) * curve);
        pos.setZ(i, pos.getZ(i) + (curveZ || 0) * curve);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  }

  // Hjelper: Mykt, bladformet dyreøre
  function makeLeafEar(width, length, thickness, curveBack, curveTipX) {
    const profile = [
      [0.002, 0],
      [width * 0.62, length * 0.16],
      [width * 1.0, length * 0.44],
      [width * 0.76, length * 0.74],
      [width * 0.34, length * 0.92],
      [0.002, length]
    ];
    const geo = makeLathe(profile, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / Math.max(0.001, length)));
      const x = pos.getX(i) + (curveTipX || 0) * t * t;
      const z = pos.getZ(i) * (thickness || 0.42) - (curveBack || 0) * t * t;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // Bygg delte, sammenslåtte geometrier og materialer én gang
  function createPalette() {
    const glowCyanTex = createGlowTexture("rgba(186, 246, 255, 0.94)", "rgba(56, 189, 248, 0.30)");
    const glowMintTex = createGlowTexture("rgba(217, 255, 198, 0.92)", "rgba(74, 222, 128, 0.28)");
    const glowBlueTex = createGlowTexture("rgba(147, 210, 255, 0.94)", "rgba(59, 130, 246, 0.34)");

    const sphereMed = new THREE.SphereGeometry(1, 12, 10);
    const sphereSm = new THREE.SphereGeometry(1, 8, 6);
    const cylTwig = new THREE.CylinderGeometry(0.022, 0.046, 0.58, 6);
    const cylFork = new THREE.CylinderGeometry(0.014, 0.028, 0.28, 5);

    // 1. Mose-tusse (sammenslått til kun 4 mesh-geometrier)
    const tusseTorso = makeLathe([
      [0.002, 0.12], [0.36, 0.15], [0.54, 0.30], [0.58, 0.50], [0.50, 0.72], [0.34, 0.86], [0.002, 0.90]
    ], 12);
    const tusseArmL = makeSoftLimb(0.145, 0.105, 0.56, 0.04, 0.05);
    const tusseArmR = makeSoftLimb(0.145, 0.105, 0.56, -0.04, 0.05);
    const tusseLeg = makeSoftLimb(0.14, 0.155, 0.30, 0, 0.03);

    const tusseBodyMerged = mergeGeos([
      { geo: tusseTorso },
      { geo: sphereMed, pos: [0, 0.98, 0.03], scale: [0.48, 0.39, 0.42] },
      { geo: tusseArmL, pos: [-0.50, 0.72, 0.02], rot: [0, 0, -0.18] },
      { geo: tusseArmR, pos: [0.50, 0.72, 0.02], rot: [0, 0, 0.18] },
      { geo: tusseLeg, pos: [-0.22, 0.28, 0.02] },
      { geo: tusseLeg, pos: [0.22, 0.28, 0.02] }
    ]);

    const tusseTwigsMerged = mergeGeos([
      { geo: cylTwig, pos: [-0.33, 1.46, -0.10], rot: [-0.14, 0, 0.36] },
      { geo: cylFork, pos: [-0.43, 1.54, -0.09], rot: [-0.14, 0, 0.95] },
      { geo: cylTwig, pos: [0.33, 1.46, -0.10], rot: [-0.14, 0, -0.36] },
      { geo: cylFork, pos: [0.43, 1.54, -0.09], rot: [-0.14, 0, -0.95] }
    ]);

    const tusseGlowMerged = mergeGeos([
      { geo: sphereSm, pos: [-0.18, 0.98, 0.41], scale: [0.082, 0.082, 0.045] },
      { geo: sphereSm, pos: [0.18, 0.98, 0.41], scale: [0.082, 0.082, 0.045] },
      { geo: sphereSm, pos: [-0.43, 1.74, -0.15], scale: [0.075, 0.075, 0.075] },
      { geo: sphereSm, pos: [-0.54, 1.61, -0.11], scale: [0.058, 0.058, 0.058] },
      { geo: sphereSm, pos: [0.43, 1.74, -0.15], scale: [0.075, 0.075, 0.075] },
      { geo: sphereSm, pos: [0.54, 1.61, -0.11], scale: [0.058, 0.058, 0.058] }
    ]);

    // 2. Svevende lysånd (sammenslått til kun 3 mesh-geometrier + liten gnist)
    const spiritTorso = makeLathe([
      [0.002, 0.0], [0.14, 0.08], [0.17, 0.26], [0.16, 0.46], [0.12, 0.58], [0.002, 0.62]
    ], 10);
    const spiritArmL = makeSoftLimb(0.045, 0.025, 0.38, 0.04, 0.02);
    const spiritArmR = makeSoftLimb(0.045, 0.025, 0.38, -0.04, 0.02);
    const spiritLeg = makeSoftLimb(0.055, 0.024, 0.34, 0, -0.02);
    const spiritEarL = makeLeafEar(0.14, 0.52, 0.36, 0.08, -0.04);
    const spiritEarR = makeLeafEar(0.14, 0.52, 0.36, 0.08, 0.04);

    const spiritBodyMerged = mergeGeos([
      { geo: spiritTorso, pos: [0, 0.26, 0] },
      { geo: sphereMed, pos: [0, 1.02, 0], scale: [0.29, 0.27, 0.27] },
      { geo: spiritArmL, pos: [-0.16, 0.78, 0.02], rot: [0, 0, -0.24] },
      { geo: spiritArmR, pos: [0.16, 0.78, 0.02], rot: [0, 0, 0.24] },
      { geo: spiritLeg, pos: [-0.075, 0.34, 0], rot: [0.14, 0, 0] },
      { geo: spiritLeg, pos: [0.075, 0.34, 0], rot: [-0.10, 0, 0] }
    ]);

    const spiritEarsMerged = mergeGeos([
      { geo: spiritEarL, pos: [-0.14, 1.18, -0.02], rot: [-0.12, 0.15, 0.44] },
      { geo: spiritEarR, pos: [0.14, 1.18, -0.02], rot: [-0.12, -0.15, -0.44] }
    ]);

    const spiritEyesMerged = mergeGeos([
      { geo: sphereSm, pos: [-0.095, 1.01, 0.25], scale: [0.055, 0.055, 0.03] },
      { geo: sphereSm, pos: [0.095, 1.01, 0.25], scale: [0.055, 0.055, 0.03] }
    ]);

    // 3. Skogsånd / Huldra (sammenslått til kun 3 mesh-geometrier)
    const forestTorso = makeLathe([
      [0.002, 0.0], [0.17, 0.12], [0.20, 0.36], [0.16, 0.68], [0.18, 0.90], [0.10, 1.02], [0.002, 1.06]
    ], 12);
    const forestArmL = makeSoftLimb(0.055, 0.028, 0.78, 0.05, 0.04);
    const forestArmR = makeSoftLimb(0.055, 0.028, 0.78, -0.05, 0.04);
    const forestLeg = makeSoftLimb(0.072, 0.038, 0.64, 0, 0);
    const forestEarL = makeLeafEar(0.18, 0.72, 0.38, 0.14, -0.12);
    const forestEarR = makeLeafEar(0.18, 0.72, 0.38, 0.14, 0.12);

    const forestBodyMerged = mergeGeos([
      { geo: forestTorso, pos: [0, 0.52, 0] },
      { geo: sphereMed, pos: [0, 1.72, 0.02], scale: [0.31, 0.27, 0.28] },
      { geo: forestArmL, pos: [-0.20, 1.40, 0.02], rot: [0, 0, -0.14] },
      { geo: forestArmR, pos: [0.20, 1.40, 0.02], rot: [0, 0, 0.14] },
      { geo: forestLeg, pos: [-0.095, 0.64, 0] },
      { geo: forestLeg, pos: [0.095, 0.64, 0] }
    ]);

    const forestEarsMerged = mergeGeos([
      { geo: forestEarL, pos: [-0.18, 1.84, -0.02], rot: [-0.16, 0.25, 0.68] },
      { geo: forestEarR, pos: [0.18, 1.84, -0.02], rot: [-0.16, -0.25, -0.68] }
    ]);

    const forestEyesMerged = mergeGeos([
      { geo: sphereSm, pos: [-0.105, 1.71, 0.26], scale: [0.064, 0.064, 0.03] },
      { geo: sphereSm, pos: [0.105, 1.71, 0.26], scale: [0.064, 0.064, 0.03] }
    ]);

    // 4. Myk hagenisse (sammenslått hode+nese og små, mørke ikke-lysende øyne)
    const nisseSkinMerged = mergeGeos([
      { geo: sphereSm, pos: [0, 0.54, 0], scale: [0.16, 0.16, 0.16] },
      { geo: sphereSm, pos: [0, 0.53, 0.15], scale: [0.048, 0.048, 0.048] }
    ]);
    const nisseEyesMerged = mergeGeos([
      { geo: sphereSm, pos: [-0.056, 0.57, 0.14], scale: [0.026, 0.026, 0.018] },
      { geo: sphereSm, pos: [0.056, 0.57, 0.14], scale: [0.026, 0.026, 0.018] }
    ]);

    // 5. Eventyrlykt (kapsler slått sammen)
    const lanternCapBase = new THREE.SphereGeometry(0.14, 10, 6);
    const lanternCapsMerged = mergeGeos([
      { geo: lanternCapBase, pos: [0, 0.44, 0], scale: [1.05, 0.42, 1.05] },
      { geo: lanternCapBase, pos: [0, 0.05, 0], scale: [1.0, 0.38, 1.0] }
    ]);

    // 6. Nøkken i kildedammen (hode, sjøgresshår, øyne og vannlilje-hatt)
    const nokkenHeadMerged = mergeGeos([
      { geo: sphereMed, pos: [0, 0.06, 0], scale: [0.43, 0.34, 0.43] }
    ]);
    const nokkenStrand = makeSoftLimb(0.052, 0.018, 0.50, 0.12, 0.04);
    const nokkenStrandAngles = [-2.55, -1.95, -1.30, 1.30, 1.95, 2.55];
    const nokkenHairMerged = mergeGeos(
      nokkenStrandAngles.map((a) => ({
        geo: nokkenStrand,
        pos: [Math.sin(a) * 0.26, 0.29, Math.cos(a) * 0.26],
        rot: [0.18, a, -0.26]
      }))
    );
    const nokkenEyesMerged = mergeGeos([
      { geo: sphereSm, pos: [-0.14, 0.15, 0.37], scale: [0.070, 0.070, 0.040] },
      { geo: sphereSm, pos: [0.14, 0.15, 0.37], scale: [0.070, 0.070, 0.040] }
    ]);
    const nokkenPetalItems = [];
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      nokkenPetalItems.push({
        geo: sphereSm,
        pos: [Math.cos(a) * 0.085, 0.055, Math.sin(a) * 0.085],
        rot: [0, -a, -0.45],
        scale: [0.085, 0.028, 0.045]
      });
    }
    const nokkenFlowerPetalsMerged = mergeGeos(nokkenPetalItems);

    [
      sphereMed, sphereSm, cylTwig, cylFork, tusseTorso, tusseArmL, tusseArmR, tusseLeg,
      spiritTorso, spiritArmL, spiritArmR, spiritLeg, spiritEarL, spiritEarR,
      forestTorso, forestArmL, forestArmR, forestLeg, forestEarL, forestEarR,
      lanternCapBase, nokkenStrand
    ].forEach((g) => g.dispose());

    return {
      geo: {
        tusseBodyMerged,
        tusseBelly: new THREE.SphereGeometry(0.35, 10, 8),
        tusseTwigsMerged,
        tusseGlowMerged,

        spiritBodyMerged,
        spiritEarsMerged,
        spiritEyesMerged,
        miniOrb: new THREE.SphereGeometry(0.058, 8, 6),

        forestBodyMerged,
        forestEarsMerged,
        forestEyesMerged,

        nisseBody: makeLathe([
          [0.002, 0.0], [0.24, 0.04], [0.25, 0.22], [0.18, 0.44], [0.002, 0.48]
        ], 10),
        nisseSkinMerged,
        nisseEyesMerged,
        nisseBeard: makeLathe([
          [0.002, 0.0], [0.07, 0.11], [0.15, 0.26], [0.12, 0.34], [0.002, 0.36]
        ], 8),
        nisseHat: makeLathe([
          [0.23, 0.0], [0.21, 0.14], [0.15, 0.36], [0.08, 0.56], [0.002, 0.70]
        ], 10, 0.10, -0.14),

        nokkenHeadMerged,
        nokkenHairMerged,
        nokkenEyesMerged,
        nokkenLilyPad: new THREE.CylinderGeometry(0.28, 0.28, 0.028, 12),
        nokkenFlowerPetalsMerged,
        nokkenFlowerCenter: new THREE.SphereGeometry(0.046, 8, 6),

        softRock: new THREE.SphereGeometry(0.55, 10, 8),
        softRoot: makeSoftLimb(0.13, 0.07, 1.35, 0.18, 0.12),
        pond: new THREE.CylinderGeometry(1.0, 1.04, 0.12, 24),
        pondRim: new THREE.RingGeometry(0.76, 1.08, 24),
        reed: makeLeafEar(0.06, 0.46, 0.4, 0.08, 0.05),
        lanternGlass: new THREE.CylinderGeometry(0.12, 0.11, 0.38, 10),
        lanternCapsMerged,

        wispCore: new THREE.SphereGeometry(0.14, 8, 6),
        wispGlow: new THREE.SphereGeometry(0.38, 8, 6)
      },
      mat: {
        mossIslandTop: new THREE.MeshStandardMaterial({
          map: createMossGrassTexture(),
          roughness: 0.92,
          metalness: 0.02
        }),

        tusseMoss: new THREE.MeshStandardMaterial({
          color: 0x73915d,
          emissive: 0x1f361a,
          emissiveIntensity: 0.28,
          roughness: 0.85
        }),
        tusseMossAlt: new THREE.MeshStandardMaterial({
          color: 0x809a6e,
          emissive: 0x22381d,
          emissiveIntensity: 0.28,
          roughness: 0.85
        }),
        tusseBelly: new THREE.MeshStandardMaterial({
          color: 0xbcae86,
          emissive: 0x2a2618,
          emissiveIntensity: 0.15,
          roughness: 0.9
        }),
        twig: new THREE.MeshStandardMaterial({ color: 0x5c4433, roughness: 0.92 }),

        spiritBody: new THREE.MeshStandardMaterial({
          color: 0xcbf5ff,
          emissive: 0x5eead4,
          emissiveIntensity: 0.62,
          roughness: 0.32
        }),
        spiritEar: new THREE.MeshStandardMaterial({
          color: 0xd6dffa,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.40,
          roughness: 0.4
        }),

        forestBody: new THREE.MeshStandardMaterial({
          color: 0x90ab8a,
          emissive: 0x2b4b31,
          emissiveIntensity: 0.36,
          roughness: 0.72
        }),
        forestEarDark: new THREE.MeshStandardMaterial({
          color: 0x524550,
          emissive: 0x221a25,
          emissiveIntensity: 0.22,
          roughness: 0.78
        }),

        nisseCoatDark: new THREE.MeshStandardMaterial({ color: 0x4b5c6e, roughness: 0.88 }),
        nisseCoatBrown: new THREE.MeshStandardMaterial({ color: 0x745e4f, roughness: 0.88 }),
        nisseSkin: new THREE.MeshStandardMaterial({ color: 0xebd0b9, roughness: 0.82 }),
        nisseEye: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
        nisseBeard: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.85 }),
        hatRed: new THREE.MeshStandardMaterial({ color: 0xc94236, roughness: 0.8 }),

        nokkenBody: new THREE.MeshStandardMaterial({
          color: 0x183033,
          emissive: 0x071518,
          emissiveIntensity: 0.24,
          roughness: 0.74
        }),
        nokkenHair: new THREE.MeshStandardMaterial({
          color: 0x1e3828,
          emissive: 0x06120b,
          emissiveIntensity: 0.16,
          roughness: 0.88
        }),
        lilyPad: new THREE.MeshStandardMaterial({ color: 0x3b7a44, roughness: 0.78 }),
        lilyPetal: new THREE.MeshStandardMaterial({
          color: 0xf4f8fa,
          emissive: 0x222c33,
          emissiveIntensity: 0.18,
          roughness: 0.55
        }),

        rock: new THREE.MeshStandardMaterial({ color: 0x7d8c96, roughness: 0.9 }),
        root: new THREE.MeshStandardMaterial({ color: 0x6b4e38, roughness: 0.92 }),
        reed: new THREE.MeshStandardMaterial({ color: 0x436d48, roughness: 0.85 }),
        pondWater: new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.40,
          roughness: 0.22,
          transparent: true,
          opacity: 0.88
        }),
        pondRim: new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.30,
          side: THREE.DoubleSide,
          depthWrite: false
        }),
        lanternGlass: new THREE.MeshStandardMaterial({
          color: 0x93c5fd,
          emissive: 0x3b82f6,
          emissiveIntensity: 0.95,
          roughness: 0.25
        }),
        lanternCap: new THREE.MeshStandardMaterial({ color: 0x3b4861, roughness: 0.75 }),

        eyeWarm: new THREE.MeshBasicMaterial({ color: 0xf6fcb0 }),
        eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),

        spriteCyan: new THREE.SpriteMaterial({
          map: glowCyanTex,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        }),
        spriteMint: new THREE.SpriteMaterial({
          map: glowMintTex,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        }),
        spriteBlue: new THREE.SpriteMaterial({
          map: glowBlueTex,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      }
    };
  }

  // Skjul steinbuene på øyene uten å røre låst buildIslands(), så dammene får bedre plass
  function removeStoneArches(islands) {
    islands.forEach((isl, idx) => {
      if (!isl || !isl.group || isl.prop !== "arch") return;

      const archX = isl.beacon ? -isl.r * 0.42 : 0;
      const archZ = isl.beacon ? -isl.r * 0.25 : 0;

      const treeSpots = [];
      const treeCount = isl.beacon ? 4 : 6;
      for (let t = 0; t < treeCount; t++) {
        const angle = (t / treeCount) * Math.PI * 2 + idx * 0.7;
        const dist = isl.r * (0.55 + (t % 2) * 0.16);
        treeSpots.push({ x: Math.cos(angle) * dist, z: Math.sin(angle) * dist });
      }

      isl.group.children.forEach((ch) => {
        if (!ch || ch.position.y < 0.2) return;
        if (isl.beacon && Math.hypot(ch.position.x, ch.position.z) < 2.2) return;

        let isTree = false;
        for (let i = 0; i < treeSpots.length; i++) {
          if (Math.hypot(ch.position.x - treeSpots[i].x, ch.position.z - treeSpots[i].z) < 0.9) {
            isTree = true;
            break;
          }
        }
        if (isTree) return;

        if (Math.hypot(ch.position.x - archX, ch.position.z - archZ) < 4.5) {
          ch.visible = false;
        }
      });

      isl.prop = null;
    });
  }

  // Oppgrader havflaten til dyp blå (påvirkes naturlig av lyset) og legg mosegrønntone på alle øyer
  function styleIslandEnvironment(islands, defaultWorldGroup, pal) {
    if (defaultWorldGroup) {
      defaultWorldGroup.children.forEach((obj) => {
        if (obj.isMesh && obj.geometry && obj.geometry.type === "PlaneGeometry" && obj.material) {
          obj.material.color.setHex(0x13385c);
          obj.material.roughness = 0.62;
          obj.material.metalness = 0.14;
          obj.material.needsUpdate = true;
        } else if (obj.type === "GridHelper" && obj.material) {
          seaGridRef = obj;
          obj.material.transparent = true;
          obj.material.opacity = 0.16;
          if (obj.material.color) obj.material.color.setHex(0x4c7ba0);
        }
      });
    }

    islands.forEach((isl) => {
      if (!isl || !isl.group) return;
      for (let i = 0; i < isl.group.children.length; i++) {
        const ch = isl.group.children[i];
        if (ch.isMesh && ch.geometry && ch.geometry.type === "CylinderGeometry" && Math.abs(ch.position.y) < 0.05) {
          ch.material = pal.mat.mossIslandTop;
          break;
        }
      }
    });
  }

  // Lett stjernehimmel kun synlig i Kveld-modus
  function buildEveningStars(scene) {
    const rng = createRng(774411);
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.44 + 0.05;
      const r = 420 + rng() * 140;
      positions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      positions[i * 3 + 1] = Math.sin(phi) * r + 15;
      positions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe2ecff,
      size: 2.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false
    });
    eveningStars = new THREE.Points(geo, mat);
    eveningStars.visible = false;
    scene.add(eveningStars);
  }

  // Beregn hindersoner på øya (fyrtårn, tårn og grantrær – steinbuer er fjernet)
  function getIslandObstacles(isl, idx) {
    const obstacles = [];
    const trees = [];

    if (isl.beacon) {
      obstacles.push({ x: 0, z: 0, r: 5.9 });
    }
    if (isl.prop === "tower") {
      obstacles.push({
        x: isl.beacon ? isl.r * 0.48 : 0,
        z: 0,
        r: 2.9
      });
    }

    const treeCount = isl.beacon ? 4 : 6;
    for (let t = 0; t < treeCount; t++) {
      const angle = (t / treeCount) * Math.PI * 2 + idx * 0.7;
      const dist = isl.r * (0.55 + (t % 2) * 0.16);
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      trees.push({ x: tx, z: tz, angle, dist });
      obstacles.push({ x: tx, z: tz, r: 1.5 });
    }

    return { obstacles, trees };
  }

  // Finn plassen på øya som gir størst mulig kildedam uten å treffe hindre eller øykant
  function findBestPondPlacement(isl, obstacles) {
    const edgeLimit = isl.r * 0.88;
    const maxRadius = isl.beacon ? 3.6 : isl.r * 0.62;
    const candidates = [{ x: 0, z: 0 }];

    const rings = [0.16, 0.30, 0.44, 0.56];
    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const dist = isl.r * rings[rIdx];
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        candidates.push({ x: Math.cos(a) * dist, z: Math.sin(a) * dist });
      }
    }

    let best = null;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      let avail = edgeLimit - Math.hypot(c.x, c.z);

      for (let j = 0; j < obstacles.length; j++) {
        const o = obstacles[j];
        const d = Math.hypot(c.x - o.x, c.z - o.z) - o.r - 0.55;
        if (d < avail) avail = d;
      }

      if (avail > maxRadius) avail = maxRadius;

      if (avail >= 1.55 && (!best || avail > best.radius)) {
        best = { x: c.x, z: c.z, radius: avail };
      }
    }

    return best;
  }

  function findFreeSpot(isl, obstacles, usedSpots, rng, minRFrac, maxRFrac, margin) {
    for (let attempt = 0; attempt < 55; attempt++) {
      const ang = rng() * Math.PI * 2;
      const dist = isl.r * (minRFrac + rng() * (maxRFrac - minRFrac));
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;

      let blocked = false;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (Math.hypot(x - o.x, z - o.z) < o.r + margin) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let i = 0; i < usedSpots.length; i++) {
        const u = usedSpots[i];
        if (Math.hypot(x - u.x, z - u.z) < u.r + margin) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        usedSpots.push({ x, z, r: margin });
        return { x, z, angle: ang };
      }
    }
    return null;
  }

  // Velg et trygt vandremål på øya rundt nissens hjemmestein
  function pickNisseWanderTarget(c) {
    const edgeLimit = c.isl.r * 0.86;
    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.1 + Math.random() * 1.9;
      const tx = c.homeX + Math.cos(ang) * rad;
      const tz = c.homeZ + Math.sin(ang) * rad;
      if (Math.hypot(tx, tz) > edgeLimit) continue;
      if (c.pondCenter && Math.hypot(tx - c.pondCenter.x, tz - c.pondCenter.z) < c.pondCenter.radius + 0.85) {
        continue;
      }
      c.targetX = tx;
      c.targetZ = tz;
      return;
    }
    c.targetX = c.homeX;
    c.targetZ = c.homeZ;
  }

  // 1. Mose-tusse (kan også lages som liten mini-tusse)
  function buildTusse(pal, rng, mini) {
    const root = new THREE.Group();
    const mover = new THREE.Group();
    root.add(mover);

    const bodyMat = rng() < 0.55 ? pal.mat.tusseMoss : pal.mat.tusseMossAlt;

    const body = new THREE.Mesh(pal.geo.tusseBodyMerged, bodyMat);
    const belly = new THREE.Mesh(pal.geo.tusseBelly, pal.mat.tusseBelly);
    belly.scale.set(0.95, 0.92, 0.58);
    belly.position.set(0, 0.43, 0.37);
    const twigs = new THREE.Mesh(pal.geo.tusseTwigsMerged, pal.mat.twig);
    const glowParts = new THREE.Mesh(pal.geo.tusseGlowMerged, pal.mat.eyeWarm);

    const glow = new THREE.Sprite(pal.mat.spriteMint);
    glow.position.set(0, 1.18, -0.1);
    glow.scale.set(2.35, 2.35, 1);

    mover.add(body, belly, twigs, glowParts, glow);

    const baseScale = mini ? (0.62 + rng() * 0.18) : (0.98 + rng() * 0.34);
    mover.scale.setScalar(baseScale);

    return { root, mover, glow, baseScale };
  }

  // 2. Svevende lysånd
  function buildLightSpirit(pal, rng) {
    const root = new THREE.Group();
    const mover = new THREE.Group();
    root.add(mover);

    const body = new THREE.Mesh(pal.geo.spiritBodyMerged, pal.mat.spiritBody);
    const ears = new THREE.Mesh(pal.geo.spiritEarsMerged, pal.mat.spiritEar);
    const eyes = new THREE.Mesh(pal.geo.spiritEyesMerged, pal.mat.eyeWhite);

    const glow = new THREE.Sprite(pal.mat.spriteCyan);
    glow.position.set(0, 0.84, 0);
    glow.scale.set(2.55, 2.75, 1);

    const miniOrb = new THREE.Mesh(pal.geo.miniOrb, pal.mat.eyeWhite);
    miniOrb.position.set(-0.55, 0.72, 0.15);

    mover.add(body, ears, eyes, glow, miniOrb);

    const baseScale = 1.02 + rng() * 0.28;
    mover.scale.setScalar(baseScale);

    return { root, mover, glow, miniOrb, baseScale };
  }

  // 3. Skogsånd / Huldra
  function buildForestSpirit(pal, rng) {
    const root = new THREE.Group();
    const mover = new THREE.Group();
    root.add(mover);

    const body = new THREE.Mesh(pal.geo.forestBodyMerged, pal.mat.forestBody);
    const ears = new THREE.Mesh(pal.geo.forestEarsMerged, pal.mat.forestEarDark);
    const eyes = new THREE.Mesh(pal.geo.forestEyesMerged, pal.mat.eyeWarm);

    const glow = new THREE.Sprite(pal.mat.spriteMint);
    glow.position.set(0, 1.66, -0.12);
    glow.scale.set(2.55, 2.75, 1);

    mover.add(body, ears, eyes, glow);

    const baseScale = 0.94 + rng() * 0.26;
    mover.scale.setScalar(baseScale);

    return { root, mover, glow, baseScale };
  }

  // 4. Myk hagenisse med rød lue (25 % større; vandrer og skynder seg tilbake til steinen for å dukke)
  function buildNisse(pal, rng) {
    const root = new THREE.Group();

    const rock = new THREE.Mesh(pal.geo.softRock, pal.mat.rock);
    rock.scale.set(0.98, 0.58, 0.82);
    rock.position.set(0.05, 0.20, -0.48);
    rock.rotation.y = rng() * Math.PI;
    root.add(rock);

    const woodRoot = new THREE.Mesh(pal.geo.softRoot, pal.mat.root);
    woodRoot.position.set(-0.36, 0.11, -0.18);
    woodRoot.rotation.set(Math.PI * 0.45, 0.45, 0.35);
    root.add(woodRoot);

    const mover = new THREE.Group();
    root.add(mover);

    const bodyGroup = new THREE.Group();
    const coatMat = rng() < 0.5 ? pal.mat.nisseCoatDark : pal.mat.nisseCoatBrown;
    const body = new THREE.Mesh(pal.geo.nisseBody, coatMat);
    const skin = new THREE.Mesh(pal.geo.nisseSkinMerged, pal.mat.nisseSkin);
    const eyes = new THREE.Mesh(pal.geo.nisseEyesMerged, pal.mat.nisseEye);
    const beard = new THREE.Mesh(pal.geo.nisseBeard, pal.mat.nisseBeard);
    beard.position.set(0, 0.20, 0.11);
    bodyGroup.add(body, skin, eyes, beard);

    const hatGroup = new THREE.Group();
    const hat = new THREE.Mesh(pal.geo.nisseHat, pal.mat.hatRed);
    hat.rotation.y = (rng() - 0.5) * 0.8;
    hatGroup.position.set(0, 0.60, -0.02);
    hatGroup.add(hat);

    mover.add(bodyGroup, hatGroup);

    const baseScale = (0.98 + rng() * 0.28) * 1.25;
    mover.scale.setScalar(baseScale);

    return { root, mover, bodyGroup, hatGroup, baseScale };
  }

  // 5. Nøkken i kildedammen – størrelsen følger størrelsen på dammen (kun lys fra øynene og dammen)
  function buildNokken(pal, pondRadius) {
    const root = new THREE.Group();
    const mover = new THREE.Group();
    root.add(mover);

    const head = new THREE.Mesh(pal.geo.nokkenHeadMerged, pal.mat.nokkenBody);
    const eyes = new THREE.Mesh(pal.geo.nokkenEyesMerged, pal.mat.eyeWarm);

    mover.add(head, eyes);

    // Sjøgresset ligger i egen gruppe så det blir flytende igjen når Nøkken forsvinner
    const hairGroup = new THREE.Group();
    const hair = new THREE.Mesh(pal.geo.nokkenHairMerged, pal.mat.nokkenHair);
    hairGroup.add(hair);
    root.add(hairGroup);

    // Vannliljen ligger i egen gruppe på toppen
    const lilyGroup = new THREE.Group();
    const pad = new THREE.Mesh(pal.geo.nokkenLilyPad, pal.mat.lilyPad);
    const petals = new THREE.Mesh(pal.geo.nokkenFlowerPetalsMerged, pal.mat.lilyPetal);
    const center = new THREE.Mesh(pal.geo.nokkenFlowerCenter, pal.mat.eyeWarm);
    center.position.y = 0.06;
    lilyGroup.add(pad, petals, center);
    root.add(lilyGroup);

    const baseScale = Math.max(1.5, Math.min(4.8, pondRadius * 0.78));
    mover.scale.setScalar(baseScale);
    hairGroup.scale.setScalar(baseScale);
    lilyGroup.scale.setScalar(baseScale);

    return { root, mover, hairGroup, lilyGroup, baseScale };
  }

  // Liten lysende blå eventyrlykt
  function buildLantern(pal) {
    const lantern = new THREE.Group();
    const glass = new THREE.Mesh(pal.geo.lanternGlass, pal.mat.lanternGlass);
    glass.position.y = 0.24;
    const caps = new THREE.Mesh(pal.geo.lanternCapsMerged, pal.mat.lanternCap);
    const glow = new THREE.Sprite(pal.mat.spriteBlue);
    glow.position.set(0, 0.26, 0);
    glow.scale.set(1.6, 1.6, 1);
    lantern.add(glass, caps, glow);
    return lantern;
  }

  // 6. Kildedam med myke steiner, gresstuster og blå eventyrlykt
  function buildPond(pal, rng, radius, withLantern) {
    const root = new THREE.Group();
    const zRatio = 0.90 + rng() * 0.10;

    const water = new THREE.Mesh(pal.geo.pond, pal.mat.pondWater);
    water.scale.set(radius, 1, radius * zRatio);
    water.position.y = 0.06;
    root.add(water);

    const rim = new THREE.Mesh(pal.geo.pondRim, pal.mat.pondRim);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(radius * 1.08, radius * zRatio * 1.08, 1);
    rim.position.y = 0.05;
    root.add(rim);

    const rockItems = [];
    const stoneCount = Math.max(3, Math.min(7, Math.round(radius * 1.1)));
    for (let s = 0; s < stoneCount; s++) {
      const a = (s / stoneCount) * Math.PI * 2 + rng() * 0.6;
      rockItems.push({
        geo: pal.geo.softRock,
        pos: [Math.cos(a) * radius * 0.96, 0.11, Math.sin(a) * radius * zRatio * 0.96],
        rot: [0, rng() * Math.PI, 0],
        scale: [0.46 + rng() * 0.38, 0.28 + rng() * 0.22, 0.46 + rng() * 0.38]
      });
    }
    root.add(new THREE.Mesh(mergeGeos(rockItems), pal.mat.rock));

    const reedItems = [];
    const tuftCount = Math.max(4, Math.min(10, Math.round(radius * 1.6)));
    for (let g = 0; g < tuftCount; g++) {
      const a = (g / tuftCount) * Math.PI * 2 + rng() * 0.5;
      const gx = Math.cos(a) * radius * (0.98 + rng() * 0.08);
      const gz = Math.sin(a) * radius * zRatio * (0.98 + rng() * 0.08);
      for (let b = 0; b < 3; b++) {
        const sc = 0.8 + rng() * 0.45;
        reedItems.push({
          geo: pal.geo.reed,
          pos: [gx + (b - 1) * 0.09, 0.04, gz + (b === 1 ? 0.05 : -0.04)],
          rot: [(rng() - 0.5) * 0.3, rng() * Math.PI * 2, (b - 1) * 0.22],
          scale: [sc, sc, sc]
        });
      }
    }
    root.add(new THREE.Mesh(mergeGeos(reedItems), pal.mat.reed));

    let lanternOffset = null;
    if (withLantern) {
      const la = rng() * Math.PI * 2;
      const lx = Math.cos(la) * (radius + 0.45);
      const lz = Math.sin(la) * (radius * zRatio + 0.45);
      const lantern = buildLantern(pal);
      lantern.position.set(lx, 0, lz);
      root.add(lantern);
      lanternOffset = { x: lx, z: lz };
    }

    return { root, lanternOffset };
  }

  // Bygg alt øyliv én gang og fordel på nivå 1 (Litt), 2 (Middels) og 3 (Mye)
  function init(opts) {
    if (initialized) return;
    if (!opts || !opts.scene || !Array.isArray(opts.islands)) return;

    sceneRef = opts.scene;
    defaultHemiRef = opts.defaultHemi || null;
    defaultSunRef = opts.defaultSun || null;
    craftGlowRef = opts.craftGlowLight || null;

    const islands = opts.islands;
    const pal = createPalette();
    paletteRef = pal;
    const rng = createRng(20261130);

    removeStoneArches(islands);
    styleIslandEnvironment(islands, opts.defaultWorldGroup || null, pal);
    buildEveningStars(sceneRef);

    const rawWisps = [];

    islands.forEach((isl, idx) => {
      const lifeGroup = new THREE.Group();
      lifeGroup.position.y = SURFACE_Y;
      isl.group.add(lifeGroup);

      const tierGroups = {
        1: new THREE.Group(),
        2: new THREE.Group(),
        3: new THREE.Group()
      };
      lifeGroup.add(tierGroups[1], tierGroups[2], tierGroups[3]);

      const { obstacles, trees } = getIslandObstacles(isl, idx);
      const usedSpots = [];

      // --- A. Størst mulig kildedam med blå eventyrlykt + Nøkken på HVER øy fra nivå 1 (Litt) ---
      const pondPlacement = findBestPondPlacement(isl, obstacles);
      let pondCenter = null;

      if (pondPlacement) {
        pondCenter = { x: pondPlacement.x, z: pondPlacement.z, radius: pondPlacement.radius };
        usedSpots.push({ x: pondPlacement.x, z: pondPlacement.z, r: pondPlacement.radius + 0.55 });

        const pondBuilt = buildPond(pal, rng, pondPlacement.radius, true);
        pondBuilt.root.position.set(pondPlacement.x, 0, pondPlacement.z);
        tierGroups[1].add(pondBuilt.root);

        // Plasser Nøkken i kildedammen med størrelse tilpasset dammen
        const nokken = buildNokken(pal, pondPlacement.radius);
        const nokkenYaw = rng() * Math.PI * 2;
        nokken.root.position.set(pondPlacement.x, 0, pondPlacement.z);
        nokken.root.rotation.y = nokkenYaw;
        tierGroups[1].add(nokken.root);

        creatures.push({
          type: "nokken",
          tier: 1,
          isl,
          localX: pondPlacement.x,
          localZ: pondPlacement.z,
          root: nokken.root,
          mover: nokken.mover,
          hairGroup: nokken.hairGroup,
          lilyGroup: nokken.lilyGroup,
          baseScale: nokken.baseScale,
          baseYaw: nokkenYaw,
          phase: rng() * Math.PI * 2,
          duck: 0
        });

        if (pondBuilt.lanternOffset) {
          staticColliders.push({
            tier: 1,
            isl,
            localX: pondPlacement.x + pondBuilt.lanternOffset.x,
            localZ: pondPlacement.z + pondBuilt.lanternOffset.z,
            rBot: 0.24,
            rTop: 0.20,
            h: 0.60
          });
        }
      }

      // Ekstra frittstående blå eventyrlykt på større øyer i nivå 2/3
      if (isl.r >= 15) {
        const lanSpot = findFreeSpot(isl, obstacles, usedSpots, rng, 0.50, 0.85, 1.1);
        if (lanSpot) {
          const lantern = buildLantern(pal);
          lantern.position.set(lanSpot.x, 0, lanSpot.z);
          tierGroups[2].add(lantern);

          staticColliders.push({
            tier: 2,
            isl,
            localX: lanSpot.x,
            localZ: lanSpot.z,
            rBot: 0.24,
            rTop: 0.20,
            h: 0.60
          });
        }
      }

      // --- B. Svevende lysånder (1 i Litt, +1 i Middels, +2 i Mye = 4 per øy) ---
      const spiritSpecs = [
        { tier: 1, nearPond: true },
        { tier: 2, nearPond: false },
        { tier: 3, nearPond: false },
        { tier: 3, nearPond: false }
      ];
      spiritSpecs.forEach((spec, sIdx) => {
        let spot = null;
        if (spec.nearPond && pondCenter) {
          const edgeAng = rng() * Math.PI * 2;
          spot = {
            x: pondCenter.x + Math.cos(edgeAng) * pondCenter.radius * 0.72,
            z: pondCenter.z + Math.sin(edgeAng) * pondCenter.radius * 0.72
          };
        } else {
          spot = findFreeSpot(isl, obstacles, usedSpots, rng, 0.45, 0.88, 1.25);
        }
        if (!spot) return;

        const spirit = buildLightSpirit(pal, rng);
        const baseY = spec.nearPond ? (0.85 + rng() * 0.55) : (0.85 + rng() * 1.10);
        spirit.root.position.set(spot.x, baseY, spot.z);
        tierGroups[spec.tier].add(spirit.root);

        creatures.push({
          type: "spirit",
          tier: spec.tier,
          isl,
          anchorX: spot.x,
          anchorZ: spot.z,
          localX: spot.x,
          localZ: spot.z,
          baseY,
          orbitR: 0.75 + rng() * 1.05,
          orbitSpeed: (0.42 + rng() * 0.36) * ((idx + sIdx) % 2 === 0 ? 1 : -1),
          root: spirit.root,
          mover: spirit.mover,
          glow: spirit.glow,
          miniOrb: spirit.miniOrb,
          baseScale: spirit.baseScale,
          phase: rng() * Math.PI * 2,
          alert: 0
        });
      });

      // --- C. Mose-tusser (1 i Litt, +1 i Middels, +2 inkl. mini-tusse i Mye = 4 per øy) ---
      const tusseSpecs = [
        { tier: 1, mini: false },
        { tier: 2, mini: false },
        { tier: 3, mini: false },
        { tier: 3, mini: true }
      ];
      tusseSpecs.forEach((spec) => {
        const spot = findFreeSpot(isl, obstacles, usedSpots, rng, 0.45, 0.86, spec.mini ? 1.15 : 1.55);
        if (!spot) return;

        const tusse = buildTusse(pal, rng, spec.mini);
        tusse.root.position.set(spot.x, 0, spot.z);
        const yaw = rng() * Math.PI * 2;
        tusse.root.rotation.y = yaw;
        tierGroups[spec.tier].add(tusse.root);

        creatures.push({
          type: "tusse",
          tier: spec.tier,
          isl,
          localX: spot.x,
          localZ: spot.z,
          root: tusse.root,
          mover: tusse.mover,
          glow: tusse.glow,
          baseScale: tusse.baseScale,
          baseYaw: yaw,
          phase: rng() * Math.PI * 2
        });
      });

      // --- D. Skogsånder / Huldrefolk (1 i Litt, +1 i Middels, +1 i Mye = 3 per øy) ---
      const forestTiers = [1, 2, 3];
      forestTiers.forEach((tier, fIdx) => {
        const spot = findFreeSpot(isl, obstacles, usedSpots, rng, 0.52, 0.88, 1.4);
        if (!spot) return;

        const forest = buildForestSpirit(pal, rng);
        forest.root.position.set(spot.x, 0, spot.z);
        tierGroups[tier].add(forest.root);

        creatures.push({
          type: "forest",
          tier,
          isl,
          anchorX: spot.x,
          anchorZ: spot.z,
          localX: spot.x,
          localZ: spot.z,
          orbitR: 0.65 + rng() * 0.95,
          orbitSpeed: (0.28 + rng() * 0.26) * ((fIdx + idx) % 2 === 0 ? 1 : -1),
          root: forest.root,
          mover: forest.mover,
          glow: forest.glow,
          baseScale: forest.baseScale,
          phase: rng() * Math.PI * 2,
          alert: 0
        });
      });

      // --- E. Hagenisser med røde luer (2 i Litt, +1 i Middels = 3, +2 i Mye = 5 per øy) ---
      const nisseTiers = [1, 1, 2, 3, 3];
      nisseTiers.forEach((tier, nIdx) => {
        let spot = null;

        if (nIdx < trees.length) {
          const tree = trees[(nIdx + idx) % trees.length];
          const outAng = tree.angle + (nIdx % 2 === 0 ? 0.58 : -0.58);
          const nx = tree.x + Math.cos(outAng) * 1.38;
          const nz = tree.z + Math.sin(outAng) * 1.38;
          if (Math.hypot(nx, nz) <= isl.r * 0.90) {
            let blocked = false;
            for (let i = 0; i < usedSpots.length; i++) {
              const u = usedSpots[i];
              if (Math.hypot(nx - u.x, nz - u.z) < u.r + 0.95) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              spot = { x: nx, z: nz };
              usedSpots.push({ x: nx, z: nz, r: 1.05 });
            }
          }
        }

        if (!spot) {
          spot = findFreeSpot(isl, obstacles, usedSpots, rng, 0.34, 0.88, 1.05);
        }
        if (!spot) return;

        const nisse = buildNisse(pal, rng);
        nisse.root.position.set(spot.x, 0, spot.z);
        const faceYaw = Math.atan2(-spot.x, -spot.z) + (rng() - 0.5) * 0.9;
        nisse.root.rotation.y = faceYaw;
        tierGroups[tier].add(nisse.root);

        creatures.push({
          type: "nisse",
          tier,
          isl,
          pondCenter,
          homeX: spot.x,
          homeZ: spot.z,
          localX: spot.x,
          localZ: spot.z,
          targetX: spot.x,
          targetZ: spot.z,
          wanderTimer: 0.5 + rng() * 3.0,
          root: nisse.root,
          mover: nisse.mover,
          bodyGroup: nisse.bodyGroup,
          hatGroup: nisse.hatGroup,
          baseScale: nisse.baseScale,
          baseYaw: faceYaw,
          cosYaw: Math.cos(faceYaw),
          sinYaw: Math.sin(faceYaw),
          phase: rng() * Math.PI * 2,
          duck: 0
        });
      });

      // --- F. Lyktemenn (6 i Litt, +6 i Middels, +8 i Mye = 20 per øy) ---
      const wispSpecs = [
        { tier: 1, count: 6 },
        { tier: 2, count: 6 },
        { tier: 3, count: 8 }
      ];
      wispSpecs.forEach((spec) => {
        for (let w = 0; w < spec.count; w++) {
          const nearPond = pondCenter && w < 2;
          const a = rng() * Math.PI * 2;
          const baseDist = nearPond ? pondCenter.radius * (0.4 + rng() * 0.7) : isl.r * (0.35 + rng() * 0.64);
          const ax = nearPond ? pondCenter.x + Math.cos(a) * baseDist : Math.cos(a) * baseDist;
          const az = nearPond ? pondCenter.z + Math.sin(a) * baseDist : Math.sin(a) * baseDist;
          const colorChoice = rng();
          const hex = colorChoice < 0.52 ? 0x6ee7b7 : (colorChoice < 0.85 ? 0x7dd3fc : 0xe9ff97);

          rawWisps.push({
            tier: spec.tier,
            isl,
            anchorX: ax,
            anchorZ: az,
            baseY: 0.65 + rng() * 2.9,
            ampX: 0.55 + rng() * 1.15,
            ampY: 0.28 + rng() * 0.56,
            ampZ: 0.55 + rng() * 1.15,
            speed: 0.60 + rng() * 0.80,
            phase: rng() * Math.PI * 2,
            scale: 0.78 + rng() * 0.68,
            color: new THREE.Color(hex)
          });
        }
      });

      islandEntries.push({ isl, lifeGroup, tierGroups });
    });

    rawWisps.sort((a, b) => a.tier - b.tier);
    const wispTotal = Math.min(MAX_WISPS, rawWisps.length);
    for (let i = 0; i < wispTotal; i++) {
      wisps.push(rawWisps[i]);
    }

    wispTierCounts = [
      0,
      wisps.filter((w) => w.tier <= 1).length,
      wisps.filter((w) => w.tier <= 2).length,
      wisps.length
    ];

    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    wispGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    wispCoreMesh = new THREE.InstancedMesh(pal.geo.wispCore, coreMat, wisps.length);
    wispGlowMesh = new THREE.InstancedMesh(pal.geo.wispGlow, wispGlowMat, wisps.length);
    wispCoreMesh.frustumCulled = false;
    wispGlowMesh.frustumCulled = false;

    for (let i = 0; i < wisps.length; i++) {
      wispCoreMesh.setColorAt(i, wisps[i].color);
      wispGlowMesh.setColorAt(i, wisps[i].color);
    }
    if (wispCoreMesh.instanceColor) wispCoreMesh.instanceColor.needsUpdate = true;
    if (wispGlowMesh.instanceColor) wispGlowMesh.instanceColor.needsUpdate = true;

    sceneRef.add(wispCoreMesh);
    sceneRef.add(wispGlowMesh);

    initialized = true;
    applyVisibility();
    applyTimeOfDayLighting();
  }

  function applyTimeOfDayLighting() {
    if (!initialized || !sceneRef) return;

    if (activeWorldId !== "default") {
      if (eveningStars) eveningStars.visible = false;
      return;
    }

    const p = TIME_PRESETS[currentTimeOfDay] || TIME_PRESETS.noon;

    sceneRef.background = new THREE.Color(p.bg);
    sceneRef.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);

    if (defaultHemiRef) {
      defaultHemiRef.color.setHex(p.hemiSky);
      defaultHemiRef.groundColor.setHex(p.hemiGround);
      defaultHemiRef.intensity = p.hemiIntensity;
    }

    if (defaultSunRef) {
      defaultSunRef.visible = true;
      defaultSunRef.color.setHex(p.sunColor);
      defaultSunRef.intensity = p.sunIntensity;
      defaultSunRef.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    }

    if (craftGlowRef) {
      if (p.craftGlow > 0) {
        craftGlowRef.color.setHex(0x38bdf8);
        craftGlowRef.intensity = p.craftGlow;
      } else {
        craftGlowRef.intensity = 0;
      }
    }

    if (seaGridRef && seaGridRef.material) {
      seaGridRef.material.opacity = p.gridOpacity;
      if (seaGridRef.material.color) seaGridRef.material.color.setHex(p.gridTint);
    }

    if (eveningStars) {
      eveningStars.visible = currentTimeOfDay === "evening";
    }

    if (paletteRef) {
      const b = p.glowBoost;
      paletteRef.mat.spriteCyan.opacity = Math.min(0.95, 0.58 * b);
      paletteRef.mat.spriteMint.opacity = Math.min(0.95, 0.52 * b);
      paletteRef.mat.spriteBlue.opacity = Math.min(0.95, 0.56 * b);
      paletteRef.mat.spiritBody.emissiveIntensity = 0.58 * b;
      paletteRef.mat.spiritEar.emissiveIntensity = 0.36 * b;
      paletteRef.mat.forestBody.emissiveIntensity = 0.34 * b;
      paletteRef.mat.tusseMoss.emissiveIntensity = 0.24 * b;
      paletteRef.mat.tusseMossAlt.emissiveIntensity = 0.24 * b;
      paletteRef.mat.nokkenBody.emissiveIntensity = 0.24 * b;
      paletteRef.mat.pondWater.emissiveIntensity = 0.38 * b;
      paletteRef.mat.lanternGlass.emissiveIntensity = 0.90 * b;
    }

    if (wispGlowMat) {
      wispGlowMat.opacity = Math.min(0.68, 0.34 * p.glowBoost);
    }
  }

  function applyVisibility() {
    if (!initialized) return;
    const tier = (LEVELS[currentLevel] || LEVELS.off).tier;
    const showInWorld = activeWorldId === "default" && tier > 0;

    islandEntries.forEach((entry) => {
      entry.lifeGroup.visible = showInWorld;
      entry.tierGroups[1].visible = showInWorld && tier >= 1;
      entry.tierGroups[2].visible = showInWorld && tier >= 2;
      entry.tierGroups[3].visible = showInWorld && tier >= 3;
    });

    if (wispCoreMesh && wispGlowMesh) {
      wispCoreMesh.visible = showInWorld;
      wispGlowMesh.visible = showInWorld;
      const count = showInWorld ? wispTierCounts[tier] : 0;
      wispCoreMesh.count = count;
      wispGlowMesh.count = count;
    }
  }

  // Returner kollisjonsformer kun for synlige vesener og lykter nær farkosten
  function getSolidColliders(craftPos) {
    if (!initialized || activeWorldId !== "default" || !craftPos) return null;
    const tier = (LEVELS[currentLevel] || LEVELS.off).tier;
    if (tier === 0) return null;

    const out = [];
    const maxDistXZ = 8.5;

    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (c.tier > tier) continue;

      const wx = c.isl.x + c.localX;
      const wz = c.isl.z + c.localZ;
      if (Math.abs(craftPos.x - wx) > maxDistXZ || Math.abs(craftPos.z - wz) > maxDistXZ) continue;

      const baseY = c.isl.y + SURFACE_Y;
      if (craftPos.y < baseY - 2.5 || craftPos.y > baseY + 6.5) continue;

      const sc = c.baseScale || 1.0;

      if (c.type === "tusse") {
        out.push({
          type: "frustum",
          x: wx,
          z: wz,
          yBot: baseY,
          yTop: baseY + 1.48 * sc,
          rBot: 0.62 * sc,
          rTop: 0.46 * sc
        });
      } else if (c.type === "forest") {
        out.push({
          type: "frustum",
          x: wx,
          z: wz,
          yBot: baseY,
          yTop: baseY + 2.15 * sc,
          rBot: 0.42 * sc,
          rTop: 0.34 * sc
        });
      } else if (c.type === "spirit") {
        const sy = baseY + (c.root ? c.root.position.y : c.baseY) + 0.72 * sc;
        out.push({
          type: "sphere",
          x: wx,
          y: sy,
          z: wz,
          r: 0.48 * sc
        });
      } else if (c.type === "nisse") {
        out.push({
          type: "frustum",
          x: wx,
          z: wz,
          yBot: baseY,
          yTop: baseY + 1.15 * sc,
          rBot: 0.72 * sc,
          rTop: 0.42 * sc
        });
      }
    }

    for (let i = 0; i < staticColliders.length; i++) {
      const s = staticColliders[i];
      if (s.tier > tier) continue;

      const wx = s.isl.x + s.localX;
      const wz = s.isl.z + s.localZ;
      if (Math.abs(craftPos.x - wx) > maxDistXZ || Math.abs(craftPos.z - wz) > maxDistXZ) continue;

      const baseY = s.isl.y + SURFACE_Y;
      if (craftPos.y < baseY - 2.0 || craftPos.y > baseY + 3.0) continue;

      out.push({
        type: "frustum",
        x: wx,
        z: wz,
        yBot: baseY,
        yTop: baseY + s.h,
        rBot: s.rBot,
        rTop: s.rTop
      });
    }

    return out.length > 0 ? out : null;
  }

  function setLevel(level) {
    if (!LEVELS[level]) return;
    currentLevel = level;
    applyVisibility();
  }

  function getLevel() {
    return currentLevel;
  }

  function getLevelLabel(level) {
    return (LEVELS[level || currentLevel] || LEVELS.off).label;
  }

  function setTimeOfDay(tod) {
    if (!TIME_PRESETS[tod]) return;
    currentTimeOfDay = tod;
    applyTimeOfDayLighting();
  }

  function getTimeOfDay() {
    return currentTimeOfDay;
  }

  function getTimeOfDayLabel(tod) {
    return (TIME_PRESETS[tod || currentTimeOfDay] || TIME_PRESETS.noon).label;
  }

  function setWorld(worldId) {
    activeWorldId = worldId || "default";
    applyVisibility();
    applyTimeOfDayLighting();
  }

  function update(dt, ctx) {
    if (!initialized || !ctx) return;
    const tier = (LEVELS[currentLevel] || LEVELS.off).tier;
    if (activeWorldId !== "default" || tier === 0 || ctx.isPaused) return;

    const t = ctx.hoverTime || 0;
    const craft = ctx.craftPos;
    const blend = 1 - Math.exp(-4.8 * dt);
    const glowScaleBoost = currentTimeOfDay === "evening" ? 1.24 : (currentTimeOfDay === "morning" ? 1.08 : 1.0);

    // 1. Animer vesener og myke nærhetsreaksjoner
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (c.tier > tier) continue;

      const wx = c.isl.x + c.localX;
      const wy = c.isl.y + SURFACE_Y;
      const wz = c.isl.z + c.localZ;
      const dx = craft ? craft.x - wx : 999;
      const dy = craft ? craft.y - wy : 999;
      const dz = craft ? craft.z - wz : 999;
      const dist = Math.hypot(dx, dy, dz);

      if (c.type === "tusse") {
        const breathe = 1 + Math.sin(t * 2.0 + c.phase) * 0.04;
        c.mover.scale.set(c.baseScale, c.baseScale * breathe, c.baseScale);
        c.mover.rotation.z = Math.sin(t * 1.15 + c.phase) * 0.05;

        const targetYaw = dist < 24
          ? Math.atan2(dx, dz)
          : c.baseYaw + Math.sin(t * 0.45 + c.phase) * 0.30;
        const diff = Math.atan2(Math.sin(targetYaw - c.root.rotation.y), Math.cos(targetYaw - c.root.rotation.y));
        c.root.rotation.y += diff * Math.min(1, dt * 2.4);

        if (c.glow) {
          const gScale = (2.15 + Math.sin(t * 2.6 + c.phase) * 0.18 + (dist < 20 ? 0.35 : 0)) * glowScaleBoost;
          c.glow.scale.set(gScale, gScale, 1);
        }
      } else if (c.type === "spirit") {
        const ang = t * c.orbitSpeed + c.phase;
        const lx = c.anchorX + Math.cos(ang) * c.orbitR;
        const lz = c.anchorZ + Math.sin(ang * 1.3) * c.orbitR * 0.8;
        const vx = -Math.sin(ang) * c.orbitSpeed;
        const vz = Math.cos(ang * 1.3) * c.orbitSpeed * 1.3;

        c.localX = lx;
        c.localZ = lz;
        c.root.position.x = lx;
        c.root.position.z = lz;

        const wantAlert = dist < 24 ? 1 : 0;
        c.alert += (wantAlert - c.alert) * blend;

        c.root.position.y = c.baseY + c.alert * 0.55 + Math.sin(t * 2.4 + c.phase) * 0.24;
        c.mover.rotation.z = Math.sin(t * 1.6 + c.phase) * 0.09;
        c.mover.rotation.x = 0.08 + Math.cos(t * 1.3 + c.phase) * 0.05;

        const targetYaw = wantAlert ? Math.atan2(dx, dz) : Math.atan2(vx, vz);
        const diff = Math.atan2(Math.sin(targetYaw - c.root.rotation.y), Math.cos(targetYaw - c.root.rotation.y));
        c.root.rotation.y += diff * Math.min(1, dt * 3.2);

        if (c.miniOrb) {
          const oa = t * 2.1 + c.phase;
          c.miniOrb.position.set(Math.cos(oa) * 0.58, 0.72 + Math.sin(oa * 1.7) * 0.14, Math.sin(oa) * 0.42);
        }
        if (c.glow) {
          const pulse = (2.4 + c.alert * 0.95 + Math.sin(t * 3.1 + c.phase) * 0.24) * glowScaleBoost;
          c.glow.scale.set(pulse, pulse * 1.08, 1);
        }
      } else if (c.type === "forest") {
        const wantAlert = dist < 24 ? 1 : 0;
        c.alert += (wantAlert - c.alert) * blend;

        const ang = t * c.orbitSpeed + c.phase;
        const lx = c.anchorX + Math.cos(ang) * c.orbitR;
        const lz = c.anchorZ + Math.sin(ang) * c.orbitR;
        const vx = -Math.sin(ang) * c.orbitSpeed;
        const vz = Math.cos(ang) * c.orbitSpeed;

        c.localX = lx;
        c.localZ = lz;
        c.root.position.x = lx;
        c.root.position.z = lz;

        const breathe = 1 + Math.sin(t * 1.9 + c.phase) * 0.03;
        c.mover.scale.set(c.baseScale, c.baseScale * breathe, c.baseScale);
        c.mover.position.y = Math.sin(t * 2.2 + c.phase) * 0.06 + c.alert * 0.14;
        c.mover.rotation.z = Math.sin(t * 1.1 + c.phase) * 0.04;

        const targetYaw = wantAlert ? Math.atan2(dx, dz) : Math.atan2(vx, vz);
        const diff = Math.atan2(Math.sin(targetYaw - c.root.rotation.y), Math.cos(targetYaw - c.root.rotation.y));
        c.root.rotation.y += diff * Math.min(1, dt * 2.8);

        if (c.glow) {
          const pulse = (2.35 + c.alert * 0.85 + Math.sin(t * 2.8 + c.phase) * 0.22) * glowScaleBoost;
          c.glow.scale.set(pulse, pulse * 1.08, 1);
        }
      } else if (c.type === "nisse") {
        const isApproaching = dist < 22;
        let moveTargetX = c.targetX;
        let moveTargetZ = c.targetZ;
        let moveSpeed = 0.85;

        if (isApproaching) {
          // Skynder seg tilbake til steinen sin
          moveTargetX = c.homeX;
          moveTargetZ = c.homeZ;
          moveSpeed = 2.85;
        } else {
          // Vandrer rolig rundt på øya når vi er langt unna
          c.wanderTimer -= dt;
          const distToTarget = Math.hypot(c.targetX - c.localX, c.targetZ - c.localZ);
          if (c.wanderTimer <= 0 || distToTarget < 0.15) {
            pickNisseWanderTarget(c);
            c.wanderTimer = 3.2 + Math.random() * 4.0;
          }
          moveTargetX = c.targetX;
          moveTargetZ = c.targetZ;
        }

        const mx = moveTargetX - c.localX;
        const mz = moveTargetZ - c.localZ;
        const moveDist = Math.hypot(mx, mz);
        let isMoving = false;
        let moveYaw = null;

        if (moveDist > 0.08 && c.duck < 0.25) {
          const step = Math.min(moveDist, moveSpeed * dt);
          c.localX += (mx / moveDist) * step;
          c.localZ += (mz / moveDist) * step;
          isMoving = true;
          moveYaw = Math.atan2(mx, mz);
        }

        // Oppdater posisjonen til nissen relativt til steinen (root er rotert med baseYaw)
        const offX = c.localX - c.homeX;
        const offZ = c.localZ - c.homeZ;
        c.mover.position.x = offX * c.cosYaw - offZ * c.sinYaw;
        c.mover.position.z = offX * c.sinYaw + offZ * c.cosYaw;

        const homeDist = Math.hypot(offX, offZ);
        const wantDuck = (dist < 14.5 && homeDist < 0.35) ? 1 : 0;
        c.duck += (wantDuck - c.duck) * blend;

        const walkFreq = isApproaching ? 13.0 : 6.5;
        const walkHop = isMoving ? Math.abs(Math.sin(t * walkFreq + c.phase)) * 0.065 : 0;
        const bob = Math.sin(t * 2.2 + c.phase) * 0.02 * (1 - c.duck) + walkHop;
        c.mover.rotation.z = isMoving
          ? Math.sin(t * walkFreq + c.phase) * (isApproaching ? 0.13 : 0.08)
          : Math.sin(t * 1.5 + c.phase) * 0.04 * (1 - c.duck);

        // Kroppen, hodet og skjegget dukker helt ned i bakken og forsvinner
        if (c.bodyGroup) {
          c.bodyGroup.position.y = -c.duck * 0.55 + bob;
          c.bodyGroup.scale.set(1, Math.max(0.02, 1 - c.duck * 0.96), 1);
          c.bodyGroup.visible = c.duck < 0.92;
        }

        // Bare den røde nisseluen blir liggende igjen oppå det grønne
        if (c.hatGroup) {
          c.hatGroup.position.y = 0.60 * (1 - c.duck) + 0.02 * c.duck + bob;
          c.hatGroup.rotation.x = c.duck * 0.12;
        }

        // Snur seg mot gangretningen, eller ser på farkosten når den står ved steinen
        let targetLocalYaw;
        if (isMoving && moveYaw !== null) {
          targetLocalYaw = moveYaw - c.baseYaw;
        } else if (dist < 26 && c.duck < 0.6) {
          targetLocalYaw = Math.atan2(dx, dz) - c.baseYaw;
        } else {
          targetLocalYaw = Math.sin(t * 0.4 + c.phase) * 0.22;
        }
        const diff = Math.atan2(
          Math.sin(targetLocalYaw - c.mover.rotation.y),
          Math.cos(targetLocalYaw - c.mover.rotation.y)
        );
        c.mover.rotation.y += diff * Math.min(1, dt * (isApproaching ? 5.5 : 3.2));
      } else if (c.type === "nokken") {
        const duckDist = 11.5 + c.baseScale * 1.1;
        const wantDuck = dist < duckDist ? 1 : 0;
        c.duck += (wantDuck - c.duck) * blend;

        const bob = Math.sin(t * 1.9 + c.phase) * 0.04;
        const sc = c.baseScale;

        // Hodet og øynene synker helt ned under vannflaten og forsvinner
        c.mover.position.y = 0.04 - c.duck * 0.48 * sc + bob * (1 - c.duck);
        c.mover.scale.set(sc, sc * Math.max(0.02, 1 - c.duck * 0.96), sc);
        c.mover.visible = c.duck < 0.92;

        // Sjøgresset legger seg flatt og blir liggende igjen i vannskorpen
        if (c.hairGroup) {
          c.hairGroup.position.y = 0.04 * (1 - c.duck) + 0.125 * c.duck + bob * (1 - c.duck * 0.55);
          const spread = sc * (1 + c.duck * 0.08);
          c.hairGroup.scale.set(spread, sc * (1 - c.duck * 0.82), spread);
        }

        // Vannliljen blir liggende igjen og vugge på vannflaten
        if (c.lilyGroup) {
          const headTopY = 0.04 + 0.37 * sc;
          c.lilyGroup.position.y = headTopY * (1 - c.duck) + 0.135 * c.duck + bob * (1 - c.duck * 0.45);
          c.lilyGroup.rotation.y = Math.sin(t * 0.7 + c.phase) * 0.18;
        }

        const targetYaw = (dist < 30 && c.duck < 0.6)
          ? Math.atan2(dx, dz)
          : c.baseYaw + Math.sin(t * 0.38 + c.phase) * 0.35;
        const diff = Math.atan2(Math.sin(targetYaw - c.root.rotation.y), Math.cos(targetYaw - c.root.rotation.y));
        c.root.rotation.y += diff * Math.min(1, dt * 2.1);
      }
    }

    // 2. Oppdater synlige lyktemenn (InstancedMesh)
    const activeWispCount = wispTierCounts[tier];
    if (wispCoreMesh && wispGlowMesh && activeWispCount > 0) {
      for (let i = 0; i < activeWispCount; i++) {
        const w = wisps[i];
        const phase = t * w.speed + w.phase;
        let wx = w.isl.x + w.anchorX + Math.sin(phase) * w.ampX;
        let wy = w.isl.y + SURFACE_Y + w.baseY + Math.sin(phase * 1.5) * w.ampY;
        let wz = w.isl.z + w.anchorZ + Math.cos(phase * 0.85) * w.ampZ;

        let boost = 1.0;
        if (craft) {
          const dx = wx - craft.x;
          const dy = wy - craft.y;
          const dz = wz - craft.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < 10 && d > 0.01) {
            const push = (1 - d / 10) * 1.6;
            wx += (dx / d) * push;
            wy += push * 0.45;
            wz += (dz / d) * push;
            boost = 1.35;
          }
        }

        const pulse = (0.84 + 0.24 * Math.sin(t * 3.4 + w.phase)) * w.scale * boost;
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        wispCoreMesh.setMatrixAt(i, dummy.matrix);

        dummy.scale.setScalar(pulse * 1.55 * glowScaleBoost);
        dummy.updateMatrix();
        wispGlowMesh.setMatrixAt(i, dummy.matrix);
      }
      wispCoreMesh.instanceMatrix.needsUpdate = true;
      wispGlowMesh.instanceMatrix.needsUpdate = true;
    }
  }

  window.HoverIslandLife = {
    init,
    setLevel,
    getLevel,
    getLevelLabel,
    setTimeOfDay,
    getTimeOfDay,
    getTimeOfDayLabel,
    setWorld,
    getSolidColliders,
    update
  };
})();