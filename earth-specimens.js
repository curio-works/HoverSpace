/* HoverSpace – EarthSpace Dyre- og planteeksempler (window.HoverEarthSpecimens)
   Detaljerte 512×512-illustrasjoner for alle 6 epoker, klikkbar stor detaljvisning
   og høyrestilt fullskjermsliste – begge med egen «Lukk ✕»-knapp. */
(function () {
  "use strict";

  const ERA_SPECIMENS = {
    0: [
      {
        id: "magma",
        icon: "volcano",
        label: "Lavahav",
        title: "Glødende lavahav",
        badge: "Urjorden • Geologi",
        dotColor: "#f97316",
        lon: 18, lat: 20, alt: 5.1,
        sizeLabel: "Over 1 200 °C",
        subLabel: "Miljø",
        sub: "Smeltet steinoverflate og vulkansk gass",
        facts: [
          "Hele jordoverflaten var dekket av glødende magma før den første tynne skorpen stivnet.",
          "Vulkaner slapp ut enorme mengder vanndamp, CO₂ og svovel som dannet jordas uratmosfære.",
          "Da overflaten kjølnet under 100 °C, regnet vanndampen ned i millioner av år og skapte havene."
        ]
      },
      {
        id: "meteor",
        icon: "meteor",
        label: "Meteorskurer",
        title: "Det store bombardementet",
        badge: "Urjorden • Rommet",
        dotColor: "#facc15",
        lon: -75, lat: -14, alt: 5.4,
        sizeLabel: "Opptil 100 km",
        subLabel: "Betydning",
        sub: "Brakte is, vann og mineraler til den unge Jorda",
        facts: [
          "I hundrevis av millioner år traff utallige asteroider og kometer den nyfødte planeten.",
          "Kometer og vannrike asteroider bidro til å fylle jordas første verdenshav.",
          "Voldsomme nedslag skapte glødende kratre og smeltet deler av skorpen på nytt."
        ]
      }
    ],
    1: [
      {
        id: "trilobite",
        icon: "trilobite",
        label: "Trilobitt",
        title: "Trilobitt",
        badge: "Kambrium • Urhav",
        dotColor: "#22d3ee",
        lon: 24, lat: -18, alt: 5.0,
        sizeLabel: "3–70 cm",
        subLabel: "Levested",
        sub: "Grunne, varme havbunner",
        facts: [
          "Et pansret leddyr med tredelt kropp og noen av naturens aller første sammensatte øyne av kalkspatkrystaller.",
          "Trilobitter levde i havet i nesten 270 millioner år – og finnes ofte som fossiler i Oslofeltet i Norge.",
          "De krøp langs havbunnen og kunne rulle seg sammen som kuler for å beskytte seg mot rovdyr."
        ]
      },
      {
        id: "anomalocaris",
        icon: "anomalocaris",
        label: "Anomalocaris",
        title: "Anomalocaris",
        badge: "Kambrium • Topprovdyr",
        dotColor: "#38bdf8",
        lon: -68, lat: 12, alt: 5.3,
        sizeLabel: "Opptil 1 m",
        subLabel: "Levested",
        sub: "Åpent varmt kysthav",
        facts: [
          "Jordas første store topprovdyr – opptil én meter lang i et urhav fullt av bittesmå dyr.",
          "Hadde store stilkøyne med over 16 000 linser, bølgete sidefinner og to piggete gripeklør.",
          "Navnet betyr «merkelig reke», fordi ulike kroppsdeler først ble trodd å tilhøre tre forskjellige dyr."
        ]
      },
      {
        id: "pikaia",
        icon: "pikaia",
        label: "Pikaia",
        title: "Pikaia",
        badge: "Kambrium • Ryggstreng",
        dotColor: "#67e8f9",
        lon: 128, lat: 24, alt: 5.0,
        sizeLabel: "Ca. 4 cm",
        subLabel: "Betydning",
        sub: "En fjern slektning til alle virveldyr",
        facts: [
          "Et lite, ålelignende dyr med en bøyelig ryggstreng (notokord) langs hele ryggen.",
          "V-formede muskelbunter langs kroppen ga smidige svømmebevegelser gjennom vannet.",
          "Viser de tidligste trinnene i utviklingen mot fisk, amfibier, dinosaurer og mennesker."
        ]
      }
    ],
    2: [
      {
        id: "dimetrodon",
        icon: "dimetrodon",
        label: "Dimetrodon",
        title: "Dimetrodon",
        badge: "Pangea • Seilrygg",
        dotColor: "#f59e0b",
        lon: -14, lat: 16, alt: 5.1,
        sizeLabel: "Opptil 4 m",
        subLabel: "Levested",
        sub: "Elvedaler og tørre sletter på Pangea",
        facts: [
          "Ofte forvekslet med dinosaurer, men levde 40 millioner år før dem og var faktisk nærmere i slekt med pattedyr.",
          "Det store ryggseilet med blodårer hjalp trolig med å varme opp kroppen raskt i morgensolen.",
          "Hadde to ulike typer skarpe tenner og var et fryktet topprovdyr på superkontinentet."
        ]
      },
      {
        id: "glossopteris",
        icon: "fern",
        label: "Glossopteris",
        title: "Frøbregnen Glossopteris",
        badge: "Pangea • Planteliv",
        dotColor: "#84cc16",
        lon: 28, lat: -36, alt: 5.1,
        sizeLabel: "Opptil 30 m høye trær",
        subLabel: "Vitenskapelig spor",
        sub: "Fossiler på fem kontinenter beviste Pangea",
        facts: [
          "Et tre med tungeformede blader som dannet enorme skoger i den sørlige delen av Pangea.",
          "Fossiler finnes i dag i Sør-Amerika, Afrika, India, Australia og til og med på Antarktis.",
          "Fordi de tunge frøene ikke kunne flyte over verdenshav, beviste planten at kontinentene hang sammen."
        ]
      },
      {
        id: "lystrosaurus",
        icon: "lystrosaurus",
        label: "Lystrosaurus",
        title: "Lystrosaurus",
        badge: "Pangea • Overlever",
        dotColor: "#eab308",
        lon: 66, lat: -8, alt: 5.2,
        sizeLabel: "Ca. 1–2 m",
        subLabel: "Levested",
        sub: "Kystsletter og elvebredder rundt Tethyshavet",
        facts: [
          "En kraftig, grise-stor planteeter med hornnebb og to støttenner til å grave opp røtter.",
          "Overlevde den katastrofale perm-trias-utryddelsen og ble en periode verdens mest tallrike landdyr.",
          "Store lunger og hulegraving hjalp den gjennom tørr varme og støvstormer."
        ]
      }
    ],
    3: [
      {
        id: "trex",
        icon: "trex",
        label: "T. rex",
        title: "Tyrannosaurus rex",
        badge: "Kritt • Landrovdyr",
        dotColor: "#84cc16",
        lon: -102, lat: 42, alt: 5.2,
        sizeLabel: "12 m lang • 8 tonn",
        subLabel: "Levested",
        sub: "Frodige skoger og elvesletter i Vest-Nord-Amerika",
        facts: [
          "En av de største kjøttetende dinosaurene – med en bitekraft som kunne knuse bein.",
          "Hadde fremovervendte øyne for skarpt dybdesyn og en luktesans som overgikk dagens hunder.",
          "Levde helt på slutten av krittiden før Chicxulub-asteroiden traff for 66 millioner år siden."
        ]
      },
      {
        id: "mosasaurus",
        icon: "mosasaurus",
        label: "Mosasaurus",
        title: "Mosasaurus",
        badge: "Kritt • Havøgle",
        dotColor: "#22d3ee",
        lon: -16, lat: 24, alt: 5.1,
        sizeLabel: "Opptil 15–17 m",
        subLabel: "Levested",
        sub: "Varme, grunne kritthav",
        facts: [
          "En gigantisk marin øgle – ikke en dinosaur, men i slekt med dagens varaner og slanger.",
          "Hadde fire kraftige luffer, en halvmåneformet halefinne og ekstra tenner i ganen for å holde byttet fast.",
          "Høyt havnivå i krittiden skapte enorme varme hav der mosasaurer var havets herskere."
        ]
      },
      {
        id: "flower",
        icon: "flower",
        label: "Blomsterplanter",
        title: "De første blomsterplantene",
        badge: "Kritt • Planteliv",
        dotColor: "#f472b6",
        lon: 102, lat: 28, alt: 5.1,
        sizeLabel: "Magnolia-slektninger",
        subLabel: "Betydning",
        sub: "Startet samspillet mellom blomster og insekter",
        facts: [
          "I krittiden dukket de første blomsterplantene opp og forvandlet grønne bregneskoger med farger.",
          "Duft, pollen og nektar ga fremvekst av bier, sommerfugler og nye pollinerende insekter.",
          "Klimaet var så varmt og isfritt at tette skoger vokste helt opp mot nord- og sørpolen."
        ]
      }
    ],
    4: [
      {
        id: "mammoth",
        icon: "mammoth",
        label: "Mammut",
        title: "Ullhåret mammut",
        badge: "Siste istid • Mammutsteppe",
        dotColor: "#93c5fd",
        lon: 96, lat: 60, alt: 5.2,
        sizeLabel: "3,4 m høy • 6 tonn",
        subLabel: "Levested",
        sub: "Kalde gress-stepper i Sibir og Nord-Eurasia",
        facts: [
          "Tykke lag med opptil én meter lang ull, små ører og et fettlag holdt varmen i −40 °C.",
          "De buede, opptil fire meter lange støttennene ble brukt til å feie bort snø for å nå gress.",
          "Det er faktisk funnet over 20 fossile mammuttenner og knokler i Gudbrandsdalen og Østerdalen i Norge!"
        ]
      },
      {
        id: "sabertooth",
        icon: "sabertooth",
        label: "Sabeltanntiger",
        title: "Sabeltanntiger (Smilodon)",
        badge: "Siste istid • Rovdyr",
        dotColor: "#f59e0b",
        lon: -96, lat: 28, alt: 5.1,
        sizeLabel: "2 m lang • 18 cm tenner",
        subLabel: "Levested",
        sub: "Åpne gressletter sør for isbreene i Amerika",
        facts: [
          "Ekstremt kraftig bygget kattedyr – mer som en muskuløs bjørn i overkroppen enn dagens løver.",
          "Kunne gape hele 120° for å bruke de to lange, taggete hjørnetennene i bakholdsangrep.",
          "Døde ut for rundt 10 000 år siden da istiden tok slutt og de store byttedyrene forsvant."
        ]
      },
      {
        id: "reindeer",
        icon: "reindeer",
        label: "Iskant & reinsdyr",
        title: "Livet langs iskanten",
        badge: "Siste istid • Nord-Europa",
        dotColor: "#e0f2fe",
        lon: 14, lat: 52, alt: 5.1,
        sizeLabel: "3 km tykk innlandsis",
        subLabel: "Levested",
        sub: "Tundra sør for den skandinaviske isbreen",
        facts: [
          "Hele Norge lå begravd under opptil 3 km tykk is som slipte ut fjordene og fjellene våre.",
          "Langs iskanten vandret enorme flokker med reinsdyr – fulgt av de første jegerne i Nord-Europa.",
          "Da isen trakk seg tilbake for rundt 11 000 år siden, fulgte både reinsdyr og mennesker langs norskekysten."
        ]
      }
    ],
    5: [
      {
        id: "whale",
        icon: "whale",
        label: "Blåhval",
        title: "Blåhval",
        badge: "I dag • Verdenshavene",
        dotColor: "#38bdf8",
        lon: -34, lat: 28, alt: 5.2,
        sizeLabel: "Opptil 30 m • 180 tonn",
        subLabel: "Levested",
        sub: "Åpne verdenshav fra polene til ekvator",
        facts: [
          "Det største dyret som noensinne har levd på Jorda – hjertet alene er stort som en liten bil.",
          "Spiser opptil fire tonn bittesmå krill om dagen ved å filtrere sjøvann gjennom bardene.",
          "De dype, lavfrekvente sangene kan bære flere hundre kilometer gjennom verdenshavene."
        ]
      },
      {
        id: "rainforest",
        icon: "tree",
        label: "Regnskog",
        title: "Tropisk regnskog (Amazonas)",
        badge: "I dag • Biom",
        dotColor: "#22c55e",
        lon: -62, lat: -5, alt: 5.1,
        sizeLabel: "Over 50 % av landartene",
        subLabel: "Betydning",
        sub: "Klodens rikeste økosystem og viktige karbonlager",
        facts: [
          "Trærne pumper ut enorme mengder vanndamp som danner «flygende elver» av regnskyer over kontinentet.",
          "Et eneste kjempetre i trekronelaget kan være hjem for hundrevis av insekt-, fugle- og plantearter.",
          "Dekker bare ca. 6 % av jordas landareal, men huser over halvparten av alle kjente landarter."
        ]
      },
      {
        id: "polarbear",
        icon: "polarbear",
        label: "Isbjørn",
        title: "Isbjørn",
        badge: "I dag • Arktis",
        dotColor: "#e2e8f0",
        lon: 18, lat: 77, alt: 5.2,
        sizeLabel: "2,5 m • 500–700 kg",
        subLabel: "Levested",
        sub: "Arktisk havis – blant annet på Svalbard",
        facts: [
          "Pelsen ser hvit ut fordi hvert hår er hult og gjennomsiktig – men huden under er helt svart for å fange solvarme.",
          "Er en utmerket svømmer som bruker sjøisen som jaktplattform for å fange ringsel.",
          "Svalbard og Barentshavet er blant verdens viktigste leveområder for isbjørn."
        ]
      }
    ]
  };

  let ctx = null;
  let initialized = false;
  let active = false;
  let currentEra = 5;
  let highlightedId = null;

  // Cache for 512×512 illustrasjoner, dataURL-er og Three.js-teksturer
  const artCanvasCache = {};
  const artDataUrlCache = {};
  const medallionTexCache = {};

  // DOM-elementer
  let modalEl = null;
  let modalSpecimen = null;
  let panelEl = null;
  let reopenBtnEl = null;
  let panelDismissed = false;
  let lastFullscreenState = false;
  let lastRenderedPanelEra = -1;

  /* -------------------------------------------------------------
     Hjelpere for tegning av rike 512×512 naturhistoriske illustrasjoner
     ------------------------------------------------------------- */
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function paintCircularBackdrop(g, cx, cy, r, topCol, midCol, botCol) {
    const grad = g.createLinearGradient(cx, cy - r, cx, cy + r);
    grad.addColorStop(0, topCol);
    grad.addColorStop(0.55, midCol);
    grad.addColorStop(1, botCol);
    g.fillStyle = grad;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  function drawSunbeams(g, cx, cy, r, col) {
    g.save();
    g.fillStyle = col;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(cx + i * 42 - 18, cy - r);
      g.lineTo(cx + i * 42 + 12, cy - r);
      g.lineTo(cx + i * 74 + 54, cy + r);
      g.lineTo(cx + i * 74 - 24, cy + r);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawDetailedArt(g, icon) {
    // Tegner sentrert i (256, 256) med sirkulær radius ~230
    const cx = 256;
    const cy = 256;
    const R = 236;

    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();
    g.lineCap = "round";
    g.lineJoin = "round";

    if (icon === "volcano") {
      paintCircularBackdrop(g, cx, cy, R, "#1c0a09", "#5c1d0c", "#ea580c");
      // Glødende askesky og magmasprut
      const glow = g.createRadialGradient(256, 175, 16, 256, 175, 165);
      glow.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      glow.addColorStop(0.45, "rgba(249, 115, 22, 0.55)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, 512, 512);

      // Røyksky
      g.fillStyle = "rgba(38, 22, 20, 0.85)";
      [[210, 118, 52], [258, 96, 62], [312, 122, 48], [182, 148, 38], [332, 152, 36]].forEach((p) => {
        g.beginPath();
        g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
        g.fill();
      });

      // Vulkankjegle med mørk basalt-skygging
      const mGrad = g.createLinearGradient(120, 180, 390, 440);
      mGrad.addColorStop(0, "#291815");
      mGrad.addColorStop(0.55, "#422119");
      mGrad.addColorStop(1, "#1c0e0c");
      g.fillStyle = mGrad;
      g.beginPath();
      g.moveTo(40, 445);
      g.lineTo(194, 202);
      g.lineTo(222, 214);
      g.lineTo(256, 204);
      g.lineTo(292, 216);
      g.lineTo(318, 202);
      g.lineTo(476, 445);
      g.closePath();
      g.fill();

      // Glødende krater og lavastrømmer
      g.fillStyle = "#fde047";
      g.beginPath();
      g.ellipse(256, 206, 56, 15, 0, 0, Math.PI * 2);
      g.fill();

      const lavaPaths = [
        [[248, 210], [234, 272], [202, 336], [164, 435]],
        [[264, 210], [282, 280], [326, 344], [362, 438]],
        [[256, 212], [254, 294], [272, 368], [262, 444]]
      ];
      lavaPaths.forEach((pts) => {
        g.strokeStyle = "#f97316";
        g.lineWidth = 20;
        g.beginPath();
        pts.forEach((p, i) => (i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1])));
        g.stroke();
        g.strokeStyle = "#fef08a";
        g.lineWidth = 7;
        g.stroke();
      });

      // Lavasjø nederst + flygende glør
      const lake = g.createLinearGradient(0, 405, 0, 495);
      lake.addColorStop(0, "#fb923c");
      lake.addColorStop(0.45, "#fde047");
      lake.addColorStop(1, "#c2410c");
      g.fillStyle = lake;
      g.fillRect(0, 412, 512, 100);

      g.fillStyle = "#fef08a";
      [[220, 162, 5], [242, 134, 6], [274, 148, 5], [296, 174, 4], [190, 178, 4], [320, 186, 5]].forEach((s) => {
        g.beginPath();
        g.arc(s[0], s[1], s[2], 0, Math.PI * 2);
        g.fill();
      });

    } else if (icon === "meteor") {
      paintCircularBackdrop(g, cx, cy, R, "#050918", "#1e1220", "#7c2d12");
      // Stjerner
      g.fillStyle = "rgba(255,255,255,0.75)";
      [[110, 120, 2], [170, 92, 3], [320, 88, 2.5], [392, 142, 2], [92, 210, 2.5], [412, 232, 3]].forEach((s) => {
        g.beginPath();
        g.arc(s[0], s[1], s[2], 0, Math.PI * 2);
        g.fill();
      });

      // Kurvet glødende urjord-horisont nederst
      const hor = g.createRadialGradient(290, 620, 170, 290, 620, 290);
      hor.addColorStop(0, "#f97316");
      hor.addColorStop(0.6, "#7c2d12");
      hor.addColorStop(1, "#2a120c");
      g.fillStyle = hor;
      g.beginPath();
      g.arc(290, 620, 255, Math.PI, Math.PI * 2);
      g.fill();

      // Flammelag i asteroidens hale
      const tail = g.createLinearGradient(74, 78, 344, 342);
      tail.addColorStop(0, "rgba(250, 204, 21, 0)");
      tail.addColorStop(0.45, "rgba(234, 88, 12, 0.68)");
      tail.addColorStop(0.82, "rgba(251, 146, 60, 0.94)");
      tail.addColorStop(1, "rgba(254, 249, 195, 1)");
      g.fillStyle = tail;
      g.beginPath();
      g.moveTo(86, 78);
      g.lineTo(366, 292);
      g.lineTo(298, 360);
      g.closePath();
      g.fill();

      // Glødende plasma-front
      const shock = g.createRadialGradient(334, 326, 12, 334, 326, 94);
      shock.addColorStop(0, "rgba(255, 253, 224, 1)");
      shock.addColorStop(0.42, "rgba(251, 146, 60, 0.8)");
      shock.addColorStop(1, "rgba(234, 88, 12, 0)");
      g.fillStyle = shock;
      g.beginPath();
      g.arc(334, 326, 94, 0, Math.PI * 2);
      g.fill();

      // Kantete stein-asteroide med kratre
      const rock = g.createRadialGradient(312, 304, 10, 322, 316, 62);
      rock.addColorStop(0, "#a87954");
      rock.addColorStop(0.55, "#5c3424");
      rock.addColorStop(1, "#261410");
      g.fillStyle = rock;
      g.beginPath();
      g.moveTo(276, 292);
      g.lineTo(306, 266);
      g.lineTo(354, 274);
      g.lineTo(378, 312);
      g.lineTo(362, 356);
      g.lineTo(316, 368);
      g.lineTo(278, 342);
      g.closePath();
      g.fill();
      g.strokeStyle = "#fde047";
      g.lineWidth = 4;
      g.stroke();

      g.fillStyle = "rgba(20, 10, 8, 0.5)";
      [[312, 302, 12], [344, 326, 10], [322, 342, 8]].forEach((cr) => {
        g.beginPath();
        g.arc(cr[0], cr[1], cr[2], 0, Math.PI * 2);
        g.fill();
      });

    } else if (icon === "trilobite") {
      paintCircularBackdrop(g, cx, cy, R, "#083344", "#0e7490", "#164e63");
      drawSunbeams(g, cx, cy, R, "rgba(165, 243, 252, 0.08)");
      // Sandbunn nederst
      g.fillStyle = "#856a4d";
      g.beginPath();
      g.ellipse(256, 465, 250, 90, 0, 0, Math.PI * 2);
      g.fill();

      g.save();
      g.translate(256, 262);
      g.rotate(-0.16);

      // Følehorn
      g.strokeStyle = "#a5f3fc";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-26, -124);
      g.quadraticCurveTo(-56, -172, -96, -184);
      g.moveTo(26, -124);
      g.quadraticCurveTo(56, -172, 96, -184);
      g.stroke();

      // Sidepigger (pleurale ryggrader)
      g.fillStyle = "#0f5266";
      g.strokeStyle = "#67e8f9";
      g.lineWidth = 2.5;
      for (let i = 0; i < 9; i++) {
        const y = -58 + i * 21;
        const w = 96 - Math.abs(i - 3.2) * 8;
        g.beginPath();
        g.moveTo(-w + 10, y - 7);
        g.lineTo(-w - 22, y + 12);
        g.lineTo(-w + 8, y + 11);
        g.closePath();
        g.fill();
        g.stroke();

        g.beginPath();
        g.moveTo(w - 10, y - 7);
        g.lineTo(w + 22, y + 12);
        g.lineTo(w - 8, y + 11);
        g.closePath();
        g.fill();
        g.stroke();
      }

      // Hovedskjold (cephalon) med lange kinnpigger
      const shellGrad = g.createLinearGradient(-100, -140, 100, 140);
      shellGrad.addColorStop(0, "#7dd3fc");
      shellGrad.addColorStop(0.45, "#22d3ee");
      shellGrad.addColorStop(1, "#0e7490");

      g.fillStyle = shellGrad;
      g.beginPath();
      g.ellipse(0, -64, 104, 68, 0, Math.PI, Math.PI * 2);
      g.lineTo(122, 6);
      g.lineTo(86, -42);
      g.lineTo(-86, -42);
      g.lineTo(-122, 6);
      g.closePath();
      g.fill();
      g.strokeStyle = "#cffafe";
      g.lineWidth = 3;
      g.stroke();

      // Segmentert kropp (thorax) og haleskjold (pygidium)
      for (let i = 0; i < 9; i++) {
        const y = -54 + i * 20;
        const rx = 92 - i * 4.8;
        g.fillStyle = i % 2 === 0 ? "#189ab4" : "#157f99";
        g.beginPath();
        g.ellipse(0, y, rx, 13, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(8, 51, 68, 0.72)";
        g.lineWidth = 2.5;
        g.stroke();

        // Midtlobe (aksialrygg)
        g.fillStyle = i % 2 === 0 ? "#67e8f9" : "#38bdf8";
        g.beginPath();
        g.ellipse(0, y, rx * 0.36, 11, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      // Halvmåneformede fasettøyne
      g.fillStyle = "#082f49";
      g.strokeStyle = "#fef08a";
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(-44, -84, 13, 22, -0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(44, -84, 13, 22, 0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Glabella (panneforhøyning)
      g.fillStyle = "#38bdf8";
      g.beginPath();
      g.ellipse(0, -82, 26, 40, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#083344";
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();

    } else if (icon === "anomalocaris") {
      paintCircularBackdrop(g, cx, cy, R, "#082f49", "#0369a1", "#0c4a6e");
      drawSunbeams(g, cx, cy, R, "rgba(186, 230, 253, 0.10)");

      g.save();
      g.translate(264, 262);
      g.rotate(-0.18);

      // Halesvifte
      g.fillStyle = "#f97316";
      [-0.5, -0.18, 0.18, 0.5].forEach((ang) => {
        g.save();
        g.translate(128, 0);
        g.rotate(ang);
        g.beginPath();
        g.ellipse(36, 0, 44, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#fed7aa";
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      });

      // 8 par bølgete svømmefinner langs sidene
      for (let i = 0; i < 8; i++) {
        const x = -64 + i * 26;
        const size = 50 - Math.abs(i - 2.5) * 6.5;
        const fGrad = g.createLinearGradient(x, -size - 16, x, size + 16);
        fGrad.addColorStop(0, "#fdba74");
        fGrad.addColorStop(0.5, "#ea580c");
        fGrad.addColorStop(1, "#fdba74");
        g.fillStyle = fGrad;
        g.beginPath();
        g.ellipse(x, -26 - size * 0.35, 22, size * 0.65, -0.35, 0, Math.PI * 2);
        g.ellipse(x, 26 + size * 0.35, 22, size * 0.65, 0.35, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(124, 45, 18, 0.55)";
        g.lineWidth = 2;
        g.stroke();
      }

      // Segmentert ryggkropp
      const bGrad = g.createLinearGradient(-120, -40, 140, 40);
      bGrad.addColorStop(0, "#fb923c");
      bGrad.addColorStop(0.55, "#c2410c");
      bGrad.addColorStop(1, "#7c2d12");
      g.fillStyle = bGrad;
      g.beginPath();
      g.ellipse(10, 0, 134, 38, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#ffedd5";
      g.lineWidth = 2.5;
      g.stroke();

      for (let x = -72; x <= 104; x += 24) {
        g.strokeStyle = "rgba(124, 45, 18, 0.65)";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, -30);
        g.quadraticCurveTo(x + 8, 0, x, 30);
        g.stroke();
      }

      // To piggete gripeklør foran munnen
      g.strokeStyle = "#fed7aa";
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-108, -14);
      g.quadraticCurveTo(-170, -42, -162, 16);
      g.moveTo(-108, 14);
      g.quadraticCurveTo(-168, 48, -148, 72);
      g.stroke();

      g.strokeStyle = "#fef08a";
      g.lineWidth = 3;
      [[-142, -24], [-156, -8], [-158, 10], [-142, 34], [-152, 54]].forEach((sp) => {
        g.beginPath();
        g.moveTo(sp[0], sp[1]);
        g.lineTo(sp[0] + 16, sp[1] + 6);
        g.stroke();
      });

      // Store stilkøyne
      [[-98, -42], [-98, 42]].forEach((ep) => {
        g.strokeStyle = "#fb923c";
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(-90, ep[1] * 0.45);
        g.lineTo(ep[0], ep[1]);
        g.stroke();
        g.fillStyle = "#fef08a";
        g.beginPath();
        g.arc(ep[0], ep[1], 14, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#0f172a";
        g.beginPath();
        g.arc(ep[0] - 4, ep[1], 6, 0, Math.PI * 2);
        g.fill();
      });
      g.restore();

    } else if (icon === "pikaia") {
      paintCircularBackdrop(g, cx, cy, R, "#042f2e", "#0f766e", "#115e59");
      drawSunbeams(g, cx, cy, R, "rgba(153, 246, 228, 0.09)");

      // S-kurvet gjennomskinnelig kropp med ryggstreng og V-muskler
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const u = i / 28;
        const x = 82 + u * 348;
        const y = 262 + Math.sin(u * Math.PI * 2.1 - 0.5) * 58;
        const w = Math.sin(Math.pow(u, 0.72) * Math.PI) * 32 + 5;
        pts.push({ x, y, w });
      }

      // Gjennomskinnelig ryggfinne
      g.fillStyle = "rgba(165, 243, 252, 0.34)";
      g.beginPath();
      pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y - p.w - 14) : g.lineTo(p.x, p.y - p.w - 14)));
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].x, pts[i].y + pts[i].w * 0.9);
      g.closePath();
      g.fill();

      // Selve kroppen
      const bodyGrad = g.createLinearGradient(82, 200, 430, 320);
      bodyGrad.addColorStop(0, "#cffafe");
      bodyGrad.addColorStop(0.5, "#67e8f9");
      bodyGrad.addColorStop(1, "#22d3ee");
      g.fillStyle = bodyGrad;
      g.beginPath();
      pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y - p.w) : g.lineTo(p.x, p.y - p.w)));
      for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i].x, pts[i].y + pts[i].w);
      g.closePath();
      g.fill();
      g.strokeStyle = "#ecfeff";
      g.lineWidth = 2.5;
      g.stroke();

      // V-formede muskelblokker (myomerer)
      g.strokeStyle = "rgba(14, 116, 144, 0.55)";
      g.lineWidth = 2.5;
      for (let i = 3; i < pts.length - 2; i += 2) {
        const p = pts[i];
        g.beginPath();
        g.moveTo(p.x - 6, p.y - p.w * 0.78);
        g.lineTo(p.x + 8, p.y);
        g.lineTo(p.x - 6, p.y + p.w * 0.78);
        g.stroke();
      }

      // Lysende gylden ryggstreng (notokord)
      g.strokeStyle = "#fde047";
      g.lineWidth = 5;
      g.beginPath();
      pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y - p.w * 0.25) : g.lineTo(p.x, p.y - p.w * 0.25)));
      g.stroke();

      // Små antenner på hodet til venstre
      const head = pts[0];
      g.strokeStyle = "#ecfeff";
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(head.x, head.y);
      g.quadraticCurveTo(head.x - 24, head.y - 26, head.x - 42, head.y - 18);
      g.moveTo(head.x, head.y + 4);
      g.quadraticCurveTo(head.x - 22, head.y + 24, head.x - 38, head.y + 22);
      g.stroke();

    } else if (icon === "dimetrodon") {
      paintCircularBackdrop(g, cx, cy, R, "#7c2d12", "#c2410c", "#fbbf24");
      // Ørken- og elveslette nederst
      g.fillStyle = "#92400e";
      g.fillRect(0, 355, 512, 160);
      g.fillStyle = "#b45309";
      g.beginPath();
      g.ellipse(256, 366, 260, 42, 0, 0, Math.PI * 2);
      g.fill();

      // Høyt, rikt åretegnet ryggseil
      const sailGrad = g.createLinearGradient(250, 96, 250, 290);
      sailGrad.addColorStop(0, "#ef4444");
      sailGrad.addColorStop(0.5, "#f97316");
      sailGrad.addColorStop(1, "#b45309");
      g.fillStyle = sailGrad;
      g.beginPath();
      g.moveTo(154, 272);
      g.bezierCurveTo(156, 114, 342, 102, 352, 276);
      g.closePath();
      g.fill();
      g.strokeStyle = "#7c2d12";
      g.lineWidth = 4;
      g.stroke();

      // Beinstråler i seilet
      g.strokeStyle = "rgba(254, 215, 170, 0.72)";
      g.lineWidth = 4.5;
      for (let i = 0; i < 11; i++) {
        const u = i / 10;
        const bx = 168 + u * 172;
        const tx = 162 + u * 184 + (u - 0.5) * 18;
        const ty = 132 + Math.pow((u - 0.5) * 2, 2) * 86;
        g.beginPath();
        g.moveTo(bx, 276);
        g.lineTo(tx, ty);
        g.stroke();
      }

      // Hale, muskuløs kropp, bein og kjeve
      g.fillStyle = "#78350f";
      // Bakbein og hale
      g.beginPath();
      g.moveTo(334, 286);
      g.quadraticCurveTo(418, 304, 462, 342);
      g.quadraticCurveTo(408, 338, 336, 326);
      g.closePath();
      g.fill();

      const bodyG = g.createLinearGradient(110, 250, 350, 350);
      bodyG.addColorStop(0, "#b45309");
      bodyG.addColorStop(0.6, "#92400e");
      bodyG.addColorStop(1, "#5c260a");
      g.fillStyle = bodyG;
      g.beginPath();
      g.ellipse(252, 298, 108, 40, 0.04, 0, Math.PI * 2);
      g.fill();

      // Bein med klør
      [[178, 320], [312, 322]].forEach((leg) => {
        g.fillStyle = "#78350f";
        g.beginPath();
        g.moveTo(leg[0] - 18, leg[1]);
        g.lineTo(leg[0] - 26, leg[1] + 68);
        g.lineTo(leg[0] + 10, leg[1] + 68);
        g.lineTo(leg[0] + 18, leg[1]);
        g.closePath();
        g.fill();
      });

      // Hode og skarpe tenner
      g.fillStyle = "#92400e";
      g.beginPath();
      g.moveTo(154, 268);
      g.lineTo(86, 266);
      g.lineTo(74, 292);
      g.lineTo(132, 302);
      g.lineTo(94, 314);
      g.lineTo(156, 322);
      g.closePath();
      g.fill();
      g.fillStyle = "#fef08a";
      g.beginPath();
      g.arc(124, 280, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.arc(122, 280, 3.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      for (let x = 82; x <= 122; x += 10) {
        g.beginPath();
        g.moveTo(x, 294);
        g.lineTo(x + 4, 307);
        g.lineTo(x + 8, 295);
        g.fill();
      }

    } else if (icon === "fern") {
      paintCircularBackdrop(g, cx, cy, R, "#14532d", "#365314", "#1a2e05");
      // Solglimt i bregneskogen
      const sun = g.createRadialGradient(256, 130, 10, 256, 130, 220);
      sun.addColorStop(0, "rgba(254, 240, 138, 0.32)");
      sun.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sun;
      g.fillRect(0, 0, 512, 512);

      // Trestamme nederst
      g.fillStyle = "#5c3a21";
      g.fillRect(240, 328, 32, 160);

      // 5 detaljerte Glossopteris-blader i vifte
      const leaves = [
        { ang: -0.92, len: 168, w: 46, c1: "#65a30d", c2: "#3f6212" },
        { ang: 0.92,  len: 168, w: 46, c1: "#65a30d", c2: "#3f6212" },
        { ang: -0.46, len: 205, w: 54, c1: "#84cc16", c2: "#4d7c0f" },
        { ang: 0.46,  len: 205, w: 54, c1: "#84cc16", c2: "#4d7c0f" },
        { ang: 0.0,   len: 238, w: 62, c1: "#a3e635", c2: "#4d7c0f" }
      ];
      leaves.forEach((lf) => {
        g.save();
        g.translate(256, 344);
        g.rotate(lf.ang);
        const lg = g.createLinearGradient(0, 0, 0, -lf.len);
        lg.addColorStop(0, lf.c2);
        lg.addColorStop(1, lf.c1);
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(-lf.w, -lf.len * 0.35, -lf.w * 0.9, -lf.len * 0.8, 0, -lf.len);
        g.bezierCurveTo(lf.w * 0.9, -lf.len * 0.8, lf.w, -lf.len * 0.35, 0, 0);
        g.fill();
        g.strokeStyle = "#1a2e05";
        g.lineWidth = 2.5;
        g.stroke();

        // Midtribbe og nervenett
        g.strokeStyle = "#ecfccb";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -lf.len * 0.92);
        g.stroke();

        g.strokeStyle = "rgba(26, 46, 5, 0.5)";
        g.lineWidth = 2;
        for (let y = -28; y > -lf.len * 0.85; y -= 20) {
          const span = Math.sin((-y / lf.len) * Math.PI) * lf.w * 0.72;
          g.beginPath();
          g.moveTo(0, y);
          g.quadraticCurveTo(-span * 0.5, y - 6, -span, y - 16);
          g.moveTo(0, y);
          g.quadraticCurveTo(span * 0.5, y - 6, span, y - 16);
          g.stroke();
        }
        g.restore();
      });

    } else if (icon === "lystrosaurus") {
      paintCircularBackdrop(g, cx, cy, R, "#713f12", "#a16207", "#d97706");
      g.fillStyle = "#78350f";
      g.fillRect(0, 354, 512, 160);

      // Kompakt, kraftig kropp med hudfolder
      const lg = g.createRadialGradient(260, 240, 30, 270, 270, 150);
      lg.addColorStop(0, "#d99b52");
      lg.addColorStop(0.6, "#a16207");
      lg.addColorStop(1, "#5c340b");
      g.fillStyle = lg;
      g.beginPath();
      g.ellipse(294, 274, 122, 74, -0.05, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#451a03";
      g.lineWidth = 3;
      g.stroke();

      // Korte kraftige bein
      [[206, 326], [352, 324]].forEach((p) => {
        g.fillStyle = "#78350f";
        g.beginPath();
        g.roundRect ? g.roundRect(p[0] - 22, p[1], 44, 68, 12) : g.rect(p[0] - 22, p[1], 44, 68);
        g.fill();
      });

      // Karakteristisk bratt snute, nebb og støttenner
      g.fillStyle = "#b4742a";
      g.beginPath();
      g.moveTo(192, 224);
      g.quadraticCurveTo(132, 210, 114, 258);
      g.lineTo(106, 304);
      g.lineTo(148, 316);
      g.lineTo(202, 312);
      g.closePath();
      g.fill();
      g.stroke();

      // Støttann i elfenben
      g.fillStyle = "#fef9c3";
      g.beginPath();
      g.moveTo(134, 286);
      g.quadraticCurveTo(116, 336, 136, 362);
      g.quadraticCurveTo(156, 330, 152, 290);
      g.closePath();
      g.fill();
      g.strokeStyle = "#78350f";
      g.lineWidth = 2.5;
      g.stroke();

      // Øye og hudfolder
      g.fillStyle = "#fef08a";
      g.beginPath();
      g.arc(162, 248, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1c1917";
      g.beginPath();
      g.arc(160, 248, 5, 0, Math.PI * 2);
      g.fill();

    } else if (icon === "trex") {
      paintCircularBackdrop(g, cx, cy, R, "#14532d", "#166534", "#3f6212");
      // Tåkete kritt-jungel bak
      g.fillStyle = "rgba(190, 242, 100, 0.14)";
      g.beginPath();
      g.arc(360, 140, 120, 0, Math.PI * 2);
      g.fill();

      // Kraftig hals og hodeskalle i profil
      const skin = g.createLinearGradient(96, 120, 410, 390);
      skin.addColorStop(0, "#65a30d");
      skin.addColorStop(0.5, "#4d7c0f");
      skin.addColorStop(1, "#1a2e05");
      g.fillStyle = skin;

      g.beginPath();
      g.moveTo(64, 468);
      g.quadraticCurveTo(96, 290, 128, 212);
      g.quadraticCurveTo(162, 146, 250, 142);
      g.lineTo(344, 158);
      g.quadraticCurveTo(426, 172, 434, 216);
      g.quadraticCurveTo(436, 244, 404, 252);
      g.lineTo(258, 254);
      g.lineTo(286, 286);
      g.lineTo(398, 298);
      g.quadraticCurveTo(412, 324, 376, 344);
      g.lineTo(232, 336);
      g.quadraticCurveTo(212, 386, 224, 472);
      g.closePath();
      g.fill();
      g.strokeStyle = "#1a2e05";
      g.lineWidth = 4;
      g.stroke();

      // Lysere underhals og bukstriper
      g.fillStyle = "rgba(190, 242, 100, 0.28)";
      g.beginPath();
      g.moveTo(222, 336);
      g.quadraticCurveTo(188, 390, 198, 468);
      g.lineTo(224, 468);
      g.closePath();
      g.fill();

      // Rød munn og tunge
      g.fillStyle = "#991b1b";
      g.beginPath();
      g.moveTo(246, 246);
      g.lineTo(392, 248);
      g.lineTo(384, 304);
      g.lineTo(252, 296);
      g.closePath();
      g.fill();

      // Krumme, skarpe tenner oppe og nede
      g.fillStyle = "#fefce8";
      for (let i = 0; i < 7; i++) {
        const x = 278 + i * 19;
        const h = i < 4 ? 26 - i * 2 : 16;
        g.beginPath();
        g.moveTo(x, 248);
        g.lineTo(x + 6, 248 + h);
        g.lineTo(x + 13, 248);
        g.closePath();
        g.fill();
      }
      for (let i = 0; i < 6; i++) {
        const x = 286 + i * 18;
        g.beginPath();
        g.moveTo(x, 298);
        g.lineTo(x + 5, 280);
        g.lineTo(x + 11, 298);
        g.closePath();
        g.fill();
      }

      // Markant øyenbrynskam, intenst rav-øye og nesebor
      g.fillStyle = "#365314";
      g.beginPath();
      g.ellipse(258, 174, 36, 15, -0.15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#facc15";
      g.beginPath();
      g.ellipse(262, 196, 15, 13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.ellipse(264, 196, 5, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#14532d";
      g.beginPath();
      g.ellipse(394, 192, 9, 5, 0.25, 0, Math.PI * 2);
      g.fill();

      // Mørke tigrerte skjellstriper over nakken
      g.strokeStyle = "rgba(20, 40, 12, 0.5)";
      g.lineWidth = 8;
      for (let y = 248; y <= 388; y += 28) {
        g.beginPath();
        g.moveTo(108, y);
        g.quadraticCurveTo(148, y - 14, 176, y + 6);
        g.stroke();
      }

    } else if (icon === "mosasaurus") {
      paintCircularBackdrop(g, cx, cy, R, "#083344", "#0284c7", "#0c4a6e");
      drawSunbeams(g, cx, cy, R, "rgba(186, 230, 253, 0.14)");

      // Slank, S-buet havøgle
      const mg = g.createLinearGradient(80, 180, 420, 340);
      mg.addColorStop(0, "#0e7490");
      mg.addColorStop(0.5, "#06b6d4");
      mg.addColorStop(1, "#083344");
      g.fillStyle = mg;

      g.beginPath();
      g.moveTo(64, 246);
      g.quadraticCurveTo(148, 194, 256, 214);
      g.quadraticCurveTo(342, 230, 396, 268);
      g.lineTo(458, 206);
      g.lineTo(432, 276);
      g.lineTo(466, 336);
      g.lineTo(390, 294);
      g.quadraticCurveTo(312, 286, 238, 292);
      g.quadraticCurveTo(144, 300, 64, 268);
      g.closePath();
      g.fill();

      // Lys buk (motskygge-kamuflasje)
      g.fillStyle = "rgba(224, 242, 254, 0.72)";
      g.beginPath();
      g.moveTo(90, 266);
      g.quadraticCurveTo(192, 298, 304, 284);
      g.quadraticCurveTo(202, 268, 90, 266);
      g.fill();

      // Kraftige luffer (for- og bakluffer)
      g.fillStyle = "#0e7490";
      g.beginPath();
      g.ellipse(196, 314, 52, 20, 0.58, 0, Math.PI * 2);
      g.ellipse(308, 304, 36, 14, 0.48, 0, Math.PI * 2);
      g.fill();

      // Kjeve med tenner + øye
      g.strokeStyle = "#082f49";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(68, 258);
      g.lineTo(148, 254);
      g.stroke();
      g.fillStyle = "#ffffff";
      for (let x = 76; x <= 136; x += 11) {
        g.beginPath();
        g.moveTo(x, 257);
        g.lineTo(x + 4, 268);
        g.lineTo(x + 8, 256);
        g.fill();
      }
      g.fillStyle = "#fef08a";
      g.beginPath();
      g.arc(128, 234, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.arc(126, 234, 4, 0, Math.PI * 2);
      g.fill();

      // Bobler
      g.strokeStyle = "rgba(224, 242, 254, 0.65)";
      g.lineWidth = 2.5;
      [[140, 146, 10], [166, 118, 6], [312, 162, 8], [336, 134, 5]].forEach((b) => {
        g.beginPath();
        g.arc(b[0], b[1], b[2], 0, Math.PI * 2);
        g.stroke();
      });

    } else if (icon === "flower") {
      paintCircularBackdrop(g, cx, cy, R, "#14532d", "#15803d", "#052e16");
      // Mørke, blanke magnoliablader bak
      [[-110, 95, -0.5], [116, 86, 0.52], [-96, -88, -2.3], [104, -84, 2.3]].forEach((lf) => {
        g.save();
        g.translate(256 + lf[0], 256 + lf[1]);
        g.rotate(lf[2]);
        g.fillStyle = "#166534";
        g.beginPath();
        g.ellipse(0, 0, 86, 38, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#86efac";
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(-72, 0);
        g.lineTo(72, 0);
        g.stroke();
        g.restore();
      });

      // Ytre og indre kronblader i to lag (magnolia-stil)
      for (let layer = 0; layer < 2; layer++) {
        const count = layer === 0 ? 8 : 6;
        const dist = layer === 0 ? 96 : 64;
        const pw = layer === 0 ? 44 : 34;
        const ph = layer === 0 ? 84 : 62;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + layer * 0.4;
          g.save();
          g.translate(256, 256);
          g.rotate(a);
          const pg = g.createLinearGradient(0, -10, 0, -dist - ph);
          pg.addColorStop(0, layer === 0 ? "#db2777" : "#f472b6");
          pg.addColorStop(0.55, layer === 0 ? "#f9a8d4" : "#fbcfe8");
          pg.addColorStop(1, "#fff1f2");
          g.fillStyle = pg;
          g.beginPath();
          g.ellipse(0, -dist, pw, ph, 0, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = "rgba(157, 23, 77, 0.28)";
          g.lineWidth = 2;
          g.stroke();
          g.restore();
        }
      }

      // Gylden pollen-kjerne
      const cg = g.createRadialGradient(246, 246, 8, 256, 256, 46);
      cg.addColorStop(0, "#fef9c3");
      cg.addColorStop(0.6, "#facc15");
      cg.addColorStop(1, "#ca8a04");
      g.fillStyle = cg;
      g.beginPath();
      g.arc(256, 256, 44, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#a16207";
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.beginPath();
        g.arc(256 + Math.cos(a) * 28, 256 + Math.sin(a) * 28, 4, 0, Math.PI * 2);
        g.fill();
      }

    } else if (icon === "mammoth") {
      paintCircularBackdrop(g, cx, cy, R, "#1e3a8a", "#60a5fa", "#e0f2fe");
      // Snødekte istidsfjell og tundra
      g.fillStyle = "#cbd5e1";
      g.beginPath();
      g.moveTo(0, 340);
      g.lineTo(124, 210);
      g.lineTo(230, 310);
      g.lineTo(356, 194);
      g.lineTo(512, 336);
      g.lineTo(512, 512);
      g.lineTo(0, 512);
      g.closePath();
      g.fill();
      g.fillStyle = "#f1f5f9";
      g.fillRect(0, 358, 512, 160);

      // Ullhåret kropp med typisk skrå rygg og høy skalle
      const fur = g.createLinearGradient(150, 140, 380, 390);
      fur.addColorStop(0, "#7c2d12");
      fur.addColorStop(0.5, "#92400e");
      fur.addColorStop(1, "#451a03");
      g.fillStyle = fur;
      g.beginPath();
      g.moveTo(156, 260);
      g.bezierCurveTo(148, 168, 206, 128, 252, 152);
      g.bezierCurveTo(286, 170, 326, 198, 376, 238);
      g.quadraticCurveTo(408, 272, 392, 344);
      g.lineTo(392, 412);
      g.lineTo(346, 412);
      g.lineTo(340, 348);
      g.lineTo(252, 348);
      g.lineTo(246, 414);
      g.lineTo(196, 414);
      g.lineTo(192, 330);
      g.closePath();
      g.fill();

      // Pels-skjørt og teksturstrøk
      g.strokeStyle = "#b45309";
      g.lineWidth = 4;
      for (let x = 186; x <= 372; x += 14) {
        g.beginPath();
        g.moveTo(x, 276);
        g.lineTo(x - 4, 348 + (x % 3) * 6);
        g.stroke();
      }

      // Snabel
      g.strokeStyle = "#78350f";
      g.lineWidth = 28;
      g.beginPath();
      g.moveTo(176, 240);
      g.bezierCurveTo(138, 286, 136, 356, 172, 384);
      g.stroke();

      // Massive, buede elfenben-støttenner
      const tuskG = g.createLinearGradient(86, 220, 210, 360);
      tuskG.addColorStop(0, "#fffbeb");
      tuskG.addColorStop(1, "#d6c39c");
      g.strokeStyle = tuskG;
      g.lineWidth = 18;
      g.beginPath();
      g.moveTo(186, 270);
      g.bezierCurveTo(106, 364, 52, 314, 92, 198);
      g.stroke();
      g.strokeStyle = "#78350f";
      g.lineWidth = 2.5;
      g.stroke();

      // Øye og lite hårete øre
      g.fillStyle = "#fef08a";
      g.beginPath();
      g.arc(192, 216, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1c1917";
      g.beginPath();
      g.arc(191, 216, 3, 0, Math.PI * 2);
      g.fill();

    } else if (icon === "sabertooth") {
      paintCircularBackdrop(g, cx, cy, R, "#1e293b", "#78350f", "#d97706");

      // Kraftig kattedyr-portrett
      const headG = g.createRadialGradient(256, 212, 30, 256, 240, 148);
      headG.addColorStop(0, "#fbbf24");
      headG.addColorStop(0.6, "#d97706");
      headG.addColorStop(1, "#78350f");

      // Ører
      g.fillStyle = "#b45309";
      [[154, 148], [358, 148]].forEach((e) => {
        g.beginPath();
        g.arc(e[0], e[1], 36, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#451a03";
        g.beginPath();
        g.arc(e[0], e[1] + 4, 20, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#b45309";
      });

      // Hode og kinnskjegg
      g.fillStyle = headG;
      g.beginPath();
      g.ellipse(256, 236, 124, 112, 0, 0, Math.PI * 2);
      g.fill();

      // Pelsflekker og panneringer
      g.fillStyle = "rgba(69, 26, 3, 0.42)";
      [[222, 166, 10], [256, 158, 12], [290, 166, 10], [176, 224, 11], [336, 224, 11]].forEach((sp) => {
        g.beginPath();
        g.ellipse(sp[0], sp[1], sp[2], sp[2] * 0.65, 0, 0, Math.PI * 2);
        g.fill();
      });

      // Snute
      g.fillStyle = "#fef3c7";
      g.beginPath();
      g.ellipse(226, 286, 44, 34, 0, 0, Math.PI * 2);
      g.ellipse(286, 286, 44, 34, 0, 0, Math.PI * 2);
      g.fill();

      // Lange, krumme sabeltenner
      const fangG = g.createLinearGradient(0, 290, 0, 424);
      fangG.addColorStop(0, "#ffffff");
      fangG.addColorStop(1, "#e2e8f0");
      g.fillStyle = fangG;
      g.strokeStyle = "#475569";
      g.lineWidth = 3;
      [[-46, 1], [46, -1]].forEach((f) => {
        const bx = 256 + f[0];
        g.beginPath();
        g.moveTo(bx - 16, 294);
        g.quadraticCurveTo(bx - 8 * f[1], 376, bx + 4 * f[1], 426);
        g.quadraticCurveTo(bx + 20 * f[1], 358, bx + 16, 294);
        g.closePath();
        g.fill();
        g.stroke();
      });

      // Nese og intense øyne
      g.fillStyle = "#451a03";
      g.beginPath();
      g.moveTo(234, 258);
      g.lineTo(278, 258);
      g.lineTo(256, 282);
      g.closePath();
      g.fill();

      [[204, 214], [308, 214]].forEach((ey) => {
        g.fillStyle = "#fef08a";
        g.beginPath();
        g.ellipse(ey[0], ey[1], 22, 14, ey[0] < 256 ? 0.2 : -0.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#0f172a";
        g.beginPath();
        g.ellipse(ey[0], ey[1], 7, 13, 0, 0, Math.PI * 2);
        g.fill();
      });

    } else if (icon === "reindeer") {
      paintCircularBackdrop(g, cx, cy, R, "#0f172a", "#1d4ed8", "#93c5fd");
      // 3 km høy blå isbre i bakgrunnen
      const iceG = g.createLinearGradient(0, 120, 0, 380);
      iceG.addColorStop(0, "#f0f9ff");
      iceG.addColorStop(0.5, "#bae6fd");
      iceG.addColorStop(1, "#38bdf8");
      g.fillStyle = iceG;
      g.beginPath();
      g.moveTo(0, 380);
      g.lineTo(78, 224);
      g.lineTo(156, 260);
      g.lineTo(246, 172);
      g.lineTo(346, 246);
      g.lineTo(426, 198);
      g.lineTo(512, 340);
      g.lineTo(512, 512);
      g.lineTo(0, 512);
      g.closePath();
      g.fill();

      // Snøslette i forgrunnen
      g.fillStyle = "#e2e8f0";
      g.fillRect(0, 368, 512, 150);

      // Reinsdyr i profil med stor vinterman og rikt forgreinet gevir
      g.fillStyle = "#5c4a3e";
      g.beginPath();
      g.ellipse(278, 322, 92, 46, -0.06, 0, Math.PI * 2);
      g.fill();
      // Hvit vinterhals
      g.fillStyle = "#f1f5f9";
      g.beginPath();
      g.moveTo(198, 304);
      g.lineTo(176, 244);
      g.lineTo(222, 256);
      g.lineTo(248, 326);
      g.closePath();
      g.fill();
      // Hode og bein
      g.fillStyle = "#6b5547";
      g.beginPath();
      g.ellipse(174, 242, 34, 18, -0.22, 0, Math.PI * 2);
      g.fill();
      [[220, 352], [244, 356], [322, 354], [346, 350]].forEach((l) => {
        g.strokeStyle = "#4a3b31";
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(l[0], l[1]);
        g.lineTo(l[0] - 4, 428);
        g.stroke();
      });

      // Stort forgreinet gevir
      g.strokeStyle = "#e7d7c1";
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(186, 224);
      g.bezierCurveTo(212, 174, 248, 134, 294, 118);
      g.moveTo(226, 166);
      g.lineTo(214, 126);
      g.moveTo(256, 144);
      g.lineTo(252, 102);
      g.moveTo(182, 226);
      g.bezierCurveTo(164, 182, 140, 156, 118, 142);
      g.moveTo(154, 174);
      g.lineTo(162, 134);
      g.stroke();

    } else if (icon === "whale") {
      paintCircularBackdrop(g, cx, cy, R, "#0c4a6e", "#0369a1", "#082f49");
      drawSunbeams(g, cx, cy, R, "rgba(186, 230, 253, 0.16)");

      g.save();
      g.translate(256, 262);
      g.rotate(-0.22);

      // Majestetisk blåhval
      const wg = g.createLinearGradient(-170, -70, 170, 80);
      wg.addColorStop(0, "#38bdf8");
      wg.addColorStop(0.5, "#0284c7");
      wg.addColorStop(1, "#075985");
      g.fillStyle = wg;
      g.beginPath();
      g.moveTo(-182, -8);
      g.bezierCurveTo(-110, -72, 42, -56, 146, -10);
      g.lineTo(210, -54);
      g.lineTo(192, -2);
      g.lineTo(214, 46);
      g.lineTo(142, 14);
      g.bezierCurveTo(46, 56, -86, 76, -182, 14);
      g.closePath();
      g.fill();

      // Lys riflet buk (strupefurer)
      g.fillStyle = "#e0f2fe";
      g.beginPath();
      g.moveTo(-176, 12);
      g.bezierCurveTo(-92, 68, 8, 52, 64, 24);
      g.bezierCurveTo(-24, 28, -110, 22, -176, 12);
      g.fill();
      g.strokeStyle = "rgba(3, 105, 161, 0.45)";
      g.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.moveTo(-148 + i * 10, 18 + i * 6);
        g.quadraticCurveTo(-54, 40 + i * 4, 34, 24 + i * 2);
        g.stroke();
      }

      // Lang, slank brystfinne + små lyse flekker
      g.fillStyle = "#0369a1";
      g.beginPath();
      g.moveTo(-42, 32);
      g.quadraticCurveTo(22, 92, 58, 96);
      g.quadraticCurveTo(26, 48, -2, 26);
      g.closePath();
      g.fill();

      g.fillStyle = "rgba(186, 230, 253, 0.35)";
      [[-80, -24, 14], [-30, -32, 12], [28, -26, 10], [74, -14, 9]].forEach((m) => {
        g.beginPath();
        g.ellipse(m[0], m[1], m[2], m[2] * 0.5, 0, 0, Math.PI * 2);
        g.fill();
      });

      // Øye
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.arc(-118, 4, 5.5, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Vannstråle/bobler
      g.strokeStyle = "rgba(224, 242, 254, 0.72)";
      g.lineWidth = 3;
      [[136, 164, 8], [156, 132, 6], [186, 106, 11], [296, 152, 7]].forEach((b) => {
        g.beginPath();
        g.arc(b[0], b[1], b[2], 0, Math.PI * 2);
        g.stroke();
      });

    } else if (icon === "tree") {
      paintCircularBackdrop(g, cx, cy, R, "#064e3b", "#15803d", "#052e16");
      drawSunbeams(g, cx, cy, R, "rgba(254, 240, 138, 0.12)");

      // Bakgrunnsskog og tåke
      g.fillStyle = "rgba(6, 78, 59, 0.65)";
      g.fillRect(0, 320, 512, 192);

      // Meget kraftig trestamme med støtte-røtter (kapoktre)
      const trunkG = g.createLinearGradient(212, 230, 300, 440);
      trunkG.addColorStop(0, "#78350f");
      trunkG.addColorStop(0.5, "#5c3317");
      trunkG.addColorStop(1, "#3b1f0e");
      g.fillStyle = trunkG;
      g.beginPath();
      g.moveTo(234, 210);
      g.lineTo(278, 210);
      g.lineTo(294, 370);
      g.lineTo(354, 446);
      g.lineTo(292, 434);
      g.lineTo(256, 454);
      g.lineTo(216, 432);
      g.lineTo(156, 446);
      g.lineTo(218, 370);
      g.closePath();
      g.fill();

      // Hengende lianer
      g.strokeStyle = "#4d7c0f";
      g.lineWidth = 4;
      [[154, 234, 144, 380], [184, 246, 178, 356], [344, 242, 356, 378]].forEach((v) => {
        g.beginPath();
        g.moveTo(v[0], v[1]);
        g.quadraticCurveTo(v[0] + 10, (v[1] + v[3]) * 0.5, v[2], v[3]);
        g.stroke();
      });

      // Flerlags frodig regnskog-trekrone
      const clusters = [
        [156, 216, 68, "#15803d"], [356, 216, 68, "#15803d"],
        [204, 178, 78, "#16a34a"], [308, 178, 78, "#16a34a"],
        [256, 148, 86, "#22c55e"], [214, 146, 52, "#4ade80"],
        [296, 152, 48, "#4ade80"], [256, 198, 66, "#16a34a"]
      ];
      clusters.forEach((cl) => {
        g.fillStyle = cl[3];
        g.beginPath();
        g.arc(cl[0], cl[1], cl[2], 0, Math.PI * 2);
        g.fill();
      });

      // Rød ara-papegøye som levende fargeaksent
      g.fillStyle = "#ef4444";
      g.beginPath();
      g.ellipse(336, 134, 16, 8, -0.45, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#3b82f6";
      g.beginPath();
      g.moveTo(324, 138);
      g.lineTo(304, 156);
      g.lineTo(332, 142);
      g.fill();

    } else if (icon === "polarbear") {
      paintCircularBackdrop(g, cx, cy, R, "#0f172a", "#1e3a8a", "#0c4a6e");
      // Diskret nordlysstripe over polarnatten
      const aur = g.createLinearGradient(80, 96, 430, 180);
      aur.addColorStop(0, "rgba(52, 211, 153, 0)");
      aur.addColorStop(0.5, "rgba(52, 211, 153, 0.35)");
      aur.addColorStop(1, "rgba(56, 189, 248, 0)");
      g.strokeStyle = aur;
      g.lineWidth = 34;
      g.beginPath();
      g.moveTo(64, 142);
      g.bezierCurveTo(180, 74, 320, 172, 448, 106);
      g.stroke();

      // Sjøis-flak i forgrunnen
      g.fillStyle = "#7dd3fc";
      g.beginPath();
      g.moveTo(42, 368);
      g.lineTo(136, 344);
      g.lineTo(392, 344);
      g.lineTo(476, 378);
      g.lineTo(458, 434);
      g.lineTo(66, 434);
      g.closePath();
      g.fill();
      g.fillStyle = "#f0f9ff";
      g.beginPath();
      g.moveTo(54, 368);
      g.lineTo(138, 344);
      g.lineTo(388, 344);
      g.lineTo(464, 374);
      g.lineTo(390, 392);
      g.lineTo(118, 390);
      g.closePath();
      g.fill();

      // Detaljert isbjørn med blågrå skygge og hvit pels
      const bearG = g.createLinearGradient(140, 180, 360, 360);
      bearG.addColorStop(0, "#ffffff");
      bearG.addColorStop(0.65, "#e2e8f0");
      bearG.addColorStop(1, "#94a3b8");
      g.fillStyle = bearG;

      // Kropp
      g.beginPath();
      g.ellipse(294, 272, 98, 56, -0.06, 0, Math.PI * 2);
      g.fill();
      // Bein og kraftige labber
      [[220, 304], [254, 310], [336, 304], [368, 300]].forEach((l) => {
        g.fillStyle = l[0] === 254 || l[0] === 368 ? "#cbd5e1" : "#f8fafc";
        g.beginPath();
        g.ellipse(l[0], l[1] + 30, 20, 44, 0, 0, Math.PI * 2);
        g.fill();
      });
      // Lang hals og hode
      g.fillStyle = "#f8fafc";
      g.beginPath();
      g.moveTo(212, 242);
      g.quadraticCurveTo(164, 212, 130, 226);
      g.quadraticCurveTo(106, 236, 112, 258);
      g.quadraticCurveTo(148, 272, 198, 286);
      g.closePath();
      g.fill();
      // Øre, svart nese og øye
      g.fillStyle = "#e2e8f0";
      g.beginPath();
      g.arc(178, 218, 11, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0f172a";
      g.beginPath();
      g.ellipse(115, 244, 8, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(152, 236, 4.5, 0, Math.PI * 2);
      g.fill();
    }

    // Subtil glass-refleks oppe til venstre
    const sheen = g.createLinearGradient(70, 50, 270, 240);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    sheen.addColorStop(0.5, "rgba(255, 255, 255, 0.04)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = sheen;
    g.beginPath();
    g.ellipse(210, 146, 170, 92, -0.35, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  function getArtCanvas(def) {
    if (!def) return null;
    if (!artCanvasCache[def.id]) {
      const c = makeCanvas(512, 512);
      const g = c.getContext("2d");
      drawDetailedArt(g, def.icon);
      artCanvasCache[def.id] = c;
    }
    return artCanvasCache[def.id];
  }

  function getArtDataUrl(def) {
    if (!def) return "";
    if (!artDataUrlCache[def.id]) {
      const c = getArtCanvas(def);
      artDataUrlCache[def.id] = c ? c.toDataURL("image/png") : "";
    }
    return artDataUrlCache[def.id];
  }

  function createMedallionTexture(def) {
    if (!def) return null;
    if (medallionTexCache[def.id]) return medallionTexCache[def.id];

    const size = 512;
    const c = makeCanvas(size, size);
    const g = c.getContext("2d");
    const art = getArtCanvas(def);

    g.clearRect(0, 0, size, size);

    // Ytre glød rundt medaljongen
    const glow = g.createRadialGradient(256, 214, 128, 256, 214, 216);
    glow.addColorStop(0, "rgba(10, 18, 36, 0.94)");
    glow.addColorStop(0.76, "rgba(10, 18, 36, 0.88)");
    glow.addColorStop(0.86, def.dotColor);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(256, 214, 212, 0, Math.PI * 2);
    g.fill();

    // Tegn selve 512×512-illustrasjonen inn i medaljongsirkelen
    g.save();
    g.beginPath();
    g.arc(256, 214, 174, 0, Math.PI * 2);
    g.clip();
    if (art) {
      g.drawImage(art, 256 - 180, 214 - 180, 360, 360);
    }
    g.restore();

    // Skarp farget metallisk ramme rundt illustrasjonen
    g.strokeStyle = def.dotColor;
    g.lineWidth = 10;
    g.beginPath();
    g.arc(256, 214, 174, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = "rgba(255, 255, 255, 0.45)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(256, 214, 166, 0, Math.PI * 2);
    g.stroke();

    // Navne-pille nederst på medaljongen + lite forstørrelsesikon-hint
    const pillY = 408;
    const pillW = 436;
    const pillH = 82;
    const pillX = (size - pillW) * 0.5;
    g.fillStyle = "rgba(10, 18, 35, 0.94)";
    g.strokeStyle = def.dotColor;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(pillX + 36, pillY);
    g.lineTo(pillX + pillW - 36, pillY);
    g.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + 41);
    g.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - 36, pillY + pillH);
    g.lineTo(pillX + 36, pillY + pillH);
    g.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + 41);
    g.quadraticCurveTo(pillX, pillY, pillX + 36, pillY);
    g.closePath();
    g.fill();
    g.stroke();

    g.fillStyle = "#f8fafc";
    g.font = "600 40px Poppins, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(def.label, 256, pillY + 43);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    medallionTexCache[def.id] = tex;
    return tex;
  }

  /* -------------------------------------------------------------
     Selvforsynt DOM & CSS for stor detaljvisning + fullskjermsliste
     ------------------------------------------------------------- */
  function ensureDom() {
    if (modalEl && panelEl) return;

    const style = document.createElement("style");
    style.id = "earth-specimen-styles";
    style.textContent = `
      /* Høyrestilt fullskjermsliste for dyr & planter */
      #earth-specimen-panel {
        position: fixed;
        top: 58px;
        right: 16px;
        z-index: 32;
        width: 248px;
        max-height: calc(100vh - 96px);
        overflow-y: auto;
        padding: 12px 13px 13px;
        border-radius: 16px;
        background: rgba(12, 20, 38, 0.80);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(148, 197, 255, 0.28);
        box-shadow: 0 12px 34px rgba(2, 6, 23, 0.45);
        color: #f1f5f9;
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      #earth-specimen-panel.hidden {
        display: none;
      }
      .esp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }
      .esp-title-col {
        min-width: 0;
      }
      .esp-kicker {
        display: block;
        font-size: 9.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #93c5fd;
      }
      .esp-title {
        margin: 0;
        font-size: 13.5px;
        font-weight: 600;
        color: #ffffff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .esp-close-btn {
        cursor: pointer;
        border: 1px solid rgba(148, 197, 255, 0.26);
        background: rgba(15, 23, 42, 0.6);
        color: #cbd5e1;
        font-family: inherit;
        font-size: 11px;
        font-weight: 500;
        line-height: 1;
        padding: 5px 8px;
        border-radius: 999px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .esp-close-btn:hover {
        background: rgba(56, 189, 248, 0.24);
        border-color: rgba(125, 211, 252, 0.55);
        color: #ffffff;
      }
      .esp-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .esp-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        text-align: left;
        cursor: pointer;
        padding: 7px 8px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.52);
        border: 1px solid rgba(148, 197, 255, 0.18);
        color: #f1f5f9;
        font-family: inherit;
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
      }
      .esp-item:hover,
      .esp-item.active {
        background: rgba(56, 189, 248, 0.18);
        border-color: rgba(125, 211, 252, 0.55);
        transform: translateX(-2px);
      }
      .esp-thumb {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        flex-shrink: 0;
        border: 2px solid rgba(255, 255, 255, 0.25);
        background: #0f172a;
        object-fit: cover;
      }
      .esp-item-meta {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .esp-item-name {
        font-size: 12.5px;
        font-weight: 600;
        color: #ffffff;
        line-height: 1.25;
      }
      .esp-item-sub {
        font-size: 10.5px;
        color: #93c5fd;
        line-height: 1.25;
        margin-top: 2px;
      }
      .esp-hint {
        margin-top: 9px;
        font-size: 10.5px;
        color: #94a3b8;
        text-align: center;
      }

      /* Diskret knapp for å hente frem listen igjen i fullskjerm etter «Lukk ✕» */
      #earth-specimen-reopen {
        position: fixed;
        top: 58px;
        right: 16px;
        z-index: 32;
        cursor: pointer;
        padding: 7px 12px;
        border-radius: 999px;
        background: rgba(12, 20, 38, 0.78);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 197, 255, 0.3);
        color: #e2e8f0;
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
        font-size: 11.5px;
        font-weight: 500;
        box-shadow: 0 8px 24px rgba(2, 6, 23, 0.4);
      }
      #earth-specimen-reopen:hover {
        background: rgba(56, 189, 248, 0.24);
        color: #ffffff;
      }
      #earth-specimen-reopen.hidden {
        display: none;
      }

      /* Stor detaljvisning ved klikk på medaljong eller listeelement */
      #earth-specimen-modal {
        position: fixed;
        inset: 0;
        z-index: 48;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(4, 7, 18, 0.62);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        font-family: "Poppins", system-ui, -apple-system, sans-serif;
      }
      #earth-specimen-modal.hidden {
        display: none;
      }
      .esm-card {
        width: min(740px, 100%);
        max-height: calc(100vh - 40px);
        overflow-y: auto;
        border-radius: 22px;
        padding: 22px 24px 20px;
        background: rgba(12, 20, 38, 0.92);
        border: 1px solid rgba(148, 197, 255, 0.32);
        box-shadow: 0 24px 64px rgba(2, 6, 23, 0.68);
        color: #f1f5f9;
      }
      .esm-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 16px;
      }
      .esm-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .esm-dot {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        box-shadow: 0 0 12px currentColor;
        flex-shrink: 0;
      }
      .esm-title {
        margin: 0;
        font-size: 20px;
        font-weight: 600;
        color: #ffffff;
      }
      .esm-top-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .esm-badge {
        font-size: 11.5px;
        font-weight: 500;
        padding: 4px 11px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(125, 211, 252, 0.28);
        color: #bae6fd;
      }
      .esm-body {
        display: grid;
        grid-template-columns: 270px 1fr;
        gap: 22px;
        align-items: center;
      }
      @media (max-width: 680px) {
        .esm-body {
          grid-template-columns: 1fr;
        }
      }
      .esm-art-wrap {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .esm-art {
        width: 256px;
        height: 256px;
        border-radius: 50%;
        border: 4px solid #38bdf8;
        box-shadow: 0 14px 36px rgba(2, 6, 23, 0.55);
        background: #0b1324;
      }
      .esm-facts {
        margin: 0 0 14px;
        padding-left: 18px;
        font-size: 13.5px;
        line-height: 1.56;
        color: #e2e8f0;
      }
      .esm-facts li {
        margin-bottom: 6px;
      }
      .esm-chips {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
      }
      .esm-chip {
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.68);
        border: 1px solid rgba(148, 197, 255, 0.18);
      }
      .esm-chip-label {
        display: block;
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #93c5fd;
      }
      .esm-chip-val {
        display: block;
        font-size: 12.5px;
        font-weight: 600;
        color: #ffffff;
        margin-top: 2px;
      }
      .esm-footer {
        margin-top: 18px;
        padding-top: 12px;
        border-top: 1px solid rgba(148, 197, 255, 0.18);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .esm-nav-btn {
        cursor: pointer;
        border: 1px solid rgba(148, 197, 255, 0.28);
        background: rgba(15, 23, 42, 0.65);
        color: #e2e8f0;
        font-family: inherit;
        font-size: 12px;
        font-weight: 500;
        padding: 6px 12px;
        border-radius: 10px;
      }
      .esm-nav-btn:hover {
        background: rgba(56, 189, 248, 0.22);
        color: #ffffff;
      }
      .esm-counter {
        font-size: 11.5px;
        color: #94a3b8;
      }
    `;
    document.head.appendChild(style);

    // 1. Høyrestilt fullskjermsliste
    panelEl = document.createElement("aside");
    panelEl.id = "earth-specimen-panel";
    panelEl.className = "hidden";
    panelEl.setAttribute("aria-label", "Dyr og planter i gjeldende epoke");
    panelEl.addEventListener("click", (e) => {
      if (e.target && e.target.closest(".esp-close-btn")) {
        e.stopPropagation();
        panelDismissed = true;
        syncFullscreenPanel(true);
        return;
      }
      const btn = e.target && e.target.closest(".esp-item");
      if (btn) {
        e.stopPropagation();
        const id = btn.getAttribute("data-id");
        const list = ERA_SPECIMENS[currentEra] || [];
        const found = list.find((s) => s.id === id);
        if (found) openModal(found);
      }
    });
    document.body.appendChild(panelEl);

    reopenBtnEl = document.createElement("button");
    reopenBtnEl.id = "earth-specimen-reopen";
    reopenBtnEl.type = "button";
    reopenBtnEl.className = "hidden";
    reopenBtnEl.textContent = "Vis arter";
    reopenBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      panelDismissed = false;
      syncFullscreenPanel(true);
    });
    document.body.appendChild(reopenBtnEl);

    // 2. Stor detaljvisning (modal)
    modalEl = document.createElement("div");
    modalEl.id = "earth-specimen-modal";
    modalEl.className = "hidden";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl || (e.target && e.target.closest(".esm-close"))) {
        closeModal();
        return;
      }
      if (e.target && e.target.closest(".esm-prev")) {
        stepModal(-1);
      } else if (e.target && e.target.closest(".esm-next")) {
        stepModal(1);
      }
    });
    document.body.appendChild(modalEl);

    // Esc lukker detaljvisningen først
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && modalSpecimen) {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      }
    }, true);
  }

  function isFullscreenNow() {
    if (document.fullscreenElement) return true;
    const exitBtn = document.getElementById("btn-exit-fullscreen");
    return Boolean(exitBtn && !exitBtn.classList.contains("hidden"));
  }

  function renderFullscreenPanel() {
    ensureDom();
    const list = ERA_SPECIMENS[currentEra] || [];
    const eraMeta = ctx && typeof ctx.getEraMeta === "function"
      ? ctx.getEraMeta(currentEra)
      : { name: "EarthSpace", timeLabel: "" };

    const itemsHtml = list.map((s) => {
      const thumb = getArtDataUrl(s);
      const isHi = highlightedId === s.id ? " active" : "";
      const shortType = (s.badge || "").split("•")[1] || s.badge || "";
      return `
        <button type="button" class="esp-item${isHi}" data-id="${s.id}">
          <img class="esp-thumb" src="${thumb}" alt="${s.title}" style="border-color:${s.dotColor};" />
          <span class="esp-item-meta">
            <span class="esp-item-name">${s.label}</span>
            <span class="esp-item-sub">${shortType.trim()}</span>
          </span>
        </button>
      `;
    }).join("");

    panelEl.innerHTML = `
      <div class="esp-head">
        <div class="esp-title-col">
          <span class="esp-kicker">${eraMeta.timeLabel || "Eksempler"}</span>
          <h3 class="esp-title">${eraMeta.name}</h3>
        </div>
        <button type="button" class="esp-close-btn" aria-label="Lukk artsliste">Lukk ✕</button>
      </div>
      <div class="esp-list">${itemsHtml}</div>
      <div class="esp-hint">Klikk på et bilde for stor visning</div>
    `;
    lastRenderedPanelEra = currentEra;
  }

  function syncFullscreenPanel(force) {
    ensureDom();
    const fs = active && isFullscreenNow();
    if (!fs) {
      panelEl.classList.add("hidden");
      reopenBtnEl.classList.add("hidden");
      lastFullscreenState = false;
      return;
    }

    // Når fullskjerm akkurat åpnes, vis listen automatisk
    if (!lastFullscreenState) {
      panelDismissed = false;
    }
    lastFullscreenState = true;

    if (panelDismissed) {
      panelEl.classList.add("hidden");
      reopenBtnEl.classList.remove("hidden");
      return;
    }

    reopenBtnEl.classList.add("hidden");
    if (force || lastRenderedPanelEra !== currentEra) {
      renderFullscreenPanel();
    }
    panelEl.classList.remove("hidden");
  }

  function openModal(def) {
    if (!def) return;
    ensureDom();
    modalSpecimen = def;

    const list = ERA_SPECIMENS[currentEra] || [];
    const idx = list.findIndex((s) => s.id === def.id);
    const artUrl = getArtDataUrl(def);
    const factsHtml = (def.facts || []).map((f) => `<li>${f}</li>`).join("");

    modalEl.innerHTML = `
      <div class="esm-card">
        <div class="esm-top">
          <div class="esm-title-wrap">
            <span class="esm-dot" style="background:${def.dotColor}; color:${def.dotColor};"></span>
            <h2 class="esm-title">${def.title}</h2>
          </div>
          <div class="esm-top-right">
            <span class="esm-badge">${def.badge}</span>
            <button type="button" class="esp-close-btn esm-close" aria-label="Lukk detaljvisning">Lukk ✕</button>
          </div>
        </div>
        <div class="esm-body">
          <div class="esm-art-wrap">
            <img class="esm-art" src="${artUrl}" alt="${def.title}" style="border-color:${def.dotColor};" />
          </div>
          <div>
            <ul class="esm-facts">${factsHtml}</ul>
            <div class="esm-chips">
              <div class="esm-chip">
                <span class="esm-chip-label">${def.subLabel || "Miljø"}</span>
                <span class="esm-chip-val">${def.sub || "—"}</span>
              </div>
              <div class="esm-chip">
                <span class="esm-chip-label">Størrelse / kjennetegn</span>
                <span class="esm-chip-val">${def.sizeLabel || "—"}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="esm-footer">
          <button type="button" class="esm-nav-btn esm-prev">← Forrige</button>
          <span class="esm-counter">${idx >= 0 ? `${idx + 1} av ${list.length} i denne epoken` : "EarthSpace"}</span>
          <button type="button" class="esm-nav-btn esm-next">Neste →</button>
        </div>
      </div>
    `;
    modalEl.classList.remove("hidden");
  }

  function closeModal() {
    modalSpecimen = null;
    if (modalEl) modalEl.classList.add("hidden");
  }

  function stepModal(delta) {
    const list = ERA_SPECIMENS[currentEra] || [];
    if (!list.length || !modalSpecimen) return;
    const idx = list.findIndex((s) => s.id === modalSpecimen.id);
    const nextIdx = ((idx < 0 ? 0 : idx) + delta + list.length) % list.length;
    openModal(list[nextIdx]);
  }

  /* -------------------------------------------------------------
     Offentlig API (window.HoverEarthSpecimens)
     ------------------------------------------------------------- */
  window.HoverEarthSpecimens = {
    init(globeCtx) {
      if (initialized) return;
      initialized = true;
      ctx = globeCtx;
      currentEra = typeof globeCtx.getEraIndex === "function" ? globeCtx.getEraIndex() : 5;
      ensureDom();
    },

    setActive(isActive) {
      active = Boolean(isActive);
      if (!active) {
        closeModal();
        highlightedId = null;
        if (panelEl) panelEl.classList.add("hidden");
        if (reopenBtnEl) reopenBtnEl.classList.add("hidden");
        lastFullscreenState = false;
      } else {
        syncFullscreenPanel(true);
      }
    },

    setEra(eraIdx) {
      currentEra = Math.max(0, Math.min(5, Math.round(Number(eraIdx))));
      highlightedId = null;
      closeModal();
      panelDismissed = false;
      lastRenderedPanelEra = -1;
      syncFullscreenPanel(true);
    },

    getSpecimensForEra(eraIdx) {
      return ERA_SPECIMENS[eraIdx] || [];
    },

    createMedallionTexture,

    openModal,

    closeModal,

    isModalOpen() {
      return Boolean(modalSpecimen);
    },

    setHighlighted(specimenId) {
      const next = specimenId || null;
      if (next === highlightedId) return;
      highlightedId = next;
      if (!panelEl || panelEl.classList.contains("hidden")) return;
      const btns = panelEl.querySelectorAll(".esp-item");
      for (let i = 0; i < btns.length; i++) {
        btns[i].classList.toggle("active", btns[i].getAttribute("data-id") === highlightedId);
      }
    },

    update() {
      if (!active || !initialized) return;
      const fs = isFullscreenNow();
      if (fs !== lastFullscreenState) {
        syncFullscreenPanel(false);
      }
    }
  };
})();