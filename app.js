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
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
}
const btn = (cls, label, onclick, more) => h("button", { type: "button", class: cls, onclick, ...more }, label);
let wantSetup = false, timer = 0, code = "", cfg = null, rounds = [], g = null;
function show(...kids) { clearInterval(timer); app.replaceChildren(...kids.flat().filter(Boolean)); scrollTo(0, 0); }
const save = () => store.set("g-" + code, g);
const total = () => g.r.reduce((s, x, i) => s + (x && x.done ? roundPoints(rounds[i], x.s, x.b) : 0), 0);
const rd = i => g.r[i] || (g.r[i] = { a: [], s: [], b: false, l: rounds[i].letter, done: false });
const link = () => location.href.split("#")[0] + "#" + code;

/* ---------- Start und Einrichten ---------- */
function home(bad) {
  show(h("div", { class: "grow" }), h("h1", null, "Stadt, Land, Weihnacht"),
    bad && h("p", { class: "joker" }, "Dieser Link ist unvollständig. Lass ihn dir noch einmal schicken oder scanne den QR-Code."),
    h("p", { class: "dim" }, "Einer richtet das Spiel ein und schickt den Link herum. Alle anderen öffnen nur diesen Link."),
    btn("main", "Spiel einrichten", setup), h("div", { class: "grow" }));
}
function freshSetup() { return { ...DEFAULTS, list: PRESETS.map((n, i) => ({ n, on: i < 12, grp: GROUPS.findIndex(x => i >= x[1] && i < x[2]) })), own: "" }; }
function setup() {
  const s = store.get("setup", null) || freshSetup(), keep = () => store.set("setup", s);
  const info = h("p", { class: "dim small", "aria-live": "polite" }), go = btn("main", "Link erstellen", create);
  const check = () => {
    const on = s.list.filter(c => c.on && c.n.trim()).length;
    s.perRound = Math.min(s.perRound, Math.max(1, Math.min(12, on))); s.rounds = Math.min(s.rounds, Math.max(1, s.letters.length));
    go.disabled = !on || !s.letters.length;
    info.textContent = !on ? "Wähle mindestens eine Kategorie aus." : !s.letters.length ? "Wähle mindestens einen Buchstaben aus." : `${on} Kategorien ausgewählt, ${s.perRound} davon pro Runde.`;
    steps.forEach(f => f()); keep();
  };
  const steps = [];
  const step = (label, key, by, lo, hi, fmt) => {
    const o = h("output"), f = () => { o.textContent = fmt ? fmt(s[key]) : s[key]; }; steps.push(f);
    const mv = d => () => { s[key] = Math.min(hi(), Math.max(lo, s[key] + d)); check(); };
    return h("div", { class: "step" }, h("span", null, label), h("div", null, btn("", "−", mv(-by), { "aria-label": label + " verringern" }), o, btn("", "+", mv(by), { "aria-label": label + " erhöhen" })));
  };
  const field = (label, key, max) => h("label", { class: "f" }, label, h("input", { type: "text", maxlength: max, value: s[key], oninput: e => { s[key] = e.target.value; keep(); } }));
  const catRow = c => {
    const box = h("input", { type: "checkbox", checked: c.on, "aria-label": "Kategorie verwenden", onchange: e => { c.on = e.target.checked; check(); } });
    const row = h("div", { class: "cat" }, box,
      h("div", { class: "wrap", "data-v": c.n }, h("textarea", { rows: 1, maxlength: 60, value: c.n, "aria-label": "Name der Kategorie", oninput: e => { c.n = e.target.value.replace(/\n/g, " "); e.target.parentNode.dataset.v = c.n; check(); } })),
      btn("", "×", () => { s.list.splice(s.list.indexOf(c), 1); row.remove(); check(); }, { "aria-label": "Kategorie löschen" }));
    return row;
  };
  const group = (name, i) => {
    const box = h("div", { class: "in" }, s.list.filter(c => c.grp === i).map(catRow));
    const inp = h("input", { type: "text", maxlength: 60, placeholder: "Neue Kategorie", "aria-label": "Neue Kategorie für " + name, onkeydown: e => { if (e.key === "Enter") add(); } });
    const add = () => { const n = inp.value.trim(); if (!n) return; const c = { n, on: true, grp: i }; s.list.push(c); box.append(catRow(c)); inp.value = ""; check(); };
    return h("details", { class: "paper", open: i < 2 }, h("summary", null, name), box, h("div", { class: "row", style: "margin-top:12px" }, inp, btn("second", "Dazu", add, { style: "width:auto" })));
  };
  const abc = h("div", { class: "abc" }, [...ABC].map(l => btn("", l, e => {
    s.letters = s.letters.includes(l) ? s.letters.replace(l, "") : s.letters + l; e.currentTarget.setAttribute("aria-pressed", String(s.letters.includes(l))); check();
  }, { "aria-pressed": String(s.letters.includes(l)) })));
  function create() {
    cfg = clean({ ...s, cats: s.list.filter(c => c.on).map(c => c.n), ownJokers: s.own.split("\n"), seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    const c = encode(cfg); store.set("g-" + c, newGame(true)); location.hash = c;
  }
  show(h("h1", null, "Spiel einrichten"), h("p", { class: "dim" }, "Du kannst alles so lassen und direkt loslegen. Tippe in eine Kategorie, um sie umzubenennen."),
    GROUPS.map((x, i) => group(x[0], i)),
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
    info, go, btn("link", "Alles zurücksetzen", () => { if (confirm("Alle Einstellungen und eigenen Kategorien zurücksetzen?")) { store.set("setup", freshSetup()); setup(); } }));
  check();
}

/* ---------- Spiel ---------- */
const newGame = host => ({ host, name: store.get("name", ""), cur: 0, phase: host ? "share" : "lobby", r: [], award: null });
function boot() {
  code = location.hash.slice(1); if (!code) { document.title = DEFAULTS.title; return wantSetup ? (wantSetup = false, setup()) : home(); }
  cfg = decode(code); if (!cfg) return home(true);
  document.title = cfg.title; rounds = plan(cfg); g = store.get("g-" + code, null) || newGame(false); render();
}
function to(phase) { g.phase = phase; save(); render(); }
function render() { ({ share, lobby, door, pick, write, score, final, award, race })[g.phase](); }
const top = () => h("div", { class: "top" }, h("span", { class: "num" }, `Runde ${g.cur + 1} von ${cfg.rounds}`), btn("", "Menü", menu));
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
  show(h("h1", null, "Alle dazuholen"), h("p", { class: "dim" }, "Lasst den Code scannen oder schick den Link in die Familiengruppe."), invite(),
    h("p", { class: "dim small" }, "Wenn du Einstellungen änderst, brauchen alle einen neuen Link."), btn("main", "Ich spiele mit", () => to("lobby")), btn("link", "Einstellungen ändern", () => { wantSetup = true; location.hash = ""; }));
}
function lobby() {
  const inp = h("input", { type: "text", maxlength: 24, autocomplete: "given-name", value: g.name });
  show(h("div", { class: "grow" }), h("h1", null, cfg.title), h("p", { class: "dim" }, `${cfg.rounds} Runden mit je ${cfg.perRound} ${cfg.perRound === 1 ? "Kategorie" : "Kategorien"}. Wer fertig ist, ruft „Stopp!“.`),
    h("form", { class: "paper", onsubmit: e => { e.preventDefault(); g.name = inp.value.trim() || "Ich"; store.set("name", g.name); to("door"); } }, h("label", { class: "f" }, "Wie heißt du?", inp), h("button", { class: "main" }, "Mitspielen")), h("div", { class: "grow" }));
}
function jokerCard(p) {
  if (p.joker == null) return null;
  const j = typeof p.joker === "number" ? JOKERS[p.joker] : ["Familienjoker", p.joker]; return h("div", { class: "joker" }, h("b", null, j[0]), j[1]);
}
function door() {
  const p = rounds[g.cur]; let used = false;
  const wrap = h("div", { class: "doorwrap" }, h("div", { class: "hole", "aria-hidden": "true" }), btn("door", String(g.cur + 1), () => { if (used) return; used = true; sound(0); p.joker === 3 ? to("pick") : start(p.letter); }, { "aria-label": "Türchen öffnen" }));
  show(top(), h("div", { class: "past" }, rounds.map((_, i) => { const x = g.r[i], d = x && x.done; return h("span", { class: (d ? "d" : "") + (i === g.cur ? " c" : "") }, d ? x.l : String(i + 1)); })),
    jokerCard(p), h("div", { class: "grow" }), wrap, h("p", { class: "center" }, "Zählt gemeinsam runter und öffnet das Türchen gleichzeitig."), h("div", { class: "grow" }),
    h("p", { class: "center dim num" }, `${g.name}: ${total()} Punkte`));
}
function pick() {
  show(top(), h("h1", null, "Welcher Buchstabe?"), h("p", { class: "dim" }, "Die jüngste Person sagt einen an. Tippt ihn dann alle gleichzeitig an."), h("div", { class: "abc pick" }, [...cfg.letters].map(l => btn("second", l, () => start(l)))));
}
function start(l) { g.r[g.cur] = { a: [], s: [], b: false, l, done: false }; g.end = Date.now() + 3200 + rounds[g.cur].secs * 1000; to("write"); }
function write() {
  const p = rounds[g.cur], x = rd(g.cur), full = p.secs * 1000;
  const t = h("span", { class: "t num" }), wax = h("div", { class: "wax" }), fl = h("div", { class: "flame" });
  const bar = h("div", { class: "bar" }, h("span", { class: "l", "aria-label": "Buchstabe " + x.l }, x.l), h("div", { class: "candle", "aria-hidden": "true" }, wax, fl), t);
  const stop = btn("main", "Stopp! Letzte 10 Sekunden", () => { g.end = Math.min(g.end, Date.now() + 10000); save(); stop.disabled = true; tick(); });
  const inputs = p.cats.map((c, i) => h("input", { type: "text", maxlength: 80, value: x.a[i] || "", autocomplete: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: i < p.cats.length - 1 ? "next" : "done",
    oninput: e => { x.a[i] = e.target.value; save(); }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); inputs[i + 1] ? inputs[i + 1].focus() : e.target.blur(); } } }));
  let rev = null;
  if (g.end - Date.now() > full) {
    const w = h("div", { class: "doorwrap" }, h("div", { class: "hole" }, x.l), h("div", { class: "door", style: "display:grid;place-items:center" }, String(g.cur + 1)));
    rev = h("div", { class: "reveal", role: "status" }, w, h("h2", null, "Gleich geht’s los")); setTimeout(() => w.classList.add("open"), 60);
  }
  show(bar, p.joker != null && jokerCard(p), p.cats.map((c, i) => h("label", { class: "ans" }, h("span", null, i === p.golden && h("span", { class: "star" }, "★ "), c), inputs[i])), stop, rev);
  function tick() {
    const left = g.end - Date.now();
    if (rev && left <= full) { rev.remove(); rev = null; }
    if (left <= 0) { clearInterval(timer); sound(1); if (document.activeElement) document.activeElement.blur(); p.cats.forEach((_, i) => { if (!(x.a[i] || "").trim()) x.s[i] = 0; }); return to("score"); }
    const f = Math.min(1, left / full), s = Math.ceil(Math.min(left, full) / 1000);
    wax.style.transform = `scaleX(${f})`; fl.style.left = f * 100 + "%"; t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    bar.classList.toggle("hot", left <= 10000); if (left <= 10000) stop.disabled = true;
  }
  tick(); if (g.phase === "write") { timer = setInterval(tick, 150); awake(); }
}
function score() {
  const p = rounds[g.cur], x = rd(g.cur), vals = [0, ...cfg.points], sum = h("p", { class: "num center", "aria-live": "polite", style: "font-size:21px;font-weight:700" }), next = btn("main", "", done);
  function upd() {
    const open = p.cats.filter((_, i) => x.s[i] == null).length; next.disabled = open > 0;
    next.textContent = open ? `Noch ${open} ${open === 1 ? "Antwort" : "Antworten"} bewerten` : g.cur + 1 < cfg.rounds ? "Weiter zur nächsten Runde" : "Zum Endstand";
    sum.textContent = `Diese Runde: ${roundPoints(p, x.s, x.b)} Punkte`;
  }
  function done() { x.done = true; if (g.cur + 1 < cfg.rounds) { g.cur++; to("door"); } else to("final"); }
  show(top(), h("h1", null, `Auswertung ${x.l}`), h("p", { class: "dim" }, `Lest reihum vor. ${cfg.points[0]}: jemand hat dasselbe. ${cfg.points[1]}: andere haben etwas anderes. ${cfg.points[2]}: nur du hast etwas.`), p.joker != null && jokerCard(p),
    p.cats.map((c, i) => {
      const b = vals.map((v, k) => btn("num", String(v), () => { x.s[i] = v; save(); mark(); upd(); }, { "aria-label": `${v} Punkte für ${c}` }));
      const mark = () => b.forEach((e, k) => e.setAttribute("aria-pressed", String(x.s[i] === vals[k]))); mark();
      const a = (x.a[i] || "").trim();
      return h("div", { class: "paper score" }, h("span", { class: "dim small" }, i === p.golden && h("span", { class: "star" }, "★ zählt doppelt: "), c), a ? h("q", null, a) : h("span", { class: "none" }, "Nichts geschrieben"), h("div", { class: "pts" }, b));
    }),
    p.joker === 4 && h("label", { class: "paper check", style: "flex-direction:row" }, h("input", { type: "checkbox", checked: x.b, onchange: e => { x.b = e.target.checked; save(); upd(); } }), "Ich habe gesungen: 10 Punkte extra"), sum, next);
  upd();
}
function final() {
  const missing = rounds.filter((_, i) => !(g.r[i] && g.r[i].done)).length;
  show(h("div", { class: "top" }, h("span", null, "Endstand"), btn("", "Menü", menu)), h("div", { class: "grow" }), h("div", { class: "center" }, h("h2", null, g.name), h("div", { class: "big num" }, String(total())), h("p", null, "Punkte")),
    missing > 0 && h("p", { class: "center dim" }, `Nicht gewertete Runden: ${missing}`),
    h("p", { class: "center" }, g.host ? "Lass dir von allen die Punkte sagen und starte die Siegerehrung." : "Sag deine Punkte an. Die Siegerehrung läuft auf dem Handy, das das Spiel eingerichtet hat."), h("div", { class: "grow" }),
    btn(g.host ? "main" : "second", "Punkte aller eintragen", () => to("award")));
}
function award() {
  if (!g.award) g.award = [{ n: g.name, p: total() }, { n: "", p: "" }, { n: "", p: "" }];
  else if (g.award[0]) { g.award[0].p = g.award[0].own === false ? g.award[0].p : total(); }
  const box = h("div", { class: "paper" }), go = btn("main", "Schlittenrennen starten", () => to("race"));
  const ok = () => { go.disabled = g.award.filter(a => a.n.trim() && a.p !== "").length < 2; save(); };
  const row = (a, i) => h("div", { class: "row" }, h("input", { type: "text", maxlength: 24, placeholder: "Name", "aria-label": "Name", value: a.n, oninput: e => { a.n = e.target.value; ok(); } }),
    h("input", { type: "number", inputmode: "numeric", min: 0, placeholder: "Punkte", "aria-label": "Punkte", style: "width:110px;flex:none", value: a.p, oninput: e => { a.p = e.target.value === "" ? "" : clamp(e.target.value, 0, 99999, 0); if (!i) a.own = false; ok(); } }));
  box.append(...g.award.map(row));
  show(h("h1", null, "Punkte aller"), h("p", { class: "dim" }, "Trage Namen und Endstände ein."), box, btn("second", "Weitere Person", () => { const a = { n: "", p: "" }; g.award.push(a); const r = row(a, 1); box.append(r); r.querySelector("input").focus(); ok(); }), go, btn("link", "Zurück", () => to("final"))); ok();
}
function race() {
  const rows = g.award.filter(a => a.n.trim() && a.p !== ""), max = Math.max(1, ...rows.map(a => a.p)), rk = ranking(rows), win = rk.filter(x => x.rank === 1).map(x => x.n);
  const sleds = rows.map(() => h("span", { class: "sled", "aria-hidden": "true" }, h("i", null, "🛷")));
  const out = h("div", { style: "display:flex;flex-direction:column;gap:16px" });
  show(h("h1", null, "Siegerehrung"), h("div", null, rows.map((a, i) => h("div", { class: "lane" }, h("span", null, a.n), h("div", { class: "track" }, sleds[i])))), out);
  setTimeout(() => sleds.forEach((s, i) => { s.style.left = rows[i].p / max * 100 + "%"; }), 400);
  setTimeout(() => {
    if (g.phase !== "race" || !out.isConnected) return; sound(2);
    out.append(h("h2", { role: "status" }, win.length > 1 ? `${win.slice(0, -1).join(", ")} und ${win.at(-1)} gewinnen!` : `${win[0]} gewinnt!`),
      h("div", { class: "paper" }, rk.map(x => h("div", { class: "place" + (x.rank === 1 ? " first" : "") }, h("b", null, x.rank + "."), h("span", { style: "overflow-wrap:anywhere" }, x.n), h("span", { class: "num" }, String(x.p))))),
      cfg.endText && h("h2", { class: "center" }, cfg.endText), btn("second", "Rennen wiederholen", race), btn("second", "Punkte korrigieren", () => to("award")), btn("link", "Neues Spiel einrichten", () => { wantSetup = true; location.hash = ""; }));
    for (let i = 0; i < 26; i++) out.append(h("div", { class: "flake", style: `left:${Math.random() * 100}vw;animation-duration:${5 + Math.random() * 6}s;animation-delay:${-Math.random() * 8}s` }));
  }, matchMedia("(prefers-reduced-motion:reduce)").matches ? 500 : 4000);
}
function menu() {
  show(h("div", { class: "top" }, h("h2", null, "Menü"), btn("", "Schließen", render)), h("div", { class: "paper" }, h("p", null, "Runde wechseln oder Punkte korrigieren"),
    rounds.map((_, i) => { const x = g.r[i], d = x && x.done; return btn("jump num", [h("span", null, `Runde ${i + 1}${d ? ", " + x.l : ""}`), h("span", null, d ? `${roundPoints(rounds[i], x.s, x.b)} Punkte` : "offen")], () => { g.cur = i; to(d ? "score" : "door"); }); })),
    btn("second", "Zum Endstand", () => to("final")), h("h2", null, "Jemand kommt dazu?"), invite());
}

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
document.addEventListener("visibilitychange", () => { if (!document.hidden && g && g.phase === "write") awake(); });
addEventListener("hashchange", boot);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
boot();
})();
