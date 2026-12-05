/* HoverSpace – Trinntilpassede faktakorttekster (window.HoverGradeFactTexts)
   5.–7. trinn bruker standardtekstene i world-solar.js, solar-galaxies.js,
   world-earth.js og earth-layers.js som grunnmur.
   Denne modulen leverer tilpasset språknivå for 3.–4. trinn og 8.–10. trinn. */
(function () {
  "use strict";

  function resolveGrade(gradeId) {
    if (gradeId) return gradeId;
    if (window.HoverGradeMode && typeof window.HoverGradeMode.getGrade === "function") {
      return window.HoverGradeMode.getGrade();
    }
    return "5-7";
  }

  /* -------------------------------------------------------------
     Del 2B – SolarSpace: De 10 himmellegemene (world-solar.js)
     ------------------------------------------------------------- */
  const SOLAR_BODIES = {
    "3-4": {
      sun: {
        type: "Stjerne",
        facts: [
          "Solen er en kjempestor, glødende stjerne i midten av solsystemet vårt.",
          "Den gir oss lys og varme slik at planter, dyr og mennesker kan leve på Jorda.",
          "Overflaten er over 5 000 grader varm – lyset bruker bare 8 minutter hit til Jorda."
        ]
      },
      mercury: {
        type: "Steinplanet",
        facts: [
          "Den minste planeten i solsystemet og den som ligger nærmest Solen.",
          "På dagen er det stekende varmt, men om natten blir det iskald frost fordi luften mangler.",
          "Ett år på Merkur er kjempekort – bare 88 dager!"
        ]
      },
      venus: {
        type: "Steinplanet",
        facts: [
          "Den varmeste planeten i solsystemet fordi tykke skyer holder på all varmen.",
          "Venus snurrer baklengs sammenlignet med Jorda – her står solen opp i vest!",
          "Den er nesten like stor som Jorda og lyser sterkt på himmelen som en stjerne."
        ]
      },
      earth: {
        type: "Steinplanet",
        facts: [
          "Planeten vår – det eneste stedet vi vet om med hav, luft og liv.",
          "Fordi Jorda står litt på skrå, får vi sommer, høst, vinter og vår.",
          "Jorda snurrer én hel runde på ett døgn – derfor har vi både dag og natt."
        ]
      },
      moon: {
        type: "Jordas måne",
        facts: [
          "Månen lyser ikke selv – den bare sender sollyset tilbake til oss som et speil.",
          "Den ser ulik ut fra kveld til kveld fordi vi ser mer eller mindre av den lyse siden.",
          "Månen drar i havvannet på Jorda og lager flo og fjære."
        ]
      },
      mars: {
        type: "Steinplanet",
        facts: [
          "Kalles den røde planeten fordi bakken er full av rødbrunt støv med rust.",
          "Her finnes solsystemets aller høyeste vulkan – mer enn dobbelt så høy som Mount Everest.",
          "Mars er kald og tørr, har hvite iskapper ved polene og to bittesmå måner."
        ]
      },
      jupiter: {
        type: "Gasskjempe",
        facts: [
          "Den aller største planeten i solsystemet – over tusen jordkloder får plass inni!",
          "Jupiter er en gigantisk gasskule uten fast bakke å lande på.",
          "Den store røde flekken er en kjempestorm som har blåst i flere hundre år."
        ]
      },
      saturn: {
        type: "Gasskjempe",
        facts: [
          "Kjent for de flotte ringene sine, som består av milliarder av is- og steinbiter.",
          "Saturn er så lett for størrelsen sin at den kunne ha flytt i et gigantisk badekar.",
          "Den har over 140 måner – langt flere enn de fleste andre planeter."
        ]
      },
      uranus: {
        type: "Iskjempe",
        facts: [
          "Uranus ligger nesten helt på siden og ruller rundt Solen som en kule.",
          "Gasser høyt oppe i luften gir planeten den fine, kalde lyseblå fargen.",
          "Her er det iskaldt, med tynne, mørke ringer som er vanskelige å se."
        ]
      },
      neptune: {
        type: "Iskjempe",
        facts: [
          "Den planeten som ligger aller lengst unna Solen.",
          "På Neptun blåser solsystemets sterkeste stormer – mye raskere enn et jetfly.",
          "Fordi banen er så lang, tar ett eneste år på Neptun hele 165 jordår!"
        ]
      }
    },

    "8-10": {
      sun: {
        type: "Stjerne (G2V-hovedserie)",
        facts: [
          "Utgjør 99,86 % av solsystemets masse og holder planetene i bane ved gravitasjon.",
          "I kjernen (ca. 15 mill. °C) fusjonerer hydrogen til helium og frigjør energi som stråling (E = mc²).",
          "Fotosfæren holder ca. 5 500 °C, og lyset bruker 8 min 20 s over 1 AU (150 mill. km) til Jorda."
        ]
      },
      mercury: {
        type: "Steinplanet (0,39 AU)",
        facts: [
          "Minste og innerste planet, med uvanlig stor jernkjerne (~85 % av radien) og høy gjennomsnittstetthet.",
          "Manglende atmosfære gir ekstreme døgnvariasjoner fra −180 °C til +430 °C.",
          "Omløpstiden er 88 døgn i 3:2 spinn–bane-resonans (ett soldøgn varer 176 jorddøgn)."
        ]
      },
      venus: {
        type: "Steinplanet (0,72 AU)",
        facts: [
          "Løpsk drivhuseffekt i en tett CO₂-atmosfære (~96 % CO₂, 92 bar) gir ~465 °C ved overflaten.",
          "Har retrograd rotasjon (177,4° aksehelling) med rotasjonstid på 243 jorddøgn – lengre enn Venus-året (225 døgn).",
          "Tette skyer av svovelsyredråper reflekterer over 70 % av sollyset (høy albedo) og gjør Venus svært lyssterk."
        ]
      },
      earth: {
        type: "Steinplanet (1,00 AU)",
        facts: [
          "Ligger i den beboelige sonen med flytende vann, N₂/O₂-atmosfære og beskyttende globalt magnetfelt.",
          "Aksehellingen på 23,4° varierer solstrålenes innfallsvinkel og daglengde – årsaken til årstidene.",
          "Aktiv platetektonikk og karbon–silikat-syklusen bidrar til å stabilisere klimaet over geologisk tid."
        ]
      },
      moon: {
        type: "Naturlig satellitt (384 400 km)",
        facts: [
          "Bunden rotasjon viser alltid samme side mot Jorda; lav albedo (~0,12) betyr at bare ~12 % av sollyset reflekteres.",
          "Synodisk måned er 29,5 døgn (mellom to nymåner), mens siderisk omløpstid rundt Jorda er 27,3 døgn.",
          "Gravitasjonsgradienten fra Månen driver tidevannet og stabiliserer Jordas aksehelling over geologisk tid."
        ]
      },
      mars: {
        type: "Steinplanet (1,52 AU)",
        facts: [
          "Jernoksid (Fe₂O₃) i regolitten gir rødfargen; tynn CO₂-atmosfære (~0,6 % av Jordas trykk) gir svakt strålingsvern.",
          "Huser skjoldvulkanen Olympus Mons (~22 km), kløftsystemet Valles Marineris samt polkalotter av vann- og tørris.",
          "Utørkede elvedaler og mineraler viser at Mars hadde flytende overflatevann for over 3,5 mrd. år siden."
        ]
      },
      jupiter: {
        type: "Gasskjempe (5,20 AU)",
        facts: [
          "Mer enn dobbelt så massiv som alle de øvrige planetene til sammen – består mest av hydrogen og helium.",
          "Ekstremt trykk i dypet skaper flytende metallisk hydrogen som driver solsystemets sterkeste planetmagnetfelt.",
          "Rask rotasjon (~9,9 t) driver kraftige jetstrømmer, båndstruktur og høytrykkstormen Den store røde flekken."
        ]
      },
      saturn: {
        type: "Gasskjempe (9,58 AU)",
        facts: [
          "Ringsystemet ligger innenfor Roche-grensen og består av over 95 % vannis, fra støvkorn til husstore blokker.",
          "Gjennomsnittstettheten (0,69 g/cm³) er lavere enn vannets på grunn av den enorme hydrogen–helium-kappen.",
          "Har over 140 kjente måner, blant annet Titan (tett nitrogenatmosfære og metansjøer) og Enceladus (isvulkaner)."
        ]
      },
      uranus: {
        type: "Iskjempe (19,2 AU)",
        facts: [
          "Aksehellingen på 97,8° gir ekstreme, 42 år lange polare somre og vintre – trolig etter en tidlig kjempekollisjon.",
          "Mantelen består av tett, varm «is» av vann, ammoniakk og metan; metangass i øvre lag absorberer rødt lys.",
          "Stråler ut svært lite indre overskuddsvarme og når atmosfæretemperaturer ned mot −224 °C (49 K)."
        ]
      },
      neptune: {
        type: "Iskjempe (30,1 AU)",
        facts: [
          "Første planet forutsagt matematisk ut fra gravitasjonspåvirkningen på Uranus’ bane (oppdaget i 1846).",
          "Indre varmekilde driver supersoniske vinder på over 2 100 km/t i en metanholdig hydrogen–helium-atmosfære.",
          "Omløpstid 164,8 jordår; største måne Triton går i retrograd bane og er trolig et innfanget Kuiperbelte-objekt."
        ]
      }
    }
  };

  /* -------------------------------------------------------------
     Del 2B – SolarSpace: De 5 galaksene (solar-galaxies.js)
     (Galakser er skjult på 3.–4. trinn; 5.–7. bruker standardtekst)
     ------------------------------------------------------------- */
  const SOLAR_GALAXIES = {
    "8-10": {
      lmc: {
        type: "Irregulær satellittgalakse (SB(s)m)",
        distance: "ca. 163 000 lysår",
        fact: "Største satellittgalakse rundt Melkeveien (~30 mrd. stjerner); huser stjernedannelsesområdet Tarantelltåken og supernovaen SN 1987A."
      },
      smc: {
        type: "Irregulær dverggalakse (SB(s)m pec)",
        distance: "ca. 200 000 lysår",
        fact: "Gravitasjonell vekselvirkning med Melkeveien og Store magellanske sky forvrenger formen og trekker ut en gassbro av nøytralt hydrogen."
      },
      andromeda: {
        type: "Spiralgalakse (SA(s)b)",
        distance: "ca. 2,5 mill. lysår",
        fact: "Største galakse i Den lokale gruppen (~1 billion stjerner); viser blåforskyvning (~110 km/s) mot sammensmelting med Melkeveien om ~4,5 mrd. år."
      },
      triangulum: {
        type: "Spiralgalakse (SA(s)cd)",
        distance: "ca. 2,7 mill. lysår",
        fact: "Tredje største medlem i Den lokale gruppen (~40 mrd. stjerner), kjennetegnet av høy stjernedannelsesrate i åpne, støvrike spiralarmer."
      },
      sombrero: {
        type: "Spiral-/linsegalakse (SA(s)a)",
        distance: "ca. 31 mill. lysår",
        fact: "Sett nesten rett fra kanten (~84° inklinasjon); kjent for sin symmetriske støvring, tallrike kulehoper og et supermassivt sort hull (~1 mrd. solmasser) i kjernen."
      }
    }
  };

  /* -------------------------------------------------------------
     Del 2C – EarthSpace (klargjort for neste steg)
     ------------------------------------------------------------- */
  const EARTH_FACTS = {
    "3-4": {},
    "8-10": {}
  };

  window.HoverGradeFactTexts = {
    getSolarBodyCopy(meta, gradeId) {
      if (!meta) return null;
      const g = resolveGrade(gradeId);
      const ov = SOLAR_BODIES[g] && SOLAR_BODIES[g][meta.id];
      if (!ov) {
        return {
          name: meta.name,
          type: meta.type,
          facts: meta.facts || []
        };
      }
      return {
        name: ov.name || meta.name,
        type: ov.type || meta.type,
        facts: Array.isArray(ov.facts) && ov.facts.length ? ov.facts : (meta.facts || [])
      };
    },

    getSolarGalaxyCopy(galaxy, gradeId) {
      if (!galaxy) return null;
      const g = resolveGrade(gradeId);
      const ov = SOLAR_GALAXIES[g] && SOLAR_GALAXIES[g][galaxy.id];
      if (!ov) {
        return {
          name: galaxy.name,
          type: galaxy.type,
          distance: galaxy.distance,
          fact: galaxy.fact
        };
      }
      return {
        name: ov.name || galaxy.name,
        type: ov.type || galaxy.type,
        distance: ov.distance || galaxy.distance,
        fact: ov.fact || galaxy.fact
      };
    },

    getEarthFactCopy(item, gradeId) {
      if (!item) return null;
      const g = resolveGrade(gradeId);
      const ov = EARTH_FACTS[g] && EARTH_FACTS[g][item.id];
      if (!ov) return item;
      return Object.assign({}, item, ov);
    }
  };
})();