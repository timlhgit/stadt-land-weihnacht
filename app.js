"use strict";
(() => {
const app = document.getElementById("app");
const VERSION = (document.currentScript?.src.match(/v=(\d+)/) || [])[1] || "";
if (location.search) history.replaceState(null, "", location.pathname + location.hash); // Rest vom Umstellen auf eine neue Version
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
let live = null, net = null, peers = {}, golden = false, nav = "fwd", intent = false, level = 0, timer = 0, code = "", cfg = null, rounds = [], g = null;
const scene = n => { document.body.dataset.scene = n; };
// Nur feste, eigene Grafiken. Eingesetzt werden ausschließlich Zahlen und feste Farben.
function art(markup) { const t = document.createElement("template"); t.innerHTML = markup.trim(); return t.content.firstChild; }
const ICON = { menu: "M4 7h16M4 12h16M4 17h16", close: "M6 6l12 12M18 6L6 18", back: "M15 5l-7 7 7 7", help: "M9 9a3 3 0 116 0c0 2-3 2.500-3 4.500M12 17.500v.1", gear: "M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 104 0 2 2 0 00-4 0M7 17a2 2 0 104 0 2 2 0 00-4 0" };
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
const figure = v => AVATARS[clamp(v, 0, AVATARS.length - 1, 0)];
const avatar = (v, cls) => art(`<svg class="av ${cls || ""}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${figure(v)[1]}"/>${figure(v)[2]}</svg>`);
const sledArt = (i, v, vs) => art(`<svg viewBox="0 -20 66 66" aria-hidden="true"><path d="M4 40h50q9 0 8-11" fill="none" stroke="#33201f" stroke-width="3.500" stroke-linecap="round"/><path d="M15 32v8M45 32v8" stroke="#33201f" stroke-width="3"/>${(vs && vs.length > 1 ? vs : [v]).map((f, k, l) => `<g transform="${l.length < 2 ? "translate(9 -17) scale(.72)" : l.length < 3 ? `translate(${1 + k * 25} -9) scale(.56)` : `translate(${k * 17} -2) scale(.42)`}">${figure(f)[2]}</g>`).join("")}<path d="M5 18q2 14 12 15h32q8-1 8-13-7 6-16 4-6 4-20 1Q9 25 5 18z" fill="${COLORS[i % 8]}"/></svg>`);
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
// Fester App-Rahmen: Kopf- und Fußleiste bleiben stehen, nur der Inhalt dazwischen scrollt.
function show(...kids) {
  live = null; golden = false; clearInterval(timer); document.body.classList.remove("hotbody");
  const all = kids.flat(9).filter(Boolean), is = (e, ...c) => c.some(x => e.classList.contains(x)), head = all.filter(e => is(e, "top", "bar")), foot = all.filter(e => is(e, "foot")), over = all.filter(e => is(e, "reveal"));
  const body = h("div", { class: "body" }, all.filter(e => !is(e, "top", "bar", "foot", "reveal"))), scr = h("div", { class: "screen" }, head, body, foot, over), old = app.firstElementChild, ghost = document.getElementById("ghost");
  body.addEventListener("scroll", () => scr.classList.toggle("scrolled", body.scrollTop > 6), { passive: true });
  ghost.replaceChildren(); const dir = nav; nav = "fwd";
  if (old && !calm() && !over.length) { const y = old.querySelector(".body")?.scrollTop || 0; ghost.append(old); const ob = old.querySelector(".body"); if (ob) ob.scrollTop = y; old.className = "screen out-" + dir; scr.classList.add("in-" + dir); setTimeout(() => { if (old.parentNode === ghost) old.remove(); }, 340); }
  app.replaceChildren(scr);
}
const foot = (...kids) => h("div", { class: "foot" }, kids), clearFoot = (...kids) => h("div", { class: "foot clear" }, kids);
const goTo = to => { intent = true; if (location.hash.slice(1) === to) { intent = false; boot(); } else location.hash = to; };
const bar = (title, back, ...more) => h("div", { class: "top nav" }, iconBtn("back", "Zurück", back), h("h2", null, title), more.length ? more : h("span", { class: "sp" }));
const save = () => store.set("g-" + code, g);
const towerPoints = () => Object.values(g.tb || {}).reduce((s, t) => s + Math.max(0, t.b[keyOf(g.id)] ?? t.b[g.id] ?? 0), 0);
const total = () => g.r.reduce((s, x, i) => s + (x && x.done ? roundPoints(rounds[i], x.s, x.b) : 0), 0) + towerPoints();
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
  return h("div", { class: "paper resume" }, h("div", { class: "row" }, avatar(l.s.av, "m"), h("div", null, h("h2", null, "Euer Spiel läuft noch"), h("p", { class: "dim" }, `${l.s.name}, ${l.s.phase === "turm" ? "am Turm" : `Runde ${l.s.cur + 1} von ${l.c.rounds}`}`))), btn("main", "Weiterspielen", () => goTo(l.code)));
}
function home(bad) {
  scene("full"); show(h("div", { class: "top" }, h("span", null, ""), iconBtn("help", "So geht’s", howTo), iconBtn("gear", "Einstellungen", options)), logo(DEFAULTS.title),
    bad && h("p", { class: "joker" }, "Dieser Link ist unvollständig. Lass ihn dir noch einmal schicken oder scanne den QR-Code."),
    h("div", { class: "grow" }), clearFoot(resumeCard(), btn(lastGame() ? "second" : "main", "Neues Spiel", () => goTo("einrichten"))));
}
function howTo() {
  openSheet("info", "So geht’s", h("ol", { class: "how" }, [["Einladen", "Einer richtet das Spiel ein. Alle anderen scannen den QR-Code und tippen sich selbst an."], ["Turm bauen", "Ein Handy geht reihum. Danach spielt der Beste mit dem Schlechtesten im Team, der Zweitbeste mit dem Zweitschlechtesten und so weiter."], ["Türchen öffnen", "Dahinter steckt der Buchstabe. Ein Tipp startet die Runde bei allen."], ["Schreiben", "Finde zu jeder Kategorie ein Wort. Wer fertig ist, tippt auf „Stopp!“, dann bleiben allen noch 10 Sekunden."], ["Punkte sammeln", "Das Spiel vergleicht die Antworten und rechnet. Am Ende gibt es ein Schlittenrennen."]].map(x => h("li", null, h("b", null, x[0]), x[1]))), btn("second", "Alles klar", closeSheet));
}
let installer = null; addEventListener("beforeinstallprompt", e => { e.preventDefault(); installer = e; });
function options() {
  const sw = (label, sub, key) => h("label", { class: "check" }, h("span", null, h("b", null, label), h("small", null, sub)), h("input", { type: "checkbox", checked: !store.get(key, false), onchange: e => { store.set(key, !e.target.checked); if (e.target.checked && key === "mute") sound(0); } }));
  const alone = matchMedia("(display-mode:standalone)").matches || navigator.standalone;
  openSheet("info", "Einstellungen", h("div", { class: "paper" }, sw("Ton", "Glocken bei Start, Stopp und Siegerehrung", "mute"), navigator.vibrate && sw("Vibration", "Leichtes Tippgefühl", "still")),
    !alone && (installer ? btn("second", "Als App installieren", () => { installer.prompt(); installer = null; closeSheet(); }) : h("p", { class: "dim small" }, "Als App im Vollbild: Tippe im Browser auf „Teilen“ oder das Menü und dann auf „Zum Home-Bildschirm“.")), VERSION && h("p", { class: "dim small center" }, "Version " + VERSION));
}

/* ---------- Spiel einrichten: alles auf einer Seite ---------- */
function freshSetup() { return { ...DEFAULTS, list: PRESETS.map((n, i) => ({ n, on: i < 12, grp: GROUPS.findIndex(x => i >= x[1] && i < x[2]) })), own: "", people: [] }; }
const loadSetup = () => { const s = store.get("setup", null) || freshSetup(); if (!Array.isArray(s.people)) s.people = []; return s; }, active = s => s.list.filter(c => c.on && c.n.trim()).length;
function fitSetup(s) { s.perRound = Math.min(s.perRound, Math.max(1, Math.min(12, active(s)))); s.rounds = Math.min(s.rounds, Math.max(1, s.letters.length)); store.set("setup", s); }
const clock = v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
function setup() {
  const s = loadSetup(); fitSetup(s); const go = btn("main", "Spiel erstellen", create), info = h("p", { class: "dim small center", "aria-live": "polite" }), steps = [];
  const SIZES = [["Kurz", 4, 90, 5], ["Normal", 6, 120, 6], ["Lang", 10, 120, 6]];
  const sizes = SIZES.map(x => btn("", x[0], () => { [s.rounds, s.secs, s.perRound] = x.slice(1); check(); }));
  const check = () => {
    fitSetup(s); const on = active(s); go.disabled = !on || !s.letters.length; steps.forEach(f => f());
    sizes.forEach((b, i) => b.setAttribute("aria-pressed", String(s.rounds === SIZES[i][1] && s.secs === SIZES[i][2] && s.perRound === SIZES[i][3])));
    info.textContent = !on ? "Wähle mindestens eine Kategorie aus." : !s.letters.length ? "Wähle mindestens einen Buchstaben aus." : `${on} Kategorien, etwa ${Math.max(5, Math.round(s.rounds * (s.secs + 90) / 300) * 5)} Minuten`;
  };
  const step = (label, key, by, lo, hi, fmt) => {
    const o = h("output"); steps.push(() => { o.textContent = fmt ? fmt(s[key]) : s[key]; }); const mv = d => () => { s[key] = Math.min(hi(), Math.max(lo, s[key] + d)); check(); };
    return h("div", { class: "step" }, h("span", null, label), h("div", null, btn("", "−", mv(-by), { "aria-label": label + " verringern" }), o, btn("", "+", mv(by), { "aria-label": label + " erhöhen" })));
  };
  const crew = peopleCard(s, () => store.set("setup", s));
  function create() {
    crew.add(); if (s.people.length > 1) return make();
    openSheet("ask", "Wer spielt mit?", h("p", null, "Trag alle Namen ein. Dann bauen alle am Turm mit, und das Spiel bildet daraus die Teams."), btn("main", "Namen eintragen", () => { closeSheet(); crew.focus(); }), btn("second", "Ohne Namen weiter", () => { closeSheet(); make(); }));
  }
  function make() {
    cfg = clean({ ...s, cats: s.list.filter(c => c.on).map(c => c.n), ownJokers: s.own.split("\n"), seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    const c = encode(cfg); store.set("g-" + c, newGame(true)); goTo(c);
  }
  const value = f => { const e = h("span", { class: "val" }); steps.push(() => put(e, f())); return e; };
  const fold = (key, val) => { const [title, ...body] = PAGES[key](s, () => check()); return h("details", { class: "paper" }, h("summary", null, title, value(val)), h("div", { class: "in" }, body)); };
  const jokers = () => s.jokers.length + s.own.split("\n").filter(x => x.trim()).length;
  scene("dim"); show(bar("Neues Spiel", () => goTo("")), crew.el, PAGES.kategorien(s, () => check()).slice(1),
    h("div", { class: "paper flow" }, h("h2", null, "Ablauf"), h("div", { class: "tabs" }, sizes), h("div", null, step("Runden", "rounds", 1, 1, () => Math.min(24, s.letters.length)), step("Zeit pro Runde", "secs", 10, 20, () => 600, clock), step("Kategorien pro Runde", "perRound", 1, 1, () => Math.min(12, active(s))))),
    fold("buchstaben", () => `${s.letters.length} an`), fold("joker", () => jokers() ? `${jokers()} an` : "aus"), fold("punkte", () => s.points.join(", ")), fold("texte", () => ""),
    btn("link", "Alles zurücksetzen", () => ask("Alles zurücksetzen?", "Alle Einstellungen und eigenen Kategorien gehen verloren.", "Zurücksetzen", () => { store.set("setup", freshSetup()); setup(); })), foot(info, go));
  check();
}
// Wer spielt mit? Die Namen stehen nur im Spiellink, jeder tippt sich später selbst an.
const blank = i => FIGS + i % (AVATARS.length - FIGS);
function peopleCard(s, keep) {
  const box = h("div", { class: "chips" }), inp = h("input", { type: "text", maxlength: 200, placeholder: "Name", "aria-label": "Name dazu", autocomplete: "off", enterkeyhint: "done", onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); add(); } } });
  const draw = () => { box.hidden = !s.people.length; box.replaceChildren(...s.people.map((n, i) => btn("chip", [avatar(blank(i), "xs"), h("span", null, n), h("i", { "aria-hidden": "true" }, "×")], () => { s.people.splice(i, 1); keep(); draw(); }, { "aria-label": n + " entfernen" }))); };
  const add = () => { for (const n of inp.value.split(",").map(x => text(x, 24)).filter(Boolean)) if (s.people.length < 20 && !s.people.some(x => x.toLowerCase() === n.toLowerCase())) s.people.push(n); inp.value = ""; keep(); draw(); };
  draw(); return { add, focus: () => { app.querySelector(".body").scrollTop = 0; inp.focus(); }, el: h("div", { class: "paper flow" }, h("h2", null, "Wer spielt mit?"), h("p", { class: "dim small" }, "Trag alle ein, auch dich. Später tippt sich jeder nur noch an."), box, h("div", { class: "row add" }, inp, btn("second", "Dazu", add))) };
}
const PAGES = {
  kategorien(s, keep) {
    const catRow = c => {
      const row = h("div", { class: "cat" }, h("input", { type: "checkbox", class: "sw", checked: c.on, "aria-label": "Kategorie verwenden", onchange: e => { c.on = e.target.checked; upd(); } }),
        h("div", { class: "wrap", "data-v": c.n }, h("textarea", { rows: 1, maxlength: 60, value: c.n, "aria-label": "Name der Kategorie", oninput: e => { c.n = e.target.value.replace(/\n/g, " "); e.target.parentNode.dataset.v = c.n; upd(); } })),
        btn("", "×", () => { s.list.splice(s.list.indexOf(c), 1); row.remove(); upd(); }, { "aria-label": "Kategorie löschen" })); return row;
    };
    const group = (name, i) => {
      const box = h("div", null, s.list.filter(c => c.grp === i).map(catRow)), inp = h("input", { type: "text", maxlength: 60, placeholder: "Eigene Kategorie", "aria-label": "Neue Kategorie für " + name, enterkeyhint: "done", onkeydown: e => { if (e.key === "Enter") add(); } });
      const add = () => { const n = inp.value.trim(); if (!n) return; const c = { n, on: true, grp: i }; s.list.push(c); box.append(catRow(c)); inp.value = ""; upd(); };
      return h("div", { class: "paper list", hidden: i > 0 }, box, h("div", { class: "row add" }, inp, btn("second", "Dazu", add)));
    };
    const panels = GROUPS.map((x, i) => group(x[0], i)), tabs = GROUPS.map((x, i) => btn("", "", () => { panels.forEach((p, k) => { p.hidden = k !== i; }); tabs.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i))); }, { "aria-pressed": String(i === 0) }));
    const upd = () => { tabs.forEach((b, i) => { b.textContent = `${["Festlich", "Familie", "Klassisch"][i]} ${s.list.filter(c => c.grp === i && c.on && c.n.trim()).length}`; }); if (ready) keep(); }; let ready = false; upd(); ready = true;
    return ["Kategorien", h("div", { class: "tabs" }, tabs), h("p", { class: "dim small" }, "Schalte an, was vorkommen soll. Tippe auf einen Text, um ihn zu ändern."), panels];
  },
  buchstaben: (s, keep) => ["Buchstaben", h("p", { class: "dim small" }, "Tippe Buchstaben an, die vorkommen sollen."), h("div", { class: "paper" }, h("div", { class: "abc" }, [...ABC].map(l => btn("", l, e => { s.letters = s.letters.includes(l) ? s.letters.replace(l, "") : s.letters + l; e.currentTarget.setAttribute("aria-pressed", String(s.letters.includes(l))); keep(); }, { "aria-pressed": String(s.letters.includes(l)) }))))],
  joker: (s, keep) => ["Jokerkarten", h("p", { class: "dim small" }, "Etwa jede dritte Runde kommt ein Joker."), h("div", { class: "paper cells" }, JOKERS.map((j, i) => h("label", { class: "check" }, h("span", null, h("b", null, j[0]), h("small", null, j[1])), h("input", { type: "checkbox", checked: s.jokers.includes(i), onchange: e => { s.jokers = e.target.checked ? [...s.jokers, i] : s.jokers.filter(x => x !== i); keep(); } })))),
    h("div", { class: "paper" }, h("label", { class: "f" }, "Eigene Joker, einer pro Zeile", h("textarea", { rows: 3, placeholder: "Alle schreiben mit links", oninput: e => { s.own = e.target.value; keep(); } }, s.own)))],
  punkte: (s, keep) => ["Punkte", h("div", { class: "paper" }, ["Jemand hat dasselbe", "Andere haben etwas anderes", "Nur du hast etwas"].map((t, i) => h("label", { class: "f line" }, h("span", null, t), h("input", { type: "number", inputmode: "numeric", min: 1, max: 100, value: s.points[i], onchange: e => { s.points = s.points.map((p, j) => j === i ? clamp(e.target.value || p, 1, 100, p) : p); e.target.value = s.points[i]; keep(); } }))))],
  texte: (s, keep) => ["Titel und Texte", h("div", { class: "paper" }, [["Titel", "title", 50], ["Text nach der Siegerehrung", "endText", 200]].map(x => h("label", { class: "f" }, x[0], h("input", { type: "text", maxlength: x[2], value: s[x[1]], oninput: e => { s[x[1]] = e.target.value; keep(); } }))))]
};
/* ---------- Spiel ---------- */
const newGame = host => ({ host, name: store.get("name", ""), av: store.get("av", Math.floor(Math.random() * FIGS)), cur: 0, phase: host ? "share" : "lobby", r: [], award: null });
function boot() {
  if (tower) closeTower(true); closeSheet(); if (net) net.close(); net = null; peers = {}; g = null;
  code = location.hash.slice(1); const lv = !code ? 0 : code.startsWith("einrichten") ? 1 : 2; nav = lv < level ? "back" : "fwd"; level = lv;
  if (!code) { document.title = DEFAULTS.title; return home(); }
  if (code.startsWith("einrichten")) return setup();
  cfg = decode(code); if (!cfg) return home(true);
  document.title = cfg.title; rounds = plan(cfg); g = store.get("g-" + code, null) || newGame(false);
  if (!Number.isInteger(g.av)) g.av = 0;
  if (!g.id) g.id = Math.random().toString(36).slice(2, 12);
  g.known = g.known || {}; g.k = g.k || {}; save(); render(); join();
}
function to(phase) { g.phase = phase; save(); render(); tell(); if (phase === "door" || phase === "final") setTimeout(sync); }

/* ---------- Live: Jedes Handy meldet seinen ganzen Stand, die anderen ziehen nach ---------- */
const LIVE = 14000, INGAME = ["turm", "door", "pick", "write", "score", "final", "award", "race"];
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
  return { id: g.id, t: Date.now(), n: g.name, v: g.av, ph: g.phase, cur: g.cur, l: w ? x.l : "", left: w ? g.end - Date.now() : 0, st: w && !!g.st, tot: total(), r: rs, aw: g.phase === "race" ? g.award : null, at: g.at || 0, k: g.k, ov: g.over || 0, q: !!ask, tw: !!tower, tb: (g.tb || {})[g.id] || null, ta: Object.fromEntries(Object.entries(g.tb || {}).filter(([k]) => k !== g.id)), tm: g.tm || null, td: !!g.td, dn: g.r.some(x => x && x.done), pi: g.pi ?? -1, pt: g.pt || 0, hr: Object.values(peers).filter(p => Date.now() - p.seen < 7000).map(p => p.id).slice(0, 40) };
}
// Letzte Nachricht beim Gehen: mehrfach senden, denn einzelne können verloren gehen.
function farewell(extra, secs) {
  if (!net) return; const n = net, m = state(), end = Date.now() + secs * 1000; net = null;
  (function again() { n.send({ ...m, ...extra, t: Date.now() }); if (Date.now() < end) setTimeout(again, 700); else setTimeout(n.close, 500); })();
}
const ver = (o, i) => (o.k && o.k[i]) || 0;
let answered = 0;
// Hört ein anderes Handy uns nicht, obwohl wir es hören, ist unsere Leitung einseitig tot: neu verbinden.
let unheard = {}, renewed = 0;
function checkHeard(m) {
  if (!Array.isArray(m.hr) || document.hidden || m.hr.includes(g.id)) { delete unheard[m.id]; return; }
  const now = Date.now(), u = unheard[m.id]; if (!u || now - u.last > 9000) { unheard[m.id] = { since: now, last: now }; return; } u.last = now;
  if (now - u.since > 6000 && now - renewed > 15000 && net) { renewed = now; unheard = {}; net.renew(); }
}
function hear(m) {
  if (!m || typeof m.id !== "string" || m.id === g.id || m.id.length > 20) return;
  const old = peers[m.id]; if (old && !(m.t > old.t)) return; // Doppelt über den zweiten Vermittler
  checkHeard(m);
  const p = peers[m.id] = { id: m.id, t: +m.t || 0, seen: Date.now(), n: text(m.n, 24) || "Jemand", v: clamp(m.v, 0, AVATARS.length - 1, 0), ph: String(m.ph), cur: clamp(m.cur, 0, cfg.rounds - 1, 0), l: ABC.includes(m.l) && String(m.l).length === 1 ? m.l : "", end: Date.now() + clamp(m.left, 0, 700000, 0), st: m.st === true, r: old ? old.r : {}, aw: null, at: +m.at || 0, ov: +m.ov || 0, nx: m.nx === true, pi: clamp(m.pi ?? -1, -1, cfg.people.length - 1, -1), pt: +m.pt || 0, k: {} };
  if (m.k && typeof m.k === "object") rounds.forEach((_, i) => { if (m.k[i]) p.k[i] = clamp(m.k[i], 0, 999, 0); });
  rounds.forEach((_, i) => { if (ver(p, i) > ver(g, i)) resetRound(i, ver(p, i), p.n); });
  if (m.r && typeof m.r === "object") for (const [i, v] of Object.entries(m.r)) if (rounds[i] && v && Array.isArray(v.a) && ver(p, i) === ver(g, i)) { p.r[i] = { a: rounds[i].cats.map((_, k) => text(v.a[k], 80)), z: Array.isArray(v.z) ? v.z : [] }; suggestFor(+i); }
  if (Array.isArray(m.aw)) p.aw = m.aw.slice(0, 40).map(a => ({ n: text(a && a.n, 90), vs: Array.isArray(a && a.vs) ? a.vs.slice(0, 4).map(v => clamp(v, 0, AVATARS.length - 1, 0)) : null, p: a && a.p !== "" ? clamp(a.p, 0, 99999, 0) : "", v: clamp(a && a.v, 0, AVATARS.length - 1, 0), own: false }));
  p.tw = m.tw === true;
  const was = towerPoints(); takeTower(p.id, m.tb); if (m.ta && typeof m.ta === "object") for (const [k, x] of Object.entries(m.ta).slice(0, 8)) if (k !== g.id && k !== p.id && k.length <= 20) takeTower(k, x);
  if (m.tb && !p.tw && old && old.tw) towerToast(); else if (was !== towerPoints() && live) live();
  takeTeams(m.tm);
  if (INGAME.includes(p.ph)) { g.known[p.id] = { n: p.n, v: p.v, p: clamp(m.tot, 0, 99999, 0), pi: p.pi, d: m.dn === true }; dropGhosts(p.pi, p.id); } else if (p.ph === "lobby") delete g.known[p.id];
  if (m.td === true && !g.td) { g.td = 1; if (g.phase === "turm") { closeSheet(); to("door"); showTeams(); } }
  // Zwei Handys mit derselben Person: Wer zuletzt gewählt hat, behält sie. Das gilt nur, solange noch nichts gewertet ist.
  if (p.pi >= 0 && p.pi === g.pi && INGAME.includes(p.ph) && ["turm", "door"].includes(g.phase) && !g.r.some(x => x && x.done) && (p.pt > g.pt || (p.pt === g.pt && p.id > g.id))) { g.pi = -1; closeSheet(); toast(`${p.n} spielt jetzt auf einem anderen Handy.`); to("lobby"); }
  save(); if (m.q === true && Date.now() - answered > 400) { answered = Date.now(); setTimeout(tell, Math.random() * 250); }
  sync();
}
// Punkte aus dem Turm: Jedes Handy sagt sie weiter, damit sie auch ankommen, wenn das Turm-Handy gerade gesperrt ist
function takeTower(id, x) {
  if (!x || !x.b || typeof x.b !== "object") return; const v = clamp(x.v, 0, 1e9, 0), mine = (g.tb = g.tb || {})[id]; if (mine && (mine.v || 0) >= v && v) return;
  const b = {}; for (const [k, n] of Object.entries(x.b).slice(0, 40)) if (k.length <= 20) b[k] = clamp(n, -999, 999, 0);
  g.tb[id] = { b, o: (Array.isArray(x.o) ? x.o : []).filter(k => typeof k === "string" && b[k] != null).slice(0, 40), v };
}
// Öffnet jemand den Link in einem zweiten Browser, bleibt vom ersten nur ein Geist. Team und Turm-Punkte hängen an der Person, nicht am Handy.
function dropGhosts(pi, id) { if (pi < 0) return; const on = new Set(mates().map(p => p.id)); for (const [k, v] of Object.entries(g.known)) if (k !== id && v.pi === pi && !v.d && !on.has(k)) delete g.known[k]; }
// Runde neu starten: Eine höhere Versionsnummer gewinnt, alte Nachrichten zählen nicht mehr.
function resetRound(i, v, who) {
  g.k[i] = v; g.r[i] = null; Object.values(peers).forEach(p => { delete p.r[i]; }); if (!INGAME.includes(g.phase)) return save();
  g.cur = i; if (who) toast(`${who} hat Runde ${i + 1} neu gestartet.`); closeSheet(); to("door");
}
// Nach einem Neustart gibt es einen anderen Buchstaben, solange noch einer frei ist.
function letterOf(i) { const v = ver(g, i), free = [...cfg.letters].filter(l => !rounds.some(x => x.letter === l)); return v && free.length ? free[(i * 7 + v - 1) % free.length] : rounds[i].letter; }
function finish() { const x = g.r[g.cur]; if (g.phase === "score" && x && rounds[g.cur].cats.every((_, k) => x.s[k] != null)) x.done = true; g.over = 1; closeSheet(); to("final"); }
function forget() { try { localStorage.removeItem("slw-g-" + code); } catch { /* egal */ } store.set("last", null); goTo(""); }
function rematch() {
  const c = encode({ ...cfg, seed: (Math.imul(cfg.seed, 1664525) + 1013904223) >>> 0 }); farewell({ nx: true }, 60);
  if (!store.get("g-" + c, null)) store.set("g-" + c, { ...newGame(g.host), id: g.id, name: g.name, av: g.av, pi: g.pi, pt: g.pt, phase: "turm" });
  store.set("last", { c, t: Date.now() }); intent = true; location.replace("#" + c);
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
  if (!g.over && ["turm", "door", "pick", "write", "score"].includes(g.phase)) { const q = mates().find(p => p.ov === 1); if (q) { toast(`${q.n} hat das Spiel beendet.`); return finish(); } }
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
// Wer ist dabei? Figuren mit Namen, ein Haken zeigt, wer bereit ist.
const born = Date.now();
function connLine() {
  const line = h("p", { class: "conn", role: "status" }), crew = h("div", { class: "crew" }), e = h("div", { class: "crewbox" }, crew, line); let was = "";
  e.upd = () => {
    const on = net && net.online(), m = mates(); line.className = "conn" + (on ? " on" : ""); line.hidden = !!on && m.length > 0;
    put(line, !on && Date.now() - born < 5000 ? "Verbinde …" : !on ? "Nicht verbunden. Stopp und Punkte bitte ansagen." : "Verbunden. Noch ist niemand sonst dabei.");
    const me = INGAME.includes(g.phase), ok = p => !["write", "score", "pick"].includes(p), l = [...(me ? [{ n: "Du", v: g.av, ok: ok(g.phase) }] : []), ...m.map(p => ({ n: p.n, v: p.v, ok: ok(p.ph) }))], sig = JSON.stringify(l);
    crew.hidden = !l.length || (l.length === 1 && me); if (sig !== was) { was = sig; crew.replaceChildren(...l.map(p => h("div", { class: "mate" + (p.ok ? " ok" : "") }, avatar(p.v, "s"), h("span", null, p.n)))); }
  }; e.upd(); return e;
}
function render() { if (tower && !canTower()) closeTower(); if (sheet && ["ask", "team"].includes(sheet.kind)) closeSheet(); ({ share, lobby, turm, door, pick, write, score, final, award, race })[g.phase](); }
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
  const con = connLine(); scene("dim"); show(bar("Alle dazuholen", () => goTo("einrichten")), h("p", { class: "dim center" }, "Mit der Handykamera scannen"), invite(), con,
    h("p", { class: "dim small center" }, "Änderst du die Einstellungen, brauchen alle einen neuen Link."), foot(btn("main", "Ich spiele mit", () => to("lobby"))));
  live = con.upd;
}
// Nach der Anmeldung kommt zuerst der Turm, es sei denn, die anderen sind schon weiter.
const enter = () => { store.set("last", { c: code, t: Date.now() }); dropGhosts(g.pi ?? -1, g.id); to(g.td ? "door" : "turm"); if (g.td) showTeams(); };
function lobby() { cfg.people.length ? whoAmI() : nameForm(); }
// Statt einen Namen einzutippen, tippt jeder auf sein Bild.
function whoAmI() {
  const con = connLine(); let sel = cfg.people.indexOf(g.name);
  const there = i => mates().find(p => p.pi === i), go = btn("main", "", () => {
    const q = there(sel), run = () => { g.pi = sel; g.pt = Math.max(Date.now(), q ? q.pt + 1 : 0); g.name = cfg.people[sel]; g.av = blank(sel); store.set("name", g.name); enter(); };
    q ? ask(`Bist du ${cfg.people[sel]}?`, `${cfg.people[sel]} ist schon auf einem anderen Handy dabei. Das fliegt dann raus.`, "Ja, das bin ich", run) : run();
  });
  const tiles = cfg.people.map((n, i) => btn("person", [avatar(blank(i)), h("b", null, n), h("small")], () => { sel = i; live(); }));
  scene("dim"); show(h("h1", { class: "center", style: "margin-top:10px" }, "Wer bist du?"), h("p", { class: "dim center" }, "Tippe dich an."), h("div", { class: "people" }, tiles), con, btn("link", "Ich stehe nicht dabei", () => nameForm()), foot(go));
  live = () => {
    con.upd(); tiles.forEach((b, i) => { const on = String(i === sel), q = !!there(i); if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on); b.classList.toggle("gone", q); put(b.lastChild, q ? "ist da" : ""); });
    go.disabled = sel < 0; put(go, sel < 0 ? "Wähle dich aus" : `Ich bin ${cfg.people[sel]}`);
  }; live();
}
function nameForm() {
  const con = connLine(), inp = h("input", { type: "text", maxlength: 24, autocomplete: "given-name", value: g.name, oninput: e => { g.name = e.target.value.trim(); store.set("name", g.name); save(); } });
  if (g.av >= FIGS) g.av = store.get("av", 0) % FIGS;
  const pickAv = AVATARS.slice(0, FIGS).map((x, i) => btn("", avatar(i), () => { g.av = i; store.set("av", i); save(); pickAv.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i))); }, { "aria-label": x[0], "aria-pressed": String(i === g.av) }));
  scene("dim"); show(h("h1", { class: "center", style: "margin-top:10px" }, cfg.title), h("p", { class: "dim center" }, `${cfg.rounds} Runden, je ${cfg.perRound} ${cfg.perRound === 1 ? "Kategorie" : "Kategorien"}`),
    h("form", { class: "paper", id: "join", onsubmit: e => { e.preventDefault(); g.name = inp.value.trim() || AVATARS[g.av][0]; g.pi = -1; store.set("name", g.name); inp.blur(); enter(); } }, h("label", { class: "f" }, "Wie heißt du?", inp), h("div", { class: "f", role: "group", "aria-label": "Figur wählen" }, h("b", null, "Wer bist du heute?"), h("div", { class: "avs" }, pickAv))), con, cfg.people.length > 0 && btn("link", "Zurück zur Auswahl", lobby), foot(h("button", { class: "main", form: "join" }, "Mitspielen")));
  live = con.upd;
}
function jokerCard(p) {
  if (p.joker == null) return null;
  const j = typeof p.joker === "number" ? JOKERS[p.joker] : ["Familienjoker", p.joker]; return h("div", { class: "joker" }, h("b", null, j[0]), j[1]);
}
function door() {
  const p = rounds[g.cur], con = connLine(), note = h("p", { class: "center note", role: "status" }); let used = false;
  const open = () => { if (used || g.phase !== "door") return; used = true; sound(0); p.joker === 3 ? to("pick") : start(letterOf(g.cur)); };
  const late = () => mates().filter(q => q.tw || ["write", "score"].includes(q.ph)).map(q => q.n);
  const leaf = btn("door", doorArt(g.cur + 1), () => { const w = late(); w.length ? ask("Schon öffnen?", `${names(w)} ${w.length > 1 ? "sind" : "ist"} noch nicht so weit.`, "Trotzdem öffnen", open) : open(); }, { "aria-label": "Türchen öffnen" });
  const bulbs = rounds.map((_, i) => { const x = g.r[i], d = x && x.done; return h("span", { class: "bulb" + (d ? " d" : "") + (i === g.cur ? " c" : "") }, d ? x.l : String(i + 1)); });
  const per = Math.ceil(bulbs.length / Math.ceil(bulbs.length / 8)), wires = []; while (bulbs.length) wires.push(h("div", { class: "wire" }, bulbs.splice(0, per)));
  const team = btn("team", "", showTeams); scene("door"); show(top(), h("div", { class: "lights", "aria-hidden": "true" }, wires), jokerCard(p),
    note, con, team, h("div", { class: "grow" }), doorBox(leaf));
  live = () => {
    team.hidden = !teams().length; put(team, teamText()); const w = late(), picking = mates().find(q => q.ph === "pick" && q.cur === g.cur); con.upd(); const pill = app.querySelector(".pill"); if (pill) put(pill, total());
    const miss = g.cur ? [] : away(); put(note, !mates().length ? miss.length ? `Es ${miss.length > 1 ? "fehlen" : "fehlt"} noch ${names(miss)}. Den QR-Code findest du im Menü.` : "Zählt gemeinsam runter und öffnet das Türchen gleichzeitig." : picking ? `${picking.n} tippt gerade den Buchstaben ein.` : mates().some(q => q.tw) ? `Turm-Runde! Das Handy von ${mates().find(q => q.tw).n} geht reihum.` : w.length ? `Wir warten noch auf ${names(w)}.` : miss.length ? `Es ${miss.length > 1 ? "fehlen" : "fehlt"} noch ${names(miss)}. Dann tippt einer aufs Türchen.` : "Alle bereit! Einer tippt aufs Türchen, dann geht es bei allen los.");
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
  const dots = p.cats.map(() => h("i")), fit = i => { const a = (x.a[i] || "").trim(); dots[i].className = a ? "f" : ""; boxes[i].classList.toggle("ok", a.normalize("NFD").toUpperCase().startsWith(x.l)); }; inputs.forEach((_, i) => fit(i));
  let rev = null;
  if (g.end - Date.now() > full) {
    const w = doorBox(h("div", { class: "door" }, doorArt(g.cur + 1)), x.l);
    rev = h("div", { class: "reveal", role: "status" }, w, h("h2", null, "")); setTimeout(() => w.classList.add("open"), 60);
  }
  scene("dim"); show(bar, p.joker != null && jokerCard(p), p.cats.map((c, i) => h("label", { class: "ans" }, h("span", null, i === p.golden && h("span", { class: "star" }, "★ "), c), boxes[i])), foot(h("div", { class: "dots", "aria-hidden": "true" }, dots), stop), rev);
  function tick() {
    const left = g.end - Date.now();
    if (rev && left <= full) { rev.remove(); rev = null; }
    if (rev) put(rev.lastChild, `Los in ${Math.min(3, Math.ceil((left - full) / 1000))}`);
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
      cards.push(() => { mark(); const sig = JSON.stringify(Object.values(peers).map(q => [q.n, valid(q, g.cur, i), q.r[g.cur] && q.r[g.cur].a[i]])); if (sig === seen) return; seen = sig; oth.replaceChildren(...Object.values(peers).filter(q => q.r[g.cur]).map(q => { const v = q.r[g.cur].a[i], bad = v && !valid(q, g.cur, i); return h("p", { class: bad ? "bad" : null }, avatar(q.v, "xs"), h("b", null, q.n + ": "), v || "–", bad && " (zählt nicht)"); })); });
      return h("div", { class: "paper score" }, h("span", { class: "dim small" }, i === p.golden && h("span", { class: "star" }, "★ zählt doppelt: "), c), a ? h("q", null, a) : h("span", { class: "none" }, "Nichts geschrieben"), oth, h("div", { class: "pts" }, b));
    }),
    p.joker === 4 && h("label", { class: "paper check", style: "flex-direction:row" }, h("input", { type: "checkbox", checked: x.b, onchange: e => { x.b = e.target.checked; save(); upd(); } }), "Ich habe gesungen: 10 Punkte extra"), foot(sum, next));
  live = () => {
    cards.forEach(f => f()); upd(); const some = Object.values(peers).some(q => q.r[g.cur]), w = mates().filter(q => q.ph === "write" && q.cur === g.cur).map(q => q.n);
    put(lead, some ? "Die Punkte sind schon ausgerechnet. Zählt deine Antwort nicht, tippe bei dir auf 0. Dann stimmt es auch bei den anderen." : w.length ? `Antworten von ${names(w)} kommen gleich.` : manual);
  }; live();
}
// Mit Teams zählt der Schnitt pro Kopf, damit auch Dreierteams und einzelne Personen fair verglichen werden.
function awardList() {
  const all = people(), t = teams(), here = [...all.values()].filter(x => !x.gone), row = (m, on) => ({ n: names(m.map(x => x.n)), v: m[0].v, vs: m.map(x => x.v).slice(0, 4), p: Math.round(on.reduce((s, x) => s + x.p, 0) / on.length), own: false });
  if (!t.length) return here.map(x => ({ n: x.n, v: x.v, p: x.p, own: false }));
  const rest = [...all.keys()].filter(id => !t.flat().includes(id)).map(id => [id]);
  // Wer ohne eigenes Handy im Team ist, steht mit auf dem Treppchen, zählt aber nicht in den Schnitt
  return [...t, ...rest].map(ids => ids.map(id => all.get(id)).filter(Boolean)).map(m => [m, m.filter(x => !x.gone)]).filter(x => x[1].length).map(x => row(...x));
}
// Von Hand: Namen, Teams und Turm-Punkte stehen schon da, nur die Punkte ohne Handy muss jemand ergänzen
function handList() {
  const ri = rankInfo(), all = new Map([...cast()].map(([id, x]) => [id, x.gone ? { ...x, p: ri ? Math.max(0, ri.b[id] || 0) : "" } : x])), t = teams().map(l => l.map(id => all.get(id)).filter(Boolean)).filter(l => l.length), used = new Set(teams().flat());
  return [...t, ...[...all].filter(([id]) => !used.has(id)).map(([, x]) => [x])].map(m => { const w = m.filter(x => x.p !== ""); return { n: names(m.map(x => x.n)), v: m[0].v, vs: m.map(x => x.v).slice(0, 4), p: w.length ? Math.round(w.reduce((q, x) => q + x.p, 0) / w.length) : "", own: false, auto: true }; });
}
function final() {
  const con = connLine(), note = h("p", { class: "lead", role: "status" }), go = btn("main", "Siegerehrung für alle starten", () => {
    const w = mates().filter(p => !["final", "award", "race"].includes(p.ph)).map(p => p.n); const run = () => { g.award = awardList(); g.at = Date.now(); to("race"); }; w.length ? ask("Schon starten?", `${names(w)} ${w.length > 1 ? "sind" : "ist"} noch nicht fertig.`, "Trotzdem starten", run) : run();
  }), hand = btn(g.host ? "main" : "second", "Punkte aller eintragen", () => { if (Object.keys(g.known).length) g.award = awardList(); to("award"); });
  const missing = rounds.filter((_, i) => !(g.r[i] && g.r[i].done)).length;
  const big = h("div", { class: "big num" }, String(total())), extra = h("p", { class: "dim small" }), team = h("p", { class: "team" });
  scene("end"); show(h("div", { class: "top" }, h("span", null, "Endstand"), iconBtn("menu", "Menü", menu)), h("div", { class: "ball" }, avatar(g.av, "m"), h("h2", null, g.name), big, h("p", null, "Punkte")),
    h("div", { class: "paper sum" }, note, con, team, extra, missing > 0 && h("p", { class: "dim small" }, `Nicht gewertete Runden: ${missing}`)), clearFoot(go, hand));
  live = () => {
    team.hidden = !teams().length; put(team, teamText()); put(big, String(total())); extra.hidden = !towerPoints(); put(extra, `Davon ${towerPoints()} aus der Turm-Runde`);
    const l = Object.values(g.known), w = mates().filter(p => !["final", "award", "race"].includes(p.ph)).map(p => p.n); con.upd(); go.hidden = !l.length; hand.className = l.length ? "second" : g.host ? "main" : "second"; put(hand, l.length ? "Punkte ändern" : "Punkte aller eintragen");
    put(note, w.length ? `Wir warten noch auf ${names(w)}.` : l.length ? "Alle fertig! Einer startet die Siegerehrung für alle." : g.host ? "Lass dir von allen die Punkte sagen und starte die Siegerehrung." : "Sag deine Punkte an. Die Siegerehrung läuft auf dem Handy, das das Spiel eingerichtet hat.");
  }; live();
}
function award() {
  if ((!g.award || g.award.every(a => a.auto)) && cast().size > 1) g.award = handList();
  else if (!g.award) g.award = [{ n: g.name, v: g.av, p: total() }, { n: "", p: "" }, { n: "", p: "" }];
  else if (g.award[0]) { g.award[0].p = g.award[0].own === false ? g.award[0].p : total(); }
  const box = h("div", { class: "paper" }), go = btn("main", "Schlittenrennen starten", () => { g.at = Date.now(); to("race"); });
  const ok = () => { go.disabled = g.award.filter(a => a.n.trim() && a.p !== "").length < 2; save(); };
  const row = (a, i) => h("div", { class: "row" }, h("input", { type: "text", maxlength: 90, placeholder: "Name", "aria-label": "Name", value: a.n, oninput: e => { a.auto = false; a.n = e.target.value; ok(); } }),
    h("input", { type: "number", inputmode: "numeric", min: 0, placeholder: "Punkte", "aria-label": "Punkte", style: "width:110px;flex:none", value: a.p, oninput: e => { a.auto = false; a.p = e.target.value === "" ? "" : clamp(e.target.value, 0, 99999, 0); if (!i) a.own = false; ok(); } }));
  box.append(...g.award.map(row));
  scene("dim"); show(bar("Punkte aller", () => { nav = "back"; to("final"); }, iconBtn("menu", "Menü", menu)), h("p", { class: "dim" }, teams().length ? "Stimmen die Punkte? Bei Teams zählt der Schnitt pro Kopf. Wer kein Handy hat, zählt hier mit seinen Turm-Punkten." : "Trage die Endstände ein."), box, btn("second", "Weitere Person", () => { const a = { n: "", p: "" }; g.award.push(a); const r = row(a, 1); box.append(r); r.querySelector("input").focus(); ok(); }), foot(go)); ok();
}
const faces = (x, c) => x.vs && x.vs.length > 1 ? h("div", { class: "duo" }, x.vs.map(v => avatar(v, "s"))) : avatar(x.v ?? 0, c);
function race() {
  const rows = g.award.filter(a => a.n.trim() && a.p !== ""), max = Math.max(1, ...rows.map(a => a.p)), rk = ranking(rows), win = rk.filter(x => x.rank === 1).map(x => x.n);
  const sleds = rows.map((_, i) => h("span", { class: "sled", "aria-hidden": "true" }, sledArt(i, rows[i].v ?? i, rows[i].vs)));
  const out = h("div", { style: "display:flex;flex-direction:column;gap:16px" });
  scene("dim"); if (store.get("last", {})?.c === code) store.set("last", null); show(h("div", { class: "top" }, h("span", null, "Siegerehrung"), iconBtn("menu", "Menü", menu)), teams().length > 0 && h("p", { class: "dim center" }, "Gewertet wird der Schnitt pro Kopf."), h("div", { class: "lanes" }, rows.map((a, i) => h("div", { class: "lane" }, h("span", null, a.n), h("div", { class: "track" }, sleds[i])))), out);
  setTimeout(() => sleds.forEach((s, i) => { s.style.left = rows[i].p / max * 100 + "%"; }), 400);
  setTimeout(() => {
    if (g.phase !== "race" || !out.isConnected) return; sound(2); golden = true;
    out.append(h("h2", { role: "status" }, win.length > 1 || rk[0].vs?.length > 1 ? `${names(win)} gewinnen!` : `${win[0]} gewinnt!`),
      h("div", { class: "podium" }, [rk[1], rk[0], rk[2]].filter(Boolean).map(x => h("div", { class: "pod r" + x.rank }, faces(x, "m"), h("span", null, x.n), h("div", null, x.rank + ".", h("small", { class: "num" }, `${x.p} P.`))))),
      rk.length < 4 ? "" : h("div", { class: "paper" }, rk.slice(3).map(x => h("div", { class: "place" }, h("b", null, x.rank + "."), h("span", { class: "row", style: "overflow-wrap:anywhere" }, faces(x, "s"), x.n), h("span", { class: "num" }, `${x.p} P.`)))),
      cfg.endText ? h("h2", { class: "center" }, cfg.endText) : "", btn("main", "Revanche für alle", rematch), btn("second", "Rennen wiederholen", race), btn("second", "Punkte korrigieren", () => to("award")), btn("link", "Neues Spiel einrichten", () => { goTo("einrichten"); }));
    out.scrollIntoView({ behavior: "smooth", block: "start" });
  }, calm() ? 500 : 4000);
}
/* ---------- Menü: schiebt sich über das Spiel, das darunter weiterläuft ---------- */
let sheet = null;
function closeSheet() { if (!sheet) return; const d = sheet.el; sheet = null; d.close(); d.remove(); }
function openSheet(kind, title, ...kids) {
  closeSheet(); const el = h("dialog", { class: "sheet", "aria-label": title }, h("div", { class: "grab", "aria-hidden": "true" }), h("div", { class: "in" }, h("div", { class: "top" }, h("h2", null, title), h("span", { id: "mt", class: "num" }), iconBtn("close", "Schließen", closeSheet)), kids));
  el.addEventListener("click", e => { if (e.target === el) closeSheet(); }); el.addEventListener("cancel", e => { e.preventDefault(); closeSheet(); });
  let y0 = null, dy = 0; // Nach unten wischen schließt
  el.addEventListener("touchstart", e => { y0 = el.scrollTop < 2 && !e.target.closest(".who") ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  el.addEventListener("touchmove", e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = dy > 6 ? `translateY(${dy}px)` : ""; }, { passive: true });
  el.addEventListener("touchend", () => { if (dy > 90) closeSheet(); else el.style.transform = ""; y0 = null; });
  document.body.append(el); sheet = { kind, el }; el.tabIndex = -1; el.showModal(); el.focus(); return el;
}
function ask(title, body, yes, fn, back) {
  openSheet("ask", title, h("p", null, body), btn("main", yes, () => { closeSheet(); fn(); }), btn("second", "Abbrechen", back || closeSheet));
}
function toast(t) { document.querySelectorAll(".toast").forEach(e => e.remove()); const e = h("div", { class: "toast", role: "status" }, t); document.body.append(e); setTimeout(() => e.remove(), 4500); }
const STATUS = { turm: "beim Turm", door: "bereit", pick: "wählt den Buchstaben", write: "schreibt", score: "wertet aus", final: "fertig", award: "fertig", race: "fertig", left: "hat verlassen", lobby: "kommt dazu", share: "kommt dazu" };
function menu() {
  const list = h("div", { class: "who" }), acts = h("div", { class: "acts" }); let was = "", wasA = "";
  const item = (icon, label, sub, fn, off) => h("button", { type: "button", class: "act", onclick: fn, disabled: !!off }, art(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ACT[icon]}"/></svg>`), h("span", null, h("b", null, label), h("small", null, sub)));
  openSheet("menu", "Menü", list, acts);
  sheet.live = () => {
    const alive = new Set(near().map(p => p.id)), ids = new Set([...Object.keys(g.known), ...near().map(p => p.id)]);
    const rows = [{ v: g.av, n: g.name + " (du)", p: total(), s: STATUS[g.phase], on: !!net && net.online() }, ...[...ids].map(id => { const p = peers[id], k = g.known[id], on = alive.has(id) && p.ph !== "left"; return { v: (k || p).v || 0, n: (k || p).n, p: k ? k.p : 0, s: on ? (p.tw ? "baut am Turm" : STATUS[p.ph] || "") : p && p.ph === "left" ? STATUS.left : "nicht verbunden", on }; }), ...[...people().values()].filter(x => x.gone).map(x => ({ v: x.v, n: x.n, p: 0, s: "noch nicht dabei", on: false }))].sort((a, b) => b.p - a.p);
    const sig = JSON.stringify(rows); if (sig !== was) { was = sig; list.replaceChildren(...rows.map(x => h("div", { class: "p" + (x.on ? " on" : "") }, avatar(x.v, "s"), h("span", null, h("b", null, x.n), h("small", null, x.s)), h("strong", { class: "num" }, String(x.p))))); }
    const x = g.r[g.cur], running = g.phase === "write" || (g.phase === "score" && !(x && x.done)), ended = ["final", "award", "race"].includes(g.phase), anyDone = g.r.some(y => y && y.done);
    const sa = [canTower(), running, ended, anyDone, g.phase === "write"].join(); if (sa === wasA) return; wasA = sa;
    acts.replaceChildren(
      item("invite", "Mitspieler einladen", "QR-Code und Link zeigen", () => { openSheet("invite", "Mitspieler einladen", invite(), btn("link", "Zurück zum Menü", menu)); }),
      item("edit", "Punkte korrigieren", g.phase === "write" ? "Geht nach dieser Runde" : anyDone ? "Frühere Runden ansehen und ändern" : "Noch keine Runde gewertet", fixes, g.phase === "write" || !anyDone),
      // Ein Platz für beides, damit „Beenden“ auch auf kleinen Handys sichtbar bleibt
      canTower() ? item("tower", "Turm bauen", "Ein Handy geht reihum, Punkte zählen mit", towerInfo)
        : item("again", "Runde neu starten", running ? "Für alle, mit neuem Buchstaben" : "Geht nur, während eine Runde läuft", () => ask("Runde neu starten?", `Alle Antworten aus Runde ${g.cur + 1} werden gelöscht. Das gilt für alle.`, "Für alle neu starten", () => resetRound(g.cur, ver(g, g.cur) + 1), menu), !running),
      h("div", { class: "pair" }, item("leave", "Verlassen", "Nur für dich", () => leave(menu)),
      item("end", "Beenden", "Für alle", stopAll)));
  }; sheet.live();
}
function leave(back) { ask("Spiel verlassen?", "Die anderen spielen weiter. Über „Weiterspielen“ auf der Startseite kommst du zurück.", "Verlassen", () => { store.set("last", { c: code, t: Date.now() }); farewell({ ph: "left" }, 1.5); goTo(""); }, back); }
const ACT = { invite: "M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M19 8v6M16 11h6", edit: "M4 20l1-4L16 5l3 3L8 19zM13.500 7.500l3 3", again: "M20 11a8 8 0 10-2 6M20 5v6h-6", tower: "M8 21h8v-5H8zM6 16h12v-5H6zM9 11h6V6H9zM12 6V3", leave: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9", end: "M12 3a9 9 0 100 18 9 9 0 000-18zM9 9l6 6M15 9l-6 6" };
function fixes() {
  openSheet("fix", "Punkte korrigieren", rounds.map((_, i) => { const x = g.r[i], d = x && x.done, free = !d && !mates().length && !g.over; return h("button", { type: "button", class: "jump num", disabled: !d && !free, onclick: () => { closeSheet(); g.cur = i; to(d ? "score" : "door"); } }, h("span", null, `Runde ${i + 1}${d ? ", " + x.l : ""}`), h("span", null, d ? `${roundPoints(rounds[i], x.s, x.b)} Punkte` : "offen")); }), btn("link", "Zurück zum Menü", menu));
}
function stopAll() {
  const ended = ["final", "award", "race"].includes(g.phase), quit = () => { closeSheet(); farewell({ ov: 2 }, 6); forget(); };
  openSheet("ask", "Für alle beenden?", h("p", null, ended ? "Alle kommen zurück zum Start. Der Spielstand wird gelöscht." : "Eine noch nicht ausgewertete Runde zählt nicht mit."),
    !ended && btn("main", "Beenden mit Siegerehrung", finish), btn(ended ? "main" : "second", ended ? "Beenden" : "Ohne Siegerehrung abbrechen", quit), btn("link", "Doch weiterspielen", closeSheet));
}

/* ---------- Turm: Weihnachts-Stapeln. Ein Handy geht reihum, die Punkte landen bei allen ---------- */
// Der Turm liegt unverändert in stapeln/. Er bekommt die Namen über seinen eigenen Speicher und gibt die Zahlen über window.stapeln zurück.
const TKEY = "weihnachts-stapeln-1", canTower = () => ["turm", "door", "final"].includes(g.phase);
let tower = null;
const towerToast = () => { if (!g.td) return live && live(); const n = towerPoints(); toast(n ? `Turm-Runde: ${n} Bonuspunkte für dich` : "Die Turm-Runde ist vorbei"); if (live) live(); };
function towerInfo() {
  const busy = mates().find(p => p.tw);
  openSheet("tower", "Noch einmal zum Turm", h("p", null, busy ? `${busy.n} hat den Turm gerade offen. Baut am besten dort zusammen weiter.` : "Ihr baut gemeinsam einen Turm. Dieses Handy geht reihum, jeder legt drei Teile."),
    h("ul", { class: "tpts" }, [["+2", "für jedes Teil, das liegen bleibt"], ["+5", "extra für einen perfekten Treffer"], ["−10", "wenn der Turm bei dir umfällt"]].map(x => h("li", null, h("b", { class: "num" }, x[0]), x[1]))),
    btn(busy ? "second" : "main", busy ? "Trotzdem hier bauen" : "Turm bauen", openTower),
    cast().size > 2 ? btn("link", teams().length ? "Teams ansehen oder ändern" : "Teams bilden", () => teamSheet()) : btn("link", "Abbrechen", closeSheet));
}
function openTower() {
  closeSheet(); if (tower) return; let s = null; try { s = JSON.parse(localStorage.getItem(TKEY)); } catch { /* neu anfangen */ }
  if (!s || s.slw !== code || !Array.isArray(s.players)) { const o = s || {}; s = { slw: code, players: [], shame: [], record: 0, tower: null, lives: 3, turn: null, next: null, sabs: {}, last: null, zone: 0, sleigh: 8, mute: !!o.mute || !!store.get("mute", false), fx: o.fx || "normal", music: o.music !== false, song: 0, leise: 3, rot: !!o.rot }; g.tn = {}; g.tr = {}; g.tz = {}; }
  seat(s.players); save(); try { localStorage.setItem(TKEY, JSON.stringify(s)); } catch { /* egal */ }
  const f = h("iframe", { src: "stapeln/index.html?v=" + VERSION, title: "Weihnachts-Stapeln", allow: "autoplay; fullscreen" }), start = g.phase === "turm", head = h("h2", null, "Turm-Runde"), strip = h("div", { class: "strip" }), done = start ? btn("ready", "Fertig", towerDone) : h("span", { class: "sp" });
  const el = h("div", { class: "tower" }, h("div", { class: "top nav" }, iconBtn("back", "Turm verlassen", leaveTower), head, done), strip, f);
  document.body.append(el); tower = { el, f, n: 0, head, strip, done, turn: undefined, sig: "", timer: setInterval(readTower, 1000) }; drawStrip(); awake(); tell();
}
// Jede Person bekommt genau einen Namen im Turm. Doppelte Namen werden nummeriert. Wer später dazukommt, steht nach dem nächsten Zug in der Liste.
function seat(players) {
  g.tn = g.tn || {}; for (const [id, x] of people()) {
    if (g.tn[id]) continue; const base = String(x.n).trim().slice(0, 12) || "Jemand"; let t = base, i = 2; const used = y => players.some(p => p.name.toLowerCase() === y.toLowerCase()); while (used(t)) t = base + " " + i++;
    g.tn[id] = t; players.push({ name: t, laid: 0 });
  }
}
// Rangliste über dem Turm, damit alle sehen, wer gerade vorn liegt
function drawStrip() {
  const all = people(), l = towerRank().filter(built), sig = JSON.stringify([l, g.tr]); if (!tower || sig === tower.sig) return; tower.sig = sig;
  tower.strip.replaceChildren(...(l.length ? l.map((id, i) => h("span", { class: "rk" + (i ? "" : " first") }, h("b", null, i + 1 + "."), avatar(all.get(id).v, "xs"), h("span", null, all.get(id).n), h("b", { class: "num" }, pts(g.tr[id][0])))) : [h("span", { class: "rk hint" }, "Die Rangliste: Wer die meisten Punkte holt, ist Erster")]));
}
function readTower() {
  if (!tower) return; let S; try { S = tower.f.contentWindow.stapeln.S; } catch { S = null; }
  if (!S) { if (++tower.n === 12) toast("Der Turm lädt nicht. Prüfe das Internet."); return; }
  seat(S.players);
  // Jeder begonnene Zug ist ein neues Objekt. So lässt sich zählen, wer wie oft dran war.
  if (tower.turn === undefined) tower.turn = S.turn; else if (S.turn && S.turn !== tower.turn) { tower.turn = S.turn; const id = Object.keys(g.tn).find(k => g.tn[k] === S.turn.name); if (id) { g.tz = g.tz || {}; g.tz[id] = (g.tz[id] || 0) + 1; save(); } }
  const b = {}; g.tr = {}; for (const [id, n] of Object.entries(g.tn)) { const p = S.players.find(x => x.name === n); if (!p) continue; const raw = (p.laid || 0) * 2 + (p.perf || 0) * 5 - (p.crash || 0) * 10; b[id] = clamp(raw, -999, 999, 0); g.tr[id] = [raw, p.top || 0, (p.laid || 0) + (p.lost || 0) + (p.crash || 0)]; }
  g.tb = g.tb || {}; const o = towerRank().filter(built); if (JSON.stringify([b, o]) !== JSON.stringify([(g.tb[g.id] || {}).b, (g.tb[g.id] || {}).o])) { g.tb[g.id] = { b, o, v: ((g.tb[g.id] || {}).v || 0) + 1 }; save(); tell(); }
  const even = !S.turn && o.length > 1 && o.length === people().size && !behind().length; put(tower.head, even ? "Alle waren dran!" : "Turm-Runde"); tower.done.classList.toggle("now", even); drawStrip();
}
const built = id => ((g.tr || {})[id] || [0, 0, 0])[2] > 0, anyBuilt = () => [...people().keys()].some(built), pts = n => String(n).replace("-", "−");
// Wer hatte weniger Züge als die anderen?
const behind = () => { const all = people(), z = [...all.keys()].map(id => (g.tz || {})[id] || 0), max = Math.max(0, ...z); return [...all].filter(([id]) => ((g.tz || {})[id] || 0) < max).map(([id, x]) => ({ id, n: x.n })); };
// Zurück aus dem Turm mitten im Spiel: Ab drei Leuten Teams vorschlagen, falls es noch keine gibt
function leaveTower() { closeTower(); if (g.phase === "door" && !teams().length && cast().size > 2 && anyBuilt()) rankSheet(); }
// Turm am Anfang: „Fertig“ führt zur Rangliste und von dort zu den Teams
function towerDone() {
  readTower(); if (!anyBuilt()) return ask("Noch hat niemand gebaut", "Dann gibt es keine Rangliste für die Teams.", "Turm verlassen", () => closeTower(true));
  const zero = [...people()].filter(([id]) => !built(id)).map(([, x]) => x.n), less = behind().filter(x => built(x.id)).map(x => x.n), go = () => { closeTower(true); rankSheet(); }, say = (l, t) => l.length ? `${names(l)} ${l.length > 1 ? "waren" : "war"} ${t}. ` : "";
  zero.length || less.length ? ask("Schon fertig?", say(zero, "noch nicht dran") + say(less, "seltener dran als die anderen"), "Trotzdem zur Rangliste", go) : go();
}
const toTeams = () => anyBuilt() ? rankSheet() : cast().size > 2 ? teamSheet() : towerOver();
// Wer ist Erster, wer Letzter? Mit Punkten, bevor daraus Teams werden
function rankSheet() {
  const all = people(), ri = rankInfo(), l = ri ? ri.o : [], many = cast().size > 2, start = g.phase === "turm";
  openSheet("team", "Rangliste vom Turm", h("div", { class: "who rank" }, l.filter(id => all.has(id)).map((id, i) => h("div", { class: "p" }, h("b", { class: "no num" }, i + 1 + "."), avatar(all.get(id).v, "s"), h("span", null, h("b", null, all.get(id).n)), h("strong", { class: "num" }, `${pts(ri.b[id])} P.`)))),
    h("p", { class: "dim small" }, many ? "+2 für jedes liegende Teil, +5 für perfekt, −10 fürs Umwerfen. Bei Gleichstand zählt, wer höher gebaut hat. Jetzt spielt der Erste mit dem Letzten, der Zweite mit dem Vorletzten und so weiter." : "Für Teams braucht ihr mindestens drei Leute."),
    many ? btn("main", "Daraus Teams bilden", () => teamSheet(true)) : btn("main", start ? "Weiter zum ersten Türchen" : "Alles klar", start ? towerOver : closeSheet), canTower() && btn("link", "Weiter am Turm bauen", openTower));
}
// Der Turm ist vorbei: Alle Handys gehen weiter zum ersten Türchen
function towerOver() { g.td = 1; closeSheet(); to("door"); }
const towerArt = () => art(`<svg class="stack" viewBox="0 0 200 150" aria-hidden="true"><path d="M100 4l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd06a"/><g transform="rotate(-4 100 52)"><rect x="76" y="36" width="48" height="32" rx="4" fill="#5fbf97"/><path d="M96 36h8v32h-8z" fill="#fff9ed"/></g><g transform="rotate(3 100 86)"><rect x="60" y="69" width="80" height="34" rx="4" fill="#c8322b"/><path d="M95 69h10v34H95zM60 82h80v8H60z" fill="#ffd06a"/></g><rect x="46" y="104" width="108" height="38" rx="4" fill="#7ea6ea"/><path d="M93 104h14v38H93z" fill="#fff9ed"/><path d="M14 143h172" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`);
function turm() {
  const con = connLine(), note = h("p", { class: "center note", role: "status" });
  const go = btn("main", "", () => anyBuilt() ? toTeams() : openTower()), more = btn("second", "", () => anyBuilt() ? openTower() : teamSheet()), skip = btn("link", "Ohne Turm weiter", () => mates().length || cast().size > 2 ? ask("Ohne Turm weiter?", "Dann gibt es keine Teams und jeder spielt für sich. Das gilt für alle.", "Für alle weiter", towerOver) : towerOver()), low = foot(go, more, skip);
  scene("dim"); show(h("div", { class: "top" }, h("span", null, "Erst der Turm"), iconBtn("menu", "Menü", menu)), towerArt(), h("p", { class: "lead center" }, "Ein Handy geht reihum, jeder legt drei Teile."), h("p", { class: "dim small center" }, "Wer die meisten Punkte holt, ist Erster. Danach spielt der Erste mit dem Letzten im Team, der Zweite mit dem Vorletzten."), con, note, low);
  live = () => {
    con.upd(); const busy = mates().find(p => p.tw), mine = anyBuilt(), other = !mine && mates().find(p => g.tb && g.tb[p.id] && (g.tb[p.id].o || []).length), w = away(), many = cast().size > 2;
    low.hidden = !!busy; put(go, mine ? "Zur Rangliste" : "Turm bauen"); more.hidden = !mine && !many; put(more, mine ? "Weiter am Turm bauen" : "Teams selbst auswählen");
    put(note, busy ? `Das Handy von ${busy.n} geht gerade reihum. Danach siehst du hier dein Team.` : other ? `${other.n} hat den Turm auf dem Handy und bildet gleich die Teams.` : w.length ? `${names(w)} ${w.length > 1 ? "können" : "kann"} auch ohne eigenes Handy schon mitbauen.` : mates().length ? "Alle da? Dann startet einer den Turm." : many ? "" : "Für Teams braucht ihr mindestens drei Leute."); note.hidden = !note.textContent;
  }; live();
}
function closeTower(quiet) { if (!tower) return; readTower(); clearInterval(tower.timer); tower.el.remove(); tower = null; tell(); if (quiet !== true) towerToast(); }

/* ---------- Teams aus der Turm-Rangliste ---------- */
// g.tm = { v: Fassung, t: [[id, id], …] }. Die höchste Fassung gilt für alle und wird von jedem Handy weitergesagt.
// Schlüssel einer Person: Platz in der Namensliste, sonst die Nummer des Handys. So bleibt das Team auch bei einem Handywechsel.
const keyOf = id => { const pi = id === g.id ? g.pi : g.known[id] && g.known[id].pi; return pi >= 0 ? "p" + pi : id; };
// Alle, die mitspielen: ich, die anderen Handys und alle Eingetragenen, die noch kein Handy verbunden haben (gone)
const people = () => {
  const m = new Map([[keyOf(g.id), { n: g.name, v: g.av, p: total() }]]);
  for (const [id, k] of Object.entries(g.known)) { const q = keyOf(id), was = m.get(q); if (!was || (q !== keyOf(g.id) && k.p > was.p)) m.set(q, { n: k.n, v: k.v || 0, p: k.p, gone: k.far }); }
  cfg.people.forEach((n, i) => { if (!m.has("p" + i)) m.set("p" + i, { n, v: blank(i), p: 0, gone: true }); }); return m;
};
const away = () => [...people().values()].filter(x => x.gone).map(x => x.n);
// Wer kommt in die Teams? Fehlende nur, wenn sie am Turm mitgebaut haben oder es gar keinen Turm gab
const cast = () => { const ri = rankInfo(); return new Map([...people()].filter(([id, x]) => !x.gone || !ri || ri.o.includes(id))); };
const norm = id => id === g.id || g.known[id] ? keyOf(id) : id;
const teams = () => ((g.tm && g.tm.t) || []).map(l => [...new Set(l.map(norm))]);
const myTeam = () => { const all = people(), me = keyOf(g.id), t = teams().find(x => x.includes(me)); return t ? t.filter(id => id !== me && all.has(id)).map(id => all.get(id).n) : null; };
const teamText = () => { const m = myTeam(); return !teams().length ? "" : m && m.length ? `Dein Team: ${names(["du", ...m])}` : "Du spielst allein gegen die Teams"; };
function takeTeams(x) {
  if (!x || !Array.isArray(x.t) || !Number.isSafeInteger(x.v) || x.v < 1) return; const t = x.t.slice(0, 20).filter(Array.isArray).map(l => l.slice(0, 4).filter(i => typeof i === "string" && i.length <= 20)).filter(l => l.length), mine = JSON.stringify(t), now = JSON.stringify((g.tm && g.tm.t) || []);
  if (g.tm && (x.v < g.tm.v || (x.v === g.tm.v && mine <= now))) return;
  // Gäste stehen nicht im Spiellink. Ihre Namen kommen mit, damit das Team auch stimmt, wenn ihr Handy gerade gesperrt ist.
  g.tm = { v: x.v, t, n: {} }; for (const id of t.flat()) { const e = x.n && Array.isArray(x.n[id]) ? x.n[id] : null; if (!e || /^p\d\d?$/.test(id)) continue; const n = text(e[0], 24) || "Jemand", v = clamp(e[1], 0, AVATARS.length - 1, 0); g.tm.n[id] = [n, v]; if (id !== g.id && !g.known[id]) g.known[id] = { n, v, p: 0, pi: -1, far: true }; }
  if (mine !== now) { if (g.td || !t.length) toast(t.length ? teamText() : "Die Teams sind aufgelöst"); if (live) setTimeout(() => live && live()); }
}
function setTeams(t) { const all = people(); g.tm = { v: ((g.tm && g.tm.v) || 0) + 1, t, n: Object.fromEntries(t.flat().filter(id => !/^p\d\d?$/.test(id)).map(id => [id, [all.get(id).n, all.get(id).v]])) }; save(); tell(); closeSheet(); toast(t.length ? teamText() : "Die Teams sind aufgelöst"); if (live) live(); }
// Reihenfolge im Turm: die meisten Punkte, bei Gleichstand der höchste eigene Stein. Wer nicht gebaut hat, steht hinten.
const towerRank = () => [...people().keys()].sort((a, b) => { const x = (g.tr || {})[a], y = (g.tr || {})[b], X = x && x[2] ? x : [-1e6, 0], Y = y && y[2] ? y : [-1e6, 0]; return Y[0] - X[0] || Y[1] - X[1] || (a < b ? -1 : 1); });
// Die Rangliste kommt vom Handy, auf dem der Turm stand, und gilt auf allen gleich
const rankInfo = () => { const l = anyBuilt() ? [{ b: Object.fromEntries(Object.entries(g.tr).map(([k, x]) => [k, x[0]])), o: towerRank().filter(built) }] : Object.values(g.tb || {}).filter(x => x.o && x.o.length); return l.sort((a, b) => b.o.length - a.o.length)[0] || null; };
const rankText = id => { const ri = rankInfo(), i = ri ? ri.o.indexOf(id) : -1; return !ri ? "" : i < 0 ? "nicht gebaut" : `${i + 1}. mit ${pts(ri.b[id])} P.`; };
// Nach dem Turm sehen alle auf ihrem Handy, wer mit wem spielt und warum
function showTeams() {
  if (!teams().length) return; const box = h("div", { class: "teams" }); let was = "";
  openSheet("team", "Eure Teams", box, btn("main", "Los geht’s", closeSheet), btn("link", "Teams ändern", () => teamSheet()));
  // Punkte und Namen können einen Moment nach den Teams ankommen
  sheet.live = () => {
    const all = people(), me = keyOf(g.id), t = teams(), sig = JSON.stringify([t, me, t.flat().map(id => [all.has(id) && all.get(id).n, rankText(id)])]); if (sig === was) return; was = sig; if (!t.length) return closeSheet();
    box.replaceChildren(...t.map((l, i) => h("div", { class: "tm" + (l.includes(me) ? " me" : "") }, h("small", null, l.includes(me) ? "Dein Team" : `Team ${i + 1}`), h("div", null, l.filter(id => all.has(id)).map(id => h("span", { class: "face" }, avatar(all.get(id).v, "s"), h("b", null, all.get(id).n), rankText(id) && h("small", null, rankText(id))))))));
  }; sheet.live();
}
function teamSheet(fresh) {
  const all = cast(), ri = rankInfo(), rank = ri ? [...ri.o.filter(id => all.has(id)), ...[...all.keys()].filter(id => !ri.o.includes(id))] : [...all.keys()], had = teams().length > 0, ranked = !!ri; let sel = null; for (const [id, x] of people()) if (teams().flat().includes(id)) all.set(id, x);
  let t = had && !fresh ? teams().map(l => l.filter(id => all.has(id))).filter(l => l.length) : pairTeams(rank); for (const id of all.keys()) if (!t.flat().includes(id)) t.push([id]);
  const box = h("div", { class: "teams" }), at = id => t.find(l => l.includes(id));
  const tap = id => () => {
    if (!sel || sel === id) sel = sel ? null : id;
    else { const a = at(sel), b = at(id), i = a.indexOf(sel), k = b.indexOf(id); a[i] = id; b[k] = sel; sel = null; } draw();
  };
  const draw = () => box.replaceChildren(...t.map((l, i) => h("div", { class: "tm" }, h("small", null, `Team ${i + 1}`), h("div", null, l.map(id => btn("face", [avatar(all.get(id).v, "s"), h("b", null, all.get(id).n), ranked && h("small", null, rankText(id))], tap(id), { "aria-pressed": String(sel === id) })),
    sel && at(sel) !== l && l.length < 4 && btn("plus", "+", () => { const a = at(sel); a.splice(a.indexOf(sel), 1); l.push(sel); t = t.filter(x => x.length); sel = null; draw(); }, { "aria-label": `In Team ${i + 1} verschieben` })))));
  draw(); const start = g.phase === "turm", none = () => { if (had) setTeams([]); closeSheet(); if (start) towerOver(); };
  openSheet("team", had ? "Eure Teams" : "Teams für Stadt, Land", h("p", { class: "dim small" }, "Passt etwas nicht? Tippe zwei Personen an, dann tauschen sie den Platz."), box,
    btn("main", had ? "Teams übernehmen" : "So spielen", () => { setTeams(t); if (start) towerOver(); }), had && !fresh && ranked && btn("second", "Neu aus dem Turm bilden", () => teamSheet(true)), btn("link", had ? "Teams auflösen" : "Ohne Teams spielen", none));
}

/* ---------- Schnee, bei der Siegerehrung goldenes Konfetti ---------- */
(function snow() {
  if (calm()) return;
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
  if (store.get("mute", false)) { if (k === 1 && navigator.vibrate && !store.get("still", false)) navigator.vibrate([200, 100, 200]); return; }
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    if (k === 1 && navigator.vibrate && !store.get("still", false)) navigator.vibrate([200, 100, 200]);
    [[660], [880, 660], [523, 659, 784, 1047]][k].forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + i * .18; o.frequency.value = f; v.gain.setValueAtTime(.18, t); v.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .9); });
  } catch { /* ohne Ton weiter */ }
}
function awake() { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").catch(() => {}); }
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (net) { net.wake(); tell(true); } if (g && g.phase === "write") awake(); });
addEventListener("online", () => { if (net) net.wake(); });
// Zurück-Geste mitten im Spiel: nachfragen statt rauswerfen. Ein anderer Spiellink darf sich öffnen.
addEventListener("hashchange", () => {
  const to = location.hash.slice(1), wanted = intent; intent = false;
  if (!wanted && g && to !== code && INGAME.includes(g.phase) && !decode(to)) { history.pushState(null, "", "#" + code); return leave(); }
  boot();
});
// Der Rahmen endet immer über der Tastatur, damit Stopp-Knopf und Eingabefeld sichtbar bleiben.
const vv = window.visualViewport;
function fitView() {
  if (!vv || vv.scale > 1.02) return; const r = document.documentElement, kb = innerHeight - vv.height > 120 || (r.dataset.max && r.dataset.max - vv.height > 160 && matchMedia("(pointer:coarse)").matches);
  if (!kb) r.dataset.max = vv.height; r.style.setProperty("--vh", vv.height + "px"); r.style.setProperty("--vt", vv.offsetTop + "px"); document.body.classList.toggle("kb", !!kb);
  const a = document.activeElement; if (kb && a && a.closest(".body")) a.scrollIntoView({ block: "center" });
}
if (vv) { vv.addEventListener("resize", fitView); vv.addEventListener("scroll", fitView); addEventListener("orientationchange", () => { delete document.documentElement.dataset.max; }); fitView(); }
document.addEventListener("focusin", e => { if (document.body.classList.contains("kb") && e.target.closest(".body")) e.target.scrollIntoView({ block: "center", behavior: "smooth" }); });
document.addEventListener("click", e => { if (e.target.closest("button,.check") && navigator.vibrate && !store.get("still", false)) navigator.vibrate(8); });
if ("serviceWorker" in navigator) {
  // Eine neue Version gilt ab dem nächsten Öffnen. Nie von selbst neu laden, sonst springt die Seite beim Tippen.
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
}
boot();
// Erst zeigen, wenn Seite und Schriften bereit sind, spätestens nach 0,8 Sekunden.
const ready = () => setTimeout(() => document.body.classList.remove("boot"), 40), fontsIn = document.fonts ? Promise.all(["400 20px Young", "500 17px Figtree"].map(f => document.fonts.load(f))).catch(() => {}) : Promise.resolve();
Promise.race([fontsIn, new Promise(r => setTimeout(r, 800))]).then(ready);
})();
