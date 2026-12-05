/* HoverSpace – 3D-sveveverden, fysikk (Headless + Vippe-sving), kart, 5x5-vater, lyd og verdensvelger */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Grunnkonstanter
  const START_POS = new THREE.Vector3(0, 14, 52);
  const BEACON_HOLD_TIME = 2.0; // sekunder rolig over fyrtårn
  const MAP_RANGE = 175;
  const MAX_ALT = 65;
  const DEFAULT_CAMERA_FAR = 700;
  const MAX_YAW_RATE = 1.65; // rad/s i Vippe-sving
  const SPEED_PRESETS = {
    normal: { label: "Normal", accelMult: 1.2, vertMult: 1.1,  maxSpeed: 34, dragBoost: 1.0 },
    hyper:  { label: "Hyper",  accelMult: 2.0, vertMult: 1.35, maxSpeed: 54, dragBoost: 1.12 },
    warp:   { label: "Warp",   accelMult: 3.1, vertMult: 1.65, maxSpeed: 82, dragBoost: 1.25 }
  };
  const SPACING_PRESETS = {
    small:  { label: "Liten",   scale: 0.65, hint: "Kompakt • rask quiz" },
    medium: { label: "Middels", scale: 1.0,  hint: "Standard avstand" },
    large:  { label: "Stor",    scale: 1.4,  hint: "Romslig flytur" }
  };
  const SPACING_STORAGE_KEY = "hoverspace_world_spacing";
  const SOLID_STORAGE_KEY = "hoverspace_solid_obstacles";
  const ISLAND_LIFE_STORAGE_KEY = "hoverspace_island_life";
  const ISLAND_TOD_STORAGE_KEY = "hoverspace_island_tod";
  const VATER_STORAGE_KEY = "hoverspace_vater_visible";

  // Tilstand
  const keys = {};
  let soundOn = true;
  let cameraMode = "chase"; // "chase" | "overview" | "cockpit"
  let steeringMode = "headless"; // "headless" | "tilt-turn"
  let mapVisible = true;
  let vaterVisible = true;
  let dragSetting = 5; // 1..10
  let summaryShown = false;
  let speedMode = "normal";   // "normal" | "hyper" | "warp"
  let spacingMode = "medium"; // "small" | "medium" | "large" | ""
  let worldScale = 1.0;
  let solidObstacles = false;
  let islandLifeLevel = "medium"; // "off" | "low" | "medium" | "high"
  let islandTimeOfDay = "noon";   // "morning" | "noon" | "evening"

  // Verdensvelger
  let activeWorldId = "default"; // "default" | "sensory" | "solar" | "earth"
  let defaultWorldGroup = null;
  let defaultHemi = null;
  let defaultSun = null;
  let craftGlowLight = null;
  let worldDragMult = 1.0;

  // Farkostfysikk
  const craftPos = START_POS.clone();
  const prevCraftPos = START_POS.clone();
  const craftVel = new THREE.Vector3();
  let craftYaw = 0; // 0 = Nord (-Z)
  let craftYawVel = 0;
  let returningToNorth = false;
  let hoverTime = 0;

  // Quiz-kobling
  let quizAssignments = {
    beacons: [null, null, null, null],
    rings: [null, null, null, null, null, null],
    totalQuestions: 0
  };
  let quizAnswered = 0;

  // Scenedata
  let scene, camera, renderer;
  let craftGroup, craftLeds = [];
  let hudLeds = [];
  const islands = [];
  const beacons = [];
  const rings = [];

  // Fyrtårn-fremdrift
  let activeBeaconIdx = -1;
  let beaconTimer = 0;

  // Web Audio
  let audioCtx = null;

  function normalizeAngle(rad) {
    return Math.atan2(Math.sin(rad), Math.cos(rad));
  }

  function initAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playSound(type) {
    if (!soundOn) return;
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const playTone = (freq, start, dur, vol, wave) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave || "sine";
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (type === "beacon") {
      playTone(392.0, 0.0, 0.55, 0.12, "triangle");
      playTone(493.9, 0.08, 0.55, 0.11, "triangle");
      playTone(587.3, 0.16, 0.7, 0.12, "sine");
      playTone(784.0, 0.24, 0.8, 0.09, "sine");
    } else if (type === "ring") {
      playTone(587.3, 0.0, 0.25, 0.1, "sine");
      playTone(880.0, 0.07, 0.35, 0.09, "sine");
    } else if (type === "correct") {
      playTone(523.25, 0.0, 0.25, 0.11, "triangle");
      playTone(659.25, 0.09, 0.3, 0.11, "triangle");
      playTone(783.99, 0.18, 0.45, 0.12, "sine");
    } else if (type === "wrong") {
      playTone(260, 0.0, 0.22, 0.1, "sawtooth");
      playTone(215, 0.12, 0.3, 0.09, "triangle");
    } else if (type === "tick") {
      playTone(640, 0.0, 0.06, 0.05, "sine");
    } else if (type === "mode-tilt") {
      playTone(440, 0.0, 0.09, 0.06, "triangle");
      playTone(660, 0.06, 0.12, 0.06, "sine");
    } else if (type === "mode-headless") {
      playTone(587.3, 0.0, 0.09, 0.06, "triangle");
      playTone(440, 0.06, 0.12, 0.06, "sine");
    } else if (type === "fanfare") {
      playTone(523.25, 0.0, 0.35, 0.1, "triangle");
      playTone(659.25, 0.12, 0.35, 0.1, "triangle");
      playTone(783.99, 0.24, 0.45, 0.11, "triangle");
      playTone(1046.5, 0.38, 0.75, 0.12, "sine");
    } else if (type === "warp") {
      playTone(330, 0.0, 0.14, 0.06, "triangle");
      playTone(495, 0.05, 0.16, 0.06, "sine");
      playTone(740, 0.1, 0.22, 0.07, "sine");
    } else if (type === "bump") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.11);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  function showToast(msg) {
    $("toast-msg").textContent = msg;
  }

  /* 1. Bygg 3D-scene i skandinavisk stil */
  function initScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcebf5);
    scene.fog = new THREE.FogExp2(0xdcebf5, 0.0028);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, DEFAULT_CAMERA_FAR);
    camera.position.set(0, 20, 68);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    $("canvas-wrap").appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xf8fcff, 0x8fb3c9, 0.85);
    scene.add(hemi);
    defaultHemi = hemi;

    const sun = new THREE.DirectionalLight(0xfff6e6, 0.95);
    sun.position.set(85, 130, 65);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 360;
    const d = 170;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    defaultSun = sun;

    buildSea();
    buildIslands();
    buildBeacons();
    buildRings();

    // Samle standardverdenen i én gruppe uten å endre build*()-funksjonene
    defaultWorldGroup = new THREE.Group();
    const toGroup = scene.children.filter((obj) => obj !== defaultHemi && obj !== defaultSun);
    toGroup.forEach((obj) => defaultWorldGroup.add(obj));
    scene.add(defaultWorldGroup);

    buildCraft();

    // Subtilt fargelys ved farkosten (kun aktivt i skumringsverdener)
    craftGlowLight = new THREE.PointLight(0x22d3ee, 0, 28);
    craftGlowLight.position.copy(craftPos);
    scene.add(craftGlowLight);
  }

  function buildSea() {
    const seaGeo = new THREE.PlaneGeometry(1100, 1100);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0xb9d8ea,
      roughness: 0.72,
      metalness: 0.08
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = 0;
    sea.receiveShadow = true;
    scene.add(sea);

    const grid = new THREE.GridHelper(640, 64, 0x8eb8cf, 0xa2c6db);
    grid.position.y = 0.06;
    grid.material.opacity = 0.36;
    grid.material.transparent = true;
    scene.add(grid);
  }

  function buildIslands() {
    const defs = [
      { x: 0,    y: 9,  z: -24,  r: 17, prop: "arch",  beacon: true },
      { x: -72,  y: 15, z: -48,  r: 16, prop: "tower", beacon: true },
      { x: 78,   y: 19, z: -38,  r: 15, prop: "trees", beacon: true },
      { x: 6,    y: 25, z: -116, r: 18, prop: "tower", beacon: true },
      { x: -58,  y: 11, z: 24,   r: 13, prop: "trees", beacon: false },
      { x: 64,   y: 13, z: 32,   r: 14, prop: "arch",  beacon: false },
      { x: -118, y: 22, z: -10,  r: 15, prop: "trees", beacon: false },
      { x: 116,  y: 26, z: -92,  r: 16, prop: "arch",  beacon: false },
      { x: -64,  y: 29, z: -118, r: 14, prop: "trees", beacon: false },
      { x: 18,   y: 17, z: 92,   r: 13, prop: "tower", beacon: false }
    ];

    const topMat = new THREE.MeshStandardMaterial({ color: 0x9ec4a7, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xb6bec7, roughness: 0.9, flatShading: true });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x4f7f6b, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8c6d53, roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6dce2, roughness: 0.85 });

    defs.forEach((def, idx) => {
      const g = new THREE.Group();
      g.position.set(def.x, def.y, def.z);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r * 0.94, 2.4, 12), topMat);
      top.receiveShadow = true;
      top.castShadow = true;
      g.add(top);

      const rock = new THREE.Mesh(new THREE.ConeGeometry(def.r * 0.93, def.r * 0.95, 9), rockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -1.2 - def.r * 0.475;
      rock.castShadow = true;
      g.add(rock);

      const treeCount = def.beacon ? 4 : 6;
      for (let t = 0; t < treeCount; t++) {
        const angle = (t / treeCount) * Math.PI * 2 + idx * 0.7;
        const dist = def.r * (0.55 + (t % 2) * 0.16);
        const tx = Math.cos(angle) * dist;
        const tz = Math.sin(angle) * dist;

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.8, 6), trunkMat);
        trunk.position.set(tx, 2.0, tz);
        trunk.castShadow = true;
        g.add(trunk);

        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.4, 7), pineMat);
        crown.position.set(tx, 4.5, tz);
        crown.castShadow = true;
        g.add(crown);
      }

      if (def.prop === "arch") {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.75, 7, 14, Math.PI), stoneMat);
        arch.position.set(def.beacon ? -def.r * 0.42 : 0, 1.2, def.beacon ? -def.r * 0.25 : 0);
        arch.rotation.y = idx * 0.9;
        arch.castShadow = true;
        g.add(arch);
      } else if (def.prop === "tower") {
        const offset = def.beacon ? def.r * 0.48 : 0;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.8, 7.5, 8), stoneMat);
        body.position.set(offset, 4.9, 0);
        body.castShadow = true;
        g.add(body);

        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(1.9, 2.6, 8),
          new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 })
        );
        roof.position.set(offset, 9.9, 0);
        roof.castShadow = true;
        g.add(roof);
      }

      scene.add(g);
      islands.push({ ...def, group: g });
    });
  }

  function buildBeacons() {
    const beaconIslands = islands.filter((isl) => isl.beacon);

    beaconIslands.forEach((isl, idx) => {
      const g = new THREE.Group();
      const basePos = new THREE.Vector3(isl.x, isl.y + 1.3, isl.z);
      g.position.copy(basePos);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 4.6, 0.5, 24),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
      );
      pad.receiveShadow = true;
      g.add(pad);

      const ringMat = new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide });
      const padRing = new THREE.Mesh(new THREE.RingGeometry(4.3, 5.0, 32), ringMat);
      padRing.rotation.x = -Math.PI / 2;
      padRing.position.y = 0.28;
      g.add(padRing);

      const crystalMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 0.65,
        roughness: 0.25
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), crystalMat);
      crystal.position.y = 3.4;
      g.add(crystal);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 75, 16, 1, true), beamMat);
      beam.position.y = 38;
      beam.visible = false;
      g.add(beam);

      scene.add(g);
      beacons.push({
        index: idx,
        pos: basePos,
        group: g,
        padRing,
        crystal,
        beam,
        activated: false
      });
    });
  }

  function buildRings() {
    const defs = [
      { x: 0,   y: 16, z: 12,   rotY: 0 },
      { x: -38, y: 18, z: -34,  rotY: 0.6 },
      { x: 42,  y: 22, z: -28,  rotY: -0.55 },
      { x: -36, y: 27, z: -84,  rotY: 0.7 },
      { x: 48,  y: 28, z: -80,  rotY: -0.65 },
      { x: 0,   y: 20, z: -72,  rotY: 0 }
    ];

    defs.forEach((def, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.45,
        roughness: 0.3
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.42, 12, 32), mat);
      mesh.position.set(def.x, def.y, def.z);
      mesh.rotation.y = def.rotY;
      scene.add(mesh);

      rings.push({
        index: idx,
        pos: new THREE.Vector3(def.x, def.y, def.z),
        mesh,
        passed: false,
        flash: 0
      });
    });
  }

  function buildCraft() {
    if (!window.HoverCraft || typeof window.HoverCraft.create !== "function") {
      console.error("HoverCraft mangler – sjekk at craft.js er lastet før app.js i index.html.");
      return;
    }
    const built = window.HoverCraft.create();
    craftGroup = built.group;
    craftLeds = built.leds;
    craftGroup.position.copy(craftPos);
    scene.add(craftGroup);
  }

  /* 2. Bygg 5x5 HUD-vater */
  function initHudMicrobit() {
    const grid = $("mb-grid");
    grid.innerHTML = "";
    hudLeds = [];
    for (let i = 0; i < 25; i++) {
      const cell = document.createElement("div");
      cell.className = "mb-led" + (i === 12 ? " center-ref" : "");
      grid.appendChild(cell);
      hudLeds.push(cell);
    }
  }

  function updateMicrobitDisplay(tiltX, tiltY) {
    // Når micro:bit V2 touch-logo brukes som kamera-clutch, vis kameravinkel i midtkolonnen
    if (window.HoverCamera && typeof window.HoverCamera.isClutchActive === "function" && window.HoverCamera.isClutchActive()) {
      const pNorm = typeof window.HoverCamera.getPitchNorm === "function" ? window.HoverCamera.getPitchNorm() : 0;
      const row = Math.max(0, Math.min(4, Math.round(2 - pNorm * 2)));
      const activeIdx = row * 5 + 2;
      const isLevel = Math.abs(pNorm) < 0.08;

      for (let i = 0; i < 25; i++) {
        const el = hudLeds[i];
        el.className = "mb-led" + (i === 12 ? " center-ref" : "");
        let colorHex = i === 12 ? 0x64748b : 0x334155;

        if (i === activeIdx) {
          el.classList.add(isLevel ? "active-green" : "active-orange");
          colorHex = isLevel ? 0x10b981 : 0x38bdf8;
        }
        if (craftLeds[i]) {
          craftLeds[i].material.color.setHex(colorHex);
        }
      }
      $("mb-status").textContent = window.HoverCamera.getStatusText() || "Kamera-kontroll";
      return;
    }

    const mag = Math.hypot(tiltX, tiltY);
    const inDeadzone = mag < 0.12;
    const col = Math.max(0, Math.min(4, Math.round(2 + tiltX * 2)));
    const row = Math.max(0, Math.min(4, Math.round(2 + tiltY * 2)));
    const activeIdx = inDeadzone ? 12 : row * 5 + col;

    for (let i = 0; i < 25; i++) {
      const el = hudLeds[i];
      el.className = "mb-led" + (i === 12 ? " center-ref" : "");
      let colorHex = i === 12 ? 0x64748b : 0x334155;

      if (i === activeIdx) {
        if (inDeadzone) {
          el.classList.add("active-green");
          colorHex = 0x10b981;
        } else {
          el.classList.add("active-orange");
          colorHex = 0xf97316;
        }
      }
      if (craftLeds[i]) {
        craftLeds[i].material.color.setHex(colorHex);
      }
    }

    const modeTag = steeringMode === "tilt-turn" ? "Vippe-sving" : "Headless";
    if (inDeadzone) {
      $("mb-status").textContent = `I balanse • ${modeTag}`;
    } else if (steeringMode === "tilt-turn" && Math.abs(tiltX) > 0.2) {
      $("mb-status").textContent = tiltX > 0 ? "Svinger høyre" : "Svinger venstre";
    } else {
      $("mb-status").textContent = `Helning aktiv • ${modeTag}`;
    }
  }

  /* 3. Styringsmodus (Headless mot Vippe-sving) */
  function setSteeringMode(newMode, silent) {
    if (newMode !== "headless" && newMode !== "tilt-turn") return;
    const changed = steeringMode !== newMode;
    steeringMode = newMode;

    const isTilt = steeringMode === "tilt-turn";

    const btnH = $("btn-mode-headless");
    const btnT = $("btn-mode-tilt");
    btnH.classList.toggle("active", !isTilt);
    btnT.classList.toggle("active", isTilt);
    btnT.classList.toggle("tilt-active", isTilt);

    const badge = $("mode-badge");
    badge.textContent = isTilt ? "Vippe-sving" : "Headless";
    badge.classList.toggle("tilt", isTilt);

    $("mode-desc").textContent = isTilt
      ? "A/D (eller ←/→) svinger farkosten 360° med krengning i sving."
      : "Fast kurs mot Nord – A/D (eller ←/→) gir ren sidelengs glid.";

    $("key-guide-lr").innerHTML = isTilt
      ? "<kbd>A</kbd><kbd>D</kbd> / <kbd>←→</kbd> Sving venstre / høyre"
      : "<kbd>A</kbd><kbd>D</kbd> / <kbd>←→</kbd> Sidelengs glid";

    $("key-guide-turn").innerHTML = isTilt
      ? "<kbd>Q</kbd> <kbd>E</kbd> Ekstra svingekontroll"
      : "<kbd>Q</kbd> <kbd>E</kbd> Dreie manuelt";

    if (!isTilt) {
      craftYaw = normalizeAngle(craftYaw);
      craftYawVel = 0;
      returningToNorth = Math.abs(craftYaw) > 0.01;
    } else {
      returningToNorth = false;
    }

    if (changed && !silent) {
      playSound(isTilt ? "mode-tilt" : "mode-headless");
      showToast(
        isTilt
          ? "Vippe-sving aktiv: A/D (eller ←/→) dreier farkosten 360° med krengning."
          : "Headless aktiv: kursen glir tilbake mot Nord og A/D (eller ←/→) gir sidelengs glid."
      );
    }
  }

  /* 3b. Fart (Normal / Hyper / Warp), øy-avstand, solide hindre og verdensvelger */
  function getMapRange() {
    const customWorld = getActiveCustomWorld();
    if (customWorld && typeof customWorld.getMapRange === "function") {
      return customWorld.getMapRange(worldScale);
    }
    return Math.round(MAP_RANGE * worldScale);
  }

  function getActiveCustomWorld() {
    if (activeWorldId === "default") return null;
    return (window.HoverWorlds && window.HoverWorlds[activeWorldId]) || null;
  }

  function getWorldCtx() {
    return {
      scene,
      camera,
      domElement: renderer ? renderer.domElement : null,
      defaultHemi,
      defaultSun,
      craftGlowLight,
      getAudioCtx: () => {
        initAudio();
        return audioCtx;
      },
      showToast
    };
  }

  function initCustomWorlds() {
    if (!window.HoverWorlds) return;
    const ctx = getWorldCtx();
    Object.keys(window.HoverWorlds).forEach((key) => {
      const w = window.HoverWorlds[key];
      if (w && typeof w.init === "function") {
        w.init(ctx);
      }
    });
  }

  function syncIslandControls() {
    const life = window.HoverIslandLife;
    const xmas = window.HoverIslandChristmas;
    const panel = $("island-controls");
    if (panel) panel.classList.toggle("hidden", activeWorldId !== "default" || (!life && !xmas));

    if (life) {
      const lvl = typeof life.getLevel === "function" ? life.getLevel() : islandLifeLevel;
      const btnOff = $("btn-life-off");
      const btnLow = $("btn-life-low");
      const btnMed = $("btn-life-medium");
      const btnHigh = $("btn-life-high");
      if (btnOff) btnOff.classList.toggle("active", lvl === "off");
      if (btnLow) btnLow.classList.toggle("active", lvl === "low");
      if (btnMed) btnMed.classList.toggle("active", lvl === "medium");
      if (btnHigh) btnHigh.classList.toggle("active", lvl === "high");

      const tod = typeof life.getTimeOfDay === "function" ? life.getTimeOfDay() : islandTimeOfDay;
      const btnMorning = $("btn-tod-morning");
      const btnNoon = $("btn-tod-noon");
      const btnEvening = $("btn-tod-evening");
      if (btnMorning) btnMorning.classList.toggle("active", tod === "morning");
      if (btnNoon) btnNoon.classList.toggle("active", tod === "noon");
      if (btnEvening) btnEvening.classList.toggle("active", tod === "evening");
    }

    if (xmas) {
      const xmasOn = typeof xmas.isEnabled === "function" ? xmas.isEnabled() : false;
      const btnXmasOff = $("btn-christmas-off");
      const btnXmasOn = $("btn-christmas-on");
      if (btnXmasOff) btnXmasOff.classList.toggle("active", !xmasOn);
      if (btnXmasOn) btnXmasOn.classList.toggle("active", xmasOn);
    }
  }

  function loadSavedIslandLife() {
    try {
      const saved = localStorage.getItem(ISLAND_LIFE_STORAGE_KEY);
      if (saved === "off" || saved === "low" || saved === "medium" || saved === "high") {
        return saved;
      }
    } catch (_) {}
    return "medium";
  }

  function loadSavedTimeOfDay() {
    try {
      const saved = localStorage.getItem(ISLAND_TOD_STORAGE_KEY);
      if (saved === "morning" || saved === "noon" || saved === "evening") {
        return saved;
      }
    } catch (_) {}
    return "noon";
  }

  function loadSavedVaterVisible() {
    try {
      const saved = localStorage.getItem(VATER_STORAGE_KEY);
      if (saved === "0") return false;
      if (saved === "1") return true;
    } catch (_) {}
    return true;
  }

  function setIslandLifeLevel(level, silent, skipPersist) {
    if (level !== "off" && level !== "low" && level !== "medium" && level !== "high") return;
    const changed = islandLifeLevel !== level;
    islandLifeLevel = level;

    if (!skipPersist) {
      try {
        localStorage.setItem(ISLAND_LIFE_STORAGE_KEY, islandLifeLevel);
      } catch (_) {}
    }

    if (window.HoverIslandLife && typeof window.HoverIslandLife.setLevel === "function") {
      window.HoverIslandLife.setLevel(islandLifeLevel);
    }
    syncIslandControls();

    if (changed && !silent) {
      playSound("tick");
      const label = window.HoverIslandLife && typeof window.HoverIslandLife.getLevelLabel === "function"
        ? window.HoverIslandLife.getLevelLabel(islandLifeLevel)
        : islandLifeLevel;
      showToast(
        islandLifeLevel === "off"
          ? "Liv på øyene er slått av."
          : `Liv på øyene satt til ${label.toLowerCase()}.`
      );
    }
  }

  function setTimeOfDay(tod, silent) {
    if (tod !== "morning" && tod !== "noon" && tod !== "evening") return;
    const changed = islandTimeOfDay !== tod;
    islandTimeOfDay = tod;

    try {
      localStorage.setItem(ISLAND_TOD_STORAGE_KEY, islandTimeOfDay);
    } catch (_) {}

    if (window.HoverIslandLife && typeof window.HoverIslandLife.setTimeOfDay === "function") {
      window.HoverIslandLife.setTimeOfDay(islandTimeOfDay);
    }
    if (window.HoverIslandChristmas && typeof window.HoverIslandChristmas.setTimeOfDay === "function") {
      window.HoverIslandChristmas.setTimeOfDay(islandTimeOfDay);
    }
    if (window.HoverBirds && typeof window.HoverBirds.setTimeOfDay === "function") {
      window.HoverBirds.setTimeOfDay(islandTimeOfDay);
    }
    if (window.HoverFish && typeof window.HoverFish.setTimeOfDay === "function") {
      window.HoverFish.setTimeOfDay(islandTimeOfDay);
    }
    syncIslandControls();

    if (changed && !silent) {
      playSound("tick");
      if (islandTimeOfDay === "morning") {
        showToast("Morgenlys aktiv – lav, gyllen sol over horisonten.");
      } else if (islandTimeOfDay === "evening") {
        showToast("Kveldslys aktiv – stjernehimmel og ekstra glød i vesener, fugler og fisk.");
      } else {
        showToast("Middagslys aktiv – klart dagslys med tydelige skygger.");
      }
    }
  }

  function syncSolarControls() {
    const solar = window.HoverWorlds && window.HoverWorlds.solar;
    const panel = $("solar-controls");
    if (panel) panel.classList.toggle("hidden", activeWorldId !== "solar" || !solar);
    if (!solar) return;

    const quizOn = typeof solar.isQuizEnabled === "function" ? solar.isQuizEnabled() : false;
    const factsOn = typeof solar.isFactsVisible === "function" ? solar.isFactsVisible() : true;
    const orbitsOn = typeof solar.isOrbitsEnabled === "function" ? solar.isOrbitsEnabled() : false;
    const phenomOn = window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.isEnabled === "function"
      ? window.HoverSolarPhenomena.isEnabled()
      : false;
    const galaxiesOn = window.HoverSolarGalaxies && typeof window.HoverSolarGalaxies.isEnabled === "function"
      ? window.HoverSolarGalaxies.isEnabled()
      : true;
    const lessonsOpen = window.HoverSolarLessons && typeof window.HoverSolarLessons.isOpen === "function"
      ? window.HoverSolarLessons.isOpen()
      : false;
    const lessonsActive = window.HoverSolarLessons && typeof window.HoverSolarLessons.isActive === "function"
      ? window.HoverSolarLessons.isActive()
      : false;

    const btnQuizOff = $("btn-solar-quiz-off");
    const btnQuizOn = $("btn-solar-quiz-on");
    if (btnQuizOff) btnQuizOff.classList.toggle("active", !quizOn);
    if (btnQuizOn) btnQuizOn.classList.toggle("active", quizOn);

    const btnFactsOn = $("btn-solar-facts-on");
    const btnFactsOff = $("btn-solar-facts-off");
    if (btnFactsOn) btnFactsOn.classList.toggle("active", factsOn);
    if (btnFactsOff) btnFactsOff.classList.toggle("active", !factsOn);

    const btnOrbitsOff = $("btn-solar-orbits-off");
    const btnOrbitsOn = $("btn-solar-orbits-on");
    if (btnOrbitsOff) btnOrbitsOff.classList.toggle("active", !orbitsOn);
    if (btnOrbitsOn) btnOrbitsOn.classList.toggle("active", orbitsOn);

    const btnPhenOff = $("btn-solar-phenomena-off");
    const btnPhenOn = $("btn-solar-phenomena-on");
    if (btnPhenOff) btnPhenOff.classList.toggle("active", !phenomOn);
    if (btnPhenOn) btnPhenOn.classList.toggle("active", phenomOn);

    const btnGalOff = $("btn-solar-galaxies-off");
    const btnGalOn = $("btn-solar-galaxies-on");
    if (btnGalOff) btnGalOff.classList.toggle("active", !galaxiesOn);
    if (btnGalOn) btnGalOn.classList.toggle("active", galaxiesOn);

    const btnLessons = $("btn-solar-lessons");
    if (btnLessons) {
      btnLessons.classList.toggle("active", lessonsOpen);
      btnLessons.textContent = lessonsActive
        ? "Avslutt minikurs"
        : (lessonsOpen ? "Lukk temaoversikt" : "Åpne minikurs…");
    }
  }

  function syncEarthControls() {
    const earth = window.HoverWorlds && window.HoverWorlds.earth;
    const panel = $("earth-controls");
    if (panel) panel.classList.toggle("hidden", activeWorldId !== "earth" || !earth);
    if (!earth) return;

    const factsOn = typeof earth.isFactsVisible === "function" ? earth.isFactsVisible() : true;
    const layers = typeof earth.getLayerState === "function"
      ? earth.getLayerState()
      : { interior: false, tectonics: false, currents: false, magnetosphere: false };

    const togglePair = (offId, onId, isOn) => {
      const offEl = $(offId);
      const onEl = $(onId);
      if (offEl) offEl.classList.toggle("active", !isOn);
      if (onEl) onEl.classList.toggle("active", isOn);
    };

    togglePair("btn-earth-facts-off", "btn-earth-facts-on", factsOn);
    togglePair("btn-earth-interior-off", "btn-earth-interior-on", layers.interior);
    togglePair("btn-earth-tectonics-off", "btn-earth-tectonics-on", layers.tectonics);
    togglePair("btn-earth-currents-off", "btn-earth-currents-on", layers.currents);
    togglePair("btn-earth-magneto-off", "btn-earth-magneto-on", layers.magnetosphere);
  }

  function setWorld(newWorldId, silent) {
    if (newWorldId !== "default" && (!window.HoverWorlds || !window.HoverWorlds[newWorldId])) {
      return;
    }
    if (
      window.HoverGradeMode &&
      typeof window.HoverGradeMode.isWorldAllowed === "function" &&
      !window.HoverGradeMode.isWorldAllowed(newWorldId)
    ) {
      return;
    }

    const prevWorld = getActiveCustomWorld();
    const changed = activeWorldId !== newWorldId;
    if (prevWorld && typeof prevWorld.leave === "function") {
      prevWorld.leave(getWorldCtx());
    }

    activeWorldId = newWorldId;
    worldDragMult = 1.0;
    hideBeaconProgress();
    activeBeaconIdx = -1;
    beaconTimer = 0;

    const isDefault = activeWorldId === "default";
    const isSensory = activeWorldId === "sensory";
    const isSolar = activeWorldId === "solar";
    const isEarth = activeWorldId === "earth";

    const btnDef = $("btn-world-default");
    const btnSen = $("btn-world-sensory");
    const btnSol = $("btn-world-solar");
    const btnEar = $("btn-world-earth");
    if (btnDef) btnDef.classList.toggle("active", isDefault);
    if (btnSen) btnSen.classList.toggle("active", isSensory);
    if (btnSol) btnSol.classList.toggle("active", isSolar);
    if (btnEar) btnEar.classList.toggle("active", isEarth);

    const defCounters = $("map-default-counters");
    const senCounters = $("map-sensory-counters");
    const solCounters = $("map-solar-counters");
    const earCounters = $("map-earth-counters");
    if (defCounters) defCounters.classList.toggle("hidden", !isDefault);
    if (senCounters) senCounters.classList.toggle("hidden", !isSensory);
    if (solCounters) solCounters.classList.toggle("hidden", !isSolar);
    if (earCounters) earCounters.classList.toggle("hidden", !isEarth);

    let desiredFar = DEFAULT_CAMERA_FAR;

    if (isDefault) {
      if (defaultWorldGroup) defaultWorldGroup.visible = true;
      scene.background = new THREE.Color(0xdcebf5);
      scene.fog = new THREE.FogExp2(0xdcebf5, 0.0028);
      if (defaultHemi) {
        defaultHemi.color.setHex(0xf8fcff);
        defaultHemi.groundColor.setHex(0x8fb3c9);
        defaultHemi.intensity = 0.85;
      }
      if (defaultSun) {
        defaultSun.visible = true;
        defaultSun.color.setHex(0xfff6e6);
        defaultSun.position.set(85, 130, 65);
        defaultSun.intensity = 0.95;
      }
      if (craftGlowLight) craftGlowLight.intensity = 0;
    } else {
      if (defaultWorldGroup) defaultWorldGroup.visible = false;
      // Tilbakestill grunnfarger før egendefinert verden tar over lyset
      if (defaultHemi) {
        defaultHemi.color.setHex(0xf8fcff);
        defaultHemi.groundColor.setHex(0x8fb3c9);
      }
      if (defaultSun) {
        defaultSun.color.setHex(0xfff6e6);
        defaultSun.position.set(85, 130, 65);
      }
      const nextWorld = getActiveCustomWorld();
      if (nextWorld && typeof nextWorld.setSpacing === "function") {
        nextWorld.setSpacing(worldScale);
      }
      if (nextWorld && typeof nextWorld.enter === "function") {
        nextWorld.enter(getWorldCtx());
      }
      if (nextWorld && typeof nextWorld.getCameraFar === "function") {
        desiredFar = nextWorld.getCameraFar();
      }
    }

    if (camera && camera.far !== desiredFar) {
      camera.far = desiredFar;
      camera.updateProjectionMatrix();
    }

    if (window.HoverSolarLessons && typeof window.HoverSolarLessons.setWorld === "function") {
      window.HoverSolarLessons.setWorld(activeWorldId);
    }

    syncIslandControls();
    syncSolarControls();
    syncEarthControls();
    updateCounters();

    if (window.HoverBirds && typeof window.HoverBirds.setWorld === "function") {
      window.HoverBirds.setWorld(activeWorldId);
    }

    if (window.HoverFish && typeof window.HoverFish.setWorld === "function") {
      window.HoverFish.setWorld(activeWorldId);
    }

    if (window.HoverIslandLife && typeof window.HoverIslandLife.setWorld === "function") {
      window.HoverIslandLife.setWorld(activeWorldId);
    }

    if (window.HoverIslandChristmas && typeof window.HoverIslandChristmas.setWorld === "function") {
      window.HoverIslandChristmas.setWorld(activeWorldId);
    }

    if (window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.setWorld === "function") {
      window.HoverSolarPhenomena.setWorld(activeWorldId);
    }

    if (window.HoverSolarGalaxies && typeof window.HoverSolarGalaxies.setWorld === "function") {
      window.HoverSolarGalaxies.setWorld(activeWorldId);
    }

    if (window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.setWorld === "function") {
      window.HoverSolarEarthFollow.setWorld(activeWorldId);
    }

    if (window.HoverCamera && typeof window.HoverCamera.onWorldChange === "function") {
      window.HoverCamera.onWorldChange();
    }

    if (window.HoverFullscreen && typeof window.HoverFullscreen.sync === "function") {
      window.HoverFullscreen.sync();
    }

    resetCraftPosition(true);

    if (changed && !silent) {
      initAudio();
      playSound("tick");
      if (isSensory) {
        showToast("SensorySpace aktiv: fly gjennom fargeskyene, over lysøyene – eller dykk under 24 m.");
      } else if (isSolar) {
        const solar = window.HoverWorlds && window.HoverWorlds.solar;
        const stats = solar && typeof solar.getQuizStats === "function"
          ? solar.getQuizStats()
          : { done: 0, total: 0 };
        showToast(
          stats.total > 0
            ? `SolarSpace aktiv: ${stats.total} quiz-spørsmål venter ved himmellegemene!`
            : "SolarSpace aktiv: utforsk planetene, studer månefasene eller åpne Minikurs."
        );
      } else if (isEarth) {
        showToast("EarthSpace aktiv: utforsk Jorda i nærbilde – slå på 3D-lag i menyen til venstre.");
      } else {
        const defName = window.HoverGradeMode && typeof window.HoverGradeMode.getDefaultWorldLabel === "function"
          ? window.HoverGradeMode.getDefaultWorldLabel()
          : "SkyHolms";
        showToast(
          defName === "Quiz-arena"
            ? "Quiz-arena aktiv – svev til fyrtårnene eller gjennom ringene."
            : "Tilbake i SkyHolms – svev til fyrtårnene eller gjennom ringene."
        );
      }
    }
  }

  function captureBaseWorldLayout() {
    islands.forEach((isl) => {
      isl.baseX = isl.x;
      isl.baseZ = isl.z;
    });
    beacons.forEach((b) => {
      b.baseX = b.pos.x;
      b.baseZ = b.pos.z;
    });
    rings.forEach((r) => {
      r.baseX = r.pos.x;
      r.baseZ = r.pos.z;
    });
  }

  function clampSpacingScale(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 1.0;
    return Math.round(Math.max(0.6, Math.min(1.6, n)) * 100) / 100;
  }

  function loadSavedSpacingScale() {
    try {
      const saved = localStorage.getItem(SPACING_STORAGE_KEY);
      if (saved && SPACING_PRESETS[saved]) return SPACING_PRESETS[saved].scale;
      if (saved !== null) return clampSpacingScale(parseFloat(saved));
    } catch (_) {}
    return 1.0;
  }

  function loadSavedSolidObstacles() {
    try {
      return localStorage.getItem(SOLID_STORAGE_KEY) === "1";
    } catch (_) {}
    return false;
  }

  function setSolidObstacles(enabled, silent) {
    const next = Boolean(enabled);
    const changed = solidObstacles !== next;
    solidObstacles = next;

    try {
      localStorage.setItem(SOLID_STORAGE_KEY, solidObstacles ? "1" : "0");
    } catch (_) {}

    const btnOff = $("btn-solid-off");
    const btnOn = $("btn-solid-on");
    if (btnOff) btnOff.classList.toggle("active", !solidObstacles);
    if (btnOn) btnOn.classList.toggle("active", solidObstacles);

    if (changed && !silent) {
      playSound("tick");
      showToast(
        solidObstacles
          ? "Solide hindre på – styr rundt øyer, trær, vesener, tårn, steinbuer, ringer og planeter!"
          : "Fri flyt på – du kan sveve rett gjennom øyer, ringer og planeter."
      );
    }
  }

  function getSpacingDescription(scale) {
    if (Math.abs(scale - SPACING_PRESETS.small.scale) < 0.01) return SPACING_PRESETS.small.hint;
    if (Math.abs(scale - SPACING_PRESETS.medium.scale) < 0.01) return SPACING_PRESETS.medium.hint;
    if (Math.abs(scale - SPACING_PRESETS.large.scale) < 0.01) return SPACING_PRESETS.large.hint;
    if (scale < 0.85) return `Kompakt (${Math.round(scale * 100)} %)`;
    if (scale > 1.2) return `Romslig (${Math.round(scale * 100)} %)`;
    return `Tilpasset (${Math.round(scale * 100)} %)`;
  }

  function setSpeedMode(newMode, silent) {
    if (!SPEED_PRESETS[newMode]) return;
    const changed = speedMode !== newMode;
    speedMode = newMode;

    $("btn-speed-normal").classList.toggle("active", newMode === "normal");
    $("btn-speed-hyper").classList.toggle("active", newMode === "hyper");
    $("btn-speed-warp").classList.toggle("active", newMode === "warp");

    if (changed && !silent) {
      playSound(newMode === "warp" ? "warp" : "tick");
      if (newMode === "warp") {
        showToast("Warp aktivert – maks marsjfart!");
      } else {
        showToast(`Fart satt til ${SPEED_PRESETS[newMode].label}.`);
      }
    }
  }

  function cycleSpeedMode() {
    const order = ["normal", "hyper", "warp"];
    const next = order[(order.indexOf(speedMode) + 1) % order.length];
    setSpeedMode(next, false);
  }

  function setWorldSpacingScale(newScale, silent, skipPersist) {
    const targetScale = clampSpacingScale(newScale);
    const oldScale = worldScale;
    const changed = Math.abs(oldScale - targetScale) > 0.001;
    worldScale = targetScale;

    spacingMode = "";
    Object.keys(SPACING_PRESETS).forEach((key) => {
      if (Math.abs(SPACING_PRESETS[key].scale - worldScale) < 0.01) {
        spacingMode = key;
      }
    });

    if (!skipPersist) {
      try {
        localStorage.setItem(SPACING_STORAGE_KEY, String(worldScale));
      } catch (_) {}
    }

    const sliderEl = $("slider-spacing");
    if (sliderEl) sliderEl.value = worldScale.toFixed(2);
    const valEl = $("val-spacing");
    if (valEl) valEl.textContent = `${Math.round(worldScale * 100)} %`;

    const btnSmall = $("btn-spacing-small");
    const btnMed = $("btn-spacing-medium");
    const btnLarge = $("btn-spacing-large");
    if (btnSmall) btnSmall.classList.toggle("active", spacingMode === "small");
    if (btnMed) btnMed.classList.toggle("active", spacingMode === "medium");
    if (btnLarge) btnLarge.classList.toggle("active", spacingMode === "large");
    const hintEl = $("spacing-hint");
    if (hintEl) hintEl.textContent = getSpacingDescription(worldScale);

    islands.forEach((isl) => {
      isl.x = isl.baseX * worldScale;
      isl.z = isl.baseZ * worldScale;
      isl.group.position.x = isl.x;
      isl.group.position.z = isl.z;
    });

    beacons.forEach((b) => {
      b.pos.x = b.baseX * worldScale;
      b.pos.z = b.baseZ * worldScale;
      b.group.position.x = b.pos.x;
      b.group.position.z = b.pos.z;
    });

    rings.forEach((r) => {
      r.pos.x = r.baseX * worldScale;
      r.pos.z = r.baseZ * worldScale;
      r.mesh.position.x = r.pos.x;
      r.mesh.position.z = r.pos.z;
    });

    if (window.HoverWorlds) {
      Object.keys(window.HoverWorlds).forEach((key) => {
        const w = window.HoverWorlds[key];
        if (w && typeof w.setSpacing === "function") w.setSpacing(worldScale);
      });
    }

    if (window.HoverBirds && typeof window.HoverBirds.setSpacing === "function") {
      window.HoverBirds.setSpacing(worldScale);
    }

    if (window.HoverFish && typeof window.HoverFish.setSpacing === "function") {
      window.HoverFish.setSpacing(worldScale);
    }

    if (window.HoverIslandChristmas && typeof window.HoverIslandChristmas.setSpacing === "function") {
      window.HoverIslandChristmas.setSpacing(worldScale);
    }

    if (window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.setSpacing === "function") {
      window.HoverSolarPhenomena.setSpacing(worldScale);
    }

    if (oldScale > 0 && changed) {
      const ratio = worldScale / oldScale;
      craftPos.x *= ratio;
      craftPos.z *= ratio;
      prevCraftPos.x *= ratio;
      prevCraftPos.z *= ratio;
    }

    if (changed && !silent) {
      playSound("tick");
      showToast(`Avstand satt til ${Math.round(worldScale * 100)} % (${getSpacingDescription(worldScale).toLowerCase()}).`);
    }
  }

  function setWorldSpacing(newMode, silent) {
    const preset = SPACING_PRESETS[newMode];
    if (!preset) return;
    setWorldSpacingScale(preset.scale, silent, false);
  }

  function resolveWorldCollisions() {
    if (!solidObstacles || !window.HoverCollision) return;
    const customWorld = getActiveCustomWorld();
    const hit = window.HoverCollision.resolve({
      worldId: activeWorldId,
      craftPos,
      craftVel,
      islands,
      rings,
      islandLifeColliders: activeWorldId === "default" && window.HoverIslandLife && typeof window.HoverIslandLife.getSolidColliders === "function"
        ? window.HoverIslandLife.getSolidColliders(craftPos)
        : null,
      sensoryIslands: customWorld && typeof customWorld.getSolidIslands === "function"
        ? customWorld.getSolidIslands()
        : null,
      solarBodies: customWorld && typeof customWorld.getSolidBodies === "function"
        ? customWorld.getSolidBodies()
        : null,
      nowMs: performance.now()
    });
    if (hit && hit.bumped) {
      playSound("bump");
    }
  }

  function clampCraftBounds() {
    craftPos.y = Math.max(2.6, Math.min(MAX_ALT, craftPos.y));
    const curMapRange = getMapRange();
    const distFromCenter = Math.hypot(craftPos.x, craftPos.z);
    if (distFromCenter > curMapRange - 6) {
      const pull = (curMapRange - 6) / distFromCenter;
      craftPos.x *= pull;
      craftPos.z *= pull;
    }
  }

  /* 4. Fysikk og tastatur-/micro:bit-styring (WASD + piltaster) */
  function updatePhysics(dt) {
    hoverTime += dt;
    prevCraftPos.copy(craftPos);

    const paused = window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen();
    const mb = window.HoverMicrobit && window.HoverMicrobit.isReceiving()
      ? window.HoverMicrobit.getState()
      : null;

    const camClutch = window.HoverCamera && typeof window.HoverCamera.updateMicrobitClutch === "function"
      ? window.HoverCamera.updateMicrobitClutch(dt, mb, paused)
      : { clutchActive: false };

    if (
      !paused &&
      window.HoverSolarEarthFollow &&
      typeof window.HoverSolarEarthFollow.handlePhysics === "function" &&
      window.HoverSolarEarthFollow.handlePhysics(dt, {
        craftPos,
        craftVel,
        keys,
        mb,
        isPaused: paused,
        clutchActive: camClutch.clutchActive
      })
    ) {
      clampCraftBounds();
      updateMicrobitDisplay(0, 0);
      applyCraftTransform(0, 0, dt);
      return;
    }

    if (paused || camClutch.clutchActive) {
      const damp = Math.exp(-5.5 * dt);
      craftVel.multiplyScalar(damp);
      craftYawVel *= damp;
      craftPos.addScaledVector(craftVel, dt);
      resolveWorldCollisions();
      clampCraftBounds();
      updateMicrobitDisplay(0, 0);
      applyCraftTransform(0, 0, dt);
      return;
    }

    // WASD (og piltaster) styrer horisontal bevegelse; Q/E dreier manuelt; Space/Shift (eller PageUp/PageDown) stiger/synker
    const fwdKey = (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0);
    const lrKey = (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0);
    const turnKey = (keys["KeyE"] ? 1 : 0) - (keys["KeyQ"] ? 1 : 0);
    const upKey = (keys["Space"] || keys["PageUp"] ? 1 : 0) - (keys["ShiftLeft"] || keys["ShiftRight"] || keys["PageDown"] ? 1 : 0);

    let inputForward = fwdKey;
    let arrowLR = lrKey;
    let inputUp = upKey;

    // Koble inn micro:bit-styring (tastatur fungerer fortsatt samtidig som fallback)
    if (mb) {
      inputForward = Math.max(-1, Math.min(1, inputForward + mb.tiltY));
      arrowLR = Math.max(-1, Math.min(1, arrowLR + mb.tiltX));
      inputUp = Math.max(-1, Math.min(1, inputUp + mb.altInput));
    }

    const sp = SPEED_PRESETS[speedMode] || SPEED_PRESETS.normal;
    const dragCoeff = (0.65 + dragSetting * 0.42) * sp.dragBoost * worldDragMult;
    const horizAccel = 34 * sp.accelMult;
    const vertAccel = 24 * sp.vertMult;

    let tiltX = 0;
    let targetRoll = 0;

    if (steeringMode === "tilt-turn") {
      const turnCmd = Math.max(-1, Math.min(1, arrowLR + turnKey));
      const targetYawVel = -turnCmd * MAX_YAW_RATE;
      craftYawVel = THREE.MathUtils.lerp(craftYawVel, targetYawVel, 1 - Math.exp(-6.5 * dt));
      craftYaw = normalizeAngle(craftYaw + craftYawVel * dt);

      const forward = new THREE.Vector3(-Math.sin(craftYaw), 0, -Math.cos(craftYaw));
      const right = new THREE.Vector3(Math.cos(craftYaw), 0, -Math.sin(craftYaw));

      craftVel.addScaledVector(forward, inputForward * horizAccel * dt);
      craftVel.y += inputUp * vertAccel * dt;

      let vFwd = craftVel.x * forward.x + craftVel.z * forward.z;
      let vSide = craftVel.x * right.x + craftVel.z * right.z;
      vFwd *= Math.exp(-dragCoeff * dt);
      vSide *= Math.exp(-(dragCoeff * 2.5 + 2.2) * dt);

      craftVel.x = forward.x * vFwd + right.x * vSide;
      craftVel.z = forward.z * vFwd + right.z * vSide;
      craftVel.y *= Math.exp(-(dragCoeff * 1.35) * dt);

      tiltX = turnCmd;
      targetRoll = craftYawVel * 0.24;
    } else {
      if (turnKey !== 0) {
        returningToNorth = false;
        craftYaw = normalizeAngle(craftYaw - turnKey * 1.45 * dt);
      } else if (returningToNorth) {
        craftYaw = THREE.MathUtils.lerp(craftYaw, 0, 1 - Math.exp(-4.2 * dt));
        if (Math.abs(craftYaw) < 0.005) {
          craftYaw = 0;
          returningToNorth = false;
        }
      }

      const forward = new THREE.Vector3(-Math.sin(craftYaw), 0, -Math.cos(craftYaw));
      const right = new THREE.Vector3(Math.cos(craftYaw), 0, -Math.sin(craftYaw));

      craftVel.addScaledVector(forward, inputForward * horizAccel * dt);
      craftVel.addScaledVector(right, arrowLR * horizAccel * dt);
      craftVel.y += inputUp * vertAccel * dt;

      const dampXZ = Math.exp(-dragCoeff * dt);
      const dampY = Math.exp(-(dragCoeff * 1.35) * dt);
      craftVel.x *= dampXZ;
      craftVel.z *= dampXZ;
      craftVel.y *= dampY;

      tiltX = arrowLR;
      targetRoll = -arrowLR * 0.16;
    }

    const horizSpeed = Math.hypot(craftVel.x, craftVel.z);
    if (horizSpeed > sp.maxSpeed) {
      const s = sp.maxSpeed / horizSpeed;
      craftVel.x *= s;
      craftVel.z *= s;
    }

    craftPos.addScaledVector(craftVel, dt);
    resolveWorldCollisions();
    clampCraftBounds();

    updateMicrobitDisplay(tiltX, -inputForward);
    applyCraftTransform(-inputForward * 0.16, targetRoll, dt);
  }

  function applyCraftTransform(targetPitch, targetRoll, dt) {
    if (!craftGroup) return;
    const bob = Math.sin(hoverTime * 2.4) * 0.22;
    craftGroup.position.set(craftPos.x, craftPos.y + bob, craftPos.z);
    craftGroup.rotation.y = craftYaw;

    const blend = 1 - Math.exp(-9 * dt);
    craftGroup.rotation.x = THREE.MathUtils.lerp(craftGroup.rotation.x, targetPitch, blend);
    craftGroup.rotation.z = THREE.MathUtils.lerp(craftGroup.rotation.z, targetRoll, blend);

    if (craftGlowLight) {
      craftGlowLight.position.set(craftPos.x, craftPos.y + 1.2 + bob, craftPos.z);
    }
  }

  /* 5. Kamera */
  function updateCamera(dt) {
    if (window.HoverCamera && typeof window.HoverCamera.update === "function") {
      window.HoverCamera.update(dt, {
        camera,
        craftGroup,
        craftPos,
        craftYaw,
        hoverTime,
        worldId: activeWorldId
      });
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(craftYaw), 0, -Math.cos(craftYaw));
    const bob = Math.sin(hoverTime * 2.4) * 0.18;

    if (cameraMode === "cockpit") {
      if (craftGroup) craftGroup.visible = false;
      camera.position.set(
        craftPos.x + forward.x * 1.3,
        craftPos.y + 1.0 + bob,
        craftPos.z + forward.z * 1.3
      );
      camera.lookAt(
        craftPos.x + forward.x * 32,
        craftPos.y + 0.4 + bob,
        craftPos.z + forward.z * 32
      );
    } else {
      if (craftGroup) craftGroup.visible = true;
      const desired = new THREE.Vector3(
        craftPos.x - forward.x * 16.5,
        craftPos.y + 6.5,
        craftPos.z - forward.z * 16.5
      );
      camera.position.lerp(desired, 1 - Math.exp(-6.2 * dt));
      camera.lookAt(craftPos.x + forward.x * 10, craftPos.y + 1.4, craftPos.z + forward.z * 10);
    }
  }

  /* 6. Fyrtårn, ringer og egendefinerte verdener */
  function updateObjectives(dt) {
    const customWorld = getActiveCustomWorld();
    if (customWorld) {
      if (activeWorldId !== "solar") {
        hideBeaconProgress();
      }
      const res = customWorld.update(dt, {
        scene,
        craftPos,
        craftVel,
        craftYaw,
        hoverTime,
        soundOn,
        worldScale,
        isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen(),
        getAudioCtx: () => (audioCtx && audioCtx.state === "running" ? audioCtx : null),
        showToast,
        showProgress: showBeaconProgress,
        hideProgress: hideBeaconProgress,
        openQuiz: (targetType, targetIndex, q, bodyName) => {
          window.HoverQuiz.openBubbleQuiz(targetType, targetIndex, q);
          const tagEl = $("qb-tag");
          if (tagEl && bodyName) {
            tagEl.textContent = `${bodyName} • ${q.type === "yn" ? "Ja/Nei" : "3 valg"}`;
          }
        }
      });
      if (res) {
        worldDragMult = res.dragMult || 1.0;
        if (craftGlowLight) {
          if (typeof res.tintHex === "number") {
            craftGlowLight.color.setHex(res.tintHex);
          }
          if (typeof res.glowIntensity === "number") {
            craftGlowLight.intensity = res.glowIntensity;
          } else if (typeof res.tintHex === "number") {
            craftGlowLight.intensity = 1.6;
          }
        }
      }
      return;
    }

    worldDragMult = 1.0;

    beacons.forEach((b, i) => {
      b.crystal.rotation.y += dt * 1.3;
      b.crystal.position.y = 3.4 + Math.sin(hoverTime * 2.5 + i) * 0.35;
    });

    rings.forEach((r) => {
      if (r.flash > 0) {
        r.flash = Math.max(0, r.flash - dt * 2.5);
        const s = 1 + r.flash * 0.18;
        r.mesh.scale.set(s, s, s);
      }
    });

    if (window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()) {
      hideBeaconProgress();
      return;
    }

    let hoveringIdx = -1;
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      if (b.activated) continue;
      const horizDist = Math.hypot(craftPos.x - b.pos.x, craftPos.z - b.pos.z);
      const dy = craftPos.y - b.pos.y;
      if (horizDist < 7.2 && dy > 1.0 && dy < 13.0) {
        hoveringIdx = i;
        break;
      }
    }

    if (hoveringIdx !== -1) {
      if (activeBeaconIdx !== hoveringIdx) {
        activeBeaconIdx = hoveringIdx;
        beaconTimer = 0;
      }
      beaconTimer += dt;
      showBeaconProgress(Math.min(1, beaconTimer / BEACON_HOLD_TIME));

      if (beaconTimer >= BEACON_HOLD_TIME) {
        hideBeaconProgress();
        activeBeaconIdx = -1;
        beaconTimer = 0;

        const q = quizAssignments.beacons[hoveringIdx];
        if (q) {
          window.HoverQuiz.openBubbleQuiz("beacon", hoveringIdx, q);
        } else {
          completeBeacon(hoveringIdx);
        }
      }
    } else {
      activeBeaconIdx = -1;
      beaconTimer = 0;
      hideBeaconProgress();
    }

    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (r.passed) continue;
      const passedRing = solidObstacles && window.HoverCollision
        ? window.HoverCollision.checkRingPass(prevCraftPos, craftPos, r)
        : craftPos.distanceTo(r.pos) < 5.8;
      if (passedRing) {
        const q = quizAssignments.rings[i];
        if (q) {
          window.HoverQuiz.openBubbleQuiz("ring", i, q);
        } else {
          completeRing(i);
        }
        break;
      }
    }
  }

  function showBeaconProgress(ratio, customLabel) {
    const el = $("beacon-progress");
    el.classList.remove("hidden");
    const circumference = 213.6;
    $("bp-circle").style.strokeDashoffset = String(circumference * (1 - ratio));
    $("bp-label").textContent = customLabel || `Tenner fyrtårn… ${Math.round(ratio * 100)} %`;
  }

  function hideBeaconProgress() {
    $("beacon-progress").classList.add("hidden");
  }

  function completeBeacon(idx) {
    const b = beacons[idx];
    if (!b || b.activated) return;
    b.activated = true;
    b.padRing.material.color.setHex(0x10b981);
    b.crystal.material.color.setHex(0x10b981);
    b.crystal.material.emissive.setHex(0x10b981);
    b.beam.visible = true;

    playSound("beacon");
    showToast(`Fyrtårn ${idx + 1} tent!`);
    updateCounters();
    checkCompletion();
  }

  function completeRing(idx) {
    const r = rings[idx];
    if (!r || r.passed) return;
    r.passed = true;
    r.flash = 1;
    r.mesh.material.color.setHex(0x10b981);
    r.mesh.material.emissive.setHex(0x10b981);

    playSound("ring");
    showToast(`Ring ${idx + 1} passert!`);
    updateCounters();
    checkCompletion();
  }

  function updateCounters() {
    const bDone = beacons.filter((b) => b.activated).length;
    const rDone = rings.filter((r) => r.passed).length;
    $("count-beacons").textContent = `${bDone}/4`;
    $("count-rings").textContent = `${rDone}/6`;

    const totalQ = quizAssignments.totalQuestions;
    $("count-quiz-wrap").classList.toggle("hidden", totalQ === 0);
    if (totalQ > 0) {
      $("count-quiz").textContent = `${quizAnswered}/${totalQ}`;
    }

    const solarWrap = $("count-solar-quiz-wrap");
    const solarCount = $("count-solar-quiz");
    if (solarWrap && solarCount) {
      const solar = window.HoverWorlds && window.HoverWorlds.solar;
      const stats = solar && typeof solar.getQuizStats === "function"
        ? solar.getQuizStats()
        : { done: 0, total: 0 };
      solarWrap.classList.toggle("hidden", stats.total === 0);
      if (stats.total > 0) {
        solarCount.textContent = `${stats.done}/${stats.total}`;
      }
    }
  }

  function checkCompletion() {
    if (summaryShown) return;

    if (activeWorldId === "solar") {
      const solar = window.HoverWorlds && window.HoverWorlds.solar;
      const stats = solar && typeof solar.getQuizStats === "function"
        ? solar.getQuizStats()
        : { done: 0, total: 0 };
      if (stats.total > 0 && stats.done >= stats.total) {
        summaryShown = true;
        playSound("fanfare");
        window.HoverQuiz.showSummary({
          totalQuestions: stats.total,
          beaconsDone: 0,
          ringsDone: 0
        });
        const detailEl = $("sum-detail");
        if (detailEl) {
          detailEl.textContent = `SolarSpace • Besvarte himmellegemer: ${stats.done}/${stats.total}`;
        }
      }
      return;
    }

    const totalQ = quizAssignments.totalQuestions;
    const bDone = beacons.filter((b) => b.activated).length;
    const rDone = rings.filter((r) => r.passed).length;

    const allQuizDone = totalQ > 0 && quizAnswered >= totalQ;
    const allWorldDone = totalQ === 0 && bDone === beacons.length && rDone === rings.length;

    if (allQuizDone || allWorldDone) {
      summaryShown = true;
      playSound("fanfare");
      window.HoverQuiz.showSummary({
        totalQuestions: totalQ,
        beaconsDone: bDone,
        ringsDone: rDone
      });
    }
  }

  /* 7. Nord-opp oversiktskart og telemetri */
  function updateHudAndMap() {
    $("tel-alt").textContent = `${Math.round(craftPos.y)} m`;
    const spd = Math.hypot(craftVel.x, craftVel.z);
    $("tel-spd").textContent = spd.toFixed(1);

    const deg = (((-craftYaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ["N", "NØ", "Ø", "SØ", "S", "SV", "V", "NV"];
    const dirLabel = dirs[Math.round(deg / 45) % 8];
    $("tel-hdg").textContent = `${String(Math.round(deg) % 360).padStart(3, "0")}° ${dirLabel}`;

    const hudMapEl = $("hud-map");
    if (!mapVisible || (hudMapEl && hudMapEl.classList.contains("hidden"))) return;

    const canvas = $("minimap-canvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const mapW = w - 22;
    const cx = mapW / 2;
    const cy = h / 2;
    const scale = Math.min(mapW, h) / (getMapRange() * 2.05);
    const barX = w - 11;
    const barTop = 12;
    const barH = h - 24;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy);
    ctx.lineTo(mapW - 6, cy);
    ctx.stroke();

    const toMap = (x, z) => ({ mx: cx + x * scale, my: cy + z * scale });
    const customWorld = getActiveCustomWorld();

    if (customWorld && typeof customWorld.drawMinimap === "function") {
      customWorld.drawMinimap(ctx, { toMap, scale, barX, barTop, barH, maxAlt: MAX_ALT });
    } else {
      islands.forEach((isl) => {
        const { mx, my } = toMap(isl.x, isl.z);
        ctx.fillStyle = "rgba(158, 196, 167, 0.85)";
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(4, isl.r * scale), 0, Math.PI * 2);
        ctx.fill();
      });

      rings.forEach((r) => {
        const { mx, my } = toMap(r.pos.x, r.pos.z);
        ctx.strokeStyle = r.passed ? "#10b981" : "#06b6d4";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
        ctx.stroke();

        if (!r.passed) drawHeightHint(ctx, mx + 7, my + 3, r.pos.y - craftPos.y);
      });

      const pulse = 0.5 + 0.5 * Math.sin(hoverTime * 4.5);
      beacons.forEach((b) => {
        const { mx, my } = toMap(b.pos.x, b.pos.z);
        if (!b.activated) {
          ctx.fillStyle = `rgba(249, 115, 22, ${0.18 + pulse * 0.25})`;
          ctx.beginPath();
          ctx.arc(mx, my, 5.5 + pulse * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = b.activated ? "#10b981" : "#f97316";
        ctx.beginPath();
        ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
        ctx.fill();

        if (!b.activated) drawHeightHint(ctx, mx + 7, my + 3, b.pos.y + 3 - craftPos.y);
      });
    }

    const p = toMap(craftPos.x, craftPos.z);
    ctx.save();
    ctx.translate(p.mx, p.my);
    ctx.rotate(-craftYaw);

    ctx.fillStyle = "rgba(2, 132, 199, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 26, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(barX, barTop);
    ctx.lineTo(barX, barTop + barH);
    ctx.stroke();

    const altNorm = Math.max(0, Math.min(1, craftPos.y / MAX_ALT));
    const altY = barTop + barH * (1 - altNorm);
    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.arc(barX, altY, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHeightHint(ctx, x, y, diff) {
    if (Math.abs(diff) < 3.5) return;
    ctx.fillStyle = "#334155";
    ctx.font = "bold 8px Poppins, sans-serif";
    ctx.fillText(diff > 0 ? "▲" : "▼", x, y);
  }

  /* 8. Nullstill og UI-knapper */
  function resetCraftPosition(silent) {
    if (window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.release === "function") {
      window.HoverSolarEarthFollow.release(true);
    }
    const customWorld = getActiveCustomWorld();
    if (customWorld && typeof customWorld.getStartPos === "function") {
      craftPos.copy(customWorld.getStartPos(worldScale));
    } else {
      craftPos.set(START_POS.x * worldScale, START_POS.y, START_POS.z * worldScale);
    }
    prevCraftPos.copy(craftPos);
    craftVel.set(0, 0, 0);
    craftYaw = 0;
    craftYawVel = 0;
    returningToNorth = false;
    if (craftGroup) craftGroup.rotation.set(0, 0, 0);
    if (!silent) {
      if (window.HoverCamera && typeof window.HoverCamera.resetTilt === "function") {
        window.HoverCamera.resetTilt(true);
      }
      showToast("Posisjon nullstilt ved startpunktet.");
    }
  }

  function resetRound() {
    summaryShown = false;
    quizAnswered = 0;
    activeBeaconIdx = -1;
    beaconTimer = 0;
    hideBeaconProgress();

    beacons.forEach((b) => {
      b.activated = false;
      b.padRing.material.color.setHex(0xf97316);
      b.crystal.material.color.setHex(0xf97316);
      b.crystal.material.emissive.setHex(0xf97316);
      b.beam.visible = false;
    });

    rings.forEach((r) => {
      r.passed = false;
      r.flash = 0;
      r.mesh.scale.set(1, 1, 1);
      r.mesh.material.color.setHex(0x06b6d4);
      r.mesh.material.emissive.setHex(0x06b6d4);
    });

    const solar = window.HoverWorlds && window.HoverWorlds.solar;
    if (solar && typeof solar.resetQuizProgress === "function") {
      solar.resetQuizProgress();
    }

    window.HoverQuiz.resetProgress();
    resetCraftPosition(false);
    updateCounters();
  }

  function bindControls() {
    $("btn-mode-headless").addEventListener("click", () => setSteeringMode("headless", false));
    $("btn-mode-tilt").addEventListener("click", () => setSteeringMode("tilt-turn", false));

    const btnWorldDef = $("btn-world-default");
    const btnWorldSen = $("btn-world-sensory");
    const btnWorldSol = $("btn-world-solar");
    const btnWorldEar = $("btn-world-earth");
    if (btnWorldDef) btnWorldDef.addEventListener("click", () => setWorld("default", false));
    if (btnWorldSen) btnWorldSen.addEventListener("click", () => setWorld("sensory", false));
    if (btnWorldSol) btnWorldSol.addEventListener("click", () => setWorld("solar", false));
    if (btnWorldEar) btnWorldEar.addEventListener("click", () => setWorld("earth", false));

    // Lærerinnstillinger for SkyHolms (Liv på øyene + Tid på døgnet + Jul)
    const btnLifeOff = $("btn-life-off");
    const btnLifeLow = $("btn-life-low");
    const btnLifeMed = $("btn-life-medium");
    const btnLifeHigh = $("btn-life-high");
    if (btnLifeOff) btnLifeOff.addEventListener("click", () => setIslandLifeLevel("off", false));
    if (btnLifeLow) btnLifeLow.addEventListener("click", () => setIslandLifeLevel("low", false));
    if (btnLifeMed) btnLifeMed.addEventListener("click", () => setIslandLifeLevel("medium", false));
    if (btnLifeHigh) btnLifeHigh.addEventListener("click", () => setIslandLifeLevel("high", false));

    const btnTodMorning = $("btn-tod-morning");
    const btnTodNoon = $("btn-tod-noon");
    const btnTodEvening = $("btn-tod-evening");
    if (btnTodMorning) btnTodMorning.addEventListener("click", () => setTimeOfDay("morning", false));
    if (btnTodNoon) btnTodNoon.addEventListener("click", () => setTimeOfDay("noon", false));
    if (btnTodEvening) btnTodEvening.addEventListener("click", () => setTimeOfDay("evening", false));

    const btnXmasOff = $("btn-christmas-off");
    const btnXmasOn = $("btn-christmas-on");
    const setIslandChristmas = (enabled) => {
      const xmas = window.HoverIslandChristmas;
      if (!xmas || typeof xmas.setEnabled !== "function") return;
      const changed = typeof xmas.isEnabled === "function" ? xmas.isEnabled() !== Boolean(enabled) : true;
      xmas.setEnabled(enabled);
      syncIslandControls();
      if (changed) {
        playSound("tick");
        showToast(
          enabled
            ? "Julepynt på – lysende julestjerner, bånd og kuler på grantrærne!"
            : "Julepynt på grantrærne er slått av."
        );
      }
    };
    if (btnXmasOff) btnXmasOff.addEventListener("click", () => setIslandChristmas(false));
    if (btnXmasOn) btnXmasOn.addEventListener("click", () => setIslandChristmas(true));

    // Lærerbrytere for SolarSpace
    const btnSolarQuizOff = $("btn-solar-quiz-off");
    const btnSolarQuizOn = $("btn-solar-quiz-on");
    const btnSolarFactsOn = $("btn-solar-facts-on");
    const btnSolarFactsOff = $("btn-solar-facts-off");
    const btnSolarOrbitsOff = $("btn-solar-orbits-off");
    const btnSolarOrbitsOn = $("btn-solar-orbits-on");
    const btnSolarPhenOff = $("btn-solar-phenomena-off");
    const btnSolarPhenOn = $("btn-solar-phenomena-on");
    const btnSolarGalOff = $("btn-solar-galaxies-off");
    const btnSolarGalOn = $("btn-solar-galaxies-on");
    const btnSolarLessons = $("btn-solar-lessons");

    const setSolarQuiz = (enabled) => {
      const solar = window.HoverWorlds && window.HoverWorlds.solar;
      if (!solar || typeof solar.setQuizEnabled !== "function") return;
      if (enabled && window.HoverSolarLessons && typeof window.HoverSolarLessons.closeAll === "function") {
        window.HoverSolarLessons.closeAll();
      }
      solar.setQuizEnabled(enabled);
      if (!enabled) hideBeaconProgress();
      syncSolarControls();
      updateCounters();
      playSound("tick");
      showToast(
        enabled
          ? "Quiz-modus på – røde ringer viser ubesvarte spørsmål, grønne viser besvarte."
          : "Quiz-modus av – fri utforsking i SolarSpace."
      );
    };

    const setSolarFacts = (enabled) => {
      const solar = window.HoverWorlds && window.HoverWorlds.solar;
      if (!solar || typeof solar.setFactsVisible !== "function") return;
      solar.setFactsVisible(enabled);
      syncSolarControls();
      playSound("tick");
      showToast(enabled ? "Faktakort i SolarSpace er på." : "Faktakort i SolarSpace er skjult.");
    };

    const setSolarOrbits = (enabled) => {
      const solar = window.HoverWorlds && window.HoverWorlds.solar;
      if (!solar || typeof solar.setOrbitsEnabled !== "function") return;
      solar.setOrbitsEnabled(enabled);
      syncSolarControls();
      playSound("tick");
      showToast(
        enabled
          ? "Planetbaner på – alle planetene glir nå i bane rundt Solen."
          : "Planetbaner av – planetene står stille mens Jorda roterer og Månen går i bane."
      );
    };

    const setSolarPhenomena = (enabled) => {
      const phen = window.HoverSolarPhenomena;
      if (!phen || typeof phen.setEnabled !== "function") return;
      phen.setEnabled(enabled);
      syncSolarControls();
      playSound("tick");
      showToast(
        enabled
          ? "Meteorer og kometer på – følg med på himmelen i SolarSpace!"
          : "Meteorer og kometer av."
      );
    };

    const setSolarGalaxies = (enabled) => {
      const gal = window.HoverSolarGalaxies;
      if (!gal || typeof gal.setEnabled !== "function") return;
      gal.setEnabled(enabled);
      syncSolarControls();
      playSound("tick");
      showToast(
        enabled
          ? "Galakser på – hvil musepekeren over en galakse for navn og fakta."
          : "Galakser av."
      );
    };

    if (btnSolarQuizOff) btnSolarQuizOff.addEventListener("click", () => setSolarQuiz(false));
    if (btnSolarQuizOn) btnSolarQuizOn.addEventListener("click", () => setSolarQuiz(true));
    if (btnSolarFactsOn) btnSolarFactsOn.addEventListener("click", () => setSolarFacts(true));
    if (btnSolarFactsOff) btnSolarFactsOff.addEventListener("click", () => setSolarFacts(false));
    if (btnSolarOrbitsOff) btnSolarOrbitsOff.addEventListener("click", () => setSolarOrbits(false));
    if (btnSolarOrbitsOn) btnSolarOrbitsOn.addEventListener("click", () => setSolarOrbits(true));
    if (btnSolarPhenOff) btnSolarPhenOff.addEventListener("click", () => setSolarPhenomena(false));
    if (btnSolarPhenOn) btnSolarPhenOn.addEventListener("click", () => setSolarPhenomena(true));
    if (btnSolarGalOff) btnSolarGalOff.addEventListener("click", () => setSolarGalaxies(false));
    if (btnSolarGalOn) btnSolarGalOn.addEventListener("click", () => setSolarGalaxies(true));
    if (btnSolarLessons) {
      btnSolarLessons.addEventListener("click", () => {
        if (!window.HoverSolarLessons || typeof window.HoverSolarLessons.toggle !== "function") return;
        playSound("tick");
        window.HoverSolarLessons.toggle();
        btnSolarLessons.blur();
      });
    }

    // Lærerbrytere for EarthSpace
    const setEarthFacts = (enabled) => {
      const earth = window.HoverWorlds && window.HoverWorlds.earth;
      if (!earth || typeof earth.setFactsVisible !== "function") return;
      earth.setFactsVisible(enabled);
      syncEarthControls();
      playSound("tick");
      showToast(enabled ? "Faktakort i EarthSpace er på." : "Faktakort i EarthSpace er skjult.");
    };

    const earthLayerLabels = {
      interior: "Jordens indre",
      tectonics: "Platetektonikk",
      currents: "Havstrømmer",
      magnetosphere: "Magnetfelt & nordlys"
    };

    const setEarthLayer = (layerKey, enabled) => {
      const earth = window.HoverWorlds && window.HoverWorlds.earth;
      if (!earth || typeof earth.setLayerEnabled !== "function") return;
      const applied = earth.setLayerEnabled(layerKey, enabled);
      syncEarthControls();
      playSound("tick");
      const label = earthLayerLabels[layerKey] || layerKey;
      if (!applied && enabled) {
        showToast(`${label} er klargjort – 3D-laget kobles på i Trinn B (earth-layers.js).`);
      } else {
        showToast(enabled ? `${label} er slått på.` : `${label} er slått av.`);
      }
    };

    const bindPair = (offId, onId, fn) => {
      const offEl = $(offId);
      const onEl = $(onId);
      if (offEl) offEl.addEventListener("click", () => fn(false));
      if (onEl) onEl.addEventListener("click", () => fn(true));
    };

    bindPair("btn-earth-facts-off", "btn-earth-facts-on", setEarthFacts);
    bindPair("btn-earth-interior-off", "btn-earth-interior-on", (on) => setEarthLayer("interior", on));
    bindPair("btn-earth-tectonics-off", "btn-earth-tectonics-on", (on) => setEarthLayer("tectonics", on));
    bindPair("btn-earth-currents-off", "btn-earth-currents-on", (on) => setEarthLayer("currents", on));
    bindPair("btn-earth-magneto-off", "btn-earth-magneto-on", (on) => setEarthLayer("magnetosphere", on));

    $("btn-speed-normal").addEventListener("click", () => setSpeedMode("normal", false));
    $("btn-speed-hyper").addEventListener("click", () => setSpeedMode("hyper", false));
    $("btn-speed-warp").addEventListener("click", () => setSpeedMode("warp", false));

    $("btn-spacing-small").addEventListener("click", () => setWorldSpacing("small", false));
    $("btn-spacing-medium").addEventListener("click", () => setWorldSpacing("medium", false));
    $("btn-spacing-large").addEventListener("click", () => setWorldSpacing("large", false));

    const btnSolidOff = $("btn-solid-off");
    const btnSolidOn = $("btn-solid-on");
    if (btnSolidOff) btnSolidOff.addEventListener("click", () => setSolidObstacles(false, false));
    if (btnSolidOn) btnSolidOn.addEventListener("click", () => setSolidObstacles(true, false));

    const spacingSlider = $("slider-spacing");
    if (spacingSlider) {
      spacingSlider.addEventListener("input", (e) => {
        setWorldSpacingScale(parseFloat(e.target.value), true, true);
      });
      spacingSlider.addEventListener("change", (e) => {
        const val = parseFloat(e.target.value);
        setWorldSpacingScale(val, true, false);
        playSound("tick");
        showToast(`Avstand satt til ${Math.round(worldScale * 100)} % (${getSpacingDescription(worldScale).toLowerCase()}).`);
        e.target.blur();
      });
    }

    const dragLabels = ["", "Svært glatt", "Glatt", "Myk glid", "Lett glid", "Medium", "Stabil", "Stram", "Fast", "Kort brems", "Maks brems"];
    $("slider-drag").addEventListener("input", (e) => {
      dragSetting = parseInt(e.target.value, 10);
      $("val-drag").textContent = dragLabels[dragSetting] || "Medium";
    });

    $("btn-camera").addEventListener("click", toggleCamera);
    $("btn-sound").addEventListener("click", () => {
      soundOn = !soundOn;
      $("btn-sound").textContent = soundOn ? "Lyd: På" : "Lyd: Av";
      if (soundOn) playSound("tick");
    });
    $("btn-map").addEventListener("click", toggleMap);
    $("btn-reset").addEventListener("click", () => resetCraftPosition(false));

    const btnVater = $("btn-vater");
    if (btnVater) {
      btnVater.addEventListener("click", () => {
        toggleVater();
        btnVater.blur();
      });
    }

    window.addEventListener("keydown", (e) => {
      if (soundOn) initAudio();
      if (window.HoverQuiz.isModalOpen()) return;
      if (
        window.HoverSolarEarthFollow &&
        typeof window.HoverSolarEarthFollow.isDialogOpen === "function" &&
        window.HoverSolarEarthFollow.isDialogOpen()
      ) {
        return;
      }

      if (window.HoverQuiz.isQuizActive()) {
        if (window.HoverQuiz.handleKeyDown(e.code)) {
          e.preventDefault();
        }
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) {
        e.preventDefault();
      }
      keys[e.code] = true;

      if (e.code === "KeyC" && !e.repeat) toggleCamera();
      if (e.code === "KeyM" && !e.repeat) toggleMap();
      if (e.code === "KeyL" && !e.repeat) toggleVater();
      if (e.code === "KeyH" && !e.repeat && window.HoverFullscreen) {
        window.HoverFullscreen.toggle();
      }
      if (e.code === "KeyV" && !e.repeat) {
        setSteeringMode(steeringMode === "headless" ? "tilt-turn" : "headless", false);
      }
      if (e.code === "KeyF" && !e.repeat) cycleSpeedMode();
    });

    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
    });

    window.addEventListener("blur", () => {
      Object.keys(keys).forEach((k) => { keys[k] = false; });
    });

    window.addEventListener("resize", () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function toggleCamera() {
    if (window.HoverCamera && typeof window.HoverCamera.cycleMode === "function") {
      cameraMode = window.HoverCamera.cycleMode(false);
      $("btn-camera").textContent = window.HoverCamera.getModeLabel();
      return;
    }
    cameraMode = cameraMode === "chase" ? "cockpit" : "chase";
    $("btn-camera").textContent = cameraMode === "chase" ? "Kamera: Følge (C)" : "Kamera: Cockpit (C)";
    playSound("tick");
  }

  function toggleMap() {
    mapVisible = !mapVisible;
    $("hud-map").classList.toggle("hidden", !mapVisible);
    $("btn-map").textContent = mapVisible ? "Kart: På (M)" : "Kart: Av (M)";
    if (window.HoverFullscreen && typeof window.HoverFullscreen.sync === "function") {
      window.HoverFullscreen.sync();
    }
  }

  function setVaterVisible(visible, skipPersist) {
    vaterVisible = Boolean(visible);
    if (!skipPersist) {
      try {
        localStorage.setItem(VATER_STORAGE_KEY, vaterVisible ? "1" : "0");
      } catch (_) {}
    }
    const hudMb = $("hud-mb");
    if (hudMb) hudMb.classList.toggle("hidden", !vaterVisible);
    const btnVater = $("btn-vater");
    if (btnVater) btnVater.textContent = vaterVisible ? "Vater: På (L)" : "Vater: Av (L)";
    if (window.HoverFullscreen && typeof window.HoverFullscreen.sync === "function") {
      window.HoverFullscreen.sync();
    }
  }

  function toggleVater() {
    setVaterVisible(!vaterVisible, false);
  }

  /* 8b. BBC micro:bit & Web Serial-kobling */
  function initMicrobitBridge() {
    const btn = $("btn-microbit");
    const dot = $("mb-conn-dot");
    const label = $("mb-conn-label");
    const qbHint = $("qb-hint");

    if (!btn || !window.HoverMicrobit) return;

    const updateQuizHint = (connected) => {
      if (!qbHint) return;
      qbHint.innerHTML = connected
        ? "<kbd>B</kbd>/<kbd>A</kbd> velg &nbsp;•&nbsp; <kbd>A+B</kbd> bekreft"
        : "<kbd>↑</kbd>/<kbd>↓</kbd> velg &nbsp;•&nbsp; <kbd>X</kbd> bekreft";
    };

    let wasConnected = false;

    btn.addEventListener("click", () => {
      if (soundOn) initAudio();
      if (!window.HoverMicrobit.isSupported()) {
        showToast("Web Serial krever Chrome eller Edge over Live Server / localhost.");
        return;
      }
      window.HoverMicrobit.toggle();
    });

    window.HoverMicrobit.onStatus((status, info) => {
      if (dot) {
        dot.className = "mb-conn-dot" + (status === "waiting" || status === "connected" || status === "error" ? " " + status : "");
      }

      if (status === "connecting") {
        if (label) label.textContent = "Kobler til…";
      } else if (status === "waiting") {
        if (label) label.textContent = "Venter på sender…";
        if (info && info.message) showToast(info.message);
      } else if (status === "connected") {
        if (label) label.textContent = "micro:bit tilkoblet";
        updateQuizHint(true);
        if (!wasConnected) {
          wasConnected = true;
          playSound("tick");
          showToast("micro:bit tilkoblet! B = stige, A = synke, A+B = nullstill vater, Logo = kamera.");
        }
      } else if (status === "error") {
        if (label) label.textContent = "Koble til micro:bit";
        updateQuizHint(false);
        wasConnected = false;
        if (info && info.message) showToast(info.message);
      } else {
        if (label) label.textContent = "Koble til micro:bit";
        updateQuizHint(false);
        if (wasConnected) {
          wasConnected = false;
          showToast("micro:bit frakoblet – tastaturstyring er aktiv.");
        }
      }
    });

    window.HoverMicrobit.onButton((btnName) => {
      if (soundOn) initAudio();
      if (window.HoverQuiz.isModalOpen()) return;

      // Quiz aktiv: B = opp, A = ned, A+B = bekreft / lukk
      if (window.HoverQuiz.isQuizActive()) {
        if (btnName === "B") window.HoverQuiz.handleKeyDown("ArrowUp");
        else if (btnName === "A") window.HoverQuiz.handleKeyDown("ArrowDown");
        else if (btnName === "AB") window.HoverQuiz.handleKeyDown("KeyX");
        return;
      }

      // Vanlig flymodus: A+B nullstiller vateret (tare)
      if (btnName === "AB") {
        window.HoverMicrobit.tare();
        playSound("tick");
        showToast("micro:bit-vater nullstilt i nåværende vinkel.");
      }
    });
  }

  /* 9. Oppstart */
  function start() {
    initScene();
    captureBaseWorldLayout();
    initCustomWorlds();
    if (window.HoverBirds && typeof window.HoverBirds.init === "function") {
      window.HoverBirds.init({ scene, worldScale });
    }
    if (window.HoverFish && typeof window.HoverFish.init === "function") {
      window.HoverFish.init({ scene, worldScale });
    }
    if (window.HoverIslandLife && typeof window.HoverIslandLife.init === "function") {
      window.HoverIslandLife.init({
        scene,
        islands,
        defaultWorldGroup,
        defaultHemi,
        defaultSun,
        craftGlowLight
      });
    }
    if (window.HoverIslandChristmas && typeof window.HoverIslandChristmas.init === "function") {
      window.HoverIslandChristmas.init({ scene, islands });
    }
    if (window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.init === "function") {
      window.HoverSolarPhenomena.init({ scene, worldScale });
    }
    if (window.HoverSolarGalaxies && typeof window.HoverSolarGalaxies.init === "function") {
      window.HoverSolarGalaxies.init({ scene, camera, domElement: renderer.domElement });
    }
    if (window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.init === "function") {
      window.HoverSolarEarthFollow.init({
        camera,
        domElement: renderer.domElement,
        isPaused: () => window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen(),
        playSound,
        showToast
      });
    }
    if (window.HoverSolarLessons && typeof window.HoverSolarLessons.init === "function") {
      window.HoverSolarLessons.init({
        scene,
        getCraftPose: () => ({ x: craftPos.x, y: craftPos.y, z: craftPos.z, yaw: craftYaw }),
        setCraftPose: (x, y, z, yaw) => {
          if (window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.release === "function") {
            window.HoverSolarEarthFollow.release(true);
          }
          craftPos.set(x, y, z);
          prevCraftPos.copy(craftPos);
          craftVel.set(0, 0, 0);
          craftYaw = typeof yaw === "number" ? yaw : 0;
          craftYawVel = 0;
          returningToNorth = false;
          if (craftGroup) craftGroup.rotation.set(0, craftYaw, 0);
        },
        onStateChange: (isOpen, title) => {
          syncSolarControls();
          if (title) {
            showToast(`Minikurs aktiv: ${title} – svev fritt rundt 3D-modellen!`);
          } else if (!isOpen && activeWorldId === "solar") {
            showToast("Tilbake i hele SolarSpace.");
          }
        }
      });
    }
    if (window.HoverCamera && typeof window.HoverCamera.init === "function") {
      window.HoverCamera.init({
        domElement: renderer.domElement,
        isPaused: () => window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen(),
        playSound,
        showToast
      });
      $("btn-camera").textContent = window.HoverCamera.getModeLabel();
    }
    initHudMicrobit();
    bindControls();
    initMicrobitBridge();
    vaterVisible = loadSavedVaterVisible();
    if (window.HoverFullscreen && typeof window.HoverFullscreen.init === "function") {
      window.HoverFullscreen.init({
        getWorldId: () => activeWorldId,
        getMapVisible: () => mapVisible,
        getVaterVisible: () => vaterVisible,
        isModalOpen: () => window.HoverQuiz.isModalOpen(),
        isQuizActive: () => window.HoverQuiz.isQuizActive(),
        playSound,
        showToast
      });
    }
    setVaterVisible(vaterVisible, true);
    setSteeringMode("headless", true);
    setSpeedMode("normal", true);
    setWorldSpacingScale(loadSavedSpacingScale(), true, false);
    setSolidObstacles(loadSavedSolidObstacles(), true);
    setIslandLifeLevel(loadSavedIslandLife(), true);
    setTimeOfDay(loadSavedTimeOfDay(), true);

    if (window.HoverGradeMode && typeof window.HoverGradeMode.init === "function") {
      window.HoverGradeMode.init({
        getWorldId: () => activeWorldId,
        setWorld: (wId, silent) => setWorld(wId, silent),
        getIslandLife: () => islandLifeLevel,
        setIslandLife: (lvl, silent, skipPersist) => setIslandLifeLevel(lvl, silent, skipPersist),
        syncControls: () => {
          syncIslandControls();
          syncSolarControls();
          syncEarthControls();
        },
        playSound,
        showToast
      });
    }

    const initialWorld = window.HoverGradeMode && typeof window.HoverGradeMode.getInitialWorld === "function"
      ? window.HoverGradeMode.getInitialWorld()
      : "solar";
    setWorld(initialWorld, true);

    if (initialWorld === "solar") {
      showToast("SolarSpace aktiv: utforsk planetene, studer månefasene eller åpne Minikurs.");
    } else if (initialWorld === "earth") {
      showToast("EarthSpace aktiv: utforsk Jorda i nærbilde – slå på 3D-lag i menyen til venstre.");
    } else {
      showToast("Svev til et oransje fyrtårn eller gjennom en cyan ring.");
    }

    window.HoverQuiz.init({
      onQuestionsApplied(assignments) {
        quizAssignments = assignments;
        const solar = window.HoverWorlds && window.HoverWorlds.solar;
        if (solar && typeof solar.setQuizAssignments === "function") {
          solar.setQuizAssignments(assignments);
        }
        if (assignments.totalQuestions > 0 && window.HoverSolarLessons && typeof window.HoverSolarLessons.closeAll === "function") {
          window.HoverSolarLessons.closeAll();
        }
        syncSolarControls();
        if (assignments.totalQuestions > 0 && (activeWorldId === "sensory" || activeWorldId === "earth")) {
          setWorld("default", true);
        }
        resetRound();
        if (assignments.totalQuestions > 0) {
          showToast(
            activeWorldId === "solar"
              ? `${assignments.totalQuestions} spørsmål er plassert ut på himmellegemene i SolarSpace!`
              : `${assignments.totalQuestions} spørsmål er plassert ut i verdenen!`
          );
        } else {
          showToast("Spørsmål tømt – fri utforsking aktiv.");
        }
      },
      onQuizOpen() {
        Object.keys(keys).forEach((k) => { keys[k] = false; });
        playSound("tick");
      },
      onQuizClose(result) {
        if (activeWorldId === "solar") {
          const solar = window.HoverWorlds && window.HoverWorlds.solar;
          const bodyName = solar && typeof solar.completeQuizTarget === "function"
            ? solar.completeQuizTarget(result.targetType, result.targetIndex)
            : null;
          playSound(result.targetType === "beacon" ? "beacon" : "ring");
          if (bodyName) showToast(`Quiz ved ${bodyName} fullført!`);
          updateCounters();
          checkCompletion();
          return;
        }
        quizAnswered += 1;
        if (result.targetType === "beacon") completeBeacon(result.targetIndex);
        else completeRing(result.targetIndex);
      },
      onRestartRound: resetRound,
      playSound,
      showToast
    });

    updateCounters();

    let last = performance.now();
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      updatePhysics(dt);
      updateCamera(dt);
      updateObjectives(dt);
      if (window.HoverSolarLessons && typeof window.HoverSolarLessons.update === "function") {
        window.HoverSolarLessons.update(dt, {
          craftPos,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverSolarEarthFollow && typeof window.HoverSolarEarthFollow.update === "function") {
        window.HoverSolarEarthFollow.update(dt, {
          craftPos,
          craftGroup,
          craftGlowLight,
          camera,
          hoverTime,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverBirds && typeof window.HoverBirds.update === "function") {
        window.HoverBirds.update(dt, {
          worldId: activeWorldId,
          craftPos,
          craftYaw,
          hoverTime,
          soundOn,
          worldScale,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen(),
          getAudioCtx: () => (audioCtx && audioCtx.state === "running" ? audioCtx : null)
        });
      }
      if (window.HoverFish && typeof window.HoverFish.update === "function") {
        window.HoverFish.update(dt, {
          worldId: activeWorldId,
          worldScale,
          hoverTime,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverIslandLife && typeof window.HoverIslandLife.update === "function") {
        window.HoverIslandLife.update(dt, {
          worldId: activeWorldId,
          craftPos,
          hoverTime,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverIslandChristmas && typeof window.HoverIslandChristmas.update === "function") {
        window.HoverIslandChristmas.update(dt, {
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverSolarPhenomena && typeof window.HoverSolarPhenomena.update === "function") {
        window.HoverSolarPhenomena.update(dt, {
          worldScale,
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      if (window.HoverSolarGalaxies && typeof window.HoverSolarGalaxies.update === "function") {
        window.HoverSolarGalaxies.update(dt, {
          isPaused: window.HoverQuiz.isQuizActive() || window.HoverQuiz.isModalOpen()
        });
      }
      updateHudAndMap();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener("DOMContentLoaded", start);
})();