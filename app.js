"use strict";
(() => {
const app = document.getElementById("app");
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("slw-" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("slw-" + k, JSON.stringify(v)); } catch { /* privater Modus: Spiel läuft ohne Speichern */ } }
};
// Alle Texte aus Links laufen über Textknoten, nie über innerHTML.
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v; else if (k === "value") e.value = v; else if (k === "checked") e.checked = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
const btn = (cls, label, onclick, more) => h("button", { type: "button", class: cls, onclick, ...more }, label);
// Nur bei echter Änderung schreiben: Safari verschluckt sonst einen Tipp, der gerade auf dem Knopf liegt.
const put = (e, t) => { if (e.textContent !== String(t)) e.textContent = t; };
let live = null, net = null, peers = {}, golden = false, wantSetup = false, timer = 0, code = "", cfg = null, rounds = [], g = null;
const scene = n => { document.body.dataset.scene = n; };
// Nur feste, eigene Grafiken. Eingesetzt werden ausschließlich Zahlen und feste Farben.
function art(markup) { const t = document.createElement("template"); t.innerHTML = markup.trim(); return t.content.firstChild; }
const ICON = { menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18" };
const iconBtn = (k, label, fn) => btn("icon", art(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`), fn, { "aria-label": label });
function doorArt(n) {
  let w = "";
  for (let i = 0; i < 30; i++) w += `<ellipse cx="0" cy="-45" rx="15" ry="7" fill="${["#1d6a50", "#2f8a68", "#15503d"][i % 3]}" transform="rotate(${i * 12}) rotate(${i % 2 ? 34 : -30} 0 -45)"/>`;
  for (let i = 0; i < 9; i++) w += `<circle cx="0" cy="${i % 2 ? -41 : -50}" r="4.500" fill="${i % 3 ? "#ff6b57" : "#ffd06a"}" transform="rotate(${i * 40 + 12})"/>`;
  return art(`<svg viewBox="0 0 240 320" aria-hidden="true"><path d="M0 320V122a120 122 0 01240 0v198z" fill="#b92c26"/><path d="M60 24v296M120 0v320M180 24v296" stroke="#8c1d1a" stroke-width="4"/><path d="M7 313V122a113 115 0 01226 0v191z" fill="none" stroke="#e25b4e" stroke-width="5"/><path d="M0 246h78l12 9-12 9H0zM0 66l70 0 10 8-10 8H8z" fill="#33201f"/><g transform="translate(120 142)"><circle r="39" fill="#fff9ed"/>${w}<path d="M0 46q-30-19-31 3t31-3q30-19 31 3T0 46l-13 34 13-9 13 9z" fill="#ffd06a"/><circle cy="46" r="7" fill="#c98a1c"/></g><text x="120" y="${n > 9 ? 156 : 158}" text-anchor="middle" font-family="Young,Georgia,serif" font-size="${n > 9 ? 40 : 46}" fill="#8c1d1a">${+n}</text><circle cx="211" cy="222" r="11" fill="#ffd06a"/><circle cx="208" cy="219" r="4" fill="#fff3cf"/></svg>`);
}
const capArt = () => art(`<svg class="cap" viewBox="0 0 300 180" aria-hidden="true"><path d="M4 168C2 60 66 8 150 8s148 52 146 160c-8 14-24 13-30-1C264 92 214 50 150 50S36 92 34 167c-6 14-22 15-30 1z" fill="#f4f7ff"/><path d="M34 167C36 92 86 50 150 50s114 42 116 117c-14-68-60-103-116-103S48 99 34 167z" fill="#b9c6ea"/></svg>`);
const doorBox = (leaf, letter) => h("div", { class: "doorwrap" }, h("div", { class: "frame" }), h("div", { class: "hole", "aria-hidden": "true" }, h("span", null, letter || "")), leaf, capArt());
const COLORS = ["#c8322b", "#1d6a50", "#d08a1c", "#5a4bb0", "#1c78a8", "#b04482", "#6b7a2a", "#8a4b2c"];
const sledArt = i => art(`<svg viewBox="0 0 66 46" aria-hidden="true"><path d="M4 40h50q9 0 8-11" fill="none" stroke="#33201f" stroke-width="3.500" stroke-linecap="round"/><path d="M15 32v8M45 32v8" stroke="#33201f" stroke-width="3"/><path d="M5 18q2 14 12 15h32q8-1 8-13-7 6-16 4-6 4-20 1Q9 25 5 18z" fill="${COLORS[i % 8]}"/><path d="M22 25q0-12 10-12t10 12z" fill="${COLORS[(i + 3) % 8]}"/><circle cx="33" cy="11" r="6.500" fill="#f3c7a4"/><path d="M26 9q2-9 10-8 3 1 3 7z" fill="${COLORS[i % 8]}"/><circle cx="24" cy="4" r="3" fill="#fff"/><path d="M25 8h15v3.500H25z" fill="#fff"/></svg>`);
function show(...kids) { live = null; golden = false; clearInterval(timer); document.body.classList.remove("hotbody"); app.replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); }
const save = () => store.set("g-" + code, g);
const total = () => g.r.reduce((s, x, i) => s + (x && x.done ? roundPoints(rounds[i], x.s, x.b) : 0), 0);
const rd = i => g.r[i] || (g.r[i] = { a: [], s: [], b: false, l: rounds[i].letter, done: false });
const link = () => location.href.split("#")[0] + "#" + code;

/* ---------- Start und Einrichten ---------- */
const logo = t => h("h1", { class: "logo" + (t === DEFAULTS.title ? "" : " long") }, t === DEFAULTS.title ? ["Stadt, ", "Land, ", "Weihnacht"].map(x => h("span", null, x)) : t);
function lastGame() {
  const l = store.get("last", null); if (!l || typeof l.c !== "string" || Date.now() - l.t > 2 * 864e5) return null;
  const c = decode(l.c), s = store.get("g-" + l.c, null); return c && s && !["lobby", "share", "race"].includes(s.phase) ? { code: l.c, c, s } : null;
}
function resumeCard() {
  const l = lastGame(); if (!l) return null;
  return h("div", { class: "paper" }, h("h2", null, "Euer Spiel läuft noch"), h("p", { class: "dim" }, `${l.s.name}, Runde ${l.s.cur + 1} von ${l.c.rounds}`), btn("main", "Weiterspielen", () => { location.hash = l.code; }));
}
function home(bad) {
  scene("full"); show(h("div", { style: "height:7dvh" }), logo(DEFAULTS.title),
    bad && h("p", { class: "joker" }, "Dieser Link ist unvollständig. Lass ihn dir noch einmal schicken oder scanne den QR-Code."),
    h("p", { class: "dim" }, "Einer richtet das Spiel ein und schickt den Link herum. Alle anderen öffnen nur diesen Link."),
    h("div", { class: "grow" }), resumeCard(), btn(lastGame() ? "second" : "main", "Spiel einrichten", setup));
}
function freshSetup() { return { ...DEFAULTS, list: PRESETS.map((n, i) => ({ n, on: i < 12, grp: GROUPS.findIndex(x => i >= x[1] && i < x[2]) })), own: "" }; }
function setup() {
  const s = store.get("setup", null) || freshSetup(), keep = () => store.set("setup", s);
  const info = h("p", { class: "dim small", "aria-live": "polite" }), go = btn("main", "Link erstellen", create);
  const check = () => {
    const on = s.list.filter(c => c.on && c.n.trim()).length;
    s.perRound = Math.min(s.perRound, Math.max(1, Math.min(12, on))); s.rounds = Math.min(s.rounds, Math.max(1, s.letters.length));
    go.disabled = !on || !s.letters.length;
    info.textContent = !on ? "Wähle mindestens eine Kategorie aus." : !s.letters.length ? "Wähle mindestens einen Buchstaben aus." : `${on} Kategorien, ${s.perRound} pro Runde`;
    steps.forEach(f => f()); tabs.forEach((b, i) => { b.textContent = `${["Festlich", "Familie", "Klassisch"][i]} ${s.list.filter(c => c.grp === i && c.on && c.n.trim()).length}`; }); keep();
  };
  const steps = [];
  const step = (label, key, by, lo, hi, fmt) => {
    const o = h("output"), f = () => { o.textContent = fmt ? fmt(s[key]) : s[key]; }; steps.push(f);
    const mv = d => () => { s[key] = Math.min(hi(), Math.max(lo, s[key] + d)); check(); };
    return h("div", { class: "step" }, h("span", null, label), h("div", null, btn("", "−", mv(-by), { "aria-label": label + " verringern" }), o, btn("", "+", mv(by), { "aria-label": label + " erhöhen" })));
  };
  const field = (label, key, max) => h("label", { class: "f" }, label, h("input", { type: "text", maxlength: max, value: s[key], oninput: e => { s[key] = e.target.value; keep(); } }));
  const catRow = c => {
    const box = h("input", { type: "checkbox", class: "sw", checked: c.on, "aria-label": "Kategorie verwenden", onchange: e => { c.on = e.target.checked; check(); } });
    const row = h("div", { class: "cat" }, box,
      h("div", { class: "wrap", "data-v": c.n }, h("textarea", { rows: 1, maxlength: 60, value: c.n, "aria-label": "Name der Kategorie", oninput: e => { c.n = e.target.value.replace(/\n/g, " "); e.target.parentNode.dataset.v = c.n; check(); } })),
      btn("", "×", () => { s.list.splice(s.list.indexOf(c), 1); row.remove(); check(); }, { "aria-label": "Kategorie löschen" }));
    return row;
  };
  const group = (name, i) => {
    const box = h("div", null, s.list.filter(c => c.grp === i).map(catRow));
    const inp = h("input", { type: "text", maxlength: 60, placeholder: "Neue Kategorie", "aria-label": "Neue Kategorie für " + name, onkeydown: e => { if (e.key === "Enter") add(); } });
    const add = () => { const n = inp.value.trim(); if (!n) return; const c = { n, on: true, grp: i }; s.list.push(c); box.append(catRow(c)); inp.value = ""; check(); };
    return h("div", { class: "paper list", hidden: i > 0 }, box, h("div", { class: "row", style: "margin-top:12px" }, inp, btn("second", "Dazu", add, { style: "width:auto;color:#fff" })));
  };
  const abc = h("div", { class: "abc" }, [...ABC].map(l => btn("", l, e => {
    s.letters = s.letters.includes(l) ? s.letters.replace(l, "") : s.letters + l; e.currentTarget.setAttribute("aria-pressed", String(s.letters.includes(l))); check();
  }, { "aria-pressed": String(s.letters.includes(l)) })));
  function create() {
    cfg = clean({ ...s, cats: s.list.filter(c => c.on).map(c => c.n), ownJokers: s.own.split("\n"), seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    const c = encode(cfg); store.set("g-" + c, newGame(true)); location.hash = c;
  }
  const panels = GROUPS.map((x, i) => group(x[0], i));
  const tabs = GROUPS.map((x, i) => btn("", "", () => { panels.forEach((p, k) => { p.hidden = k !== i; }); tabs.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i))); }, { "aria-pressed": String(i === 0) }));
  scene("dim"); show(h("h1", null, "Spiel einrichten"), h("p", { class: "dim" }, "Du kannst alles so lassen und direkt loslegen. Tippe in eine Kategorie, um sie umzubenennen."),
    h("div", { class: "tabs" }, tabs), panels,
    h("details", { class: "paper", open: true }, h("summary", null, "Ablauf"), h("div", { class: "in" },
      step("Runden", "rounds", 1, 1, () => Math.min(24, s.letters.length)), step("Zeit pro Runde", "secs", 10, 20, () => 600, v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`),
      step("Kategorien pro Runde", "perRound", 1, 1, () => Math.min(12, s.list.filter(c => c.on).length)))),
    h("details", { class: "paper" }, h("summary", null, "Buchstaben"), h("div", { class: "in" }, abc)),
    h("details", { class: "paper" }, h("summary", null, "Punkte"), h("div", { class: "in" }, ["Jemand hat dasselbe", "Andere haben etwas anderes", "Nur du hast etwas"].map((t, i) =>
      h("label", { class: "f" }, t, h("input", { type: "number", inputmode: "numeric", min: 1, max: 100, value: s.points[i], onchange: e => { s.points = s.points.map((p, j) => j === i ? clamp(e.target.value || p, 1, 100, p) : p); e.target.value = s.points[i]; keep(); } }))))),
    h("details", { class: "paper" }, h("summary", null, "Jokerkarten"), h("div", { class: "in" }, h("p", { class: "dim small" }, "Etwa jede dritte Runde kommt ein Joker."),
      JOKERS.map((j, i) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: s.jokers.includes(i), onchange: e => { s.jokers = e.target.checked ? [...s.jokers, i] : s.jokers.filter(x => x !== i); keep(); } }), h("span", null, h("b", null, j[0]), h("br"), j[1]))),
      h("label", { class: "f" }, "Eigene Joker, einer pro Zeile", h("textarea", { rows: 3, placeholder: "Alle schreiben mit links", oninput: e => { s.own = e.target.value; keep(); } }, s.own)))),
    h("details", { class: "paper" }, h("summary", null, "Titel und Schlusstext"), h("div", { class: "in" }, field("Titel", "title", 50), field("Text nach der Siegerehrung", "endText", 200))),
    btn("link", "Alles zurücksetzen", () => ask("Alles zurücksetzen?", "Alle Einstellungen und eigenen Kategorien gehen verloren.", "Zurücksetzen", () => { store.set("setup", freshSetup()); setup(); })), h("div", { class: "foot" }, info, go));
  check();
}

/* ---------- Spiel ---------- */
const newGame = host => ({ host, name: store.get("name", ""), cur: 0, phase: host ? "share" : "lobby", r: [], award: null });
function boot() {
  closeSheet(); if (net) net.close(); net = null; peers = {}; g = null;
  code = location.hash.slice(1); if (!code) { document.title = DEFAULTS.title; return wantSetup ? (wantSetup = false, setup()) : home(); }
  cfg = decode(code); if (!cfg) return home(true);
  document.title = cfg.title; rounds = plan(cfg); g = store.get("g-" + code, null) || newGame(false);
  if (!g.id) g.id = Math.random().toString(36).slice(2, 12);
  g.known = g.known || {}; g.k = g.k || {}; save(); render(); join();
}
function to(phase) { g.phase = phase; save(); render(); tell(); if (phase === "door" || phase === "final") setTimeout(sync); }

/* ---------- Live: Jedes Handy meldet seinen ganzen Stand, die anderen ziehen nach ---------- */
const LIVE = 14000, INGAME = ["door", "pick", "write", "score", "final", "award", "race"];
const near = () => Object.values(peers).filter(p => Date.now() - p.seen < LIVE);
const mates = () => near().filter(p => INGAME.includes(p.ph));
function join() {
  let asked = false; const mine = code;
  net = connectGame(code, m => { if (code === mine && g) hear(m); }, up => { if (code !== mine) return; if (up && !asked) { asked = true; tell(true); } if (!up) asked = false; if (live) live(); });
}
function tell(ask) { if (g && net) net.send(state(ask)); }
function state(ask) {
  const rs = {};
  // Antworten gehen erst raus, wenn die Zeit um ist. Vorher kann niemand spicken.
  for (const i of [g.cur, g.cur - 1]) { const x = g.r[i]; if (x && x.f) rs[i] = { a: rounds[i].cats.map((_, k) => (x.a[k] || "").slice(0, 80)), z: Object.keys(x.m || {}).filter(k => x.m[k] && x.s[k] === 0).map(Number) }; }
  const x = g.r[g.cur], w = g.phase === "write";
  return { id: g.id, t: Date.now(), n: g.name, ph: g.phase, cur: g.cur, l: w ? x.l : "", left: w ? g.end - Date.now() : 0, st: w && !!g.st, tot: total(), r: rs, aw: g.phase === "race" ? g.award : null, at: g.at || 0, k: g.k, ov: g.over || 0, q: !!ask };
}
// Letzte Nachricht beim Gehen: mehrfach senden, denn einzelne können verloren gehen.
function farewell(extra, secs) {
  if (!net) return; const n = net, m = state(), end = Date.now() + secs * 1000; net = null;
  (function again() { n.send({ ...m, ...extra, t: Date.now() }); if (Date.now() < end) setTimeout(again, 700); else setTimeout(n.close, 500); })();
}
const ver = (o, i) => (o.k && o.k[i]) || 0;
let answered = 0;
function hear(m) {
  if (!m || typeof m.id !== "string" || m.id === g.id || m.id.length > 20) return;
  const old = peers[m.id]; if (old && !(m.t > old.t)) return; // Doppelt über den zweiten Vermittler
  const p = peers[m.id] = { id: m.id, t: +m.t || 0, seen: Date.now(), n: text(m.n, 24) || "Jemand", ph: String(m.ph), cur: clamp(m.cur, 0, cfg.rounds - 1, 0), l: ABC.includes(m.l) && String(m.l).length === 1 ? m.l : "", end: Date.now() + clamp(m.left, 0, 700000, 0), st: m.st === true, r: old ? old.r : {}, aw: null, at: +m.at || 0, ov: +m.ov || 0, nx: m.nx === true, k: {} };
  if (m.k && typeof m.k === "object") rounds.forEach((_, i) => { if (m.k[i]) p.k[i] = clamp(m.k[i], 0, 999, 0); });
  rounds.forEach((_, i) => { if (ver(p, i) > ver(g, i)) resetRound(i, ver(p, i), p.n); });
  if (m.r && typeof m.r === "object") for (const [i, v] of Object.entries(m.r)) if (rounds[i] && v && Array.isArray(v.a) && ver(p, i) === ver(g, i)) { p.r[i] = { a: rounds[i].cats.map((_, k) => text(v.a[k], 80)), z: Array.isArray(v.z) ? v.z : [] }; suggestFor(+i); }
  if (Array.isArray(m.aw)) p.aw = m.aw.slice(0, 40).map(a => ({ n: text(a && a.n, 24), p: a && a.p !== "" ? clamp(a.p, 0, 99999, 0) : "", own: false }));
  if (INGAME.includes(p.ph)) g.known[p.id] = { n: p.n, p: clamp(m.tot, 0, 99999, 0) };
  save(); if (m.q === true && Date.now() - answered > 400) { answered = Date.now(); setTimeout(tell, Math.random() * 250); }
  sync();
}
// Runde neu starten: Eine höhere Versionsnummer gewinnt, alte Nachrichten zählen nicht mehr.
function resetRound(i, v, who) {
  g.k[i] = v; g.r[i] = null; Object.values(peers).forEach(p => { delete p.r[i]; }); if (!INGAME.includes(g.phase)) return save();
  g.cur = i; if (who) toast(`${who} hat Runde ${i + 1} neu gestartet.`); closeSheet(); to("door");
}
// Nach einem Neustart gibt es einen anderen Buchstaben, solange noch einer frei ist.
function letterOf(i) { const v = ver(g, i), free = [...cfg.letters].filter(l => !rounds.some(x => x.letter === l)); return v && free.length ? free[(i * 7 + v - 1) % free.length] : rounds[i].letter; }
function finish() { const x = g.r[g.cur]; if (g.phase === "score" && x && rounds[g.cur].cats.every((_, k) => x.s[k] != null)) x.done = true; g.over = 1; closeSheet(); to("final"); }
function forget() { try { localStorage.removeItem("slw-g-" + code); } catch { /* egal */ } store.set("last", null); location.hash = ""; }
function rematch() {
  const c = encode({ ...cfg, seed: (Math.imul(cfg.seed, 1664525) + 1013904223) >>> 0 }); farewell({ nx: true }, 60);
  if (!store.get("g-" + c, null)) store.set("g-" + c, { ...newGame(g.host), id: g.id, name: g.name, phase: "door" });
  store.set("last", { c, t: Date.now() }); location.hash = c;
}
const valid = (p, i, k) => p.r[i] && p.r[i].a[k] && !p.r[i].z.includes(k) ? p.r[i].a[k] : "";
function suggestFor(i) {
  const x = g.r[i], ps = Object.values(peers).filter(p => p.r[i]); if (!x || !x.f || !ps.length) return;
  x.m = x.m || {}; rounds[i].cats.forEach((_, k) => { if (!x.m[k]) x.s[k] = suggest(x.a[k], ps.map(p => valid(p, i, k)), cfg.points); });
}
function sync() {
  if (!g) return;
  if (INGAME.includes(g.phase)) { const q = near().find(p => p.ov === 2); if (q) { toast(`${q.n} hat das Spiel für alle beendet.`); return forget(); } }
  if (["final", "award", "race"].includes(g.phase)) { const q = near().find(p => p.nx); if (q) { toast(`${q.n} will eine Revanche!`); return rematch(); } }
  if (!g.over && ["door", "pick", "write", "score"].includes(g.phase)) { const q = mates().find(p => p.ov === 1); if (q) { toast(`${q.n} hat das Spiel beendet.`); return finish(); } }
  const wait = g.phase === "door" || g.phase === "pick";
  if (wait) {
    const ahead = Math.max(-1, ...mates().filter(p => ["door", "pick", "write"].includes(p.ph)).map(p => p.cur));
    if (ahead > g.cur && !(g.r[ahead] && g.r[ahead].done)) { g.cur = ahead; return to("door"); }
    const p = near().find(p => p.ph === "write" && p.cur === g.cur && ver(p, g.cur) === ver(g, g.cur) && p.l && p.end - Date.now() > 500);
    if (p && !(g.r[g.cur] && g.r[g.cur].done)) return start(p.l, p.end);
  }
  if (g.phase === "write") for (const p of near()) if (p.ph === "write" && p.cur === g.cur && ver(p, g.cur) === ver(g, g.cur) && p.l) {
    if (p.l < g.r[g.cur].l) { g.r[g.cur].l = p.l; save(); return render(); }
    if (p.end < g.end - 1500) { g.end = p.end; save(); }
    if (p.st && !g.by) g.by = p.n;
  }
  // Stopp wegen Funkloch verpasst: Wertet schon jemand aus, endet die Runde auch hier.
  if (g.phase === "write" && near().some(p => p.ph === "score" && p.cur === g.cur && ver(p, g.cur) === ver(g, g.cur) && p.r[g.cur]) && g.end > Date.now() + 3000) { g.end = Date.now() + 3000; save(); }
  if (g.phase === "final" || g.phase === "race") { const p = near().find(p => p.ph === "race" && p.at > (g.at || 0) && p.aw && p.aw.filter(a => a.n && a.p !== "").length > 1); if (p) { g.award = p.aw; g.at = p.at; return to("race"); } }
  if (live) live();
  if (sheet && sheet.live) sheet.live();
}
setInterval(() => { if (g && !document.hidden) { tell(); if (live) live(); if (sheet && sheet.live) sheet.live(); } }, 3000);
const names = l => l.length > 1 ? l.slice(0, -1).join(", ") + " und " + l.at(-1) : l[0] || "";
function connLine() {
  const e = h("p", { class: "conn", role: "status" });
  e.upd = () => { const on = net && net.online(), m = mates(); e.className = "conn" + (on ? " on" : ""); put(e, !on ? "Nicht verbunden. Stopp und Punkte bitte ansagen." : m.length ? "Live dabei: " + names(m.map(p => p.n)) : "Live verbunden. Noch ist niemand sonst dabei."); }; e.upd(); return e;
}
function render() { if (sheet && sheet.kind === "ask") closeSheet(); ({ share, lobby, door, pick, write, score, final, award, race })[g.phase](); }
const top = () => h("div", { class: "top" }, h("span", { class: "num" }, `Runde ${g.cur + 1} von ${cfg.rounds}`), h("span", { class: "pill num", "aria-label": `Deine Punkte: ${total()}` }, String(total())), iconBtn("menu", "Menü", menu));
function qrBox() {
  const q = qrcode(0, "L"); q.addData(link()); q.make();
  const n = q.getModuleCount(), ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path"); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  svg.setAttribute("viewBox", `0 0 ${n + 4} ${n + 4}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "QR-Code zum Mitspielen"); svg.setAttribute("shape-rendering", "crispEdges"); p.setAttribute("d", d); svg.append(p);
  return h("div", { class: "qr" }, svg);
}
function invite() {
  const copy = btn("second", "Link kopieren", async () => { try { await navigator.clipboard.writeText(link()); copy.textContent = "Kopiert"; } catch { prompt("Link kopieren:", link()); } });
  let box; try { box = qrBox(); } catch { box = h("p", { class: "dim" }, "Für einen QR-Code sind es zu viele eigene Texte. Schick stattdessen den Link."); }
  return [box, navigator.share && btn("second", "Link verschicken", () => navigator.share({ title: cfg.title, url: link() }).catch(() => {})), copy];
}
function share() {
  const con = connLine(); scene("dim"); show(h("h1", null, "Alle dazuholen"), h("p", { class: "dim" }, "Lasst den Code scannen oder schick den Link in die Familiengruppe."), invite(), con,
    h("p", { class: "dim small" }, "Wenn du Einstellungen änderst, brauchen alle einen neuen Link."), btn("main", "Ich spiele mit", () => to("lobby")), btn("link", "Einstellungen ändern", () => { wantSetup = true; location.hash = ""; }));
  live = con.upd;
}
function lobby() {
  const con = connLine(), inp = h("input", { type: "text", maxlength: 24, autocomplete: "given-name", value: g.name });
  scene("full"); show(h("div", { style: "height:3dvh" }), logo(cfg.title), h("p", { class: "dim" }, `${cfg.rounds} Runden mit je ${cfg.perRound} ${cfg.perRound === 1 ? "Kategorie" : "Kategorien"}. Wer fertig ist, ruft „Stopp!“.`),
    h("form", { class: "paper", onsubmit: e => { e.preventDefault(); g.name = inp.value.trim() || "Ich"; store.set("name", g.name); store.set("last", { c: code, t: Date.now() }); to("door"); } }, h("label", { class: "f" }, "Wie heißt du?", inp), h("button", { class: "main" }, "Mitspielen")), con);
  live = con.upd;
}
function jokerCard(p) {
  if (p.joker == null) return null;
  const j = typeof p.joker === "number" ? JOKERS[p.joker] : ["Familienjoker", p.joker]; return h("div", { class: "joker" }, h("b", null, j[0]), j[1]);
}
function door() {
  const p = rounds[g.cur], con = connLine(), note = h("p", { class: "center note", role: "status" }); let used = false;
  const open = () => { if (used || g.phase !== "door") return; used = true; sound(0); p.joker === 3 ? to("pick") : start(letterOf(g.cur)); };
  const late = () => mates().filter(q => ["write", "score"].includes(q.ph)).map(q => q.n);
  const leaf = btn("door", doorArt(g.cur + 1), () => { const w = late(); w.length ? ask("Schon öffnen?", `${names(w)} ${w.length > 1 ? "sind" : "ist"} noch nicht so weit.`, "Trotzdem öffnen", open) : open(); }, { "aria-label": "Türchen öffnen" });
  const bulbs = rounds.map((_, i) => { const x = g.r[i], d = x && x.done; return h("span", { class: "bulb" + (d ? " d" : "") + (i === g.cur ? " c" : "") }, d ? x.l : String(i + 1)); });
  const per = Math.ceil(bulbs.length / Math.ceil(bulbs.length / 8)), wires = []; while (bulbs.length) wires.push(h("div", { class: "wire" }, bulbs.splice(0, per)));
  scene("door"); show(top(), h("div", { class: "lights", "aria-hidden": "true" }, wires), jokerCard(p),
    note, con, h("div", { class: "grow" }), doorBox(leaf));
  live = () => {
    const w = late(), picking = mates().find(q => q.ph === "pick" && q.cur === g.cur); con.upd(); put(app.querySelector(".pill"), total());
    put(note, !mates().length ? "Zählt gemeinsam runter und öffnet das Türchen gleichzeitig." : picking ? `${picking.n} tippt gerade den Buchstaben ein.` : w.length ? `Wir warten noch auf ${names(w)}.` : "Alle bereit! Einer tippt aufs Türchen, dann geht es bei allen los.");
  }; live();
}
function pick() {
  scene("dim"); show(top(), h("h1", null, "Welcher Buchstabe?"), h("p", { class: "dim" }, mates().length ? "Die jüngste Person sagt einen an. Tippe ihn an, dann startet die Runde bei allen." : "Die jüngste Person sagt einen an. Tippt ihn dann alle gleichzeitig an."), h("div", { class: "abc pick" }, [...cfg.letters].map(l => btn("second", l, () => start(l)))));
}
function start(l, end) { g.r[g.cur] = { a: [], s: [], b: false, l, done: false }; g.st = false; g.by = ""; g.end = Math.min(end || Infinity, Date.now() + 3200 + rounds[g.cur].secs * 1000); to("write"); }
function write() {
  const p = rounds[g.cur], x = rd(g.cur), full = p.secs * 1000;
  const t = h("span", { class: "t num" }), wax = h("div", { class: "wax" }), fl = h("div", { class: "flame" });
  const bar = h("div", { class: "bar" }, h("span", { class: "l", "aria-label": "Buchstabe " + x.l }, x.l), h("div", { class: "candle", "aria-hidden": "true" }, wax, fl), t, iconBtn("menu", "Menü", menu));
  const stop = btn("main", "Stopp! Letzte 10 Sekunden", () => { g.end = Math.min(g.end, Date.now() + 10000); g.st = true; save(); stop.disabled = true; tell(); tick(); });
  const inputs = p.cats.map((c, i) => h("input", { type: "text", maxlength: 80, value: x.a[i] || "", autocomplete: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: i < p.cats.length - 1 ? "next" : "done",
    oninput: e => { x.a[i] = e.target.value; save(); fit(i); }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); inputs[i + 1] ? inputs[i + 1].focus() : e.target.blur(); } } }));
  // Der Buchstabe vor dem Feld wird grün, sobald die Antwort damit beginnt.
  const boxes = inputs.map(e => h("div", { class: "box" }, h("i", { "aria-hidden": "true" }, x.l), e));
  const fit = i => boxes[i].classList.toggle("ok", (x.a[i] || "").trim().normalize("NFD").toUpperCase().startsWith(x.l)); inputs.forEach((_, i) => fit(i));
  let rev = null;
  if (g.end - Date.now() > full) {
    const w = doorBox(h("div", { class: "door" }, doorArt(g.cur + 1)), x.l);
    rev = h("div", { class: "reveal", role: "status" }, w, h("h2", null, "Gleich geht’s los")); setTimeout(() => w.classList.add("open"), 60);
  }
  scene("dim"); show(bar, p.joker != null && jokerCard(p), p.cats.map((c, i) => h("label", { class: "ans" }, h("span", null, i === p.golden && h("span", { class: "star" }, "★ "), c), boxes[i])), stop, rev);
  function tick() {
    const left = g.end - Date.now();
    if (rev && left <= full) { rev.remove(); rev = null; }
    if (left <= 0) { clearInterval(timer); sound(1); if (document.activeElement) document.activeElement.blur(); p.cats.forEach((_, i) => { if (!(x.a[i] || "").trim()) x.s[i] = 0; }); x.f = true; suggestFor(g.cur); const mt = document.getElementById("mt"); if (mt) mt.textContent = ""; return to("score"); }
    const f = Math.min(1, left / full), s = Math.ceil(Math.min(left, full) / 1000);
    wax.style.clipPath = `inset(0 ${(1 - f) * 100}% 0 0 round 7px)`; fl.style.left = f * 100 + "%"; t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    const mt = document.getElementById("mt"); if (mt) mt.textContent = "Noch " + t.textContent; bar.classList.toggle("hot", left <= 10000); document.body.classList.toggle("hotbody", left <= 10000); if (left <= 10000) { stop.disabled = true; if (g.by) put(stop, `${g.by} hat gestoppt!`); }
  }
  tick(); if (g.phase === "write") { timer = setInterval(tick, 150); awake(); }
}
function score() {
  const p = rounds[g.cur], x = rd(g.cur), vals = [0, ...cfg.points], sum = h("p", { class: "num center", "aria-live": "polite" }), next = btn("main", "", done);
  function upd() {
    const open = p.cats.filter((_, i) => x.s[i] == null).length; next.disabled = open > 0;
    put(next, open ? `Noch ${open} ${open === 1 ? "Antwort" : "Antworten"} bewerten` : g.cur + 1 < cfg.rounds ? "Weiter zur nächsten Runde" : "Zum Endstand");
    put(sum, `Diese Runde: ${roundPoints(p, x.s, x.b)} Punkte`);
  }
  function done() { x.done = true; const n = rounds.findIndex((_, i) => i > g.cur && !(g.r[i] && g.r[i].done)); if (n > 0 && !g.over) { g.cur = n; to("door"); } else to("final"); }
  const cards = [], lead = h("p", { class: "dim" }), manual = `Lest reihum vor. ${cfg.points[0]}: jemand hat dasselbe. ${cfg.points[1]}: andere haben etwas anderes. ${cfg.points[2]}: nur du hast etwas.`;
  const tellSoon = () => { clearTimeout(tellSoon.t); tellSoon.t = setTimeout(tell, 60); };
  scene("dim"); show(top(), h("h1", null, `Auswertung ${x.l}`), lead, p.joker != null && jokerCard(p),
    p.cats.map((c, i) => {
      const b = vals.map((v, k) => btn("num", String(v), () => { x.s[i] = v; (x.m = x.m || {})[i] = true; save(); mark(); upd(); tellSoon(); }, { "aria-label": `${v} Punkte für ${c}` }));
      const mark = () => b.forEach((e, k) => e.setAttribute("aria-pressed", String(x.s[i] === vals[k]))); mark();
      const a = (x.a[i] || "").trim(), oth = h("div", { class: "oth" }); let seen = "";
      cards.push(() => { mark(); const sig = JSON.stringify(Object.values(peers).map(q => [q.n, valid(q, g.cur, i), q.r[g.cur] && q.r[g.cur].a[i]])); if (sig === seen) return; seen = sig; oth.replaceChildren(...Object.values(peers).filter(q => q.r[g.cur]).map(q => { const v = q.r[g.cur].a[i], bad = v && !valid(q, g.cur, i); return h("p", { class: bad ? "bad" : null }, h("b", null, q.n + ": "), v || "–", bad && " (zählt nicht)"); })); });
      return h("div", { class: "paper score" }, h("span", { class: "dim small" }, i === p.golden && h("span", { class: "star" }, "★ zählt doppelt: "), c), a ? h("q", null, a) : h("span", { class: "none" }, "Nichts geschrieben"), oth, h("div", { class: "pts" }, b));
    }),
    p.joker === 4 && h("label", { class: "paper check", style: "flex-direction:row" }, h("input", { type: "checkbox", checked: x.b, onchange: e => { x.b = e.target.checked; save(); upd(); } }), "Ich habe gesungen: 10 Punkte extra"), h("div", { class: "foot" }, sum, next));
  live = () => {
    cards.forEach(f => f()); upd(); const some = Object.values(peers).some(q => q.r[g.cur]), w = mates().filter(q => q.ph === "write" && q.cur === g.cur).map(q => q.n);
    put(lead, some ? "Die Punkte sind schon ausgerechnet. Zählt deine Antwort nicht, tippe bei dir auf 0. Dann stimmt es auch bei den anderen." : w.length ? `Antworten von ${names(w)} kommen gleich.` : manual);
  }; live();
}
function awardList() { const l = Object.entries(g.known).map(([, k]) => ({ n: k.n, p: k.p, own: false })); return [{ n: g.name, p: total() }, ...l]; }
function final() {
  const con = connLine(), note = h("p", { class: "center note", role: "status" }), go = btn("main", "Siegerehrung für alle starten", () => {
    const w = mates().filter(p => !["final", "award", "race"].includes(p.ph)).map(p => p.n); const run = () => { g.award = awardList(); g.at = Date.now(); to("race"); }; w.length ? ask("Schon starten?", `${names(w)} ${w.length > 1 ? "sind" : "ist"} noch nicht fertig.`, "Trotzdem starten", run) : run();
  }), hand = btn(g.host ? "main" : "second", "Punkte aller eintragen", () => { if (Object.keys(g.known).length) g.award = awardList(); to("award"); });
  const missing = rounds.filter((_, i) => !(g.r[i] && g.r[i].done)).length;
  scene("end"); show(h("div", { class: "top" }, h("span", null, "Endstand"), iconBtn("menu", "Menü", menu)), h("div", { class: "ball" }, h("h2", null, g.name), h("div", { class: "big num" }, String(total())), h("p", null, "Punkte")),
    missing > 0 && h("p", { class: "center note" }, `Nicht gewertete Runden: ${missing}`),
    note, con, h("div", { class: "grow" }), go, hand);
  live = () => {
    const l = Object.values(g.known), w = mates().filter(p => !["final", "award", "race"].includes(p.ph)).map(p => p.n); con.upd(); go.hidden = !l.length; hand.className = l.length ? "second" : g.host ? "main" : "second"; put(hand, l.length ? "Punkte ändern" : "Punkte aller eintragen");
    put(note, w.length ? `Wir warten noch auf ${names(w)}.` : l.length ? "Alle fertig! Einer startet die Siegerehrung für alle." : g.host ? "Lass dir von allen die Punkte sagen und starte die Siegerehrung." : "Sag deine Punkte an. Die Siegerehrung läuft auf dem Handy, das das Spiel eingerichtet hat.");
  }; live();
}
function award() {
  if (!g.award) g.award = [{ n: g.name, p: total() }, { n: "", p: "" }, { n: "", p: "" }];
  else if (g.award[0]) { g.award[0].p = g.award[0].own === false ? g.award[0].p : total(); }
  const box = h("div", { class: "paper" }), go = btn("main", "Schlittenrennen starten", () => { g.at = Date.now(); to("race"); });
  const ok = () => { go.disabled = g.award.filter(a => a.n.trim() && a.p !== "").length < 2; save(); };
  const row = (a, i) => h("div", { class: "row" }, h("input", { type: "text", maxlength: 24, placeholder: "Name", "aria-label": "Name", value: a.n, oninput: e => { a.n = e.target.value; ok(); } }),
    h("input", { type: "number", inputmode: "numeric", min: 0, placeholder: "Punkte", "aria-label": "Punkte", style: "width:110px;flex:none", value: a.p, oninput: e => { a.p = e.target.value === "" ? "" : clamp(e.target.value, 0, 99999, 0); if (!i) a.own = false; ok(); } }));
  box.append(...g.award.map(row));
  scene("dim"); show(h("div", { class: "top" }, h("span", null, "Punkte aller"), iconBtn("menu", "Menü", menu)), h("p", { class: "dim" }, "Trage Namen und Endstände ein."), box, btn("second", "Weitere Person", () => { const a = { n: "", p: "" }; g.award.push(a); const r = row(a, 1); box.append(r); r.querySelector("input").focus(); ok(); }), go, btn("link", "Zurück", () => to("final"))); ok();
}
function race() {
  const rows = g.award.filter(a => a.n.trim() && a.p !== ""), max = Math.max(1, ...rows.map(a => a.p)), rk = ranking(rows), win = rk.filter(x => x.rank === 1).map(x => x.n);
  const sleds = rows.map((_, i) => h("span", { class: "sled", "aria-hidden": "true" }, sledArt(i)));
  const out = h("div", { style: "display:flex;flex-direction:column;gap:16px" });
  scene("dim"); if (store.get("last", {})?.c === code) store.set("last", null); show(h("div", { class: "top" }, h("span", null, "Siegerehrung"), iconBtn("menu", "Menü", menu)), h("div", { class: "lanes" }, rows.map((a, i) => h("div", { class: "lane" }, h("span", null, a.n), h("div", { class: "track" }, sleds[i])))), out);
  setTimeout(() => sleds.forEach((s, i) => { s.style.left = rows[i].p / max * 100 + "%"; }), 400);
  setTimeout(() => {
    if (g.phase !== "race" || !out.isConnected) return; sound(2); golden = true;
    out.append(h("h2", { role: "status" }, win.length > 1 ? `${win.slice(0, -1).join(", ")} und ${win.at(-1)} gewinnen!` : `${win[0]} gewinnt!`),
      h("div", { class: "podium" }, [rk[1], rk[0], rk[2]].filter(Boolean).map(x => h("div", { class: "pod r" + x.rank }, h("span", null, x.n), h("div", null, x.rank + ".", h("small", { class: "num" }, `${x.p} P.`))))),
      rk.length < 4 ? "" : h("div", { class: "paper" }, rk.slice(3).map(x => h("div", { class: "place" }, h("b", null, x.rank + "."), h("span", { style: "overflow-wrap:anywhere" }, x.n), h("span", { class: "num" }, `${x.p} P.`)))),
      cfg.endText ? h("h2", { class: "center" }, cfg.endText) : "", btn("main", "Revanche für alle", rematch), btn("second", "Rennen wiederholen", race), btn("second", "Punkte korrigieren", () => to("award")), btn("link", "Neues Spiel einrichten", () => { wantSetup = true; location.hash = ""; }));
    out.scrollIntoView({ behavior: "smooth", block: "start" });
  }, matchMedia("(prefers-reduced-motion:reduce)").matches ? 500 : 4000);
}
/* ---------- Menü: schiebt sich über das Spiel, das darunter weiterläuft ---------- */
let sheet = null;
function closeSheet() { if (!sheet) return; const d = sheet.el; sheet = null; d.close(); d.remove(); }
function openSheet(kind, title, ...kids) {
  closeSheet(); const el = h("dialog", { class: "sheet", "aria-label": title }, h("div", { class: "in" }, h("div", { class: "top" }, h("h2", null, title), h("span", { id: "mt", class: "num" }), iconBtn("close", "Schließen", closeSheet)), kids));
  el.addEventListener("click", e => { if (e.target === el) closeSheet(); }); el.addEventListener("cancel", e => { e.preventDefault(); closeSheet(); });
  document.body.append(el); sheet = { kind, el }; el.tabIndex = -1; el.showModal(); el.focus(); return el;
}
function ask(title, body, yes, fn, back) {
  openSheet("ask", title, h("p", null, body), btn("main", yes, () => { closeSheet(); fn(); }), btn("second", "Abbrechen", back || closeSheet));
}
function toast(t) { document.querySelectorAll(".toast").forEach(e => e.remove()); const e = h("div", { class: "toast", role: "status" }, t); document.body.append(e); setTimeout(() => e.remove(), 4500); }
const STATUS = { door: "bereit", pick: "wählt den Buchstaben", write: "schreibt", score: "wertet aus", final: "fertig", award: "fertig", race: "fertig", left: "hat verlassen", lobby: "kommt dazu", share: "kommt dazu" };
function menu() {
  const list = h("div", { class: "who" }), acts = h("div", { class: "acts" }); let was = "", wasA = "";
  const item = (icon, label, sub, fn, off) => h("button", { type: "button", class: "act", onclick: fn, disabled: !!off }, art(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ACT[icon]}"/></svg>`), h("span", null, h("b", null, label), h("small", null, sub)));
  openSheet("menu", "Menü", list, acts);
  sheet.live = () => {
    const alive = new Set(near().map(p => p.id)), ids = new Set([...Object.keys(g.known), ...near().map(p => p.id)]);
    const rows = [{ n: g.name + " (du)", p: total(), s: STATUS[g.phase], on: !!net && net.online() }, ...[...ids].map(id => { const p = peers[id], k = g.known[id], on = alive.has(id) && p.ph !== "left"; return { n: (k || p).n, p: k ? k.p : 0, s: on ? STATUS[p.ph] || "" : p && p.ph === "left" ? STATUS.left : "nicht verbunden", on }; })].sort((a, b) => b.p - a.p);
    const sig = JSON.stringify(rows); if (sig !== was) { was = sig; list.replaceChildren(...rows.map(x => h("div", { class: "p" + (x.on ? " on" : "") }, h("span", null, h("b", null, x.n), h("small", null, x.s)), h("strong", { class: "num" }, String(x.p))))); }
    const x = g.r[g.cur], running = g.phase === "write" || (g.phase === "score" && !(x && x.done)), ended = ["final", "award", "race"].includes(g.phase), anyDone = g.r.some(y => y && y.done);
    const sa = [running, ended, anyDone, g.phase === "write"].join(); if (sa === wasA) return; wasA = sa;
    acts.replaceChildren(
      item("invite", "Mitspieler einladen", "QR-Code und Link zeigen", () => { openSheet("invite", "Mitspieler einladen", invite(), btn("link", "Zurück zum Menü", menu)); }),
      item("edit", "Punkte korrigieren", g.phase === "write" ? "Geht nach dieser Runde" : anyDone ? "Frühere Runden ansehen und ändern" : "Noch keine Runde gewertet", fixes, g.phase === "write" || !anyDone),
      item("again", "Runde neu starten", running ? "Für alle, mit neuem Buchstaben" : "Geht nur, während eine Runde läuft", () => ask("Runde neu starten?", `Alle Antworten aus Runde ${g.cur + 1} werden gelöscht. Das gilt für alle.`, "Für alle neu starten", () => resetRound(g.cur, ver(g, g.cur) + 1), menu), !running),
      h("div", { class: "pair" }, item("leave", "Verlassen", "Nur für dich", () => ask("Spiel verlassen?", "Die anderen spielen weiter. Über „Weiterspielen“ auf der Startseite kommst du zurück.", "Verlassen", () => { store.set("last", { c: code, t: Date.now() }); farewell({ ph: "left" }, 1.5); location.hash = ""; }, menu)),
      item("end", "Beenden", "Für alle", stopAll)));
  }; sheet.live();
}
const ACT = { invite: "M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M19 8v6M16 11h6", edit: "M4 20l1-4L16 5l3 3L8 19zM13.500 7.500l3 3", again: "M20 11a8 8 0 10-2 6M20 5v6h-6", leave: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9", end: "M12 3a9 9 0 100 18 9 9 0 000-18zM9 9l6 6M15 9l-6 6" };
function fixes() {
  openSheet("fix", "Punkte korrigieren", rounds.map((_, i) => { const x = g.r[i], d = x && x.done, free = !d && !mates().length && !g.over; return h("button", { type: "button", class: "jump num", disabled: !d && !free, onclick: () => { closeSheet(); g.cur = i; to(d ? "score" : "door"); } }, h("span", null, `Runde ${i + 1}${d ? ", " + x.l : ""}`), h("span", null, d ? `${roundPoints(rounds[i], x.s, x.b)} Punkte` : "offen")); }), btn("link", "Zurück zum Menü", menu));
}
function stopAll() {
  const ended = ["final", "award", "race"].includes(g.phase), quit = () => { closeSheet(); farewell({ ov: 2 }, 6); forget(); };
  openSheet("ask", "Für alle beenden?", h("p", null, ended ? "Alle kommen zurück zum Start. Der Spielstand wird gelöscht." : "Eine noch nicht ausgewertete Runde zählt nicht mit."),
    !ended && btn("main", "Beenden mit Siegerehrung", finish), btn(ended ? "main" : "second", ended ? "Beenden" : "Ohne Siegerehrung abbrechen", quit), btn("link", "Doch weiterspielen", closeSheet));
}

/* ---------- Schnee, bei der Siegerehrung goldenes Konfetti ---------- */
(function snow() {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const c = document.getElementById("snow"), x = c.getContext("2d"); let W, H, last = 0;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }; size(); addEventListener("resize", size);
  const f = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, p: Math.random() * 6.3 }));
  requestAnimationFrame(function draw(t) {
    requestAnimationFrame(draw); if (document.hidden || t - last < 30) return;
    const dt = Math.min(60, t - last) / 1000; last = t; x.clearRect(0, 0, W, H);
    f.forEach((k, i) => {
      k.y += dt * (.025 + k.r * .018) * (golden ? 3 : 1); if (k.y > 1.02) { k.y = -.02; k.x = Math.random(); }
      const px = k.x * W + Math.sin(t / 1400 + k.p) * 14, py = k.y * H;
      if (golden) { x.save(); x.translate(px, py); x.rotate(t / 400 + k.p); x.fillStyle = ["#ffd06a", "#ff7a66", "#fff", "#5fbf97"][i % 4]; x.fillRect(-k.r * 1.6, -k.r, k.r * 3.2, k.r * 2 * Math.cos(t / 300 + k.p)); x.restore(); }
      else { x.globalAlpha = .35 + k.r * .17; x.fillStyle = "#fff"; x.beginPath(); x.arc(px, py, k.r, 0, 7); x.fill(); x.globalAlpha = 1; }
    });
  });
})();

/* ---------- Ton, Bildschirm wach halten, Offline ---------- */
let ac;
function sound(k) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    if (k === 1 && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    [[660], [880, 660], [523, 659, 784, 1047]][k].forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + i * .18; o.frequency.value = f; v.gain.setValueAtTime(.18, t); v.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .9); });
  } catch { /* ohne Ton weiter */ }
}
function awake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").catch(() => {}); }
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (net) { net.wake(); tell(true); } if (g && g.phase === "write") awake(); });
addEventListener("online", () => { if (net) net.wake(); });
addEventListener("hashchange", boot);
if ("serviceWorker" in navigator) {
  // Neue Version automatisch übernehmen, aber nie mitten im Schreiben.
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !done && !(g && g.phase === "write")) { done = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
}
boot();
})();
