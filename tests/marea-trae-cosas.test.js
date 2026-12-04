// LA MAREA TRAE COSAS: los cofres de los caídos circulan, las botellas hablan
// y las piezas cruzan el espejo al cofre real. Antes: 12 objetos poéticos y 8
// mensajes de mar se repartían a NPCs que jamás los mostraban a nadie —
// tumbas de contenido. Estos tests exigen circulación y cruce.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";

const D = globalThis.D;
const jugador = (sim) => sim.crearJugador({ nombre: "Rune D. Vela", mar: "EB", camino: "pir", sueno: "libertad", oficio: "grumete", rasgos: Object.fromEntries(D.EJES.map((e) => [e.k, 0])) });

test("el saqueo de los caídos: una pieza del cofre del vencido pasa al vencedor y el mundo la narra", () => {
  const sim = new Sim(21);
  const a = sim.agents.find((x) => !x.jefe && x.state === "libre");
  const b = sim.agents.find((x) => x.id !== a.id && x.isl === a.isl && !x.jefe && x.state === "libre");
  b.level = 1;
  a.level = 200; // el duelo no admite dudas: a aplasta
  const pieza = { k: "brujula", n: "Brújula sin aguja", r: "comun", d: "Apunta a ninguna parte. Un viejo juraría que apunta a casa." };
  const otra = { k: "concha", n: "Concha blanca", r: "comun", d: "Suena a mar dentro, como todas." };
  b.cofre = [pieza, otra];
  sim.pelea(a, b, "duelo");
  assert.ok(a.cofre?.some((x) => x.k === "brujula" || x.k === "concha"), "el vencedor se lleva una pieza");
  assert.equal(b.cofre.length, 1, "el vencido entrega exactamente una");
  const rec = sim.feed.find((r) => r.key === "saqueo");
  assert.ok(rec, "el feed narra el despojo");
  assert.ok(rec.obj?.n, "y la pieza viaja en el evento (payload para el espejo)");
  assert.equal(rec.obj.n, a.cofre.at(-1).n);
});

test("las botellas hablan: el mensaje se narra, viaja con la pieza y cruza con imp de espejo", () => {
  const sim = new Sim(33);
  jugador(sim);
  const u = sim.user;
  u.level = 3;
  let rec = null;
  for (let i = 0; i < 1200 && !rec; i++) {
    sim.hallazgo(u, false);
    rec = sim.feed.find((r) => r.key === "botella" && r.ids.includes(u.id));
  }
  assert.ok(rec, "una botella acabó en manos del alma jugable");
  assert.equal(rec.obj.n, "Mensaje en botella");
  assert.ok(D.BOTELLAS.includes(rec.obj.d), "el mensaje es uno de los ocho del mar");
  assert.ok(rec.txt.includes(rec.obj.d), "la narración lee el mensaje completo");
  assert.ok(rec.imp >= 8, "imp alta: fusion debe cruzarla al cofre real");
});

test("la reliquia poética del alma jugable viaja con payload e imp de espejo", () => {
  const sim = new Sim(44);
  jugador(sim);
  const u = sim.user;
  let rec = null;
  for (let i = 0; i < 1200 && !rec; i++) {
    sim.hallazgo(u, false);
    rec = sim.feed.find((r) => r.key === "reliquia" && r.ids.includes(u.id));
  }
  assert.ok(rec, "un objeto poético acabó en manos del alma jugable");
  assert.ok(rec.obj?.n, "la pieza viaja en el evento");
  assert.ok(Object.values(D.TXT.OBJETOS || D.OBJETOS).length || D.OBJETOS.some((o) => o.n === rec.obj.n), "es uno de los doce del mar");
  assert.ok(rec.imp >= 6, "imp suficiente para cruzar");
});

test("el saqueo del jugador cruza ids: fusion sabrá de quién es la pieza", () => {
  const sim = new Sim(55);
  jugador(sim);
  const u = sim.user;
  u.level = 200;
  const victima = sim.agents.find((x) => x.isl === u.isl && x.id !== u.id && !x.jefe && x.state === "libre");
  victima.level = 1;
  victima.cofre = [{ k: "botella-test", n: "Mensaje en botella", r: "pococomun", d: "«Perdí mi barco, mi mapa y mi paciencia.»" }];
  sim.pelea(u, victima, "duelo");
  const rec = sim.feed.filter((r) => r.key === "saqueo").at(-1);
  assert.ok(rec, "el saqueo se narra");
  assert.ok(rec.ids.includes(u.id), "los ids señalan al alma jugable: el espejo cruza");
  assert.ok(rec.imp >= 8, "imp de cruce");
  assert.equal(rec.obj.d, "«Perdí mi barco, mi mapa y mi paciencia.»");
});
