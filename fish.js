/* HoverSpace – Modulære fiskestimer i havet for SkyHolms (7 stimer / 98 fisk
   i 1 tegnekall via InstancedMesh, under 90 % gjennomsiktig havflate uten
   rutenett, med dypblå dag-/morgenforløpning, diffus horisontdis i Morgen og
   Kveld, samt tydelig selvlysende rød glød på fiskene i Kveld-modus). */
(function () {
  "use strict";

  const SCHOOL_COUNT = 7;
  const FISH_PER_SCHOOL = 14; // 98 fisk totalt i 1 tegnekall
  const TOTAL_FISH = SCHOOL_COUNT * FISH_PER_SCHOOL;

  // Farger: dempet mørkeblå på dagtid -> kraftig selvlysende rød i Kveld-modus
  const DAY_FISH_COLOR = new THREE.Color(0x0b2540);
  const EVENING_FISH_COLOR = new THREE.Color(0xff5c6c);
  const EVENING_GLOW_COLOR = new THREE.Color(0xff1428);

  // Havfarger for Middag, Morgen og Kveld (nær nedre skjermkant -> midt -> horisont)
  const NOON_SEA_NEAR = new THREE.Color(0x0a3466);
  const NOON_SEA_MID = new THREE.Color(0x1b5c94);
  const NOON_SEA_FAR = new THREE.Color(0x4b8dbd);

  const MORNING_SEA_NEAR = new THREE.Color(0x0c2e54);
  const MORNING_SEA_MID = new THREE.Color(0x14416e);
  const MORNING_SEA_FAR = new THREE.Color(0x4e799e);

  const EVENING_SEA_NEAR = new THREE.Color(0x010308);
  const EVENING_SEA_MID = new THREE.Color(0x050d1c);
  const EVENING_SEA_FAR = new THREE.Color(0x142640);

  // Fargetoner for horisontdis (Morgen og Kveld)
  const MORNING_HORIZON_COLOR = new THREE.Color(0xdbe5ee);
  const EVENING_HORIZON_COLOR = new THREE.Color(0x386296);

  let initialized = false;
  let currentWorld = "default";
  let currentScale = 1.0;
  let waterLevel = 0.0;
  let elapsedTime = 0;

  // Døgntid-tilstand
  let targetTimeOfDay = "noon"; // "morning" | "noon" | "evening"
  let eveningBlend = 0;
  let morningBlend = 0;
  let explicitTimeOverride = false;

  let fishGroup = null;
  let fishMesh = null;
  let fishMaterial = null;
  let deepSeaMesh = null;
  let deepSeaMaterial = null;
  let surfaceSeaMaterial = null;
  let horizonBandMesh = null;
  let horizonBandMaterial = null;
  let swimPhaseAttr = null;

  const tempNear = new THREE.Color();
  const tempMid = new THREE.Color();
  const tempFar = new THREE.Color();
  const tempHorizon = new THREE.Color();
  const schoolLeaders = [];
  const schoolFish = [];
  const dummy = new THREE.Object3D();
  dummy.rotation.order = "YXZ";

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function normalizeAngle(rad) {
    return Math.atan2(Math.sin(rad), Math.cos(rad));
  }

  function normalizeTimeOfDay(val) {
    if (typeof val === "boolean") return val ? "evening" : "noon";
    if (typeof val !== "string") return "noon";
    const s = val.toLowerCase().trim();
    if (s === "evening" || s === "kveld" || s === "night" || s === "natt" || s === "dusk") {
      return "evening";
    }
    if (s === "morning" || s === "morgen" || s === "dawn") {
      return "morning";
    }
    return "noon";
  }

  /* =========================================================================
     HAVOVERFLATE – 90 % gjennomsiktig havflate + skjul rutenett (rører ikke buildSea())
     ========================================================================= */
  function adjustSeaSurface(scene) {
    scene.traverse(function (obj) {
      // Skjul rutenettet på havflaten
      if (obj.type === "GridHelper" && Math.abs(obj.position.y - waterLevel) < 0.5) {
        obj.visible = false;
        return;
      }

      // Gjør selve havflaten 90 % gjennomsiktig på dagtid (og 100 % i Kveld-modus)
      if (
        obj.isMesh &&
        obj.geometry &&
        obj.geometry.type === "PlaneGeometry" &&
        Math.abs(obj.position.y - waterLevel) < 0.05 &&
        obj.material &&
        obj.name !== "HoverFishDeepSea"
      ) {
        obj.material.transparent = true;
        obj.material.opacity = 0.10;
        obj.material.depthWrite = false;
        obj.material.needsUpdate = true;
        obj.renderOrder = 2;
        surfaceSeaMaterial = obj.material;
      }
    });
  }

  /* =========================================================================
     HAVFORLØPNING – Dypest nær nedre skjermkant -> myk overgang mot horisonten
     ========================================================================= */
  function createDeepSeaMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColorNear: { value: NOON_SEA_NEAR.clone() },
        uColorMid: { value: NOON_SEA_MID.clone() },
        uColorFar: { value: NOON_SEA_FAR.clone() },
        uEdgeFade: { value: 0.0 }
      },
      vertexShader: [
        "varying vec3 vWorldPos;",
        "void main() {",
        "  vec4 worldPos = modelMatrix * vec4(position, 1.0);",
        "  vWorldPos = worldPos.xyz;",
        "  gl_Position = projectionMatrix * viewMatrix * worldPos;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColorNear;",
        "uniform vec3 uColorMid;",
        "uniform vec3 uColorFar;",
        "uniform float uEdgeFade;",
        "varying vec3 vWorldPos;",
        "void main() {",
        "  float dist = length(vWorldPos.xz - cameraPosition.xz);",
        "  float tMid = smoothstep(16.0, 175.0, dist);",
        "  float tFar = smoothstep(145.0, 415.0, dist);",
        "  vec3 col = mix(uColorNear, uColorMid, tMid);",
        "  col = mix(col, uColorFar, tFar);",
        "  // Sømløs uttoning mot horisonten i Kveld- og Morgen-modus",
        "  float edgeFade = 1.0 - smoothstep(225.0, 480.0, dist);",
        "  float alpha = mix(1.0, edgeFade, uEdgeFade);",
        "  gl_FragColor = vec4(col, alpha);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      fog: false
    });
  }

  /* =========================================================================
     DIFFUS HORISONT – Hvit alpha-profil som farges dynamisk for Morgen og Kveld
     ========================================================================= */
  function createDiffuseHorizonTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    grad.addColorStop(0.20, "rgba(255, 255, 255, 0.06)");
    grad.addColorStop(0.42, "rgba(255, 255, 255, 0.18)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 0.28)");
    grad.addColorStop(0.68, "rgba(255, 255, 255, 0.16)");
    grad.addColorStop(0.86, "rgba(255, 255, 255, 0.04)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  /* =========================================================================
     GEOMETRI – Tydelig småfisk sett ovenfra (nese mot +Z, hale mot -Z)
     ========================================================================= */
  function buildLowPolyFishGeometry() {
    const tris = [
      // Fremre kropp (nese -> bredeste midtpunkt)
      0, 0.02, 0.85,    0.26, 0.0, 0.12,    0, 0.16, 0.10,
      0, 0.02, 0.85,    0, 0.16, 0.10,     -0.26, 0.0, 0.12,
      0, 0.02, 0.85,    0, -0.10, 0.10,     0.26, 0.0, 0.12,
      0, 0.02, 0.85,   -0.26, 0.0, 0.12,    0, -0.10, 0.10,

      // Bakre kropp (midtpunkt -> halerot)
      0, 0.16, 0.10,    0.26, 0.0, 0.12,    0, 0.02, -0.72,
      0, 0.16, 0.10,    0, 0.02, -0.72,    -0.26, 0.0, 0.12,
      0, -0.10, 0.10,   0, 0.02, -0.72,     0.26, 0.0, 0.12,
      0, -0.10, 0.10,  -0.26, 0.0, 0.12,    0, 0.02, -0.72,

      // Små brystfinner (gjør fiskesilhuetten tydelig ovenfra)
      0.22, 0.02, 0.18,  0.46, 0.0, -0.12,  0.18, 0.02, -0.14,
     -0.22, 0.02, 0.18, -0.18, 0.02, -0.14, -0.46, 0.0, -0.12,

      // Halefinne (lett viftet både i bredde og høyde)
      0, 0.02, -0.64,   0.18, 0.16, -1.18,  0, 0.02, -0.92,
      0, 0.02, -0.64,   0, 0.02, -0.92,    -0.18, 0.16, -1.18,
      0, 0.02, -0.64,   0.16, -0.14, -1.16, 0, 0.02, -0.92,
      0, 0.02, -0.64,   0, 0.02, -0.92,    -0.16, -0.14, -1.16
    ];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tris), 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildFishSchools(scene) {
    fishGroup = new THREE.Group();
    fishGroup.name = "HoverFishSkyHolms";

    // Stort havplan med myk avstandsforløpning og uttonet ytterkant
    const deepGeo = new THREE.PlaneGeometry(1600, 1600);
    deepSeaMaterial = createDeepSeaMaterial();
    deepSeaMesh = new THREE.Mesh(deepGeo, deepSeaMaterial);
    deepSeaMesh.name = "HoverFishDeepSea";
    deepSeaMesh.rotation.x = -Math.PI / 2;
    deepSeaMesh.position.y = waterLevel - 10.0;
    deepSeaMesh.renderOrder = 0;
    fishGroup.add(deepSeaMesh);

    // Bred, diffus horisontdis som mykt skiller hav fra himmel i Morgen og Kveld
    const horizonGeo = new THREE.CylinderGeometry(540, 540, 150, 48, 1, true);
    horizonBandMaterial = new THREE.MeshBasicMaterial({
      color: EVENING_HORIZON_COLOR.clone(),
      map: createDiffuseHorizonTexture(),
      transparent: true,
      opacity: 0.0,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    horizonBandMesh = new THREE.Mesh(horizonGeo, horizonBandMaterial);
    horizonBandMesh.name = "HoverFishHorizonBand";
    horizonBandMesh.position.y = waterLevel + 18.0;
    horizonBandMesh.visible = false;
    horizonBandMesh.renderOrder = 3;
    fishGroup.add(horizonBandMesh);

    const geo = buildLowPolyFishGeometry();
    const swimPhases = new Float32Array(TOTAL_FISH);
    swimPhaseAttr = new THREE.InstancedBufferAttribute(swimPhases, 1);
    swimPhaseAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aSwimPhase", swimPhaseAttr);

    fishMaterial = new THREE.MeshLambertMaterial({
      color: DAY_FISH_COLOR.clone(),
      emissive: EVENING_GLOW_COLOR.clone(),
      emissiveIntensity: 0.0,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });

    // Lettvekts vertex-shader for rolig, organisk halevrikking i X-retning
    fishMaterial.onBeforeCompile = function (shader) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nattribute float aSwimPhase;"
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        [
          "#include <begin_vertex>",
          "float tailFactor = max(0.0, 0.35 - position.z);",
          "float wiggle = sin(aSwimPhase - position.z * 2.8) * tailFactor * tailFactor * 0.22;",
          "transformed.x += wiggle;"
        ].join("\n")
      );
    };
    fishMaterial.customProgramCacheKey = function () {
      return "hover_fish_skyholms_v8";
    };

    fishMesh = new THREE.InstancedMesh(geo, fishMaterial, TOTAL_FISH);
    fishMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    fishMesh.frustumCulled = false;
    fishMesh.renderOrder = 1;
    fishGroup.add(fishMesh);

    schoolLeaders.length = 0;
    schoolFish.length = 0;

    // Første to stimer svømmer i synsfeltet foran startpunktet; resten utover hele øyhavet
    const presets = [
      { cx: -6,  cz: 22,  rx: 18, rz: 15, dir:  1 },
      { cx: 18,  cz: -4,  rx: 26, rz: 22, dir: -1 },
      { cx: -32, cz: -28, rx: 34, rz: 30, dir:  1 },
      { cx: 42,  cz: -48, rx: 40, rz: 36, dir: -1 },
      { cx: -48, cz: 18,  rx: 36, rz: 32, dir:  1 },
      { cx: 10,  cz: -78, rx: 46, rz: 38, dir: -1 },
      { cx: 0,   cz: 52,  rx: 38, rz: 28, dir:  1 }
    ];

    for (let s = 0; s < SCHOOL_COUNT; s++) {
      const p = presets[s % presets.length];
      const startAngle = (s / SCHOOL_COUNT) * Math.PI * 2 + 0.4;
      const baseDepth = randRange(-3.1, -1.6);

      const leader = {
        centerX: p.cx,
        centerZ: p.cz,
        radiusX: p.rx,
        radiusZ: p.rz,
        angle: startAngle,
        angularSpeed: randRange(0.08, 0.13) * p.dir,
        wobbleFreq: randRange(0.24, 0.42),
        wobbleAmp: randRange(4, 11),
        wobblePhase: randRange(0, Math.PI * 2),
        baseDepth,
        depthAmp: randRange(0.22, 0.45),
        depthSpeed: randRange(0.32, 0.58),
        depthPhase: randRange(0, Math.PI * 2),
        x: p.cx + Math.cos(startAngle) * p.rx,
        y: waterLevel + baseDepth,
        z: p.cz + Math.sin(startAngle) * p.rz,
        yaw: 0
      };
      schoolLeaders.push(leader);

      for (let f = 0; f < FISH_PER_SCHOOL; f++) {
        const idx = s * FISH_PER_SCHOOL + f;
        // Romslig stim med god avstand mellom hver fisk
        const angleOff = (f / FISH_PER_SCHOOL) * Math.PI * 2 + randRange(-0.22, 0.22);
        const spreadR = 2.2 + Math.pow(Math.random(), 0.75) * 6.8;
        const offsetRight = Math.cos(angleOff) * spreadR;
        const offsetBack = Math.sin(angleOff) * spreadR * 1.45 - 2.0;
        const offsetUp = randRange(-0.55, 0.45);

        schoolFish.push({
          idx,
          schoolIndex: s,
          offsetRight,
          offsetBack,
          offsetUp,
          driftPhase: randRange(0, Math.PI * 2),
          driftSpeed: randRange(0.5, 0.95),
          x: leader.x + offsetRight,
          y: leader.y + offsetUp,
          z: leader.z + offsetBack,
          yaw: 0,
          pitch: 0,
          scale: randRange(1.55, 2.3),
          swimPhase: randRange(0, Math.PI * 2),
          swimFreq: randRange(3.8, 5.6)
        });
      }
    }

    scene.add(fishGroup);
    adjustSeaSurface(scene);
  }

  /* =========================================================================
     VISNING, DØGNTID, DIFFUS HORISONT OG SVØMMEOPPDATERING
     ========================================================================= */
  function syncVisibility() {
    if (!initialized || !fishGroup) return;
    const isSkyHolms = currentWorld === "default" || currentWorld === "skyholms";
    fishGroup.visible = isSkyHolms;
  }

  function detectTimeOfDayFromEnvironment(ctx) {
    if (ctx && typeof ctx === "object") {
      if (typeof ctx.isEvening === "boolean") return ctx.isEvening ? "evening" : "noon";
      if (typeof ctx.timeOfDay === "string") return normalizeTimeOfDay(ctx.timeOfDay);
    }
    if (explicitTimeOverride) return targetTimeOfDay;

    const life = window.HoverIslandLife;
    if (life) {
      if (typeof life.getTimeOfDay === "function") {
        return normalizeTimeOfDay(life.getTimeOfDay());
      }
      if (typeof life.timeOfDay === "string") {
        return normalizeTimeOfDay(life.timeOfDay);
      }
    }
    return targetTimeOfDay;
  }

  function updateAtmosphereAndGlow(dt, ctx) {
    if (!fishMaterial) return;
    const tod = detectTimeOfDayFromEnvironment(ctx);
    const desiredEvening = tod === "evening" ? 1 : 0;
    const desiredMorning = tod === "morning" ? 1 : 0;
    const blendRate = Math.min(1, dt * 2.2);

    eveningBlend += (desiredEvening - eveningBlend) * blendRate;
    morningBlend += (desiredMorning - morningBlend) * blendRate;

    fishMaterial.color.copy(DAY_FISH_COLOR).lerp(EVENING_FISH_COLOR, eveningBlend);
    fishMaterial.opacity = 0.72 + eveningBlend * 0.24;

    // Ton ut det opprinnelige y=0-havplanet helt i Kveld-modus og demp svakt i Morgen-modus
    if (surfaceSeaMaterial) {
      surfaceSeaMaterial.opacity = 0.10 * (1.0 - eveningBlend) * (1.0 - morningBlend * 0.55);
    }

    if (deepSeaMaterial && deepSeaMaterial.uniforms) {
      tempNear.copy(NOON_SEA_NEAR).lerp(MORNING_SEA_NEAR, morningBlend).lerp(EVENING_SEA_NEAR, eveningBlend);
      tempMid.copy(NOON_SEA_MID).lerp(MORNING_SEA_MID, morningBlend).lerp(EVENING_SEA_MID, eveningBlend);
      tempFar.copy(NOON_SEA_FAR).lerp(MORNING_SEA_FAR, morningBlend).lerp(EVENING_SEA_FAR, eveningBlend);

      deepSeaMaterial.uniforms.uColorNear.value.copy(tempNear);
      deepSeaMaterial.uniforms.uColorMid.value.copy(tempMid);
      deepSeaMaterial.uniforms.uColorFar.value.copy(tempFar);
      deepSeaMaterial.uniforms.uEdgeFade.value = Math.min(1.0, eveningBlend + morningBlend * 0.82);
    }

    if (horizonBandMesh && horizonBandMaterial) {
      const morningOp = morningBlend * 0.88;
      const eveningOp = eveningBlend * 0.72;
      const totalOp = Math.min(1.0, morningOp + eveningOp);
      horizonBandMesh.visible = totalOp > 0.01;
      horizonBandMaterial.opacity = totalOp;

      if (totalOp > 0.01) {
        const wEvening = eveningOp / totalOp;
        tempHorizon.copy(MORNING_HORIZON_COLOR).lerp(EVENING_HORIZON_COLOR, wEvening);
        horizonBandMaterial.color.copy(tempHorizon);
      }
    }

    if (eveningBlend > 0.004) {
      const pulse = 0.88 + 0.12 * Math.sin(elapsedTime * 1.55);
      fishMaterial.emissiveIntensity = eveningBlend * 2.1 * pulse;
    } else {
      fishMaterial.emissiveIntensity = 0.0;
    }
  }

  function updateSchools(dt, ctx) {
    if (!fishMesh || !swimPhaseAttr) return;

    updateAtmosphereAndGlow(dt, ctx);

    // 1. Oppdater stimledere
    for (let s = 0; s < schoolLeaders.length; s++) {
      const L = schoolLeaders[s];
      const prevX = L.x;
      const prevZ = L.z;

      L.angle += L.angularSpeed * dt;
      L.wobblePhase += L.wobbleFreq * dt;
      L.depthPhase += L.depthSpeed * dt;

      const wobble = Math.sin(L.wobblePhase) * L.wobbleAmp;
      const rx = (L.radiusX + wobble) * currentScale;
      const rz = (L.radiusZ - wobble * 0.6) * currentScale;
      const cx = L.centerX * currentScale;
      const cz = L.centerZ * currentScale;

      L.x = cx + Math.cos(L.angle) * rx;
      L.z = cz + Math.sin(L.angle) * rz;
      L.y = waterLevel + L.baseDepth + Math.sin(L.depthPhase) * L.depthAmp;

      const vx = (L.x - prevX) / Math.max(dt, 0.001);
      const vz = (L.z - prevZ) / Math.max(dt, 0.001);
      L.yaw = Math.atan2(vx, vz);
    }

    // 2. Oppdater hver enkelt fisk mykt i stimen
    const phaseArr = swimPhaseAttr.array;

    for (let i = 0; i < schoolFish.length; i++) {
      const f = schoolFish[i];
      const L = schoolLeaders[f.schoolIndex];

      f.driftPhase += f.driftSpeed * dt;
      const sinY = Math.sin(L.yaw);
      const cosY = Math.cos(L.yaw);

      const fwdX = sinY;
      const fwdZ = cosY;
      const rightX = cosY;
      const rightZ = -sinY;

      const swayRight = Math.sin(f.driftPhase) * 1.1;
      const swayBack = Math.cos(f.driftPhase * 0.8) * 0.95;
      const swayUp = Math.sin(f.driftPhase * 1.05) * 0.16;

      const targetX = L.x + rightX * (f.offsetRight + swayRight) + fwdX * (f.offsetBack + swayBack);
      const targetZ = L.z + rightZ * (f.offsetRight + swayRight) + fwdZ * (f.offsetBack + swayBack);
      const targetY = Math.max(waterLevel - 4.4, Math.min(waterLevel - 0.9, L.y + f.offsetUp + swayUp));

      const follow = Math.min(1, dt * 2.4);
      const prevX = f.x;
      const prevY = f.y;
      const prevZ = f.z;

      f.x += (targetX - f.x) * follow;
      f.y += (targetY - f.y) * follow;
      f.z += (targetZ - f.z) * follow;

      const vx = (f.x - prevX) / Math.max(dt, 0.001);
      const vy = (f.y - prevY) / Math.max(dt, 0.001);
      const vz = (f.z - prevZ) / Math.max(dt, 0.001);
      const horizSpeed = Math.hypot(vx, vz);

      if (horizSpeed > 0.03) {
        const desiredYaw = Math.atan2(vx, vz);
        const yawDelta = normalizeAngle(desiredYaw - f.yaw);
        f.yaw = normalizeAngle(f.yaw + yawDelta * Math.min(1, dt * 6.5));

        const desiredPitch = Math.max(-0.22, Math.min(0.22, -Math.atan2(vy, horizSpeed)));
        f.pitch += (desiredPitch - f.pitch) * Math.min(1, dt * 4.5);
      }

      f.swimPhase += dt * f.swimFreq;
      phaseArr[f.idx] = f.swimPhase;

      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(f.pitch, f.yaw, 0);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(f.idx, dummy.matrix);
    }

    swimPhaseAttr.needsUpdate = true;
    fishMesh.instanceMatrix.needsUpdate = true;
  }

  /* =========================================================================
     OFFENTLIG GRENSESNITT (window.HoverFish)
     ========================================================================= */
  window.HoverFish = {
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
      if (typeof opts.waterY === "number") waterLevel = opts.waterY;
      if (opts.timeOfDay !== undefined) {
        targetTimeOfDay = normalizeTimeOfDay(opts.timeOfDay);
        eveningBlend = targetTimeOfDay === "evening" ? 1 : 0;
        morningBlend = targetTimeOfDay === "morning" ? 1 : 0;
      }

      buildFishSchools(scene);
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

    setWaterLevel: function (y) {
      if (typeof y === "number" && isFinite(y)) {
        waterLevel = y;
        if (deepSeaMesh) deepSeaMesh.position.y = waterLevel - 10.0;
        if (horizonBandMesh) horizonBandMesh.position.y = waterLevel + 18.0;
      }
    },

    setTimeOfDay: function (mode) {
      explicitTimeOverride = true;
      targetTimeOfDay = normalizeTimeOfDay(mode);
    },

    setEveningMode: function (enabled) {
      explicitTimeOverride = true;
      targetTimeOfDay = enabled ? "evening" : "noon";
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
        if (typeof ctx.waterY === "number" && isFinite(ctx.waterY)) {
          waterLevel = ctx.waterY;
          if (deepSeaMesh) deepSeaMesh.position.y = waterLevel - 10.0;
          if (horizonBandMesh) horizonBandMesh.position.y = waterLevel + 18.0;
        }
      }

      if (currentWorld === "default" || currentWorld === "skyholms") {
        updateSchools(safeDt, ctx);
      }
    },

    getState: function () {
      return {
        initialized: initialized,
        world: currentWorld,
        scale: currentScale,
        waterLevel: waterLevel,
        timeOfDay: targetTimeOfDay,
        eveningBlend: eveningBlend
      };
    }
  };
})();