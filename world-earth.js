/* HoverSpace – EarthSpace (window.HoverWorlds.earth)
   Jorden i nærbilde: flat skandinavisk atlas-klode (2048×1024) tegnet én gang
   fra lokale Natural Earth 110m-vektorer (earth-map-data.js) med ren
   MeshLambertMaterial uten bumpMap/specularMap, myke skybånd, sømløs
   atmosfæreglød, mørkt faktakort med «Lukk ✕»-knapp og kroker til earth-layers.js. */
(function () {
  "use strict";

  window.HoverWorlds = window.HoverWorlds || {};

  const EARTH_RADIUS = 22;
  const EARTH_Y = 33;
  const EARTH_TILT_DEG = 23.4;
  const STAR_COUNT = 1500;
  const FACTS_STORAGE_KEY = "hoverspace_earth_facts";

  const EARTH_FACTS = {
    name: "Jorda",
    badge: "Den blå planeten",
    dotColor: "#38bdf8",
    facts: [
      "Rundt 71 % av jordoverflaten er dekket av flytende hav.",
      "Atmosfæren og magnetfeltet beskytter livet mot farlig stråling fra rommet.",
      "Aksehellingen på 23,4° gir oss skiftende årstider, mens rotasjonen gir dag og natt."
    ]
  };

  // Tilstand
  let initialized = false;
  let active = false;
  let worldScale = 1.0;
  let showFacts = true;

  const layersState = {
    interior: false,
    tectonics: false,
    currents: false,
    magnetosphere: false
  };

  // Sceneobjekter
  let rootGroup = null;
  let globeGroup = null;
  let tiltGroup = null;
  let spinGroup = null;
  let surfaceMesh = null;
  let cloudMesh = null;
  let atmoMesh = null;
  let innerRimMesh = null;
  let sunDirLight = null;
  let ambientLight = null;
  let sunSprite = null;

  let todayTexture = null;
  const extraSurfaceMaterials = [];

  const SUN_DIR = new THREE.Vector3(0.76, 0.24, 0.60).normalize();
  const EARTH_CENTER = new THREE.Vector3(0, EARTH_Y, 0);

  // Faktakort-DOM og «Lukk ✕»-tilstand
  let factCardEl = null;
  let lastCardSignature = "";
  let hoverOverride = null;
  let dismissedDefault = false;
  let dismissedOverrideKey = "";

  const tmpRel = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();
  const invTiltQuat = new THREE.Quaternion();

  /* -------------------------------------------------------------
     Hjelpere for lagring, deterministisk støy og Canvas-teksturer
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

  function finishTexture(canvas, aniso) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (typeof aniso === "number" && aniso > 1) {
      tex.anisotropy = aniso;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function lonLatToXY(lon, lat, w, h) {
    return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
  }

  function traceFlatRing(ctx, ring, w, h) {
    if (!ring || ring.length < 6) return;
    for (let i = 0; i < ring.length; i += 2) {
      const x = ((ring[i] + 180) / 360) * w;
      const y = ((90 - ring[i + 1]) / 180) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /* -------------------------------------------------------------
     Flat skandinavisk atlas-tekstur (2048×1024) fra Natural Earth 110m
     ------------------------------------------------------------- */
  function createFlatAtlasTexture() {
    const w = 2048;
    const h = 1024;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");

    const mapData = window.HoverEarthMapData;
    const landPolys = mapData && Array.isArray(mapData.land) ? mapData.land : [];
    const lakeRings = mapData && Array.isArray(mapData.lakes) ? mapData.lakes : [];

    // 1. Rolig, matt skandinavisk havblå med svak gradering mot polene
    const ocean = ctx.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0.0, "#245075");
    ocean.addColorStop(0.18, "#295b84");
    ocean.addColorStop(0.5, "#2f6792");
    ocean.addColorStop(0.82, "#295b84");
    ocean.addColorStop(1.0, "#245075");
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, w, h);

    if (landPolys.length > 0) {
      // 2. Myk, lys turkis kystsokkel langs kontinentene (to stille lag)
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let p = 0; p < landPolys.length; p++) {
        traceFlatRing(ctx, landPolys[p][0], w, h);
      }
      ctx.strokeStyle = "rgba(104, 188, 204, 0.22)";
      ctx.lineWidth = 26;
      ctx.stroke();

      ctx.strokeStyle = "rgba(134, 210, 218, 0.34)";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();

      // 3. Fylt landgrunn (salviegrønn) + flate, dempede biomefarger klippet i land
      ctx.save();
      ctx.beginPath();
      for (let p = 0; p < landPolys.length; p++) {
        const poly = landPolys[p];
        for (let r = 0; r < poly.length; r++) {
          traceFlatRing(ctx, poly[r], w, h);
        }
      }
      ctx.fillStyle = "#83a17a";
      ctx.fill("evenodd");
      ctx.clip("evenodd");

      const paintBiome = (lon, lat, rx, ry, innerCol) => {
        const xy = lonLatToXY(lon, lat, w, h);
        const drawAt = (ox) => {
          ctx.save();
          ctx.translate(xy[0] + ox, xy[1]);
          ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
          g.addColorStop(0, innerCol);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        drawAt(0);
        if (xy[0] < rx) drawAt(w);
        if (xy[0] > w - rx) drawAt(-w);
      };

      // Dempede skogsoner (boreal barskog & tropisk regnskog)
      paintBiome(16, 63, 105, 48, "rgba(96, 134, 100, 0.78)");     // Skandinavia
      paintBiome(94, 61, 290, 62, "rgba(98, 132, 98, 0.74)");      // Sibir
      paintBiome(-100, 56, 195, 58, "rgba(98, 134, 100, 0.74)");   // Canada
      paintBiome(-61, -5, 145, 82, "rgba(82, 126, 86, 0.82)");     // Amazonas
      paintBiome(20, 0, 108, 66, "rgba(86, 128, 88, 0.78)");       // Kongo
      paintBiome(114, 0, 140, 60, "rgba(84, 126, 88, 0.78)");      // Sørøst-Asia

      // Lysegrønn steppe og savanne
      paintBiome(-96, 40, 118, 56, "rgba(164, 180, 124, 0.65)");   // Nord-Amerikas prærie
      paintBiome(-61, -30, 82, 74, "rgba(162, 178, 124, 0.68)");   // Pampas
      paintBiome(26, -12, 96, 62, "rgba(166, 178, 120, 0.66)");    // Øst-/Sør-Afrika
      paintBiome(64, 48, 145, 46, "rgba(166, 178, 124, 0.62)");    // Sentral-Asia steppe

      // Varm sand-/okerfarget ørken (Sahara, Arabia, Gobi, Vest-USA, Kalahari, Outback)
      paintBiome(12, 23, 215, 76, "rgba(218, 194, 144, 0.92)");    // Sahara
      paintBiome(45, 24, 108, 60, "rgba(220, 196, 146, 0.90)");    // Arabia
      paintBiome(62, 36, 125, 48, "rgba(208, 184, 138, 0.76)");    // Iran / Sentral-Asia
      paintBiome(98, 42, 128, 46, "rgba(208, 186, 142, 0.74)");    // Gobi / Tibet
      paintBiome(-111, 33, 88, 52, "rgba(208, 178, 132, 0.76)");   // Vest-USA / Mexico
      paintBiome(20, -25, 68, 46, "rgba(210, 184, 136, 0.76)");    // Kalahari / Namib
      paintBiome(-69, -23, 42, 74, "rgba(202, 176, 134, 0.68)");   // Atacama / Andes
      paintBiome(133, -25, 136, 58, "rgba(208, 154, 108, 0.88)");  // Australia Outback

      // Ren off-white pol-is på Grønland, høy-Arktis og Antarktis
      paintBiome(-42, 73, 150, 92, "rgba(238, 243, 247, 0.96)");   // Grønland
      paintBiome(18, 79, 55, 28, "rgba(238, 243, 247, 0.92)");     // Svalbard

      const arcticGrad = ctx.createLinearGradient(0, 0, 0, h * 0.13);
      arcticGrad.addColorStop(0.0, "rgba(238, 243, 247, 0.95)");
      arcticGrad.addColorStop(0.65, "rgba(238, 243, 247, 0.70)");
      arcticGrad.addColorStop(1.0, "rgba(238, 243, 247, 0.0)");
      ctx.fillStyle = arcticGrad;
      ctx.fillRect(0, 0, w, h * 0.13);

      const antarcticGrad = ctx.createLinearGradient(0, h * 0.80, 0, h);
      antarcticGrad.addColorStop(0.0, "rgba(238, 243, 247, 0.0)");
      antarcticGrad.addColorStop(0.28, "rgba(238, 243, 247, 0.94)");
      antarcticGrad.addColorStop(1.0, "rgba(241, 245, 249, 1.0)");
      ctx.fillStyle = antarcticGrad;
      ctx.fillRect(0, h * 0.80, w, h * 0.20);

      ctx.restore();

      // 4. Store innsjøer fra Natural Earth 110m
      if (lakeRings.length > 0) {
        ctx.save();
        ctx.beginPath();
        for (let l = 0; l < lakeRings.length; l++) {
          traceFlatRing(ctx, lakeRings[l], w, h);
        }
        ctx.fillStyle = "#367099";
        ctx.fill();
        ctx.strokeStyle = "rgba(134, 210, 218, 0.30)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Skarp, diskret atlas-kystlinje
      ctx.save();
      ctx.beginPath();
      for (let p = 0; p < landPolys.length; p++) {
        const poly = landPolys[p];
        for (let r = 0; r < poly.length; r++) {
          traceFlatRing(ctx, poly[r], w, h);
        }
      }
      ctx.strokeStyle = "rgba(32, 62, 76, 0.28)";
      ctx.lineWidth = 1.35;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    } else {
      console.warn("EarthSpace: window.HoverEarthMapData mangler – sjekk at earth-map-data.js ligger i samme mappe som index.html.");
    }

    // 6. Svært diskret pol-sjøis helt ved nordpolspissen (skjuler polpunktet rent)
    const northCap = ctx.createLinearGradient(0, 0, 0, 34);
    northCap.addColorStop(0.0, "rgba(236, 242, 247, 0.92)");
    northCap.addColorStop(0.55, "rgba(236, 242, 247, 0.45)");
    northCap.addColorStop(1.0, "rgba(236, 242, 247, 0.0)");
    ctx.fillStyle = northCap;
    ctx.fillRect(0, 0, w, 34);

    return finishTexture(c, 4);
  }

  /* -------------------------------------------------------------
     Myke, uttonede skybånd (kystlinjene skinner klart gjennom)
     ------------------------------------------------------------- */
  function createCloudTexture() {
    const w = 1024;
    const h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d");
    const rng = makeRng(9091);

    ctx.clearRect(0, 0, w, h);

    const drawSoftPuff = (x, y, rx, ry, rot, alpha) => {
      const renderAt = (ox) => {
        ctx.save();
        ctx.translate(x + ox, y);
        ctx.rotate(rot);
        ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
        g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(244, 248, 252, ${(alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      renderAt(0);
      if (x < rx) renderAt(w);
      if (x > w - rx) renderAt(-w);
    };

    for (let i = 0; i < 48; i++) {
      const cx = rng() * w;
      const cy = 56 + rng() * (h - 112);
      const rx = 34 + rng() * 68;
      const ry = 7 + rng() * 13;
      const rot = (rng() - 0.5) * 0.2;
      const alpha = 0.14 + rng() * 0.16;

      drawSoftPuff(cx, cy, rx, ry, rot, alpha);
      drawSoftPuff(cx + rx * 0.34, cy - ry * 0.22, rx * 0.62, ry * 0.78, rot, alpha * 0.72);
      drawSoftPuff(cx - rx * 0.28, cy + ry * 0.18, rx * 0.54, ry * 0.72, rot, alpha * 0.62);
    }

    return finishTexture(c, 2);
  }

  function createSunDiscTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0.0, "rgba(255, 252, 230, 1.0)");
    g.addColorStop(0.24, "rgba(255, 224, 130, 0.90)");
    g.addColorStop(0.55, "rgba(251, 191, 36, 0.22)");
    g.addColorStop(1.0, "rgba(251, 191, 36, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return finishTexture(c, 1);
  }

  /* -------------------------------------------------------------
     Sømløs atmosfæreglød langs klodekanten (ingen mørk ramme)
     ------------------------------------------------------------- */
  function createOuterAtmosphereMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x7dd3fc) }
      },
      vertexShader: [
        "varying vec3 vNormal;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
        "  vNormal = normalize(normalMatrix * normal);",
        "  vViewDir = normalize(-mvPosition.xyz);",
        "  gl_Position = projectionMatrix * mvPosition;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColor;",
        "varying vec3 vNormal;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  float rim = clamp(dot(-vNormal, vViewDir) * 2.15, 0.0, 1.0);",
        "  float intensity = pow(rim, 2.5) * 0.72;",
        "  gl_FragColor = vec4(uColor, intensity);",
        "}"
      ].join("\n"),
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
  }

  function createInnerRimMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x93c5fd) }
      },
      vertexShader: [
        "varying vec3 vNormal;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
        "  vNormal = normalize(normalMatrix * normal);",
        "  vViewDir = normalize(-mvPosition.xyz);",
        "  gl_Position = projectionMatrix * mvPosition;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColor;",
        "varying vec3 vNormal;",
        "varying vec3 vViewDir;",
        "void main() {",
        "  float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 3.6);",
        "  gl_FragColor = vec4(uColor, fresnel * 0.24);",
        "}"
      ].join("\n"),
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
  }

  /* -------------------------------------------------------------
     Synkronisering av overflatemateriale (til evt. 3/4-snittkule i Trinn B)
     ------------------------------------------------------------- */
  function registerSurfaceMaterial(mat) {
    if (!mat) return;
    if (extraSurfaceMaterials.indexOf(mat) === -1) {
      extraSurfaceMaterials.push(mat);
    }
    mat.map = todayTexture;
    mat.needsUpdate = true;
  }

  /* -------------------------------------------------------------
     Bygg 3D-scene for EarthSpace
     ------------------------------------------------------------- */
  function buildStarfield() {
    const rng = makeRng(4411);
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
      const rProj = Math.sqrt(Math.max(0, 1 - u * u));
      const dist = 540 + rng() * 340;

      positions[i * 3] = dist * rProj * Math.cos(theta);
      positions[i * 3 + 1] = EARTH_Y + dist * u;
      positions[i * 3 + 2] = dist * rProj * Math.sin(theta);

      const c = palette[Math.floor(rng() * palette.length)];
      const dim = 0.55 + rng() * 0.45;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.2,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });

    rootGroup.add(new THREE.Points(geo, mat));
  }

  function buildGlobeAndLights() {
    // Mykt retningsbestemt sollys + behagelig omgivelseslys for ren dag/natt-overgang
    sunDirLight = new THREE.DirectionalLight(0xfff9ee, 1.15);
    sunDirLight.position.copy(SUN_DIR).multiplyScalar(220).add(EARTH_CENTER);
    rootGroup.add(sunDirLight);

    ambientLight = new THREE.AmbientLight(0x3a547a, 0.48);
    rootGroup.add(ambientLight);

    const sunMat = new THREE.SpriteMaterial({
      map: createSunDiscTexture(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    sunSprite = new THREE.Sprite(sunMat);
    sunSprite.position.copy(SUN_DIR).multiplyScalar(440).add(EARTH_CENTER);
    sunSprite.scale.set(56, 56, 1);
    rootGroup.add(sunSprite);

    globeGroup = new THREE.Group();
    globeGroup.position.copy(EARTH_CENTER);

    tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = THREE.MathUtils.degToRad(EARTH_TILT_DEG);
    invTiltQuat.setFromEuler(tiltGroup.rotation).invert();
    globeGroup.add(tiltGroup);

    spinGroup = new THREE.Group();
    spinGroup.rotation.y = -Math.PI * 0.55;
    tiltGroup.add(spinGroup);

    todayTexture = createFlatAtlasTexture();

    // Ren MeshLambertMaterial uten bumpMap og uten specularMap (0 artefakter, 60 FPS)
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 44);
    const earthMat = new THREE.MeshLambertMaterial({
      map: todayTexture
    });
    surfaceMesh = new THREE.Mesh(earthGeo, earthMat);
    spinGroup.add(surfaceMesh);

    const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 48, 32);
    const cloudMat = new THREE.MeshLambertMaterial({
      map: createCloudTexture(),
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    spinGroup.add(cloudMesh);

    // Myk indre kantdis + tynn ytre himmelblå atmosfæreglød helt inntil kloden
    const innerRimGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.008, 44, 30);
    innerRimMesh = new THREE.Mesh(innerRimGeo, createInnerRimMaterial());
    tiltGroup.add(innerRimMesh);

    const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.065, 44, 30);
    atmoMesh = new THREE.Mesh(atmoGeo, createOuterAtmosphereMaterial());
    tiltGroup.add(atmoMesh);

    rootGroup.add(globeGroup);
  }

  /* -------------------------------------------------------------
     Sanntidsposisjon over kloden (breddegrad, klimasone og dag/natt)
     ------------------------------------------------------------- */
  function computeSubCraftTelemetry(craftPos) {
    tmpRel.subVectors(craftPos, EARTH_CENTER);
    const dist = tmpRel.length();
    if (dist < 0.001) {
      return { zone: "Jordens indre", latText: "0°", lightText: "Sentrum" };
    }
    tmpRel.divideScalar(dist);

    const sunDot = tmpRel.dot(SUN_DIR);
    let lightText = "Skumringssone";
    if (sunDot > 0.1) lightText = "Dagside";
    else if (sunDot < -0.1) lightText = "Nattside";

    tmpLocal.copy(tmpRel).applyQuaternion(invTiltQuat);
    const latDeg = Math.round(Math.asin(Math.max(-1, Math.min(1, tmpLocal.y))) * (180 / Math.PI));
    const absLat = Math.abs(latDeg);
    const hemi = latDeg > 2 ? "N" : (latDeg < -2 ? "S" : "");
    const latText = hemi ? `${absLat}° ${hemi}` : "0° Ekvator";

    let zone = "Tropisk sone";
    if (absLat >= 66) zone = latDeg >= 0 ? "Arktis (nordpolsone)" : "Antarktis (sørpolsone)";
    else if (absLat >= 24) zone = latDeg >= 0 ? "Nordlig temperert sone" : "Sørlig temperert sone";

    return { zone, latText, lightText };
  }

  /* -------------------------------------------------------------
     Selvforsynt glassmorfisme-faktakort med «Lukk ✕»-knapp
     ------------------------------------------------------------- */
  function getOverrideKey(ov) {
    return ov ? `${ov.title || ""}|${ov.badge || ""}` : "";
  }

  function ensureFactCardDom() {
    if (factCardEl) return;

    const style = document.createElement("style");
    style.id = "earth-fact-styles";
    style.textContent = `
      #earth-fact-card {
        position: fixed;
        left: 50%;
        bottom: 22px;
        transform: translateX(-50%) translateY(10px);
        z-index: 25;
        width: min(468px, calc(100vw - 32px));
        padding: 14px 18px 15px;
        border-radius: 16px;
        background: rgba(12, 20, 38, 0.80);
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
      #earth-fact-card.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
        pointer-events: auto;
      }
      #earth-fact-card[data-card-moved="1"],
      #earth-fact-card.is-dragging {
        transition: opacity 0.28s ease;
      }
      .ef-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .ef-title-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
      }
      .ef-head-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .ef-dot {
        width: 11px;
        height: 11px;
        border-radius: 50%;
        box-shadow: 0 0 10px currentColor;
        flex-shrink: 0;
      }
      .ef-name {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: #ffffff;
      }
      .ef-type {
        font-size: 11px;
        font-weight: 500;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(125, 211, 252, 0.28);
        color: #bae6fd;
        white-space: nowrap;
      }
      .ef-close-btn {
        pointer-events: auto;
        cursor: pointer;
        border: 1px solid rgba(148, 197, 255, 0.26);
        background: rgba(15, 23, 42, 0.55);
        color: #cbd5e1;
        font-family: inherit;
        font-size: 11px;
        font-weight: 500;
        line-height: 1;
        padding: 5px 8px;
        border-radius: 999px;
        white-space: nowrap;
        transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
      }
      .ef-close-btn:hover {
        background: rgba(56, 189, 248, 0.22);
        border-color: rgba(125, 211, 252, 0.52);
        color: #ffffff;
      }
      .ef-list {
        margin: 0;
        padding-left: 16px;
        font-size: 12.5px;
        line-height: 1.48;
        color: #e2e8f0;
      }
      .ef-list li {
        margin-bottom: 3px;
      }
      .ef-list li:last-child {
        margin-bottom: 0;
      }
      .ef-meta-row {
        margin-top: 10px;
        padding-top: 9px;
        border-top: 1px solid rgba(148, 197, 255, 0.2);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 11.5px;
        color: #cbd5e1;
      }
      .ef-meta-strong {
        color: #ffffff;
        font-weight: 600;
      }
      .ef-meta-label {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #93c5fd;
        font-weight: 600;
        display: block;
      }
      .ef-stats-grid {
        margin-top: 10px;
        padding-top: 9px;
        border-top: 1px solid rgba(148, 197, 255, 0.2);
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .ef-stat-box {
        background: rgba(15, 23, 42, 0.55);
        border: 1px solid rgba(148, 197, 255, 0.18);
        border-radius: 10px;
        padding: 6px 8px;
      }
      .ef-stat-val {
        font-size: 12px;
        font-weight: 600;
        color: #ffffff;
        display: block;
        margin-top: 1px;
      }
    `;
    document.head.appendChild(style);

    factCardEl = document.createElement("aside");
    factCardEl.id = "earth-fact-card";
    factCardEl.setAttribute("aria-live", "polite");
    factCardEl.addEventListener("click", (e) => {
      if (!e.target || !e.target.closest(".ef-close-btn")) return;
      e.stopPropagation();
      if (hoverOverride) {
        dismissedOverrideKey = getOverrideKey(hoverOverride);
      } else {
        dismissedDefault = true;
      }
      hideFactCard();
    });
    document.body.appendChild(factCardEl);
  }

  function hideFactCard() {
    lastCardSignature = "";
    if (factCardEl) {
      factCardEl.classList.remove("visible");
    }
  }

  function renderFactCard(craftPos) {
    ensureFactCardDom();

    if (hoverOverride) {
      const ovKey = getOverrideKey(hoverOverride);
      if (dismissedOverrideKey && dismissedOverrideKey === ovKey) {
        hideFactCard();
        return;
      }
      const sig = `ov|${ovKey}|${hoverOverride.sub || ""}`;
      if (sig !== lastCardSignature) {
        lastCardSignature = sig;
        const listHtml = (hoverOverride.facts || []).map((f) => `<li>${f}</li>`).join("");
        const color = hoverOverride.dotColor || "#38bdf8";
        let footHtml = "";
        if (Array.isArray(hoverOverride.stats) && hoverOverride.stats.length > 0) {
          const cols = hoverOverride.stats.map((st) => `
            <div class="ef-stat-box">
              <span class="ef-meta-label">${st.label}</span>
              <span class="ef-stat-val">${st.value}</span>
            </div>
          `).join("");
          footHtml = `<div class="ef-stats-grid">${cols}</div>`;
        } else if (hoverOverride.sub) {
          footHtml = `<div class="ef-meta-row"><span><span class="ef-meta-label">${hoverOverride.subLabel || "Detalj"}</span><span class="ef-meta-strong">${hoverOverride.sub}</span></span></div>`;
        }
        factCardEl.innerHTML = `
          <div class="ef-head">
            <div class="ef-title-wrap">
              <span class="ef-dot" style="background:${color}; color:${color};"></span>
              <h3 class="ef-name">${hoverOverride.title}</h3>
            </div>
            <div class="ef-head-right">
              <span class="ef-type">${hoverOverride.badge || "EarthSpace"}</span>
              <button type="button" class="ef-close-btn" aria-label="Lukk infokort">Lukk ✕</button>
            </div>
          </div>
          <ul class="ef-list">${listHtml}</ul>
          ${footHtml}
        `;
      }
      factCardEl.classList.add("visible");
      return;
    }

    if (dismissedDefault) {
      hideFactCard();
      return;
    }

    const tel = computeSubCraftTelemetry(craftPos);
    const sig = `earth|${tel.zone}|${tel.latText}|${tel.lightText}`;

    if (sig !== lastCardSignature) {
      lastCardSignature = sig;
      const listHtml = EARTH_FACTS.facts.map((f) => `<li>${f}</li>`).join("");
      factCardEl.innerHTML = `
        <div class="ef-head">
          <div class="ef-title-wrap">
            <span class="ef-dot" style="background:${EARTH_FACTS.dotColor}; color:${EARTH_FACTS.dotColor};"></span>
            <h3 class="ef-name">${EARTH_FACTS.name}</h3>
          </div>
          <div class="ef-head-right">
            <span class="ef-type">${EARTH_FACTS.badge}</span>
            <button type="button" class="ef-close-btn" aria-label="Lukk infokort">Lukk ✕</button>
          </div>
        </div>
        <ul class="ef-list">${listHtml}</ul>
        <div class="ef-meta-row">
          <div>
            <span class="ef-meta-label">Over kloden akkurat nå</span>
            <span class="ef-meta-strong">${tel.zone} • ${tel.latText}</span>
          </div>
          <div style="text-align:right;">
            <span class="ef-meta-label">Sollys</span>
            <span class="ef-meta-strong">${tel.lightText}</span>
          </div>
        </div>
      `;
    }
    factCardEl.classList.add("visible");
  }

  function updateFactCard(craftPos, isPaused) {
    if (!active || isPaused) {
      hideFactCard();
      return;
    }
    const forceShow = Boolean(hoverOverride && hoverOverride.forceShow);
    if (!showFacts && !forceShow) {
      hideFactCard();
      return;
    }
    const surfaceDist = craftPos.distanceTo(EARTH_CENTER) - EARTH_RADIUS;
    if (hoverOverride || surfaceDist <= 62) {
      renderFactCard(craftPos);
    } else {
      hideFactCard();
    }
  }

  /* -------------------------------------------------------------
     Offentlig API for app.js & earth-layers.js
     ------------------------------------------------------------- */
  window.HoverWorlds.earth = {
    init(ctx) {
      if (initialized) return;
      initialized = true;

      showFacts = loadBool(FACTS_STORAGE_KEY, true);

      rootGroup = new THREE.Group();
      rootGroup.visible = false;

      buildStarfield();
      buildGlobeAndLights();

      ctx.scene.add(rootGroup);
      ensureFactCardDom();

      const globeCtx = this.getGlobeContext(ctx);
      if (window.HoverEarthLayers && typeof window.HoverEarthLayers.init === "function") {
        window.HoverEarthLayers.init(globeCtx);
      }
    },

    enter(ctx) {
      active = true;
      hoverOverride = null;
      dismissedDefault = false;
      dismissedOverrideKey = "";
      if (rootGroup) rootGroup.visible = true;

      ctx.scene.background = new THREE.Color(0x040712);
      ctx.scene.fog = null;

      if (ctx.defaultHemi) ctx.defaultHemi.intensity = 0;
      if (ctx.defaultSun) {
        ctx.defaultSun.intensity = 0;
        ctx.defaultSun.visible = false;
      }
      if (ctx.craftGlowLight) ctx.craftGlowLight.intensity = 0;

      if (window.HoverEarthLayers && typeof window.HoverEarthLayers.setActive === "function") {
        window.HoverEarthLayers.setActive(true);
      }
    },

    leave(ctx) {
      active = false;
      hoverOverride = null;
      dismissedDefault = false;
      dismissedOverrideKey = "";
      if (rootGroup) rootGroup.visible = false;
      if (ctx && ctx.defaultSun) ctx.defaultSun.visible = true;
      hideFactCard();

      if (window.HoverEarthLayers && typeof window.HoverEarthLayers.setActive === "function") {
        window.HoverEarthLayers.setActive(false);
      }
    },

    setSpacing(scale) {
      worldScale = scale;
    },

    getStartPos(scale) {
      const s = typeof scale === "number" ? scale : worldScale;
      const dist = Math.max(46, Math.min(84, 56 * s));
      return new THREE.Vector3(0, EARTH_Y + 2, dist);
    },

    getMapRange(scale) {
      const s = typeof scale === "number" ? scale : worldScale;
      return Math.max(88, Math.round(108 * s));
    },

    getCameraFar() {
      return 1800;
    },

    getSolidBodies() {
      return [
        {
          x: EARTH_CENTER.x,
          y: EARTH_CENTER.y,
          z: EARTH_CENTER.z,
          r: EARTH_RADIUS
        }
      ];
    },

    getGlobeContext(appCtx) {
      return {
        rootGroup,
        globeGroup,
        tiltGroup,
        spinGroup,
        surfaceMesh,
        cloudMesh,
        atmoMesh,
        innerRimMesh,
        todayTexture,
        radius: EARTH_RADIUS,
        center: EARTH_CENTER,
        sunDir: SUN_DIR,
        getLayers: () => ({ ...layersState }),
        registerSurfaceMaterial,
        setHoverOverride: (data) => {
          this.setHoverOverride(data);
        },
        camera: appCtx ? appCtx.camera : null,
        domElement: appCtx ? appCtx.domElement : null
      };
    },

    isFactsVisible() {
      return showFacts;
    },

    setFactsVisible(enabled) {
      showFacts = Boolean(enabled);
      saveBool(FACTS_STORAGE_KEY, showFacts);
      if (showFacts) {
        dismissedDefault = false;
        dismissedOverrideKey = "";
      } else {
        hideFactCard();
      }
    },

    getLayerState() {
      return { ...layersState };
    },

    isLayerEnabled(layerKey) {
      return Boolean(layersState[layerKey]);
    },

    setLayerEnabled(layerKey, enabled) {
      if (!(layerKey in layersState)) return false;
      layersState[layerKey] = Boolean(enabled);
      if (window.HoverEarthLayers && typeof window.HoverEarthLayers.setLayer === "function") {
        window.HoverEarthLayers.setLayer(layerKey, layersState[layerKey]);
        return true;
      }
      return false;
    },

    setHoverOverride(data) {
      const next = data || null;
      if (!next) {
        dismissedOverrideKey = "";
      } else if (getOverrideKey(next) !== dismissedOverrideKey) {
        dismissedOverrideKey = "";
      }
      hoverOverride = next;
    },

    update(dt, state) {
      if (!active) return null;

      if (!state.isPaused) {
        const rotRate = layersState.interior ? 0.015 : 0.042;
        if (spinGroup) spinGroup.rotation.y += dt * rotRate;
        if (cloudMesh && cloudMesh.visible) cloudMesh.rotation.y += dt * 0.012;

        if (window.HoverEarthLayers && typeof window.HoverEarthLayers.update === "function") {
          window.HoverEarthLayers.update(dt, state);
        }
      }

      updateFactCard(state.craftPos, state.isPaused);

      return {
        dragMult: 1.0,
        glowIntensity: 0
      };
    },

    drawMinimap(ctx, map) {
      const { toMap, scale } = map;
      const center = toMap(0, 0);
      const earthR = Math.max(11, EARTH_RADIUS * scale);

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#040712";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();

      ctx.strokeStyle = "rgba(148, 197, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.mx, center.my, earthR + 14, 0, Math.PI * 2);
      ctx.stroke();

      const sunAngle = Math.atan2(SUN_DIR.z, SUN_DIR.x);
      const sunDist = Math.min(center.mx, center.my) - 10;
      const sx = center.mx + Math.cos(sunAngle) * sunDist;
      const sy = center.my + Math.sin(sunAngle) * sunDist;
      ctx.fillStyle = "rgba(251, 191, 36, 0.3)";
      ctx.beginPath();
      ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(125, 211, 252, 0.18)";
      ctx.beginPath();
      ctx.arc(center.mx, center.my, earthR + 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2b5d84";
      ctx.beginPath();
      ctx.arc(center.mx, center.my, earthR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(center.mx, center.my, earthR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "rgba(4, 7, 18, 0.56)";
      ctx.beginPath();
      ctx.arc(
        center.mx - Math.cos(sunAngle) * earthR * 0.65,
        center.my - Math.sin(sunAngle) * earthR * 0.65,
        earthR * 1.15,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(center.mx, center.my, earthR, 0, Math.PI * 2);
      ctx.stroke();

      if (window.HoverEarthLayers && typeof window.HoverEarthLayers.drawMinimap === "function") {
        window.HoverEarthLayers.drawMinimap(ctx, map, earthR);
      }
    }
  };
})();