/* HoverSpace – SkyHolms: Julepynt på grantrær (window.HoverIslandChristmas).
   Automatisk aktiv i desember (kan overstyres med Jul Av/På i #island-controls).
   Bygger lysende 3D-julestjerner, glødende stjerneglorie, røde/hvite spiralbånd og kuler på alle 52 grantrær. */
(function () {
  "use strict";

  const CONE_CENTER_Y = 4.5;
  const CONE_HEIGHT = 4.4;
  const CONE_RADIUS = 1.7;
  const CONE_SIDES = 7;
  const CONE_TIP_Y = CONE_CENTER_Y + CONE_HEIGHT * 0.5; // 6.7
  const SECTOR_ANGLE = (Math.PI * 2) / CONE_SIDES;
  const COS_HALF_SECTOR = Math.cos(SECTOR_ANGLE * 0.5);

  let initialized = false;
  let activeWorldId = "default";
  let enabled = false;
  let timeOfDay = "noon";
  let islandsRef = [];

  let rootGroup = null;
  let starMesh = null;
  let starMat = null;
  let glowPoints = null;
  let glowMat = null;
  let redRibbonMesh = null;
  let redRibbonMat = null;
  let whiteRibbonMesh = null;
  let whiteRibbonMat = null;
  let redBaubleMesh = null;
  let redBaubleMat = null;
  let whiteBaubleMesh = null;
  let whiteBaubleMat = null;

  let treeDefs = [];
  let redBaubleDefs = [];
  let whiteBaubleDefs = [];
  let animTime = 0;

  const tempMatrix = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3(1, 1, 1);
  const tempEuler = new THREE.Euler();

  function isDecemberNow() {
    return new Date().getMonth() === 11;
  }

  // Deterministisk RNG for naturlig, jevn fordeling av kuler per tre
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Eksakt overflateradius på 7-kantet ConeGeometry ved høyde h og vinkel theta (x=r*sin, z=r*cos)
  function getExactConeSurfaceR(h, theta) {
    const t = Math.max(0, Math.min(1, (CONE_TIP_Y - h) / CONE_HEIGHT));
    const baseR = CONE_RADIUS * t;
    const mod = ((theta % SECTOR_ANGLE) + SECTOR_ANGLE) % SECTOR_ANGLE - SECTOR_ANGLE * 0.5;
    return (baseR * COS_HALF_SECTOR) / Math.cos(mod);
  }

  /* -------------------------------------------------------------
     Geometrier og teksturer (bygges én gang ved oppstart)
     ------------------------------------------------------------- */
  function createStarGeometry(outerR, innerR, depth) {
    const shape = new THREE.Shape();
    const points = 5;
    const oR = outerR || 0.46;
    const iR = innerR || 0.20;
    const d = depth || 0.10;

    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? oR : iR;
      const a = Math.PI / 2 + (i * Math.PI) / points;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: d * 0.4,
      bevelSize: d * 0.3,
      bevelSegments: 1
    });
    geo.translate(0, 0, -d * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  function createStarGlowTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "rgba(255, 252, 224, 0.98)");
    g.addColorStop(0.26, "rgba(255, 224, 112, 0.62)");
    g.addColorStop(0.62, "rgba(251, 191, 36, 0.18)");
    g.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function createSpiralRibbonGeometry(opts) {
    const pts = [];
    const steps = opts.steps || 48;
    const startY = opts.startY;
    const endY = opts.endY;
    const turns = opts.turns;
    const startAngle = opts.startAngle || 0;
    const offsetOut = opts.offsetOut || 0.055;

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = startAngle + u * turns * Math.PI * 2;
      const drape = Math.sin(theta * CONE_SIDES) * 0.035;
      const h = THREE.MathUtils.lerp(startY, endY, u) + drape;
      const r = getExactConeSurfaceR(h, theta) + offsetOut;
      pts.push(new THREE.Vector3(Math.sin(theta) * r, h, Math.cos(theta) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, opts.tubularSegments || 40, opts.tubeRadius || 0.064, 5, false);
  }

  /* -------------------------------------------------------------
     Samle alle 52 grantrær fra islands-listen i app.js
     ------------------------------------------------------------- */
  function collectTrees() {
    treeDefs = [];
    redBaubleDefs = [];
    whiteBaubleDefs = [];
    const rng = makeRng(2412);

    const tiers = [
      { h: 5.42, count: 2 },
      { h: 4.30, count: 4 },
      { h: 3.16, count: 4 }
    ];

    islandsRef.forEach((isl, idx) => {
      const treeCount = isl.beacon ? 4 : 6;
      for (let t = 0; t < treeCount; t++) {
        const angle = (t / treeCount) * Math.PI * 2 + idx * 0.7;
        const dist = isl.r * (0.55 + (t % 2) * 0.16);
        const tx = Math.cos(angle) * dist;
        const tz = Math.sin(angle) * dist;

        const treeIndex = treeDefs.length;
        treeDefs.push({
          island: isl,
          tx,
          tz,
          phase: rng() * Math.PI * 2,
          ribbonRotY: 0
        });

        let colorToggle = treeIndex % 2;
        tiers.forEach((tier, tierIdx) => {
          const baseA = rng() * Math.PI * 2 + tierIdx * 0.85;
          for (let k = 0; k < tier.count; k++) {
            const theta = baseA + (k / tier.count) * Math.PI * 2 + (rng() - 0.5) * 0.28;
            const h = tier.h + (rng() - 0.5) * 0.24;
            const r = getExactConeSurfaceR(h, theta) + 0.11;
            const entry = {
              treeIndex,
              ox: Math.sin(theta) * r,
              oy: h,
              oz: Math.cos(theta) * r,
              scale: 0.9 + rng() * 0.24
            };
            if (colorToggle % 2 === 0) redBaubleDefs.push(entry);
            else whiteBaubleDefs.push(entry);
            colorToggle += 1;
          }
        });
      }
    });
  }

  /* -------------------------------------------------------------
     Bygg 6 lette instans-lag for alle 52 grantrærne
     ------------------------------------------------------------- */
  function buildDecorations() {
    const treeCount = treeDefs.length;
    if (treeCount === 0) return;

    rootGroup = new THREE.Group();
    const glowTex = createStarGlowTexture();

    // 1. Lysende 5-taggede julestjerner i toppen
    const starGeo = createStarGeometry(0.46, 0.20, 0.10);
    starMat = new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: 0xffb703,
      emissiveIntensity: 0.95,
      roughness: 0.24,
      metalness: 0.18
    });
    starMesh = new THREE.InstancedMesh(starGeo, starMat, treeCount);
    rootGroup.add(starMesh);

    // 2. Myk gyllen stjerneglorie (1 Points-kall for alle 52 stjerner)
    const glowPositions = new Float32Array(treeCount * 3);
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPositions, 3));
    glowMat = new THREE.PointsMaterial({
      map: glowTex,
      size: 2.35,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    glowPoints = new THREE.Points(glowGeo, glowMat);
    rootGroup.add(glowPoints);

    // 3. Rødt spiralbånd rundt hvert tre
    const redRibbonGeo = createSpiralRibbonGeometry({
      startY: 6.08,
      endY: 2.68,
      turns: 2.8,
      startAngle: 0.2,
      offsetOut: 0.055,
      tubeRadius: 0.068,
      steps: 44,
      tubularSegments: 38
    });
    redRibbonMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25,
      roughness: 0.36,
      metalness: 0.08
    });
    redRibbonMesh = new THREE.InstancedMesh(redRibbonGeo, redRibbonMat, treeCount);
    rootGroup.add(redRibbonMesh);

    // 4. Hvitt spiralbånd i motsatt fase (skandinavisk rødt + hvitt)
    const whiteRibbonGeo = createSpiralRibbonGeometry({
      startY: 5.62,
      endY: 2.92,
      turns: 2.25,
      startAngle: Math.PI + 0.2,
      offsetOut: 0.05,
      tubeRadius: 0.048,
      steps: 38,
      tubularSegments: 32
    });
    whiteRibbonMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xcbd5e1,
      emissiveIntensity: 0.24,
      roughness: 0.32,
      metalness: 0.06
    });
    whiteRibbonMesh = new THREE.InstancedMesh(whiteRibbonGeo, whiteRibbonMat, treeCount);
    rootGroup.add(whiteRibbonMesh);

    // 5. Røde julekuler
    const baubleGeo = new THREE.IcosahedronGeometry(0.155, 1);
    redBaubleMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0x991b1b,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.22
    });
    redBaubleMesh = new THREE.InstancedMesh(baubleGeo, redBaubleMat, redBaubleDefs.length);
    rootGroup.add(redBaubleMesh);

    // 6. Hvite julekuler
    whiteBaubleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.28,
      roughness: 0.2,
      metalness: 0.14
    });
    whiteBaubleMesh = new THREE.InstancedMesh(baubleGeo, whiteBaubleMat, whiteBaubleDefs.length);
    rootGroup.add(whiteBaubleMesh);

    syncAllTransforms();
    applyLightingForTimeOfDay();
    syncVisibility();
  }

  function syncStarTransforms() {
    if (!starMesh || !glowPoints) return;
    const glowPosAttr = glowPoints.geometry.attributes.position;

    for (let i = 0; i < treeDefs.length; i++) {
      const td = treeDefs[i];
      const wx = td.island.x + td.tx;
      const wy = td.island.y + 7.02;
      const wz = td.island.z + td.tz;

      tempPos.set(wx, wy, wz);
      tempEuler.set(0, td.phase + animTime * 0.55, 0);
      tempQuat.setFromEuler(tempEuler);
      tempScale.set(1, 1, 1);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      starMesh.setMatrixAt(i, tempMatrix);

      glowPosAttr.setXYZ(i, wx, wy, wz);
    }

    starMesh.instanceMatrix.needsUpdate = true;
    glowPosAttr.needsUpdate = true;
  }

  function syncAllTransforms() {
    if (!rootGroup) return;

    syncStarTransforms();

    // Båndene følger øyenes posisjon (uendret rotasjon så de sitter tett på 7-kanten)
    tempQuat.identity();
    tempScale.set(1, 1, 1);
    for (let i = 0; i < treeDefs.length; i++) {
      const td = treeDefs[i];
      tempPos.set(td.island.x + td.tx, td.island.y, td.island.z + td.tz);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      redRibbonMesh.setMatrixAt(i, tempMatrix);
      whiteRibbonMesh.setMatrixAt(i, tempMatrix);
    }
    redRibbonMesh.instanceMatrix.needsUpdate = true;
    whiteRibbonMesh.instanceMatrix.needsUpdate = true;

    // Røde julekuler
    for (let i = 0; i < redBaubleDefs.length; i++) {
      const b = redBaubleDefs[i];
      const td = treeDefs[b.treeIndex];
      tempPos.set(
        td.island.x + td.tx + b.ox,
        td.island.y + b.oy,
        td.island.z + td.tz + b.oz
      );
      tempScale.set(b.scale, b.scale, b.scale);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      redBaubleMesh.setMatrixAt(i, tempMatrix);
    }
    redBaubleMesh.instanceMatrix.needsUpdate = true;

    // Hvite julekuler
    for (let i = 0; i < whiteBaubleDefs.length; i++) {
      const b = whiteBaubleDefs[i];
      const td = treeDefs[b.treeIndex];
      tempPos.set(
        td.island.x + td.tx + b.ox,
        td.island.y + b.oy,
        td.island.z + td.tz + b.oz
      );
      tempScale.set(b.scale, b.scale, b.scale);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      whiteBaubleMesh.setMatrixAt(i, tempMatrix);
    }
    whiteBaubleMesh.instanceMatrix.needsUpdate = true;
  }

  function applyLightingForTimeOfDay() {
    if (!starMat || !glowMat) return;
    const isEvening = timeOfDay === "evening";
    const isMorning = timeOfDay === "morning";

    starMat.emissiveIntensity = isEvening ? 1.65 : (isMorning ? 1.15 : 0.92);
    glowMat.size = isEvening ? 3.2 : (isMorning ? 2.55 : 2.2);
    glowMat.opacity = isEvening ? 0.95 : (isMorning ? 0.82 : 0.72);

    if (redRibbonMat) redRibbonMat.emissiveIntensity = isEvening ? 0.45 : 0.22;
    if (whiteRibbonMat) whiteRibbonMat.emissiveIntensity = isEvening ? 0.42 : 0.20;
    if (redBaubleMat) redBaubleMat.emissiveIntensity = isEvening ? 0.52 : 0.26;
    if (whiteBaubleMat) whiteBaubleMat.emissiveIntensity = isEvening ? 0.50 : 0.26;
  }

  function syncVisibility() {
    const visible = Boolean(enabled && activeWorldId === "default");
    if (rootGroup) {
      rootGroup.visible = visible;
    }
  }

  /* -------------------------------------------------------------
     Offentlig API for app.js
     ------------------------------------------------------------- */
  window.HoverIslandChristmas = {
    init(ctx) {
      if (initialized) return;
      initialized = true;

      islandsRef = (ctx && ctx.islands) || [];
      enabled = isDecemberNow();

      collectTrees();
      buildDecorations();

      if (rootGroup && ctx && ctx.scene) {
        ctx.scene.add(rootGroup);
      }
    },

    isDecember() {
      return isDecemberNow();
    },

    isEnabled() {
      return enabled;
    },

    setEnabled(next) {
      enabled = Boolean(next);
      syncVisibility();
      if (enabled) syncAllTransforms();
    },

    setWorld(worldId) {
      activeWorldId = worldId;
      syncVisibility();
    },

    setSpacing() {
      if (!initialized) return;
      syncAllTransforms();
    },

    setTimeOfDay(tod) {
      if (tod !== "morning" && tod !== "noon" && tod !== "evening") return;
      timeOfDay = tod;
      applyLightingForTimeOfDay();
    },

    update(dt, state) {
      if (!initialized || !enabled || activeWorldId !== "default") return;
      if (state && state.isPaused) return;

      animTime += dt;
      syncStarTransforms();

      // Myk, levende stjerneglød
      if (starMat && glowMat) {
        const pulse = 0.5 + 0.5 * Math.sin(animTime * 2.8);
        const isEvening = timeOfDay === "evening";
        const baseEmissive = isEvening ? 1.55 : (timeOfDay === "morning" ? 1.1 : 0.88);
        const baseSize = isEvening ? 3.05 : (timeOfDay === "morning" ? 2.45 : 2.1);
        starMat.emissiveIntensity = baseEmissive + pulse * (isEvening ? 0.42 : 0.24);
        glowMat.size = baseSize + pulse * (isEvening ? 0.48 : 0.25);
      }
    }
  };
})();