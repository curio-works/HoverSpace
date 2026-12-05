/* HoverSpace – Trinntilpassede tekster for SolarSpace-minikurs (window.HoverGradeLessonTexts)
   5.–7. trinn bruker standardtekstene i solar-lessons-earth.js og solar-lessons-space.js.
   Denne modulen leverer forenklede tekster for 3.–4. trinn (tema 1–4) og fordypede
   ungdomsskoletekster for 8.–10. trinn (alle 10 temaer). */
(function () {
  "use strict";

  const OVERRIDES = {
    "3-4": {
      "moon-phases": {
        subtitle: "Hvorfor Månen ser forskjellig ut fra kveld til kveld",
        steps: [
          {
            title: "1. Solen lyser alltid opp halve Månen",
            text: "Sollyset kommer fra venstre. Derfor har både Jorda og Månen alltid én lys side mot Solen og én mørk side bak – akkurat som en ball i lommelyktlys.",
            highlight: "Tips: Se på den lyse siden av Månen mens den går rundt Jorda."
          },
          {
            title: "2. Fra mørk nymåne til voksende halvmåne",
            text: "Når Månen er mellom Solen og Jorda, ser vi bare den mørke baksiden. Det heter nymåne. Når den flytter seg videre, ser vi en smal lys kant som blir større og større.",
            highlight: "Huskeregel: Når den høyre siden av Månen lyser i Norge, blir Månen større."
          },
          {
            title: "3. Fullmåne – hele den lyse siden mot oss",
            text: "Når Månen står på motsatt side av Jorda fra Solen, ser vi rett inn på hele den opplyste siden. Da er det fullmåne.",
            highlight: "Månen har ikke eget lys – den bare sender sollyset tilbake mot oss som et speil."
          },
          {
            title: "4. Månen minker igjen – én hel måned",
            text: "På veien tilbake mot Solen ser vi mindre og mindre av den lyse siden. Det tar nesten 30 dager fra én nymåne til neste.",
            highlight: "Visste du det? Ordet «måned» kommer fra Månen!"
          }
        ]
      },

      "eclipses": {
        subtitle: "Når Månen eller Jorda kaster skygge på hverandre",
        steps: [
          {
            title: "1. Solformørkelse: Månen skygger for Jorda",
            text: "Når Månen glir rett foran Solen, kaster den en mørk skygge ned på Jorda. For dem som står inne i skyggeflekken, blir det plutselig mørkt midt på dagen.",
            highlight: "Se den mørke runde skyggen som glir over Jorda."
          },
          {
            title: "2. Måneformørkelse: Månen i Jordas skygge",
            text: "Når Månen går inn bak Jorda, stenger Jorda for det direkte sollyset. Litt rødt lys slipper likevel forbi gjennom luften rundt Jorda og gjør Månen rødbrun.",
            highlight: "Da kaller mange den for «blodmåne» – helt ufarlig å se på!"
          },
          {
            title: "3. Hvorfor skjer det ikke hver eneste måned?",
            text: "Banen til Månen står litt på skrå. Derfor glir Månen nesten alltid litt over eller litt under skyggen, slik at det ikke blir formørkelse.",
            highlight: "Se fra siden hvordan Månen smetter forbi skyggen når banen er vippet."
          },
          {
            title: "4. Bare noen få ganger i året",
            text: "Bare når Månen krysser midt på linjen samtidig som det er nymåne eller fullmåne, treffer skyggen blink.",
            highlight: "Derfor er sol- og måneformørkelser sjeldne og ekstra spennende å få med seg."
          }
        ]
      },

      "seasons": {
        subtitle: "Hvorfor vi har sommer, høst, vinter og vår",
        steps: [
          {
            title: "1. Jorda står på skrå hele året",
            text: "Se den hvite pinnen gjennom Jorda. Jorda lener seg alltid til samme side mens den går rundt Solen. Det er denne skråstillingen som gir oss årstidene.",
            highlight: "Legg merke til at pinnen ikke vipper frem og tilbake – den peker samme vei hele runden."
          },
          {
            title: "2. Sommer i nord (juni)",
            text: "Her lener toppen av Jorda seg mot Solen. Da får vi i Norge mye sollys, lange lyse dager og varmere vær. Helt nord skinner solen hele natten!",
            highlight: "Samtidig lener den andre siden av Jorda seg bort – derfor har Australia vinter når vi har sommer."
          },
          {
            title: "3. Vinter i nord (desember)",
            text: "Et halvt år senere lener toppen av Jorda seg bort fra Solen. Da treffer solstrålene skrått, dagene blir korte og luften blir kald.",
            highlight: "Lengst nord i Norge er det mørketid, og solen kommer ikke opp over horisonten."
          },
          {
            title: "4. Vår og høst – midt imellom",
            text: "Om våren og høsten lener Jorda seg verken mot eller bort fra Solen. Da er dagen og natten omtrent like lange over hele Jorda.",
            highlight: "Prøv å følge Jorda én hel runde rundt Solen – det tar akkurat ett år."
          }
        ]
      },

      "tides": {
        subtitle: "Hvorfor havet stiger (flo) og synker (fjære)",
        steps: [
          {
            title: "1. Månen drar i havvannet",
            text: "Månen har tyngdekraft som trekker havet mot seg, slik at vannet buler ut. Samtidig blir det en like stor vannbule på motsatt side av Jorda.",
            highlight: "Se det lyseblå vannet rundt Jorda: Det har to topper (flo) og to flate sider (fjære)."
          },
          {
            title: "2. To flo og to fjære hver dag",
            text: "Jorda snurrer én hel gang rundt seg selv hvert døgn. Følg den oransje prikken på kysten: Den kjører gjennom høyt vann to ganger og lavt vann to ganger hver dag!",
            highlight: "Derfor er sjøen høy (flo) to ganger i døgnet og lav (fjære) to ganger i døgnet."
          },
          {
            title: "3. Ekstra høyt vann (springflo)",
            text: "Når Solen, Jorda og Månen står på rett linje, drar både Solen og Månen sammen i havet. Da blir vannbulen ekstra stor.",
            highlight: "Det kalles springflo – da går vannet høyere opp på stranden enn vanlig."
          },
          {
            title: "4. Roligere tidevann (nipflo)",
            text: "Når Månen står på tvers av Solen, drar de litt hver sin vei. Da blir forskjellen mellom flo og fjære mindre enn vanlig.",
            highlight: "Det kalles nipflo – fortsatt flo og fjære, men ikke like stor forskjell."
          }
        ]
      }
    },

    "8-10": {
      "moon-phases": {
        subtitle: "Belysningsvinkel, ekliptikklys og den synodiske måneden (29,5 døgn)",
        steps: [
          {
            title: "1. Fast belysning, skiftende observasjonsvinkel",
            text: "Sollyset faller inn som tilnærmet parallelle stråler fra venstre, slik at nøyaktig 50 % av Månen alltid er belyst. Månefasene skyldes ikke jordskygge, men at vinkelen mellom Solen, Månen og observatøren på Jorda endrer seg kontinuerlig.",
            highlight: "Legg merke til at skillelinjen mellom dag og natt (terminatoren) alltid står vinkelrett på retningen mot Solen."
          },
          {
            title: "2. Konjunksjon (nymåne) til første kvadratur",
            text: "Ved nymåne ligger Månen i samme retning som Solen og vender nattsiden mot Jorda. Når elongasjonen når 90° (første kvarter), ser vi nøyaktig halvparten av den belyste halvkulen.",
            highlight: "På den nordlige halvkule er den høyre siden belyst gjennom hele den tiltagende fasen."
          },
          {
            title: "3. Opposisjon (fullmåne)",
            text: "Ved 180° elongasjon står Jorda mellom Solen og Månen. Hele dagsiden vender mot oss, og Månen står opp omtrent idet Solen går ned.",
            highlight: "Månen har lav refleksjonsevne (albedo ca. 0,12 – omtrent som asfalt), men virker lyssterk mot den mørke nattehimmelen."
          },
          {
            title: "4. Synodisk vs. siderisk omløpstid",
            text: "Månen bruker 27,3 døgn på én full runde i forhold til stjernene (siderisk måned). Fordi Jorda samtidig flytter seg videre rundt Solen, trengs 29,5 døgn fra nymåne til neste nymåne (synodisk måned).",
            highlight: "Det er den synodiske syklusen på 29,5 døgn som ligger til grunn for inndelingen av året i måneder."
          }
        ]
      },

      "eclipses": {
        subtitle: "Umbra, penumbra, banehelling på 5,1° og knutelinjen",
        steps: [
          {
            title: "1. Solformørkelse – Månens umbra treffer Jorda",
            text: "Fordi Solen har ca. 400 ganger større diameter enn Månen, men også ligger ca. 400 ganger lenger unna, har de nesten lik tilsynelatende vinkelstørrelse (ca. 0,5°). Når Månens kjerneskygge (umbra) treffer Jorda, oppstår total solformørkelse i et smalt belte.",
            highlight: "Se den skarpe kjerneskyggen som sveiper over dagsiden; utenfor flekken (i penumbra) ser observatører en delvis formørkelse."
          },
          {
            title: "2. Måneformørkelse og Rayleigh-spredning",
            text: "Når hele Månen passerer gjennom Jordas brede umbra, blokkeres direkte sollys. Jordas atmosfære sprer kortbølget blått lys og bryter langbølget rødt lys inn i skyggekjeglen – derav den kobberrøde fargen.",
            highlight: "I motsetning til en solformørkelse er måneformørkelsen synlig fra hele Jordas nattside samtidig."
          },
          {
            title: "3. Banehellingen på 5,1° mot ekliptikken",
            text: "Månens baneplan heller 5,1° i forhold til Jordas baneplan (ekliptikken – her forsterket i 3D). Ved de fleste nymåner og fullmåner passerer derfor Månen over eller under skyggekjeglene.",
            highlight: "Studer fra siden hvordan selv en liten vinkel gir stor høydeforskjell over 384 000 km avstand."
          },
          {
            title: "4. Knutepunktene og formørkelsessesonger",
            text: "Skjæringspunktene mellom månebanen og ekliptikken kalles knutepunkter. Kun når knutelinjen peker mot Solen – omtrent hvert halvår – kan nymåne eller fullmåne utløse en formørkelse.",
            highlight: "Denne geometrien begrenser antallet formørkelser til normalt 4–5 per kalenderår (totalt 2–7 inkl. delvise)."
          }
        ]
      },

      "seasons": {
        subtitle: "23,4° aksehelling, innfallsvinkel og solinnstråling per flateenhet",
        steps: [
          {
            title: "1. Bevaring av dreieimpuls holder aksen stabil",
            text: "Jordaksen heller 23,4° mot normalen til ekliptikkplanet og beholder samme retning i rommet (mot Polaris) gjennom hele omløpet. Årstidene skyldes denne aksehellingen – ikke variasjonen i avstand til Solen.",
            highlight: "Følg aksepinnen rundt hele banen: Den er parallell med seg selv i hvert eneste punkt av jordbanen."
          },
          {
            title: "2. Sommersolverv i nord (21. juni)",
            text: "Den nordlige halvkule heller mot Solen, slik at solstrålene treffer med større innfallsvinkel og konsentrerer energien på et mindre flateareal. Samtidig øker daglengden, og nord for polarsirkelen (66,6° N) er det midnattssol.",
            highlight: "Samme geometri gir motsatt årstid på den sørlige halvkule, hvor innfallsvinkelen er lavest og dagene kortest."
          },
          {
            title: "3. Vintersolverv i nord (21. desember)",
            text: "Et halvt omløp senere heller nordhalvkulen bort fra Solen. Lav solhøyde sprer samme strålingsenergi over et større areal, og lyset går lenger gjennom atmosfæren før det når bakken.",
            highlight: "Jorda er faktisk i perihel (nærmest Solen, ~147 mill. km) i begynnelsen av januar – bevis på at aksehellingen dominerer fullstendig."
          },
          {
            title: "4. Vår- og høstjevndøgn (ekvinoktium)",
            text: "Ved jevndøgn står solstrålene vinkelrett på ekvator (senit ved 0° bredde), og dag–natt-grensen går gjennom begge polene. Dag og natt varer da tilnærmet 12 timer over hele kloden.",
            highlight: "Legg merke til at solinnstrålingen da fordeles helt symmetrisk mellom nordlig og sørlig halvkule."
          }
        ]
      },

      "tides": {
        subtitle: "Gravitasjonsgradient, halvdaglig syklus, springflo og nipflo",
        steps: [
          {
            title: "1. Gravitasjonsgradienten skaper to motsatte vannbuler",
            text: "Tyngdekraften avtar med kvadratet av avstanden (F ∝ 1/r²). Vannet nærmest Månen trekkes sterkere enn Jordas massesenter, mens vannet på motsatt side trekkes svakere og blir hengende igjen – resultatet er to symmetriske tidevannsbuler.",
            highlight: "Tidevann skyldes altså forskjellen i tyngdekraft på tvers av Jordas diameter (gravitasjonsgradienten), ikke bare selve kraftens størrelse."
          },
          {
            title: "2. Halvdaglig syklus (~12 t 25 min mellom hvert høyvann)",
            text: "Mens Jorda roterer én gang på 24 timer under de to bulene, passerer hvert kystpunkt gjennom to høyvann og to lavvann. Siden Månen beveger seg fremover i sin bane, forskyves tidevannet ca. 50 minutter senere for hvert døgn.",
            highlight: "Følg det oransje kystpunktet mens Jorda roterer: Hver halve rotasjon gir overgang mellom flo og fjære."
          },
          {
            title: "3. Konstruktiv samvirkning – springflo",
            text: "Ved nymåne og fullmåne står Solen, Jorda og Månen på linje (syzygi). Solens tidevannskraft (ca. 46 % av Månens) virker langs samme akse og forsterker utslaget til springflo.",
            highlight: "Selv om Solen har langt sterkere total gravitasjon på Jorda enn Månen, gjør den korte avstanden at Månens gravitasjonsgradient er mer enn dobbelt så kraftig."
          },
          {
            title: "4. Delvis utligning – nipflo",
            text: "Ved første og siste kvarter står Solen og Månen 90° på hverandre (kvadratur). Solens vannbule trekker opp der Månen skaper fjære, slik at tidevannsforskjellen blir minst mulig (nipflo).",
            highlight: "Tidevannsfriksjonen bremser faktisk jordrotasjonen svakt over geologisk tid – døgnet blir rundt 1,7 millisekunder lengre per århundre."
          }
        ]
      },

      "theia": {
        subtitle: "Kjempekollisjonshypotesen, akkresjon og isotopbevis",
        steps: [
          {
            title: "1. Kaotisk protoplanetarisk fase (~4,5 mrd. år siden)",
            text: "I det tidlige solsystemet konkurrerte flere protoplaneter i ustabile baner. Ifølge kjempekollisjonshypotesen ble ur-Jorda truffet skrått av et Mars-stort legeme (Theia) med rundt 10 % av Jordas masse.",
            highlight: "En skrå kollisjon forklarer både systemets høye dreieimpuls og hvorfor Månen har en uvanlig liten jernkjerne."
          },
          {
            title: "2. Kjempekollisjonen og global oppvarming",
            text: "Sammenstøtet frigjorde nok kinetisk energi til å smelte store deler av jordmantelen til et magmahav. Theias tunge jernkjerne sank ned mot Jordas kjerne, mens lettere silikatrik mantel ble slynget ut i bane.",
            highlight: "Kollisjonen regnes også som den mest sannsynlige forklaringen på Jordas aksehelling på 23,4°."
          },
          {
            title: "3. Roche-grensen og den glødende vrakskiven",
            text: "Det utkastede materialet la seg som en roterende skive av smeltet stein og damp rundt ur-Jorda. Utenfor Roche-grensen kunne ikke lenger Jordas tidevannskrefter rive materialet fra hverandre.",
            highlight: "Kjemisk bevis: Oksygen- og titanisotoper i månesteiner fra Apollo-ferdene samsvarer nesten eksakt med jordmantelen."
          },
          {
            title: "4. Akkresjon og tidevannsdrevet fjerning",
            text: "Gravitasjon samlet vrakmassen til Månen på geologisk sett svært kort tid (århundrer til tusener av år). Månen dannet seg bare få jordradier unna og driver fortsatt utover med ca. 3,8 cm/år på grunn av tidevannskoblingen.",
            highlight: "Laserreflektorer plassert av Apollo-astronautene lar oss måle denne avstandsøkningen med millimeterpresisjon."
          }
        ]
      },

      "trip-to-moon": {
        subtitle: "Delta-v, trans-lunar injeksjon (TLI) og fritt-retur-bane",
        steps: [
          {
            title: "1. Nært mål og hyppige oppskytningsvinduer",
            text: "Med gjennomsnittlig avstand på 384 400 km er Månen innenfor ca. 3 dagers reisetid. Fordi Månen går i bane rundt Jorda med kort omløpstid, åpner oppskytningsvinduer seg kontinuerlig gjennom hele året.",
            highlight: "Kort oppdragstid (1–2 uker) reduserer kravene til lukkede livsoppholdssystemer og reduserer strålingsdosen dramatisk."
          },
          {
            title: "2. Lav jordbane (LEO), TLI og 8-talls fritt-retur-bane",
            text: "Etter oppskyting til lav jordbane økes farten i et presist motorbrenn (Trans-Lunar Injection) til nær Jordas flukthastighet (~10,9 km/s). En fritt-retur-bane utnytter Månens tyngdekraft til å slynge romskipet tilbake til Jordas atmosfære uten nye hovedbrenn dersom noe svikter.",
            highlight: "Denne banegeometrien gjorde at Apollo 13 kunne returnere trygt etter oksygentank-eksplosjonen i 1970."
          },
          {
            title: "3. Lysets hastighet gir kun 1,3 s enveis forsinkelse",
            text: "Radiobølger forplanter seg med lysets hastighet (c ≈ 300 000 km/s), som gir 1,3 sekunder én vei (2,6 s tur-retur). Det muliggjør nær sanntids fjernstyring og direkte feilsøking fra bakkekontrollen.",
            highlight: "Sammenlignet med Mars (4–22 minutter én vei) er kommunikasjon og sikkerhetsmarginer i en helt annen klasse."
          },
          {
            title: "4. Rakettbremsing i vakuum og lav tyngdeakselerasjon",
            text: "Uten atmosfære fungerer verken varmeskjold eller fallskjerm ved månelanding – all hastighet må bremses bort med rakettmotor. Til gjengjeld er tyngdeakselerasjonen bare 1,62 m/s² (1/6 g), så flukthastigheten er kun 2,38 km/s mot Jordas 11,2 km/s.",
            highlight: "Lav flukthastighet og 3 dagers hjemreise gjør Månen ideell som testarena før bemannede Mars-ferder."
          }
        ]
      },

      "trip-to-mars": {
        subtitle: "Synodisk periode (26 mnd), Hohmann-ellipse og energibudsjett",
        steps: [
          {
            title: "1. Synodisk periode: Oppskytningsvindu hvert 26. måned",
            text: "Jorda har omløpstid 1,00 år og Mars 1,88 år. For å minimere drivstoffbehovet (delta-v) må oppskytingen skje når Mars har ca. 44° forsprang i sin bane – en konstellasjon som bare gjentar seg hvert 26. måned (synodisk periode).",
            highlight: "Misser et oppdrag dette smale vinduet på få uker, må hele ekspedisjonen utsettes i over to år."
          },
          {
            title: "2. Hohmann-overføringsbanen – mest energieffektive ellipse",
            text: "I stedet for å styre rett mot Mars, akselereres romskipet inn i en elliptisk solbane (Hohmann-overføring) som tangerer Jordas bane i perihel og Mars’ bane i aphel. Reisen varer rundt 7–9 måneder, og skipet ankommer nøyaktig når Mars passerer møtepunktet.",
            highlight: "Se hvordan begge planetene flytter seg langt langs banene sine mens sonden glir passivt i solens tyngdefelt."
          },
          {
            title: "3. 4–22 minutter signalforsinkelse og autonomi",
            text: "Avstanden mellom Jorda og Mars varierer fra ca. 55 til over 400 millioner km, som gir 4 til 22 minutters enveis forsinkelse for radiosignaler. Landingssekvensen og akutte feil må derfor håndteres fullstendig autonomt av romskipet eller mannskapet.",
            highlight: "I tillegg mangler Mars globalt magnetfelt, og både kosmisk stråling og solstormer utgjør store biologiske utfordringer."
          },
          {
            title: "4. Returvindu og samlet oppdragstid på 2,5–3 år",
            text: "Ved ankomst har den raskere Jorda allerede passert forbi i sin indre bane. Mannskapet må oppholde seg ved Mars i ca. 500 døgn til planetene står riktig for retur-Hohmann – samlet oppdragstid blir dermed 2,5–3 år.",
            highlight: "En bemannet Mars-ferd krever derfor lukket gjenvinning av vann og oksygen, og helst drivstoffproduksjon fra Mars’ atmosfære (ISRU)."
          }
        ]
      },

      "gravity-assist": {
        subtitle: "Elastisk gravitasjonsspredning og bevaring av bevegelsesmengde",
        steps: [
          {
            title: "1. Rakettligningen gjør rent drivstoff upraktisk",
            text: "Ifølge Tsiolkovskijs rakettligning vokser drivstoffbehovet eksponentielt med ønsket fartsendring (delta-v). For å nå de ytre planetene uten urealistisk store raketter utnytter vi planetenes egen banehastighet.",
            highlight: "Jupiter beveger seg rundt Solen med ca. 13,1 km/s (over 47 000 km/t) – et enormt reservoar av kinetisk energi."
          },
          {
            title: "2. Hyperbolsk passering bak planeten",
            text: "Romsonden styres inn i en hyperbolsk bane bak Jupiter i planetens bevegelsesretning. Sett fra Jupiter er farten inn og ut lik, men sett fra Solen blir sondens hastighetsvektor dreid i retning av Jupiters bevegelse.",
            highlight: "Passerer sonden FORAN planeten i stedet, tappes energi – en gravitasjonsbrems som brukes for å nå indre planeter som Merkur."
          },
          {
            title: "3. Bevaring av bevegelsesmengde og energi",
            text: "Energi oppstår ikke av ingenting: Sonden henter kinetisk energi fra Jupiters baneenergi. Fordi Jupiters masse er omtrent 10²⁴ ganger større enn sondens, er planetens fartsreduksjon fullstendig umålbar.",
            highlight: "Følg hastighetsleseren nederst: Romsondens fart i solsystemet mer enn dobles uten én dråpe ekstra drivstoff!"
          },
          {
            title: "4. «The Grand Tour» og moderne dypromsferder",
            text: "Voyager 2 utnyttet en sjelden planetoppstilling i 1977 til å kjede sammen gravitasjonsslynger ved Jupiter, Saturn og Uranus, og reduserte reisetiden til Neptun fra over 30 år til 12 år.",
            highlight: "Samme prinsipp brukes i dag av sonder som BepiColombo (bremsing), JUICE og Europa Clipper."
          }
        ]
      },

      "supernova": {
        subtitle: "Kjernekollaps, nukleosyntese, sjokkbølge og nøytronstjerne",
        steps: [
          {
            title: "1. Hydrostatisk likevekt og løkskall-fusjon",
            text: "I massive stjerner (over 8 solmasser) balanseres gravitasjonen av strålingstrykket fra kjernefusjon. Mot slutten av livet fusjonerer kjernen stadig tyngre grunnstoffer i lag – helt opp til jern (Fe-56).",
            highlight: "Jern har høyest bindingsenergi per nukleon: Fusjon av jern forbruker energi i stedet for å frigjøre den."
          },
          {
            title: "2. Kjernekollaps på brøkdelen av et sekund",
            text: "Når jernkjernen passerer Chandrasekhar-grensen (~1,4 solmasser), bryter strålingstrykket brått sammen. Kjernen kollapser med opptil 25 % av lysets fart; elektroner og protoner presses sammen til nøytroner og frigjør en enorm flom av nøytrinoer.",
            highlight: "Kjernen komprimeres fra jordstørrelse til en kule på rundt 20 km med tetthet som en atomkjerne."
          },
          {
            title: "3. Sjokkbølge og eksplosiv nukleosyntese",
            text: "Når de ytre lagene treffer den ukomprimerbare nøytronkjernen, spretter en voldsom sjokkbølge utover – forsterket av nøytrinoene. I det ekstreme nøytrontrykket dannes grunnstoffer tyngre enn jern (r-prosessen), som gull, sølv, jod og uran.",
            highlight: "I ukene etter utbruddet kan én supernova stråle med større lysstyrke enn en hel galakse."
          },
          {
            title: "4. Pulsar og kosmisk gjenbruk",
            text: "Kjernen blir igjen som en ekstremt tett, hurtigroterende nøytronstjerne (pulsar) – eller et sort hull hvis stjernen var over ~20–25 solmasser. Den ekspanderende gasskyen beriker galaksen med tunge grunnstoffer for neste generasjon stjerner og planeter.",
            highlight: "Nesten alle grunnstoffene i kroppen din tyngre enn hydrogen og helium ble skapt i stjernekjerner og supernovaer."
          }
        ]
      },

      "black-hole": {
        subtitle: "Hendelseshorisont, generell relativitet, akkresjon og gravitasjonslinse",
        steps: [
          {
            title: "1. Hendelseshorisonten og Schwarzschild-radius",
            text: "Et sort hull oppstår når en masse komprimeres innenfor sin Schwarzschild-radius. Ved grensen – hendelseshorisonten – overstiger flukthastigheten lysets hastighet (c), slik at verken materie eller informasjon kan slippe ut.",
            highlight: "Viktig presisering: Utenfor horisonten følger tyngdefeltet vanlige lover – et sort hull med én solmasse ville gitt uendret jordbane."
          },
          {
            title: "2. Krummet romtid og gravitasjonell tidsdilatasjon",
            text: "I Einsteins generelle relativitetsteori beskrives gravitasjon som krumning av selve romtiden. Jo dypere ned i tyngdekraftsbrønnen man befinner seg, desto saktere går tiden sammenlignet med en observatør langt unna.",
            highlight: "Se det blå rutenettet under det sorte hullet: Brattere helning illustrerer sterkere romtidskrumning."
          },
          {
            title: "3. Relativistisk akkresjonsskive og fotonring",
            text: "Materie som trekkes innover danner en roterende akkresjonsskive på grunn av bevart dreieimpuls. Friksjon og magnetiske felter varmer gassen til millioner av kelvin, slik at den sender ut intens røntgen- og radiostråling – som observert rundt M87* og Sagittarius A*.",
            highlight: "Helt inntil kanten ligger fotonsfæren, der lyset midlertidig kan gå i bane rundt det sorte hullet."
          },
          {
            title: "4. Gravitasjonslinse – lys følger krummet romtid",
            text: "Selv om fotoner er masseløse, følger de korteste vei (geodesiske baner) gjennom den krummede romtiden. Lysstråler som passerer nærme nok avbøyes skarpt, mens stråler innenfor kritisk støtparameter fanges for alltid.",
            highlight: "Astronomer bruker gravitasjonslinser rundt tunge objekter til å forstørre og studere noen av universets eldste galakser."
          }
        ]
      }
    }
  };

  window.HoverGradeLessonTexts = {
    getLessonCopy(def, gradeId) {
      if (!def) return null;
      const g = gradeId || (window.HoverGradeMode && typeof window.HoverGradeMode.getGrade === "function"
        ? window.HoverGradeMode.getGrade()
        : "5-7");
      const gradeMap = OVERRIDES[g];
      const ov = gradeMap && gradeMap[def.id];
      if (!ov) {
        return {
          title: def.title,
          subtitle: def.subtitle || "",
          steps: def.steps || []
        };
      }

      const baseSteps = def.steps || [];
      const ovSteps = Array.isArray(ov.steps) ? ov.steps : [];
      const mergedSteps = baseSteps.map((st, idx) => {
        const sOv = ovSteps[idx];
        if (!sOv) return st;
        return {
          title: sOv.title || st.title,
          text: sOv.text || st.text,
          highlight: typeof sOv.highlight === "string" ? sOv.highlight : st.highlight
        };
      });

      return {
        title: ov.title || def.title,
        subtitle: typeof ov.subtitle === "string" ? ov.subtitle : (def.subtitle || ""),
        steps: mergedSteps
      };
    }
  };
})();