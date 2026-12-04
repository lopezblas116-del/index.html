// PERSISTENCIA DEL ABISMO (issue #9): recargar el mundo no puede borrar la
// guerra. Frentes activos, precios vivos, convoys en ruta y el evento pendiente
// sobreviven al guardado — si no, las huellas que el capitán ve se evaporan.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";
import "../src/mundo/abismo.js";
import "../src/mundo/huellas.js";

const Sim = globalThis.Sim;
const AB = globalThis.AB;
const D = globalThis.D;
const HUELLAS = globalThis.HUELLAS;

function mundo(seed = 42) {
  const sim = new Sim(seed);
  sim.ensureJefes && sim.ensureJefes();
  AB.ensure(sim);
  return sim;
}

test("serializar/restaurar: frentes de guerra, mercados, cargas y evento sobreviven al reload", () => {
  const mundo1 = mundo();
  // el mundo vivió: guerra abierta, mercado con memoria, convoy en ruta, evento cita
  mundo1.guerra.frentes.push({ isl: "ohara", moral: 10, crew: 3, t0: 100 });
  mundo1.guerra.prox = 5555;
  const bien = Object.keys(mundo1.mercados[Object.keys(mundo1.mercados)[0]])[0];
  mundo1.mercados[Object.keys(mundo1.mercados)[0]][bien] = { sto: 9, dem: 77, p: 4321, dir: 1 };
  mundo1.cargas.push({ de: "foosha", a: "ohara", bien, n: 12, llega: 999 });
  mundo1.evento = { k: "feria", isl: "ohara", hasta: 800 };
  mundo1._evProx = 4321;
  mundo1._primerEvento = false;

  const paquete = AB.serializar(mundo1);
  // forma del guardado: lo que J.guardar escribe en localStorage
  const d = JSON.parse(JSON.stringify({ v: 1, ...paquete }));

  const mundo2 = mundo(); // mundo NUEVO: ensure recién puesto, guerra limpia
  assert.equal(mundo2.guerra.frentes.length, 0, "sanidad: el mundo nuevo no hereda nada antes de restaurar");
  AB.restaurar(mundo2, d);

  assert.equal(mundo2.guerra.frentes.length, 1, "el frente de guerra sobrevive al reload");
  assert.equal(mundo2.guerra.frentes[0].isl, "ohara");
  assert.equal(mundo2.guerra.prox, 5555, "la cita del próximo frente también");
  const isla0 = Object.keys(mundo1.mercados)[0];
  assert.equal(mundo2.mercados[isla0][bien].p, 4321, "el precio vivo del mercado sobrevive");
  assert.equal(mundo2.cargas.length, 1, "el convoy en ruta sobrevive");
  assert.equal(mundo2.evento?.k, "feria", "el evento activo sobrevive");
  assert.equal(mundo2._evProx, 4321, "la cita del próximo evento sobrevive");
  assert.equal(mundo2._primerEvento, false, "el flag del primer evento sobrevive");
  // y AB.ensure sobre el mundo restaurado NO recrea nada (todo ya existe)
  AB.ensure(mundo2);
  assert.equal(mundo2.guerra.frentes.length, 1, "ensure no borra lo restaurado");
});

test("restaurar con un guardado viejo (sin campos del abismo) no rompe: ensure manda", () => {
  const sim = mundo();
  AB.restaurar(sim, { v: 1 }); // payload de una partida anterior al fix
  assert.ok(Array.isArray(sim.guerra.frentes), "guerra existe tras ensure");
  assert.ok(sim.mercados && Object.keys(sim.mercados).length > 0, "mercados existen");
  assert.ok(Array.isArray(sim.cargas), "cargas existen");
  AB.restaurar(sim, null); // incluso con null: silencio, no excepción
  assert.ok(sim.guerra, "null no tumba la restauración");
});

test("la señal de escasez permanece al restaurar el mercado y se retira al reponer", () => {
  const original = mundo();
  original.mercados.foosha.grano.sto = 10;
  const guardado = JSON.parse(JSON.stringify(AB.serializar(original)));
  const restaurado = mundo();
  AB.restaurar(restaurado, guardado);
  assert.equal(HUELLAS.lee(restaurado, D.ISLA.foosha).granoEscaso, 10);
  restaurado.mercados.foosha.grano.sto = 28;
  assert.equal(HUELLAS.lee(restaurado, D.ISLA.foosha).granoEscaso, null);
});
