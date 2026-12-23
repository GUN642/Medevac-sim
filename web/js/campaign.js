// Kampagnen: je Karte fünf zusammenhängende Aufträge mit Geschichte. {0} und {1} sind zwei feste Orte der Karte,
// um die sich alles dreht. Ein gescheiterter Auftrag wird wiederholt; Fortschritt und Sterne werden lokal gespeichert.
// Mitspieler sehen Titel und Text über m.camp, den Fortschritt führt der Host.
import { T } from './theme.js';
import { addTexts } from './i18n.js';
import { dist2, rand } from './util.js';

const KEY = 'dustoff.campaign.v1';

// t: Auftragsart, o: Vorgaben für missions.generate (site: Orte in Reihenfolge 'A'/'B', v: Variante, sling: Last, hot, hotAt, fronts)
const CAMPAIGNS = {
  vietnam: {
    name: ['Vor dem Monsun', 'Before the monsoon'],
    intro: ['Ein Vorposten entsteht, bevor der Regen kommt – und muss am Ende geräumt werden.', 'An outpost is built before the rains come – and has to be evacuated in the end.'],
    unit: 'Bravo 6, 2/7. Kavallerie',
    m: [
      { t: 'transport', o: { v: 0, site: 'A', hot: false }, title: ['Der erste Zug', 'The first platoon'],
        say: ['Bravo 6 hier. In vier Wochen kommt der Regen, bis dahin muss {0} stehen. Bringen Sie den ersten Zug hoch – wir fangen mit nichts als Spaten an.', 'Bravo 6 here. The rains come in four weeks and {0} has to stand by then. Bring the first platoon up – we start with nothing but shovels.'],
        end: ['Bravo 6: Die Männer graben. Morgen brauchen wir etwas Größeres als Spaten.', 'Bravo 6: The men are digging in. Tomorrow we need something bigger than shovels.'] },
      { t: 'sling', o: { site: 'A', sling: 'howitzer', hot: false }, title: ['Schweres Gepäck', 'Heavy luggage'],
        say: ['Bravo 6 hier. Die Stellung auf {0} ist fertig, das Geschütz fehlt noch. Auf der Straße kommt es nie an – hängen Sie es an den Haken.', 'Bravo 6 here. The position at {0} is ready, only the gun is missing. It will never make it by road – put it on the hook.'],
        end: ['Bravo 6: Das Rohr zeigt ins Tal. Aber unsere Posten sehen nachts Lichter dort unten.', 'Bravo 6: The barrel points into the valley. But our sentries see lights down there at night.'] },
      { t: 'recon', o: { hot: true }, title: ['Lichter im Tal', 'Lights in the valley'],
        say: ['Bravo 6 hier. Seit drei Nächten bewegt sich etwas um {0}. Fliegen Sie die drei Punkte ab und sagen Sie uns, was da auf uns zukommt.', 'Bravo 6 here. Something has been moving around {0} for three nights. Check the three points and tell us what is coming our way.'],
        end: ['Bravo 6: Mehr, als wir gehofft hatten. Wir verdoppeln die Wachen.', 'Bravo 6: More than we had hoped. We are doubling the guard.'] },
      { t: 'medevac', o: { site: 'A', hot: true }, title: ['Die Nacht von {0}', 'The night of {0}'],
        say: ['Bravo 6! Sie sind durch den Draht gekommen, wir haben sie zurückgeworfen – aber wir haben Verwundete, und der Rand der LZ liegt noch unter Feuer. Kommen Sie schnell!', 'Bravo 6! They got through the wire and we threw them back – but we have wounded, and the edge of the LZ is still under fire. Come fast!'],
        end: ['Bravo 6: Alle leben. Und jetzt fängt es an zu regnen.', 'Bravo 6: Everyone is alive. And now it starts to rain.'] },
      { t: 'transport', o: { v: 1, site: 'A', hot: true, hotAt: 'from' }, title: ['Der letzte Zug', 'The last platoon'],
        say: ['Bravo 6 hier. Der Regen hat die Stellung unterspült, {0} wird aufgegeben. Der letzte Zug wartet auf Sie – und die anderen wissen das auch.', 'Bravo 6 here. The rain has washed out the position, {0} is being abandoned. The last platoon is waiting for you – and the other side knows it.'],
        end: ['Bravo 6: Keiner ist zurückgeblieben. Sie haben uns hingebracht und Sie haben uns geholt. Danke.', 'Bravo 6: Nobody was left behind. You took us there and you brought us back. Thank you.'] },
    ],
  },
  afghanistan: {
    name: ['Eine Schule für {0}', 'A school for {0}'],
    intro: ['Ein Dorf will eine Schule. Nicht alle wollen, dass sie aufmacht.', 'A village wants a school. Not everyone wants it to open.'],
    unit: 'Falke 2, Ausbildungs- und Schutzbataillon', village: true,
    m: [
      { t: 'vip', o: { site: 'A', vip: 0, hot: false }, title: ['Tee mit den Ältesten', 'Tea with the elders'],
        say: ['Falke 2 hier. Der Gouverneur will mit den Ältesten bei {0} über eine Schule sprechen. Ohne ihn kein Wort, ohne Wort keine Schule. Bringen Sie ihn hin.', 'Falke 2 here. The governor wants to talk to the elders near {0} about a school. No governor, no word; no word, no school. Take him there.'],
        end: ['Falke 2: Drei Stunden Tee, aber sie haben ja gesagt.', 'Falke 2: Three hours of tea, but they said yes.'] },
      { t: 'sling', o: { site: 'A', sling: 'net', hot: false }, title: ['Balken und Fenster', 'Beams and windows'],
        say: ['Falke 2 hier. Die Mauern stehen, jetzt fehlen Dachbalken, Fenster und Bänke. Die Straße nach {0} ist vermint – das Baumaterial hängt an Ihrem Haken.', 'Falke 2 here. The walls are up, now we need roof beams, windows and benches. The road to {0} is mined – the building material goes on your hook.'],
        end: ['Falke 2: Das Dach kommt diese Woche drauf. Jemand hat nachts einen Drohbrief an die Tür genagelt.', 'Falke 2: The roof goes on this week. Someone nailed a threatening letter to the door at night.'] },
      { t: 'recon', o: { hot: true }, title: ['Wer schreibt nachts Briefe?', 'Who writes letters at night?'],
        say: ['Falke 2 hier. Wir wollen wissen, woher die Drohungen kommen. Klären Sie die drei Punkte rund um {0} auf, bevor die Kinder einziehen.', 'Falke 2 here. We want to know where the threats come from. Scout the three points around {0} before the children move in.'],
        end: ['Falke 2: Wir wissen jetzt, wo die Raketen liegen. Darum kümmert sich ein anderes Team.', 'Falke 2: Now we know where the rockets are. Another team will take care of that.'] },
      { t: 'insert', o: { site: 'B', hot: false }, title: ['Leise bei {1}', 'Quietly at {1}'],
        say: ['TOC hier. Ein Kommandotrupp soll das Raketenversteck bei {1} ausheben. Setzen Sie ihn ab und verschwinden Sie, ohne dass jemand aufschaut.', 'TOC here. A special operations team is to clear the rocket cache near {1}. Drop them off and leave before anyone looks up.'],
        end: ['TOC: Das Versteck ist leer geräumt. Fast leer – eine Rakete fehlt.', 'TOC: The cache has been cleared. Almost – one rocket is missing.'] },
      { t: 'medevac', o: { site: 'A', hot: true }, title: ['Erster Schultag', 'First day of school'],
        say: ['Falke 2! Einschlag neben der Schule, Schützen am Ortsrand von {0}! Die Kinder sind im Keller und unverletzt, aber wir haben Verwundete. Kommen Sie, sofort!', 'Falke 2! Impact next to the school, shooters at the edge of {0}! The children are in the cellar and unharmed, but we have wounded. Come at once!'],
        end: ['Falke 2: Alle durchgekommen. Und morgen um acht ist wieder Unterricht, sagt die Lehrerin.', 'Falke 2: Everyone made it. And classes start again at eight tomorrow, says the teacher.'] },
    ],
  },
  mali: {
    name: ['Wasser für {0}', 'Water for {0}'],
    intro: ['Der Brunnen ist trocken, das nächste Wasser liegt hinter der Wüste.', 'The well is dry and the nearest water lies beyond the desert.'],
    unit: 'Pioniere Gao, Bautrupp 2', village: true,
    m: [
      { t: 'recon', o: { hot: false }, title: ['Der Weg durch den Sand', 'The way through the sand'],
        say: ['Bautrupp 2 hier. In {0} ist der Brunnen trocken. Bevor unser Konvoi mit dem Bohrgerät losfährt, müssen wir wissen, wie es entlang der Strecke aussieht.', 'Construction team 2 here. The well in {0} has run dry. Before our convoy leaves with the drilling rig, we need to know what the route looks like.'],
        end: ['Bautrupp 2: Die Piste ist befahrbar. Morgen früh rollen wir.', 'Construction team 2: The track is passable. We roll tomorrow morning.'] },
      { t: 'convoy', o: { site: 'A' }, title: ['Das Bohrgerät', 'The drilling rig'],
        say: ['Bautrupp 2 hier. Das Bohrgerät ist verladen, Ziel ist {0}. Ohne Sie über uns fahren wir nicht los.', 'Construction team 2 here. The rig is loaded, destination {0}. We are not leaving without you above us.'],
        end: ['Bautrupp 2: Wir bohren. Aber vor Wasser kommt erst mal Fels.', 'Construction team 2: We are drilling. But before water there is rock.'] },
      { t: 'sling', o: { site: 'A', sling: 'water', hot: false }, title: ['Bis der Brunnen läuft', 'Until the well runs'],
        say: ['Bautrupp 2 hier. Wir sind bei achtzig Metern und immer noch im Fels. Bis dahin braucht {0} Wasser – zwei Tanks stehen auf dem Pad.', 'Construction team 2 here. We are at eighty metres and still in rock. Until then {0} needs water – two tanks are on the pad.'],
        end: ['Bautrupp 2: Die Leute standen Schlange, die Kinder zuerst. Danke.', 'Construction team 2: People queued up, children first. Thank you.'] },
      { t: 'search', o: { hot: false }, title: ['Verloren im Staub', 'Lost in the dust'],
        say: ['Bautrupp 2 hier. Zwei von uns wollten Ersatzteile holen und sind im Staubsturm von der Piste abgekommen. Funk ist tot. Bitte suchen Sie!', 'Construction team 2 here. Our people went for spare parts and left the track in the dust storm. Their radio is dead. Please search!'],
        end: ['Bautrupp 2: Ihr habt sie! Und sie hatten den Bohrkopf noch dabei.', 'Construction team 2: You found them! And they still had the drill head with them.'] },
      { t: 'medevac', o: { site: 'A', hot: true }, title: ['Nasser Sand', 'Wet sand'],
        say: ['Bautrupp 2! Wir sind auf Wasser gestoßen – und eine Stunde später kam der Überfall. Verwundete in {0}, der Feind sitzt noch an der Piste!', 'Construction team 2! We struck water – and an hour later came the raid. Wounded in {0}, the enemy is still at the track!'],
        end: ['Bautrupp 2: Alle versorgt. Und der Brunnen? Der läuft.', 'Construction team 2: Everyone is being treated. And the well? It runs.'] },
    ],
  },
  ukraine: {
    name: ['Die letzte Straße', 'The last road'],
    intro: ['Eine Kompanie hält eine Stellung, zu der bald keine Straße mehr führt.', 'A company holds a position that will soon have no road left.'],
    unit: 'Kompanie Jastrub',
    m: [
      { t: 'resupply', o: { site: 'A', hot: false }, title: ['Brot und Batterien', 'Bread and batteries'],
        say: ['Jastrub hier. Die Straße nach {0} liegt unter Beschuss, die Lastwagen kommen nicht mehr durch. Bringen Sie, was in die Kabine passt – tief und schnell.', 'Jastrub here. The road to {0} is under fire and the trucks cannot get through any more. Bring whatever fits in the cabin – low and fast.'],
        end: ['Jastrub: Warmes Brot. Sie wissen nicht, was das hier wert ist.', 'Jastrub: Warm bread. You have no idea what that is worth out here.'] },
      { t: 'medevac', o: { site: 'A', hot: true }, title: ['Vierzig Minuten', 'Forty minutes'],
        say: ['Jastrub! Volltreffer im Graben, der Arzt gibt ihnen vierzig Minuten. Holen Sie die Verwundeten aus {0} – die Gegenseite ist nah!', 'Jastrub! Direct hit on the trench, the doctor gives them forty minutes. Get the wounded out of {0} – the other side is close!'],
        end: ['Jastrub: Der Arzt hat angerufen. Alle kommen durch.', 'Jastrub: The doctor called. They will all pull through.'] },
      { t: 'insert', o: { site: 'B', hot: false }, title: ['Ein Weg hinaus', 'A way out'],
        say: ['TOC hier. Wenn {0} fällt, braucht die Kompanie einen Weg hinaus. Ein Spähtrupp soll ihn bei {1} suchen. Setzen Sie ihn dort ab.', 'TOC here. If {0} falls, the company needs a way out. A scout team is to look for one near {1}. Drop them off there.'],
        end: ['TOC: Der Trupp meldet einen Hohlweg, der von keiner Seite einzusehen ist.', 'TOC: The team reports a sunken lane that cannot be seen from either side.'] },
      { t: 'exfil', o: { site: 'B', hot: true }, title: ['Entdeckt', 'Spotted'],
        say: ['TOC hier. Der Spähtrupp bei {1} ist aufgeflogen und wird verfolgt. Er hat die Karte mit dem Weg – holen Sie ihn raus!', 'TOC here. The scouts near {1} have been spotted and are being chased. They have the map with the way out – extract them!'],
        end: ['TOC: Die Karte ist da. Heute Nacht zieht Jastrub ab.', 'TOC: We have the map. Jastrub pulls out tonight.'] },
      { t: 'transport', o: { v: 1, site: 'A', hot: true, hotAt: 'from' }, title: ['Die Letzten von {0}', 'The last of {0}'],
        say: ['Jastrub hier. Die Kompanie ist durch den Hohlweg raus, nur die Nachhut hält noch {0}, damit es niemand merkt. Es hat jemand gemerkt. Kommen Sie!', 'Jastrub here. The company got out through the sunken lane, only the rearguard still holds {0} so that nobody notices. Somebody noticed. Come!'],
        end: ['Jastrub: Vollzählig. Hören Sie? Vollzählig.', 'Jastrub: All present. Do you hear me? All present.'] },
    ],
  },
  flood: {
    name: ['Die lange Nacht im Lindental', 'The long night in Lindental'],
    intro: ['Der Pegel steigt. Fünf Flüge bis zum Morgen.', 'The water is rising. Five flights until morning.'],
    unit: 'Rettungsleitstelle Lindental',
    m: [
      { t: 'recon', o: {}, title: ['Pegel steigend', 'Water rising'],
        say: ['Leitstelle Lindental. Die Pegelmesser sind ausgefallen, wir sind blind. Fliegen Sie die drei Punkte ab und sagen Sie uns, wie schlimm es ist.', 'Lindental control. The gauges have failed and we are blind. Fly over the three points and tell us how bad it is.'],
        end: ['Leitstelle: Schlimmer als gedacht. Der Deich ist die nächste Sorge.', 'Control: Worse than we thought. The dyke is the next worry.'] },
      { t: 'sling', o: { site: 'A', sling: 'bags' }, title: ['Sandsäcke', 'Sandbags'],
        say: ['Leitstelle Lindental. Der Deich bei {0} weicht auf, die Zufahrt steht unter Wasser. Die Helfer brauchen Sandsäcke – die Big Bags stehen auf dem Pad.', 'Lindental control. The dyke at {0} is softening and the access road is under water. The helpers need sandbags – the big bags are on the pad.'],
        end: ['Leitstelle: Der Deich hält. Aber weiter unten ist das Wasser schon in den Häusern.', 'Control: The dyke holds. But further down the water is already in the houses.'] },
      { t: 'winch', o: {}, title: ['Auf dem Dach', 'On the roof'],
        say: ['Leitstelle Lindental. Menschen auf einem Hausdach, das Wasser steht bis zur Traufe. Kein Boot kommt gegen die Strömung an. Sie sind die Einzigen, die hinkommen.', 'Lindental control. People on a rooftop, the water is up to the eaves. No boat can beat the current. You are the only ones who can get there.'],
        end: ['Leitstelle: Alle trocken und in Decken. Eine Nachbarin fehlt noch.', 'Control: Everyone is dry and wrapped in blankets. One neighbour is still missing.'] },
      { t: 'search', o: {}, title: ['Die Nachbarin', 'The neighbour'],
        say: ['Leitstelle Lindental. Sie ist losgelaufen, um nach ihren Pferden zu sehen, und nicht zurückgekommen. Suchen Sie das Gebiet ab, solange noch Licht ist.', 'Lindental control. She went out to look after her horses and has not come back. Search the area while there is still light.'],
        end: ['Leitstelle: Gefunden. Den Pferden geht es übrigens auch gut.', 'Control: Found. The horses are fine too, by the way.'] },
      { t: 'medevac', o: { site: 'A' }, title: ['Der Morgen danach', 'The morning after'],
        say: ['Leitstelle Lindental. Der Pegel fällt! Bei {0} sind noch Helfer, die die ganze Nacht am Deich standen – erschöpft und verletzt. Holen Sie sie nach Hause.', 'Lindental control. The water is falling! There are still helpers at {0} who stood on the dyke all night – exhausted and hurt. Bring them home.'],
        end: ['Leitstelle: Das war der Letzte. Gehen Sie schlafen. Das Tal sagt danke.', 'Control: That was the last one. Go and get some sleep. The valley says thank you.'] },
    ],
  },
  norway: {
    name: ['Funkstille auf {0}', 'Radio silence at {0}'],
    intro: ['Eine Messstation im Eis, ein Sturm und eine Übung, die ernst wird.', 'A weather station in the ice, a storm and an exercise that turns serious.'],
    unit: 'Gebirgspioniere 8',
    m: [
      { t: 'transport', o: { v: 0, site: 'A' }, title: ['Die Station', 'The station'],
        say: ['Gebirgspioniere 8. Für die Übung bauen wir bei {0} eine Funk- und Wetterstation auf. Bringen Sie unseren Trupp hoch, bevor das Wetter umschlägt.', 'Mountain engineers 8. For the exercise we are setting up a radio and weather station at {0}. Take our team up before the weather turns.'],
        end: ['Gebirgspioniere 8: Zelte stehen, Kaffee kocht. Jetzt fehlt nur noch Strom.', 'Mountain engineers 8: Tents are up, coffee is on. All we need now is power.'] },
      { t: 'sling', o: { site: 'A', sling: 'container' }, title: ['Strom fürs Eis', 'Power for the ice'],
        say: ['Gebirgspioniere 8. Das Aggregat für {0} wiegt mehr als wir alle zusammen. Bitte sanft absetzen – ein zweites gibt es nördlich von Trondheim nicht.', 'Mountain engineers 8. The generator for {0} weighs more than all of us together. Put it down gently – there is no second one north of Trondheim.'],
        end: ['Gebirgspioniere 8: Es brummt! Wir messen übrigens fallenden Luftdruck. Stark fallenden.', 'Mountain engineers 8: It hums! By the way, we are measuring falling pressure. Rapidly falling.'] },
      { t: 'ship', o: { v: 'med' }, title: ['Seegang', 'Rough seas'],
        say: ['Fregatte „Sachsen“. Der Sturm hat uns erwischt, Verletzte nach einem Brecher auf dem Vorschiff. Das Deck bewegt sich – kommen Sie trotzdem.', 'Frigate “Sachsen”. The storm caught us, we have injured after a breaker hit the foredeck. The deck is moving – please come anyway.'],
        end: ['Fregatte „Sachsen“: Danke. Wir hören die Station auf dem Berg nicht mehr – Sie?', 'Frigate “Sachsen”: Thank you. We can no longer hear the station on the mountain – can you?'] },
      { t: 'search', o: {}, title: ['Funkstille', 'Radio silence'],
        say: ['TOC hier. Seit einer Stunde kein Wort von {0}. Zwei Mann wollten zu Fuß ins Tal, um Meldung zu machen. Finden Sie sie, bevor es die Kälte tut.', 'TOC here. Not a word from {0} for an hour. Members of the team set out on foot for the valley to report. Find them before the cold does.'],
        end: ['TOC: Unterkühlt, aber sie reden. Der Sturm hat die Antenne geholt, der Rest sitzt noch oben.', 'TOC: Hypothermic, but talking. The storm took the antenna, the rest are still up there.'] },
      { t: 'medevac', o: { site: 'A' }, title: ['Runter vom Berg', 'Off the mountain'],
        say: ['TOC hier. Ende der Übung, das hier ist echt: Der Rest des Trupps sitzt bei {0} fest, einige mit Erfrierungen. Holen Sie sie runter.', 'TOC here. End of exercise, this is real: the rest of the team is stuck at {0}, some with frostbite. Bring them down.'],
        end: ['Gebirgspioniere 8: Alle unten. Das Aggregat brummt noch immer da oben – das holen wir im Frühling.', 'Mountain engineers 8: Everyone is down. The generator is still humming up there – we will fetch it in spring.'] },
    ],
  },
  sardinia: {
    name: ['Fünf Tage Mistral', 'Five days of mistral'],
    intro: ['Wenn der Wind aus Nordwest kommt, schläft hier niemand.', 'When the wind comes from the north-west, nobody sleeps here.'],
    unit: 'Corpo Forestale, Stazione Monti',
    m: [
      { t: 'recon', o: {}, title: ['Brandwache', 'Fire watch'],
        say: ['Stazione Monti. Vierzig Grad, seit acht Wochen kein Regen, und für morgen ist Mistral angesagt. Fliegen Sie die drei Punkte ab – jede Rauchfahne zählt.', 'Stazione Monti. Forty degrees, no rain for eight weeks, and a mistral is forecast for tomorrow. Fly over the three points – every wisp of smoke counts.'],
        end: ['Stazione Monti: Noch nichts. Aber es riecht schon nach Wind.', 'Stazione Monti: Nothing yet. But you can already smell the wind.'] },
      { t: 'fire', o: { fronts: 2 }, title: ['Der erste Funke', 'The first spark'],
        say: ['Stazione Monti. Da ist es. Zwei Fronten, der Wind schiebt sie auf die Dörfer zu. Der Behälter steht bereit – entscheiden Sie, wo zuerst.', 'Stazione Monti. Here it is. Two fronts, the wind is pushing them towards the villages. The bucket is ready – you decide where first.'],
        end: ['Stazione Monti: Aus. Aber die Glut sitzt im Boden, da müssen Leute mit Schaufeln hin.', 'Stazione Monti: Out. But the embers are in the ground, we need people with shovels there.'] },
      { t: 'transport', o: { v: 0, site: 'A' }, title: ['Glutnester', 'Embers'],
        say: ['Stazione Monti. Oberhalb von {0} glimmt es noch, und zu Fuß dauert der Aufstieg Stunden. Fliegen Sie die Löschmannschaft hin.', 'Stazione Monti. It is still smouldering above {0}, and the climb takes hours on foot. Fly the fire crew in.'],
        end: ['Stazione Monti: Die Mannschaft arbeitet sich vor. Sie haben Rucksäcke gefunden – da sind Wanderer unterwegs!', 'Stazione Monti: The crew is working its way forward. They found backpacks – there are hikers out there!'] },
      { t: 'search', o: {}, title: ['Zwei Rucksäcke', 'Two backpacks'],
        say: ['Stazione Monti. Die Rucksäcke gehören Wanderern, die seit gestern niemand gesehen hat. Suchen Sie das Gebiet ab, bevor der Wind wieder dreht.', 'Stazione Monti. The backpacks belong to hikers nobody has seen since yesterday. Search the area before the wind turns again.'],
        end: ['Stazione Monti: Gefunden! Und sie sagen, sie hätten Rauch gesehen. An drei Stellen.', 'Stazione Monti: Found! And they say they saw smoke. In three places.'] },
      { t: 'fire', o: { fronts: 3 }, title: ['Mistral', 'Mistral'],
        say: ['Stazione Monti. Drei Fronten auf einmal, so etwas habe ich in dreißig Jahren nicht gesehen. Wir können nicht überall sein – aber Sie sind schnell.', 'Stazione Monti. Three fronts at once, I have not seen anything like it in thirty years. We cannot be everywhere – but you are fast.'],
        end: ['Stazione Monti: Es ist vorbei. Heute Abend stellen sie in den Dörfern Stühle raus. Einer davon ist für Sie.', 'Stazione Monti: It is over. Tonight they are putting chairs out in the villages. One of them is for you.'] },
    ],
  },
  google3d: {
    name: ['Großübung Kranich', 'Exercise Crane'],
    intro: ['Fünf Übungslagen hintereinander – und bei der vierten ist es keine Übung mehr.', 'Five exercise scenarios in a row – and the fourth is no longer an exercise.'],
    unit: 'Übungsleitung Kranich',
    m: [
      { t: 'transport', o: { v: 0, site: 'A', hot: false }, title: ['Anfang mit Verspätung', 'A late start'],
        say: ['Übungsleitung Kranich. Der Bus mit unserer Mannschaft steht im Stau. Bringen Sie die Leute nach {0}, sonst beginnt die Übung ohne Übende.', 'Exercise control Crane. The bus with our crew is stuck in traffic. Take the people to {0}, or the exercise starts without participants.'],
        end: ['Übungsleitung: Vollzählig. Jetzt fehlt das Material.', 'Exercise control: All present. Now the equipment is missing.'] },
      { t: 'sling', o: { site: 'A', sling: 'net', hot: false }, title: ['Am langen Seil', 'On the long line'],
        say: ['Übungsleitung Kranich. Zelte, Funkgeräte und Verpflegung für {0} hängen Sie bitte an den Haken. Die Verpflegung zuerst, sagt die Mannschaft.', 'Exercise control Crane. Tents, radios and rations for {0} go on your hook, please. Rations first, says the crew.'],
        end: ['Übungsleitung: Alles heil angekommen, sogar die Eier.', 'Exercise control: Everything arrived in one piece, even the eggs.'] },
      { t: 'resupply', o: { site: 'B', hot: false }, title: ['Zweiter Posten', 'Second post'],
        say: ['Übungsleitung Kranich. Bei {1} steht unser zweiter Posten und hat nichts außer guter Laune. Bitte Nachschub hinbringen.', 'Exercise control Crane. Our second post is at {1} with nothing but good spirits. Please take supplies there.'],
        end: ['Übungsleitung: Danke. Moment – da kommt ein Anruf rein.', 'Exercise control: Thanks. Hold on – there is a call coming in.'] },
      { t: 'search', o: { hot: false }, title: ['Keine Übung', 'Not an exercise'],
        say: ['Übungsleitung Kranich. Ich wiederhole: keine Übung. In der Gegend wird jemand vermisst, und wir sind am nächsten dran. Bitte suchen Sie sofort.', 'Exercise control Crane. I repeat: this is not an exercise. Someone is missing in the area and we are the closest. Please start searching immediately.'],
        end: ['Übungsleitung: Gefunden und im Krankenhaus. Das zählt mehr als jede Übung.', 'Exercise control: Found and in hospital. That counts more than any exercise.'] },
      { t: 'medevac', o: { site: 'A', hot: false }, title: ['Der Kreis schließt sich', 'Full circle'],
        say: ['Übungsleitung Kranich. Beim Abbau in {0} ist ein Zelt umgestürzt, wir haben Verletzte. Sie kennen den Weg ja schon.', 'Exercise control Crane. A tent collapsed at {0} during teardown, we have injured. You already know the way.'],
        end: ['Übungsleitung: Alle versorgt. Übung Kranich beendet – bestanden, würde ich sagen.', 'Exercise control: Everyone is being treated. Exercise Crane is over – passed, I would say.'] },
    ],
  },
};

const fill = (s, st) => s.replace(/\{0\}/g, st.v || st.a || '').replace(/\{1\}/g, st.b || '');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export class Campaign {
  constructor(game) {
    this.g = game;
    this.all = {};
    try { this.all = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* privat */ }
    this.known = new Set();
  }

  // Kampagne der aktuellen Karte (die Karte steht erst nach dem Laden fest); Texte dabei einmalig für Englisch anmelden
  get def() {
    const D = CAMPAIGNS[T.id] || null;
    if (D && !this.known.has(T.id)) {
      this.known.add(T.id);
      const P = [D.name, D.intro];
      D.m.forEach((x, i) => P.push([`${i + 1} · ${x.title[0]}`, `${i + 1} · ${x.title[1]}`]));   // Menü
      for (const x of D.m) P.push(x.title, x.say, x.end, ['„' + x.say[0] + '“', '“' + x.say[1] + '”']);
      addTexts(P);
    }
    return D;
  }

  get st() { return this.all[T.id] || (this.all[T.id] = { done: 0, stars: [] }); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.all)); } catch (e) { /* privat */ } }
  get finished() { return this.st.done >= 5; }

  // Die beiden Orte der Geschichte: gut erreichbar, nicht zu weit auseinander. Bleiben für die ganze Kampagne gleich.
  places() {
    const st = this.st, w = this.g.world, find = (n) => w.sites.find((s) => s.name === n);
    let A = st.a && find(st.a), B = st.b && find(st.b);
    if (A && B) return { A, B };
    const d = (s) => dist2(s.x, s.z, w.fob.x, w.fob.z);
    const easy = w.sites.filter((s) => !s.hard);
    const pool = easy.length >= 2 ? easy : w.sites;
    // Geschichte um ein Dorf: Landezone in dessen Nähe
    const vil = (s) => (w.villages || []).map((v) => ({ v, d: dist2(v.x, v.z, s.x, s.z) })).sort((a, b) => a.d - b.d)[0];
    let cand = pool.filter((s) => d(s) > 1500 && d(s) < 3900);
    const byV = this.def.village && (w.villages || []).length;
    if (byV) cand = cand.sort((a, b) => vil(a).d - vil(b).d).slice(0, 4);
    A = A || (cand.length ? rand.pick(cand) : pool[0]);
    if (!A) return null;
    st.v = byV ? vil(A).v.name : undefined;
    const near = pool.filter((s) => s !== A).sort((a, b) => dist2(a.x, a.z, A.x, A.z) - dist2(b.x, b.z, A.x, A.z));
    B = B && B !== A ? B : near.length ? rand.pick(near.slice(0, 4)) : A;
    st.a = A.name; st.b = B.name;
    this.save();
    return { A, B };
  }

  // Vorgabe für Auftrag n (0–4)
  order(n) {
    const D = this.def && this.def.m[n], p = D && this.places();
    if (!p) return null;
    const sites = (D.o.site || '').split('').map((c) => p[c]).filter(Boolean);
    // gute Vorarbeit: Vorgänger mit mindestens zwei Sternen
    const adv = n > 0 && (this.st.stars[n - 1] || 0) >= 2;
    return { n, type: D.t, o: D.o, sites, info: { n, a: this.st.a, b: this.st.b, v: this.st.v, adv } };
  }

  title(n, st = this.st) { return fill(this.def.m[n].title[0], st); }
  get name() { return fill(this.def.name[0], this.st); }

  // Briefing ergänzen (auch bei Mitspielern, Daten aus m.camp)
  decorate(m, d) {
    const c = m.camp, x = this.def && this.def.m[c.n];
    if (!x) return d;
    d.title = `KAMPAGNE ${c.n + 1}/5 – ${fill(x.title[0], c)}`;
    d.rows.unshift(['Kampagne', fill(this.def.name[0], c)]);
    if (c.v && this.def.m[c.n].o.site === 'A') d.rows.push(['Ort', `${c.a} liegt bei ${c.v}`]);
    if (c.adv) d.rows.push(['Vorarbeit', m.hot && !T.peaceful ? 'Dank Ihrer Vorarbeit sind die Feindstellungen bekannt · +150 Punkte' : 'Gut vorbereitet dank des letzten Auftrags · +150 Punkte']);
    d.radio = '„' + fill(x.say[0], c) + '“';
    return d;
  }

  // Zeitvorgabe für den dritten Stern (s), beim Annehmen berechnet
  par(m) {
    const h = this.g.heli, P = m.points || [m.from, m.to];
    let d = 0, x = h.pos.x, z = h.pos.z;
    for (const p of P) { d += dist2(x, z, p.x, p.z); x = p.x; z = p.z; }
    const extra = { sling: 200, winch: 200, search: 330, fire: 780, convoy: 240, fastrope: 120 }[m.type] || 130;
    return Math.round(extra + d / (m.type === 'convoy' ? 9 : m.type === 'sling' ? 24 : 34));
  }

  // Auftrag erfüllt: Sterne, Fortschritt, nächster Teil. Liefert Zusatzzeilen fürs Ergebnis.
  onResult(r, m, info) {
    if (!m || !m.camp || !this.def) return [];
    const g = this.g, st = this.st, n = m.camp.n;
    let k = 1;
    if ((info.dmg ?? 99) < 1) k++;
    if (r.secs <= (m.par || 0)) k++;
    st.stars[n] = Math.max(st.stars[n] || 0, k);
    const last = n >= 4, first = last && st.done < 5;
    st.done = Math.max(st.done, n + 1);
    this.save();
    g.missions.campNext = last ? null : n + 1;
    const x = this.def.m[n];
    setTimeout(() => g.radio(fill(x.end[0], st), x.end[0].split(':')[0]), 2600);
    const lines = [['Kampagne', `Teil ${n + 1}/5 · ${stars(k)}`]];
    if (k < 3) lines.push(['Dritter Stern', `ohne Schaden und unter ${Math.floor((m.par || 0) / 60)}:${String((m.par || 0) % 60).padStart(2, '0')} min`]);
    if (last) { lines.push(['KAMPAGNE ABGESCHLOSSEN', this.name]); if (first) g.records.onCampaign(T.id); }
    return lines;
  }

  // Auswahlliste fürs Menü
  items(start) {
    const st = this.st;
    this.places();
    const cargo = this.g.helis.some((h) => h.spec.capacity > 0);
    const list = this.def.m.map((x, i) => {
      const done = i < st.done, open = i <= st.done && cargo;
      return {
        name: `${i + 1} · ${this.title(i)}`, on: i === st.done && cargo, off: !open, mark: done ? stars(st.stars[i] || 1) : open ? '' : '🔒',
        info: !cargo ? 'Nur mit Transporthubschrauber' : done ? 'Geschafft – noch einmal fliegen' : open ? (i ? 'Weiter mit der Geschichte' : 'Beginnen') : 'Erst den vorherigen Teil fliegen',
        pick: () => start(i),
      };
    });
    if (st.done >= 5) list.push({ name: 'Von vorn beginnen', info: 'Neue Orte, neue Sterne', pick: () => { this.all[T.id] = { done: 0, stars: [] }; this.places(); start(0); } });
    return list;
  }
}
