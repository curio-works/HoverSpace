/* SensorySpace – Skumringsverden med fargeskyer, selvlysende flora, dyphav, tareskog og farge-til-lyd (Web Audio) */
(function () {
  "use strict";

  const WATER_Y = 24;
  const BASE_AIR_FOG_COLOR = new THREE.Color(0x1f2246);
  const BASE_SEA_FOG_COLOR = new THREE.Color(0x0b3a53);

  // 5 harmoniske fargesoner låst til C-lydisk skala (C, D, E, F#, G, A, H)
  const PALETTE = {
    coral:   { hex: 0xff6b6b, css: "255, 107, 107", name: "Korall",           chord: [261.63, 329.63, 392.00, 493.88], wave: "triangle" }, // Cmaj7
    amber:   { hex: 0xfbbf24, css: "251, 191, 36",  name: "Gyllen rav",       chord: [392.00, 440.00, 493.88, 587.33], wave: "sine" },     // Gadd9
    emerald: { hex: 0x34d399, css: "52, 211, 153",  name: "Smaragd",          chord: [293.66, 329.63, 369.99, 440.00], wave: "sine" },     // Dadd9
    cyan:    { hex: 0x22d3ee, css: "34, 211, 238",  name: "Elektrisk turkis", chord: [329.63, 392.00, 493.88, 739.99], wave: "sine" },     // Em9
    magenta: { hex: 0xe879f9, css: "232, 121, 249", name: "Magenta",          chord: [220.00, 261.63, 329.63, 493.88], wave: "triangle" }  // Am9
  };

  // G-dur pentatonisk skala for tareskogens «Sjøboble-marimba»
  const KELP_SCALE = [392.00, 440.00, 493.88, 587.33, 659.25, 783.99];
  const KELP_TINT_HEX = 0xbef264;

  let rootGroup = null;
  let washEl = null;
  let active = false;
  let worldScale = 1.0;
  let isUnderwater = false;
  let wasUnderwater = false;
  let activeZoneKey = "";

  // Scenelister
  const clouds = [];
  const islands = [];
  const plants = [];
  const jellies = [];
  const fishGroups = [];
  const mantas = [];
  const kelpStalks = [];
  const seaCorals = [];
  const kelpGroves = [];
  const kelpBlades = [];
  const kelpSporeData = [];
  let kelpForestMesh = null;
  let kelpSporePoints = null;
  let kelpGlobalCd = 0;
  let lastKelpNoteIdx = -1;
  let waterMesh = null;
  let airParticles = null;
  let seaParticles = null;
  let skyDome = null;

  // GPU-uniformer for bølgende tareskog
  const kelpUniforms = {
    uTime: { value: 0 },
    uWaveSpeed: { value: 1.1 },
    uWaveAmp: { value: 0.95 },
    uCraftPos: { value: new THREE.Vector3(0, 999, 0) }
  };

  // Fargeinterpolering
  const curFogColor = BASE_AIR_FOG_COLOR.clone();
  const targetFogColor = BASE_AIR_FOG_COLOR.clone();
  const curGlowColor = new THREE.Color(0x22d3ee);
  const tmpColor = new THREE.Color();
  const dummy = new THREE.Object3D();

  // Web Audio-motor
  let audioReady = false;
  let audioCtxRef = null;
  let masterGain = null;
  let underwaterFilter = null;
  let padGain = null;
  let padOscs = [];
  let padOscGains = [];
  let sfxBus = null;
  let kelpBus = null;
  let noiseBuffer = null;

  function createSoftDotTexture() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createKelpTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 128, 256);

    // Bølgete taresilhuett fra rot (y = 256) til lysende spiss (y = 6)
    ctx.beginPath();
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 = bunn, 1 = topp
      const y = 256 - t * 248;
      const taper = Math.pow(1 - t, 0.52) * (0.28 + 0.72 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5));
      const ruffle = 1 + Math.sin(t * 20) * 0.24 + Math.cos(t * 9) * 0.1;
      const halfW = Math.max(2, 38 * taper * ruffle);
      const x = 64 - halfW;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const y = 256 - t * 248;
      const taper = Math.pow(1 - t, 0.52) * (0.28 + 0.72 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5));
      const ruffle = 1 + Math.sin(t * 20 + 1.5) * 0.24 + Math.cos(t * 9 + 0.7) * 0.1;
      const halfW = Math.max(2, 38 * taper * ruffle);
      ctx.lineTo(64 + halfW, y);
    }
    ctx.closePath();

    // Vertikal glød-gradient: dyp sjøgrønn nederst -> klar, lysende gul-grønn øverst
    const grad = ctx.createLinearGradient(0, 256, 0, 8);
    grad.addColorStop(0.0, "#0f5c3e");
    grad.addColorStop(0.28, "#3f9c2f");
    grad.addColorStop(0.62, "#a3e635");
    grad.addColorStop(0.88, "#d9f99d");
    grad.addColorStop(1.0, "#f4ffb8");
    ctx.fillStyle = grad;
    ctx.fill();

    // Lysende midtnerve langs tarestengelen
    const veinGrad = ctx.createLinearGradient(0, 256, 0, 12);
    veinGrad.addColorStop(0, "rgba(163, 230, 53, 0.35)");
    veinGrad.addColorStop(0.55, "rgba(217, 249, 157, 0.75)");
    veinGrad.addColorStop(1, "rgba(255, 255, 210, 0.95)");
    ctx.strokeStyle = veinGrad;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(64, 254);
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      ctx.lineTo(64 + Math.sin(t * 10) * 3.5 * (1 - t), 254 - t * 242);
    }
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createKelpBladeGeometry() {
    // To kryssede, svakt vridde vertikale plan (X-profil, y = 0..1) i én BufferGeometry
    const segY = 10;
    const positions = [];
    const uvs = [];
    const indices = [];
    let vertOffset = 0;

    for (let p = 0; p < 2; p++) {
      const baseAngle = p * (Math.PI / 2);
      for (let iy = 0; iy <= segY; iy++) {
        const v = iy / segY;
        const twist = baseAngle + Math.sin(v * Math.PI * 1.5) * 0.25;
        const cosA = Math.cos(twist);
        const sinA = Math.sin(twist);

        // Venstre og høyre kant av bladbåndet
        positions.push(-0.5 * cosA, v, -0.5 * sinA);
        uvs.push(0, v);

        positions.push(0.5 * cosA, v, 0.5 * sinA);
        uvs.push(1, v);
      }

      for (let iy = 0; iy < segY; iy++) {
        const a = vertOffset + iy * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      vertOffset += (segY + 1) * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function ensureWashOverlay() {
    if (washEl) return washEl;
    const wrap = document.getElementById("canvas-wrap");
    if (!wrap) return null;
    washEl = document.createElement("div");
    washEl.id = "sensory-wash";
    washEl.style.position = "absolute";
    washEl.style.inset = "0";
    washEl.style.pointerEvents = "none";
    washEl.style.opacity = "0";
    washEl.style.transition = "opacity 0.25s ease";
    washEl.style.mixBlendMode = "screen";
    wrap.appendChild(washEl);
    return washEl;
  }

  /* 1. Web Audio: Farge-til-lyd, lavpassfilter under vann, drømme-ekko og kompressor */
  function ensureAudio(ctx) {
    if (!ctx) return false;
    if (audioReady && audioCtxRef === ctx) return true;

    audioCtxRef = ctx;

    // Felles sikkerhetsventil og utgang
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Dyphavsfilter (18 000 Hz over vann -> 650 Hz under vann)
    underwaterFilter = ctx.createBiquadFilter();
    underwaterFilter.type = "lowpass";
    underwaterFilter.frequency.value = 18000;
    underwaterFilter.Q.value = 0.8;

    // Lett drømme-ekko (320 ms delay + 34 % dempet feedback)
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.85;

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.32;
    const fbFilter = ctx.createBiquadFilter();
    fbFilter.type = "lowpass";
    fbFilter.frequency.value = 2200;
    const fbGain = ctx.createGain();
    fbGain.gain.value = 0.34;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.34;

    underwaterFilter.connect(dryGain);
    dryGain.connect(compressor);

    underwaterFilter.connect(delay);
    delay.connect(fbFilter);
    fbFilter.connect(fbGain);
    fbGain.connect(delay);
    fbFilter.connect(wetGain);
    wetGain.connect(compressor);

    // SFX-buss for planter, maneter og bobler
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(underwaterFilter);

    // Egen varm buss for tareskogens «Sjøboble-marimba» (forblir klar og leken under vann)
    kelpBus = ctx.createBiquadFilter();
    kelpBus.type = "lowpass";
    kelpBus.frequency.value = 1950;
    kelpBus.Q.value = 0.6;

    const kelpDry = ctx.createGain();
    kelpDry.gain.value = 0.92;
    const kelpWet = ctx.createGain();
    kelpWet.gain.value = 0.22;

    kelpBus.connect(kelpDry);
    kelpDry.connect(compressor);
    kelpBus.connect(kelpWet);
    kelpWet.connect(delay);

    // Kontinuerlig 3-stemt sky-pad (lav CPU-last)
    padGain = ctx.createGain();
    padGain.gain.value = 0.0001;
    padGain.connect(underwaterFilter);

    padOscs = [];
    padOscGains = [];
    const baseFreqs = [261.63, 329.63, 392.0];
    const oscTypes = ["triangle", "sine", "sine"];
    const detunes = [0, -5, 6];

    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = oscTypes[i];
      osc.frequency.value = baseFreqs[i];
      osc.detune.value = detunes[i];
      g.gain.value = i === 0 ? 0.055 : 0.042;
      osc.connect(g);
      g.connect(padGain);
      osc.start();
      padOscs.push(osc);
      padOscGains.push(g);
    }

    // Kort støybuffer for vannoverflate-overgang
    const bufLen = Math.floor(ctx.sampleRate * 0.3);
    noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }

    audioReady = true;
    return true;
  }

  function playPluck(freq, wave, dur, vol, panVal) {
    if (!audioReady || !audioCtxRef || !sfxBus) return;
    const now = audioCtxRef.currentTime;
    const osc = audioCtxRef.createOscillator();
    const g = audioCtxRef.createGain();
    osc.type = wave || "sine";
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol || 0.075, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.85));

    osc.connect(g);
    if (audioCtxRef.createStereoPanner && typeof panVal === "number") {
      const pan = audioCtxRef.createStereoPanner();
      pan.pan.value = Math.max(-0.85, Math.min(0.85, panVal));
      g.connect(pan);
      pan.connect(sfxBus);
    } else {
      g.connect(sfxBus);
    }

    osc.start(now);
    osc.stop(now + (dur || 0.85) + 0.04);
  }

  function playBubble(panVal) {
    if (!audioReady || !audioCtxRef || !sfxBus) return;
    const now = audioCtxRef.currentTime;
    const osc = audioCtxRef.createOscillator();
    const g = audioCtxRef.createGain();
    const startF = 280 + Math.random() * 220;
    osc.type = "sine";
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.4, now + 0.075);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(g);
    if (audioCtxRef.createStereoPanner && typeof panVal === "number") {
      const pan = audioCtxRef.createStereoPanner();
      pan.pan.value = Math.max(-0.8, Math.min(0.8, panVal));
      g.connect(pan);
      pan.connect(sfxBus);
    } else {
      g.connect(sfxBus);
    }
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /* Sjøboble-marimba: varm, spretten G-dur pentatonisk plinge-lyd for tareskogen */
  function playKelpPling(panVal, speedNorm) {
    if (!audioReady || !audioCtxRef || !kelpBus) return;
    const now = audioCtxRef.currentTime;

    // Velg leken tone i skalaen (unngå identisk tone to ganger på rad)
    let idx;
    if (lastKelpNoteIdx < 0) {
      idx = Math.floor(Math.random() * KELP_SCALE.length);
    } else {
      const hops = [-2, -1, 1, 2];
      const hop = hops[Math.floor(Math.random() * hops.length)];
      idx = Math.max(0, Math.min(KELP_SCALE.length - 1, lastKelpNoteIdx + hop));
      if (idx === lastKelpNoteIdx) idx = (idx + 1) % KELP_SCALE.length;
    }
    lastKelpNoteIdx = idx;

    const targetFreq = KELP_SCALE[idx];
    const osc = audioCtxRef.createOscillator();
    const g = audioCtxRef.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(targetFreq * 0.78, now);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 0.045);

    const peakVol = 0.075 + Math.min(1, speedNorm || 0) * 0.032;
    const decayDur = 0.24 + Math.random() * 0.05;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peakVol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + decayDur);

    osc.connect(g);
    if (audioCtxRef.createStereoPanner) {
      const pan = audioCtxRef.createStereoPanner();
      const jitter = (Math.random() * 2 - 1) * 0.22;
      const p = (typeof panVal === "number" ? panVal * 0.45 : 0) + jitter;
      pan.pan.value = Math.max(-0.55, Math.min(0.55, p));
      g.connect(pan);
      pan.connect(kelpBus);
    } else {
      g.connect(kelpBus);
    }

    osc.start(now);
    osc.stop(now + decayDur + 0.04);
  }

  function playWaterTransition(divingDown) {
    if (!audioReady || !audioCtxRef || !masterGain || !noiseBuffer) return;
    const now = audioCtxRef.currentTime;
    const src = audioCtxRef.createBufferSource();
    src.buffer = noiseBuffer;

    const filt = audioCtxRef.createBiquadFilter();
    filt.type = "bandpass";
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(divingDown ? 1400 : 420, now);
    filt.frequency.exponentialRampToValueAtTime(divingDown ? 320 : 1800, now + 0.25);

    const g = audioCtxRef.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    src.connect(filt);
    filt.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.3);

    // Et par myke overgangsbobler
    playBubble(-0.35);
    setTimeout(() => { if (active) playBubble(0.35); }, 65);
  }

  /* 2. Bygg skumringsverdenen prosedyrelt i Three.js r128 */
  function buildSkyDome() {
    const geo = new THREE.SphereGeometry(480, 24, 18);
    const pos = geo.attributes.position;
    const colors = [];

    const colZenith = new THREE.Color(0x131636);
    const colMidSky = new THREE.Color(0x3b235c);
    const colHorizon = new THREE.Color(0xd96b78);
    const colDeep = new THREE.Color(0x092438);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 480; // -1 .. 1
      if (ny >= 0.02) {
        const t = Math.min(1, ny / 0.55);
        if (t < 0.45) {
          c.copy(colHorizon).lerp(colMidSky, t / 0.45);
        } else {
          c.copy(colMidSky).lerp(colZenith, (t - 0.45) / 0.55);
        }
      } else {
        const t = Math.min(1, Math.abs(ny) / 0.35);
        c.copy(colHorizon).lerp(colDeep, t);
      }
      colors.push(c.r, c.g, c.b);
    }

    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    });
    skyDome = new THREE.Mesh(geo, mat);
    rootGroup.add(skyDome);
  }

  function buildWaterAndSeabed() {
    // Halvtransparent, glitrende vannflate på y = 24
    const waterGeo = new THREE.PlaneGeometry(920, 920, 1, 1);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x164e63,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.25,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = WATER_Y;
    rootGroup.add(waterMesh);

    // Diskret selvlysende overflaterutenett som gir dybdefølelse når man dykker
    const surfGrid = new THREE.GridHelper(520, 36, 0x38bdf8, 0x1e3a5f);
    surfGrid.position.y = WATER_Y + 0.05;
    surfGrid.material.opacity = 0.16;
    surfGrid.material.transparent = true;
    rootGroup.add(surfGrid);

    // Mørk, rolig sjøbunn på y = 0.2
    const bedGeo = new THREE.PlaneGeometry(920, 920);
    const bedMat = new THREE.MeshStandardMaterial({
      color: 0x0c2238,
      roughness: 0.92,
      metalness: 0.05
    });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = 0.2;
    rootGroup.add(bed);

    // Selvlysende korallringer og tang på bunnen
    const coralDefs = [
      { x: 0,   z: -12, r: 7.5, color: 0x22d3ee },
      { x: -46, z: -36, r: 6.5, color: 0xe879f9 },
      { x: 48,  z: -24, r: 7.0, color: 0x34d399 },
      { x: -34, z: 34,  r: 6.0, color: 0xfbbf24 },
      { x: 38,  z: 42,  r: 6.8, color: 0xff6b6b },
      { x: 4,   z: -82, r: 8.5, color: 0x22d3ee }
    ];

    const kelpStemGeo = new THREE.CylinderGeometry(0.18, 0.34, 1, 6);
    kelpStemGeo.translate(0, 0.5, 0);
    const kelpTipGeo = new THREE.OctahedronGeometry(0.55, 0);

    coralDefs.forEach((def, idx) => {
      const g = new THREE.Group();
      g.position.set(def.x, 0.4, def.z);

      const ringMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.7,
        roughness: 0.4
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(def.r, 0.45, 8, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);

      const kelpMat = new THREE.MeshStandardMaterial({
        color: 0x115e59,
        emissive: 0x0f766e,
        emissiveIntensity: 0.35,
        roughness: 0.8
      });
      const tipMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.9,
        roughness: 0.3
      });

      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + idx;
        const dist = def.r * (0.4 + (k % 2) * 0.45);
        const h = 5 + (k % 3) * 2.8;
        const stalk = new THREE.Group();
        stalk.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);

        const stem = new THREE.Mesh(kelpStemGeo, kelpMat);
        stem.scale.y = h;
        stalk.add(stem);

        const tip = new THREE.Mesh(kelpTipGeo, tipMat);
        tip.position.y = h + 0.3;
        stalk.add(tip);

        g.add(stalk);
        kelpStalks.push({ group: stalk, phase: idx * 1.4 + k * 0.9 });
      }

      rootGroup.add(g);
      seaCorals.push({ baseX: def.x, baseZ: def.z, r: def.r, group: g, color: def.color });
    });
  }

  /* Bølgende, lysende gul-grønn tareskog i de ledige havbunnsområdene (1 draw call) */
  function buildKelpForest() {
    const groveDefs = [
      { x: -8,  z: 28,  r: 10.0, maxH: 19.5 }, // Rett foran dykkestart
      { x: -24, z: -12, r: 9.5,  maxH: 18.5 },
      { x: 24,  z: 4,   r: 9.5,  maxH: 17.5 },
      { x: 18,  z: 36,  r: 8.5,  maxH: 16.5 },
      { x: -26, z: -56, r: 10.5, maxH: 20.5 },
      { x: 28,  z: -52, r: 10.0, maxH: 19.0 },
      { x: 74,  z: 2,   r: 10.0, maxH: 18.5 },
      { x: -72, z: -4,  r: 10.0, maxH: 19.5 },
      { x: -64, z: 54,  r: 9.5,  maxH: 17.5 },
      { x: 64,  z: -68, r: 10.5, maxH: 20.0 },
      { x: -42, z: -84, r: 9.5,  maxH: 18.5 },
      { x: 34,  z: -94, r: 10.0, maxH: 19.5 }
    ];

    const stalksPerGrove = 15;
    const totalStalks = groveDefs.length * stalksPerGrove;

    // Deterministisk pseudo-tilfeldig generator for jevn, organisk spredning
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    groveDefs.forEach((def, gIdx) => {
      const grove = {
        baseX: def.x,
        baseZ: def.z,
        x: def.x,
        z: def.z,
        r: def.r,
        maxH: def.maxH,
        cooldown: 0
      };
      kelpGroves.push(grove);

      for (let s = 0; s < stalksPerGrove; s++) {
        // Fyllotaksis-lignende spredning med lett støy for naturlig klynge
        const ang = s * 2.39996 + gIdx * 1.1 + (rand() - 0.5) * 0.45;
        const radFrac = Math.sqrt((s + 0.4) / stalksPerGrove);
        const dist = radFrac * def.r * (0.82 + rand() * 0.25);
        const localX = Math.cos(ang) * dist;
        const localZ = Math.sin(ang) * dist;

        // Høyere i midten av klyngen, lavere ytterst langs kanten
        const centerBoost = 1 - radFrac * 0.35;
        const height = Math.min(WATER_Y - 2.6, (9.5 + rand() * (def.maxH - 9.5)) * centerBoost);
        const width = 1.65 + rand() * 1.35;
        const rotY = rand() * Math.PI * 2;

        kelpBlades.push({
          groveIndex: gIdx,
          localX,
          localZ,
          height,
          width,
          rotY
        });
      }
    });

    const bladeGeo = createKelpBladeGeometry();
    const kelpTex = createKelpTexture();
    const bladeMat = new THREE.MeshBasicMaterial({
      map: kelpTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      fog: true
    });

    // GPU vertex-shader for myk S-kurve-bølging og bortbøyning rundt farkosten
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = kelpUniforms.uTime;
      shader.uniforms.uWaveSpeed = kelpUniforms.uWaveSpeed;
      shader.uniforms.uWaveAmp = kelpUniforms.uWaveAmp;
      shader.uniforms.uCraftPos = kelpUniforms.uCraftPos;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime;
          uniform float uWaveSpeed;
          uniform float uWaveAmp;
          uniform vec3 uCraftPos;
          varying float vCraftGlow;`
        )
        .replace(
          "#include <project_vertex>",
          `vec4 mvPosition = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          float h = clamp( position.y, 0.0, 1.0 );
          float bend = h * h;
          vec3 baseWorld = vec3( 0.0 );
          #ifdef USE_INSTANCING
            baseWorld = instanceMatrix[3].xyz;
          #endif
          float phase = baseWorld.x * 0.11 + baseWorld.z * 0.09;
          float swayX = sin( uTime * uWaveSpeed + phase + h * 2.4 ) * uWaveAmp
                      + sin( uTime * (uWaveSpeed * 1.85) + phase * 1.7 + h * 4.1 ) * (uWaveAmp * 0.28);
          float swayZ = cos( uTime * (uWaveSpeed * 0.85) + phase * 1.3 + h * 2.1 ) * (uWaveAmp * 0.78);
          mvPosition.x += swayX * bend;
          mvPosition.z += swayZ * bend;

          vCraftGlow = 0.0;
          vec3 toCraft = mvPosition.xyz - uCraftPos;
          float distSq = dot( toCraft, toCraft );
          float pushR = 8.5;
          if ( distSq < pushR * pushR ) {
            float dist = sqrt( max( distSq, 0.0001 ) );
            float tNear = 1.0 - dist / pushR;
            vCraftGlow = tNear * tNear * (0.35 + 0.65 * h);
            float push = tNear * tNear * 3.0 * bend;
            float hLen = length( toCraft.xz );
            vec2 horiz = hLen > 0.001 ? (toCraft.xz / hLen) : vec2(1.0, 0.0);
            mvPosition.x += horiz.x * push;
            mvPosition.z += horiz.y * push;
          }

          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vCraftGlow;`
        )
        .replace(
          "#include <fog_fragment>",
          `gl_FragColor.rgb += vec3(0.32, 0.44, 0.05) * vCraftGlow;
          #include <fog_fragment>`
        );
    };

    kelpForestMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, totalStalks);
    kelpForestMesh.frustumCulled = false;
    rootGroup.add(kelpForestMesh);

    // 60 stigende, selvlysende gul-grønne sporer rundt tareklyngene
    const sporeCount = 60;
    const sporePos = new Float32Array(sporeCount * 3);
    for (let i = 0; i < sporeCount; i++) {
      const gIdx = i % kelpGroves.length;
      const g = kelpGroves[gIdx];
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * g.r * 1.1;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const y = 1.5 + rand() * (g.maxH - 1.5);
      kelpSporeData.push({
        groveIndex: gIdx,
        ox,
        oz,
        y,
        speed: 0.45 + rand() * 0.55,
        phase: rand() * Math.PI * 2
      });
      sporePos[i * 3] = g.x + ox;
      sporePos[i * 3 + 1] = y;
      sporePos[i * 3 + 2] = g.z + oz;
    }

    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute("position", new THREE.BufferAttribute(sporePos, 3));
    kelpSporePoints = new THREE.Points(sporeGeo, new THREE.PointsMaterial({
      size: 1.35,
      color: 0xd9f99d,
      map: createSoftDotTexture(),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    kelpSporePoints.frustumCulled = false;
    rootGroup.add(kelpSporePoints);

    updateKelpForestMatrices();
  }

  function updateKelpForestMatrices() {
    if (!kelpForestMesh) return;
    for (let i = 0; i < kelpBlades.length; i++) {
      const b = kelpBlades[i];
      const g = kelpGroves[b.groveIndex];
      dummy.position.set(g.x + b.localX, 0.2, g.z + b.localZ);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.width, b.height, b.width);
      dummy.updateMatrix();
      kelpForestMesh.setMatrixAt(i, dummy.matrix);
    }
    kelpForestMesh.instanceMatrix.needsUpdate = true;
  }

  function buildColorClouds() {
    const defs = [
      { x: 0,    y: 35, z: 10,   r: 14, zone: "cyan" },
      { x: -42,  y: 41, z: -18,  r: 16, zone: "magenta" },
      { x: 46,   y: 38, z: -14,  r: 15, zone: "coral" },
      { x: -16,  y: 47, z: -64,  r: 17, zone: "amber" },
      { x: 52,   y: 44, z: -72,  r: 15, zone: "emerald" },
      { x: -74,  y: 36, z: 22,   r: 14, zone: "emerald" },
      { x: 68,   y: 34, z: 32,   r: 15, zone: "magenta" },
      { x: -8,   y: 52, z: -112, r: 18, zone: "cyan" }
    ];

    const sphereGeo = new THREE.IcosahedronGeometry(1, 2);

    defs.forEach((def, idx) => {
      const pal = PALETTE[def.zone];
      const g = new THREE.Group();
      g.position.set(def.x, def.y, def.z);

      // Kjerne med additiv glød
      const coreMat = new THREE.MeshBasicMaterial({
        color: pal.hex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const core = new THREE.Mesh(sphereGeo, coreMat);
      core.scale.set(def.r * 0.65, def.r * 0.45, def.r * 0.65);
      g.add(core);

      // 3 myke, overlappende fargelober ("blobs")
      const lobes = [];
      for (let l = 0; l < 3; l++) {
        const ang = (l / 3) * Math.PI * 2 + idx * 0.8;
        const lobeMat = new THREE.MeshBasicMaterial({
          color: pal.hex,
          transparent: true,
          opacity: 0.19,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const lobe = new THREE.Mesh(sphereGeo, lobeMat);
        lobe.position.set(
          Math.cos(ang) * def.r * 0.42,
          (l - 1) * def.r * 0.14,
          Math.sin(ang) * def.r * 0.42
        );
        const s = def.r * (0.55 + (l % 2) * 0.16);
        lobe.scale.set(s, s * 0.68, s);
        g.add(lobe);
        lobes.push(lobe);
      }

      rootGroup.add(g);
      clouds.push({
        baseX: def.x,
        baseZ: def.z,
        x: def.x,
        y: def.y,
        z: def.z,
        r: def.r,
        zone: def.zone,
        pal,
        group: g,
        core,
        lobes,
        phase: idx * 1.15
      });
    });
  }

  /* 5 prosedyrele selvlysende planter */
  function createBellShroom(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 1.1, z);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b2448, roughness: 0.8 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.0, 6), stemMat);
    stem.position.y = 1.5;
    stem.rotation.z = 0.08;
    g.add(stem);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xff6b6b,
      emissive: 0xff5a5f,
      emissiveIntensity: 0.85,
      roughness: 0.3
    });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat);
    cap.position.set(-0.1, 2.7, 0);
    g.add(cap);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.45, 14), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.1, 2.65, 0);
    g.add(ring);

    return {
      type: "shroom",
      zone: "coral",
      group: g,
      cap,
      capMat,
      cooldown: 0,
      energy: 0
    };
  }

  function createHelixSpire(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 1.1, z);

    const rodMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.9,
      roughness: 0.25
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.4, 6), rodMat);
    rod.position.y = 2.7;
    g.add(rod);

    const ringList = [];
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      roughness: 0.25
    });

    for (let i = 0; i < 5; i++) {
      const r = 1.5 - i * 0.22;
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 6, 16), ringMat);
      torus.position.y = 1.0 + i * 0.95;
      torus.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.25 : -0.25);
      g.add(torus);
      ringList.push(torus);
    }

    return {
      type: "spiral",
      zone: "emerald",
      group: g,
      ringList,
      mat: ringMat,
      cooldown: 0,
      energy: 0
    };
  }

  function createLanternReed(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 1.1, z);

    const stalkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 4.2, 5), stalkMat);
    stalk.position.y = 2.1;
    stalk.rotation.z = -0.14;
    g.add(stalk);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.0,
      roughness: 0.2
    });
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), bulbMat);
    bulb.position.set(0.32, 4.2, 0);
    g.add(bulb);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), haloMat);
    halo.position.copy(bulb.position);
    g.add(halo);

    return {
      type: "lantern",
      zone: "amber",
      group: g,
      bulb,
      halo,
      haloMat,
      cooldown: 0,
      energy: 0
    };
  }

  function createPrismFlower(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 1.2, z);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.0,
      roughness: 0.2
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), coreMat);
    core.position.y = 0.7;
    g.add(core);

    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 0.8,
      roughness: 0.3
    });
    const petalGeo = new THREE.OctahedronGeometry(0.9, 0);
    petalGeo.scale(0.55, 1.4, 0.25);
    petalGeo.translate(0, 1.0, 0);

    const petals = [];
    for (let i = 0; i < 6; i++) {
      const pivot = new THREE.Group();
      pivot.position.y = 0.5;
      pivot.rotation.y = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.x = 0.42; // halvveis lukket i hvile
      pivot.add(petal);
      g.add(pivot);
      petals.push(petal);
    }

    return {
      type: "flower",
      zone: "magenta",
      group: g,
      petals,
      mat: petalMat,
      cooldown: 0,
      energy: 0
    };
  }

  function createResonanceArch(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 1.1, z);

    const archMats = [];
    const radii = [4.4, 3.4, 2.4];
    radii.forEach((r, i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: i === 1 ? 0x67e8f9 : 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.75,
        roughness: 0.25
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 8, 22, Math.PI), mat);
      g.add(mesh);
      archMats.push(mat);
    });

    return {
      type: "arch",
      zone: "cyan",
      group: g,
      archMats,
      cooldown: 0,
      energy: 0
    };
  }

  function buildSensoryIslands() {
    const defs = [
      { x: 0,    y: 31, z: -26, r: 14, theme: "arch" },
      { x: -64,  y: 34, z: -38, r: 13, theme: "shroom" },
      { x: 66,   y: 36, z: -34, r: 13, theme: "spiral" },
      { x: 4,    y: 42, z: -96, r: 15, theme: "flower" },
      { x: -52,  y: 30, z: 32,  r: 12, theme: "lantern" },
      { x: 56,   y: 32, z: 26,  r: 12, theme: "shroom" },
      { x: -86,  y: 40, z: -92, r: 13, theme: "spiral" }
    ];

    const topMat = new THREE.MeshStandardMaterial({ color: 0x262344, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1b1933, roughness: 0.92, flatShading: true });

    defs.forEach((def) => {
      const g = new THREE.Group();
      g.position.set(def.x, def.y, def.z);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r * 0.92, 2.2, 12), topMat);
      g.add(top);

      const rock = new THREE.Mesh(new THREE.ConeGeometry(def.r * 0.9, def.r * 0.85, 8), rockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -1.1 - def.r * 0.425;
      g.add(rock);

      // Plasser hovedplante + støtteplanter på hver øy
      const islandPlants = [];
      const addPlant = (p) => {
        p.island = null; // settes under
        g.add(p.group);
        islandPlants.push(p);
        plants.push(p);
      };

      if (def.theme === "arch") {
        addPlant(createResonanceArch(0, 0));
        addPlant(createLanternReed(-5.5, 3.2));
        addPlant(createLanternReed(5.5, -2.8));
      } else if (def.theme === "shroom") {
        addPlant(createBellShroom(0, 0));
        addPlant(createBellShroom(-4.8, 3.4));
        addPlant(createLanternReed(4.6, -2.5));
      } else if (def.theme === "spiral") {
        addPlant(createHelixSpire(0, 0));
        addPlant(createPrismFlower(-4.6, 3.0));
        addPlant(createLanternReed(4.8, 2.5));
      } else if (def.theme === "flower") {
        addPlant(createPrismFlower(0, 0));
        addPlant(createResonanceArch(0, -4.5));
        addPlant(createBellShroom(-5.5, 3.5));
        addPlant(createHelixSpire(5.5, 3.0));
      } else {
        addPlant(createLanternReed(0, 0));
        addPlant(createLanternReed(-4.2, 2.6));
        addPlant(createPrismFlower(4.2, -2.4));
      }

      const islObj = {
        baseX: def.x,
        baseZ: def.z,
        x: def.x,
        y: def.y,
        z: def.z,
        r: def.r,
        theme: def.theme,
        group: g,
        awakened: 0
      };
      islandPlants.forEach((p) => { p.island = islObj; });

      rootGroup.add(g);
      islands.push(islObj);
    });
  }

  /* 3 ufarlige sjøvesener under y = 24 */
  function buildJellies() {
    const defs = [
      { x: -16, y: 12, z: 8,   scale: 1.15, color: 0xe879f9 },
      { x: 24,  y: 14, z: -18, scale: 1.0,  color: 0xff6b6b },
      { x: -38, y: 11, z: -42, scale: 1.25, color: 0x22d3ee },
      { x: 36,  y: 13, z: 24,  scale: 1.05, color: 0xc084fc },
      { x: 4,   y: 10, z: -64, scale: 1.3,  color: 0xe879f9 }
    ];

    const domeGeo = new THREE.SphereGeometry(2.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const coreGeo = new THREE.SphereGeometry(1.05, 10, 8);
    const tentGeo = new THREE.CylinderGeometry(0.06, 0.03, 5.2, 5);
    tentGeo.translate(0, -2.6, 0);

    defs.forEach((def, idx) => {
      const g = new THREE.Group();
      g.position.set(def.x, def.y, def.z);
      g.scale.setScalar(def.scale);

      const domeMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.58,
        roughness: 0.2,
        side: THREE.DoubleSide
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      g.add(dome);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.8;
      g.add(core);

      const tentMat = new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.65
      });
      const tentacles = [];
      for (let t = 0; t < 5; t++) {
        const ang = (t / 5) * Math.PI * 2;
        const tent = new THREE.Mesh(tentGeo, tentMat);
        tent.position.set(Math.cos(ang) * 1.1, 0.2, Math.sin(ang) * 1.1);
        g.add(tent);
        tentacles.push(tent);
      }

      rootGroup.add(g);
      jellies.push({
        baseX: def.x,
        baseZ: def.z,
        baseY: def.y,
        x: def.x,
        y: def.y,
        z: def.z,
        scale: def.scale,
        color: def.color,
        group: g,
        dome,
        tentacles,
        phase: idx * 1.35,
        lastPulseCycle: -1
      });
    });
  }

  function buildFishSchools() {
    // 2 fargegrupper x 20 fisk = 40 fisk i bare 4 draw calls (InstancedMesh)
    const bodyGeo = new THREE.OctahedronGeometry(0.45, 0);
    bodyGeo.scale(0.65, 0.75, 2.2);
    const tailGeo = new THREE.ConeGeometry(0.36, 0.85, 3);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.translate(0, 0, -1.15);

    const schoolDefs = [
      { color: 0xff8a3d, emissive: 0xff6b2b, centers: [{ x: -12, y: 15, z: -22 }, { x: 34, y: 11, z: 8 }] },
      { color: 0x38e8ff, emissive: 0x06b6d4, centers: [{ x: 18, y: 16, z: -44 }, { x: -34, y: 14, z: 18 }] }
    ];

    schoolDefs.forEach((sDef, sIdx) => {
      const count = 20;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: sDef.color,
        emissive: sDef.emissive,
        emissiveIntensity: 0.9,
        roughness: 0.3
      });
      const tailMat = new THREE.MeshBasicMaterial({
        color: sDef.color,
        transparent: true,
        opacity: 0.85
      });

      const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
      const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, count);
      bodyMesh.frustumCulled = false;
      tailMesh.frustumCulled = false;
      rootGroup.add(bodyMesh);
      rootGroup.add(tailMesh);

      const members = [];
      for (let i = 0; i < count; i++) {
        const center = sDef.centers[i % sDef.centers.length];
        members.push({
          baseCenterX: center.x,
          baseCenterZ: center.z,
          centerY: center.y + ((i % 5) - 2) * 1.1,
          phase: i * 0.65 + sIdx * 2.1,
          radius: 7 + (i % 4) * 2.6,
          speed: 0.55 + (i % 3) * 0.14,
          scatterX: 0,
          scatterZ: 0,
          bubbleCd: 0
        });
      }

      fishGroups.push({ bodyMesh, tailMesh, members });
    });
  }

  function buildMantas() {
    const defs = [
      { baseX: -6,  baseZ: -28, y: 9.5,  orbitR: 32, speed: 0.22, phase: 0 },
      { baseX: 16,  baseZ: 12,  y: 12.5, orbitR: 26, speed: -0.18, phase: 2.5 }
    ];

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      emissive: 0x312e81,
      emissiveIntensity: 0.55,
      roughness: 0.4
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      side: THREE.DoubleSide
    });

    const wingGeo = new THREE.ConeGeometry(2.6, 4.2, 3);
    wingGeo.scale(1.0, 1.0, 0.14);

    defs.forEach((def) => {
      const g = new THREE.Group();

      const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), bodyMat);
      body.scale.set(1.2, 0.32, 2.3);
      g.add(body);

      // Venstre og høyre vinge i egne ledd
      const leftPivot = new THREE.Group();
      leftPivot.position.set(-1.0, 0, 0.2);
      const leftWing = new THREE.Mesh(wingGeo, wingMat);
      leftWing.rotation.z = Math.PI / 2;
      leftWing.position.x = -1.9;
      leftPivot.add(leftWing);
      g.add(leftPivot);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(1.0, 0, 0.2);
      const rightWing = new THREE.Mesh(wingGeo, wingMat);
      rightWing.rotation.z = -Math.PI / 2;
      rightWing.position.x = 1.9;
      rightPivot.add(rightWing);
      g.add(rightPivot);

      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.03, 5.2, 5), wingMat);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -4.2;
      g.add(tail);

      rootGroup.add(g);
      mantas.push({
        ...def,
        group: g,
        leftPivot,
        rightPivot
      });
    });
  }

  function buildParticles() {
    const tex = createSoftDotTexture();

    // Lysende pollen i lufta (over y = 24)
    const airCount = 160;
    const airPos = new Float32Array(airCount * 3);
    const airCol = new Float32Array(airCount * 3);
    const keys = Object.keys(PALETTE);
    for (let i = 0; i < airCount; i++) {
      airPos[i * 3]     = (Math.random() - 0.5) * 260;
      airPos[i * 3 + 1] = WATER_Y + 2 + Math.random() * 40;
      airPos[i * 3 + 2] = (Math.random() - 0.5) * 260;
      tmpColor.setHex(PALETTE[keys[i % keys.length]].hex);
      airCol[i * 3]     = tmpColor.r;
      airCol[i * 3 + 1] = tmpColor.g;
      airCol[i * 3 + 2] = tmpColor.b;
    }
    const airGeo = new THREE.BufferGeometry();
    airGeo.setAttribute("position", new THREE.BufferAttribute(airPos, 3));
    airGeo.setAttribute("color", new THREE.BufferAttribute(airCol, 3));
    airParticles = new THREE.Points(airGeo, new THREE.PointsMaterial({
      size: 1.5,
      map: tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    rootGroup.add(airParticles);

    // Marin snø under vann (under y = 24)
    const seaCount = 140;
    const seaPos = new Float32Array(seaCount * 3);
    for (let i = 0; i < seaCount; i++) {
      seaPos[i * 3]     = (Math.random() - 0.5) * 220;
      seaPos[i * 3 + 1] = 1.5 + Math.random() * (WATER_Y - 2.5);
      seaPos[i * 3 + 2] = (Math.random() - 0.5) * 220;
    }
    const seaGeo = new THREE.BufferGeometry();
    seaGeo.setAttribute("position", new THREE.BufferAttribute(seaPos, 3));
    seaParticles = new THREE.Points(seaGeo, new THREE.PointsMaterial({
      size: 1.15,
      color: 0x7dd3fc,
      map: tex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    rootGroup.add(seaParticles);
  }

  /* 3. Offentlig verdens-kontrakt (window.HoverWorlds.sensory) */
  const SensoryWorld = {
    id: "sensory",
    name: "SensorySpace",

    init(ctx) {
      rootGroup = new THREE.Group();
      rootGroup.visible = false;
      ctx.scene.add(rootGroup);

      buildSkyDome();
      buildWaterAndSeabed();
      buildKelpForest();
      buildColorClouds();
      buildSensoryIslands();
      buildJellies();
      buildFishSchools();
      buildMantas();
      buildParticles();
      ensureWashOverlay();
    },

    getStartPos(scale) {
      const s = scale || worldScale || 1.0;
      return new THREE.Vector3(0, 34, 54 * s);
    },

    getSolidIslands() {
      return islands;
    },

    setSpacing(scale) {
      worldScale = scale || 1.0;

      clouds.forEach((c) => {
        c.x = c.baseX * worldScale;
        c.z = c.baseZ * worldScale;
        c.group.position.x = c.x;
        c.group.position.z = c.z;
      });

      islands.forEach((isl) => {
        isl.x = isl.baseX * worldScale;
        isl.z = isl.baseZ * worldScale;
        isl.group.position.x = isl.x;
        isl.group.position.z = isl.z;
      });

      jellies.forEach((j) => {
        j.x = j.baseX * worldScale;
        j.z = j.baseZ * worldScale;
        j.group.position.x = j.x;
        j.group.position.z = j.z;
      });

      seaCorals.forEach((sc) => {
        sc.group.position.x = sc.baseX * worldScale;
        sc.group.position.z = sc.baseZ * worldScale;
      });

      kelpGroves.forEach((kg) => {
        kg.x = kg.baseX * worldScale;
        kg.z = kg.baseZ * worldScale;
      });
      updateKelpForestMatrices();
    },

    enter(ctx) {
      active = true;
      isUnderwater = false;
      wasUnderwater = false;
      activeZoneKey = "";
      kelpGlobalCd = 0;
      rootGroup.visible = true;

      curFogColor.copy(BASE_AIR_FOG_COLOR);
      ctx.scene.background = curFogColor.clone();
      ctx.scene.fog = new THREE.FogExp2(curFogColor.getHex(), 0.0046);

      if (ctx.defaultHemi) ctx.defaultHemi.intensity = 0.55;
      if (ctx.defaultSun) ctx.defaultSun.intensity = 0.45;
      if (ctx.craftGlowLight) {
        ctx.craftGlowLight.intensity = 1.6;
        ctx.craftGlowLight.color.setHex(0x22d3ee);
      }
      if (washEl) washEl.style.opacity = "0";
    },

    leave(ctx) {
      active = false;
      rootGroup.visible = false;
      if (washEl) washEl.style.opacity = "0";
      if (ctx && ctx.craftGlowLight) ctx.craftGlowLight.intensity = 0;

      if (audioReady && audioCtxRef && masterGain) {
        const now = audioCtxRef.currentTime;
        masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
        if (padGain) padGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
    },

    update(dt, state) {
      if (!active) return null;

      const t = state.hoverTime;
      const craftPos = state.craftPos;
      const audioCtx = state.soundOn ? state.getAudioCtx() : null;
      const canPlayAudio = Boolean(state.soundOn && audioCtx && ensureAudio(audioCtx));

      // Demping hvis lyd er av eller modal/quiz er åpen
      if (audioReady && audioCtxRef && masterGain) {
        const now = audioCtxRef.currentTime;
        const targetMaster = canPlayAudio && !state.isPaused ? 0.85 : 0.0001;
        masterGain.gain.setTargetAtTime(targetMaster, now, 0.12);
      }

      // 1. Sjekk over/under vannflaten (y = 24)
      isUnderwater = craftPos.y < WATER_Y;
      if (isUnderwater !== wasUnderwater) {
        wasUnderwater = isUnderwater;
        if (canPlayAudio) playWaterTransition(isUnderwater);
        if (state.showToast) {
          state.showToast(
            isUnderwater
              ? "Under vannflaten – bølgende tareskog, dyphavslyd og sjøvesener."
              : "Oppe i skumringen – fly gjennom fargeskyene og over lysøyene."
          );
        }
      }

      if (audioReady && audioCtxRef && underwaterFilter) {
        const targetCut = isUnderwater ? 650 : 18000;
        underwaterFilter.frequency.setTargetAtTime(targetCut, audioCtxRef.currentTime, 0.14);
      }

      // 2. Fargeskyer / blobs + dominant fargeblanding og kontinuerlig pad-akkord
      let bestWeight = 0;
      let bestCloud = null;
      let totalTintR = 0, totalTintG = 0, totalTintB = 0, totalWeight = 0;

      clouds.forEach((c) => {
        const pulse = 1 + Math.sin(t * 1.1 + c.phase) * 0.08;
        c.group.position.y = c.y + Math.sin(t * 0.7 + c.phase) * 1.1;
        c.core.scale.set(c.r * 0.65 * pulse, c.r * 0.45 * pulse, c.r * 0.65 * pulse);
        c.group.rotation.y += dt * 0.08;

        const dist = Math.hypot(craftPos.x - c.x, (craftPos.y - c.group.position.y) * 1.25, craftPos.z - c.z);
        const reach = c.r * 1.65;
        if (dist < reach) {
          const w = Math.pow(1 - dist / reach, 1.4);
          tmpColor.setHex(c.pal.hex);
          totalTintR += tmpColor.r * w;
          totalTintG += tmpColor.g * w;
          totalTintB += tmpColor.b * w;
          totalWeight += w;
          if (w > bestWeight) {
            bestWeight = w;
            bestCloud = c;
          }
        }
      });

      // 3. Oppdater 5 prosedyrele planter på øyene + melodiske drypp
      const speedHoriz = Math.hypot(state.craftVel.x, state.craftVel.z);
      const speed3D = Math.hypot(state.craftVel.x, state.craftVel.y, state.craftVel.z);
      const speedNorm = Math.min(1, speedHoriz / 28);

      plants.forEach((p, idx) => {
        const isl = p.island;
        const wx = isl.x + p.group.position.x;
        const wy = isl.y + p.group.position.y;
        const wz = isl.z + p.group.position.z;
        const dist = Math.hypot(craftPos.x - wx, (craftPos.y - wy) * 0.9, craftPos.z - wz);
        const near = dist < 17 ? (1 - dist / 17) : 0;

        p.energy = THREE.MathUtils.lerp(p.energy, near, 1 - Math.exp(-5 * dt));
        if (p.cooldown > 0) p.cooldown -= dt;

        // Visuell animasjon per plantetype
        if (p.type === "shroom") {
          const s = 1 + Math.sin(t * 2.2 + idx) * 0.04 + p.energy * 0.22;
          p.cap.scale.set(s, 1 + p.energy * 0.14, s);
          p.capMat.emissiveIntensity = 0.7 + p.energy * 1.1;
        } else if (p.type === "spiral") {
          const spin = (0.4 + p.energy * 2.6) * dt;
          p.ringList.forEach((r, ri) => {
            r.rotation.z += ri % 2 === 0 ? spin : -spin;
          });
          p.mat.emissiveIntensity = 0.7 + p.energy * 1.0;
        } else if (p.type === "lantern") {
          p.group.rotation.z = Math.sin(t * 1.5 + idx) * 0.07;
          p.bulb.position.y = 4.2 + p.energy * 0.7;
          p.halo.position.y = p.bulb.position.y;
          p.halo.scale.setScalar(1 + p.energy * 0.55);
          p.haloMat.opacity = 0.22 + p.energy * 0.35;
        } else if (p.type === "flower") {
          const openAngle = 0.42 + p.energy * 0.85;
          p.petals.forEach((pt) => {
            pt.rotation.x = THREE.MathUtils.lerp(pt.rotation.x, openAngle, 1 - Math.exp(-6 * dt));
          });
          p.mat.emissiveIntensity = 0.7 + p.energy * 1.0;
        } else if (p.type === "arch") {
          p.archMats.forEach((m, ai) => {
            const wave = 0.5 + 0.5 * Math.sin(t * (2.2 + p.energy * 4) - ai * 1.1);
            m.emissiveIntensity = 0.55 + wave * (0.4 + p.energy * 0.9);
          });
        }

        // Spill melodisk drypp når man glir nær en plante
        if (near > 0.28 && p.cooldown <= 0 && !isUnderwater) {
          p.cooldown = 1.45;
          if (canPlayAudio) {
            const pal = PALETTE[p.zone];
            const note = pal.chord[idx % pal.chord.length];
            const oct = craftPos.y > 40 ? 2 : 1;
            const pan = Math.max(-0.8, Math.min(0.8, (wx - craftPos.x) / 14));
            playPluck(note * oct, pal.wave, 0.75 + speedNorm * 0.35, 0.06 + near * 0.04, pan);
          }
          // Legg til plantefargen i farkostgløden
          tmpColor.setHex(PALETTE[p.zone].hex);
          totalTintR += tmpColor.r * near * 0.5;
          totalTintG += tmpColor.g * near * 0.5;
          totalTintB += tmpColor.b * near * 0.5;
          totalWeight += near * 0.5;
        }
      });

      // 4. Oppdater sjøvesener (Klokke-maneter, Lys-stimfisk, Manta-svevere, korall-tang og tareskog)
      jellies.forEach((j) => {
        const cyc = t * 1.45 + j.phase;
        const beat = Math.sin(cyc);
        j.y = j.baseY + Math.sin(t * 0.6 + j.phase) * 2.2;
        j.group.position.y = j.y;
        j.dome.scale.set(1 + beat * 0.15, 1 - beat * 0.14, 1 + beat * 0.15);
        j.tentacles.forEach((tent, ti) => {
          tent.rotation.z = Math.sin(t * 1.8 + j.phase + ti) * 0.14;
        });

        const dist = Math.hypot(craftPos.x - j.x, craftPos.y - j.y, craftPos.z - j.z);
        if (dist < 24 && isUnderwater) {
          const proximity = 1 - dist / 24;
          tmpColor.setHex(j.color);
          totalTintR += tmpColor.r * proximity * 0.85;
          totalTintG += tmpColor.g * proximity * 0.85;
          totalTintB += tmpColor.b * proximity * 0.85;
          totalWeight += proximity * 0.85;

          const cycleIdx = Math.floor(cyc / (Math.PI * 2));
          if (cycleIdx !== j.lastPulseCycle && beat > 0.7) {
            j.lastPulseCycle = cycleIdx;
            if (canPlayAudio) {
              const bassFreq = 98 + (j.phase % 3) * 18;
              playPluck(bassFreq, "sine", 1.1, 0.05 + proximity * 0.06, 0);
              if (dist < 11) {
                playPluck(329.63, "triangle", 0.9, 0.045, 0);
              }
            }
          }
        }
      });

      fishGroups.forEach((fg) => {
        fg.members.forEach((m, i) => {
          if (m.bubbleCd > 0) m.bubbleCd -= dt;
          const a = t * m.speed + m.phase;
          const cx = m.baseCenterX * worldScale;
          const cz = m.baseCenterZ * worldScale;
          const r = m.radius * Math.max(0.7, worldScale);

          let fx = cx + Math.sin(a) * r + m.scatterX;
          let fy = m.centerY + Math.sin(a * 1.7) * 1.4;
          let fz = cz + Math.sin(a * 2) * r * 0.55 + m.scatterZ;

          // Vik mykt unna farkosten + små boble-lyder
          const dx = fx - craftPos.x;
          const dy = fy - craftPos.y;
          const dz = fz - craftPos.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < 10 && dist > 0.1) {
            const push = (10 - dist) * 1.8 * dt;
            m.scatterX += (dx / dist) * push;
            m.scatterZ += (dz / dist) * push;
            if (m.bubbleCd <= 0 && isUnderwater && canPlayAudio && i % 3 === 0) {
              m.bubbleCd = 1.6;
              playBubble(Math.max(-0.8, Math.min(0.8, dx / 10)));
            }
          }
          m.scatterX *= Math.exp(-1.4 * dt);
          m.scatterZ *= Math.exp(-1.4 * dt);

          const vx = Math.cos(a) * r * m.speed;
          const vz = Math.cos(a * 2) * r * 1.1 * m.speed;
          const yaw = Math.atan2(vx, vz);

          dummy.position.set(fx, fy, fz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          fg.bodyMesh.setMatrixAt(i, dummy.matrix);

          dummy.rotation.set(0, yaw + Math.sin(t * 11 + m.phase) * 0.28, 0);
          dummy.updateMatrix();
          fg.tailMesh.setMatrixAt(i, dummy.matrix);
        });
        fg.bodyMesh.instanceMatrix.needsUpdate = true;
        fg.tailMesh.instanceMatrix.needsUpdate = true;
      });

      mantas.forEach((m) => {
        const a = t * m.speed + m.phase;
        const r = m.orbitR * Math.max(0.75, worldScale);
        const mx = m.baseX * worldScale + Math.cos(a) * r;
        const mz = m.baseZ * worldScale + Math.sin(a) * r;
        const my = m.y + Math.sin(t * 0.9 + m.phase) * 1.2;

        m.group.position.set(mx, my, mz);
        const tangentX = -Math.sin(a) * m.speed;
        const tangentZ = Math.cos(a) * m.speed;
        m.group.rotation.y = Math.atan2(tangentX, tangentZ);

        const flap = Math.sin(t * 2.1 + m.phase) * 0.32;
        m.leftPivot.rotation.z = flap;
        m.rightPivot.rotation.z = -flap;
      });

      kelpStalks.forEach((k) => {
        k.group.rotation.z = Math.sin(t * 1.2 + k.phase) * 0.14;
      });

      // Oppdater bølgende gul-grønn tareskog (GPU-uniformer, stigende sporer og Sjøboble-marimba)
      kelpUniforms.uTime.value = t;
      kelpUniforms.uCraftPos.value.copy(craftPos);

      if (kelpGlobalCd > 0) kelpGlobalCd -= dt;
      let inKelpForest = false;

      for (let i = 0; i < kelpGroves.length; i++) {
        const kg = kelpGroves[i];
        if (kg.cooldown > 0) kg.cooldown -= dt;

        if (isUnderwater && craftPos.y < kg.maxH + 1.8) {
          const dx = craftPos.x - kg.x;
          const dz = craftPos.z - kg.z;
          const distXZ = Math.hypot(dx, dz);
          const triggerR = kg.r + 2.2;

          if (distXZ < triggerR) {
            inKelpForest = true;
            const prox = 1 - distXZ / triggerR;
            tmpColor.setHex(KELP_TINT_HEX);
            totalTintR += tmpColor.r * prox * 0.9;
            totalTintG += tmpColor.g * prox * 0.9;
            totalTintB += tmpColor.b * prox * 0.9;
            totalWeight += prox * 0.9;

            // Spill Sjøboble-marimba bare når farkosten glir gjennom tareskogen
            if (speed3D > 0.75 && kg.cooldown <= 0 && kelpGlobalCd <= 0 && canPlayAudio && !state.isPaused) {
              const sNorm = Math.min(1, speed3D / 22);
              const pan = Math.max(-0.8, Math.min(0.8, -dx / triggerR));
              playKelpPling(pan, sNorm);
              kg.cooldown = 0.38 - sNorm * 0.18;
              kelpGlobalCd = 0.15;
            }
          }
        }
      }

      if (kelpSporePoints) {
        const posAttr = kelpSporePoints.geometry.attributes.position;
        for (let i = 0; i < kelpSporeData.length; i++) {
          const sp = kelpSporeData[i];
          const g = kelpGroves[sp.groveIndex];
          sp.y += sp.speed * dt;
          if (sp.y > g.maxH + 1.5) sp.y = 1.0;
          const driftX = Math.sin(t * 0.9 + sp.phase) * 0.9;
          const driftZ = Math.cos(t * 0.8 + sp.phase) * 0.9;
          posAttr.setXYZ(i, g.x + sp.ox + driftX, sp.y, g.z + sp.oz + driftZ);
        }
        posAttr.needsUpdate = true;
      }

      if (airParticles) airParticles.rotation.y = t * 0.012;
      if (seaParticles) seaParticles.rotation.y = -t * 0.018;
      if (waterMesh) {
        waterMesh.position.y = WATER_Y + Math.sin(t * 1.2) * 0.16;
      }

      // 5. Oppdater sky-pad akkord og volum
      if (audioReady && audioCtxRef && padGain && padOscs.length === 3) {
        const now = audioCtxRef.currentTime;
        if (bestCloud && bestWeight > 0.04) {
          const octMult = craftPos.y > 46 ? 1.5 : 1.0;
          const chord = bestCloud.pal.chord;
          padOscs[0].frequency.setTargetAtTime(chord[0] * 0.5 * octMult, now, 0.18);
          padOscs[1].frequency.setTargetAtTime(chord[1] * octMult, now, 0.18);
          padOscs[2].frequency.setTargetAtTime(chord[2] * octMult, now, 0.18);
          const vol = Math.min(0.9, 0.12 + bestWeight * 0.85);
          padGain.gain.setTargetAtTime(vol, now, 0.16);
          activeZoneKey = bestCloud.zone;
        } else {
          // Svak, rolig ambient grunntone under vann eller i åpen himmel
          const idleVol = isUnderwater ? 0.14 : 0.04;
          padGain.gain.setTargetAtTime(idleVol, now, 0.35);
          activeZoneKey = "";
        }
      }

      // 6. Bland 3D-tåke, farkost-glød og myk fargevask i skjermen
      targetFogColor.copy(isUnderwater ? BASE_SEA_FOG_COLOR : BASE_AIR_FOG_COLOR);
      if (totalWeight > 0.01) {
        const wClamped = Math.min(0.68, totalWeight * 0.58);
        tmpColor.setRGB(
          totalTintR / totalWeight,
          totalTintG / totalWeight,
          totalTintB / totalWeight
        );
        targetFogColor.lerp(tmpColor, wClamped);
        curGlowColor.lerp(tmpColor, 1 - Math.exp(-6 * dt));
      } else {
        curGlowColor.lerp(isUnderwater ? new THREE.Color(0x22d3ee) : new THREE.Color(0xa78bfa), 1 - Math.exp(-3 * dt));
      }

      curFogColor.lerp(targetFogColor, 1 - Math.exp(-3.8 * dt));
      state.scene.fog.color.copy(curFogColor);
      state.scene.background.copy(curFogColor);

      const targetDensity = isUnderwater ? 0.0095 : (0.0044 + bestWeight * 0.0085);
      state.scene.fog.density = THREE.MathUtils.lerp(state.scene.fog.density, targetDensity, 1 - Math.exp(-4 * dt));

      if (washEl) {
        if (bestCloud && bestWeight > 0.15 && !isUnderwater) {
          washEl.style.background = `radial-gradient(circle at 50% 50%, rgba(${bestCloud.pal.css}, 0.16) 0%, rgba(${bestCloud.pal.css}, 0.42) 100%)`;
          washEl.style.opacity = String(Math.min(0.85, bestWeight * 0.95));
        } else if (isUnderwater) {
          washEl.style.background = inKelpForest
            ? "radial-gradient(circle at 50% 50%, rgba(190, 242, 100, 0.09) 0%, rgba(20, 118, 92, 0.30) 100%)"
            : "radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.06) 0%, rgba(14, 116, 144, 0.28) 100%)";
          washEl.style.opacity = "0.72";
        } else {
          washEl.style.opacity = "0";
        }
      }

      return {
        dragMult: isUnderwater ? 1.55 : 1.0,
        tintHex: curGlowColor.getHex(),
        glowIntensity: isUnderwater ? 2.2 : (1.5 + bestWeight * 1.4),
        zoneLabel: activeZoneKey ? PALETTE[activeZoneKey].name : (inKelpForest ? "Tareskog" : (isUnderwater ? "Dyphav" : "Blåtime"))
      };
    },

    drawMinimap(ctx, h) {
      // Tegn fargeskyer som myke glødesirkler
      clouds.forEach((c) => {
        const { mx, my } = h.toMap(c.x, c.z);
        ctx.fillStyle = `rgba(${c.pal.css}, 0.28)`;
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(5, c.r * h.scale * 1.15), 0, Math.PI * 2);
        ctx.fill();
      });

      // Tegn gul-grønne tareskogklynger på havbunnen
      kelpGroves.forEach((kg) => {
        const { mx, my } = h.toMap(kg.x, kg.z);
        ctx.fillStyle = "rgba(190, 242, 100, 0.32)";
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(3.2, kg.r * h.scale * 0.95), 0, Math.PI * 2);
        ctx.fill();
      });

      // Tegn lysøyer
      islands.forEach((isl) => {
        const { mx, my } = h.toMap(isl.x, isl.z);
        ctx.fillStyle = "rgba(129, 140, 248, 0.72)";
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(3.8, isl.r * h.scale), 0, Math.PI * 2);
        ctx.fill();
      });

      // Tegn manet-soner under vann
      jellies.forEach((j) => {
        const { mx, my } = h.toMap(j.x, j.z);
        ctx.strokeStyle = "rgba(232, 121, 249, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Vannflate-markør på høydelinjen (y = 24 m)
      const waterNorm = WATER_Y / h.maxAlt;
      const waterLineY = h.barTop + h.barH * (1 - waterNorm);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(h.barX - 4, waterLineY);
      ctx.lineTo(h.barX + 4, waterLineY);
      ctx.stroke();
    }
  };

  window.HoverWorlds = window.HoverWorlds || {};
  window.HoverWorlds.sensory = SensoryWorld;
})();