/* HoverSpace – SolarSpace Minikurs, pakke 2: Romfart & ekstreme fenomener
   Registrerer 5 lette 3D-minikurs hos window.HoverSolarLessons:
   6. Å reise til Månen
   7. Å reise til Mars
   8. Gravitasjonsslynge
   9. Supernova
   10. Sorte hull */
(function () {
  "use strict";

  if (!window.HoverSolarLessons) return;

  function makeBandedPlanetTex(helpers, seed, colors) {
    const c = helpers.makeCanvas(256, 128);
    const ctx = c.getContext("2d");
    const rng = helpers.makeRng(seed || 555);
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(0, (i / bands) * c.height, c.width, c.height / bands + 1);
    }
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = colors[Math.floor(rng() * colors.length)];
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2 + rng() * 4;
      const y = rng() * c.height;
      ctx.beginPath();
      for (let x = 0; x <= c.width; x += 12) {
        const yy = y + Math.sin(x * 0.04 + i) * 3;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return helpers.finishTexture(c);
  }

  function makeAccretionDiskTexture(helpers) {
    const c = helpers.makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const cx = 128;
    const cy = 128;

    const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, 126);
    g.addColorStop(0.0, "rgba(0, 0, 0, 0)");
    g.addColorStop(0.24, "rgba(0, 0, 0, 0)");
    g.addColorStop(0.32, "rgba(255, 250, 230, 0.96)");
    g.addColorStop(0.45, "rgba(251, 191, 36, 0.88)");
    g.addColorStop(0.65, "rgba(234, 88, 12, 0.62)");
    g.addColorStop(0.84, "rgba(154, 52, 18, 0.25)");
    g.addColorStop(1.0, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Subtile spiralstriper for synlig rotasjon
    ctx.strokeStyle = "rgba(255, 243, 196, 0.28)";
    for (let k = 0; k < 6; k++) {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      const baseA = (k / 6) * Math.PI * 2;
      for (let s = 0; s <= 40; s++) {
        const u = s / 40;
        const r = 40 + u * 72;
        const a = baseA + u * 2.4;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return helpers.finishTexture(c);
  }

  /* =============================================================
     6. Å REISE TIL MÅNEN
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "trip-to-moon",
    order: 6,
    group: "Romfart & planlegging",
    title: "Å reise til Månen",
    subtitle: "384 000 km, 3 dager reisetid og trygg fritt-retur-bane",
    accent: "#38bdf8",
    lighting: { ambient: 0.34, dirIntensity: 1.45, dirPos: [-80, 18, 60], pointIntensity: 0 },
    recommendedPos: [0, 26, 22],
    cameraLiftY: 16,
    overviewHeight: 46,
    steps: [
      {
        title: "1. «Rett over gata» i romfartssammenheng",
        text: "Månen ligger rundt 384 000 km unna – bare ca. 3 dagers reise. Fordi Månen går i bane rundt Jorda, kan vi skyte opp et måneoppdrag omtrent hver uke hele året.",
        highlight: "Sammenligning: Mat, luft og vann trenger bare å holde i 1–2 uker, og man slipper å vente i årevis på neste oppskytningsvindu."
      },
      {
        title: "2. 8-talls fritt-retur-bane (Apollo-trikset)",
        text: "Romskipet går først i lav jordbane, fyrer hovedmotoren (TLI) og glir ut langs den blå kurven. Hvis motoren svikter på veien, slynger Månens tyngdekraft skipet automatisk trygt hjem igjen langs den grønne returbanen!",
        highlight: "Akkurat denne 8-tallsbanen reddet mannskapet på Apollo 13 i 1970."
      },
      {
        title: "3. Nesten sanntids kommunikasjon (1,3 sekunder)",
        text: "Følg den gule radiopulsen mellom Jorda og romskipet. Lyset bruker bare 1,3 sekunder hver vei (2,6 s tur-retur), så bakkekontrollen kan snakke nesten direkte med astronautene og hjelpe ved feil.",
        highlight: "På Mars er forsinkelsen 4 til 22 minutter hver vei – der er direkte samtale helt umulig!"
      },
      {
        title: "4. Lett å lande – og raskt hjem igjen",
        text: "Månen har ingen atmosfære (så man må bremse med rakettmotor, ikke fallskjerm) og bare 1/6 av Jordas tyngdekraft. Det krever lite drivstoff å lette igjen, og hjemreisen tar kun 3 dager.",
        highlight: "Oppsummert: En måneferd er avansert ingeniørkunst, men har kort reisetid, hyppige vinduer og rask nødretur."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const EARTH_X = -15;
      const MOON_X = 16;
      const LEO_R = 6.4;

      // Jorda til venstre + lav jordbane (LEO) med god margin utenfor atmosfæren
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 32, 22),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      earth.position.set(EARTH_X, 0, 0);
      group.add(earth);

      const leoRing = helpers.makeOrbitRing(LEO_R, 0x7dd3fc, 0.45, 64);
      leoRing.position.set(EARTH_X, 0, 0);
      group.add(leoRing);

      const earthLbl = helpers.makeLabelSprite("Jorda (Start)", "#bae6fd", "rgba(10, 22, 42, 0.82)", 7.8);
      earthLbl.position.set(EARTH_X, 6.4, 0);
      group.add(earthLbl);

      // Månen til høyre + lav månebane (LLO)
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeCraterTexture(747, "#d6d6d0", "#6b7078", "#f1f5f9", 9) })
      );
      moon.position.set(MOON_X, 0, 0);
      group.add(moon);

      const lloRing = helpers.makeOrbitRing(3.5, 0xfde047, 0.42, 48);
      lloRing.position.set(MOON_X, 0, 0);
      group.add(lloRing);

      const moonLbl = helpers.makeLabelSprite("Månen (~384 000 km)", "#f8fafc", "rgba(15, 23, 42, 0.82)", 9.5);
      moonLbl.position.set(MOON_X, 4.4, 0);
      group.add(moonLbl);

      // 8-talls fritt-retur-bane: utreise (blå) + retur rundt baksiden av Månen (grønn stiplet)
      const outboundCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(EARTH_X, 0, LEO_R),
        new THREE.Vector3(-4, 0, 8.6),
        new THREE.Vector3(5, 0, 2.4),
        new THREE.Vector3(14, 0, -4.8),
        new THREE.Vector3(MOON_X + 4.4, 0, 0)
      ]);
      const returnCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(MOON_X + 4.4, 0, 0),
        new THREE.Vector3(14, 0, 4.8),
        new THREE.Vector3(5, 0, -2.4),
        new THREE.Vector3(-4, 0, -8.6),
        new THREE.Vector3(EARTH_X, 0, -LEO_R)
      ]);

      const outPts = outboundCurve.getPoints(48);
      const retPts = returnCurve.getPoints(48);
      group.add(helpers.makeCurveLine(outPts, 0x38bdf8, 0.9, false));
      group.add(helpers.makeCurveLine(retPts, 0x34d399, 0.8, true));

      const outLbl = helpers.makeLabelSprite("Utreise (~3 dager)", "#7dd3fc", "rgba(8, 26, 44, 0.82)", 8.6);
      outLbl.position.set(-2, 2.8, 9.6);
      const retLbl = helpers.makeLabelSprite("Fritt-retur (~3 dager)", "#6ee7b7", "rgba(6, 36, 28, 0.82)", 9.4);
      retLbl.position.set(-2, 2.8, -9.6);
      group.add(outLbl, retLbl);

      // Romskipet
      const craft = helpers.makeSpacecraftMarker(1.0);
      group.add(craft);

      // Radiosignal-linje og gul puls (synlig i steg 3)
      const sigGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(EARTH_X, 0, 0),
        new THREE.Vector3(MOON_X, 0, 0)
      ]);
      const sigLine = new THREE.Line(
        sigGeo,
        new THREE.LineDashedMaterial({ color: 0xfde047, dashSize: 0.7, gapSize: 0.5, transparent: true, opacity: 0.7 })
      );
      sigLine.visible = false;
      group.add(sigLine);

      const sigDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sigDot.visible = false;
      group.add(sigDot);

      let step = 0;
      let progress = 0;
      let sigT = 0;
      const pNow = new THREE.Vector3();
      const pNext = new THREE.Vector3();

      function syncMission() {
        const u = progress % 1;
        if (u < 0.5) {
          const tOut = u * 2;
          outboundCurve.getPointAt(tOut, pNow);
          outboundCurve.getPointAt(Math.min(1, tOut + 0.02), pNext);
        } else {
          const tRet = (u - 0.5) * 2;
          returnCurve.getPointAt(tRet, pNow);
          returnCurve.getPointAt(Math.min(1, tRet + 0.02), pNext);
        }
        craft.position.copy(pNow);
        craft.lookAt(pNext);

        const showSignal = step === 2;
        sigLine.visible = showSignal;
        sigDot.visible = showSignal;
        if (showSignal) {
          const pos = sigGeo.attributes.position;
          pos.setXYZ(0, EARTH_X, 0, 0);
          pos.setXYZ(1, pNow.x, pNow.y, pNow.z);
          pos.needsUpdate = true;
          sigLine.computeLineDistances();

          // Rask puls som speiler 1,3 s forsinkelse
          const ping = (sigT * 1.15) % 1;
          const pingPos = ping < 0.5 ? ping * 2 : (1 - ping) * 2;
          sigDot.position.lerpVectors(earth.position, pNow, pingPos);
        }
      }

      syncMission();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          if (stepIdx === 0) progress = 0.08;
          else if (stepIdx === 1) progress = 0.36;
          else if (stepIdx === 2) progress = 0.45;
          else progress = 0.62;
          syncMission();
        },
        update(dt) {
          earth.rotation.y += dt * 0.4;
          moon.rotation.y += dt * 0.12;
          progress = (progress + dt * 0.085) % 1;
          sigT += dt;
          syncMission();
        },
        getLiveReadout() {
          const u = progress % 1;
          if (step === 2) return "Radiosignal Jorda ↔ romskip: kun 1,3 sekunder én vei (nesten sanntid)";
          if (u < 0.5) {
            const day = (u * 2 * 3.0).toFixed(1).replace(".", ",");
            return `Utreise mot Månen: Dag ${day} av 3,0  •  Oppskytningsvindu: nesten daglig`;
          }
          const day = ((u - 0.5) * 2 * 3.0).toFixed(1).replace(".", ",");
          return `Fritt-retur hjem mot Jorda: Dag ${day} av 3,0  •  Total oppdragstid: ~1–2 uker`;
        },
        getSolidBodies() {
          return [
            { x: EARTH_X, y: 0, z: 0, r: 4.2 },
            { x: MOON_X, y: 0, z: 0, r: 2.1 }
          ];
        }
      };
    }
  });

  /* =============================================================
     7. Å REISE TIL MARS
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "trip-to-mars",
    order: 7,
    group: "Romfart & planlegging",
    title: "Å reise til Mars",
    subtitle: "Oppskytningsvindu hvert 26. mnd, Hohmann-bane og 2,5 års plan",
    accent: "#f97316",
    lighting: { ambient: 0.30, dirIntensity: 0, pointIntensity: 2.1, pointPos: [0, 0, 0] },
    recommendedPos: [0, 30, 26],
    cameraLiftY: 32,
    overviewHeight: 74,
    steps: [
      {
        title: "1. Oppskytningsvindu bare hvert 26. måned",
        text: "Jorda bruker 1 år rundt Solen, mens Mars bruker nesten 2 år (687 døgn). For å bruke minst mulig drivstoff kan vi bare skyte opp når Mars ligger omtrent 44° foran Jorda – en sjanse som bare dukker opp hvert 26. måned!",
        highlight: "Sammenligning med Månen: Til Månen kan vi dra neste uke. Misser vi Mars-vinduet, må hele ekspedisjonen vente over to år."
      },
      {
        title: "2. Hohmann-overføringsbanen (6–9 måneder én vei)",
        text: "Vi kan ikke styre rett mot der Mars er ved oppskyting – da er planeten lengst borte når vi kommer frem! I stedet legger vi romskipet i en halv ellipse (oransje kurve) slik at skipet og Mars møtes på motsatt side av Solen etter ca. 210–260 dager.",
        highlight: "Se hvordan både Jorda og Mars beveger seg mens romskipet glir langs overføringsbanen til møtepunktet."
      },
      {
        title: "3. Ingen angreknapp og opptil 22 min forsinkelse",
        text: "Følg den gule radiopulsen som kryper sakte mellom Jorda og romskipet. Avstanden blir over 200 millioner km, og radiosignaler bruker 4 til 22 minutter hver vei. Direkte samtale er umulig!",
        highlight: "Det finnes ingen 3-dagers nødretur som ved Månen. Mannskapet må tåle kosmisk stråling og løse alle tekniske feil selv."
      },
      {
        title: "4. Ventetid på Mars – og hele 2,5–3 års oppdrag",
        text: "Når romskipet kommer inn i bane rundt Mars, har Jorda allerede løpt langt foran i sin indre bane! Astronautene må derfor vente ca. 500 dager ved Mars før planetene står riktig igjen for hjemreisen.",
        highlight: "Måne vs. Mars: Månen = ~1–2 uker og 1,3 s signal. Mars = ~2,5–3 år, lukket livsopphold, strålingsvern og drivstoffproduksjon på stedet."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const SUN_R = 2.8;
      const EARTH_R = 14.5;
      const MARS_R = 26.5;
      const EARTH_BODY_R = 1.85;
      const MARS_BODY_R = 1.55;
      const EARTH_PARK_R = 3.1;
      const MARS_CAP_R = 2.8;

      // Vinkelfart-forhold: Jorda 1.0 år, Mars 1.88 år. Over Hohmann-reisen (0.71 jordår = ~259 dager):
      // Mars beveger seg ~136° (2.37 rad), Jorda beveger seg ~255° (4.45 rad)
      const MARS_START_ANGLE = THREE.MathUtils.degToRad(44);
      const MARS_TRAVEL_RAD = THREE.MathUtils.degToRad(136); // ender ved 180° (PI)
      const EARTH_TRAVEL_RAD = THREE.MathUtils.degToRad(255);

      // Kompakt Sol i sentrum med god plass innenfor jordbanen
      group.add(helpers.makeSunVisual(SUN_R));
      group.add(helpers.makeOrbitRing(EARTH_R, 0x38bdf8, 0.42, 96));
      group.add(helpers.makeOrbitRing(MARS_R, 0xf97316, 0.42, 112));

      // Hohmann-overføringsellipse: går fra utsiden av Jordas parkeringsbane til innsiden av Mars' fangstbane
      // slik at sonden aldri kolliderer med verken Jorda eller Mars
      const transferStartR = EARTH_R + EARTH_PARK_R; // 17.6
      const transferEndR = MARS_R - MARS_CAP_R;      // 23.7
      const semiA = (transferStartR + transferEndR) * 0.5;   // 20.65
      const focusC = semiA - transferStartR;                 // 3.05 (sentrum i x = -3.05)
      const semiB = Math.sqrt(semiA * semiA - focusC * focusC); // ~20.42

      function hohmannPos(u, target) {
        const theta = u * Math.PI;
        const x = -focusC + Math.cos(theta) * semiA;
        const z = -Math.sin(theta) * semiB;
        return target.set(x, 0, z);
      }

      const transferPts = [];
      for (let i = 0; i <= 64; i++) {
        transferPts.push(hohmannPos(i / 64, new THREE.Vector3()));
      }
      group.add(helpers.makeCurveLine(transferPts, 0xfbbf24, 0.88, true));

      // Markører for Oppskyting (Jorda) og Møtepunkt (Mars)
      const launchDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      launchDot.position.set(transferStartR, 0, 0);
      group.add(launchDot);

      const launchLbl = helpers.makeLabelSprite("Oppskyting (Dag 0)", "#7dd3fc", "rgba(10, 22, 42, 0.82)", 9.2);
      launchLbl.position.set(transferStartR + 4.8, 4.2, 3.6);
      group.add(launchLbl);

      const meetDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      meetDot.position.set(-transferEndR, 0, 0);
      group.add(meetDot);

      const meetLbl = helpers.makeLabelSprite("Møtepunkt (~Dag 259)", "#6ee7b7", "rgba(6, 36, 28, 0.82)", 10.2);
      meetLbl.position.set(-MARS_R - 2.2, 4.6, -3.2);
      group.add(meetLbl);

      // Jorda + tydelig parkeringsbane
      const earthGroup = new THREE.Group();
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_BODY_R, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeEarthAtlasTexture() })
      );
      earthGroup.add(earth);
      earthGroup.add(helpers.makeOrbitRing(EARTH_PARK_R, 0x7dd3fc, 0.42, 48));
      group.add(earthGroup);

      // Mars + tydelig fangstbane
      const marsGroup = new THREE.Group();
      const mars = new THREE.Mesh(
        new THREE.SphereGeometry(MARS_BODY_R, 24, 18),
        new THREE.MeshLambertMaterial({ map: helpers.makeCraterTexture(404, "#c9643b", "#8a381d", "#e5986b", 7) })
      );
      marsGroup.add(mars);
      marsGroup.add(helpers.makeOrbitRing(MARS_CAP_R, 0x6ee7b7, 0.42, 48));
      group.add(marsGroup);

      // Romskipet (kompakt skala så det alltid går klart av begge planetene)
      const craft = helpers.makeSpacecraftMarker(0.85);
      group.add(craft);

      // Tregt radiosignal mellom Jorda og romskipet (steg 3)
      const sigGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3()
      ]);
      const sigLine = new THREE.Line(
        sigGeo,
        new THREE.LineDashedMaterial({ color: 0xfde047, dashSize: 1.0, gapSize: 0.7, transparent: true, opacity: 0.72 })
      );
      sigLine.visible = false;
      group.add(sigLine);

      const sigDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sigDot.visible = false;
      group.add(sigDot);

      let step = 0;
      let missionU = 0; // 0 -> 1 over selve reisen, 1 -> 1.5 viser ventetiden i bane rundt Mars
      let sigT = 0;
      const pNow = new THREE.Vector3();
      const pNext = new THREE.Vector3();

      function syncMarsMission() {
        if (step === 0) {
          // Holder planetene i 44° oppskytningsvindu mens sonden sirkler i parkeringsbane rundt Jorda
          earthGroup.position.set(EARTH_R, 0, 0);
          marsGroup.position.set(
            Math.cos(MARS_START_ANGLE) * MARS_R,
            0,
            -Math.sin(MARS_START_ANGLE) * MARS_R
          );
          const parkA = sigT * 1.15;
          pNow.set(
            earthGroup.position.x + Math.cos(parkA) * EARTH_PARK_R,
            0,
            earthGroup.position.z - Math.sin(parkA) * EARTH_PARK_R
          );
          pNext.set(
            earthGroup.position.x + Math.cos(parkA + 0.14) * EARTH_PARK_R,
            0,
            earthGroup.position.z - Math.sin(parkA + 0.14) * EARTH_PARK_R
          );
          craft.position.copy(pNow);
          craft.lookAt(pNext);
          sigLine.visible = false;
          sigDot.visible = false;
          return;
        }

        const uTravel = Math.min(1, missionU);
        const extraWait = Math.max(0, missionU - 1);

        const earthA = uTravel * EARTH_TRAVEL_RAD + extraWait * 1.4;
        const marsA = MARS_START_ANGLE + uTravel * MARS_TRAVEL_RAD + extraWait * 0.75;

        earthGroup.position.set(Math.cos(earthA) * EARTH_R, 0, -Math.sin(earthA) * EARTH_R);
        marsGroup.position.set(Math.cos(marsA) * MARS_R, 0, -Math.sin(marsA) * MARS_R);

        if (missionU <= 1) {
          hohmannPos(uTravel, pNow);
          hohmannPos(Math.min(1, uTravel + 0.02), pNext);
          craft.position.copy(pNow);
          craft.lookAt(pNext);
        } else {
          // Glir sømløst over i fangstbane rundt Mars mens man venter på returvinduet
          const orbitA = -extraWait * 12.0;
          pNow.set(
            marsGroup.position.x + Math.cos(orbitA) * MARS_CAP_R,
            0,
            marsGroup.position.z - Math.sin(orbitA) * MARS_CAP_R
          );
          pNext.set(
            marsGroup.position.x + Math.cos(orbitA - 0.14) * MARS_CAP_R,
            0,
            marsGroup.position.z - Math.sin(orbitA - 0.14) * MARS_CAP_R
          );
          craft.position.copy(pNow);
          craft.lookAt(pNext);
        }

        const showSig = step === 2;
        sigLine.visible = showSig;
        sigDot.visible = showSig;
        if (showSig) {
          const pos = sigGeo.attributes.position;
          pos.setXYZ(0, earthGroup.position.x, earthGroup.position.y, earthGroup.position.z);
          pos.setXYZ(1, craft.position.x, craft.position.y, craft.position.z);
          pos.needsUpdate = true;
          sigLine.computeLineDistances();

          // Merkbart tregere puls for å illustrere opptil 22 minutter forsinkelse
          const ping = (sigT * 0.24) % 1;
          sigDot.position.lerpVectors(earthGroup.position, craft.position, ping);
        }
      }

      syncMarsMission();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          if (stepIdx === 0) missionU = 0.0;
          else if (stepIdx === 1) missionU = 0.0;
          else if (stepIdx === 2) missionU = 0.50;
          else missionU = 0.92;
          syncMarsMission();
        },
        update(dt) {
          earth.rotation.y += dt * 0.5;
          mars.rotation.y += dt * 0.45;
          sigT += dt;

          if (step === 1) {
            missionU = (missionU + dt * 0.11) % 1.05;
          } else if (step === 2) {
            missionU = 0.35 + ((sigT * 0.06) % 0.55);
          } else if (step === 3) {
            missionU = 0.85 + ((sigT * 0.09) % 0.65);
          }
          syncMarsMission();
        },
        getLiveReadout() {
          const distScale = earthGroup.position.distanceTo(craft.position);
          const delayMin = Math.max(4, Math.min(22, Math.round(distScale * 0.52)));
          if (step === 0) return "Oppskytningsvindu: Mars ligger 44° foran Jorda (skjer bare hvert 26. måned)";
          if (step === 2) return `Signalforsinkelse akkurat nå: ca. ${delayMin} minutter én vei (ingen sanntidsprat!)`;
          if (missionU > 1.0) {
            const waitDay = Math.round((missionU - 1.0) * 900);
            return `I bane rundt Mars! Venter på neste returvindu (dag ${Math.min(500, waitDay)} av ~500)`;
          }
          const day = Math.round(Math.min(1, missionU) * 259);
          return `Hohmann-overføring mot Mars: Dag ${day} av 259 (~8,5 mnd én vei)`;
        },
        getSolidBodies() {
          return [
            { x: 0, y: 0, z: 0, r: SUN_R },
            { x: earthGroup.position.x, y: 0, z: earthGroup.position.z, r: EARTH_BODY_R },
            { x: marsGroup.position.x, y: 0, z: marsGroup.position.z, r: MARS_BODY_R }
          ];
        }
      };
    }
  });

  /* =============================================================
     8. GRAVITASJONSSLYNGE
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "gravity-assist",
    order: 8,
    group: "Romfart & planlegging",
    title: "Gravitasjonsslynge",
    subtitle: "Hvordan romsonder «stjeler» fart fra store planeter",
    accent: "#22c55e",
    lighting: { ambient: 0.32, dirIntensity: 1.45, dirPos: [-80, 20, 60], pointIntensity: 0 },
    recommendedPos: [0, 28, 24],
    cameraLiftY: 22,
    overviewHeight: 58,
    steps: [
      {
        title: "1. Gratis fart uten rakettdrivstoff",
        text: "Skal vi helt ut til Saturn, Uranus eller Neptun, ville raketten blitt altfor tung med bare drivstoff. Derfor styrer vi romsonden tett forbi en stor planet i bevegelse – som Jupiter.",
        highlight: "Se den gule pilen: Jupiter suser selv gjennom verdensrommet i over 47 000 km/t!"
      },
      {
        title: "2. Innflyging bak planeten",
        text: "Sonden kommer rolig inn (blå bane) og passerer rett bak Jupiter i planetens fartsretning. Planeten trekker sonden etter seg med sitt enorme tyngdefelt.",
        highlight: "Passerer man FORAN planeten i stedet, bremser man ned – det brukes for eksempel til å nå Merkur."
      },
      {
        title: "3. Slyngeskuddet – dobbel gevinst!",
        text: "Når sonden svinger rundt Jupiter, kastes den videre langs den grønne banen med kraftig økt fart og ny kurs. Jupiter mister ørlite fart, men er så kolossal at det ikke merkes overhodet.",
        highlight: "Følg fartsindikatoren nederst: Farten hopper fra ~12 km/s til over 25 km/s helt gratis!"
      },
      {
        title: "4. Slik klarte Voyager «The Grand Tour»",
        text: "I 1977 brukte Voyager 2 gravitasjonsslynger ved Jupiter, Saturn og Uranus på rad. Uten denne teknikken ville ferden til Neptun tatt over 30 år – med slyngene tok den bare 12 år.",
        highlight: "Gravitasjonsslynge brukes på nesten alle moderne dypromsferder, inkludert Europa Clipper og JUICE."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();

      // Jupiter-lignende gasskjempe som beveger seg langs en bane fra venstre (-X) mot høyre (+X)
      const jupiterGroup = new THREE.Group();
      const jupiterMesh = new THREE.Mesh(
        new THREE.SphereGeometry(4.6, 32, 22),
        new THREE.MeshLambertMaterial({
          map: makeBandedPlanetTex(helpers, 881, ["#e8dac3", "#c98e5b", "#f0e3ce", "#a65e3e", "#d6a77a"])
        })
      );
      jupiterGroup.add(jupiterMesh);

      // Subtile tyngdefelt-ringer rundt Jupiter
      const well1 = helpers.makeOrbitRing(7.4, 0xfbbf24, 0.34, 64);
      const well2 = helpers.makeOrbitRing(10.8, 0xf59e0b, 0.20, 64);
      jupiterGroup.add(well1, well2);
      group.add(jupiterGroup);

      // Planeten sin bane (stiplet linje fra venstre mot høyre)
      const planetTrackPts = [
        new THREE.Vector3(-24, 0, -2),
        new THREE.Vector3(24, 0, -2)
      ];
      group.add(helpers.makeCurveLine(planetTrackPts, 0xfde047, 0.45, true));

      const planetLbl = helpers.makeLabelSprite("Planetens retning →", "#fde047", "rgba(30, 22, 8, 0.8)", 9.2);
      planetLbl.position.set(16, 4.8, -4.5);
      group.add(planetLbl);

      // Romsondens slynge-kurve (blå inn -> gul sving -> grønn høy fart ut)
      // Tilpasset Jupiters bevegelse slik at minste avstand alltid er >= ~7,4 enheter (god margin utenfor r=4,6)
      const fullCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-22, 0, 17),
        new THREE.Vector3(-15, 0, 8.5),
        new THREE.Vector3(-9.5, 0, -0.5),
        new THREE.Vector3(-5.5, 0, -9.2),
        new THREE.Vector3(5.0, 0, -12.0),
        new THREE.Vector3(23, 0, -13.5)
      ]);
      const allPts = fullCurve.getPoints(90);
      group.add(helpers.makeCurveLine(allPts.slice(0, 30), 0x38bdf8, 0.88, false));
      group.add(helpers.makeCurveLine(allPts.slice(29, 57), 0xfbbf24, 0.92, false));
      group.add(helpers.makeCurveLine(allPts.slice(56), 0x22c55e, 0.95, false));

      const inLbl = helpers.makeLabelSprite("Inn: 12 km/s", "#7dd3fc", "rgba(8, 26, 44, 0.82)", 7.2);
      inLbl.position.set(-18, 3.0, 16);
      const outLbl = helpers.makeLabelSprite("Ut: 26 km/s!", "#86efac", "rgba(6, 36, 20, 0.85)", 7.4);
      outLbl.position.set(18, 3.0, -15.5);
      group.add(inLbl, outLbl);

      // Romsonden + synlig tyngdekraft-linje når den er i svingen
      const probe = helpers.makeSpacecraftMarker(1.0);
      group.add(probe);

      const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const tetherLine = new THREE.Line(
        tetherGeo,
        new THREE.LineDashedMaterial({ color: 0xfbbf24, dashSize: 0.7, gapSize: 0.45, transparent: true, opacity: 0.85 })
      );
      group.add(tetherLine);

      let uParam = 0; // 0..1 gjennom slyngen
      let speedKms = 12;
      const pNow = new THREE.Vector3();
      const pNext = new THREE.Vector3();

      function syncSlingshot() {
        // Planeten glir jevnt fra x=-10 til x=+12 i takt med sonden (alltid klart foran sondens passering)
        const jx = THREE.MathUtils.lerp(-10, 12, uParam);
        jupiterGroup.position.set(jx, 0, -2);

        fullCurve.getPointAt(uParam, pNow);
        fullCurve.getPointAt(Math.min(1, uParam + 0.015), pNext);
        probe.position.copy(pNow);
        probe.lookAt(pNext);

        // Beregn pedagogisk fartskurve (12 km/s inn -> topp 28 km/s i nærpassering -> 26 km/s ut)
        if (uParam < 0.32) {
          speedKms = 12 + (uParam / 0.32) * 4;
        } else if (uParam < 0.60) {
          const mid = (uParam - 0.32) / 0.28;
          speedKms = 16 + Math.sin(mid * Math.PI * 0.5) * 12;
        } else {
          speedKms = 26.2;
        }

        const dist = probe.position.distanceTo(jupiterGroup.position);
        tetherLine.visible = dist < 12.0;
        if (tetherLine.visible) {
          const pos = tetherGeo.attributes.position;
          pos.setXYZ(0, jupiterGroup.position.x, 0, jupiterGroup.position.z);
          pos.setXYZ(1, pNow.x, pNow.y, pNow.z);
          pos.needsUpdate = true;
          tetherLine.computeLineDistances();
        }
      }

      syncSlingshot();

      return {
        group,
        onStepChange(stepIdx) {
          if (stepIdx === 0) uParam = 0.05;
          else if (stepIdx === 1) uParam = 0.24;
          else if (stepIdx === 2) uParam = 0.42;
          else uParam = 0.0;
          syncSlingshot();
        },
        update(dt) {
          jupiterMesh.rotation.y += dt * 0.45;
          // Farten i animasjonen øker også merkbart etter svingen!
          const rate = uParam < 0.40 ? 0.11 : (uParam < 0.58 ? 0.17 : 0.22);
          uParam = (uParam + dt * rate) % 1;
          syncSlingshot();
        },
        getLiveReadout() {
          const phaseTxt = uParam < 0.32
            ? "Innflyging mot Jupiter"
            : (uParam < 0.60 ? "Tett passering – tyngdekraften drar sonden med seg!" : "Slynget ut med høyere fart!");
          return `${phaseTxt}  •  Fart: ${speedKms.toFixed(1).replace(".", ",")} km/s`;
        },
        getSolidBodies() {
          return [{ x: jupiterGroup.position.x, y: 0, z: jupiterGroup.position.z, r: 4.6 }];
        }
      };
    }
  });

  /* =============================================================
     9. SUPERNOVA
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "supernova",
    order: 9,
    group: "Ekstreme fenomener",
    title: "Supernova",
    subtitle: "Når kjempestjerner kollapser og smir nye grunnstoffer",
    accent: "#fb7185",
    lighting: { ambient: 0.35, dirIntensity: 1.0, dirPos: [40, 20, 50], pointIntensity: 0 },
    recommendedPos: [0, 12, 34],
    cameraLiftY: 0,
    overviewHeight: 48,
    steps: [
      {
        title: "1. En rød superkjempe nær slutten",
        text: "Stjerner som er over 8 ganger tyngre enn Solen lever kort og intenst. Inni kjernen lager de stadig tyngre grunnstoffer – fra hydrogen og helium helt opp til oksygen, silisium og til slutt jern.",
        highlight: "Se de glødende skallene: Den gigantiske stjernen pulserer urolig like før drivstoffet tar slutt."
      },
      {
        title: "2. Kjernekollaps på under ett sekund",
        text: "Jern kan ikke gi ny fusjonsenergi. Brått forsvinner trykket som holdt stjernen oppe! Hele den enorme stjernen raser innover i opptil 25 % av lysets fart og slår knallhardt mot den tette kjernen.",
        highlight: "På et blunk klemmes en kjerne større enn Jorda sammen til en kule på bare 20 km i diameter."
      },
      {
        title: "3. Supernova-eksplosjonen!",
        text: "Sjokkbølgen spretter utover med vanvittig kraft og river stjernen i fillebiter. I flere uker kan én enkelt supernova lyse sterkere enn hundre milliarder stjerner til sammen!",
        highlight: "I denne ekstreme eksplosjonen skapes tunge grunnstoffer som gull, sølv, kobber, jod og uran."
      },
      {
        title: "4. Nøytronstjerne (pulsar) og nytt stjernestøv",
        text: "Midt i den glødende gasskyen ligger en ekstremt tett, raskt spinnende nøytronstjerne som sender ut stråler som et kosmisk fyrtårn. Stjernestøvet sprer seg i rommet – og blir byggesteiner for nye planeter og liv.",
        highlight: "Jernet i blodet ditt og kalsiumet i skjelettet ditt ble smidd i stjerner og supernovaer for milliarder av år siden!"
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const rng = helpers.makeRng(9090);

      // 1. Rød superkjempe + glorie
      const starMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const starMesh = new THREE.Mesh(new THREE.SphereGeometry(7.2, 32, 22), starMat);
      group.add(starMesh);

      const starHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: helpers.makeGlowTexture("rgba(255, 240, 200, 0.96)", "rgba(249, 115, 22, 0.58)", "rgba(220, 38, 38, 0.16)"),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      }));
      starHalo.scale.set(28, 28, 1);
      group.add(starHalo);

      // 2. Ekspanderende trykkbølgeskall (2 lette kuler)
      const shockOuterMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const shockOuter = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), shockOuterMat);
      const shockInnerMat = new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const shockInner = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), shockInnerMat);
      group.add(shockOuter, shockInner);

      // 3. Stjernestøv / grunnstoffsky (1 Points-kall, 220 partikler)
      const PARTICLE_COUNT = 220;
      const dirs = [];
      const basePos = new Float32Array(PARTICLE_COUNT * 3);
      const colors = new Float32Array(PARTICLE_COUNT * 3);
      const pal = [
        new THREE.Color(0x38bdf8),
        new THREE.Color(0xfb7185),
        new THREE.Color(0xfde047),
        new THREE.Color(0xc084fc)
      ];
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const u = rng() * 2 - 1;
        const th = rng() * Math.PI * 2;
        const s = Math.sqrt(Math.max(0, 1 - u * u));
        const spd = 0.65 + rng() * 0.7;
        dirs.push([s * Math.cos(th) * spd, u * spd, s * Math.sin(th) * spd]);
        const c = pal[Math.floor(rng() * pal.length)];
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      const cloudGeo = new THREE.BufferGeometry();
      cloudGeo.setAttribute("position", new THREE.BufferAttribute(basePos, 3));
      cloudGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const cloudMat = new THREE.PointsMaterial({
        size: 1.5,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const cloudPoints = new THREE.Points(cloudGeo, cloudMat);
      group.add(cloudPoints);

      // 4. Nøytronstjerne (pulsar) med to roterende strålekjegler
      const pulsarGroup = new THREE.Group();
      const coreStar = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beamGeo = new THREE.ConeGeometry(2.1, 14, 16, 1, true);
      const beamTop = new THREE.Mesh(beamGeo, beamMat);
      beamTop.position.y = 7.4;
      beamTop.rotation.x = Math.PI;
      const beamBot = new THREE.Mesh(beamGeo, beamMat);
      beamBot.position.y = -7.4;
      const pulsarGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: helpers.makeGlowTexture("rgba(255, 255, 255, 0.98)", "rgba(56, 189, 248, 0.65)", "rgba(56, 189, 248, 0)"),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      }));
      pulsarGlow.scale.set(8, 8, 1);

      const pulsarAxis = new THREE.Group();
      pulsarAxis.rotation.z = 0.48;
      pulsarAxis.add(beamTop, beamBot);
      pulsarGroup.add(coreStar, pulsarGlow, pulsarAxis);
      pulsarGroup.visible = false;
      group.add(pulsarGroup);

      let step = 0;
      let localT = 0;

      function updateCloudRadius(radius, opacity) {
        cloudMat.opacity = opacity;
        if (opacity <= 0.01) return;
        const pos = cloudGeo.attributes.position;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const d = dirs[i];
          pos.setXYZ(i, d[0] * radius, d[1] * radius, d[2] * radius);
        }
        pos.needsUpdate = true;
      }

      function syncSupernova() {
        if (step === 0) {
          // Stabil, pulserende rød superkjempe
          const pulse = 1 + Math.sin(localT * 2.4) * 0.05;
          starMesh.visible = true;
          starMesh.scale.setScalar(pulse);
          starMat.color.setHex(0xea580c);
          starHalo.visible = true;
          starHalo.material.opacity = 0.85;
          starHalo.scale.setScalar(26 * pulse);
          shockOuterMat.opacity = 0;
          shockInnerMat.opacity = 0;
          pulsarGroup.visible = false;
          updateCloudRadius(0, 0);
        } else if (step === 1) {
          // Kjernekollaps i loop (krymper dramatisk inn mot sentrum)
          const u = (localT % 3.6) / 3.6;
          const shrink = Math.max(0.14, 1 - Math.pow(u, 2.4) * 0.88);
          starMesh.visible = true;
          starMesh.scale.setScalar(shrink);
          const col = new THREE.Color(0xea580c).lerp(new THREE.Color(0xffffff), Math.pow(u, 2));
          starMat.color.copy(col);
          starHalo.visible = true;
          starHalo.material.opacity = 0.92;
          starHalo.scale.setScalar(25 * shrink + 4);
          shockOuterMat.opacity = 0;
          shockInnerMat.opacity = 0;
          pulsarGroup.visible = false;
          updateCloudRadius(0, 0);
        } else if (step === 2) {
          // Eksplosjonen i loop over 5.5 s
          const u = (localT % 5.5) / 5.5;
          starMesh.visible = u < 0.2;
          starMesh.scale.setScalar(Math.max(0.15, 0.2 + u * 2.5));
          starMat.color.setHex(0xffffff);

          starHalo.visible = true;
          const flash = Math.max(0.15, 1 - u * 1.1);
          starHalo.material.opacity = flash;
          starHalo.scale.setScalar(14 + u * 36);

          const rOut = 2.0 + u * 22.0;
          const rIn = 1.2 + u * 16.5;
          shockOuter.scale.setScalar(rOut);
          shockOuterMat.opacity = Math.max(0, (1 - u) * 0.52);
          shockInner.scale.setScalar(rIn);
          shockInnerMat.opacity = Math.max(0, (1 - u) * 0.45);

          pulsarGroup.visible = u > 0.25;
          pulsarGroup.rotation.y = localT * 7.5;
          updateCloudRadius(2.0 + u * 21.0, Math.min(0.95, u * 2.5) * (1 - u * 0.25));
        } else {
          // Pulsar i sentrum + rolig utvidende supernovarest (tåke)
          starMesh.visible = false;
          starHalo.visible = false;
          const nebR = 14 + Math.sin(localT * 0.4) * 2.0;
          shockOuter.scale.setScalar(nebR);
          shockOuterMat.opacity = 0.20;
          shockInner.scale.setScalar(nebR * 0.72);
          shockInnerMat.opacity = 0.16;

          pulsarGroup.visible = true;
          pulsarGroup.rotation.y = localT * 6.5;
          updateCloudRadius(nebR * 1.05, 0.85);
        }
      }

      syncSupernova();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          localT = 0;
          syncSupernova();
        },
        update(dt) {
          localT += dt;
          syncSupernova();
        },
        getLiveReadout() {
          if (step === 0) return "Fase 1/4: Rød superkjempe – fusjonerer tunge grunnstoffer frem til jern.";
          if (step === 1) return "Fase 2/4: Kjernekollaps! Stjernen raser innover på under ett sekund.";
          if (step === 2) return "Fase 3/4: Supernova! Trykkbølgen lyser sterkere enn en hel galakse.";
          return "Fase 4/4: Roterende nøytronstjerne (pulsar) omgitt av nyfødt stjernestøv.";
        },
        getSolidBodies() {
          return [{ x: 0, y: 0, z: 0, r: step === 0 ? 7.2 : 1.5 }];
        }
      };
    }
  });

  /* =============================================================
     10. SORTE HULL
     ============================================================= */
  window.HoverSolarLessons.register({
    id: "black-hole",
    order: 10,
    group: "Ekstreme fenomener",
    title: "Sorte hull",
    subtitle: "Hendelseshorisont, krummet romtid, akkresjonsskive og avbøyd lys",
    accent: "#a855f7",
    lighting: { ambient: 0.40, dirIntensity: 0.8, dirPos: [0, 30, 40], pointIntensity: 0 },
    recommendedPos: [0, 16, 36],
    cameraLiftY: 0,
    overviewHeight: 52,
    steps: [
      {
        title: "1. Hendelseshorisonten – grensen uten retur",
        text: "Et sort hull er et område der massen er presset så tett sammen at tyngdekraften blir ekstrem. Krysser noe den sorte kulen (hendelseshorisonten), kan ikke engang lysstråler slippe ut igjen.",
        highlight: "Et sort hull er ikke en «støvsuger»: Hvis Solen ble byttet ut med et like tungt sort hull, ville Jorda fortsatt gått i akkurat samme bane!"
      },
      {
        title: "2. Krummet romtid (tyngdekraftsbrønnen)",
        text: "Einstein viste at tyngdekraft oppstår fordi tunge objekter bøyer selve romtiden – som en tung kule på et utspent laken. Se det blå rutenettet som synker dypt ned mot det sorte hullet.",
        highlight: "Jo nærmere hendelseshorisonten du kommer, desto saktere går faktisk tiden sammenlignet med langt unna!"
      },
      {
        title: "3. Den glødende akkresjonsskiven",
        text: "Selve det sorte hullet er usynlig, men gass og støv som virvler innover presses sammen og varmes opp til millioner av grader. Den glødende skiven er det vi ser på bildene av M87* og Sagittarius A*.",
        highlight: "Svev rundt over og under skiven for å se den tynne, lysende fotonringen helt inntil kanten."
      },
      {
        title: "4. Gravitasjonslinse (lys som bøyes)",
        text: "Følg de cyanfargede lyspartiklene (fotonene) som suser forbi det sorte hullet. Lyset følger den krummede romtiden og bøyes skarpt – mens strålen som kommer for nærme blir fanget for alltid.",
        highlight: "Slik fungerer sorte hull som gigantiske forstørrelsesglass for stjerner og galakser som ligger bak dem."
      }
    ],
    build({ THREE, helpers }) {
      const group = new THREE.Group();
      const HORIZON_R = 4.0;

      // 1. Hendelseshorisont (helsvart kule) + tynn hvit/gyllen fotonring
      const horizon = new THREE.Mesh(
        new THREE.SphereGeometry(HORIZON_R, 32, 22),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      group.add(horizon);

      const photonRing = helpers.makeOrbitRing(HORIZON_R + 0.32, 0xfef3c7, 0.92, 80);
      photonRing.rotation.x = Math.PI * 0.46;
      group.add(photonRing);

      // 2. Glødende, roterende akkresjonsskive (2 kryssende lette plan for gravitasjonslinse-effekt)
      const diskTex = makeAccretionDiskTexture(helpers);
      const diskMat = new THREE.MeshBasicMaterial({
        map: diskTex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mainDisk = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), diskMat);
      mainDisk.rotation.x = Math.PI / 2 - 0.14;
      group.add(mainDisk);

      // Svak vertikal «linse-glorie» slik vi ser baksiden av skiven bøyd over og under
      const lensDisk = new THREE.Mesh(
        new THREE.PlaneGeometry(17.5, 17.5),
        new THREE.MeshBasicMaterial({
          map: diskTex,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      group.add(lensDisk);

      // 3. Krummet romtids-rutenett under det sorte hullet (1 LineSegments-kall)
      const gridSegs = 22;
      const halfSpan = 24;
      const gridVerts = [];
      function wellY(x, z) {
        const r = Math.hypot(x, z);
        return -5.2 - 14.5 / Math.max(2.6, r * 0.55 + 1.4);
      }
      for (let i = 0; i <= gridSegs; i++) {
        const v = -halfSpan + (i / gridSegs) * halfSpan * 2;
        for (let j = 0; j < gridSegs; j++) {
          const u0 = -halfSpan + (j / gridSegs) * halfSpan * 2;
          const u1 = -halfSpan + ((j + 1) / gridSegs) * halfSpan * 2;
          // Linje langs X
          gridVerts.push(u0, wellY(u0, v), v, u1, wellY(u1, v), v);
          // Linje langs Z
          gridVerts.push(v, wellY(v, u0), u0, v, wellY(v, u1), u1);
        }
      }
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridVerts, 3));
      const gridMat = new THREE.LineBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.42
      });
      const spacetimeGrid = new THREE.LineSegments(gridGeo, gridMat);
      group.add(spacetimeGrid);

      const gridLbl = helpers.makeLabelSprite("Krummet romtid", "#93c5fd", "rgba(10, 18, 36, 0.82)", 8.5);
      gridLbl.position.set(16, -5.0, 14);
      group.add(gridLbl);

      // 4. Fire lysstråler (3 avbøyes rundt det sorte hullet, 1 fanges inn)
      const rayGroup = new THREE.Group();
      const rayCurves = [
        // Øvre sterkt avbøyd lysstråle
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-24, 6.2, -4),
          new THREE.Vector3(-9, 6.0, -4),
          new THREE.Vector3(0, 5.2, -2.5),
          new THREE.Vector3(10, 1.0, 0.5),
          new THREE.Vector3(24, -6.5, 4)
        ]),
        // Ytre svakt avbøyd lysstråle
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-24, 10.5, -5),
          new THREE.Vector3(-8, 10.2, -5),
          new THREE.Vector3(3, 9.2, -4),
          new THREE.Vector3(24, 5.8, -1)
        ]),
        // Nedre avbøyd lysstråle
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-24, -4.5, 7),
          new THREE.Vector3(-9, -4.2, 6.5),
          new THREE.Vector3(1, -2.6, 5.8),
          new THREE.Vector3(12, 2.2, 4.0),
          new THREE.Vector3(24, 8.2, 1.5)
        ]),
        // Fanget lysstråle (krysser hendelseshorisonten)
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-24, 2.5, 2),
          new THREE.Vector3(-10, 2.3, 1.8),
          new THREE.Vector3(-4.5, 1.2, 1.0),
          new THREE.Vector3(0, 0, 0)
        ])
      ];

      const photons = [];
      rayCurves.forEach((curve, idx) => {
        const isCaptured = idx === 3;
        const col = isCaptured ? 0xf87171 : 0x38bdf8;
        rayGroup.add(helpers.makeCurveLine(curve.getPoints(44), col, isCaptured ? 0.72 : 0.78, true));

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 10, 8),
          new THREE.MeshBasicMaterial({ color: isCaptured ? 0xfca5a5 : 0xe0f2fe })
        );
        rayGroup.add(dot);
        photons.push({ curve, dot, offset: idx * 0.22, isCaptured });
      });
      group.add(rayGroup);

      let step = 0;
      let localT = 0;

      function syncBlackHole() {
        mainDisk.rotation.z = -localT * 0.75;
        lensDisk.rotation.z = localT * 0.45;

        // Fremhev det som er fokus i hvert steg
        gridMat.opacity = step === 1 ? 0.72 : 0.34;
        gridLbl.visible = step === 1;
        diskMat.opacity = step === 0 ? 0.42 : 0.96;
        rayGroup.visible = step === 3;

        if (rayGroup.visible) {
          for (let i = 0; i < photons.length; i++) {
            const p = photons[i];
            const u = (localT * 0.34 + p.offset) % 1;
            p.curve.getPointAt(u, p.dot.position);
            p.dot.visible = !(p.isCaptured && u > 0.88);
          }
        }
      }

      syncBlackHole();

      return {
        group,
        onStepChange(stepIdx) {
          step = stepIdx;
          syncBlackHole();
        },
        update(dt) {
          localT += dt;
          syncBlackHole();
        },
        getLiveReadout() {
          if (step === 0) return "Hendelseshorisonten: Selv lysets fart (300 000 km/s) er ikke nok til å slippe unna.";
          if (step === 1) return "Krummet romtid: Jo større masse på lite volum, desto dypere tyngdekraftsbrønn.";
          if (step === 2) return "Akkresjonsskiven: Supervarm gass som virvler rundt like utenfor kanten.";
          return "Blå stråler bøyes av gravitasjonslinsen • Rød stråle fanges for alltid!";
        },
        getSolidBodies() {
          return [{ x: 0, y: 0, z: 0, r: HORIZON_R + 0.4 }];
        }
      };
    }
  });
})();