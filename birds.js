/* HoverSpace – Modulære fugler for SensorySpace (selvlysende himmelsvevere + vingesvosj)
   og SkyHolms (frie lav-poly fugleflokker i 1 tegnekall via InstancedMesh, med varm
   hvit/gyllen kveldsglød i "Kveld"-modus). */
(function () {
  "use strict";

  const SENSORY_COUNT = 7;
  const FLOCK_COUNT = 3;
  const BIRDS_PER_FLOCK = 7; // 21 fugler totalt i SkyHolms (1 tegnekall)
  const DEFAULT_BIRD_TOTAL = FLOCK_COUNT * BIRDS_PER_FLOCK;

  const SENSORY_PALETTES = [
    { body: 0xe0f2fe, inner: 0xbae6fd, outer: 0x7dd3fc, emissive: 0x38bdf8 },
    { body: 0xe6fffa, inner: 0x99f6e4, outer: 0x5eead4, emissive: 0x2dd4bf },
    { body: 0xf3e8ff, inner: 0xe9d5ff, outer: 0xd8b4fe, emissive: 0xa855f7 },
    { body: 0xf0f9ff, inner: 0xcffafe, outer: 0x67e8f9, emissive: 0x22d3ee }
  ];

  // Farger for SkyHolms-fugler (dag vs. varm hvit/gyllen kveldsglød)
  const DAY_BIRD_COLOR = new THREE.Color(0xf1f5f9);
  const EVENING_BIRD_COLOR = new THREE.Color(0xfffbeb);
  const EVENING_GLOW_COLOR = new THREE.Color(0xffdc80);

  let initialized = false;
  let currentWorld = "default";
  let currentScale = 1.0;
  let elapsedTime = 0;

  // Kveld-tilstand (0 = dag/morgen/middag, 1 = kveld)
  let targetEvening = 0;
  let eveningBlend = 0;
  let explicitTimeOverride = false;

  // SensorySpace-gruppe og data
  let sensoryGroup = null;
  const skyGliders = [];

  // SkyHolms-gruppe og instansiert flokk
  let defaultGroup = null;
  let flockMesh = null;
  let flockMaterial = null;
  let wingStateAttr = null;
  const flockLeaders = [];
  const flockBirds = [];
  const dummy = new THREE.Object3D();
  dummy.rotation.order = "YXZ";

  // Web Audio – prosedyrelt vingesvosj (kun filtrert støy, ingen noter)
  let noiseBuffer = null;
  let noiseBufferCtx = null;
  let lastGlobalWhooshMs = 0;

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function normalizeAngle(rad) {
    return Math.atan2(Math.sin(rad), Math.cos(rad));
  }

  function isEveningValue(val) {
    if (typeof val === "boolean") return val;
    if (typeof val !== "string") return false;
    const s = val.toLowerCase().trim();
    return s === "evening" || s === "kveld" || s === "night" || s === "natt" || s === "dusk";
  }

  function ensureNoiseBuffer(audioCtx) {
    if (noiseBuffer && noiseBufferCtx === audioCtx) return noiseBuffer;
    const len = Math.floor(audioCtx.sampleRate * 2.2);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    // Myk rosa-lignende støy (varmere og mer luftig enn ren hvit støy)
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.45));
    }
    noiseBuffer = buf;
    noiseBufferCtx = audioCtx;
    return buf;
  }

  function playWingWhoosh(audioCtx, proximity, pan, isGlide) {
    const nowMs = performance.now();
    if (nowMs - lastGlobalWhooshMs < 260) return;
    lastGlobalWhooshMs = nowMs;

    const now = audioCtx.currentTime;
    const buf = ensureNoiseBuffer(audioCtx);

    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(isGlide ? 2.5 : 1.6, now);

    const dur = isGlide ? 0.72 : 0.42;
    const startFreq = isGlide ? 340 : 520;
    const peakFreq = isGlide ? 540 : 880;
    const endFreq = isGlide ? 240 : 300;

    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(peakFreq, now + dur * 0.35);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    const gain = audioCtx.createGain();
    const peakGain = Math.max(0.004, Math.min(0.11, proximity * (isGlide ? 0.065 : 0.095)));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + dur * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    if (typeof audioCtx.createStereoPanner === "function") {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan || 0)), now);
      filter.connect(panner);
      panner.connect(gain);
    } else {
      filter.connect(gain);
    }
    gain.connect(audioCtx.destination);

    const offset = Math.random() * 1.1;
    src.start(now, offset);
    src.stop(now + dur + 0.04);
  }

  /* =========================================================================
     SENSORYSPACE – Selvlysende himmelsvevere med to-leddede vinger
     ========================================================================= */
  function createWingSegmentGeo(width, depth, tipTaper) {
    const geo = new THREE.BufferGeometry();
    const backTip = -depth * (0.35 + tipTaper * 0.25);
    const frontTip = depth * (0.45 - tipTaper * 0.2);
    const verts = new Float32Array([
      0, 0, depth * 0.5,
      width, 0, frontTip,
      width, 0, backTip,

      0, 0, depth * 0.5,
      width, 0, backTip,
      0, 0, -depth * 0.5
    ]);
    geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildSensoryGlider(palette) {
    const root = new THREE.Group();
    root.rotation.order = "YXZ";

    const bodyMat = new THREE.MeshLambertMaterial({
      color: palette.body,
      emissive: palette.emissive,
      emissiveIntensity: 0.65
    });
    const innerMat = new THREE.MeshLambertMaterial({
      color: palette.inner,
      emissive: palette.emissive,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide
    });
    const outerMat = new THREE.MeshLambertMaterial({
      color: palette.outer,
      emissive: palette.emissive,
      emissiveIntensity: 0.78,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });

    const bodyGeo = new THREE.ConeGeometry(0.28, 2.1, 6);
    bodyGeo.rotateX(Math.PI * 0.5);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    root.add(body);

    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([
          0, 0, -0.85,
          -0.46, 0.05, -1.75,
          0.46, 0.05, -1.75
        ]),
        3
      )
    );
    tailGeo.computeVertexNormals();
    const tail = new THREE.Mesh(tailGeo, outerMat);
    root.add(tail);

    const innerWidth = 1.15;
    const outerWidth = 1.25;
    const innerGeo = createWingSegmentGeo(innerWidth, 1.05, 0.3);
    const outerGeo = createWingSegmentGeo(outerWidth, 0.85, 0.75);

    const rightInnerPivot = new THREE.Group();
    rightInnerPivot.position.set(0.18, 0.04, 0.12);
    const rightInnerMesh = new THREE.Mesh(innerGeo, innerMat);
    rightInnerPivot.add(rightInnerMesh);

    const rightOuterPivot = new THREE.Group();
    rightOuterPivot.position.set(innerWidth, 0, -0.05);
    const rightOuterMesh = new THREE.Mesh(outerGeo, outerMat);
    rightOuterPivot.add(rightOuterMesh);
    rightInnerPivot.add(rightOuterPivot);
    root.add(rightInnerPivot);

    const leftInnerPivot = new THREE.Group();
    leftInnerPivot.position.set(-0.18, 0.04, 0.12);
    const leftInnerMesh = new THREE.Mesh(innerGeo, innerMat);
    leftInnerMesh.scale.x = -1;
    leftInnerPivot.add(leftInnerMesh);

    const leftOuterPivot = new THREE.Group();
    leftOuterPivot.position.set(-innerWidth, 0, -0.05);
    const leftOuterMesh = new THREE.Mesh(outerGeo, outerMat);
    leftOuterMesh.scale.x = -1;
    leftOuterPivot.add(leftOuterMesh);
    leftInnerPivot.add(leftOuterPivot);
    root.add(leftInnerPivot);

    const scale = randRange(0.85, 1.3);
    root.scale.setScalar(scale);

    return {
      root,
      leftInnerPivot,
      rightInnerPivot,
      leftOuterPivot,
      rightOuterPivot,
      angle: randRange(0, Math.PI * 2),
      orbitRadius: randRange(36, 95),
      orbitSpeed: randRange(0.09, 0.16) * (Math.random() < 0.5 ? 1 : -1),
      centerX: randRange(-38, 38),
      centerZ: randRange(-38, 38),
      baseY: randRange(38, 72),
      bobAmp: randRange(2.5, 6.5),
      bobSpeed: randRange(0.35, 0.65),
      bobPhase: randRange(0, Math.PI * 2),
      flapPhase: randRange(0, Math.PI * 2),
      flapFreq: randRange(2.2, 3.1),
      glideTimer: randRange(2.0, 5.5),
      gliding: false,
      lastWhooshMs: 0,
      prevX: 0,
      prevY: 45,
      prevZ: 0,
      yaw: 0
    };
  }

  function buildSensoryGroup(scene) {
    sensoryGroup = new THREE.Group();
    sensoryGroup.name = "HoverBirdsSensory";
    skyGliders.length = 0;

    for (let i = 0; i < SENSORY_COUNT; i++) {
      const palette = SENSORY_PALETTES[i % SENSORY_PALETTES.length];
      const glider = buildSensoryGlider(palette);
      glider.prevX = glider.centerX + Math.cos(glider.angle) * glider.orbitRadius;
      glider.prevZ = glider.centerZ + Math.sin(glider.angle) * glider.orbitRadius;
      glider.prevY = glider.baseY;
      glider.root.position.set(glider.prevX, glider.prevY, glider.prevZ);
      sensoryGroup.add(glider.root);
      skyGliders.push(glider);
    }

    scene.add(sensoryGroup);
  }

  /* =========================================================================
     SKYHOLMS – Lav-poly fugleflokker i 1 tegnekall (InstancedMesh)
     ========================================================================= */
  function buildLowPolyBirdGeometry() {
    const tris = [
      // Kropp – høyre/venstre rygg og buk
      0, 0.08, 0.72,   0.14, 0.04, 0.06,  0, 0.15, -0.05,
      0, 0.08, 0.72,   0, 0.15, -0.05,   -0.14, 0.04, 0.06,
      0, 0.08, 0.72,   0, -0.07, -0.05,   0.14, 0.04, 0.06,
      0, 0.08, 0.72,  -0.14, 0.04, 0.06,  0, -0.07, -0.05,

      // Bakre kropp mot hale
      0, 0.15, -0.05,  0.14, 0.04, 0.06,  0, 0.03, -0.62,
      0, 0.15, -0.05,  0, 0.03, -0.62,   -0.14, 0.04, 0.06,
      0, -0.07, -0.05, 0, 0.03, -0.62,    0.14, 0.04, 0.06,
      0, -0.07, -0.05,-0.14, 0.04, 0.06,  0, 0.03, -0.62,

      // Halevifte
      0, 0.03, -0.52,  0.22, 0.05, -0.92, -0.22, 0.05, -0.92,

      // Høyre vinge (indre + ytre spiss)
      0.13, 0.06, 0.24,  0.66, 0.09, 0.10,  0.13, 0.04, -0.22,
      0.13, 0.04, -0.22, 0.66, 0.09, 0.10,  0.58, 0.05, -0.24,
      0.66, 0.09, 0.10,  1.22, 0.03, -0.18, 0.58, 0.05, -0.24,

      // Venstre vinge (indre + ytre spiss)
     -0.13, 0.06, 0.24, -0.13, 0.04, -0.22,-0.66, 0.09, 0.10,
     -0.13, 0.04, -0.22,-0.58, 0.05, -0.24,-0.66, 0.09, 0.10,
     -0.66, 0.09, 0.10, -0.58, 0.05, -0.24,-1.22, 0.03, -0.18
    ];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tris), 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildDefaultGroup(scene) {
    defaultGroup = new THREE.Group();
    defaultGroup.name = "HoverBirdsSkyHolms";

    const geo = buildLowPolyBirdGeometry();
    const wingStates = new Float32Array(DEFAULT_BIRD_TOTAL);
    wingStateAttr = new THREE.InstancedBufferAttribute(wingStates, 1);
    wingStateAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aWingState", wingStateAttr);

    flockMaterial = new THREE.MeshLambertMaterial({
      color: DAY_BIRD_COLOR.clone(),
      emissive: EVENING_GLOW_COLOR.clone(),
      emissiveIntensity: 0.0,
      side: THREE.DoubleSide
    });

    flockMaterial.onBeforeCompile = function (shader) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nattribute float aWingState;"
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        [
          "#include <begin_vertex>",
          "float wingAbsX = abs(position.x);",
          "if (wingAbsX > 0.14) {",
          "  float reach = wingAbsX - 0.14;",
          "  float bend = pow(reach, 1.15);",
          "  transformed.y += sin(aWingState) * bend * 0.62;",
          "  transformed.z += cos(aWingState) * bend * 0.07;",
          "}"
        ].join("\n")
      );
    };
    flockMaterial.customProgramCacheKey = function () {
      return "hover_birds_skyholms_v3";
    };

    flockMesh = new THREE.InstancedMesh(geo, flockMaterial, DEFAULT_BIRD_TOTAL);
    flockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flockMesh.frustumCulled = false;
    defaultGroup.add(flockMesh);

    flockLeaders.length = 0;
    flockBirds.length = 0;

    for (let f = 0; f < FLOCK_COUNT; f++) {
      const startAngle = (f / FLOCK_COUNT) * Math.PI * 2 + randRange(-0.4, 0.4);
      const radiusX = randRange(52, 108);
      const radiusZ = randRange(48, 104);
      const centerX = randRange(-45, 45);
      const centerZ = randRange(-45, 45);
      const baseY = randRange(30, 56);

      const leader = {
        centerX,
        centerZ,
        radiusX,
        radiusZ,
        angle: startAngle,
        angularSpeed: randRange(0.11, 0.17) * (f % 2 === 0 ? 1 : -1),
        wobbleFreq: randRange(0.22, 0.42),
        wobbleAmp: randRange(8, 18),
        wobblePhase: randRange(0, Math.PI * 2),
        baseY,
        yAmp: randRange(3.5, 7.5),
        ySpeed: randRange(0.28, 0.5),
        yPhase: randRange(0, Math.PI * 2),
        x: centerX + Math.cos(startAngle) * radiusX,
        y: baseY,
        z: centerZ + Math.sin(startAngle) * radiusZ,
        vx: 0,
        vy: 0,
        vz: 1,
        yaw: 0
      };
      flockLeaders.push(leader);

      for (let b = 0; b < BIRDS_PER_FLOCK; b++) {
        const idx = f * BIRDS_PER_FLOCK + b;
        const side = b === 0 ? 0 : (b % 2 === 1 ? 1 : -1);
        const rank = Math.ceil(b / 2);
        const offsetRight = side * (2.6 * rank + randRange(-0.9, 0.9));
        const offsetBack = -rank * 2.8 + randRange(-1.1, 0.8);
        const offsetUp = randRange(-1.6, 1.8);

        flockBirds.push({
          idx,
          flockIndex: f,
          offsetRight,
          offsetBack,
          offsetUp,
          driftPhase: randRange(0, Math.PI * 2),
          driftSpeed: randRange(0.6, 1.15),
          x: leader.x + offsetRight,
          y: leader.y + offsetUp,
          z: leader.z + offsetBack,
          vx: 0,
          vy: 0,
          vz: 1,
          yaw: 0,
          roll: 0,
          pitch: 0,
          scale: randRange(0.88, 1.24),
          flapPhase: randRange(0, Math.PI * 2),
          flapFreq: randRange(6.2, 8.2),
          glideTimer: randRange(1.2, 4.2),
          gliding: Math.random() < 0.35
        });
      }
    }

    scene.add(defaultGroup);
  }

  /* =========================================================================
     OPPDATERING AV VISNING, KVELDSGLØD OG BEVEGELSE
     ========================================================================= */
  function syncVisibility() {
    if (!initialized) return;
    const isSensory = currentWorld === "sensory";
    const isSkyHolms = currentWorld === "default" || currentWorld === "skyholms";
    if (sensoryGroup) sensoryGroup.visible = isSensory;
    if (defaultGroup) defaultGroup.visible = isSkyHolms;
  }

  function detectEveningFromEnvironment(ctx) {
    if (ctx && typeof ctx === "object") {
      if (typeof ctx.isEvening === "boolean") return ctx.isEvening ? 1 : 0;
      if (typeof ctx.timeOfDay === "string") return isEveningValue(ctx.timeOfDay) ? 1 : 0;
    }
    if (explicitTimeOverride) return targetEvening;

    const life = window.HoverIslandLife;
    if (life) {
      if (typeof life.getTimeOfDay === "function") {
        return isEveningValue(life.getTimeOfDay()) ? 1 : 0;
      }
      if (typeof life.timeOfDay === "string") {
        return isEveningValue(life.timeOfDay) ? 1 : 0;
      }
    }
    return targetEvening;
  }

  function updateSkyHolmsEveningGlow(dt, ctx) {
    if (!flockMaterial) return;
    const desired = detectEveningFromEnvironment(ctx);
    const blendRate = Math.min(1, dt * 2.2);
    eveningBlend += (desired - eveningBlend) * blendRate;

    flockMaterial.color.copy(DAY_BIRD_COLOR).lerp(EVENING_BIRD_COLOR, eveningBlend);

    if (eveningBlend > 0.004) {
      const pulse = 0.86 + 0.14 * Math.sin(elapsedTime * 1.45);
      flockMaterial.emissiveIntensity = eveningBlend * 0.92 * pulse;
    } else {
      flockMaterial.emissiveIntensity = 0.0;
    }
  }

  function updateSensoryGliders(dt, ctx) {
    const craftPos = ctx && ctx.craftPos ? ctx.craftPos : null;
    const craftYaw = ctx && typeof ctx.craftYaw === "number"
      ? ctx.craftYaw
      : (ctx && typeof ctx.craftHeading === "number" ? ctx.craftHeading : 0);
    const soundAllowed = !ctx || (ctx.soundOn !== false && !ctx.muted);
    const audioCtx = soundAllowed && ctx
      ? (typeof ctx.getAudioCtx === "function" ? ctx.getAudioCtx() : ctx.audioCtx)
      : null;
    const nowMs = performance.now();

    for (let i = 0; i < skyGliders.length; i++) {
      const g = skyGliders[i];
      g.angle += g.orbitSpeed * dt;
      g.bobPhase += g.bobSpeed * dt;

      const r = g.orbitRadius * currentScale;
      const cx = g.centerX * currentScale;
      const cz = g.centerZ * currentScale;

      const nx = cx + Math.cos(g.angle) * r;
      const nz = cz + Math.sin(g.angle) * r;
      const ny = g.baseY + Math.sin(g.bobPhase) * g.bobAmp;

      const vx = (nx - g.prevX) / Math.max(dt, 0.001);
      const vy = (ny - g.prevY) / Math.max(dt, 0.001);
      const vz = (nz - g.prevZ) / Math.max(dt, 0.001);

      const targetYaw = Math.atan2(vx, vz);
      const yawDiff = normalizeAngle(targetYaw - g.yaw);
      g.yaw = normalizeAngle(g.yaw + yawDiff * Math.min(1, dt * 6));

      const horizSpeed = Math.hypot(vx, vz) || 1;
      const pitch = Math.max(-0.45, Math.min(0.45, -Math.atan2(vy, horizSpeed)));
      const roll = Math.max(-0.55, Math.min(0.55, -yawDiff * 2.2));

      g.root.position.set(nx, ny, nz);
      g.root.rotation.set(pitch, g.yaw, roll);

      g.prevX = nx;
      g.prevY = ny;
      g.prevZ = nz;

      g.glideTimer -= dt;
      if (g.glideTimer <= 0) {
        g.gliding = !g.gliding;
        g.glideTimer = g.gliding ? randRange(2.4, 5.2) : randRange(2.0, 4.4);
      }

      if (g.gliding) {
        g.flapPhase += dt * 0.65;
      } else {
        g.flapPhase += dt * g.flapFreq;
      }

      const innerAmp = g.gliding ? 0.14 : 0.48;
      const outerAmp = g.gliding ? 0.12 : 0.42;
      const innerAngle = Math.sin(g.flapPhase) * innerAmp + 0.08;
      const outerAngle = Math.sin(g.flapPhase - 0.7) * outerAmp;

      g.rightInnerPivot.rotation.z = innerAngle;
      g.rightOuterPivot.rotation.z = outerAngle;
      g.leftInnerPivot.rotation.z = -innerAngle;
      g.leftOuterPivot.rotation.z = -outerAngle;

      if (audioCtx && craftPos && audioCtx.state === "running") {
        const dx = nx - craftPos.x;
        const dy = ny - craftPos.y;
        const dz = nz - craftPos.z;
        const dist = Math.hypot(dx, dy, dz);
        const maxDist = 42;
        if (dist < maxDist && nowMs - g.lastWhooshMs > (g.gliding ? 2800 : 1650)) {
          g.lastWhooshMs = nowMs;
          const proximity = Math.pow(1 - dist / maxDist, 1.5);
          const rightX = Math.cos(craftYaw);
          const rightZ = -Math.sin(craftYaw);
          const pan = (dx * rightX + dz * rightZ) / Math.max(dist, 1);
          playWingWhoosh(audioCtx, proximity, pan, g.gliding);
        }
      }
    }
  }

  function updateSkyHolmsFlocks(dt, ctx) {
    if (!flockMesh || !wingStateAttr) return;

    updateSkyHolmsEveningGlow(dt, ctx);

    for (let f = 0; f < flockLeaders.length; f++) {
      const L = flockLeaders[f];
      const prevX = L.x;
      const prevY = L.y;
      const prevZ = L.z;

      L.angle += L.angularSpeed * dt;
      L.wobblePhase += L.wobbleFreq * dt;
      L.yPhase += L.ySpeed * dt;

      const wobble = Math.sin(L.wobblePhase) * L.wobbleAmp;
      const rx = (L.radiusX + wobble) * currentScale;
      const rz = (L.radiusZ - wobble * 0.65) * currentScale;
      const cx = L.centerX * currentScale;
      const cz = L.centerZ * currentScale;

      L.x = cx + Math.cos(L.angle) * rx;
      L.z = cz + Math.sin(L.angle) * rz;
      L.y = L.baseY + Math.sin(L.yPhase) * L.yAmp;

      L.vx = (L.x - prevX) / Math.max(dt, 0.001);
      L.vy = (L.y - prevY) / Math.max(dt, 0.001);
      L.vz = (L.z - prevZ) / Math.max(dt, 0.001);
      L.yaw = Math.atan2(L.vx, L.vz);
    }

    const wingArr = wingStateAttr.array;

    for (let i = 0; i < flockBirds.length; i++) {
      const b = flockBirds[i];
      const L = flockLeaders[b.flockIndex];

      b.driftPhase += b.driftSpeed * dt;
      const sinY = Math.sin(L.yaw);
      const cosY = Math.cos(L.yaw);

      const fwdX = sinY;
      const fwdZ = cosY;
      const rightX = cosY;
      const rightZ = -sinY;

      const swayRight = Math.sin(b.driftPhase) * 1.35;
      const swayUp = Math.cos(b.driftPhase * 0.85) * 0.75;

      const targetX = L.x + rightX * (b.offsetRight + swayRight) + fwdX * b.offsetBack;
      const targetZ = L.z + rightZ * (b.offsetRight + swayRight) + fwdZ * b.offsetBack;
      const targetY = L.y + b.offsetUp + swayUp;

      const follow = Math.min(1, dt * 2.4);
      const prevX = b.x;
      const prevY = b.y;
      const prevZ = b.z;

      b.x += (targetX - b.x) * follow;
      b.y += (targetY - b.y) * follow;
      b.z += (targetZ - b.z) * follow;

      const vx = (b.x - prevX) / Math.max(dt, 0.001);
      const vy = (b.y - prevY) / Math.max(dt, 0.001);
      const vz = (b.z - prevZ) / Math.max(dt, 0.001);
      const horizSpeed = Math.hypot(vx, vz);

      if (horizSpeed > 0.05) {
        const desiredYaw = Math.atan2(vx, vz);
        const yawDelta = normalizeAngle(desiredYaw - b.yaw);
        b.yaw = normalizeAngle(b.yaw + yawDelta * Math.min(1, dt * 6.5));

        const desiredRoll = Math.max(-0.62, Math.min(0.62, -yawDelta * 3.0));
        b.roll += (desiredRoll - b.roll) * Math.min(1, dt * 5.0);

        const desiredPitch = Math.max(-0.42, Math.min(0.42, -Math.atan2(vy, horizSpeed)));
        b.pitch += (desiredPitch - b.pitch) * Math.min(1, dt * 5.0);
      }

      b.glideTimer -= dt;
      if (b.glideTimer <= 0) {
        b.gliding = !b.gliding;
        b.glideTimer = b.gliding ? randRange(1.0, 2.8) : randRange(1.6, 3.8);
      }

      if (b.gliding) {
        const diff = normalizeAngle(0.22 - b.flapPhase);
        b.flapPhase += diff * Math.min(1, dt * 5.0);
      } else {
        b.flapPhase += dt * b.flapFreq;
      }

      wingArr[b.idx] = b.flapPhase;

      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.pitch, b.yaw, b.roll);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      flockMesh.setMatrixAt(b.idx, dummy.matrix);
    }

    wingStateAttr.needsUpdate = true;
    flockMesh.instanceMatrix.needsUpdate = true;
  }

  /* =========================================================================
     OFFENTLIG GRENSESNITT (window.HoverBirds)
     ========================================================================= */
  window.HoverBirds = {
    init: function (sceneOrOpts, maybeOpts) {
      const scene = sceneOrOpts && sceneOrOpts.isScene
        ? sceneOrOpts
        : (sceneOrOpts && sceneOrOpts.scene ? sceneOrOpts.scene : null);
      if (!scene || initialized) return;

      const opts = (sceneOrOpts && !sceneOrOpts.isScene ? sceneOrOpts : maybeOpts) || {};
      const initScale = typeof opts.worldScale === "number" ? opts.worldScale : opts.scale;
      if (typeof initScale === "number" && isFinite(initScale) && initScale > 0.1) {
        currentScale = initScale;
      }
      if (typeof opts.world === "string") currentWorld = opts.world;
      if (typeof opts.worldId === "string") currentWorld = opts.worldId;
      if (opts.timeOfDay !== undefined) {
        targetEvening = isEveningValue(opts.timeOfDay) ? 1 : 0;
        eveningBlend = targetEvening;
      }

      buildSensoryGroup(scene);
      buildDefaultGroup(scene);
      initialized = true;
      syncVisibility();
    },

    setWorld: function (worldName) {
      currentWorld = worldName || "default";
      syncVisibility();
    },

    setScale: function (scale) {
      if (typeof scale === "number" && isFinite(scale) && scale > 0.1) {
        currentScale = scale;
      }
    },

    setSpacing: function (scale) {
      if (typeof scale === "number" && isFinite(scale) && scale > 0.1) {
        currentScale = scale;
      }
    },

    setTimeOfDay: function (mode) {
      explicitTimeOverride = true;
      targetEvening = isEveningValue(mode) ? 1 : 0;
    },

    setEveningMode: function (enabled) {
      explicitTimeOverride = true;
      targetEvening = enabled ? 1 : 0;
    },

    update: function (dt, ctx) {
      if (!initialized) return;
      if (ctx && ctx.isPaused) return;

      const safeDt = Math.min(Math.max(dt || 0, 0.001), 0.08);
      elapsedTime += safeDt;

      if (ctx && typeof ctx === "object") {
        const nextWorld = typeof ctx.worldId === "string" ? ctx.worldId : ctx.world;
        if (typeof nextWorld === "string" && nextWorld !== currentWorld) {
          currentWorld = nextWorld;
          syncVisibility();
        }
        const nextScale = typeof ctx.worldScale === "number" ? ctx.worldScale : ctx.scale;
        if (typeof nextScale === "number" && isFinite(nextScale) && nextScale > 0.1) {
          currentScale = nextScale;
        }
      }

      if (currentWorld === "sensory") {
        updateSensoryGliders(safeDt, ctx);
      } else if (currentWorld === "default" || currentWorld === "skyholms") {
        updateSkyHolmsFlocks(safeDt, ctx);
      }
    },

    getState: function () {
      return {
        initialized: initialized,
        world: currentWorld,
        scale: currentScale,
        eveningBlend: eveningBlend
      };
    }
  };
})();