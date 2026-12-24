// Reine Spiellogik: Aus demselben Link entsteht auf jedem Handy dasselbe Spiel.
// Reihenfolge von PRESETS nie ändern, nur hinten anfügen (Links speichern den Index).
const PRESETS = [
  "Plätzchen & Festessen", "Geschenk, das keiner will", "Weihnachtslied oder -film", "Steht auf dem Weihnachtsmarkt",
  "Ausrede, um nicht abzuwaschen", "Hängt am Weihnachtsbaum", "Name für ein Rentier", "Steht auf dem Wunschzettel",
  "Das macht man im Schnee", "Passt in den Nikolausstiefel", "Grund für Streit an Heiligabend", "Beruf eines Wichtels",
  "Typisch Opa", "Typisch Oma", "Was Mama an Heiligabend sagt", "Was Papa beim Baumaufstellen sagt", "Geschenk für jemanden am Tisch", "Das passiert bei uns jedes Jahr",
  "Stadt", "Land", "Fluss oder See", "Name", "Tier", "Beruf"
];
const GROUPS = [["Weihnachtlich", 0, 12], ["Familie", 12, 18], ["Klassisch", 18, 24]];
const JOKERS = [
  ["Doppelte Punkte", "Alles in dieser Runde zählt doppelt. Das Handy rechnet das automatisch."],
  ["Goldene Kategorie", "Eine Kategorie zählt doppelt. Sie ist mit einem Stern markiert."],
  ["Halbe Zeit", "Die Kerze brennt doppelt so schnell."],
  ["Der Jüngste bestimmt", "Die jüngste Person sagt den Buchstaben an. Alle tippen ihn an."],
  ["Singen für Bonuspunkte", "Wer vor dem Auswerten eine Zeile aus einem Weihnachtslied singt, bekommt 10 Punkte extra."],
  ["Die Älteste entscheidet", "Ob eine Antwort zählt, entscheidet in dieser Runde die älteste Person."]
];
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DEFAULTS = {
  title: "Stadt, Land, Weihnacht", endText: "Frohe Weihnachten euch allen!", rounds: 6, secs: 120, perRound: 6,
  letters: "ABCDEFGHIJKLMNOPRSTUVWZ", points: [5, 10, 20], cats: PRESETS.slice(0, 12), jokers: [0, 1, 2, 3, 4, 5], ownJokers: [], people: []
};
const clamp = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
const text = (v, max) => String(v ?? "").trim().slice(0, max);
function clean(c) {
  const letters = [...ABC].filter(l => String(c.letters).includes(l)).join("") || DEFAULTS.letters;
  const cats = [...new Set((Array.isArray(c.cats) ? c.cats : []).map(x => text(x, 60)).filter(Boolean))].slice(0, 60);
  if (!cats.length) cats.push(...DEFAULTS.cats);
  const pts = Array.isArray(c.points) ? c.points : [];
  return {
    title: text(c.title, 50) || DEFAULTS.title, endText: text(c.endText, 200),
    letters, rounds: clamp(c.rounds, 1, Math.min(24, letters.length), 6), secs: clamp(c.secs, 20, 600, 120),
    cats, perRound: clamp(c.perRound, 1, Math.min(12, cats.length), 6),
    points: DEFAULTS.points.map((d, i) => clamp(pts[i], 1, 100, d)),
    jokers: (Array.isArray(c.jokers) ? c.jokers : []).filter(j => Number.isInteger(j) && JOKERS[j]),
    ownJokers: (Array.isArray(c.ownJokers) ? c.ownJokers : []).map(x => text(x, 120)).filter(Boolean).slice(0, 12),
    people: [...new Set((Array.isArray(c.people) ? c.people : []).map(x => text(x, 24)).filter(Boolean))].slice(0, 20),
    seed: (c.seed >>> 0)
  };
}
function encode(c) {
  c = clean(c);
  const a = [1, c.seed, c.title === DEFAULTS.title ? 0 : c.title, c.endText === DEFAULTS.endText ? 0 : c.endText, c.rounds, c.secs, c.perRound,
    [...ABC].reduce((m, l, i) => c.letters.includes(l) ? m + 2 ** i : m, 0), c.points,
    c.cats.map(x => PRESETS.includes(x) ? PRESETS.indexOf(x) : x), c.jokers, c.ownJokers];
  if (c.people.length) a.push(c.people);
  let s = ""; for (const b of new TextEncoder().encode(JSON.stringify(a))) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decode(str) {
  try {
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, x => x.charCodeAt(0))));
    if (!Array.isArray(a) || a[0] !== 1) return null;
    return clean({
      seed: a[1], title: a[2] || DEFAULTS.title, endText: a[3] === 0 ? DEFAULTS.endText : a[3], rounds: a[4], secs: a[5], perRound: a[6],
      letters: [...ABC].filter((l, i) => Math.floor(a[7] / 2 ** i) % 2).join(""), points: a[8],
      cats: a[9].map(x => typeof x === "number" ? PRESETS[x] : x), jokers: a[10], ownJokers: a[11], people: a[12]
    });
  } catch { return null; }
}
function rng(a) {
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function plan(c) {
  const r = rng(c.seed), shuffle = x => { x = [...x]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const letters = shuffle(c.letters);
  const pool = shuffle([...c.jokers, ...c.ownJokers]);
  const slots = shuffle(Array.from({ length: Math.max(0, c.rounds - 1) }, (_, i) => i + 1)).slice(0, pool.length ? Math.round(c.rounds / 3) : 0);
  let bag = [];
  return Array.from({ length: c.rounds }, (_, i) => {
    const cats = [];
    while (cats.length < c.perRound) {
      let k = bag.findIndex(x => !cats.includes(x));
      if (k < 0) { bag.push(...shuffle(c.cats)); k = bag.findIndex(x => !cats.includes(x)); }
      cats.push(bag.splice(k, 1)[0]);
    }
    const s = slots.indexOf(i), joker = s < 0 ? null : pool[s % pool.length];
    return { letter: letters[i], cats, joker, golden: joker === 1 ? Math.floor(r() * cats.length) : -1, secs: joker === 2 ? Math.round(c.secs / 2) : c.secs };
  });
}
function roundPoints(p, scores, bonus) {
  const sum = p.cats.reduce((t, _, i) => t + (scores[i] || 0) * (i === p.golden ? 2 : 1), 0);
  return sum * (p.joker === 0 ? 2 : 1) + (p.joker === 4 && bonus ? 10 : 0);
}
// Gleiche Antworten erkennen: Groß/Klein, Akzente, Satzzeichen und Artikel zählen nicht.
const norm = a => String(a || "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^\s*(der|die|das|ein|eine|einen|the)\s+/, "").replace(/[^\p{L}\p{N}]/gu, "");
function suggest(mine, others, points) {
  const m = norm(mine); if (!m) return 0; const o = others.map(norm).filter(Boolean);
  return o.includes(m) ? points[0] : o.length ? points[1] : points[2];
}
function ranking(rows) {
  const s = [...rows].sort((a, b) => b.p - a.p);
  return s.map(x => ({ ...x, rank: 1 + s.filter(y => y.p > x.p).length }));
}
// Teams aus der Rangliste: Erster mit Letztem, Zweiter mit Vorletztem. Bei ungerader Zahl kommt die mittlere Person
// zum innersten Paar. Nur bei drei Leuten spielt sie allein, sonst gäbe es keinen Gegner.
function pairTeams(ids) {
  const l = [...ids], t = []; while (l.length > 1) t.push([l.shift(), l.pop()]);
  if (l.length) t.length > 1 ? t.at(-1).push(l[0]) : t.push([l[0]]); return t;
}
if (typeof module !== "undefined") module.exports = { pairTeams, PRESETS, DEFAULTS, clean, encode, decode, plan, roundPoints, ranking, suggest };
