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

test("el árbol estático de Ohara no se duplica, pero las huellas siguen visibles", () => {
  const sim = { guerra: { frentes: [] }, control: {} };
  const calma = ctxEspia();
  HUELLAS.pinta(calma, isla, 0, 0, 30, 1000, sim, true, true);
  assert.equal(calma.llamadas.length, 0);
  sim._fusionCrisisIsland = "ohara";
  const crisis = ctxEspia();
  HUELLAS.pinta(crisis, isla, 0, 0, 30, 1000, sim, true, true);
  assert.ok(crisis.llamadas.length > 0);
});

test("el palacio estático de Arabasta no se duplica y conserva las huellas", () => {
  const arabasta = { id: "arabasta", x: 10, y: 20 };
  const sim = { guerra: { frentes: [] }, control: {} };
  const calma = ctxEspia();
  HUELLAS.pinta(calma, arabasta, 0, 0, 48, 1000, sim, true, true);
  assert.equal(calma.llamadas.length, 0);
  sim._fusionCrisisIsland = "arabasta";
  const crisis = ctxEspia();
  HUELLAS.pinta(crisis, arabasta, 0, 0, 48, 1000, sim, true, true);
  assert.ok(crisis.llamadas.length > 0);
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

// ── HUELLAS NUEVAS: bloqueo naval, arrestos, recompensa, trono vacío, especulación ──
const diaFijo = (n) => () => n;

test("bloqueo naval: la cadena rodea el puerto mientras dure el plazo y muere al vencer", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const conBloqueo = { _bloqueos: { foosha: { hasta: 10, por: "Almirante Prueba" } }, dia: diaFijo(5), guerra: { frentes: [] }, control: {} };
  const e = HUELLAS.lee(conBloqueo, puerto);
  assert.ok(e.bloqueo, "lee el bloqueo activo");
  const ctx = ctxEspia();
  HUELLAS.pinta(ctx, puerto, 0, 0, 30, 1000, conBloqueo, false);
  assert.ok(ctx.llamadas.includes("setLineDash"), "el anillo de cadenas se dibuja");
  const vencido = { _bloqueos: { foosha: { hasta: 10 } }, dia: diaFijo(12), guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(vencido, puerto).bloqueo, null, "el plazo venció: la marca muere");
});

test("arrestos: los calabozos con huéspedes dibujan la jaula", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const sim = { agents: [{ isl: "foosha", state: "calabozo" }, { isl: "foosha", state: "prision" }, { isl: "otra", state: "calabozo" }], guerra: { frentes: [] }, control: {} };
  const e = HUELLAS.lee(sim, puerto);
  assert.equal(e.presos, 2, "dos presos en la isla (el de otra isla no cuenta)");
  const ctx = ctxEspia();
  HUELLAS.pinta(ctx, puerto, 0, 0, 30, 1000, sim, false);
  assert.ok(ctx.llamadas.includes("strokeRect"), "la jaula se dibuja");
  const sinPresos = { agents: [], guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(sinPresos, puerto).presos, 0);
});

test("recompensa: la cabeza grande libre dibuja su cartel; la pequeña no", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const grande = { isl: "foosha", state: "libre", bounty: 1.2e8 };
  const sim = { agents: [grande], guerra: { frentes: [] }, control: {} };
  assert.ok(HUELLAS.lee(sim, puerto).buscado, "฿120M es cabeza grande");
  const ctx = ctxEspia();
  HUELLAS.pinta(ctx, puerto, 0, 0, 30, 1000, sim, false);
  assert.ok(ctx.llamadas.includes("rotate"), "el cartel ondea");
  const chica = { agents: [{ isl: "foosha", state: "libre", bounty: 5e7 }], guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(chica, puerto).buscado, null, "฿50M no deja cartel");
  const presoGrande = { agents: [{ isl: "foosha", state: "calabozo", bounty: 5e8 }], guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(presoGrande, puerto).buscado, null, "preso no está libre: sin cartel");
});

test("trono vacío: el jefe canon cayó y nadie tomó la corona; si hay jefe vivo, no hay marca", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const caido = { jefe: 1, homeIsl: "foosha", isl: "foosha", state: "muerto" };
  const sim = { agents: [caido], guerra: { frentes: [] }, control: {} };
  assert.ok(HUELLAS.lee(sim, puerto).jefeCaido, "jefe muerto con trono vacío");
  const conSucesor = { agents: [caido, { jefe: 1, isl: "foosha", state: "libre" }], guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(conSucesor, puerto).jefeCaido, null, "la corona tiene dueño: la marca muere");
  const retirado = { agents: [{ jefe: 1, homeIsl: "foosha", state: "retirado" }], guerra: { frentes: [] }, control: {} };
  assert.equal(HUELLAS.lee(retirado, puerto).jefeCaido, null, "retirado no es caído");
});

test("especulación: el bien a +50% del base enciende la moneda; sin datos, sin marca", () => {
  const puerto = { id: "foosha", x: 1, y: 2 };
  const ABprevio = globalThis.AB;
  globalThis.AB = { BIENES: [{ k: "grano", n: "Grano", base: 150 }] };
  try {
    const sim = { mercados: { foosha: { grano: { p: 240 } } }, guerra: { frentes: [] }, control: {} };
    assert.equal(HUELLAS.lee(sim, puerto).caliente, "grano", "240 ≥ 150×1.5: el grano está disparado");
    const ctx = ctxEspia();
    HUELLAS.pinta(ctx, puerto, 0, 0, 30, 1000, sim, false);
    assert.ok(ctx.llamadas.includes("arc"), "la moneda se dibuja");
    const calmado = { mercados: { foosha: { grano: { p: 200 } } }, guerra: { frentes: [] }, control: {} };
    assert.equal(HUELLAS.lee(calmado, puerto).caliente, null, "200 < 225: la marca muere al volver el precio");
  } finally { if (ABprevio === undefined) delete globalThis.AB; else globalThis.AB = ABprevio; }
});

test("identidades canónicas: las anclas nuevas son islas reales del mapa", () => {
  assert.ok(HUELLAS.ANCLAS.marineford === "fortaleza", "Marineford ancla su fortaleza");
  assert.ok(HUELLAS.ANCLAS.wano === "wano", "Wano ancla su torii");
  assert.ok(HUELLAS.ANCLAS.arabasta === "palacio", "Arabasta ancla su palacio");
  assert.ok(!HUELLAS.ANCLAS.alabasta, "alabasta con doble ele no existe: no se inventa");
  // y el ancla dibuja: Marineford pinta su fortaleza cuando el zoom acompaña
  const ctx = ctxEspia();
  HUELLAS.pinta(ctx, { id: "marineford", x: 5, y: 5 }, 0, 0, 30, 1000, { guerra: { frentes: [] }, control: {} }, true);
  assert.ok(ctx.llamadas.length > 0, "la fortaleza se dibuja");
  const lejos = ctxEspia();
  HUELLAS.pinta(lejos, { id: "marineford", x: 5, y: 5 }, 0, 0, 30, 1000, { guerra: { frentes: [] }, control: {} }, false);
  assert.equal(lejos.llamadas.length, 0, "sin zoom de detalle, la identidad espera");
});
