const a = require("node:assert"), L = require("./logic.js");
for (let seed = 0; seed < 3000; seed++) {
  const n = 1 + seed % 12, c = L.clean({ ...L.DEFAULTS, seed: seed * 1431655, rounds: 1 + seed % 24, perRound: n, cats: [...L.PRESETS.slice(0, n), "Typisch Jürgen 🎄 <b>"], ownJokers: ["Mit links"], people: seed % 3 ? ["Jürgen", "Zoë", "Oma Lü"].slice(0, seed % 4) : [] });
  const d = L.decode(L.encode(c)); a.deepEqual(d, c); const p = L.plan(d); a.deepEqual(p, L.plan(c));
  a.equal(p.length, c.rounds); a.equal(new Set(p.map(x => x.letter)).size, c.rounds);
  for (const r of p) { a.equal(new Set(r.cats).size, c.perRound); a.ok(!/[QXY]/.test(r.letter)); }
}
const P = { cats: ["a", "b"], joker: null, golden: -1 };
a.equal(L.roundPoints(P, [5, 20], true), 25); a.equal(L.roundPoints({ ...P, joker: 0 }, [5, 20]), 50);
a.equal(L.roundPoints({ ...P, joker: 1, golden: 1 }, [5, 20]), 45); a.equal(L.roundPoints({ ...P, joker: 4 }, [5, 20], true), 35);
a.deepEqual(L.ranking([{ p: 5 }, { p: 9 }, { p: 9 }]).map(x => x.rank), [1, 1, 3]);
for (const bad of ["", "abc", "W10", "%%%", btoa("[1]"), btoa("[2,3]")]) a.equal(L.decode(bad), null);
const S = (m, o) => L.suggest(m, o, [5, 10, 20]);
a.equal(S("Spekulatius", ["der spekulatius!"]), 5); a.equal(S("Stollen", ["Spekulatius"]), 10); a.equal(S("Stollen", ["", " "]), 20); a.equal(S("  ", ["x"]), 0); a.equal(S("Glühwein", ["GLÜHWEIN "]), 5);
const T = n => L.pairTeams([..."ABCDEFG"].slice(0, n)).map(t => t.join("")).join(" ");
a.equal(T(3), "AC B"); a.equal(T(4), "AD BC"); a.equal(T(5), "AE BDC"); a.equal(T(6), "AF BE CD"); a.equal(T(7), "AG BF CED");
// Seite und Offline-Speicher müssen dieselbe Versionsnummer nennen
const fs = require("node:fs"), rd = f => fs.readFileSync(__dirname + "/" + f, "utf8"), v = rd("sw.js").match(/const V = (\d+)/)[1], tags = [...rd("index.html").matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=(\d+))?"/g)];
a.equal(tags.length, 6); for (const t of tags) { a.equal(t[2], v, t[1]); a.ok(rd("sw.js").includes(`"${t[1]}"`), t[1]); }
console.log("ok");
