// LA COSTURA CILÍNDRICA (#12): el mapa es un anillo de 2600 de ancho — Sabaody
// (x=2485) está a 115 unidades de Isla Gyojin (x=0≡2600) por la costura, no a
// 2485. Antes la ruta solo miraba el muro plano RL_X: el viaje al paso
// submarino recorría casi todo el mapa, añadía Gyojin DOS veces (portal y
// destino) y el barco barría el mapa hacia atrás al interpolar. Ahora la ruta
// se envuelve: distancias reales del anillo, portal sin duplicar, deslizamiento
// por la costura en espacio sin envolver.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";

const Sim = globalThis.Sim;
const D = globalThis.D;

const ruta = (a, b) => Sim.prototype.rutaConPasos.call({ t: 0 }, D.ISLA[a], D.ISLA[b]);

test("Sabaody → Gyojin: por la costura, corto y sin portal duplicado", () => {
  const r = ruta("sabaody", "fishman");
  assert.equal(r.pts.length, 2, "destino ES el portal: no se añade dos veces");
  const leg = r.pts[1].x - r.pts[0].x; // desliza hacia el este sin envolver
  assert.equal(Math.abs(leg), Math.abs(D.ISLA.fishman.x + D.W - D.ISLA.sabaody.x), "termina en la réplica x=2600");
  assert.ok(Math.abs(leg) < 200, `la costura está a ~115 unidades, no a ${Math.abs(leg)}`);
  assert.ok(r.durMin <= 35, `duración honesta: ${r.durMin} min (antes cruzaba el mapa)`);
});

test("Gyojin → Sabaody: la vuelta es simétrica por la costura", () => {
  const r = ruta("fishman", "sabaody");
  assert.equal(r.pts.length, 2);
  const leg = r.pts[1].x - r.pts[0].x;
  assert.ok(leg < 0 && Math.abs(leg) < 200, "desliza hacia el oeste en espacio sin envolver");
  assert.ok(r.durMin <= 35);
});

test("PAR → NW de verdad cruza la costura por Gyojin, una sola vez", () => {
  const r = ruta("sabaody", "g5"); // Sabaody (PAR x=2485) → G-5 (NW x=110)
  const portales = r.pts.filter((p) => Math.abs(p.x % D.W) < 2).length;
  assert.equal(portales, 1, "pasa por la costura UNA vez (portal x=0≡2600)");
  const total = r.pts.slice(1).reduce((acc, p, i) => acc + Math.abs(p.x - r.pts[i].x), 0);
  const plano = Math.abs(D.ISLA.g5.x - D.ISLA.sabaody.x);
  assert.ok(total < plano, `ruta envuelta (${Math.round(total)}) más corta que la plana (${plano})`);
});

test("cruce del muro RL_X por los Blues: parte por la Montaña Inversa", () => {
  // Flence (NB x=640) → Shells (EB x=1745): el camino más corto cruza x=1300
  const r = ruta("flence", "shells");
  const muro = r.pts.some((p) => Math.abs(p.x - D.RL_X) < 2);
  assert.ok(muro, "la ruta se dobla en el muro x=1300 (Montaña Inversa)");
  assert.ok(!r.pts.some((p) => Math.abs(p.x % D.W) < 2), "sin costura espuria");
});

test("misma región: ruta directa sin portales", () => {
  const r = ruta("foosha", "syrup"); // ambas EB, x 1605→2060
  assert.equal(r.pts.length, 2);
  assert.ok(r.pts.every((p) => p.x > 1300 && p.x < 2600));
});

test("posBarco interpola por la costura sin barrer el mapa", () => {
  const sim = new Sim(7);
  const sabaody = D.ISLA.sabaody, fishman = D.ISLA.fishman;
  const r = Sim.prototype.rutaConPasos.call(sim, sabaody, fishman);
  const ship = { plan: { x0: sabaody.x, y0: sabaody.y, x1: fishman.x, y1: fishman.y, t0: 0, dur: r.durMin, pts: r.pts } };
  sim.t = r.durMin / 2;
  const pos = sim.posBarco(ship);
  // a mitad de camino debe estar ENTRE 2485 y 2600 (costura), jamás en x<2400
  assert.ok(pos.x > 2500 && pos.x <= 2600, `mitad del viaje en la costura: x=${Math.round(pos.x)}`);
});
