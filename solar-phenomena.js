/* HoverSpace – SolarSpace-fenomener: Kometer og meteorregn (window.HoverSolarPhenomena)
   Lettvektsmodul for skole-PC: veksler mellom kjente kometer (med hale som alltid peker
   bort fra Solen og fader mykt ut i enden) og meteorregn med diskrete, svevende navnelapper. */
(function () {
  "use strict";

  const STORAGE_KEY = "hoverspace_solar_phenomena";
  const ECLIPTIC_Y = 32;
  const PAUSE_DURATION = 4.0;      // sekunder pause mellom fenomener
  const METEOR_POOL_SIZE = 22;     // maks samtidige stjerneskudd (1 draw call)

  // Vekslende program: Komet -> Meteorregn -> Komet -> Meteorregn ...
  const EVENTS = [
    {
      kind: "comet",
      name: "Halleys komet",
      sub: "Komet • Neste: 2061",
      duration: 26,
      p0: [-340, 24, -170],
      p1: [-20, 12, 130],
      p2: [330, -16, -200],
      coreColor: 0xe0f2fe,
      ionColor: 0x38bdf8,
      dustColor: 0xfde68a,
      tailLen: 52
    },
    {
      kind: "meteor",
      name: "Perseidene",
      sub: "Meteorregn • Neste: ca. 12. aug.",
      duration: 18,
      radiant: [120, 115, -240],
      color: 0xe0f2fe,
      accent: 0x7dd3fc
    },
    {
      kind: "comet",
      name: "Hale-Bopp",
      sub: "Komet • Neste: ca. år 4385",
      duration: 28,
      p0: [350, 34, 150],
      p1: [45, 14, -145],
      p2: [-330, -14, 190],
      coreColor: 0xffffff,
      ionColor: 0x60a5fa,
      dustColor: 0xfef08a,
      tailLen: 64
    },
    {
      kind: "meteor",
      name: "Geminidene",
      sub: "Meteorregn • Neste: ca. 14. des.",
      duration: 18,
      radiant: [-180, 125, -210],
      color: 0xfef3c7,
      accent: 0xfbbf24
    },
    {
      kind: "comet",
      name: "NEOWISE",
      sub: "Komet • Neste: ca. år 8786",
      duration: 25,
      p0: [-280, -12, 260],
      p1: [110, 16, 40],
      p2: [270, 32, -290],
      coreColor: 0xfffbeb,
      ionColor: 0x93c5fd,
      dustColor: 0xfdba74,
      tailLen: 56
    },
    {
      kind: "meteor",
      name: "Leonidene",
      sub: "Meteorregn • Neste: ca. 17. nov.",
      duration: 18,
      radiant: [210, 110, 160],
      color: 0xdcfce7,
      accent: 0x6ee7b7
    }
  ];

  let initialized = false;
  let rootGroup = null;
  let activeWorldId = "default";
  let enabled = false;
  let worldScale = 1.0;

  // Sekvens-tilstand
  let eventIndex = 0;
  let phase = "pause"; // "active" | "pause"
  let timer = 0;
  let cometActive = false;
  let cometAlpha = 0;

  // Komet-objekter (gjenbrukes for alle kometer)
  let cometGroup = null;
  let cometCore = null;
  let cometGlow = null;
  let cometIonTail = null;
  let cometDustTail = null;
  let cometLabelSprite = null;

  // Meteorregn-objekter (1 LineSegments + 1 navnelapp)
  let meteorLines = null;
  let meteorPosAttr = null;
  let meteorColAttr = null;
  let meteorLabelSprite = null;
  let meteors = [];

  // Gjenbrukbare vektorer
  const sunPos = new THREE.Vector3(0, ECLIPTIC_Y, 0);
  const vP0 = new THREE.Vector3();
  const vP1 = new THREE.Vector3();
  const vP2 = new THREE.Vector3();
  const vPos = new THREE.Vector3();
  const vAwaySun = new THREE.Vector3();
  const vTailDir = new THREE.Vector3();
  const vVelDir = new THREE.Vector3();
  const vUp = new THREE.Vector3(0, 1, 0);
  const vRadiant = new THREE.Vector3();
  const vOrthoA = new THREE.Vector3();
  const vOrthoB = new THREE.Vector3();
  const qAlign = new THREE.Quaternion();

  function loadEnabled() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function saveEnabled(val) {
    try {
      localStorage.setItem(STORAGE_KEY, val ? "1" : "0");
    } catch (_) {}
  }

  function createGlowTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.28, "rgba(186, 230, 253, 0.72)");
    g.addColorStop(0.65, "rgba(56, 189, 248, 0.18)");
    g.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Myk vertikal alpha-gradient for komethalene (y=0 er enden av halen -> 0 % synlig)
  function createTailTexture() {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0.0, "rgba(255, 255, 255, 0)");
    g.addColorStop(0.18, "rgba(255, 255, 255, 0.04)");
    g.addColorStop(0.45, "rgba(255, 255, 255, 0.24)");
    g.addColorStop(0.75, "rgba(255, 255, 255, 0.72)");
    g.addColorStop(0.95, "rgba(255, 255, 255, 1)");
    g.addColorStop(1.0, "rgba(255, 255, 255, 0.85)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLabelTexture(title, subtitle) {
    const c = document.createElement("canvas");
    c.width = 576;
    c.height = 136;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);

    // Diskret mørk glassmorfisme-pille
    const padX = 24;
    const w = c.width - padX * 2;
    const h = 96;
    const y = 20;
    const r = 24;

    ctx.fillStyle = "rgba(12, 20, 38, 0.74)";
    ctx.strokeStyle = "rgba(148, 197, 255, 0.42)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(padX + r, y);
    ctx.lineTo(padX + w - r, y);
    ctx.quadraticCurveTo(padX + w, y, padX + w, y + r);
    ctx.lineTo(padX + w, y + h - r);
    ctx.quadraticCurveTo(padX + w, y + h, padX + w - r, y + h);
    ctx.lineTo(padX + r, y + h);
    ctx.quadraticCurveTo(padX, y + h, padX, y + h - r);
    ctx.lineTo(padX, y + r);
    ctx.quadraticCurveTo(padX, y, padX + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 34px Poppins, system-ui, sans-serif";
    ctx.fillText(title, c.width / 2, y + 36);

    ctx.fillStyle = "#93c5fd";
    ctx.font = "500 22px Poppins, system-ui, sans-serif";
    ctx.fillText(subtitle, c.width / 2, y + 71);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function setSpriteLabel(sprite, title, subtitle) {
    if (!sprite) return;
    if (sprite.material.map) {
      sprite.material.map.dispose();
    }
    sprite.material.map = createLabelTexture(title, subtitle);
    sprite.material.needsUpdate = true;
  }

  function buildCometRig() {
    cometGroup = new THREE.Group();
    cometGroup.visible = false;

    const coreGeo = new THREE.SphereGeometry(1.15, 16, 12);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    cometCore = new THREE.Mesh(coreGeo, coreMat);
    cometGroup.add(cometCore);

    const glowMat = new THREE.SpriteMaterial({
      map: createGlowTexture(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    cometGlow = new THREE.Sprite(glowMat);
    cometGlow.scale.set(14, 14, 1);
    cometGroup.add(cometGlow);

    const tailTex = createTailTexture();

    // Ionehale (rett og blåhvit) – fader mykt ut til 0 i enden
    const ionGeo = new THREE.CylinderGeometry(3.2, 0.2, 1, 14, 1, true);
    ionGeo.translate(0, 0.5, 0);
    const ionMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: tailTex,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    cometIonTail = new THREE.Mesh(ionGeo, ionMat);
    cometGroup.add(cometIonTail);

    // Støvhale (bredere og varmere, svakt vinklet bakover langs banen)
    const dustGeo = new THREE.CylinderGeometry(5.6, 0.35, 1, 14, 1, true);
    dustGeo.translate(0, 0.5, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      map: tailTex,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    cometDustTail = new THREE.Mesh(dustGeo, dustMat);
    cometGroup.add(cometDustTail);

    // Svevende navnelapp over kometen
    const labelMat = new THREE.SpriteMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    cometLabelSprite = new THREE.Sprite(labelMat);
    cometLabelSprite.scale.set(31, 7.3, 1);
    cometLabelSprite.position.set(0, 9.5, 0);
    cometGroup.add(cometLabelSprite);

    rootGroup.add(cometGroup);
  }

  function buildMeteorRig() {
    const positions = new Float32Array(METEOR_POOL_SIZE * 2 * 3);
    const colors = new Float32Array(METEOR_POOL_SIZE * 2 * 3);

    const geo = new THREE.BufferGeometry();
    meteorPosAttr = new THREE.BufferAttribute(positions, 3);
    meteorColAttr = new THREE.BufferAttribute(colors, 3);
    geo.setAttribute("position", meteorPosAttr);
    geo.setAttribute("color", meteorColAttr);

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    meteorLines = new THREE.LineSegments(geo, mat);
    meteorLines.frustumCulled = false;
    meteorLines.visible = false;
    rootGroup.add(meteorLines);

    const labelMat = new THREE.SpriteMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    meteorLabelSprite = new THREE.Sprite(labelMat);
    // Ca. 25 % større navnelapp for meteorskurene
    meteorLabelSprite.scale.set(58, 13.75, 1);
    meteorLabelSprite.visible = false;
    rootGroup.add(meteorLabelSprite);

    meteors = [];
    for (let i = 0; i < METEOR_POOL_SIZE; i++) {
      meteors.push({
        active: false,
        age: 0,
        life: 1,
        delay: Math.random() * 1.6,
        pos: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        speed: 140,
        length: 20
      });
    }
  }

  function spawnMeteor(m, ev) {
    const s = worldScale;
    vRadiant.set(ev.radiant[0] * s, ECLIPTIC_Y + ev.radiant[1], ev.radiant[2] * s);

    // Lag to ortogonale akser rundt retningen fra utstrålingspunktet mot sentrum
    vVelDir.copy(sunPos).sub(vRadiant).normalize();
    if (Math.abs(vVelDir.y) > 0.9) vOrthoA.set(1, 0, 0);
    else vOrthoA.set(0, 1, 0);
    vOrthoA.crossVectors(vVelDir, vOrthoA).normalize();
    vOrthoB.crossVectors(vVelDir, vOrthoA).normalize();

    const spreadA = (Math.random() - 0.5) * 260 * s;
    const spreadB = (Math.random() - 0.5) * 160 * s;
    const startDist = 20 + Math.random() * 90;

    m.pos.copy(vRadiant)
      .addScaledVector(vVelDir, startDist)
      .addScaledVector(vOrthoA, spreadA)
      .addScaledVector(vOrthoB, spreadB);

    // Retning stråler svakt utover fra radianten
    m.dir.copy(vVelDir)
      .addScaledVector(vOrthoA, (Math.random() - 0.5) * 0.22)
      .addScaledVector(vOrthoB, (Math.random() - 0.5) * 0.18)
      .normalize();

    m.speed = 155 + Math.random() * 110;
    m.length = 16 + Math.random() * 20;
    m.life = 0.75 + Math.random() * 0.85;
    m.age = 0;
    m.active = true;
  }

  function startCurrentEvent() {
    const ev = EVENTS[eventIndex % EVENTS.length];
    phase = "active";
    timer = 0;

    if (ev.kind === "comet") {
      cometGroup.visible = true;
      meteorLines.visible = false;
      meteorLabelSprite.visible = false;

      cometCore.material.color.setHex(ev.coreColor);
      cometIonTail.material.color.setHex(ev.ionColor);
      cometDustTail.material.color.setHex(ev.dustColor);
      setSpriteLabel(cometLabelSprite, ev.name, ev.sub);
    } else {
      cometActive = false;
      cometAlpha = 0;
      cometGroup.visible = false;
      meteorLines.visible = true;
      meteorLabelSprite.visible = true;

      setSpriteLabel(meteorLabelSprite, ev.name, ev.sub);
      for (let i = 0; i < meteors.length; i++) {
        meteors[i].active = false;
        meteors[i].delay = Math.random() * 2.2;
      }
    }
  }

  function hideAllVisuals() {
    cometActive = false;
    cometAlpha = 0;
    if (cometGroup) cometGroup.visible = false;
    if (meteorLines) meteorLines.visible = false;
    if (meteorLabelSprite) meteorLabelSprite.visible = false;
  }

  function updateVisibility() {
    const shouldShow = activeWorldId === "solar" && enabled;
    if (rootGroup) rootGroup.visible = shouldShow;
    if (!shouldShow) {
      hideAllVisuals();
    }
  }

  function updateComet(ev, tNorm) {
    const s = worldScale;
    vP0.set(ev.p0[0] * s, ECLIPTIC_Y + ev.p0[1], ev.p0[2] * s);
    vP1.set(ev.p1[0] * s, ECLIPTIC_Y + ev.p1[1], ev.p1[2] * s);
    vP2.set(ev.p2[0] * s, ECLIPTIC_Y + ev.p2[1], ev.p2[2] * s);

    // Kvadratisk Bézier-posisjon og tangent
    const omt = 1 - tNorm;
    vPos.set(
      omt * omt * vP0.x + 2 * omt * tNorm * vP1.x + tNorm * tNorm * vP2.x,
      omt * omt * vP0.y + 2 * omt * tNorm * vP1.y + tNorm * tNorm * vP2.y,
      omt * omt * vP0.z + 2 * omt * tNorm * vP1.z + tNorm * tNorm * vP2.z
    );

    vVelDir.set(
      2 * omt * (vP1.x - vP0.x) + 2 * tNorm * (vP2.x - vP1.x),
      2 * omt * (vP1.y - vP0.y) + 2 * tNorm * (vP2.y - vP1.y),
      2 * omt * (vP1.z - vP0.z) + 2 * tNorm * (vP2.z - vP1.z)
    ).normalize();

    cometGroup.position.copy(vPos);

    // Myk fade inn og ut ved start/slutt av passeringen
    const fadeIn = Math.min(1, tNorm / 0.12);
    const fadeOut = Math.min(1, (1 - tNorm) / 0.12);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));

    cometActive = true;
    cometAlpha = alpha;

    // Solvind: ionehalen peker alltid rett bort fra Solen
    vAwaySun.copy(vPos).sub(sunPos);
    const distToSun = Math.max(20, vAwaySun.length());
    vAwaySun.divideScalar(distToSun);

    // Halen blir lengre og sterkere jo nærmere Solen kometen er
    const sunBoost = THREE.MathUtils.clamp(220 / distToSun, 0.75, 1.85);
    const tailLen = ev.tailLen * sunBoost;

    qAlign.setFromUnitVectors(vUp, vAwaySun);
    cometIonTail.quaternion.copy(qAlign);
    cometIonTail.scale.set(1, tailLen, 1);
    cometIonTail.material.opacity = 0.56 * alpha;

    // Støvhalen peker bort fra Solen, men bøyer litt bakover langs banen
    vTailDir.copy(vAwaySun).addScaledVector(vVelDir, -0.35).normalize();
    qAlign.setFromUnitVectors(vUp, vTailDir);
    cometDustTail.quaternion.copy(qAlign);
    cometDustTail.scale.set(1, tailLen * 0.78, 1);
    cometDustTail.material.opacity = 0.38 * alpha;

    cometGlow.material.opacity = 0.92 * alpha;
    cometLabelSprite.material.opacity = 0.88 * alpha;
  }

  function updateMeteors(dt, ev, tNorm) {
    const s = worldScale;
    const fadeIn = Math.min(1, tNorm / 0.12);
    const fadeOut = Math.min(1, (1 - tNorm) / 0.15);
    const masterAlpha = Math.max(0, Math.min(fadeIn, fadeOut));

    // Plasser felles navnelapp ved utstrålingspunktet
    meteorLabelSprite.position.set(
      ev.radiant[0] * s * 0.72,
      ECLIPTIC_Y + ev.radiant[1] * 0.72,
      ev.radiant[2] * s * 0.72
    );
    meteorLabelSprite.material.opacity = 0.88 * masterAlpha;

    const headCol = new THREE.Color(ev.color);
    const tailCol = new THREE.Color(ev.accent);
    const posArr = meteorPosAttr.array;
    const colArr = meteorColAttr.array;

    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      const idx = i * 6;

      if (!m.active) {
        m.delay -= dt;
        if (m.delay <= 0 && tNorm < 0.86) {
          spawnMeteor(m, ev);
        }
      }

      if (m.active) {
        m.age += dt;
        if (m.age >= m.life) {
          m.active = false;
          m.delay = 0.15 + Math.random() * 1.1;
        } else {
          m.pos.addScaledVector(m.dir, m.speed * dt);
        }
      }

      if (m.active) {
        const lifeNorm = m.age / m.life;
        const glow = Math.sin(lifeNorm * Math.PI) * masterAlpha;

        // Hode
        posArr[idx] = m.pos.x;
        posArr[idx + 1] = m.pos.y;
        posArr[idx + 2] = m.pos.z;

        // Hale (bakover langs fartsretningen)
        posArr[idx + 3] = m.pos.x - m.dir.x * m.length;
        posArr[idx + 4] = m.pos.y - m.dir.y * m.length;
        posArr[idx + 5] = m.pos.z - m.dir.z * m.length;

        colArr[idx] = headCol.r * glow;
        colArr[idx + 1] = headCol.g * glow;
        colArr[idx + 2] = headCol.b * glow;

        colArr[idx + 3] = tailCol.r * glow * 0.12;
        colArr[idx + 4] = tailCol.g * glow * 0.12;
        colArr[idx + 5] = tailCol.b * glow * 0.12;
      } else {
        posArr[idx] = posArr[idx + 1] = posArr[idx + 2] = 0;
        posArr[idx + 3] = posArr[idx + 4] = posArr[idx + 5] = 0;
        colArr[idx] = colArr[idx + 1] = colArr[idx + 2] = 0;
        colArr[idx + 3] = colArr[idx + 4] = colArr[idx + 5] = 0;
      }
    }

    meteorPosAttr.needsUpdate = true;
    meteorColAttr.needsUpdate = true;
  }

  window.HoverSolarPhenomena = {
    init(ctx) {
      if (initialized || !ctx || !ctx.scene) return;
      initialized = true;
      enabled = loadEnabled();
      worldScale = typeof ctx.worldScale === "number" ? ctx.worldScale : 1.0;

      rootGroup = new THREE.Group();
      rootGroup.visible = false;
      buildCometRig();
      buildMeteorRig();
      ctx.scene.add(rootGroup);
    },

    setWorld(worldId) {
      activeWorldId = worldId || "default";
      updateVisibility();
      if (activeWorldId === "solar" && enabled) {
        startCurrentEvent();
      }
    },

    setSpacing(scale) {
      if (typeof scale === "number" && scale > 0) {
        worldScale = scale;
      }
    },

    isEnabled() {
      return enabled;
    },

    setEnabled(val) {
      enabled = Boolean(val);
      saveEnabled(enabled);
      updateVisibility();
      if (enabled && activeWorldId === "solar") {
        startCurrentEvent();
      }
    },

    update(dt, state) {
      if (!initialized || !enabled || activeWorldId !== "solar") return;
      if (state && state.isPaused) return;
      if (state && typeof state.worldScale === "number") {
        worldScale = state.worldScale;
      }

      if (phase === "pause") {
        timer += dt;
        if (timer >= PAUSE_DURATION) {
          startCurrentEvent();
        }
        return;
      }

      const ev = EVENTS[eventIndex % EVENTS.length];
      timer += dt;
      const tNorm = Math.min(1, timer / ev.duration);

      if (ev.kind === "comet") {
        updateComet(ev, tNorm);
      } else {
        updateMeteors(dt, ev, tNorm);
      }

      if (timer >= ev.duration) {
        hideAllVisuals();
        eventIndex = (eventIndex + 1) % EVENTS.length;
        phase = "pause";
        timer = 0;
      }
    },

    drawMinimap(ctx, map) {
      if (!initialized || !enabled || activeWorldId !== "solar" || !cometActive || cometAlpha <= 0.02) {
        return;
      }
      const { toMap } = map;
      const p = toMap(vPos.x, vPos.z);
      const sun = toMap(0, 0);

      const dx = p.mx - sun.mx;
      const dy = p.my - sun.my;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;

      const tailX = p.mx + ux * 13;
      const tailY = p.my + uy * 13;

      ctx.save();
      // Liten komethale som peker bort fra Solen på kartet
      const grad = ctx.createLinearGradient(p.mx, p.my, tailX, tailY);
      grad.addColorStop(0, `rgba(56, 189, 248, ${(0.88 * cometAlpha).toFixed(2)})`);
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.mx, p.my);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Glød og kometkjerne
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.28 * cometAlpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(240, 249, 255, ${(0.95 * cometAlpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
})();