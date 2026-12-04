// Las huellas salen de datos reales del sim: sin dato, no hay marca.
import test from "node:test";
import assert from "node:assert/strict";
import "../src/mundo/huellas.js";

const { HUELLAS } = globalThis;
function ctxEspia() {
  const llamadas = [];
  return new Proxy({}, { get: (_, k) => (k === "llamadas" ? llamadas : (...a) => { llamadas.push(k); }), set: () => true });
}
const isla = { id: "ohara", x: 150, y: 1070 };

test("huellas: una isla en calma no pinta marcas de guerra ni de crisis", () => {
  const ctx = ctxEspia();
  HUELLAS.pinta(ctx, { id: "foosha", x: 1, y: 2 }, 0, 0, 30, 1000, { guerra: { frentes: [] }, control: {} }, true);
  assert.equal(ctx.llamadas.length, 0);
});

test("huellas: el frente de guerra y la crisis dejan marca visible, y Ohara su Árbol", () => {
  const calma = ctxEspia();
  HUELLAS.pinta(calma, isla, 0, 0, 30, 1000, { guerra: { frentes: [] }, control: {} }, true);
  const guerra = ctxEspia();
  HUELLAS.pinta(guerra, isla, 0, 0, 30, 1000, { guerra: { frentes: [{ isl: "ohara", moral: 10 }] }, control: {}, _fusionCrisisIsland: "ohara" }, true);
  assert.ok(calma.llamadas.length > 0, "Ohara siempre muestra su Árbol del Conocimiento");
  assert.ok(guerra.llamadas.length > calma.llamadas.length * 2, "guerra + crisis añaden humo, llamas y halo");
  assert.deepEqual(HUELLAS.lee({ guerra: { frentes: [] }, control: { ohara: "tirano" } }, isla).control, "tirano");
});

test("reserva de grano baja: la marca sigue al mercado real y desaparece al reponer", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const sim = { mercados: { foosha: { grano: { sto: 28 } } } };
  const pintar = () => {
    const ctx = ctxEspia();
    HUELLAS.pinta(ctx, puerto, 0, 0, 30, 1000, sim, true);
    return ctx.llamadas;
  };
  assert.equal(HUELLAS.lee(sim, puerto).granoEscaso, null);
  assert.equal(pintar().length, 0);
  sim.mercados.foosha.grano.sto = 27.5;
  assert.equal(HUELLAS.lee(sim, puerto).granoEscaso, 27.5);
  assert.ok(pintar().includes("stroke"));
  sim.mercados.foosha.grano.sto = 0;
  assert.equal(HUELLAS.lee(sim, puerto).granoEscaso, 0);
  sim.mercados.foosha.grano.sto = 50;
  assert.equal(HUELLAS.lee(sim, puerto).granoEscaso, null);
  assert.equal(pintar().length, 0);
  delete sim.mercados.foosha;
  assert.equal(HUELLAS.lee(sim, puerto).granoEscaso, null);
});
