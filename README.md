# Hot LZ – Hubschrauber-Einsätze

Ein Hubschraubersimulator im Browser mit zwei Einsatzgebieten: Als Pilot einer **Bell UH-1D „Huey“** fliegen Sie
1968 in Vietnam Rettungs- und Transporteinsätze von der **FOB Eagle** aus – oder 2010 in **Afghanistan** mit
**UH-60 Black Hawk**, **CH-47 Chinook** oder **CH-53GS** von der **FOB Kunduz**. Läuft auf GitHub Pages, als
Android-App (APK mit automatischer Update-Funktion) und lässt sich per Touchscreen, Nintendo-Switch-Controller oder
Tastatur/Maus steuern.

**Spielen:** https://gun642.github.io/Medevac-sim/
**Android-APK:** https://gun642.github.io/Medevac-sim/apk/medevac-sim.apk

## Spielablauf

1. Sie starten auf Pad **H1** der FOB und erhalten per Funk ein **Briefing**:
   Auftragsart, Ziel-LZ, **Richtung und Entfernung**, Anzahl Verwundete/Soldaten, **LZ heiß oder kalt**, Rauchfarbe.
2. Fliegen Sie zum gelben Wegpunkt (Kompass oben, Pfeil mit Kurs/Entfernung, Minikarte, Lichtsäule im Gelände).
3. Bei Annäherung werfen die Truppen **farbigen Rauch**. Landen Sie sanft im Ring – die Soldaten steigen selbst ein
   (Tragen werden von Kameraden zum Hubschrauber gebracht).
4. In einer **heißen LZ** schießen Vietcong/NVA aus der Baumlinie bzw. Taliban aus Gehöften (grüne Leuchtspur). Ihre
   beiden **Bordschützen** eröffnen mit dem Bord-MG (M60, M240H oder MG3) selbstständig das Feuer auf erkannte Feinde. Optional übernehmen Sie selbst ein MG –
   der Kopilot hält dann die Maschine in der Schwebe.
5. Zurück zur FOB: Verwundete auf Pad **MED** (rotes Kreuz) abliefern. Danach folgt der nächste Auftrag.

### Feinde im Dschungel und Angriffe auf die FOB

Im Wald sind zahlreiche Vietcong-Patrouillen (3–7 Mann) unterwegs, heiße LZs sind stark besetzt und auch an kalten
LZs lauern Späher. Die KI-Bordschützen reagieren verzögert und streuen – den Großteil erledigen Sie selbst.
In unregelmäßigen Abständen greift der Feind die **FOB** aus dem Wald an („ALARM – FOB wird angegriffen“ mit
Himmelsrichtung). Verteidigen Sie die Basis zusammen mit der Wachmannschaft am Perimeter – zu Fuß oder aus der Luft.
Ist der Angriff abgewehrt, gibt es Bonuspunkte.

### Einsatzgebiete und Hubschrauber

Im Hauptmenü wählen Sie mit **KARTE** das Einsatzgebiet und mit **HUBSCHRAUBER** die Maschine
(Controller: Taste drücken bzw. links/rechts). Der Kartenwechsel lädt die Welt neu.

| Karte | Landschaft | Hubschrauber |
| --- | --- | --- |
| **Vietnam 1968** | Dschungel, Reisfelder, Fluss, Hütten-Dörfer, Vietcong/NVA | UH-1D (10 Plätze, M60) |
| **Afghanistan 2010** | Staubige Hochwüste mit Wadis, Flussoase mit Feldern und Pappeln, Lehmgehöfte (Qalats) mit Moscheen, schroffe Berge im Nordwesten, Außenposten (COP/PB) mit HESCO-Wällen, Taliban | UH-60 Black Hawk (11 Plätze, M240H), CH-47 Chinook (33 Plätze, M134-Miniguns, Tandemrotor), CH-53GS (36 Plätze, schwere M3M-MGs links, rechts und als Heckschütze auf der Rampe) |

#### Sardinien – Waldbrand

Sommer in der Gallura (Nordostküste Sardiniens): Granithügel mit dichter Macchia, Korkeichen und Pinien, Sandbuchten
und Steilküsten, eine Lagune (Stagno) und ein Stausee, Dörfer mit Terrakottadächern und Nuraghen. Ein trockener
Mistral weht. Hauptaufgabe ist die **Waldbrandbekämpfung**: Löschwasserbehälter („Bambi Bucket“) an der Elibase
anschlagen, im Meer, in der Lagune oder im Stausee tief schweben, bis er voll ist, und über dem Brand unter 50 m
abwerfen. Es brennt an mehreren Fronten, die mit dem Mistral auf die Dörfer zuwandern: Jeder Abwurf schwächt eine
Front und hält sie auf, erreicht sie ein Dorf, brennt Haus um Haus. Im Mehrspieler hat jeder Transporthubschrauber
(bis zu drei) seinen eigenen Behälter. Dazu kommen
Rettungsflüge für Verletzte, das Absetzen von Löschtrupps (auch per Abseilen), Suche nach Vermissten und
Erkundungsflüge. Hubschrauber: CH-47, UH-60, NH90, H145, Mi-8 – Friedensbetrieb, ohne Feinde.

#### Google 3D – Einsatzort frei wählbar

Die Karte **Google 3D – Ort frei wählbar** öffnet eine Hybridkarte (Google-Luftbild mit Beschriftung). Die
Militärflugplätze sind mit ✈ markiert (grün: Heeresflieger/Hubschrauber, blau: übrige; außerhalb der festen Liste
werden Militärflugplätze aus OpenStreetMap nachgeladen). Einen Flugplatz antippen = Startbasis; alternativ einen
beliebigen Ort antippen oder suchen – liegt ein Flugplatz bis 12 km entfernt, startet man von dort. Dazu die Lage
wählen: **Gefechtseinsatz** (Feindkontakt wie in der Ukraine) oder **Friedensbetrieb** (Rettung, Transport).

Geflogen wird in den fotorealistischen **Google-3D-Aufnahmen** mit allen Hubschraubern des Spiels (im
Friedensbetrieb nur mit Kabine). Gebäude und Bäume sind
echte Hindernisse (Anflug in eine Wand = Absturz). Der Stützpunkt mit Pads, Lazarett und Tankwagen wird automatisch
auf ebene Flächen des Flugplatzes gesetzt, Landezonen sucht das Spiel selbst auf freien Feldern im Umkreis (benannt
nach dem nächsten Ort). **MEDEVAC-, CSAR- und Suchflüge enden an echten Krankenhäusern** aus OpenStreetMap – wenn
vorhanden auf deren Hubschrauberlandeplatz –, sofern eines höchstens 10 km vom Aufnahmeort entfernt ist; sonst geht es
wie gewohnt zum Lazarett der FOB. Kampfhubschrauber ohne Kabine (Tiger, AH-64, UH-1C, AH-1) fliegen Luftnahunterstützung.

Hochspannungsleitungen (mit Masten und Leiterseilen), Seilbahnen, Windräder, Sendemasten, Türme und Schornsteine
werden aus OpenStreetMap geladen und als eigene Modelle gezeichnet – die 3D-Aufnahmen zeigen Seile nicht. Sie sind
echte Hindernisse mit Warnung im Cockpit und stehen auf Lage- und Minikarte.

Die Google-Daten kommen wie bei IP2TGT über **Cesium ion** (eingebauter Token, kein eigener Google-Schlüssel nötig;
Krankenhäuser, Orte und Flugplätze über die freie Overpass-API von OpenStreetMap). In den Einstellungen kann optional
ein eigener Cesium-ion-Token oder Google-Maps-Schlüssel (Map Tiles API) eingetragen werden – beides bleibt nur lokal
im Gerät. Im Mehrspieler übernehmen Gäste automatisch den Ort des Hosts. Hinweis: Ist der Token im ion-Konto auf
bestimmte Adressen beschränkt, muss die Adresse dieses Spiels (GitHub Pages bzw. die Android-App) dort erlaubt sein.

Die Maschinen fliegen sich unterschiedlich: Der Black Hawk ist wendig und steigt schnell, Chinook und CH-53GS sind
träge, nehmen aber eine ganze Kompanie mit (Ein- und Ausstieg über die Heckrampe). In Afghanistan nervt die Wüste:
Beim Schweben über Sand wirbelt der Rotor eine Staubwolke auf (**Brownout**, die Sicht wird trüb) und **Böen**
schütteln den Hubschrauber. Zu Fuß stehen dort M4A1, M249, M320, Mossberg 590 und M9 zur Wahl. Im Mehrspieler gibt
der Host Karte und Hubschrauber vor (zweite Maschine frei wählbar); Gäste wechseln beim Beitreten automatisch die Karte.

### Apache, Luftunterstützung, Fahrzeuge

- **AH-64E Apache** (Afghanistan): Tandemcockpit, als Pilot (70-mm-Raketen: G, Controller R, Touch RAKETE) oder als
  Waffensystemoffizier an der 30-mm-Kanone mit Sprenggeschossen und starkem Zoom. Ohne Kabine – stattdessen
  Aufträge zur **Luftnahunterstützung**: eingeschlossene Truppen freikämpfen. Ohne menschlichen Piloten kreist der
  KI-Pilot über dem Gefechtsfeld.
- **Luftunterstützung anfordern** (Taste L oder im CREW-Menü): **AH-64E** kreist 75 s über Ihnen, **F-16C** wirft
  eine GBU-12, **A-10C** fliegt zwei Tiefangriffe mit der 30-mm-Kanone (in Vietnam: **F-4 Phantom** mit Napalm).
  Gewirkt wird auf Feindansammlungen im Umkreis von ca. 700 m – Vorsicht, wer zu nah dran ist, wird mitgetroffen.
- **Feindfahrzeuge**: Pickups mit schwerem MG (Vietnam: Lkw) fahren zwischen Dörfern umher, rücken auf Landezonen
  und die FOB vor und halten aus großer Entfernung auf Hubschrauber. Zerstörbar mit Raketen, 30 mm, Granaten oder
  vielen Treffern.
- **Panzerfäuste in der FOB**: An acht Ablagen innen an der Mauer (an den Toren und Ecken) nimmt man zu Fuß mit
  E / Ⓐ / EIN-AUS eine **AT4** (Vietnam: **M72 LAW**) mit 3 Schuss auf – ein Treffer zerstört ein Fahrzeug.
  Nachschub gibt es nur an den Ablagen.
- **EOTech-Rotpunktvisier** mit klappbarem **3x-Vergrößerer** auf M4A1 und M249 (Taste B, Controller rechten Stick drücken (R3), Touch 3x).
- **Karte Norwegen – Arktis-Übung** (Flugplatz Bardufoss, ohne Gegner): Fjorde, verschneite Gipfel, Steilküsten und Schären, Fischerdörfer. Hubschrauber CH-53GS, **NH90 Sea Lion** und H145M. Neu: **Landungen auf dem Flugdeck einer Fregatte**, das mit dem Seegang schwankt (Medevac von See, Truppenverlegung aufs Schiff), **Whiteout** im Schnee und **kurze Tage** mit Dämmerung und Nacht.
- **Karte Mali 2017** (Camp Castor, Gao): Sahelzone mit roter Erde, Akazien, Tafelbergen (Tafelberg-LZs an der Abbruchkante) und dem breiten Niger mit Inseln. Neue Hubschrauber **NH90** (Sanitätsversion, MG3 an den Türen) und **Tiger** (Raketen + 30-mm-Kanone des Waffensystemoffiziers), dazu CH-47 und CH-53. Neuer Auftrag **Konvoi-Begleitschutz**, regelmäßige **Sandstürme** mit starker Sichtbehinderung und Böen; Bootstrupps auf dem Niger.
- **Karte Hochwasser 2021** (Katastrophenhilfe im fiktiven Lindental, keine Feinde): überflutete Dörfer, eingestürzte Brücken, Hochspannungsleitungen quer übers Tal, Dauerregen und Böen. Hubschrauber: CH-53GS mit Rettungswinde (ohne Bordwaffen) und neu der **Airbus H145M LUH SAR**. Neuer Auftrag **Windenrettung**: über dem Dach schweben, die Winde zieht die Menschen einzeln hoch; außerdem Bootstrupps, Versorgungsflüge, Lageerkundung, Krankentransport.
- **Schwierige Landezonen**: enge Gipfel-LZs (z. B. Hill 875, OP Eagle's Nest) mit Fallwinden, schmale Absätze am Steilhang (Sattel/Ledge), Landeplätze tief im Flusstal und Wadis – mit Bonus ×1,3. Sie werden bevorzugt ausgewählt.
- **Abwechslung**: dieselbe Auftragsart kommt nie zweimal hintereinander, kürzlich angeflogene Orte werden gemieden.
- **Bootstrupp (Helocast)**: Spezialkräfte mit Schlauchboot auf den Fluss bringen – unter 4 m über dem Wasser schweben, das Team springt ab und fährt mit dem Boot davon.
- **VR-/XR-Brillen** (z. B. VITURE): Einstellungen → 3D-Bild nebeneinander (Side-by-Side) und Head-Tracking. Kopfdaten kommen über `window.HotLZ_setHead(yaw, pitch, roll)`; in der Android-App nimmt `HeadTracking.push(...)` sie vom Brillen-SDK entgegen.
- **Gyro-Steuerung** (Handy neigen) als Pilot, zusätzlich zu den Touch-Sticks: Einstellungen → Gyro, Empfindlichkeit einstellbar, Knopf GYRO 0 richtet neu aus.
- **Tastenbelegung** (Tastatur/Maus) frei änderbar: Einstellungen → Tastenbelegung.
- **Sprache** Deutsch oder Englisch (Einstellungen → Sprache / Language).
- **Kameraabstand** in der Außenansicht: Mausrad oder + / −, Controller R3 (als Pilot), Touch ABSTAND.
- Alle modernen Hubschrauber erreichen mindestens **120 Knoten**, der Apache etwa 145.

### Auftragsarten

| Auftrag | Beschreibung |
| --- | --- |
| **MEDEVAC** | Verwundete (liegend auf Tragen und gehfähig) aus einer LZ zum Lazarett fliegen |
| **Truppentransport** | X Soldaten von Punkt A nach Punkt B (FOB → LZ, LZ → FOB oder LZ → LZ) |
| **CSAR** | Ein Flugzeug/Hubschrauber (F-4, A-1, O-1, UH-1) wurde abgeschossen. Suchgebiet anfliegen, Rauchsäule des Wracks finden, Besatzung bergen |
| **Spezialkräfte – Infiltration** | Kommandotrupp verdeckt an einem abgelegenen Absetzpunkt absetzen (kein Rauch) |
| **Spezialkräfte – Exfiltration** | Entdecktes Team herausholen, der Feind rückt auf den Aufnahmepunkt vor |
| **Nachschub** | Kisten mit Munition und Wasser von der FOB zu einem Außenposten fliegen |
| **VIP-Transport** | Gouverneur oder General mit Begleitschutz – sanft landen, Bonus ohne Schaden |
| **Aufklärung** | Drei Punkte tief überfliegen und Feindbewegungen melden |
| **Luftnahunterstützung** | (Apache) eingeschlossene Truppe freikämpfen |

Alle Einsatzorte liegen mindestens 3 km von der FOB entfernt – der Treibstoff will eingeteilt werden.

### Kampagnen

Im Hauptmenü **KAMPAGNE**: Jede Karte erzählt in fünf zusammenhängenden Aufträgen eine eigene Geschichte rund um zwei
feste Orte. Je Auftrag gibt es bis zu drei Sterne (erfüllt, ohne Schaden, unter der Zeitvorgabe). Ab zwei Sternen hilft
die gute Vorarbeit beim nächsten Teil: +150 Punkte, dazu sind Feindstellungen von Anfang an markiert. Ein gescheiterter
Teil wird wiederholt, geschaffte Teile lassen sich noch einmal fliegen. Der Fortschritt wird lokal gespeichert; im
Mehrspieler führt ihn der Host. Texte und Ablauf stehen in `web/js/campaign.js`.

### Einsatz fortsetzen

Im Einzelspieler wird der laufende Auftrag alle fünf Sekunden und beim Wechsel in den Hintergrund lokal gesichert.
Beendet das System die App (oder wird die Seite neu geladen), steht im Hauptmenü ganz oben **EINSATZ FORTSETZEN** – bei
Bedarf mit Kartenwechsel. Hubschrauber, Passagiere, Außenlast, Gegner, Brandfronten und Konvoi stehen wieder wie zuvor.
Aufträge als Infanterie beginnen dabei wieder beim Briefing; nach einem Absturz gibt es nichts fortzusetzen.

### Flugschule, Bestwerte und Abzeichen

Im Hauptmenü **FLUGSCHULE**: vier Übungen mit Fluglehrer und Bewertung – Präzisions-Schwebeflug über
Markierungskegeln, Hanglandung (6–13°), Außenlast und Autorotation. **BESTWERTE & ABZEICHEN** zeigt Bestwert und
Bestzeit je Auftragsart, Serien und 18 Abzeichen mit Fortschritt (gilt in jedem Modus).

### Wetter mit Folgen und Anlassverfahren

Bei Wind treffen in Bodennähe plötzliche Böen den Hubschrauber. Bei Gewitter ziehen Gewitterzellen übers Gebiet
(dunkle Wolke mit Regenvorhang, auf der Karte rot) – darin Sturmböen, Fallwinde und Blitzeinschläge. In Norwegen
setzt der Rotor im Schnee in der Höhe Eis an und verliert Leistung; tiefer fliegen taut ihn ab.
Optional (Einstellungen → Anlassverfahren) steht der Hubschrauber kalt auf dem Pad und wird per Checkliste
über eine Schalterleiste im Bild von oben nach unten hochgefahren (Batterie, Kraftstoffpumpe, Starter, Gas,
Warnleuchten, Startfreigabe) – antippen/klicken oder Ⓐ / Enter, jederzeit überspringbar.

### Nachtflug

Im Hauptmenü **ZEIT: NACHT** wählen (im Mehrspieler gibt der Host die Tageszeit vor). Nachts gibt es nur Mond und
Sterne; das **Nachtsichtgerät** schaltet man mit **N** (Controller: linken Stick drücken, zu Fuß Steuerkreuz oben;
Touch NVG). Landezonen werden mit Blitzlichtern markiert, der Landescheinwerfer geht unter 60 m automatisch an
(mit Nachtsichtgerät aus). Der Feind trifft nachts schlechter.

### Treibstoff, Schaden, Munition

Die **Tankanzeige** links zeigt Füllstand und geschätzte Restflugzeit. Unter 25 % erscheint eine Warnung, bei
„BINGO FUEL“ reicht der Sprit gerade noch zurück zur FOB. Auf Pad **POL** (gelber Rand, neben dem Tankwagen)
wird getankt, repariert und Munition aufgefüllt. Bei leerem Tank fällt das Triebwerk aus – Autorotation!

**Hindernisse:** Berührt der Rotor eine Baumkrone, ein Gebäude oder eine Stromleitung, stürzt die Maschine sofort ab.

**Beschuss:** Feinde treffen nicht oft, aber jeder Treffer kostet spürbar Struktur. Bei Struktur 0 stürzt die
Maschine entweder ab oder ist kampfunfähig und muss notlanden (realistische Flugphysik: Autorotation, sonst
Notleistung – sie sinkt zwangsläufig).

### Notlandung und Personnel Recovery

Wer eine Notlandung überlebt, muss aussteigen (**Bail-out**): Alle Spieler an Bord kämpfen zu Fuß weiter, die
KI-Besatzung sichert das Wrack, und in Feindgebiet rückt ein feindlicher Trupp auf die Absturzstelle vor. Mit
**G** (Controller Ⓧ, Touch ABHOLUNG) fordern Sie Abholung an – damit beginnt eine **Personnel-Recovery-Mission**:
Ein freier Hubschrauber (KI) landet auf einer freien Fläche neben dem Wrack; sind alle Hubschrauber von Spielern
geflogen, bekommen deren Piloten den Rettungsauftrag mit Wegpunkt. Sind alle Überlebenden an Bord und landet die
Maschine in der FOB, ist die Rettung geschafft (+750 Punkte) – im Einzelspiel übernehmen Sie die Rettungsmaschine.
Notlandungen bis ca. 300 m vor der FOB reparieren die Techniker direkt.

**Technische Störungen** treten zufällig auf (im Mittel etwa alle 40 Flugminuten, abschaltbar in den Einstellungen):
Triebwerksausfall (sofort), Getriebe-Chip-Warnung (ca. 90 s bis zum Ausfall) oder Triebwerksbrand (unter einer
Minute bis zur Explosion). Jede Störung zwingt zur Landung – außerhalb der FOB folgt eine Personnel Recovery.

## Steuerung

| | Tastatur / Maus | Switch-Controller | Touch |
| --- | --- | --- | --- |
| Vor / zurück (Zyklisch) | **Maus ↑/↓** oder W/S | Linker Stick ↕ | Rechter Daumen ↕ |
| Drehen (Pedale) | **Maus ←/→** oder Q/E | Rechter Stick ↔ | Linker Daumen ↔ |
| Seitlich neigen | A/D oder ←/→ | Linker Stick ↔ | Rechter Daumen ↔ |
| Kollektiv (steigen/sinken) | Leertaste/R · Shift/F antippen (Hebel bleibt stehen), V = Höhe halten | Rechter Stick ↕ oder ZR/ZL | Linker Daumen ↕ |
| Sitz Pilot / Schütze L / R | 1 / 2 / 3, Tab | L / R, Steuerkreuz | Taste SITZ |
| Besatzung / Platz wechseln | X | ⊖ | Taste CREW |
| Schütze: zielen / feuern | Maus / Linksklick (Rechtsklick Zoom) | Stick / ZR (ZL Zoom) | Wischen / FEUER |
| Kamera · Karte · Pause | C · M · Esc | Ⓨ · Ⓧ · ⊕ | Tasten am Rand |
| HUD: Markierungen im Gelände an/aus | U | Einstellungen | Taste HUD |
| Auftrag annehmen | Enter | Ⓐ | Antippen |

**Tastatur:** Das Kollektiv wirkt wie ein echter Hebel – Steigen/Sinken nur antippen, die Stellung bleibt (weiße Marke
neben der Steigrate). Beim Durchgang durch die Mitte rastet es auf „Höhe halten“ ein; **V** setzt es direkt auf die
Mitte. So bleiben die Finger frei für Vorwärts und Kurve – viele Tastaturen erkennen nur zwei oder drei Tasten
gleichzeitig. Abschaltbar in den Einstellungen. **Maussteuerung:** Der Knüppel bleibt dort stehen, wohin Sie die
Maus bewegt haben; die **mittlere Maustaste** zentriert ihn (Zurückfedern wahlweise in den Einstellungen).

Mit Controller oder Touch hilft eine **leichte Zielhilfe** (Einstellungen: Aus / Leicht / Stark): Über einem Feind
wird das Zielen gebremst, beim Zielen oder Feuern zieht das Visier sanft auf ihn. Mit der Maus ist sie aus.

Für die Maussteuerung einmal ins Bild klicken (Esc gibt die Maus wieder frei). Mit gedrückter rechter Maustaste
schwenkt die Kamera. Der **Flugassistent** hält bei losgelassenem Stick Höhe und Position und bremst die Sinkrate
kurz vor dem Aufsetzen.

**HUD aus:** Die Markierungen im Gelände (Landezone, FOB, andere Hubschrauber, Freund/Feind) verschwinden, die
Minikarte zeigt nur noch Gelände, FOB und die eigene Position. Kompass, Richtung und Entfernung bleiben. Die Landezone
ist ab etwa 1300 m am Rauch zu erkennen, nachts am Blitzlicht.

### Vibration

Treffer, harte Landungen, Blitzschlag und das Rütteln im Wirbelringstadium sind am Controller und am Handy spürbar.
Abschaltbar unter **EINSTELLUNGEN**.

## Ersatz- und Reserve-Hubschrauber

- Nach einem Absturz mit anschließender Rettung steht die verlorene Maschine wieder auf ihrem Pad in der FOB. Ist kein Spieler mehr an Bord, wird sie nach 15–30 s automatisch ersetzt.
- Die abgestellten Hubschrauber neben den Pads sind Reserve: zu Fuß hingehen und **E** (Controller Ⓐ, Touch EIN/AUS) drücken – Sie sind Pilot dieses Musters. Ihr bisheriges Muster wird dafür auf dem Abstellplatz geparkt. Getauscht wird eine abgestürzte oder frei in der FOB stehende Maschine.

## Infanterie

Über **„Als Infanterie beginnen“** im Hauptmenü oder **CREW → Aussteigen** (am Boden) spielen Sie einen Soldaten:

- **Einsteigen:** an einen gelandeten Hubschrauber herangehen und **E** (Controller Ⓐ, Touch EIN/AUS) drücken – Sie sitzen
  als Passagier in der Kabine. Über CREW lassen sich auch Pilot- oder Schützenplätze übernehmen.
- **Zum Einsatzort fliegen lassen:** Sitzt niemand am Steuer, fliegt der **KI-Pilot** den aktuellen Auftrag, nimmt die
  Truppe auf, bremst ab etwa 300 m vor der LZ ab und landet. Dort mit E aussteigen und mitkämpfen.
- **Ego-Perspektive:** In den Einstellungen („Ansicht zu Fuß“) oder mit **V** (Controller ↑, Touch ANSICHT) schaltet man zwischen Schulter- und Ego-Ansicht; mit Rechtsklick (ZL, Touch ZOOM)
  zielen Sie dann über **Kimme und Korn** der jeweiligen Waffe.
- **Abholung:** Mit **G** (Controller Ⓧ oder ↓, Touch ABHOLUNG) fliegt ein freier Hubschrauber zur nächsten Lichtung und holt Sie ab.
- **Waffen:** M16A1, M60, M79-Granatwerfer, Ithaca-37-Schrotflinte, M1911 (Tasten 1–5 / Mausrad, Controller L/R, Touch WAFFE).
  Rechte Maustaste (ZL, Touch ZOOM) zielt mit Zoom. In der FOB füllen sich Munition und Gesundheit wieder auf.

### Spezialkräfte-Einsätze (Start als Infanterie)

Wer mit **„Als Infanterie beginnen“** startet, führt ein kleines Spezialkräfte-Team (Sie + 4 Mann, KI) und bekommt nur
Infanterie-Einsätze – jeweils **vier zur Auswahl** im Briefing (Tasten **1–4** bzw. **◀ ▶**, oder antippen):

- **Aufträge:** Raid (Feindstellung ausheben), Zugriff auf eine Zielperson (festnehmen und mitnehmen), Waffenlager sprengen
  (2–3 s am Lager stehen, dann 25 s Abstand gewinnen), Geiselbefreiung.
- **Kennung:** Feinde tragen einen kleinen roten Marker, eigene Kräfte einen blauen.
- **Begleitschutz:** Bei Transportaufträgen fliegt ein KI-Kampfhubschrauber (Cobra/Apache/Tiger/Mi-24) mit.
- **Infiltration:** *Fallschirm* – Sprung aus ca. 330 m über der Absprungzone 0,5–0,85 km vor dem Objekt (Schirm öffnet automatisch, Leertaste früher, Steuern mit Laufen/Stick); *To the X* – der Hubschrauber setzt das Team direkt am Objekt ab; *Walk-in* – Absetzen 0,5–0,9 km abseits,
  dann Fußmarsch; *Kfz* – mit dem Fahrzeug der FOB bis zum Absitzpunkt, die letzten ~400 m zu Fuß.
- **Team:** folgt Ihnen in Formation, sitzt mit Ihnen auf und ab und bekämpft Feinde in Sichtweite.
- **Exfil:** Der Hubschrauber holt das Team an der LZ bzw. einem Exfil-Punkt ab (hinlaufen – das Team steigt automatisch ein),
  beim Kfz-Einsatz geht es mit dem Fahrzeug zurück zur FOB. Oft rückt danach eine feindliche Eingreiftruppe an.
- Fallen Sie, bricht das Team den Einsatz ab.
- **Mehrspieler:** In der Lobby **„Als Infanterie eröffnen“** wählen – alle starten zu Fuß in der FOB. Alle sehen Team, Zielperson/Geisel, Waffenlager und Sprengung sowie die Auswahl im Briefing. Mitspieler
  in der Kabine steigen mit dem Team an der LZ aus und an der Exfil wieder ein (in der Nähe des Hubschraubers).

| | Tastatur / Maus | Switch-Controller | Touch |
| --- | --- | --- | --- |
| Laufen / Sprinten | WASD / Shift | Linker Stick / L3 oder Stick ganz nach vorn | Linker Daumen (ganz außen: sprinten) |
| Zielen / Zoom | Maus / rechte Maustaste | Rechter Stick / ZL | Wischen oder FEUER ziehen / ZOOM |
| Feuern / Nachladen | Linksklick / R | ZR / Ⓨ | FEUER / LADEN |
| Ducken / Springen | C / Leertaste | Steuerkreuz → / – | DUCKEN |

**Gebäude als Deckung:** In Dörfern und neben manchen Landezonen stehen begehbare Häuser (nicht in Norwegen und im
Hochwasser-Einsatz). Durch die Tür hinein – Wände halten Kugeln auf und versperren dem Feind die Sicht, geduckt unter
dem Fenster ist man gedeckt, am Fenster oder in der Tür stehend nicht. Kisten im Raum dienen als zusätzliche Deckung.

## Mehrspieler im lokalen Netzwerk

Alle Geräte mit der **Android-App** im selben WLAN (Handys, Tablets, Android TV) können zusammen spielen:

1. Im Hauptmenü **Mehrspieler (LAN)** wählen und Namen eintragen.
2. Ein Gerät tippt **Spiel eröffnen** (optional mit zweitem Hubschrauber). Die anderen sehen das Spiel in der
   Liste und treten bei – auch mitten im Einsatz. Notfalls die IP-Adresse des Hosts eintragen.
3. **Zusammen spielen:** Mitspieler können auch als Infanterie mitfliegen oder am Boden kämpfen.
4. **Zusammen fliegen:** Einer ist Pilot, die anderen übernehmen die M60 links/rechts. Freie Plätze besetzt die KI
   (freier Pilotensitz = der KI-Pilot fliegt den Auftrag, sobald ein Mensch an Bord ist).
5. **Zwei Hubschrauber:** Beide Maschinen arbeiten am selben Auftrag – Verwundete können auf beide verteilt werden.
   Über **CREW** (Taste X, Controller ⊖) wechselt man den Platz; in den anderen Hubschrauber umsteigen geht, wenn
   beide nebeneinander (unter 150 m) gelandet sind.

Der Host berechnet Aufträge, Bodentruppen und Feinde; jeder Pilot berechnet die Flugphysik seines Hubschraubers
selbst. Gäste-WLANs mit „Client-Isolation“ verhindern die Verbindung. Browser können keine direkten
Netzwerkverbindungen aufbauen – zum Ausprobieren am PC das Spiel mit `?net=test` in zwei Tabs öffnen.

## Technik

- `web/` – das komplette Spiel (Three.js r169, lokal eingebunden, kein Build-Schritt nötig). Für Google 3D
  zusätzlich `3d-tiles-renderer` 0.4.28 (als ein Modul gebündelt, `web/js/lib/tiles3d.js`), Draco-Decoder und Leaflet 1.9.4.
  Lokal starten: `cd web && python3 -m http.server 8000` → http://localhost:8000
- `android/` – Android-Hülle (WebView, Vollbild, Querformat, Controller-Unterstützung) mit Update-Manager.
- `.github/workflows/build-deploy.yml` – baut bei jedem Push die APK, erzeugt `version.json`
  und veröffentlicht Spiel + APK auf GitHub Pages.

### Grafik

- `web/js/atmos.js`: Himmel, Dunst und Wolkenform – gemeinsame Funktionen und Werte für Himmel, Wasser, Wolken und Wolkenschatten
- `web/js/water.js`: Seegang aus einem Wellenspektrum (JONSWAP), Tiefenfarbe, Schaum, Sonnenglitzern
- `web/js/foliage.js`: Laub und Nadeln als Blattkarten, aus den Kronen der Baummodelle erzeugt
- `web/js/gfx.js`: Gelände-Relief, physikalisch basierter Lack und Glas, Fenster, Gras, Bodenbedeckung
- `web/js/postfx.js`: Nachbearbeitung – volumetrische Wolken, Bodennebel, Rotorkondensation, Spiegelungen im Bildraum, Umgebungsverdeckung, Lichtstrahlen, Überstrahlung, Linsenreflexe

Einstellung **Bildeffekte**: *Automatisch* richtet sich nach der Grafikqualität (Hoch: voll, Mittel und Handys: sparsam, Niedrig: aus) und schaltet bei dauerhaft unter 27 Bildern/s stufenweise zurück, zuletzt mit geringerer Auflösung. *Voll*, *Sparsam* und *Aus* legen die Stufe fest. In der 3D-Brillen-Ansicht wird ohne Nachbearbeitung gezeichnet. Höhen, Kollisionen und Mehrspieler sind von der Grafik unabhängig.

### Einmalige Einrichtung von GitHub Pages

*Settings → Pages → Build and deployment → Source: **GitHub Actions*** auswählen. Danach veröffentlicht jeder
Push auf den Standard-Branch automatisch die neue Version.

### Automatische Updates der Android-App

Die App lädt beim Start `version.json` von GitHub Pages. Ist der dort angegebene `versionCode`
(= GitHub-Actions-Laufnummer) größer als der installierte, bietet die App das Update an, lädt die APK herunter
und installiert sie über den Android-PackageInstaller. Beim ersten Update fragt Android einmalig nach der
Erlaubnis „Apps aus dieser Quelle installieren“; ab Android 12 laufen weitere Updates meist ohne Rückfrage.
Im Hauptmenü gibt es zusätzlich „Nach Updates suchen“.

**Signatur und Freigabe:** Der Signaturschlüssel liegt nicht im Repository, sondern nur als Secrets in der
geschützten GitHub-Umgebung `release` (siehe `android/keystore/README.md`). Bei jedem Push baut die CI nur eine
unsignierte Prüf-APK. Signiert und auf GitHub Pages veröffentlicht wird ausschließlich vom Standardbranch, und
erst nachdem der Eigentümer das Release in GitHub freigegeben hat (Actions → Lauf → „Review deployments“).
Der frühere, öffentlich bekannte Schlüssel wird nur noch für die Schlüsselrotation genutzt, damit installierte
Apps das Update ohne Neuinstallation annehmen.
