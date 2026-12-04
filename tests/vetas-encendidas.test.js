// LAS VETAS ENCENDIDAS: datos que existían y nadie mostraba. Las rarezas
// adivinadas por regex ahora leen D.RAREZAS (con su color), los oficios
// muestran su efecto escrito, y los 40 epítetos dejan de ser exclusividad de
// los NPCs: el alma jugable gana el suyo por hitos y el mar lo nombra.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";
import { rarezaDe, efectoDeProfesion } from "../src/ui/vetas.js";

const D = globalThis.D;
const jugador = (sim) => sim.crearJugador({ nombre: "Rune D. Vela", mar: "EB", camino: "pir", sueno: "libertad", oficio: "grumete", rasgos: Object.fromEntries(D.EJES.map((e) => [e.k, 0])) });

test("rarezaDe: las piezas del mar llevan la rareza que sus datos declaran, no una adivinanza", () => {
  for (const pieza of [...D.OBJETOS, ...D.CONCHAS]) {
    const r = rarezaDe(pieza.n);
    assert.equal(r.clave, pieza.r, `${pieza.n} es ${pieza.r}, no otra cosa`);
    assert.equal(r.c, D.RAREZAS[pieza.r].c, `y su color es el de D.RAREZAS`);
    assert.equal(r.n, D.RAREZAS[pieza.r].n);
  }
  assert.equal(rarezaDe("Mensaje en botella («cualquier mensaje del mar»)").clave, "pococomun", "las botellas cruzan como poco común");
  assert.equal(rarezaDe("Poneglyph de la Ruta").clave, "legendaria");
  assert.equal(rarezaDe("Sable sin historia").clave, "comun");
  for (const R of Object.values(D.RAREZAS)) assert.match(R.c, /^#[0-9a-f]{6}$/, "cada rareza tiene su color");
});

test("efectoDeProfesion: el oficio dice lo que hace — el fx escrito por fin se lee", () => {
  for (const o of D.OFICIOS) assert.ok(o.n && o.fx, `el oficio ${o.k} tiene nombre y efecto`);
  assert.equal(efectoDeProfesion("Arqueóloga"), "Entiende piedras antiguas");
  assert.equal(efectoDeProfesion("Navegante"), "Menos tormentas y viajes mejores");
  assert.equal(efectoDeProfesion("Artillero"), "Golpea primero");
  assert.equal(efectoDeProfesion("Cazarecompensas"), "Golpea primero", "el cazador de cabezas golpea primero");
  assert.equal(efectoDeProfesion("Espadachín"), "Pelea mejor con espada");
  assert.equal(efectoDeProfesion("Músico"), "La taberna se anima cuando entra");
  assert.equal(efectoDeProfesion("Cartógrafo"), "Menos tormentas y viajes mejores");
  // integridad con el asistente: todo oficio ofrecido resuelve efecto (Grumete es el novato sin fx)
  const OFICIOS_RAIZ = ["Grumete", "Navegante", "Cocinero", "Médico", "Arqueólogo", "Arqueóloga", "Carpintero", "Artillero", "Timonel", "Vigía", "Cartógrafo", "Herrero", "Músico", "Cazarecompensas", "Espadachín"];
  for (const o of OFICIOS_RAIZ) if (o !== "Grumete") assert.ok(efectoDeProfesion(o), `${o} dice lo que hace`);
  assert.equal(efectoDeProfesion("Rey del Mar"), null, "un oficio desconocido no inventa efectos");
});

test("el mar te nombra: el décimo triunfo enciende el epíteto del alma y cruza con imp de espejo", () => {
  const sim = new Sim(66);
  jugador(sim);
  const u = sim.user;
  u.level = 200;
  u.victorias = 9; // al siguiente triunfo: veterano → epíteto
  const victima = sim.agents.find((x) => x.isl === u.isl && x.id !== u.id && !x.jefe && x.state === "libre");
  victima.level = 1;
  sim.pelea(u, victima, "duelo");
  assert.equal(u.insignias.veterano, "veterano");
  assert.ok(u.epi, "el alma jugable ya tiene nombre");
  assert.ok(D.EPITETOS.includes(u.epi), `«${u.epi}» es uno de los cuarenta del mar`);
  const rec = sim.feed.find((r) => r.key === "epiteto");
  assert.ok(rec, "el mundo narra el bautismo");
  assert.ok(rec.ids.includes(u.id), "los ids señalan al alma jugable: el espejo cruza");
  assert.ok(rec.imp >= 8, "imp de cruce");
  assert.ok(rec.txt.includes(u.epi));
  // una vez: el nombre queda
  sim.pelea(u, sim.agents.find((x) => x.isl === u.isl && x.id !== u.id && !x.jefe && x.state === "libre"), "duelo");
  assert.equal(u.epi, rec.vars?.epi || u.epi, "no cambia ni se duplica");
  const bautismos = sim.feed.filter((r) => r.key === "epiteto");
  assert.equal(bautismos.length, 1, "solo un bautismo");
});

test("los NPC siguen siendo NPCs: la insignia no les da epíteto nuevo", () => {
  const sim = new Sim(77);
  const npc = sim.agents.find((x) => !x.jefe && x.state === "libre" && !x.user && x.epi == null);
  npc.level = 200;
  npc.victorias = 9;
  const victima = sim.agents.find((x) => x.isl === npc.isl && x.id !== npc.id && !x.jefe && x.state === "libre" && !x.user);
  victima.level = 1;
  sim.pelea(npc, victima, "duelo");
  assert.equal(npc.insignias.veterano, "veterano", "la insignia es del mundo");
  assert.equal(npc.epi, null, "el epíteto nuevo es solo para almas jugables");
});
