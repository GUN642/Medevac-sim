// Änderungsprotokoll („Was ist neu?“) – neueste Einträge zuerst.
// Bei jedem Update oben einen Eintrag ergänzen: id muss eindeutig sein und neuer als alle bisherigen sortieren.
// Nach einem Update wird alles angezeigt, was seit dem zuletzt gesehenen Eintrag neu ist.

import { getLang } from './i18n.js';

export const CHANGELOG = [
  {
    id: '2026-12-28b', date: '28.12.2026',
    de: [
      'Behoben: Der Knopf FORTSETZEN im Pausenmenü reagiert wieder.',
      'Neuer Knopf HUD am Bildschirmrand (Tastatur: U, auch in den Einstellungen): schaltet die Markierungen im Gelände ab – Landezone, FOB, andere Hubschrauber, Freund und Feind. Kompass, Richtung und Entfernung bleiben; auch die Minikarte zeigt dann nur Gelände, FOB und die eigene Position. Die Landezone erkennen Sie am Rauch, nachts am Blitzlicht.',
      'Rauchzeichen steigen höher auf und sind aus größerer Entfernung zu sehen.',
      'Handy: Die Knöpfe Pause und HUD sitzen jetzt fest neben der Minikarte. Bisher rutschte Pause auf niedrigen Bildschirmen unten aus dem Bild.',
    ],
    en: [
      'Fixed: the RESUME button in the pause menu responds again.',
      'New HUD button at the edge of the screen (keyboard: U, also in the settings): turns off the markers in the terrain – landing zone, FOB, other helicopters, friend and foe. Compass, bearing and range stay; the minimap then only shows terrain, FOB and your own position. Find the landing zone by its smoke, or by its strobe at night.',
      'Smoke signals rise higher and can be seen from farther away.',
      'Phone: the Pause and HUD buttons now sit next to the minimap. Previously Pause slipped off the bottom on low screens.',
    ],
  },
  {
    id: '2026-12-28', date: '28.12.2026',
    de: [
      'Neue Grafik auf allen Karten: räumliche Wolken, die von der Sonne beleuchtet werden, übers Gebiet ziehen und Schatten auf den Boden werfen, dazu Bodennebel in feuchten Gegenden und ein Himmel, der am Horizont sauber in den Dunst übergeht. Ferne Berge verblassen jetzt in die Himmelsfarbe.',
      'Wasser mit echtem Seegang: Wellen verschiedener Längen, Glitzern der Sonne, heller Grund in Ufernähe, Schaum an der Wasserlinie. Ufer, Häuser, Hubschrauber und Wolken spiegeln sich im Wasser.',
      'Bäume und Büsche haben Blätter und Nadeln statt glatter Kugeln, wiegen sich im Wind und leuchten im Gegenlicht. Berghänge zeigen Grate, Rinnen und Schichten; in Norwegen liegt Schnee in den Felswänden.',
      'Hubschrauber mit neuem Lack, Metall und Glas, das den Himmel spiegelt. Bei viel Schub und feuchter Luft bildet sich Kondensation an den Blattspitzen. Rauch und Staub sind ausgefranst und werden von der Sonne beleuchtet.',
      'Lichtstrahlen, Überstrahlung und Linsenreflexe der Sonne; in Häusern spiegeln die Fenster den Himmel, nachts brennt in manchen Licht.',
      'Neue Einstellung „Bildeffekte“: Automatisch, Voll, Sparsam oder Aus. Bei „Automatisch“ schaltet das Spiel Effekte von selbst zurück, wenn die Bildrate dauerhaft zu niedrig ist; Handys beginnen mit der sparsamen Stufe. In der Grafikqualität „Niedrig“ und „Sehr niedrig“ sind sie aus.',
    ],
    en: [
      'New graphics on all maps: volumetric clouds that are lit by the sun, drift across the area and cast shadows on the ground, plus ground mist in humid regions and a sky that blends cleanly into the haze at the horizon. Distant mountains now fade into the colour of the sky.',
      'Water with a real sea state: waves of different lengths, sun glitter, bright shallows near the shore and foam at the waterline. Shores, houses, helicopters and clouds are reflected in the water.',
      'Trees and bushes have leaves and needles instead of smooth blobs, sway in the wind and glow when backlit. Mountain slopes show ridges, gullies and strata; in Norway snow lies in the rock faces.',
      'Helicopters with new paint, metal and glass that reflects the sky. With high thrust in humid air, vapour forms at the blade tips. Smoke and dust have ragged edges and are lit by the sun.',
      'Light shafts, glow and lens flares from the sun; windows of houses reflect the sky, and some are lit at night.',
      'New setting “Visual effects”: automatic, full, economy or off. On “automatic” the game reduces effects by itself if the frame rate stays too low; phones start at the economy level. They are off at “Low” and “Very low” graphics quality.',
    ],
  },
  {
    id: '2026-12-23', date: '23.12.2026',
    de: [
      'Vibration: Controller und Handy rütteln jetzt bei Böen und in Gewitterzellen, bei Treffern, Blitzschlag, harter Landung, Wirbelringstadium, Vereisung, Störungen und beim Anlassen. Abschaltbar in den Einstellungen.',
      'Sardinien: Das Feuer wandert jetzt mit dem Wind. Zwei bis drei Fronten laufen auf verschiedene Dörfer zu, bei Mistral deutlich schneller – Sie entscheiden, wo zuerst gelöscht wird. Jeder Abwurf schwächt eine Front und hält sie auf; erreicht sie ein Dorf, brennt Haus um Haus (sichtbar im Dorf). Fronten, Laufrichtung und Wasserstellen stehen auf der Karte. Sind alle Dörfer verloren, ist der Auftrag gescheitert.',
      'Mehrspieler auf Sardinien: Jeder Transporthubschrauber hat seinen eigenen Löschbehälter (Pads H1, H2, H3) – beide können gleichzeitig schöpfen und löschen, bei zwei Hubschraubern gibt es drei Fronten. Geht ein Behälter verloren, kommt nach kurzer Zeit Ersatz, statt dass der Auftrag scheitert.',
      'Neu im Hauptmenü: Kampagne – jede Karte erzählt in fünf zusammenhängenden Aufträgen ihre eigene Geschichte, z. B. der Vorposten vor dem Monsun, eine Schule in Afghanistan, die lange Nacht im Lindental oder fünf Tage Mistral. Bis zu drei Sterne je Auftrag (erfüllt, ohne Schaden, schnell); gute Vorarbeit hilft beim nächsten Teil. Der Fortschritt bleibt gespeichert, geschaffte Teile lassen sich wiederholen. Dazu zwei neue Abzeichen.',
      'Laufender Einsatz wird gesichert: Beendet Android die App im Hintergrund oder lädt die Seite neu, steht im Hauptmenü oben „Einsatz fortsetzen“. Hubschrauber, Passagiere, Außenlast, Gegner, Brandfronten und Konvoi sind wieder wie zuvor (nur Einzelspieler; Infanterie-Aufträge beginnen beim Briefing).',
    ],
    en: [
      'Vibration: controller and phone now shake in gusts and storm cells, on hits, lightning, hard landings, vortex ring state, icing, failures and during engine start. Can be switched off in the settings.',
      'Sardinia: the fire now moves with the wind. Two or three fronts head for different villages, much faster in a mistral – you decide where to drop first. Every drop weakens a front and holds it up; once it reaches a village, house after house burns (visible in the village). Fronts, direction and water sources are on the map. If all villages are lost, the mission fails.',
      'Multiplayer on Sardinia: every transport helicopter has its own water bucket (pads H1, H2, H3) – both can scoop and drop at the same time, and with two helicopters there are three fronts. If a bucket is lost, a replacement arrives after a short while instead of failing the mission.',
      'New in the main menu: campaign – every map tells its own story in five connected missions, e.g. the outpost before the monsoon, a school in Afghanistan, the long night in Lindental or five days of mistral. Up to three stars per mission (completed, no damage, fast); good groundwork helps in the next part. Progress is saved and finished parts can be replayed. Plus two new badges.',
      'Your running mission is saved: if Android closes the app in the background or the page reloads, “Resume mission” appears at the top of the main menu. Helicopter, passengers, sling load, enemies, fire fronts and convoy are back as they were (single player only; infantry missions restart at the briefing).',
    ],
  },
  {
    id: '2026-12-21', date: '21.12.2026',
    de: [
      'Neue Karte „Sardinien – Waldbrand“: Gallura im Hochsommer mit Granithügeln, Macchia, Korkeichen und Pinien, Buchten, Steilküsten, Lagune und Stausee. Hauptaufgabe ist die Waldbrandbekämpfung mit dem Löschwasserbehälter – Wasser aus Meer, Lagune oder Stausee schöpfen und über dem Brand abwerfen; weithin sichtbare Rauchsäulen, das Feuer breitet sich aus. Dazu Rettungsflüge, Löschtrupps absetzen, Suche und Erkundung. Mit CH-47, UH-60, NH90, H145 und Mi-8.',
      'Höhe halten jetzt auch mit Controller und Touchscreen: Steht das Kollektiv (rechter Stick bzw. linker Touch-Stick) in der Mitte, hält der Hubschrauber die erreichte Höhe – auch im Vorwärtsflug.',
      'Mehrspieler: Steht der andere Hubschrauber schon an der Aufnahme und hat Platz für alle, bekommt der zweite Pilot einen eigenen Auftrag (Begleitschutz bzw. bereithalten) statt doppelt zu landen. Nach Verbindungsabbruch gibt es einen Knopf „Wieder verbinden“.',
      'Neu im Hauptmenü: „Bestwerte & Abzeichen“ – Bestwert und Bestzeit je Auftragsart, Serien ohne Absturz/Schaden und 16 Abzeichen mit Fortschrittsanzeige. Gilt in jedem Modus, auch im Mehrspieler; neue Rekorde erscheinen direkt im Auftragsergebnis.',
      'Optionales Anlassverfahren (Einstellungen → Anlassverfahren): Der Hubschrauber steht kalt auf dem Pad, per Checkliste werden Batterie, Kraftstoffpumpe, Triebwerk (Turbine heult hoch) und Rotor hochgefahren, danach Startfreigabe vom Tower. Mit Ⓐ / Enter / Antippen weiter, jederzeit überspringbar.',
      'Neu im Hauptmenü: Flugschule mit vier Übungen – Präzisions-Schwebeflug über Markierungskegeln, Hanglandung auf 6–13° Neigung, Außenlast und Autorotation. Der Fluglehrer gibt Hinweise und bewertet Genauigkeit und Ruhe; wer alle vier besteht, erhält das Abzeichen „Fluglehrer-Lob“.',
      'Wetter mit Folgen: Bei Wind gibt es in Bodennähe plötzliche Böen (Landen und Schweben werden anspruchsvoller). Bei Gewitterlagen ziehen 2–3 Gewitterzellen übers Gebiet – sichtbar als dunkle Wolke mit Regenvorhang und auf der Karte rot markiert; darin Sturmböen, Fallwinde und Blitzeinschläge, also ausweichen. In Norwegen setzt der Hubschrauber im Schnee in der Höhe Eis an: Leistung sinkt, die Scheibe vereist – tiefer fliegen taut ihn wieder ab. Sardinien hat eigenes Wetter (Dunst, Mistral, Wärmegewitter).',
      'Hubschrauber-Auswahl als Menü wie bei der Kartenwahl: Liste mit Name, Plätzen, Geschwindigkeit und Ausstattung, per Antippen oder Controller wählbar; in der Karriere sind gesperrte Typen mit dem nötigen Rang ausgegraut.',
      'Anlassverfahren jetzt als Schalterleiste im Spiel statt als Menü: Batterie, Kraftstoffpumpe, Starter, Gas auf Flugleerlauf, Warnleuchtentest, Startfreigabe – von oben nach unten drücken (Antippen, Klicken oder Ⓐ / Enter). Der nächste Schalter blinkt, erledigte leuchten grün; bei falscher Reihenfolge meldet sich die Crew.',
    ],
    en: [
      'New map “Sardinia – Wildfire”: Gallura in high summer with granite hills, maquis, cork oaks and pines, bays, cliffs, a lagoon and a reservoir. The main task is wildfire fighting with the underslung bucket – scoop water from the sea, the lagoon or the reservoir and drop it on the fire; smoke columns are visible from afar and the fire spreads. Plus rescue flights, inserting fire crews, search and reconnaissance. With CH-47, UH-60, NH90, H145 and Mi-8.',
      'Altitude hold now also with controller and touch screen: with the collective (right stick or left touch stick) centred, the helicopter holds its altitude – also in forward flight.',
      'Multiplayer: if the other helicopter is already at the pickup with room for everyone, the second pilot gets their own task (escort or stand by) instead of landing too. After a lost connection there is a RECONNECT button.',
      'New in the main menu: “Records & Badges” – best score and best time per mission type, streaks without crash/damage and 16 badges with progress. Works in every mode, multiplayer included; new records show up right in the mission result.',
      'Optional startup procedure (Settings → Startup procedure): the helicopter sits cold on the pad and you bring up battery, fuel pump, engine (turbine spools up) and rotor via a checklist, then get take-off clearance from the tower. Ⓐ / Enter / tap to advance, skippable at any time.',
      'New in the main menu: flight school with four exercises – precision hover over marker cones, slope landing on a 6–13° incline, sling load and autorotation. The instructor gives tips and scores precision and steadiness; pass all four for the “Instructor’s praise” badge.',
      'Weather with consequences: in windy conditions sudden gusts hit near the ground (landing and hovering get harder). During thunderstorms 2–3 storm cells drift across the area – visible as a dark cloud with a rain curtain and marked red on the map; inside are severe gusts, downdrafts and lightning strikes, so go around. In Norway the helicopter picks up ice in snow at altitude: power drops and the windscreen frosts – flying lower thaws it. Sardinia has its own weather (haze, mistral, heat storms).',
      'Helicopter selection is now a menu like the map list: name, seats, speed and equipment, pick by tap or controller; in career mode locked types are greyed out with the rank required.',
      'Startup procedure is now an in-game switch panel instead of a menu: battery, fuel pump, starter, throttle to flight idle, warning light test, take-off clearance – press from top to bottom (tap, click or Ⓐ / Enter). The next switch pulses, finished ones glow green; press out of order and the crew tells you.',
    ],
  },
  {
    id: '2026-12-17', date: '17.12.2026',
    de: [
      'Tastatur (PC): Ohne Steigen/Sinken hält der Hubschrauber jetzt die Höhe – auch im Vorwärtsflug und in Kurven. Gestiegen oder gesunken wird nur, solange Leertaste/R bzw. Shift/F gehalten werden; je länger, desto schneller (sanft beginnend, volle Rate nach knapp 3 Sekunden). Beim Loslassen wird die Steig- oder Sinkrate abgebaut und die erreichte Höhe gehalten.',
      'Der bisherige stehenbleibende Kollektiv-Hebel ist weiter wählbar (Einstellungen → „Tastatur: Kollektiv als Hebel“), aber nicht mehr Standard.',
    ],
    en: [
      'Keyboard (PC): with no climb/descend key pressed the helicopter now holds its altitude – also in forward flight and turns. It only climbs or descends while Space/R or Shift/F is held; the longer you hold, the faster (gentle at first, full rate after almost 3 seconds). On release the climb or sink rate is taken out and the altitude reached is held.',
      'The previous collective lever that stays put can still be chosen (Settings → “Keyboard: collective as a lever”), but is no longer the default.',
    ],
  },
  {
    id: '2026-12-09', date: '09.12.2026',
    de: [
      'Mehrspieler: Außenlast-Einsätze werden jetzt auch bei Mitspielern richtig angezeigt – Last, Wegpunkt und Anweisungen waren bisher nur beim Host zu sehen. Mitspieler können die Last selbst anschlagen und tragen und spüren ihr Gewicht am Haken.',
      'Handwaffen: Feuerwahl Einzel-/Dauerfeuer für alle vollautomatischen Waffen (Taste F, am Controller ←, am Touchscreen Knopf AUTO/EINZEL). Die Einstellung gilt je Waffe; die Anzeige unten rechts zeigt den Modus.',
      'Ukraine: AK-47 als zusätzliches Sturmgewehr (Waffe 2, Tasten 1–6).',
      'Touchscreen: Der FUNK-Knopf sitzt jetzt oben neben den Anzeigen und verdeckt keine Warnungen mehr.',
      'Hinweis beim Abholen an der FOB nennt jetzt, wer einsteigt (z. B. Kisten, Personen, Spezialkräfte) statt immer „Soldaten“.',
    ],
    en: [
      'Multiplayer: sling load missions now show correctly for other players – load, waypoint and instructions used to be visible to the host only. Other players can hook up and carry the load themselves and feel its weight on the hook.',
      'Small arms: fire selector single/full auto for every fully automatic weapon (key F, ← on the controller, AUTO/SEMI button on touch). The setting is kept per weapon; the display at the bottom right shows the mode.',
      'Ukraine: AK-47 as an additional assault rifle (weapon 2, keys 1–6).',
      'Touch screen: the RADIO button now sits at the top next to the gauges and no longer covers warnings.',
      'The pickup hint at the FOB now names who boards (e.g. crates, persons, special forces) instead of always “soldiers”.',
    ],
  },
  {
    id: '2026-12-07', date: '07.12.2026',
    de: [
      'Behoben: Im Mehrspieler konnte ein Dauerton hängen bleiben, der erst mit einem Neustart der App verschwand. Töne, die das Spiel nicht mehr nachführt (Warnton, Rotor, Jets, Miniguns), verstummen jetzt von selbst.',
      'Warnton: Bleibt dieselbe kritische Warnung bestehen (z. B. Tankleck, Struktur kritisch), verstummt der Piepton nach 6 Sekunden; die Anzeige bleibt. Eine neue Warnung piept wieder. Leitungs- und Hinderniswarnungen gibt es nur noch im Flug, nicht am Boden oder zu Fuß.',
      'Sprechfunk: Rückkopplungsschutz. Pfeift die Funkverbindung (zwei Geräte im selben Raum mit offenem Mikrofon und Lautsprecher), wird der Empfang sofort stummgeschaltet und das offene Mikrofon ausgeschaltet. Das offene Mikrofon sendet nur noch, wenn Sie sprechen, und nicht, während ein anderer spricht; beim Drücken der Sprechtaste ist der Empfang stumm.',
      'Google 3D: alle Hubschrauber des Spiels wählbar – von H145M, CH-53GS, CH-47 und NH90 über Tiger, UH-60, AH-64 und UH-1 bis Mi-8 und Mi-24. Kampfhubschrauber ohne Kabine fliegen Luftnahunterstützung; im Friedensbetrieb stehen nur Maschinen mit Kabine zur Wahl.',
    ],
    en: [
      'Fixed: in multiplayer a continuous tone could get stuck until the app was restarted. Sounds the game no longer updates (warning tone, rotor, jets, miniguns) now fade out on their own.',
      'Warning tone: if the same critical warning persists (e.g. fuel leak, airframe critical), the beeping stops after 6 seconds; the display stays. A new warning beeps again. Power line and obstacle warnings only sound in flight, not on the ground or on foot.',
      'Voice radio: feedback protection. If the radio starts howling (two devices in the same room with open mic and speakers), incoming audio is muted at once and the open mic is switched off. The open mic now only transmits while you speak and not while someone else talks; incoming audio is muted while the talk key is held.',
      'Google 3D: every helicopter in the game can be chosen – from H145M, CH-53GS, CH-47 and NH90 to Tiger, UH-60, AH-64, UH-1, Mi-8 and Mi-24. Attack helicopters without a cabin fly close air support; in peacetime mode only aircraft with a cabin are offered.',
    ],
  },
  {
    id: '2026-12-04c', date: '04.12.2026',
    de: [
      'Google 3D: Wetter wirkt jetzt sichtbar – Dunst, Frühnebel, Schauer, Gewitter und Schnee mit passender Sichtweite; Wolken auch auf der großen Karte rund um den Hubschrauber.',
      'MEDEVAC zum Krankenhaus nur, wenn eines höchstens 10 km vom Aufnahmeort entfernt ist – sonst wie gewohnt zum Lazarett der FOB.',
      'Hindernisdaten werden robuster geladen (kleinere Abfragen, weitere Server, Zwischenspeicher, Nachladen im Flug). Der Funk meldet, wie viele Leitungen und Windräder gefunden wurden – oder dass die Daten nicht erreichbar sind.',
      'BINGO-FUEL-Warnung rechnet mit dem echten Verbrauch der Maschine (auf Google 3D kam sie viel zu früh).',
    ],
    en: [
      'Google 3D: weather is now visible – haze, mist, showers, thunderstorms and snow with matching visibility; clouds around the helicopter even on the large map.',
      'MEDEVAC to a hospital only if one is within 10 km of the pickup – otherwise to the FOB aid station as usual.',
      'Obstacle data loads more reliably (smaller queries, more servers, caching, loading during flight). The radio reports how many power lines and wind turbines were found – or that the data is unavailable.',
      'The BINGO FUEL warning uses the aircraft’s real fuel burn (it came far too early on Google 3D).',
    ],
  },
  {
    id: '2026-12-04b', date: '04.12.2026',
    de: [
      'Google 3D: reale Hochspannungsleitungen mit Masten und durchhängenden Leiterseilen, Seilbahnen, Windräder (mit drehenden Rotoren), Sendemasten, Türme und Schornsteine aus OpenStreetMap – nachts mit blinkender roter Befeuerung.',
      'Alle Hindernisse sind echt: Berührung führt zum Absturz, vorher warnt das Cockpit („STROMLEITUNG“ bzw. „HINDERNIS – ABSTAND HALTEN!“). Landezonen werden nicht mehr unter Leitungen gelegt.',
      'Leitungen und Hindernisse sind auf Lagekarte und Minikarte eingezeichnet.',
    ],
    en: [
      'Google 3D: real power lines with pylons and sagging conductors, aerial ropeways, wind turbines (with spinning rotors), radio masts, towers and chimneys from OpenStreetMap – with flashing red obstacle lights at night.',
      'All obstacles are real: touching one is a crash, the cockpit warns before (“POWER LINE” / “OBSTACLE – KEEP CLEAR!”). Landing zones are no longer placed under power lines.',
      'Power lines and obstacles are shown on the map and minimap.',
    ],
  },
  {
    id: '2026-12-04', date: '04.12.2026',
    de: [
      'Neue Karte „Google 3D – Ort frei wählbar“: Auf einer Hybridkarte einen Ort antippen und dort in den fotorealistischen Google-3D-Aufnahmen Einsätze fliegen – mit H145M, CH-53GS oder CH-47.',
      'Militärflugplätze sind auf der Karte markiert und als Startbasis wählbar (z. B. Heeresflugplatz Laupheim). Liegt beim angetippten Ort ein Flugplatz in der Nähe, startet man von dort.',
      'MEDEVAC-Flüge enden an echten Krankenhäusern, wenn vorhanden auf deren Hubschrauberlandeplatz – etwa von Laupheim ins Bundeswehrkrankenhaus Ulm.',
      'Gebäude und Bäume der 3D-Aufnahmen sind echte Hindernisse. Landezonen sucht das Spiel selbst auf freien Flächen in der Umgebung.',
      'Ortswahl auch mit Controller oder TV-Fernbedienung: Fadenkreuz mit dem linken Stick bzw. Steuerkreuz, Ⓐ wählt, L/R zoomt, ＋ lädt das Einsatzgebiet.',
      'Die Lagekarte im Spiel (M / Ⓧ) ist auf allen Karten zoombar: Mausrad, + / −, L / R am Controller, zwei Finger oder die Knöpfe am Rand; verschieben durch Ziehen, ⌖ zentriert wieder auf den Hubschrauber. Auf der Google-3D-Karte mit echtem Luftbild und Krankenhäusern.',
    ],
    en: [
      'New map “Google 3D – choose any location”: tap a place on a hybrid map and fly missions there in Google’s photorealistic 3D imagery – with the H145M, CH-53GS or CH-47.',
      'Military airfields are marked on the map and can be chosen as home base (e.g. Laupheim Army Airfield). If you tap a place with an airfield nearby, you start from there.',
      'MEDEVAC flights end at real hospitals, on their helipad where one exists – e.g. from Laupheim to the Bundeswehr hospital in Ulm.',
      'Buildings and trees in the 3D imagery are real obstacles. The game finds landing zones on open ground in the area by itself.',
      'Location picker works with a controller or TV remote too: crosshair on the left stick or D-pad, Ⓐ selects, L/R zooms, ＋ loads the area.',
      'The in-game map (M / Ⓧ) can now be zoomed on every map: mouse wheel, + / −, L / R on the controller, pinch or the side buttons; drag to pan, ⌖ re-centres on the helicopter. On the Google 3D map with real aerial imagery and hospitals.',
    ],
  },
  {
    id: '2026-12-03', date: '03.12.2026',
    de: [
      'Begehbare Gebäude: In Dörfern und neben manchen Landezonen stehen Häuser mit Tür, Fenstern und Kisten. Wände halten Kugeln auf und versperren dem Feind die Sicht – geduckt unter dem Fenster sind Sie gedeckt.',
      'Tastatur: Das Kollektiv bleibt stehen wie ein echter Hebel – Steigen/Sinken nur antippen, Mitte rastet ein (V = Höhe halten). Damit gehen Start, Kurve und Vorwärtsflug gleichzeitig, auch auf Tastaturen, die nur zwei Tasten auf einmal erkennen.',
      'Maussteuerung: Der Knüppel federt nicht mehr zurück – die Maschine hält die Neigung, die Sie mit der Maus eingestellt haben. Mittlere Maustaste zentriert.',
    ],
    en: [
      'Enterable buildings: villages and some landing zones now have houses with a door, windows and crates. Walls stop bullets and block the enemy’s view – crouched below a window you are in cover.',
      'Keyboard: the collective now stays put like a real lever – just tap climb/descend, it clicks into the middle (V = hold altitude). Take-off, turning and forward flight now work at the same time, even on keyboards that only register two keys at once.',
      'Mouse flying: the stick no longer springs back – the helicopter keeps the attitude you set with the mouse. Middle mouse button centres it.',
    ],
  },
  {
    id: '2026-11-30', date: '30.11.2026',
    de: [
      'Ersatzmaschinen: Nach Absturz und Rettung steht die verlorene Maschine wieder auf ihrem Pad in der FOB (ohne Spieler an Bord nach 15–30 s automatisch).',
      'Reserve-Hubschrauber: Die abgestellten Hubschrauber in der FOB lassen sich jetzt nehmen – zu Fuß hingehen, E / Ⓐ / EIN/AUS, und Sie sind Pilot. Ihr bisheriges Muster wird dafür auf dem Abstellplatz geparkt. Getauscht wird eine abgestürzte oder frei in der FOB stehende Maschine.',
      'Kartenwahl als Liste: KARTE im Hauptmenü öffnet alle Einsatzgebiete auf einen Blick, jeweils mit den verfügbaren Hubschraubern – antippen zum Wechseln.',
      'CH-53GS: Heckpylon und Heckrotor stehen jetzt senkrecht wie bei der deutschen CH-53 (der geneigte Pylon gehört zur amerikanischen CH-53E).',
      'Hochwasser 2021: keine Autorotationsübungen mehr.',
    ],
    en: [
      'Replacement aircraft: after a crash and rescue the lost aircraft is back on its pad at the FOB (without players aboard automatically after 15–30 s).',
      'Reserve helicopters: the helicopters parked at the FOB can now be taken – walk up, E / Ⓐ / BOARD, and you are the pilot. Your previous type is parked in its place. A crashed aircraft or one standing free at the FOB is swapped.',
      'Map selection as a list: MAP in the main menu shows all theatres at a glance, each with its available helicopters – tap to switch.',
      'CH-53GS: tail pylon and tail rotor are now vertical like on the German CH-53 (the canted pylon belongs to the American CH-53E).',
      'Flood 2021: no more autorotation drills.',
    ],
  },
  {
    id: '2026-11-28b', date: '28.11.2026',
    de: [
      'Controller: Sprinten funktioniert wieder – Ducken blockierte den Sprint, und beim kurzen Durchgang durch die Stick-Mitte ging er verloren. Neu: Stick ganz nach vorn halten sprintet auch ohne L3 (hilft bei Switch-Controllern am Android, die L3 nicht melden).',
      'Infanterie-Einsätze: Absprungzonen, Landezonen und Absitzpunkte liegen immer auf derselben Flussseite wie das Objekt – kein unüberwindbarer Fluss mehr auf dem Fußweg. Nach dem Fallschirmsprung nur noch 0,5–0,85 km Fußmarsch.',
      'Mehrspieler: In der Lobby gibt es jetzt ALS INFANTERIE ERÖFFNEN – alle starten zu Fuß in der FOB und bekommen die Spezialkräfte-Einsätze (inkl. Auswahl, Team, Fallschirmsprung).',
      'Kennungsmarker: Über Feinden schwebt ein kleiner roter Marker, über eigenen Kräften (Team, Verteidiger, Mitspieler zu Fuß) ein blauer.',
      'Begleitschutz: Bei Transportaufträgen (Truppentransport, Spezialkräfte, Nachschub, VIP, Bootstrupp, Abseilen) fliegt ein KI-Kampfhubschrauber mit – Cobra, Apache, Tiger bzw. Mi-24. Er hält Formation, kreist über der LZ und bekämpft Feinde.',
      'Infanterie-Einsätze: neue Infiltration FALLSCHIRM – Sprung aus ca. 330 m über der Absprungzone, der Schirm öffnet automatisch (Leertaste: früher), gesteuert wird mit Laufen/Stick. Das Team springt mit. Jetzt vier Einsätze zur Auswahl (Tasten 1–4).',
    ],
    en: [
      'Controller: sprinting works again – crouching blocked it, and it was lost when the stick briefly passed the centre. New: holding the stick fully forward also sprints without L3 (helps Switch controllers on Android that do not report L3).',
      'Infantry missions: drop zones, landing zones and dismount points are always on the same side of the river as the objective – no more impassable river on the way. After a parachute jump the walk is only 0.5–0.85 km.',
      'Multiplayer: the lobby now has HOST AS INFANTRY – everyone starts on foot at the FOB and gets the special forces missions (choice, team, parachute jump included).',
      'Identification markers: a small red marker floats above enemies, a blue one above friendly forces (team, defenders, players on foot).',
      'Escort: on transport missions (troop transport, special forces, resupply, VIP, boat team, fast rope) an AI attack helicopter flies along – Cobra, Apache, Tiger or Mi-24. It holds formation, orbits the LZ and engages enemies.',
      'Infantry missions: new PARACHUTE infiltration – jump from about 330 m over the drop zone, the canopy opens automatically (Space: earlier), steer with the move keys/stick. The team jumps with you. Now four missions to choose from (keys 1–4).',
    ],
  },
  {
    id: '2026-11-28', date: '28.11.2026',
    de: [
      'Start als Infanterie: Sie führen jetzt ein kleines Spezialkräfte-Team (Sie + 4 Mann) und bekommen nur Infanterie-Einsätze – jeweils drei zur Auswahl (Tasten 1–3 bzw. ◀ ▶): Raid, Zugriff auf eine Zielperson, Waffenlager sprengen, Geiselbefreiung.',
      'Infiltration je nach Einsatz: „To the X“ (der Hubschrauber setzt das Team direkt am Objekt ab), „Walk-in“ (Absetzen abseits, Fußmarsch zum Objekt) oder per Fahrzeug bis zum Absitzpunkt. Danach Exfil mit dem Hubschrauber bzw. Rückfahrt zur FOB – oft rückt eine feindliche Eingreiftruppe nach.',
      'UH-1C Gunship: zwei starr nach vorn gerichtete Miniguns (XM21), vom Piloten ausgelöst – Taste V (bei Maussteuerung auch Linksklick), Controller Ⓐ halten, Touch FEUER. Zielmarke wie bei den Raketen.',
      'Mehrspieler: Alle sehen den Einsatz – Team, Zielperson/Geisel, Waffenlager und Sprengung, dazu die drei Angebote im Briefing (jeder kann wählen). Mitspieler in der Kabine steigen mit dem Team an der LZ aus und an der Exfil wieder ein.',
      'Tanklecks: Der Sprit läuft jetzt deutlich schneller aus – unabhängig vom Verbrauch, auch bei stehendem Triebwerk, und weitere Treffer reißen das Leck weiter auf. Unter dem Rumpf ist eine Spritfahne zu sehen.',
    ],
    en: [
      'Start as infantry: you now lead a small special forces team (you + 4 men) and only get infantry missions – three to choose from each time (keys 1–3 or ◀ ▶): raid, capture a high-value target, destroy a weapons cache, hostage rescue.',
      'Infiltration depends on the mission: “to the X” (the helicopter drops the team right on the objective), “walk-in” (offset insertion, then on foot) or by vehicle to a dismount point. Afterwards exfil by helicopter or drive back to the FOB – often with an enemy quick reaction force on your heels.',
      'UH-1C gunship: two fixed forward-firing miniguns (XM21), fired by the pilot – key V (also left click with mouse flying), hold Ⓐ on a controller, FIRE on touch. Same aiming mark as the rockets.',
      'Multiplayer: everyone sees the mission – team, target/hostage, weapons cache and the blast, plus the three offers in the briefing (anyone can pick). Players in the cabin dismount with the team at the LZ and board again at exfil.',
      'Fuel leaks: fuel now drains much faster – independent of consumption, even with the engine off, and further hits widen the leak. A fuel trail is visible under the fuselage.',
    ],
  },
  {
    id: '2026-11-27', date: '27.11.2026',
    de: [
      'Bäume sind jetzt tödlich: Berührt der Rotor eine Baumkrone, stürzt die Maschine sofort ab. Kurz vorher warnt die Crew „BÄUME – ABSTAND HALTEN“.',
      'Beschuss: Feinde treffen seltener, aber jeder Treffer kostet deutlich mehr Struktur – alle Hubschrauber sind jetzt ähnlich verwundbar wie die Huey (Kampfhubschrauber bleiben etwas besser gepanzert).',
      'Struktur 0: Entweder Absturz – oder die Maschine ist kampfunfähig und muss notlanden (realistisch: Autorotation, sonst mit Notleistung).',
      'Notlandung überlebt? Bail-out! Die Besatzung steigt aus, die KI-Crew sichert das Wrack, in Feindgebiet rückt ein Trupp an. Mit G / Ⓧ / ABHOLUNG starten Sie eine Personnel-Recovery-Mission: ein Hubschrauber landet an der Absturzstelle und bringt alle zurück in die FOB.',
      'Technische Störungen im Flug (zufällig, ca. alle 40 Flugminuten): Triebwerksausfall, Getriebe-Chip-Warnung (90 s bis zum Ausfall) oder Triebwerksbrand (unter einer Minute) – sofort landen! Abschaltbar in den Einstellungen.',
    ],
    en: [
      'Trees are now deadly: if the rotor touches a tree crown, the aircraft crashes immediately. The crew warns “TREES – KEEP CLEAR” just before.',
      'Enemy fire: enemies hit less often, but every hit costs much more airframe – all helicopters are now about as vulnerable as the Huey (attack helicopters stay somewhat better armoured).',
      'Airframe 0: either a crash – or the aircraft is disabled and must make a forced landing (realistic: autorotation, otherwise with emergency power).',
      'Survived the forced landing? Bail out! The crew gets out, the AI crew secures the wreck, in enemy territory a squad closes in. With G / Ⓧ / PICKUP you start a personnel recovery mission: a helicopter lands at the crash site and brings everyone back to the FOB.',
      'Technical failures in flight (random, roughly every 40 minutes of flying): engine failure, transmission chip light (90 s until failure) or engine fire (less than a minute) – land immediately! Can be turned off in the settings.',
    ],
  },
  {
    id: '2026-11-23', date: '23.11.2026',
    de: [
      'Steigen und Sinken verändern die Geschwindigkeit nicht mehr – die Fahrt hängt nur noch von der Neigung ab.',
      'Karriere-Modus: Tag und Nacht im Zeitraffer mit fließenden Übergängen – die Sonne wandert, Sonnenaufgang und -untergang mit Abendrot, blaue Stunde, Sterne blenden ein. Uhrzeit im Cockpit-HUD; Startzeit im Menü unter ZEIT wählbar.',
    ],
    en: [
      'Climbing and descending no longer change your airspeed – speed now depends only on the attitude.',
      'Career mode: day and night in time-lapse with smooth transitions – the sun moves across the sky, sunrise and sunset with red skies, blue hour, stars fading in. Clock in the HUD; start time selectable in the menu under TIME.',
    ],
  },
  {
    id: '2026-11-20', date: '20.11.2026',
    de: [
      'Neu: „Was ist neu?“ – nach jedem Update erscheint diese Übersicht automatisch; im Hauptmenü jederzeit unter NEUIGKEITEN.',
    ],
    en: [
      'New: “What’s new?” – this overview now appears automatically after every update; available any time from the main menu under WHAT’S NEW.',
    ],
  },
  {
    id: '2026-11-19', date: '19.11.2026',
    de: [
      'Vietnam: Bordmusik über Knopf ♫ MUSIK bzw. Taste J – „Walkürenritt“ (Wagner) ist eingebaut, zusätzlich lässt sich eine eigene Musikdatei laden (Einstellungen → Bordmusik Vietnam).',
      'Berggipfel sind runder und natürlicher statt nadelspitz (Vietnam, Afghanistan, Norwegen, Hochwasser).',
      'CH-47: dicke Luftbetankungssonde nach Vorbild der MH-47G und Rettungswinde über der rechten vorderen Tür.',
    ],
    en: [
      'Vietnam: on-board music via the ♫ MUSIC button or key J – “Ride of the Valkyries” (Wagner) is built in, and you can load your own music file (Settings → On-board music Vietnam).',
      'Mountain peaks are rounder and more natural instead of needle-sharp (Vietnam, Afghanistan, Norway, Flood).',
      'CH-47: thick aerial refuelling probe modelled on the MH-47G and a rescue hoist above the front right door.',
    ],
  },
  {
    id: '2026-11-14', date: '14.11.2026',
    de: [
      'Grafik deutlich realistischer: filmische Farbabstimmung, Luftperspektive, natürlichere Baumkronen, verwitterte Oberflächen.',
      'Felsen und Büsche als Bodenbedeckung – weniger Steine, weiter sichtbar und weich eingeblendet.',
      'Detailliertere Gebäude und Fahrzeuge auf allen Karten.',
      'Neue Grafikstufe „Sehr niedrig“ für Android TV und schwache Geräte (auf Android TV automatisch).',
      'Cockpitsicht: Kopf höher und deutlich weitwinkliger für bessere Sicht nach draußen.',
      'Keine Löschflüge mehr auf den Kriegsschauplätzen.',
    ],
    en: [
      'Much more realistic graphics: cinematic colour grading, aerial perspective, more natural tree crowns, weathered surfaces.',
      'Rocks and bushes as ground cover – fewer rocks, visible further away and faded in smoothly.',
      'More detailed buildings and vehicles on all maps.',
      'New graphics level “Very low” for Android TV and weak devices (automatic on Android TV).',
      'Cockpit view: higher head position and much wider angle for a better view outside.',
      'No more firefighting flights in the war theatres.',
    ],
  },
  {
    id: '2026-11-13', date: '13.11.2026',
    de: [
      'Vietnam: neue Hubschrauber AH-1G Cobra, UH-1C Gunship und UH-34D der Marines.',
      'Mehrspieler: Sprechfunk (Sprechtaste FUNK bzw. Feststelltaste) und Text-Chat (Taste K).',
      'Ukraine: Flugabwehr über 150 ft mit automatischen Flares.',
    ],
    en: [
      'Vietnam: new helicopters AH-1G Cobra, UH-1C Gunship and the Marines’ UH-34D.',
      'Multiplayer: voice radio (push-to-talk RADIO button or Caps Lock) and text chat (key K).',
      'Ukraine: air defence above 150 ft with automatic flares.',
    ],
  },
  {
    id: '2026-11-12', date: '12.11.2026',
    de: [
      'Neue Karte Ukraine 2023 mit Mi-8, Mi-24, Drohnen- und Artilleriebeschuss, Scharfschützen, F-16 und Su-25.',
      'Mehr Abwechslung: Fast-Rope, Vermisstensuche, neue Außenlasten und Zusatzlagen.',
      'Stärkerer Brownout bei Landungen in der Wüste, aber nur im Schwebe- und Landeanflug.',
      'Überarbeitete CH-53GS und CH-47 nach Bauplänen.',
    ],
    en: [
      'New map Ukraine 2023 with Mi-8, Mi-24, drone and artillery fire, snipers, F-16 and Su-25.',
      'More variety: fast-rope, search for missing persons, new sling loads and extra situations.',
      'Stronger brownout when landing in the desert, but only while hovering and on approach.',
      'Reworked CH-53GS and CH-47 based on blueprints.',
    ],
  },
  {
    id: '2026-11-11', date: '10.–11.11.2026',
    de: [
      'Mehrspieler im Browser per Spielcode.',
      'Fahrbare Fahrzeuge an der FOB mit Dach-MG, MG-Stellungen und Konvoi-Angriffe.',
      'Maus in der Android-App (Laptop/Nexdock): Zeiger einfangen, schießen, umsehen.',
    ],
    en: [
      'Multiplayer in the browser via game code.',
      'Drivable vehicles at the FOB with roof MG, MG positions and convoy attacks.',
      'Mouse in the Android app (laptop/Nexdock): pointer capture, shooting, looking around.',
    ],
  },
  {
    id: '2026-11-09', date: '07.–09.11.2026',
    de: [
      'Neue Karten Mali 2017 (NH90, Tiger, Sandsturm) und Norwegen – Arktis-Übung (Fregatte, Whiteout).',
      'Bebildertes Tutorial, Karriere-Modus, Wetterwechsel auf allen Karten.',
      'Autorotation, Wirbelringstadium, Außenlasten, Instrumentenbrett im Cockpit.',
      'VR-/XR-Brillen: 3D-Bild und Head-Tracking.',
    ],
    en: [
      'New maps Mali 2017 (NH90, Tiger, sandstorm) and Norway – Arctic exercise (frigate, whiteout).',
      'Illustrated tutorial, career mode, weather changes on all maps.',
      'Autorotation, vortex ring state, sling loads, instrument panel in the cockpit.',
      'VR/XR glasses: 3D image and head tracking.',
    ],
  },
];

export const LATEST = CHANGELOG[0].id;
const KEY = 'dustoff.changelogSeen';

export function seenId() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
export function markSeen() { try { localStorage.setItem(KEY, LATEST); } catch (e) { /* privat */ } }

// Einträge neuer als der zuletzt gesehene (ohne Merker, z. B. erstes Update mit dieser Funktion: die zwei neuesten)
export function unseen() {
  const s = seenId();
  return s ? CHANGELOG.filter((e) => e.id > s) : CHANGELOG.slice(0, 2);
}

const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function renderChangelog(el, entries, isUpdate) {
  const en = getLang() !== 'de';
  const head = isUpdate ? (en ? 'Updated – here is what changed:' : 'Aktualisiert – das hat sich getan:') : '';
  el.innerHTML = (head ? `<p class="cl-head">${head}</p>` : '') + entries.map((e) =>
    `<div class="cl-entry"><h3>${e.date}</h3><ul>${(en ? e.en : e.de).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('');
}
