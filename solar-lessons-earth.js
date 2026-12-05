/* HoverSpace – SolarSpace Minikurs, pakke 1: Jord, Måne & Sol
   Registrerer 5 lette 3D-minikurs hos window.HoverSolarLessons:
   1. Månefaser
   2. Sol- og måneformørkelser
   3. Årstider (23,4°)
   4. Tidevann (flo og fjære)
   5. Theia (Månens opprinnelse) */
(function () {
  "use strict";

  if (!window.HoverSolarLessons) return;

  function formatMoonPhase(phaseRad) {
    const p = ((phaseRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pct = Math.round(((1 - Math.cos(p)) * 0.5) * 100);
    const deg = (p * 180) / Math.PI;

    let name = "Nymåne";
    if (deg < 22.5 || deg >= 337.5) name = "Nymåne";
    else if (deg < 67.5) name = "Voksende sigd";
    else if (deg < 112.5) name = "Første kvarter (voksende halvmåne)";
    else if (deg < 157.5) name = "Voksende måne";
    else if (deg < 202.5) name = "Fullmåne";
    else if (deg < 247.5) name = "Minkende måne";
    else if (deg < 292.5) name = "Siste kvarter (minkende halvmåne)";
    else name = "Minkende sigd";

    return { name, pct };
  }

  // Hjelper: parallelle solstrålelinjer fra venstre (-X) mot sentrum
  function makeSunrayBundle(THREE, helpers, xStart, xEnd, yOffsets, zOffsets) {
    const g = new THREE.Group();
    for (let i = 0; i < yOffsets.length; i++) {
      const pts = [
        new THREE.Vector3(xStart, yOffsets[i], zOffsets[i]),
        new THREE.Vector3(xEnd, yOffsets[i], zOffsets[i])
      ];
      g.add(helpers.makeCurveLine(pts, 0xfde047, 0.28, true));
    }
    return g;
  }

  /* =============================================================
     1. MÅNEFASER
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "moon-phases",
    order: 1,
    group: "Jord, Måne & Sol",
    title: "Månefaser",
    subtitle: "Hvorfor Månen skifter form sett fra Jorda",
    accent: "#e2e8f0",
    // dirPos y = -32 kompenserer for ECLIPTIC_Y=32 så sollyset kommer helt vannrett fra -X
    lighting: { ambient: 0.20, dirIntensity: 1.65, dirPos: [-110, -32, 0], pointIntensity: 0 },
    recommendedPos: [0, 26, 22],
    cameraLiftY: 16,
    overviewHeight: 50,
    steps: [
      {
        title: "1. Halve Månen er alltid belyst",
        text: "Sollyset kommer inn fra venstre. Både Jorda og Månen har derfor alltid én lys dagside og én mørk nattside – uansett hvor Månen er i banen sin.",
        highlight: "Tips til klassen: Fly rett over systemet eller bak Jorda for å se hvordan dagsiden på Månen skifter vinkel mot oss."
      },
      {
        title: "2. Nymåne → Første kvarter",
        text: "Når Månen står mellom Solen og Jorda, vender den mørke nattsiden mot oss (nymåne). Etter hvert som den glir videre, dukker den opplyste kanten opp som en voksende sigd og halvmåne.",
        highlight: "Huskeregel: Når månesigden vokser på den nordlige halvkule, ser vi den høyre siden belyst."
      },
      {
        title: "3. Fullmåne",
        text: "Når Månen er på motsatt side av Jorda i forhold til Solen, ser vi rett inn på hele den opplyste dagsiden – da er det fullmåne.",
        highlight: "Månen lyser ikke av seg selv – den fungerer som et speil for sollyset."
      },
      {
        title: "4. Siste kvarter og én måned",
        text: "På vei tilbake mot Solen minker den synlige delen av dagsiden (siste kvarter og minkende sigd). Fra nymåne til neste nymåne tar det ca. 29,5 døgn.",
        highlight: "Ordet «måned» kommer faktisk fra tiden Månen bruker på én runde gjennom fasene sine."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const ORBIT_R = 16.0;

      // Sol til venstre + tydelige solstråler
      const sun = helpers.makeSunVisual(5.2);
      sun.position.set(-44, 0, 0);
      group.add(sun);

      const sunLabel = helpers.makeLabelSprite("Solen (sollys →)", "#fef08a", "rgba(30, 20, 8, 0.78)", 9.5);
      sunLabel.position.set(-44, 8.2, 0);
      group.add(sunLabel);

      group.add(makeSunrayBundle(THREE, helpers, -36, -18, [0, 3.8, -3.8], [0, 6, -6]));

      // Jorda i sentrum
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(4.6, 32, 22),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      group.add(earth);

      // Månebane + Månen
      group.add(helpers.makeOrbitRing(ORBIT_R, 0x94a3b8, 0.45, 96));

      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeCraterTexture(707, "#d8d8d2", "#6b7078", "#f1f5f9", 9) })
      );
      group.add(moon);

      // Siktelinje fra Jorda til Månen
      const sightGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(ORBIT_R, 0, 0)
      ]);
      const sightLine = new THREE.Line(
        sightGeo,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })
      );
      group.add(sightLine);

      let moonAngle = Math.PI * 1.25;

      function syncMoon() {
        const mx = Math.cos(moonAngle) * ORBIT_R;
        const mz = -Math.sin(moonAngle) * ORBIT_R;
        moon.position.set(mx, 0, mz);
        moon.rotation.y = moonAngle + Math.PI;
        const pos = sightGeo.attributes.position;
        pos.setXYZ(1, mx, 0, mz);
        pos.needsUpdate = true;
      }

      syncMoon();

      return {
        group,
        onStepChange(stepIdx) {
          if (stepIdx === 0) moonAngle = Math.PI * 1.25;      // Voksende sigd
          else if (stepIdx === 1) moonAngle = Math.PI * 1.02; // Rett ved nymåne -> mot 1. kvarter
          else if (stepIdx === 2) moonAngle = -0.18;          // Inn mot fullmåne
          else if (stepIdx === 3) moonAngle = Math.PI * 0.45; // Siste kvarter
          syncMoon();
        },
        update(dt) {
          earth.rotation.y += dt * 0.35;
          moonAngle = (moonAngle + dt * 0.32) % (Math.PI * 2);
          syncMoon();
        },
        getLiveReadout() {
          const info = formatMoonPhase(moonAngle - Math.PI);
          return `Fase sett fra Jorda akkurat nå: ${info.name} (${info.pct} % belyst)`;
        },
        getSolidBodies() {
          return [
            { x: 0, y: 0, z: 0, r: 4.6 },
            { x: moon.position.x, y: 0, z: moon.position.z, r: 1.75 }
          ];
        }
      };
    }
  });

  /* =============================================================
     2. SOL- OG MÅNEFORMØRKELSER
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "eclipses",
    order: 2,
    group: "Jord, Måne & Sol",
    title: "Sol- og måneformørkelser",
    subtitle: "Skyggekjegler, blodmåne og vippet månebane",
    accent: "#f97316",
    lighting: { ambient: 0.22, dirIntensity: 1.60, dirPos: [-110, -32, 0], pointIntensity: 0 },
    recommendedPos: [4, 14, 38],
    cameraLiftY: 2,
    overviewHeight: 52,
    steps: [
      {
        title: "1. Solformørkelse (Månen skygger for Jorda)",
        text: "Når Månen glir rett mellom Solen og Jorda, kaster den en smal, skarp skyggekjegle ned på jordoverflaten. Inne i den mørke flekken blir det plutselig natt midt på dagen.",
        highlight: "Se den mørke skyggeflekken som beveger seg over dagsiden av Jorda."
      },
      {
        title: "2. Måneformørkelse og «blodmåne»",
        text: "Når Månen går inn i Jordas store kjerneskygge på nattsiden, forsvinner det direkte sollyset. Rødt sollys som bøyes gjennom Jordas atmosfære gir Månen en kobberrød glød.",
        highlight: "En måneformørkelse kan vare i flere timer og ses fra hele nattsiden av Jorda."
      },
      {
        title: "3. Hvorfor skjer det ikke hver måned?",
        text: "Månebanen heller 5,1° i forhold til Jordas bane rundt Solen (her litt forsterket så vinkelen synes godt). Som oftest passerer Månen derfor rett over eller under skyggekjeglene.",
        highlight: "Svev ned til siden for å se hvordan Månen bommer på Jordas skygge når banen er vippet."
      },
      {
        title: "4. Knutepunktene i banen",
        text: "Kun to ganger i året peker krysningspunktene (knutepunktene) på den vippede banen mot Solen. Først når nymåne eller fullmåne treffer her, får vi formørkelse.",
        highlight: "Derfor har vi vanligvis bare 2 til 5 sol- og måneformørkelser i løpet av et helt år."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const ORBIT_R = 16.0;

      const sun = helpers.makeSunVisual(5.4);
      sun.position.set(-46, 0, 0);
      group.add(sun);

      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 32, 22),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      group.add(earth);

      // Jordas kjerneskygge (umbra) og halvskygge (penumbra) bak Jorda mot +X
      const earthUmbra = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 4.15, 25, 28, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x020617,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      earthUmbra.rotation.z = -Math.PI / 2;
      earthUmbra.position.x = 12.5;
      group.add(earthUmbra);

      const earthPenumbra = new THREE.Mesh(
        new THREE.CylinderGeometry(7.2, 4.2, 25, 28, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x1e293b,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      earthPenumbra.rotation.z = -Math.PI / 2;
      earthPenumbra.position.x = 12.5;
      group.add(earthPenumbra);

      const umbraLabel = helpers.makeLabelSprite("Jordas skyggekjegle", "#cbd5e1", "rgba(15, 23, 42, 0.78)", 9.5);
      umbraLabel.position.set(17, 5.8, 0);
      group.add(umbraLabel);

      // Månebane i egen tilt-gruppe så steg 3/4 kan vippe banen
      const orbitTiltGroup = new THREE.Group();
      group.add(orbitTiltGroup);

      const orbitRing = helpers.makeOrbitRing(ORBIT_R, 0xfdba74, 0.5, 96);
      orbitTiltGroup.add(orbitRing);

      // Referansering i ekliptikkplanet for å vise vinkelen i steg 3/4
      const flatRefRing = helpers.makeOrbitRing(ORBIT_R, 0x64748b, 0.35, 96);
      flatRefRing.visible = false;
      group.add(flatRefRing);

      const moonMat = new THREE.MeshLambertMaterial({
        map: helpers.makeCraterTexture(717, "#d4d4ce", "#6b7078", "#f1f5f9", 8),
        emissive: 0x991b1b,
        emissiveIntensity: 0
      });
      const moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 18), moonMat);
      group.add(moon);

      // Månens skyggekjegle (peker alltid mot +X fra Månen)
      const moonShadowCone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 1.48, 15.5, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x020617,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      moonShadowCone.rotation.z = -Math.PI / 2;
      group.add(moonShadowCone);

      // Mørk skyggeprikk på dagsiden av Jorda ved solformørkelse
      const earthSpot = new THREE.Mesh(
        new THREE.CircleGeometry(1.35, 24),
        new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.85, depthWrite: false })
      );
      earthSpot.rotation.y = -Math.PI / 2;
      earthSpot.position.set(-4.26, 0, 0);
      earthSpot.visible = false;
      group.add(earthSpot);

      let step = 0;
      let phaseT = 0;
      let currentReadout = "";

      function syncPositions() {
        let angle = Math.PI;
        let tiltRad = 0;

        if (step === 0) {
          // Pendler rolig gjennom solformørkelse på dagsiden
          angle = Math.PI + Math.sin(phaseT * 0.55) * 0.42;
          tiltRad = 0;
        } else if (step === 1) {
          // Pendler rolig gjennom Jordas kjerneskygge på nattsiden
          angle = Math.sin(phaseT * 0.55) * 0.48;
          tiltRad = 0;
        } else if (step === 2) {
          // Vippet bane (overdrevet til 18° for klar 3D-visualisering av 5,1°)
          tiltRad = THREE.MathUtils.degToRad(18);
          angle = Math.PI + Math.sin(phaseT * 0.45) * 0.55;
        } else {
          tiltRad = THREE.MathUtils.degToRad(18);
          angle = phaseT * 0.42;
        }

        orbitTiltGroup.rotation.z = tiltRad;
        flatRefRing.visible = step >= 2;

        // Beregn Månens 3D-posisjon i den (eventuelt) vippede banen
        const lx = Math.cos(angle) * ORBIT_R;
        const lz = -Math.sin(angle) * ORBIT_R;
        const mx = lx * Math.cos(tiltRad);
        const my = lx * Math.sin(tiltRad);
        const mz = lz;

        moon.position.set(mx, my, mz);
        moon.rotation.y = angle + Math.PI;

        moonShadowCone.position.set(mx + 7.75, my, mz);

        // Sjekk solformørkelse (Månen foran Jorda mot -X)
        const solarAlign = Math.hypot(my, mz);
        const isSolarEclipse = mx < -6 && solarAlign < 3.6;
        earthSpot.visible = isSolarEclipse;
        if (isSolarEclipse) {
          const hitX = -Math.sqrt(Math.max(1.0, 4.26 * 4.26 - my * my - mz * mz));
          earthSpot.position.set(hitX, my, mz);
          earthSpot.lookAt(hitX * 2, my * 2, mz * 2);
        }

        // Sjekk måneformørkelse (Månen inni Jordas skyggekjegle mot +X)
        const lunarAlign = Math.hypot(my, mz);
        const inUmbra = mx > 6 && lunarAlign < 2.9;
        const inPenumbra = mx > 6 && lunarAlign < 5.0;
        moonMat.emissiveIntensity = inUmbra ? 0.82 : (inPenumbra ? 0.25 : 0);
        moonMat.color.setHex(inUmbra ? 0xd97757 : 0xffffff);

        if (isSolarEclipse && solarAlign < 1.2) {
          currentReadout = "Total solformørkelse: Månens kjerneskygge treffer dagsiden av Jorda!";
        } else if (isSolarEclipse) {
          currentReadout = "Delvis solformørkelse: Måneskyggen stryker over Jorda.";
        } else if (inUmbra) {
          currentReadout = "Total måneformørkelse (blodmåne): Månen ligger helt inne i Jordas skygge.";
        } else if (step >= 2) {
          currentReadout = `Vippet månebane (5,1° i virkeligheten): Månen passerer ${my >= 0 ? "over" : "under"} skyggelinjen.`;
        } else {
          currentReadout = "Månen beveger seg inn mot skyggelinjen mellom Solen og Jorda.";
        }
      }

      syncPositions();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          phaseT = 0;
          syncPositions();
        },
        update(dt) {
          earth.rotation.y += dt * 0.28;
          phaseT += dt;
          syncPositions();
        },
        getLiveReadout() {
          return currentReadout;
        },
        getSolidBodies() {
          return [
            { x: 0, y: 0, z: 0, r: 4.2 },
            { x: moon.position.x, y: moon.position.y, z: moon.position.z, r: 1.5 }
          ];
        }
      };
    }
  });

  /* =============================================================
     3. ÅRSTIDER (23,4° AKSEHELLING)
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "seasons",
    order: 3,
    group: "Jord, Måne & Sol",
    title: "Årstider (23,4°)",
    subtitle: "Hvorfor aksehellingen – ikke avstanden – gir årstider",
    accent: "#38bdf8",
    lighting: { ambient: 0.26, dirIntensity: 0, pointIntensity: 2.15, pointPos: [0, 0, 0] },
    recommendedPos: [0, 28, 36],
    cameraLiftY: 16,
    overviewHeight: 68,
    steps: [
      {
        title: "1. Fast aksehelling på 23,4°",
        text: "Jordaksen peker alltid i samme retning i verdensrommet (mot Nordstjernen) gjennom hele året. Det er denne vinkelen – ikke hvor nærme Solen vi er – som skaper årstidene.",
        highlight: "Se den hvite aksepinnen: Den vipper aldri over, men peker mot samme side hele runden rundt Solen."
      },
      {
        title: "2. Sommersolverv i nord (21. juni)",
        text: "Her heller den nordlige halvkule mot Solen. Solstrålene treffer brattere og fordeler varmen på et mindre område, samtidig som Nordpolen har midnattssol hele døgnet.",
        highlight: "Samtidig heller den sørlige halvkule bort fra Solen – i Australia er det midt på vinteren!"
      },
      {
        title: "3. Vintersolverv i nord (21. desember)",
        text: "Et halvt år senere heller den nordlige halvkule bort fra Solen. Solstrålene treffer på skrå, dagene er korte og lengst nord er det mørketid.",
        highlight: "Overraskende fakta: I januar er Jorda faktisk litt nærmere Solen enn i juli – likevel har vi vinter i Norge!"
      },
      {
        title: "4. Vår- og høstjevndøgn (mars & september)",
        text: "Halvveis mellom sommer og vinter heller aksen verken mot eller bort fra Solen. Sollyset treffer rett på ekvator, og dag og natt er omtrent like lange over hele kloden.",
        highlight: "Svev nærme Jorda for å se hvordan lysgrensen går rett fra Nordpolen til Sydpolen."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const SUN_R = 3.8;
      const ORBIT_R = 23.0;
      const TILT_RAD = THREE.MathUtils.degToRad(23.4);

      // Kompakt Sol i midten med god plass innenfor jordbanen
      group.add(helpers.makeSunVisual(SUN_R));
      group.add(helpers.makeOrbitRing(ORBIT_R, 0x7dd3fc, 0.42, 112));

      // Fire tydelige årstidsmarkører langs banen
      const seasonMarks = [
        { a: Math.PI,       text: "Juni • Sommer (N)", col: "#fde047" },
        { a: Math.PI * 1.5, text: "Sept • Høst (N)",   col: "#fdba74" },
        { a: 0,             text: "Des • Vinter (N)",  col: "#93c5fd" },
        { a: Math.PI * 0.5, text: "Mars • Vår (N)",    col: "#86efac" }
      ];
      seasonMarks.forEach((m) => {
        const sx = Math.cos(m.a) * ORBIT_R;
        const sz = -Math.sin(m.a) * ORBIT_R;
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 10, 8),
          new THREE.MeshBasicMaterial({ color: m.col })
        );
        dot.position.set(sx, 0, sz);
        group.add(dot);

        const lbl = helpers.makeLabelSprite(m.text, m.col, "rgba(10, 18, 34, 0.82)", 9.8);
        lbl.position.set(sx * 1.18, 5.8, sz * 1.18);
        group.add(lbl);
      });

      // Jorda i egen gruppe der aksehellingen ALLTID peker mot +X (uendret i rommet)
      const earthPosGroup = new THREE.Group();
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = -TILT_RAD; // Nordpolen heller mot +X
      earthPosGroup.add(tiltGroup);

      const earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(3.8, 32, 22),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      tiltGroup.add(earthMesh);

      // Synlig aksepinne med rød nordpol-kupp og blå sydpol-kupp
      const axisRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 11.2, 10),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      const northCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xf87171 })
      );
      northCap.position.y = 5.6;
      const eqRing = helpers.makeOrbitRing(4.15, 0xfef08a, 0.65, 48);
      tiltGroup.add(axisRod, northCap, eqRing);

      group.add(earthPosGroup);

      // Tre solstråler fra Solen mot Jorda
      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(ORBIT_R, 0, 0),
        new THREE.Vector3(0, 1.8, 0), new THREE.Vector3(ORBIT_R, 1.8, 0),
        new THREE.Vector3(0, -1.8, 0), new THREE.Vector3(ORBIT_R, -1.8, 0)
      ]);
      const rayLines = new THREE.LineSegments(
        rayGeo,
        new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.45 })
      );
      group.add(rayLines);

      let orbitAngle = Math.PI * 0.78;
      let holdSlow = false;

      function syncEarth() {
        const ex = Math.cos(orbitAngle) * ORBIT_R;
        const ez = -Math.sin(orbitAngle) * ORBIT_R;
        earthPosGroup.position.set(ex, 0, ez);

        const ux = ex / ORBIT_R;
        const uz = ez / ORBIT_R;
        const pos = rayGeo.attributes.position;
        const startR = SUN_R + 0.8;
        const endR = ORBIT_R - 4.1;
        const ys = [0, 2.0, -2.0];
        for (let i = 0; i < 3; i++) {
          pos.setXYZ(i * 2, ux * startR, ys[i], uz * startR);
          pos.setXYZ(i * 2 + 1, ux * endR, ys[i], uz * endR);
        }
        pos.needsUpdate = true;
      }

      syncEarth();

      return {
        group,
        onStepChange(stepIdx) {
          holdSlow = stepIdx > 0;
          if (stepIdx === 0) orbitAngle = Math.PI * 0.78;
          else if (stepIdx === 1) orbitAngle = Math.PI;       // Sommersolverv i nord
          else if (stepIdx === 2) orbitAngle = 0;             // Vintersolverv i nord
          else if (stepIdx === 3) orbitAngle = Math.PI * 0.5; // Vårjevndøgn
          syncEarth();
        },
        update(dt) {
          earthMesh.rotation.y += dt * 1.15;
          const speed = holdSlow ? 0.08 : 0.28;
          orbitAngle = (orbitAngle + dt * speed) % (Math.PI * 2);
          syncEarth();
        },
        getLiveReadout() {
          const a = ((orbitAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const deg = (a * 180) / Math.PI;
          if (deg >= 135 && deg < 225) return "Nordlig halvkule: Sommer (Nordpolen heller mot Solen – midnattssol)";
          if (deg >= 225 && deg < 315) return "Nordlig halvkule: Høstjevndøgn (lik dag og natt over hele Jorda)";
          if (deg >= 45 && deg < 135) return "Nordlig halvkule: Vårjevndøgn (lik dag og natt over hele Jorda)";
          return "Nordlig halvkule: Vinter (Nordpolen heller bort fra Solen – mørketid)";
        },
        getSolidBodies() {
          return [
            { x: 0, y: 0, z: 0, r: SUN_R },
            { x: earthPosGroup.position.x, y: 0, z: earthPosGroup.position.z, r: 3.8 }
          ];
        }
      };
    }
  });

  /* =============================================================
     4. TIDEVANN (FLO OG FJÆRE)
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "tides",
    order: 4,
    group: "Jord, Måne & Sol",
    title: "Tidevann (flo og fjære)",
    subtitle: "Vannbuler, to høyvann i døgnet, springflo og nipflo",
    accent: "#0ea5e9",
    lighting: { ambient: 0.28, dirIntensity: 1.50, dirPos: [-110, -32, 0], pointIntensity: 0 },
    recommendedPos: [0, 28, 20],
    cameraLiftY: 20,
    overviewHeight: 54,
    steps: [
      {
        title: "1. To vannbuler rundt Jorda",
        text: "Månens tyngdekraft trekker havvannet mot seg på siden som vender mot Månen. På motsatt side oppstår en nesten like stor bule fordi Jorda trekkes litt mer enn vannet lengst unna (treghet).",
        highlight: "Legg merke til at det blå vannskallet har to tydelige topper (flo) og to flate sider (fjære)."
      },
      {
        title: "2. To flo og to fjære i døgnet",
        text: "Jorda roterer én gang i døgnet under de to vannbulene. Følg det oransje kystpunktet på jordoverflaten: Det sveiper gjennom høyvann to ganger og lavvann to ganger på hver runde!",
        highlight: "Fordi Månen flytter seg litt videre i banen sin hvert døgn, kommer flo ca. 50 minutter senere hver dag."
      },
      {
        title: "3. Springflo (ekstra stort tidevann)",
        text: "Ved nymåne og fullmåne står Solen, Jorda og Månen på rett linje. Da drar både Solen og Månen i samme retning – vannbulen strekker seg ekstra mye og vi får springflo.",
        highlight: "Ved springflo blir både høyvannet høyere og lavvannet lavere enn vanlig."
      },
      {
        title: "4. Nipflo (roligere tidevann)",
        text: "Ved første og siste kvarter står Månen i 90° vinkel i forhold til Solen. Solens trekk motvirker litt av Månens vannbule, så forskjellen mellom flo og fjære blir mindre (nipflo).",
        highlight: "Tidevannet fortsetter alltid, men forskjellen mellom høyvann og lavvann er tydelig dempet."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const EARTH_R = 4.9;
      const MOON_R_ORBIT = 18.5;

      // Solen langt til venstre (for springflo / nipflo)
      const sun = helpers.makeSunVisual(4.8);
      sun.position.set(-44, 0, 0);
      group.add(sun);

      const sunLabel = helpers.makeLabelSprite("Solen", "#fef08a", "rgba(30, 20, 8, 0.78)", 6.5);
      sunLabel.position.set(-44, 7.2, 0);
      group.add(sunLabel);

      // Jorda + tydelig oransje kystmarkør ved ekvator/Norge-siden
      const earthGroup = new THREE.Group();
      const earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_R, 32, 22),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      earthGroup.add(earthMesh);

      const coastPin = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      coastPin.position.set(EARTH_R + 0.12, 0.35, 0);
      earthGroup.add(coastPin);
      group.add(earthGroup);

      // Halvgjennomsiktig vannskall (vannbulene peker alltid mot/bort fra Månen)
      const tideGroup = new THREE.Group();
      const waterShell = new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_R + 0.25, 32, 22),
        new THREE.MeshLambertMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.32,
          transparent: true,
          opacity: 0.44,
          depthWrite: false
        })
      );
      tideGroup.add(waterShell);

      // Tydelig ekvator-kontur rundt vannbulen så formen synes ekstra godt
      const bulgeRing = helpers.makeOrbitRing(EARTH_R + 0.30, 0xbae6fd, 0.75, 72);
      tideGroup.add(bulgeRing);

      const floNearLbl = helpers.makeLabelSprite("FLO (høyvann)", "#7dd3fc", "rgba(8, 28, 48, 0.82)", 7.8);
      floNearLbl.position.set(8.2, 2.2, 0);
      const floFarLbl = helpers.makeLabelSprite("FLO (motsatt side)", "#7dd3fc", "rgba(8, 28, 48, 0.82)", 8.8);
      floFarLbl.position.set(-8.6, 2.2, 0);
      const fjareLbl = helpers.makeLabelSprite("FJÆRE", "#cbd5e1", "rgba(15, 23, 42, 0.78)", 5.6);
      fjareLbl.position.set(0, 1.6, 6.9);
      tideGroup.add(floNearLbl, floFarLbl, fjareLbl);

      group.add(tideGroup);

      // Månebane + Månen + trekklinje
      group.add(helpers.makeOrbitRing(MOON_R_ORBIT, 0x94a3b8, 0.38, 96));

      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeCraterTexture(733, "#d6d6d0", "#6b7078", "#f1f5f9", 8) })
      );
      group.add(moon);

      const pullGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(MOON_R_ORBIT, 0, 0)
      ]);
      const pullLine = new THREE.Line(
        pullGeo,
        new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.9, gapSize: 0.55, transparent: true, opacity: 0.75 })
      );
      group.add(pullLine);

      let step = 0;
      let earthRot = 0;
      let moonAngle = 0.25;
      let bulgeStrength = 1.28;

      function syncTides() {
        const mx = Math.cos(moonAngle) * MOON_R_ORBIT;
        const mz = -Math.sin(moonAngle) * MOON_R_ORBIT;
        moon.position.set(mx, 0, mz);
        moon.rotation.y = moonAngle + Math.PI;

        // Springflo ved 0 eller PI, nipflo ved PI/2 eller 3*PI/2
        const alignCos2 = Math.pow(Math.cos(moonAngle), 2); // 1 ved springflo, 0 ved nipflo
        bulgeStrength = 1.15 + alignCos2 * 0.24; // 1.15 (nipflo) til 1.39 (springflo)
        const pinch = 0.95 - alignCos2 * 0.05;

        tideGroup.rotation.y = moonAngle;
        waterShell.scale.set(bulgeStrength, pinch, pinch);
        bulgeRing.scale.set(bulgeStrength, 1, pinch);

        earthGroup.rotation.y = earthRot;

        const pos = pullGeo.attributes.position;
        pos.setXYZ(0, Math.cos(moonAngle) * (EARTH_R * bulgeStrength), 0, -Math.sin(moonAngle) * (EARTH_R * bulgeStrength));
        pos.setXYZ(1, mx, 0, mz);
        pos.needsUpdate = true;
        pullLine.computeLineDistances();
      }

      syncTides();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          if (stepIdx === 0) moonAngle = 0.25;
          else if (stepIdx === 1) moonAngle = 0.20;
          else if (stepIdx === 2) moonAngle = 0.0;           // Fullmåne / rett linje = Springflo
          else if (stepIdx === 3) moonAngle = Math.PI * 0.5; // 90° mot Solen = Nipflo
          syncTides();
        },
        update(dt) {
          earthRot = (earthRot + dt * (step === 1 ? 0.85 : 0.55)) % (Math.PI * 2);
          if (step === 0 || step === 1) {
            moonAngle = (moonAngle + dt * 0.08) % (Math.PI * 2);
          } else if (step === 2) {
            moonAngle = Math.sin(earthRot * 0.25) * 0.10;
          } else if (step === 3) {
            moonAngle = Math.PI * 0.5 + Math.sin(earthRot * 0.25) * 0.10;
          }
          syncTides();
        },
        getLiveReadout() {
          const rel = earthRot - moonAngle;
          const level = Math.pow(Math.cos(rel), 2); // 1 = topp av flo, 0 = bunn av fjære
          const stateTxt = level > 0.65 ? "FLO (høyvann)" : (level < 0.35 ? "FJÆRE (lavvann)" : "Stigende / synkende sjø");
          const alignCos2 = Math.pow(Math.cos(moonAngle), 2);
          const typeTxt = alignCos2 > 0.72 ? "Springflo (Sol + Måne på linje)" : (alignCos2 < 0.28 ? "Nipflo (90° vinkel)" : "Normalt tidevann");
          return `Oransje kystpunkt: ${stateTxt}  •  ${typeTxt}`;
        },
        getSolidBodies() {
          return [
            { x: 0, y: 0, z: 0, r: EARTH_R },
            { x: moon.position.x, y: 0, z: moon.position.z, r: 1.55 }
          ];
        }
      };
    }
  });

  /* =============================================================
     5. THEIA (MÅNENS OPPRINNELSE)
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "theia",
    order: 5,
    group: "Jord, Måne & Sol",
    title: "Theia (Månens opprinnelse)",
    subtitle: "Kjempekollisjonen som skapte Månen for 4,5 mrd. år siden",
    accent: "#f59e0b",
    lighting: { ambient: 0.32, dirIntensity: 1.35, dirPos: [-80, -18, 50], pointIntensity: 0 },
    recommendedPos: [0, 24, 30],
    cameraLiftY: 12,
    overviewHeight: 54,
    steps: [
      {
        title: "1. Kollisjonskurs (4,5 milliarder år siden)",
        text: "Tidlig i solsystemets historie fantes en protoplanet på størrelse med Mars – kalt Theia. Banen dens krysset den unge, varme ur-Jorda.",
        highlight: "Følg den røde banen mens Theia svinger inn mot et skrått treff på ur-Jorda."
      },
      {
        title: "2. Kjempesammenstøtet",
        text: "Theia traff ur-Jorda i over 35 000 km/t! Begge klodene smeltet delvis, og enorme mengder varm stein og gass ble slynget ut i bane rundt Jorda.",
        highlight: "Sammenstøtet ga sannsynligvis Jorda sin aksehelling på 23,4° – og dermed årstidene våre!"
      },
      {
        title: "3. Den glødende vrakringen",
        text: "Materialet som ble kastet ut la seg i en bred, glødende ring av stein, støv og størknet magma rundt den rødglødende ur-Jorda.",
        highlight: "Steiner fra Månen (hentet under Apollo-ferdene) har nesten identisk kjemi som jordskorpen – et sterkt bevis for teorien."
      },
      {
        title: "4. Månen samler seg og Jorda kjøles ned",
        text: "Over hundrevis av år trakk tyngdekraften vrakrestene sammen til vår egen Måne. Etter hvert kjølte Jorda seg ned og fikk hav, atmosfære og liv.",
        highlight: "Den nyfødte Månen lå mye nærmere Jorda enn i dag – og fjerner seg fortsatt med ca. 3,8 cm i året."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const rng = helpers.makeRng(4500);
      const DEBRIS_COUNT = 140;

      // Ur-Jorda / moderne Jorda (skifter varmegrad gjennom stegene)
      const earthTex = helpers.makeEarthAtlasTexture();
      const earthMat = new THREE.MeshLambertMaterial({
        map: earthTex,
        color: 0xffb38a,
        emissive: 0x9a3412,
        emissiveIntensity: 0.35
      });
      const earth = new THREE.Mesh(new THREE.SphereGeometry(5.0, 32, 22), earthMat);
      group.add(earth);

      // Theia (Mars-stor protoplanet)
      const theia = new THREE.Mesh(
        new THREE.SphereGeometry(2.55, 24, 18),
        new THREE.MeshLambertMaterial({
          map: helpers.makeCraterTexture(515, "#c9643b", "#7c2d12", "#f59e0b", 6),
          emissive: 0x7c2d12,
          emissiveIntensity: 0.2
        })
      );
      group.add(theia);

      // Kollisjonskurve for steg 0 og 1
      const impactCurvePts = [];
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const x = THREE.MathUtils.lerp(-28, -4.4, u);
        const z = THREE.MathUtils.lerp(14, 3.3, u) - Math.sin(u * Math.PI) * 3.0;
        impactCurvePts.push(new THREE.Vector3(x, 0, z));
      }
      const pathLine = helpers.makeCurveLine(impactCurvePts, 0xf97316, 0.55, true);
      group.add(pathLine);

      // Eksplosjonsglorie ved treffpunktet
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({
        map: helpers.makeGlowTexture("rgba(255, 250, 220, 0.98)", "rgba(251, 146, 60, 0.72)", "rgba(220, 38, 38, 0.18)"),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      flash.position.set(-4.2, 0.4, 3.1);
      flash.scale.set(14, 14, 1);
      group.add(flash);

      // Vrakring (1 InstancedMesh = 1 tegnekall for 140 vrakbiter)
      const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
      const debrisMat = new THREE.MeshLambertMaterial({
        color: 0xfdba74,
        emissive: 0xea580c,
        emissiveIntensity: 0.45
      });
      const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
      const debrisSeeds = [];
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        debrisSeeds.push({
          radius: 8.8 + rng() * 11.5,
          angle: rng() * Math.PI * 2,
          speed: 0.35 + rng() * 0.45,
          yOff: (rng() - 0.5) * 2.2,
          scale: 0.45 + rng() * 1.15,
          rx: rng() * Math.PI,
          ry: rng() * Math.PI
        });
      }
      group.add(debrisMesh);

      // Den nye Månen som vokser frem i steg 4
      const newMoon = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeCraterTexture(799, "#d4d4ce", "#6b7078", "#efefef", 8) })
      );
      newMoon.visible = false;
      group.add(newMoon);

      const tempM = new THREE.Matrix4();
      const tempP = new THREE.Vector3();
      const tempQ = new THREE.Quaternion();
      const tempE = new THREE.Euler();
      const tempS = new THREE.Vector3();

      let step = 0;
      let localT = 0;
      let moonOrbitA = 0.6;

      function updateDebris(spreadFactor, visibleCount, coolFactor) {
        debrisMesh.visible = visibleCount > 0;
        debrisMesh.count = visibleCount;
        if (visibleCount <= 0) return;

        debrisMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 0.08, coolFactor);
        debrisMat.color.setHex(coolFactor > 0.6 ? 0xcbd5e1 : 0xfdba74);

        const moonX = Math.cos(moonOrbitA) * 15.5;
        const moonZ = -Math.sin(moonOrbitA) * 15.5;

        for (let i = 0; i < visibleCount; i++) {
          const d = debrisSeeds[i];
          const a = d.angle + localT * d.speed;
          const r = d.radius * spreadFactor;
          let px = Math.cos(a) * r;
          let py = d.yOff * spreadFactor;
          let pz = -Math.sin(a) * r;

          // I steg 4 trekkes deler av vrakbitene inn mot den nye Månen
          if (coolFactor > 0.15) {
            const pull = Math.min(0.75, coolFactor * 0.65);
            px = THREE.MathUtils.lerp(px, moonX, pull * (i % 3 === 0 ? 1 : 0.35));
            pz = THREE.MathUtils.lerp(pz, moonZ, pull * (i % 3 === 0 ? 1 : 0.35));
          }

          tempP.set(px, py, pz);
          tempE.set(d.rx + localT, d.ry + localT * 1.2, 0);
          tempQ.setFromEuler(tempE);
          const sc = d.scale * (1 - coolFactor * 0.35);
          tempS.set(sc, sc, sc);
          tempM.compose(tempP, tempQ, tempS);
          debrisMesh.setMatrixAt(i, tempM);
        }
        debrisMesh.instanceMatrix.needsUpdate = true;
      }

      function syncScene() {
        earth.rotation.y = localT * 0.35;

        if (step === 0) {
          // Theia nærmer seg langs banen i rolig loop
          const u = (localT * 0.18) % 1;
          const idxF = u * (impactCurvePts.length - 1);
          const idx = Math.min(impactCurvePts.length - 2, Math.floor(idxF));
          const frac = idxF - idx;
          theia.visible = true;
          theia.position.lerpVectors(impactCurvePts[idx], impactCurvePts[idx + 1], frac);
          theia.rotation.y = localT * 0.6;
          pathLine.visible = true;
          flash.material.opacity = 0;
          newMoon.visible = false;
          earth.rotation.z = 0;
          earthMat.color.setHex(0xe29d7a);
          earthMat.emissiveIntensity = 0.28;
          updateDebris(0.2, 0, 0);
        } else if (step === 1) {
          // Selve sammenstøtet (loop over 5 sekunder)
          const cycle = (localT % 5.0) / 5.0;
          pathLine.visible = cycle < 0.32;
          if (cycle < 0.32) {
            const u = cycle / 0.32;
            const posIdx = Math.min(impactCurvePts.length - 1, Math.floor(u * (impactCurvePts.length - 1)));
            theia.visible = true;
            theia.position.copy(impactCurvePts[posIdx]);
            flash.material.opacity = 0;
            earthMat.emissiveIntensity = 0.32;
            updateDebris(0.3, 0, 0);
          } else {
            const after = (cycle - 0.32) / 0.68;
            theia.visible = false;
            const glowPulse = Math.max(0, 1 - after * 1.35);
            flash.material.opacity = glowPulse;
            const fScale = 12 + after * 18;
            flash.scale.set(fScale, fScale, 1);
            earth.rotation.z = -THREE.MathUtils.degToRad(23.4 * Math.min(1, after * 2.0));
            earthMat.color.setHex(0xff8c5a);
            earthMat.emissiveIntensity = 0.38 + glowPulse * 0.55;
            updateDebris(0.45 + after * 0.65, DEBRIS_COUNT, 0);
          }
          newMoon.visible = false;
        } else if (step === 2) {
          // Glødende vrakring rundt rødglødende ur-Jorda
          theia.visible = false;
          pathLine.visible = false;
          flash.material.opacity = 0;
          newMoon.visible = false;
          earth.rotation.z = -THREE.MathUtils.degToRad(23.4);
          earthMat.color.setHex(0xffa478);
          earthMat.emissiveIntensity = 0.45;
          updateDebris(1.0, DEBRIS_COUNT, 0.1);
        } else {
          // Månen samler seg, ringen tynnes ut og Jorda kjøles ned til blå-grønn klode
          const progress = Math.min(1, localT / 8.0);
          theia.visible = false;
          pathLine.visible = false;
          flash.material.opacity = 0;
          earth.rotation.z = -THREE.MathUtils.degToRad(23.4);

          const cCool = new THREE.Color(0xffb38a).lerp(new THREE.Color(0xffffff), progress);
          earthMat.color.copy(cCool);
          earthMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 0.02, progress);

          moonOrbitA = 0.6 + localT * 0.35;
          newMoon.visible = true;
          newMoon.position.set(Math.cos(moonOrbitA) * 15.5, 0, -Math.sin(moonOrbitA) * 15.5);
          newMoon.scale.setScalar(0.35 + progress * 0.65);
          newMoon.rotation.y = moonOrbitA + Math.PI;

          const remCount = Math.max(18, Math.round(DEBRIS_COUNT * (1 - progress * 0.85)));
          updateDebris(1.0, remCount, progress);
        }
      }

      syncScene();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          localT = 0;
          syncScene();
        },
        update(dt) {
          localT += dt;
          syncScene();
        },
        getLiveReadout() {
          if (step === 0) return "Fase 1/4: Theia (ca. 10 % av Jordas masse) nærmer seg på skrå kollisjonsbane.";
          if (step === 1) return "Fase 2/4: Sammenstøtet! Enorme mengder stein og damp kastes ut i bane.";
          if (step === 2) return "Fase 3/4: En glødende vrakring roterer rundt den unge, varme Jorda.";
          return "Fase 4/4: Tyngdekraften samler vrakrestene til Månen, og Jorda kjøles ned.";
        },
        getSolidBodies() {
          const out = [{ x: 0, y: 0, z: 0, r: 5.0 }];
          if (theia.visible) out.push({ x: theia.position.x, y: 0, z: theia.position.z, r: 2.55 });
          if (newMoon.visible) out.push({ x: newMoon.position.x, y: 0, z: newMoon.position.z, r: 1.9 });
          return out;
        }
      };
    }
  });
})();