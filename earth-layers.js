/* HoverSpace – EarthSpace 3D-lag (window.HoverEarthLayers)
   4 lette, pedagogiske 3D-lag for EarthSpace:
   1. Jordens indre (3/4-klode med samme atlas-kart + snittvegger + 3D indre kjerne)
   2. Platetektonikk (fargekodede plategrenser, bevegelsespiler & Ildringen)
   3. Havstrømmer (animerte varme og kalde globale strømmer inkl. Golfstrømmen)
   4. Magnetfelt & nordlys (3D-dipollinjer, ladde partikler & nordlys-/sørlysringer) */
(function () {
  "use strict";

  const DEG = Math.PI / 180;

  let globeCtx = null;
  let initialized = false;
  let active = false;
  let animTime = 0;

  const layersState = {
    interior: false,
    tectonics: false,
    currents: false,
    magnetosphere: false
  };

  // 3D-grupper
  let interiorGroup = null;
  let tectonicsGroup = null;
  let currentsGroup = null;
  let magnetoGroup = null;

  // Animerte referanser
  let innerCoreMesh = null;
  let volcanoPointsMat = null;
  let warmArrowMesh = null;
  let coldArrowMesh = null;
  const warmFlowItems = [];
  const coldFlowItems = [];
  let magnetoSparksGeo = null;
  const magnetoSparkItems = [];
  const auroraMeshes = [];

  // Hover-raycasting
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-9, -9);
  let pointerInside = false;
  let hoverCooldown = 0;
  let currentHoverId = "";
  const interiorHitMeshes = [];
  const tectonicsHitMeshes = [];
  const currentsHitMeshes = [];
  const magnetoHitMeshes = [];

  // Gjenbrukte vektorer/matriser (0 allokering per bilde)
  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpBasis = new THREE.Matrix4();
  const tmpMatrix = new THREE.Matrix4();

  /* -------------------------------------------------------------
     Geografi- og geometriskjelett (eksakt match med SphereGeometry)
     ------------------------------------------------------------- */
  function lonLatToVec3(lon, lat, r, out) {
    const latR = lat * DEG;
    const lonR = lon * DEG;
    const cosLat = Math.cos(latR);
    const v = out || new THREE.Vector3();
    v.set(
      r * cosLat * Math.cos(lonR),
      r * Math.sin(latR),
      -r * cosLat * Math.sin(lonR)
    );
    return v;
  }

  function sampleArcPoints(coords, r, stepDeg) {
    const step = stepDeg || 4.0;
    const pts = [];
    for (let i = 0; i < coords.length - 1; i++) {
      const a = lonLatToVec3(coords[i][0], coords[i][1], 1);
      const b = lonLatToVec3(coords[i + 1][0], coords[i + 1][1], 1);
      const dot = Math.max(-1, Math.min(1, a.dot(b)));
      const angleDeg = Math.acos(dot) / DEG;
      const segs = Math.max(1, Math.ceil(angleDeg / step));
      for (let s = 0; s < segs; s++) {
        if (i > 0 && s === 0) continue;
        const t = s / segs;
        const p = new THREE.Vector3().lerpVectors(a, b, t).normalize().multiplyScalar(r);
        pts.push(p);
      }
    }
    if (coords.length > 0) {
      const last = coords[coords.length - 1];
      pts.push(lonLatToVec3(last[0], last[1], r));
    }
    return pts;
  }

  function createGlowDotTexture(innerHex, outerRgba) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0.0, "#ffffff");
    g.addColorStop(0.28, innerHex);
    g.addColorStop(0.65, outerRgba);
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeHitSphere(pos, radius, factData, targetList, parent) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 10, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    mesh.position.copy(pos);
    mesh.userData.layerFact = factData;
    parent.add(mesh);
    targetList.push(mesh);
    return mesh;
  }

  /* -------------------------------------------------------------
     1. JORDENS INDRE – 3/4-klode + snittvegger + 3D indre kjerne
     ------------------------------------------------------------- */
  function buildInteriorLayer() {
    const R = globeCtx.radius;
    interiorGroup = new THREE.Group();
    interiorGroup.visible = false;

    // 3/4-klode (fjerner phi ∈ (0, PI/2) = Øst-Stillehavet, bevarer hele Europa/Norge/Afrika/Asia)
    const phiStart = Math.PI * 0.5;
    const phiLength = Math.PI * 1.5;
    const cutGeo = new THREE.SphereGeometry(R, 64, 44, phiStart, phiLength);

    // Korriger UV-koordinatene slik at atlas-kartet ikke strekkes, men klippes rent
    const uvAttr = cutGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const rawU = uvAttr.getX(i);
      const trueU = (phiStart + rawU * phiLength) / (Math.PI * 2);
      uvAttr.setX(i, trueU);
    }
    uvAttr.needsUpdate = true;

    const cutMat = new THREE.MeshLambertMaterial({
      map: globeCtx.todayTexture
    });
    if (typeof globeCtx.registerSurfaceMaterial === "function") {
      globeCtx.registerSurfaceMaterial(cutMat);
    }
    const cutSphere = new THREE.Mesh(cutGeo, cutMat);
    interiorGroup.add(cutSphere);

    // Definisjon av lagene på snittveggene (konsentriske ringer med hover-fakta)
    const sliceDefs = [
      {
        id: "crust",
        rIn: R * 0.952,
        rOut: R * 1.001,
        color: 0x6e5f52,
        emissive: 0x1e1915,
        emissiveInt: 0.25,
        fact: {
          title: "Jordskorpen",
          badge: "Jordens indre • Lag 1",
          dotColor: "#a8a29e",
          facts: [
            "Det tynne, faste ytterste skallet vi bor på – delt i tektoniske plater.",
            "Mye tynnere under verdenshavene (5–10 km) enn under kontinentene (30–70 km)."
          ],
          stats: [
            { label: "Tykkelse", value: "5–70 km" },
            { label: "Temperatur", value: "0–400 °C" },
            { label: "Tilstand", value: "Fast stein" }
          ]
        }
      },
      {
        id: "upper-mantle",
        rIn: R * 0.80,
        rOut: R * 0.952,
        color: 0xc2410c,
        emissive: 0x7c2d12,
        emissiveInt: 0.42,
        fact: {
          title: "Øvre mantel",
          badge: "Jordens indre • Lag 2",
          dotColor: "#ea580c",
          facts: [
            "Består av svært varm, tett bergart som kan flyte ekstremt sakte over millioner av år.",
            "Langsomme varmestrømmer her oppe driver de tektoniske platene på overflaten."
          ],
          stats: [
            { label: "Dybde", value: "70–670 km" },
            { label: "Temperatur", value: "500–1 500 °C" },
            { label: "Tilstand", value: "Seigfast stein" }
          ]
        }
      },
      {
        id: "lower-mantle",
        rIn: R * 0.545,
        rOut: R * 0.80,
        color: 0xea580c,
        emissive: 0xb45309,
        emissiveInt: 0.52,
        fact: {
          title: "Nedre mantel",
          badge: "Jordens indre • Lag 2",
          dotColor: "#f97316",
          facts: [
            "Utgjør over halvparten av Jordas samlede volum og massetetthet.",
            "Trykket er så enormt at den glødende varme bergarten holdes fast, men beveger seg sakte."
          ],
          stats: [
            { label: "Dybde", value: "670–2 900 km" },
            { label: "Temperatur", value: "1 500–3 700 °C" },
            { label: "Tilstand", value: "Fast under trykk" }
          ]
        }
      },
      {
        id: "outer-core",
        rIn: R * 0.215,
        rOut: R * 0.545,
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveInt: 0.72,
        fact: {
          title: "Ytre kjerne",
          badge: "Jordens indre • Lag 3",
          dotColor: "#fbbf24",
          facts: [
            "Et brennhett hav av flytende jern og nikkel dypt inne i planeten.",
            "Strømningene i det flytende metallet fungerer som en gigantisk dynamo som skaper Jordas magnetfelt."
          ],
          stats: [
            { label: "Dybde", value: "2 900–5 150 km" },
            { label: "Temperatur", value: "4 000–5 000 °C" },
            { label: "Tilstand", value: "Flytende metall" }
          ]
        }
      }
    ];

    // Bygg begge snittveggene (Vegg A: z = 0, x <= 0, normal +Z | Vegg B: x = 0, z >= 0, normal -X)
    sliceDefs.forEach((def) => {
      const mat = new THREE.MeshLambertMaterial({
        color: def.color,
        emissive: def.emissive,
        emissiveIntensity: def.emissiveInt,
        side: THREE.DoubleSide
      });

      const wallA = new THREE.Mesh(
        new THREE.RingGeometry(def.rIn, def.rOut, 48, 1, Math.PI * 0.5, Math.PI),
        mat
      );
      wallA.userData.layerFact = def.fact;
      interiorGroup.add(wallA);
      interiorHitMeshes.push(wallA);

      const wallB = new THREE.Mesh(
        new THREE.RingGeometry(def.rIn, def.rOut, 48, 1, -Math.PI * 0.5, Math.PI),
        mat
      );
      wallB.rotation.y = -Math.PI * 0.5;
      wallB.userData.layerFact = def.fact;
      interiorGroup.add(wallB);
      interiorHitMeshes.push(wallB);
    });

    // Tynne mørke skillelinjer mellom lagene på begge vegger for ren skandinavisk grafikk
    const seamRadii = [R * 0.545, R * 0.80, R * 0.952];
    const seamPositions = [];
    seamRadii.forEach((sr) => {
      const steps = 40;
      for (let i = 0; i < steps; i++) {
        const a0 = Math.PI * 0.5 + (i / steps) * Math.PI;
        const a1 = Math.PI * 0.5 + ((i + 1) / steps) * Math.PI;
        // Vegg A (x <= 0, z = +0.04)
        seamPositions.push(
          Math.cos(a0) * sr, Math.sin(a0) * sr, 0.05,
          Math.cos(a1) * sr, Math.sin(a1) * sr, 0.05
        );
        // Vegg B (x = -0.04, z >= 0)
        seamPositions.push(
          -0.05, Math.sin(a0) * sr, -Math.cos(a0) * sr,
          -0.05, Math.sin(a1) * sr, -Math.cos(a1) * sr
        );
      }
    });
    const seamGeo = new THREE.BufferGeometry();
    seamGeo.setAttribute("position", new THREE.Float32BufferAttribute(seamPositions, 3));
    interiorGroup.add(new THREE.LineSegments(
      seamGeo,
      new THREE.LineBasicMaterial({ color: 0x3b1d0a, transparent: true, opacity: 0.45 })
    ));

    // 3D glødende Indre kjerne i sentrum (stikker tydelig ut i snittet)
    const innerCoreFact = {
      title: "Indre kjerne",
      badge: "Jordens indre • Lag 4",
      dotColor: "#fef08a",
      facts: [
        "En massiv kule av fast jern og nikkel, omtrent like stor som Månen.",
        "Selv om den er like varm som Solas overflate, holder det enorme trykket metallet fast."
      ],
      stats: [
        { label: "Radius", value: "ca. 1 220 km" },
        { label: "Temperatur", value: "ca. 5 500 °C" },
        { label: "Tilstand", value: "Fast jern/nikkel" }
      ]
    };

    const innerCoreMat = new THREE.MeshLambertMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.95
    });
    innerCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(R * 0.225, 32, 24), innerCoreMat);
    innerCoreMesh.userData.layerFact = innerCoreFact;
    interiorGroup.add(innerCoreMesh);
    interiorHitMeshes.push(innerCoreMesh);

    // Myk kjerne-glød
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createGlowDotTexture("#fef08a", "rgba(251, 191, 36, 0.26)"),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    }));
    coreGlow.scale.set(R * 0.85, R * 0.85, 1);
    interiorGroup.add(coreGlow);

    globeCtx.spinGroup.add(interiorGroup);
  }

  /* -------------------------------------------------------------
     2. PLATETEKTONIKK – Plategrenser, bevegelsespiler & Ildringen
     ------------------------------------------------------------- */
  function buildTectonicsLayer() {
    const R = globeCtx.radius;
    const rLine = R * 1.009;
    tectonicsGroup = new THREE.Group();
    tectonicsGroup.visible = false;

    const boundaries = [
      // Spredningssoner (divergent)
      {
        type: "divergent",
        pts: [
          [-2, 79], [-12, 72], [-18, 65], [-24, 60], [-32, 50], [-30, 38],
          [-42, 26], [-45, 15], [-32, 2], [-14, -4], [-14, -18], [-15, -35], [-10, -52]
        ]
      },
      {
        type: "divergent",
        pts: [
          [-105, 18], [-104, 5], [-108, -10], [-112, -25], [-115, -42], [-126, -54], [-155, -62]
        ]
      },
      {
        type: "divergent",
        pts: [
          [34, 28], [41, 14], [48, 12], [58, 10], [66, -4], [70, -24], [52, -38], [26, -52], [-10, -52]
        ]
      },
      {
        type: "divergent",
        pts: [[70, -24], [96, -42], [126, -50], [156, -58]]
      },
      {
        type: "divergent",
        pts: [[40, 12], [38, 4], [35, -4], [34, -15]] // Øst-Afrikas riftdal
      },

      // Kollisjons- og subduksjonssoner (convergent / Ildringen + Alpene-Himalaya)
      {
        type: "convergent",
        pts: [
          [-74, -52], [-73, -38], [-71, -22], [-78, -10], [-81, 2], [-86, 10], [-95, 15], [-105, 18]
        ]
      },
      {
        type: "convergent",
        pts: [
          [-132, 55], [-148, 60], [-164, 54], [176, 52], [162, 54], [156, 48],
          [143, 41], [140, 35], [142, 22], [134, 10], [126, 8], [122, 18], [121, 25], [130, 31], [140, 35]
        ]
      },
      {
        type: "convergent",
        pts: [
          [94, 16], [96, 4], [105, -7], [120, -10], [134, -5], [148, -6],
          [160, -12], [174, -22], [178, -36], [166, -48]
        ]
      },
      {
        type: "convergent",
        pts: [
          [-9, 36], [5, 37], [16, 38], [24, 35], [36, 37], [48, 36],
          [66, 34], [78, 33], [88, 28], [96, 26], [94, 16]
        ]
      },
      {
        type: "convergent",
        pts: [[-84, 10], [-74, 19], [-62, 16], [-62, 10], [-76, 8]] // Karibia-buen
      },

      // Sideforskyvning (transform)
      {
        type: "transform",
        pts: [[-105, 18], [-115, 31], [-121, 36], [-125, 42], [-130, 50], [-132, 55]] // San Andreas
      },
      {
        type: "transform",
        pts: [[26, 40], [34, 41], [42, 39]] // Nord-anatoliske forkastning
      }
    ];

    const segsByType = { divergent: [], convergent: [], transform: [] };
    boundaries.forEach((b) => {
      const sampled = sampleArcPoints(b.pts, rLine, 3.5);
      const arr = segsByType[b.type];
      for (let i = 0; i < sampled.length - 1; i++) {
        arr.push(
          sampled[i].x, sampled[i].y, sampled[i].z,
          sampled[i + 1].x, sampled[i + 1].y, sampled[i + 1].z
        );
      }
    });

    const typeColors = {
      divergent: 0xfbbf24,   // varm gul-oransje (plater glir fra hverandre)
      convergent: 0xf43f5e,  // korallrød (kollisjon / subduksjon)
      transform: 0xc084fc    // lys fiolett (glir sidelengs)
    };

    Object.keys(segsByType).forEach((type) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(segsByType[type], 3));
      const mat = new THREE.LineBasicMaterial({
        color: typeColors[type],
        transparent: true,
        opacity: 0.92
      });
      tectonicsGroup.add(new THREE.LineSegments(geo, mat));
    });

    // Bevegelsespiler (par av piler som viser spredning < > eller kollisjon > <) – 1 InstancedMesh
    const motionPairs = [
      // Divergent (fra hverandre)
      { lon: -20, lat: 63, az: 105, mode: "div" },  // Island / Midtatlantiske
      { lon: -38, lat: 32, az: 105, mode: "div" },  // Nord-Atlanteren
      { lon: -14, lat: -20, az: 90, mode: "div" },  // Sør-Atlanteren
      { lon: -110, lat: -18, az: 102, mode: "div" },// Øst-Stillehavet
      { lon: 67, lat: -10, az: 70, mode: "div" },   // Det indiske hav
      { lon: 112, lat: -46, az: 10, mode: "div" },  // Sør for Australia
      // Convergent (mot hverandre)
      { lon: -72, lat: -22, az: 82, mode: "conv" }, // Andes
      { lon: 141, lat: 37, az: 112, mode: "conv" }, // Japan
      { lon: 108, lat: -8, az: 15, mode: "conv" },  // Indonesia
      { lon: 85, lat: 29, az: 16, mode: "conv" },   // Himalaya
      { lon: 175, lat: -26, az: 108, mode: "conv" },// Tonga/New Zealand
      { lon: -158, lat: 56, az: 160, mode: "conv" } // Aleutene
    ];

    const arrowGeo = new THREE.ConeGeometry(0.42, 1.05, 5);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const arrowInst = new THREE.InstancedMesh(arrowGeo, arrowMat, motionPairs.length * 2);
    const divColor = new THREE.Color(0xfde047);
    const convColor = new THREE.Color(0xfb7185);
    const northAxis = new THREE.Vector3(0, 1, 0);

    let aIdx = 0;
    motionPairs.forEach((mp) => {
      const center = lonLatToVec3(mp.lon, mp.lat, R * 1.013);
      const up = center.clone().normalize();
      // Lokal øst/nord-tangentplan
      const east = new THREE.Vector3().crossVectors(northAxis, up).normalize();
      const north = new THREE.Vector3().crossVectors(up, east).normalize();
      const azRad = mp.az * DEG;
      const axis = new THREE.Vector3()
        .addScaledVector(north, Math.cos(azRad))
        .addScaledVector(east, Math.sin(azRad))
        .normalize();

      [-1, 1].forEach((side) => {
        const pos = center.clone().addScaledVector(axis, side * 1.35).normalize().multiplyScalar(R * 1.014);
        const pUp = pos.clone().normalize();
        const dirSign = mp.mode === "div" ? side : -side;
        const dir = axis.clone().multiplyScalar(dirSign);
        dir.addScaledVector(pUp, -dir.dot(pUp)).normalize();
        const right = new THREE.Vector3().crossVectors(dir, pUp).normalize();

        tmpBasis.makeBasis(right, dir, pUp);
        tmpQuat.setFromRotationMatrix(tmpBasis);
        tmpScale.set(1.0, 1.0, 0.35);
        tmpMatrix.compose(pos, tmpQuat, tmpScale);
        arrowInst.setMatrixAt(aIdx, tmpMatrix);
        arrowInst.setColorAt(aIdx, mp.mode === "div" ? divColor : convColor);
        aIdx++;
      });
    });
    arrowInst.instanceMatrix.needsUpdate = true;
    if (arrowInst.instanceColor) arrowInst.instanceColor.needsUpdate = true;
    tectonicsGroup.add(arrowInst);

    // Glødende vulkanpunkter langs Ildringen + kjente vulkaner (1 Points-kall)
    const volcanoCoords = [
      [-18, 64.5], [-19, 63.6], [15, 37.7], [36, -3], [140, 35.4], [131, 32.8],
      [142, 42.5], [158, 53.5], [160, 56.0], [-165, 54.5], [-153, 59.5], [-122, 46.2],
      [-98.6, 19.0], [-90.8, 14.5], [-84, 10.0], [-78.4, -0.7], [-71.5, -16.3],
      [-68, -24.0], [-72, -39.5], [-73, -46.0], [121, 14.0], [125, 7.0],
      [105.4, -6.1], [110.4, -7.5], [116.5, -8.4], [127, 1.0], [146, -5.5],
      [168, -17.0], [176, -38.5], [-155.5, 19.4]
    ];

    const volPos = new Float32Array(volcanoCoords.length * 3);
    volcanoCoords.forEach((vc, i) => {
      const p = lonLatToVec3(vc[0], vc[1], R * 1.015);
      volPos[i * 3] = p.x;
      volPos[i * 3 + 1] = p.y;
      volPos[i * 3 + 2] = p.z;
    });
    const volGeo = new THREE.BufferGeometry();
    volGeo.setAttribute("position", new THREE.BufferAttribute(volPos, 3));
    volcanoPointsMat = new THREE.PointsMaterial({
      size: 1.55,
      map: createGlowDotTexture("#fb923c", "rgba(244, 63, 94, 0.35)"),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    tectonicsGroup.add(new THREE.Points(volGeo, volcanoPointsMat));

    // Hover-soner for de viktigste tektoniske fenomenene
    const tectonicFeatures = [
      {
        lon: -18, lat: 64.5, r: 3.6,
        fact: {
          title: "Den midtatlantiske ryggen",
          badge: "Platetektonikk • Spredningssone",
          dotColor: "#fbbf24",
          facts: [
            "Den nordamerikanske og den eurasiske platen glir fra hverandre med ca. 2–3 cm i året.",
            "På Island går denne plategrensen rett over land – derfor har øya så mange vulkaner og varme kilder."
          ],
          subLabel: "Grensetype",
          sub: "Divergent (platene glir fra hverandre)"
        }
      },
      {
        lon: 140, lat: 36, r: 4.4,
        fact: {
          title: "Ildringen (Stillehavsplaten)",
          badge: "Platetektonikk • Subduksjon",
          dotColor: "#f43f5e",
          facts: [
            "Rundt 75 % av verdens aktive vulkaner og 90 % av alle jordskjelv skjer langs Ildringen.",
            "Tunge havbunnsplater dykker ned under naboplatekantene og smelter til magma."
          ],
          subLabel: "Grensetype",
          sub: "Konvergent (subduksjonssone)"
        }
      },
      {
        lon: -72, lat: -22, r: 4.2,
        fact: {
          title: "Andesfjellene & Ildringen",
          badge: "Platetektonikk • Subduksjon",
          dotColor: "#f43f5e",
          facts: [
            "Nazcaplaten presser seg inn under Sør-Amerika og løfter opp verdens lengste fjellkjede.",
            "Sammenstøtet skaper både høye vulkaner og kraftige jordskjelv langs vestkysten."
          ],
          subLabel: "Grensetype",
          sub: "Konvergent (havbunn under kontinent)"
        }
      },
      {
        lon: 86, lat: 28.5, r: 4.0,
        fact: {
          title: "Himalaya-kollisjonen",
          badge: "Platetektonikk • Kollisjonssone",
          dotColor: "#f43f5e",
          facts: [
            "Den indiske platen kolliderer fortsatt med Eurasia, og presser Mount Everest noen millimeter høyere hvert år.",
            "To lette kontinentalplater folder seg oppover i stedet for å synke ned."
          ],
          subLabel: "Grensetype",
          sub: "Konvergent (kontinent mot kontinent)"
        }
      },
      {
        lon: -120, lat: 36, r: 3.4,
        fact: {
          title: "San Andreas-forkastningen",
          badge: "Platetektonikk • Sideforskyvning",
          dotColor: "#c084fc",
          facts: [
            "Stillehavsplaten og Den nordamerikanske platen glir sidelengs forbi hverandre i California.",
            "Når platene hekter seg fast og plutselig slipper, utløses kraftige jordskjelv."
          ],
          subLabel: "Grensetype",
          sub: "Transform (platene glir sidelengs)"
        }
      },
      {
        lon: 37, lat: 1, r: 3.6,
        fact: {
          title: "Øst-Afrikas riftdal",
          badge: "Platetektonikk • Ny spredningssone",
          dotColor: "#fbbf24",
          facts: [
            "Det afrikanske kontinentet er sakte i ferd med å sprekke i to langs riftdalen.",
            "Om titalls millioner år kan et nytt hav trenge inn og danne et eget østafrikansk kontinent."
          ],
          subLabel: "Grensetype",
          sub: "Divergent (kontinent som sprekker opp)"
        }
      }
    ];

    tectonicFeatures.forEach((tf) => {
      makeHitSphere(lonLatToVec3(tf.lon, tf.lat, R * 1.015), tf.r, tf.fact, tectonicsHitMeshes, tectonicsGroup);
    });

    globeCtx.spinGroup.add(tectonicsGroup);
  }

  /* -------------------------------------------------------------
     3. HAVSTRØMMER – Animerte varme og kalde globale strømmer
     ------------------------------------------------------------- */
  function buildCurrentsLayer() {
    const R = globeCtx.radius;
    const rTrack = R * 1.016;
    currentsGroup = new THREE.Group();
    currentsGroup.visible = false;

    const currentDefs = [
      // Varme strømmer
      {
        type: "warm",
        speed: 0.095,
        count: 14,
        pts: [
          [-86, 23], [-79, 27], [-74, 35], [-60, 41], [-42, 46], [-22, 52],
          [-6, 58], [4, 62], [11, 67], [19, 71], [28, 72]
        ] // Golfstrømmen + Den nordatlantiske strømmen helt opp langs Norge!
      },
      {
        type: "warm",
        speed: 0.085,
        count: 10,
        pts: [[-22, 6], [-40, 6], [-56, 12], [-72, 16], [-85, 21]] // Nordekvatorial Atlanterhavet
      },
      {
        type: "warm",
        speed: 0.08,
        count: 9,
        pts: [[-28, -8], [-35, -16], [-38, -26], [-48, -36], [-44, -44]] // Brasilstrømmen
      },
      {
        type: "warm",
        speed: 0.09,
        count: 13,
        pts: [
          [125, 14], [126, 23], [134, 31], [144, 36], [160, 40], [178, 41], [-162, 40], [-142, 38]
        ] // Kuroshio + Nord-Stillehavet
      },
      {
        type: "warm",
        speed: 0.08,
        count: 11,
        pts: [[-105, 8], [-128, 10], [-152, 11], [-178, 12], [156, 13], [132, 14]] // Stillehavet ekvator
      },
      {
        type: "warm",
        speed: 0.08,
        count: 8,
        pts: [[56, -12], [44, -18], [36, -27], [24, -36], [16, -38]] // Agulhasstrømmen
      },
      {
        type: "warm",
        speed: 0.08,
        count: 7,
        pts: [[154, -14], [156, -24], [154, -34], [156, -42]] // Østaustralske strømmen
      },

      // Kalde strømmer
      {
        type: "cold",
        speed: 0.085,
        count: 10,
        pts: [[-10, 76], [-22, 68], [-38, 61], [-48, 57], [-54, 52], [-52, 45], [-60, 42]] // Østgrønland & Labrador
      },
      {
        type: "cold",
        speed: 0.08,
        count: 8,
        pts: [[-14, 42], [-16, 32], [-20, 22], [-22, 12]] // Kanaristrømmen
      },
      {
        type: "cold",
        speed: 0.08,
        count: 8,
        pts: [[14, -35], [10, -24], [8, -14], [4, -4]] // Benguelastrømmen
      },
      {
        type: "cold",
        speed: 0.085,
        count: 10,
        pts: [[-78, -46], [-76, -34], [-75, -22], [-82, -10], [-92, -2]] // Humboldtstrømmen
      },
      {
        type: "cold",
        speed: 0.08,
        count: 8,
        pts: [[-136, 46], [-128, 37], [-122, 27], [-115, 16]] // Californiastrømmen
      },
      {
        type: "cold",
        speed: 0.075,
        count: 8,
        pts: [[108, -36], [106, -26], [108, -16]] // Vestaustralske strømmen
      },
      {
        type: "cold",
        speed: 0.055,
        count: 18,
        pts: [
          [-175, -56], [-135, -58], [-95, -58], [-55, -58], [-15, -55],
          [25, -54], [65, -55], [105, -56], [145, -58], [178, -56]
        ] // Den antarktiske sirkumpolare strømmen
      }
    ];

    const warmSegs = [];
    const coldSegs = [];

    currentDefs.forEach((cd) => {
      const sampled = sampleArcPoints(cd.pts, rTrack, 4.0);
      const segTarget = cd.type === "warm" ? warmSegs : coldSegs;
      for (let i = 0; i < sampled.length - 1; i++) {
        segTarget.push(
          sampled[i].x, sampled[i].y, sampled[i].z,
          sampled[i + 1].x, sampled[i + 1].y, sampled[i + 1].z
        );
      }

      // Lag kumulativ lengde for jevn fart langs buen
      const cumLen = [0];
      let totalLen = 0;
      for (let i = 1; i < sampled.length; i++) {
        totalLen += sampled[i].distanceTo(sampled[i - 1]);
        cumLen.push(totalLen);
      }
      if (totalLen < 0.1) return;

      const list = cd.type === "warm" ? warmFlowItems : coldFlowItems;
      for (let k = 0; k < cd.count; k++) {
        list.push({
          pts: sampled,
          cumLen,
          totalLen,
          speed: cd.speed,
          offset: k / cd.count
        });
      }
    });

    // Subtile sporbuer (2 tegnekall)
    const addTrack = (arr, hex) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.42
      });
      currentsGroup.add(new THREE.LineSegments(geo, mat));
    };
    addTrack(warmSegs, 0xff6b4a);
    addTrack(coldSegs, 0x38bdf8);

    // Animerte strømpiler (2 InstancedMesh = 2 tegnekall for over 130 piler!)
    const coneGeo = new THREE.ConeGeometry(0.36, 1.08, 5);
    warmArrowMesh = new THREE.InstancedMesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: 0xff5a36 }),
      warmFlowItems.length
    );
    coldArrowMesh = new THREE.InstancedMesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      coldFlowItems.length
    );
    currentsGroup.add(warmArrowMesh);
    currentsGroup.add(coldArrowMesh);

    // Hover-soner for nøkkelstrømmer
    const currentFeatures = [
      {
        lon: -28, lat: 48, r: 5.0,
        fact: {
          title: "Golfstrømmen",
          badge: "Varm havstrøm • Atlanterhavet",
          dotColor: "#ff5a36",
          facts: [
            "Frakter enormt mye varmt vann fra Mexicogolfen og helt opp langs norskekysten.",
            "Gjør klimaet i Norge 5–10 °C varmere enn på samme breddegrad i Alaska og Sibir."
          ],
          subLabel: "Rolle i klimaet",
          sub: "Holder norske havner isfrie hele vinteren"
        }
      },
      {
        lon: 4, lat: 63, r: 4.2,
        fact: {
          title: "Den nordatlantiske strømmen",
          badge: "Varm havstrøm • Norskehavet",
          dotColor: "#ff5a36",
          facts: [
            "Fortsettelsen av Golfstrømmen som strømmer rett forbi Vestlandet, Nord-Norge og helt til Svalbard.",
            "Når det varme vannet avkjøles i nord, synker det mot havbunnen og driver det globale havstrømsystemet."
          ],
          subLabel: "Temperatur",
          sub: "Varm overflatestrøm mot Arktis"
        }
      },
      {
        lon: -48, lat: 55, r: 4.2,
        fact: {
          title: "Labrador- og Østgrønlandsstrømmen",
          badge: "Kald havstrøm • Nord-Atlanteren",
          dotColor: "#38bdf8",
          facts: [
            "Fører iskaldt vann og isfjell sørover fra Polhavet langs Grønland og østkysten av Canada.",
            "Når den møter varme Golfstrømmen utenfor Newfoundland, oppstår tett tåke og svært rike fiskefelt."
          ],
          subLabel: "Retning",
          sub: "Fra Arktis sørover langs Canada"
        }
      },
      {
        lon: -77, lat: -22, r: 4.6,
        fact: {
          title: "Humboldtstrømmen",
          badge: "Kald havstrøm • Stillehavet",
          dotColor: "#38bdf8",
          facts: [
            "Strømmer nordover fra Antarktis langs Chile og Peru med kaldt, næringsrikt dypvann.",
            "Gir verdens rikeste fiskerier – og er hovedgrunnen til at Atacama-ørkenen er så tørr."
          ],
          subLabel: "Effekt",
          sub: "Kjøler ned kysten og gir næringsrikt hav"
        }
      },
      {
        lon: 142, lat: 34, r: 4.5,
        fact: {
          title: "Kuroshiostrømmen",
          badge: "Varm havstrøm • Stillehavet",
          dotColor: "#ff5a36",
          facts: [
            "Stillehavets motstykke til Golfstrømmen – fører varmt, mørkeblått vann nordover forbi Japan.",
            "Varmen fra strømmen gir mildt kystklima og korallrev langt nord i Japan."
          ],
          subLabel: "Navn",
          sub: "Betyr «Den svarte strømmen» på japansk"
        }
      },
      {
        lon: 15, lat: -55, r: 5.0,
        fact: {
          title: "Den antarktiske sirkumpolare strømmen",
          badge: "Kald havstrøm • Sørishavet",
          dotColor: "#38bdf8",
          facts: [
            "Verdens kraftigste havstrøm – flyter uavbrutt hele veien rundt Antarktis uten land i veien.",
            "Binder sammen Atlanterhavet, Stillehavet og Det indiske hav i én global sirkulasjon."
          ],
          subLabel: "Vannføring",
          sub: "Over 100 ganger mer vann enn alle verdens elver til sammen"
        }
      }
    ];

    currentFeatures.forEach((cf) => {
      makeHitSphere(lonLatToVec3(cf.lon, cf.lat, rTrack), cf.r, cf.fact, currentsHitMeshes, currentsGroup);
    });

    updateCurrentArrows(0);
    globeCtx.spinGroup.add(currentsGroup);
  }

  function samplePathAt(item, tNorm, outPos, outDir) {
    const targetDist = tNorm * item.totalLen;
    const cl = item.cumLen;
    let seg = 0;
    while (seg < cl.length - 2 && cl[seg + 1] < targetDist) {
      seg++;
    }
    const segLen = Math.max(0.0001, cl[seg + 1] - cl[seg]);
    const localT = Math.max(0, Math.min(1, (targetDist - cl[seg]) / segLen));

    outPos.lerpVectors(item.pts[seg], item.pts[seg + 1], localT);
    outDir.subVectors(item.pts[seg + 1], item.pts[seg]).normalize();
  }

  function updateCurrentArrows(t) {
    const updateSet = (items, mesh) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const frac = (it.offset + t * it.speed) % 1;
        samplePathAt(it, frac, tmpPos, tmpDir);
        tmpUp.copy(tmpPos).normalize();
        // Projiser retning rent inn i tangentplanet
        tmpDir.addScaledVector(tmpUp, -tmpDir.dot(tmpUp)).normalize();
        tmpRight.crossVectors(tmpDir, tmpUp).normalize();

        // Myk fade inn/ut ved start og slutt av hver strøm
        const edgeFade = Math.min(1, Math.min(frac * 9, (1 - frac) * 9));
        const s = 0.25 + edgeFade * 0.75;

        tmpBasis.makeBasis(tmpRight, tmpDir, tmpUp);
        tmpQuat.setFromRotationMatrix(tmpBasis);
        tmpScale.set(s, s, s * 0.34);
        tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
        mesh.setMatrixAt(i, tmpMatrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    updateSet(warmFlowItems, warmArrowMesh);
    updateSet(coldFlowItems, coldArrowMesh);
  }

  /* -------------------------------------------------------------
     4. MAGNETFELT & NORDLYS – 3D-dipollinjer, partikler & polarlys
     ------------------------------------------------------------- */
  function buildMagnetosphereLayer() {
    const R = globeCtx.radius;
    magnetoGroup = new THREE.Group();
    magnetoGroup.visible = false;
    // Magnetisk akse heller ca. 11° i forhold til rotasjonsaksen
    magnetoGroup.rotation.x = 11 * DEG;
    magnetoGroup.rotation.z = -5 * DEG;

    // Solretning i lokalt magnetfelt-koordinatsystem (for lett dagside-kompresjon)
    const sunLocal = globeCtx.sunDir.clone().normalize();

    const linePositions = [];
    const shells = [
      { L: R * 2.05, meridians: 12 },
      { L: R * 2.85, meridians: 10 }
    ];

    const dipolePoint = (L, phi, latRad, out) => {
      const cosL = Math.cos(latRad);
      const rBase = L * cosL * cosL;
      const x = rBase * cosL * Math.cos(phi);
      const y = rBase * Math.sin(latRad);
      const z = rBase * cosL * Math.sin(phi);
      out.set(x, y, z);

      // Lett solvind-kompresjon på solsiden og forlengelse på nattsiden
      const dotSun = out.clone().normalize().dot(sunLocal);
      const factor = dotSun > 0 ? (1 - dotSun * 0.14) : (1 - dotSun * 0.20);
      out.multiplyScalar(factor);
      return out;
    };

    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();

    shells.forEach((sh) => {
      const maxLat = Math.acos(Math.sqrt(R / sh.L));
      const steps = 44;

      for (let m = 0; m < sh.meridians; m++) {
        const phi = (m / sh.meridians) * Math.PI * 2;
        for (let s = 0; s < steps; s++) {
          const lat0 = -maxLat + (s / steps) * (2 * maxLat);
          const lat1 = -maxLat + ((s + 1) / steps) * (2 * maxLat);
          dipolePoint(sh.L, phi, lat0, p0);
          dipolePoint(sh.L, phi, lat1, p1);
          linePositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        }

        // 4 glidende ladde partikler per feltlinje
        for (let k = 0; k < 4; k++) {
          magnetoSparkItems.push({
            L: sh.L,
            phi,
            maxLat,
            offset: (k / 4) + (m * 0.07),
            speed: 0.14 + (m % 3) * 0.03
          });
        }
      }
    });

    const dipoleGeo = new THREE.BufferGeometry();
    dipoleGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    const dipoleMat = new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    magnetoGroup.add(new THREE.LineSegments(dipoleGeo, dipoleMat));

    // Ladde partikler som glir langs feltlinjene (1 Points-kall)
    const sparkPos = new Float32Array(magnetoSparkItems.length * 3);
    magnetoSparksGeo = new THREE.BufferGeometry();
    magnetoSparksGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      size: 1.25,
      map: createGlowDotTexture("#7dd3fc", "rgba(56, 189, 248, 0.25)"),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    magnetoGroup.add(new THREE.Points(magnetoSparksGeo, sparkMat));

    // Lysende nordlys- og sørlysgardiner ved polene (2 lette bånd-mesher)
    const buildAuroraCurtain = (hemiSign, colatDeg, fact) => {
      const segs = 72;
      const positions = [];
      const colors = [];
      const indices = [];

      const colatRad = colatDeg * DEG;
      const rBot = R * 1.018;
      const rTop = R * 1.095;
      const cBot = new THREE.Color(0x34d399); // smaragdgrønn nordlysbase
      const cTop = new THREE.Color(0xa855f7); // fiolett nordlystopp

      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = Math.sin(a * 5) * 0.032 + Math.cos(a * 9) * 0.018;
        const th = colatRad + wobble;
        const sinT = Math.sin(th);
        const cosT = Math.cos(th) * hemiSign;
        const hVar = 0.82 + 0.36 * Math.sin(a * 7 + hemiSign);

        const bx = rBot * sinT * Math.cos(a);
        const by = rBot * cosT;
        const bz = rBot * sinT * Math.sin(a);

        const rTopLocal = rBot + (rTop - rBot) * hVar;
        const tx = rTopLocal * sinT * Math.cos(a);
        const ty = rTopLocal * cosT;
        const tz = rTopLocal * sinT * Math.sin(a);

        positions.push(bx, by, bz, tx, ty, tz);
        colors.push(cBot.r, cBot.g, cBot.b, cTop.r * 0.65, cTop.g * 0.65, cTop.b * 0.65);

        if (i < segs) {
          const i0 = i * 2;
          indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);

      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.layerFact = fact;
      mesh.userData.baseOpacity = 0.76;
      mesh.userData.phase = hemiSign > 0 ? 0 : 1.7;
      magnetoGroup.add(mesh);
      auroraMeshes.push(mesh);
      magnetoHitMeshes.push(mesh);
    };

    buildAuroraCurtain(1, 19, {
      title: "Nordlys (Aurora borealis)",
      badge: "Magnetfelt & nordlys",
      dotColor: "#34d399",
      facts: [
        "Magnetfeltet leder ladde solvindpartikler ned i en ring rundt den magnetiske nordpolen – rett over Nord-Norge og Svalbard.",
        "Når partiklene treffer oksygen- og nitrogenatomer høyt i atmosfæren, lyser himmelen opp i grønt og fiolett."
      ],
      stats: [
        { label: "Høyde", value: "90–300 km" },
        { label: "Grønn farge", value: "Oksygen" },
        { label: "Fiolett kant", value: "Nitrogen" }
      ]
    });

    buildAuroraCurtain(-1, 19, {
      title: "Sørlys (Aurora australis)",
      badge: "Magnetfelt & nordlys",
      dotColor: "#a855f7",
      facts: [
        "Speilbildet av nordlyset oppstår samtidig rundt Antarktis på den sørlige halvkule.",
        "Jordas magnetfelt fungerer som et usynlig skjold som beskytter atmosfæren og livet mot solvinden."
      ],
      stats: [
        { label: "Høyde", value: "90–300 km" },
        { label: "Skjold", value: "Magnetosfæren" },
        { label: "Kilde", value: "Solvind" }
      ]
    });

    // Hover-soner på selve feltlinjebuen ved ekvator (for generelt magnetfelt-fakta)
    const fieldFact = {
      title: "Jordens magnetfelt",
      badge: "Magnetosfæren",
      dotColor: "#60a5fa",
      facts: [
        "Skapes av strømninger av flytende jern i Jordas ytre kjerne og strekker seg titusenvis av kilometer ut i rommet.",
        "Bøyer av farlig stråling fra Solen (solvinden) slik at atmosfæren vår ikke blåses bort."
      ],
      stats: [
        { label: "Form", value: "3D-dipol" },
        { label: "Skjold", value: "Mot solvind" },
        { label: "Kompass", value: "Peker mot nord" }
      ]
    };
    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((phi) => {
      const p = new THREE.Vector3(Math.cos(phi) * R * 2.1, 0, Math.sin(phi) * R * 2.1);
      makeHitSphere(p, 5.5, fieldFact, magnetoHitMeshes, magnetoGroup);
    });

    updateMagnetoSparks(0);
    globeCtx.tiltGroup.add(magnetoGroup);
  }

  function updateMagnetoSparks(t) {
    if (!magnetoSparksGeo) return;
    const posAttr = magnetoSparksGeo.attributes.position;
    const sunLocal = globeCtx.sunDir;

    for (let i = 0; i < magnetoSparkItems.length; i++) {
      const sp = magnetoSparkItems[i];
      const frac = (sp.offset + t * sp.speed) % 1;
      const lat = -sp.maxLat + frac * (2 * sp.maxLat);
      const cosL = Math.cos(lat);
      const rBase = sp.L * cosL * cosL;

      tmpPos.set(
        rBase * cosL * Math.cos(sp.phi),
        rBase * Math.sin(lat),
        rBase * cosL * Math.sin(sp.phi)
      );
      const dotSun = tmpNext.copy(tmpPos).normalize().dot(sunLocal);
      const factor = dotSun > 0 ? (1 - dotSun * 0.14) : (1 - dotSun * 0.20);
      tmpPos.multiplyScalar(factor);

      posAttr.setXYZ(i, tmpPos.x, tmpPos.y, tmpPos.z);
    }
    posAttr.needsUpdate = true;
  }

  /* -------------------------------------------------------------
     Musepeker-hover mot aktive 3D-lag
     ------------------------------------------------------------- */
  function bindPointerEvents() {
    const dom = globeCtx && globeCtx.domElement;
    if (!dom) return;

    dom.addEventListener("mousemove", (e) => {
      if (!active) return;
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerInside = true;
    });

    dom.addEventListener("mouseleave", () => {
      pointerInside = false;
      clearHover();
    });
  }

  function clearHover() {
    if (!currentHoverId) return;
    currentHoverId = "";
    if (globeCtx && typeof globeCtx.setHoverOverride === "function") {
      globeCtx.setHoverOverride(null);
    }
    if (globeCtx && globeCtx.domElement) {
      globeCtx.domElement.style.cursor = "";
    }
  }

  function updateHoverRaycast(dt) {
    if (!active || !pointerInside || !globeCtx || !globeCtx.camera) {
      clearHover();
      return;
    }

    const targets = [];
    if (layersState.interior) targets.push(...interiorHitMeshes);
    if (layersState.tectonics) targets.push(...tectonicsHitMeshes);
    if (layersState.currents) targets.push(...currentsHitMeshes);
    if (layersState.magnetosphere) targets.push(...magnetoHitMeshes);

    if (targets.length === 0) {
      clearHover();
      return;
    }

    hoverCooldown -= dt;
    if (hoverCooldown > 0) return;
    hoverCooldown = 0.06;

    raycaster.setFromCamera(pointerNdc, globeCtx.camera);
    const hits = raycaster.intersectObjects(targets, false);

    if (hits.length > 0 && hits[0].object && hits[0].object.userData.layerFact) {
      const fact = hits[0].object.userData.layerFact;
      const id = `${fact.title}|${fact.badge}`;
      if (id !== currentHoverId) {
        currentHoverId = id;
        globeCtx.setHoverOverride(fact);
      }
      if (globeCtx.domElement) globeCtx.domElement.style.cursor = "pointer";
    } else {
      clearHover();
    }
  }

  /* -------------------------------------------------------------
     Synkronisering av synlighet når læreren slår lag av/på
     ------------------------------------------------------------- */
  function applyLayerVisibility() {
    if (!globeCtx) return;

    const showInt = layersState.interior;
    if (interiorGroup) interiorGroup.visible = showInt;
    if (globeCtx.surfaceMesh) globeCtx.surfaceMesh.visible = !showInt;
    if (globeCtx.cloudMesh) globeCtx.cloudMesh.visible = !showInt;

    if (tectonicsGroup) tectonicsGroup.visible = layersState.tectonics;
    if (currentsGroup) currentsGroup.visible = layersState.currents;
    if (magnetoGroup) magnetoGroup.visible = layersState.magnetosphere;
  }

  /* -------------------------------------------------------------
     Offentlig API kalt fra world-earth.js
     ------------------------------------------------------------- */
  window.HoverEarthLayers = {
    init(ctx) {
      if (initialized || !ctx) return;
      initialized = true;
      globeCtx = ctx;

      buildInteriorLayer();
      buildTectonicsLayer();
      buildCurrentsLayer();
      buildMagnetosphereLayer();
      bindPointerEvents();
      applyLayerVisibility();
    },

    setActive(isActive) {
      active = Boolean(isActive);
      if (!active) {
        pointerInside = false;
        clearHover();
      } else {
        applyLayerVisibility();
      }
    },

    setLayer(layerKey, enabled) {
      if (!(layerKey in layersState)) return;
      const wasOn = layersState[layerKey];
      layersState[layerKey] = Boolean(enabled);

      // Når Jordens indre slås på, vri snittet rett mot brukeren for umiddelbart innsyn
      if (layerKey === "interior" && !wasOn && layersState.interior && globeCtx && globeCtx.spinGroup) {
        globeCtx.spinGroup.rotation.y = Math.PI * 0.25;
      }

      clearHover();
      applyLayerVisibility();
    },

    update(dt, state) {
      if (!active || !initialized) return;
      animTime += dt;

      if (layersState.interior && innerCoreMesh) {
        innerCoreMesh.material.emissiveIntensity = 0.88 + Math.sin(animTime * 2.6) * 0.14;
      }

      if (layersState.tectonics && volcanoPointsMat) {
        volcanoPointsMat.size = 1.45 + Math.sin(animTime * 3.4) * 0.22;
      }

      if (layersState.currents) {
        updateCurrentArrows(animTime);
      }

      if (layersState.magnetosphere) {
        updateMagnetoSparks(animTime);
        for (let i = 0; i < auroraMeshes.length; i++) {
          const m = auroraMeshes[i];
          m.rotation.y += dt * (i === 0 ? 0.18 : -0.15);
          m.material.opacity = m.userData.baseOpacity + Math.sin(animTime * 2.8 + m.userData.phase) * 0.16;
        }
      }

      if (!state || !state.isPaused) {
        updateHoverRaycast(dt);
      }
    },

    drawMinimap(ctx, map, earthR) {
      const center = map.toMap(0, 0);

      if (layersState.magnetosphere) {
        ctx.save();
        ctx.strokeStyle = "rgba(96, 165, 250, 0.45)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(center.mx - earthR * 0.72, center.my, earthR * 0.75, earthR * 1.25, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(center.mx + earthR * 0.72, center.my, earthR * 0.75, earthR * 1.25, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (layersState.interior) {
        ctx.save();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(center.mx, center.my, Math.max(3, earthR * 0.28), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (layersState.tectonics) {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.65)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(center.mx, center.my, earthR + 1.5, -0.8, 1.4);
        ctx.stroke();
        ctx.restore();
      }

      if (layersState.currents) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 90, 54, 0.75)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(center.mx, center.my, earthR + 3.2, -2.5, -1.2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
        ctx.beginPath();
        ctx.arc(center.mx, center.my, earthR + 3.2, 0.8, 2.1);
        ctx.stroke();
        ctx.restore();
      }
    }
  };
})();