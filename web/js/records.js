// Persönliche Bestwerte und Abzeichen – gelten in jedem Modus (frei, Karriere, Mehrspieler) und werden lokal gespeichert.
import { T } from './theme.js';

const KEY = 'dustoff.records.v1';

export const TYPE_LABEL = {
  medevac: 'MEDEVAC', transport: 'Truppentransport', insert: 'Absetzen', exfil: 'Herausholen', csar: 'CSAR', resupply: 'Versorgung',
  sling: 'Außenlast', recon: 'Aufklärung', vip: 'VIP-Flug', auto: 'Autorotation', fastrope: 'Fast-Rope', search: 'Suche', boat: 'Bootsrettung',
  ship: 'Schiffslandung', winch: 'Windenrettung', fire: 'Löschflug', convoy: 'Konvoischutz', cas: 'Luftnahunterstützung', train: 'Flugschule',
};

// id, Name, Beschreibung, Bedingung (s = Stand, e = Ereignis), Fortschritt [ist, soll] (optional)
const BADGES = [
  ['first', 'Erster Auftrag', 'Einen Auftrag erfüllen', (s) => s.total >= 1],
  ['ten', 'Zehn Aufträge', '10 Aufträge erfüllen', (s) => s.total >= 10, (s) => [s.total, 10]],
  ['fifty', 'Veteran', '50 Aufträge erfüllen', (s) => s.total >= 50, (s) => [s.total, 50]],
  ['allround', 'Allrounder', '8 verschiedene Auftragsarten erfüllen', (s) => Object.keys(s.types).length >= 8, (s) => [Object.keys(s.types).length, 8]],
  ['maps', 'Weltenbummler', 'Auf 5 verschiedenen Karten einen Auftrag erfüllen', (s) => s.maps.length >= 5, (s) => [s.maps.length, 5]],
  ['streak5', 'Sichere Hand', '5 Aufträge in Folge ohne Absturz', (s) => s.bestStreak >= 5, (s) => [s.streak, 5]],
  ['streak15', 'Unverwüstlich', '15 Aufträge in Folge ohne Absturz', (s) => s.bestStreak >= 15, (s) => [s.streak, 15]],
  ['clean5', 'Kratzerfrei', '5 Aufträge in Folge ohne Schaden', (s) => s.bestClean >= 5, (s) => [s.clean, 5]],
  ['fast', 'Blitzeinsatz', 'Einen Auftrag in unter 3 Minuten erfüllen', (s, e) => e && e.secs > 0 && e.secs < 180],
  ['big', 'Glanzleistung', 'Über 2000 Punkte in einem Auftrag', (s) => s.bestScore >= 2000],
  ['hot', 'Feuertaufe', '5 Aufträge mit heißer LZ', (s) => s.hot >= 5, (s) => [s.hot, 5]],
  ['fire', 'Feuerwehrflieger', '5 Löschflüge erfüllen', (s) => (s.types.fire?.n || 0) >= 5, (s) => [s.types.fire?.n || 0, 5]],
  ['night', 'Nachtflieger', '3 Aufträge bei Nacht', (s) => s.night >= 3, (s) => [s.night, 3]],
  ['weather', 'Schlechtwetterpilot', 'Auftrag bei Gewitter, Schnee, Vereisung oder Nebel', (s, e) => e && e.badWeather],
  ['hours', 'Vielflieger', '5 Stunden Flugzeit', (s, e, g) => (g.stats.flightTime || 0) >= 5 * 3600, (s, e, g) => [Math.floor((g.stats.flightTime || 0) / 3600), 5]],
  ['camp', 'Kampagnenpilot', 'Eine Kampagne abschließen', (s) => (s.camps || []).length >= 1],
  ['camp5', 'Chronist', 'Die Kampagnen von 5 Karten abschließen', (s) => (s.camps || []).length >= 5, (s) => [(s.camps || []).length, 5]],
  ['school', 'Fluglehrer-Lob', 'Alle Übungen der Flugschule bestehen', (s) => (s.school || []).length >= 4, (s) => [(s.school || []).length, 4]],
];

export class Records {
  constructor(game) {
    this.g = game;
    this.s = { total: 0, types: {}, maps: [], streak: 0, bestStreak: 0, clean: 0, bestClean: 0, bestScore: 0, hot: 0, night: 0, badges: [], school: [] };
    try { Object.assign(this.s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* privat */ }
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (e) { /* privat */ } }

  // Auftrag erfüllt: Bestwerte prüfen, Abzeichen vergeben. Liefert Zusatzzeilen fürs Ergebnis.
  onResult(r, info = {}) {
    const s = this.s, lines = [], type = r.type;
    if (!type || r.failed) return lines;
    s.total++;
    const t = s.types[type] || (s.types[type] = { n: 0, best: 0, fast: 0 });
    t.n++;
    if (t.n > 1 && r.score > t.best) lines.push(['NEUER BESTWERT', `${TYPE_LABEL[type] || type}: ${r.score} Punkte (bisher ${t.best})`]);
    if (r.score > t.best) t.best = r.score;
    if (r.secs > 0 && !r.school) {
      if (t.fast && r.secs < t.fast) lines.push(['NEUE BESTZEIT', `${fmt(r.secs)} (bisher ${fmt(t.fast)})`]);
      if (!t.fast || r.secs < t.fast) t.fast = r.secs;
    }
    if (r.score > s.bestScore) s.bestScore = r.score;
    if (!s.maps.includes(T.id)) s.maps.push(T.id);
    s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak);
    if (info.dmg != null && info.dmg < 1) { s.clean++; s.bestClean = Math.max(s.bestClean, s.clean); } else if (info.dmg != null) s.clean = 0;
    if (r.hot) s.hot++;
    if (info.night) s.night++;
    if (r.school && r.passed && !s.school.includes(r.school)) s.school.push(r.school);
    lines.push(...this.check({ secs: r.school ? 0 : r.secs, badWeather: info.badWeather }));
    this.save();
    return lines;
  }

  // vor onResult() aufgerufen: das Abzeichen erscheint im selben Ergebnis
  onCampaign(id) { const c = this.s.camps || (this.s.camps = []); if (!c.includes(id)) c.push(id); this.save(); }

  onCrash() { this.s.streak = 0; this.s.clean = 0; this.save(); }

  check(ev) {
    const out = [];
    for (const [id, name, , ok] of BADGES) {
      if (this.s.badges.includes(id) || !ok(this.s, ev, this.g)) continue;
      this.s.badges.push(id);
      out.push(['ABZEICHEN', name]);
    }
    return out;
  }

  // Übersicht fürs Menü
  render(el) {
    const s = this.s, g = this.g;
    const rows = Object.entries(s.types).sort((a, b) => b[1].n - a[1].n)
      .map(([k, v]) => `<tr><th>${TYPE_LABEL[k] || k}</th><td>${v.n}×</td><td>${v.best}</td><td>${v.fast ? fmt(v.fast) : '–'}</td></tr>`).join('');
    const ft = g.stats.flightTime || 0;
    let h = `<div class="rec-sum"><span>${s.total} Aufträge erfüllt</span> · <span>Höchstwert ${s.bestScore} Punkte</span> · <span>beste Serie ${s.bestStreak} ohne Absturz</span> · <span>Flugzeit ${Math.floor(ft / 3600)} h ${Math.floor(ft / 60) % 60} min</span></div>`;
    h += rows ? `<table class="rec-table"><tr><th>Auftrag</th><th>Erfüllt</th><th>Bestwert</th><th>Bestzeit</th></tr>${rows}</table>` : '<p>Noch keine Aufträge erfüllt.</p>';
    h += `<h3>Abzeichen (${s.badges.length}/${BADGES.length})</h3><div class="badges">`;
    for (const [id, name, desc, , prog] of BADGES) {
      const got = s.badges.includes(id), p = !got && prog ? prog(s, null, g) : null;
      h += `<div class="badge${got ? ' got' : ''}"><b>${got ? '🏅' : '🔒'} <span>${name}</span></b><span>${desc}</span>${p ? ` <i>(${Math.min(p[0], p[1])}/${p[1]})</i>` : ''}</div>`;
    }
    el.innerHTML = h + '</div>';
  }
}

function fmt(sec) { sec = Math.round(sec); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} min`; }
