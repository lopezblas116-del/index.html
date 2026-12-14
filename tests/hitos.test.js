import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, hitosDe } from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { ensureAdvancedSystems } from "../src/systems.js";
import { getMapIslands } from "../src/map.js";

function character(options = {}) {
  const c = createCharacter({ name: "Testigo", traits: ["Valiente", "Leal"], ...options });
  ensureBlockOneData(c);
  ensureAdvancedSystems(c);
  c.soulCard.traits.cons = [];
  return c;
}

// ── EL LIBRO DE HITOS: objetivos legibles, aritmética REAL del estado ──
test("EL LIBRO DE HITOS: ocho hitos con progreso y línea que explica el porqué", () => {
  const c = character();
  const hitos = hitosDe(c);
  assert.equal(hitos.length, 8, "ocho hitos");
  // cada hito trae su línea causa→efecto (nada vacío, nada de plantillas sin escribir)
  for (const hito of hitos) {
    assert.ok(hito.titulo && hito.linea && hito.linea.length > 40, `${hito.id}: línea bien escrita`);
    assert.ok(Array.isArray(hito.progreso) && hito.progreso.length === 2, `${hito.id}: progreso [n, meta]`);
    assert.equal(typeof hito.cumplido, "boolean", `${hito.id}: estado claro`);
  }
  // el barco nace listo (el estado real lo dice) y el muelle arranca 0/5
  const barco = hitos.find((h) => h.id === "barco");
  assert.equal(barco.cumplido, true);
  const muelle = hitos.find((h) => h.id === "muelle");
  assert.deepEqual(muelle.progreso, [0, 5]);
});

test("LOS HITOS RESPONDEN AL ESTADO: la fama crece a 5/5, la banda suma, la Grand Line abre", () => {
  const c = character();
  const isla = getMapIslands(c)[0];
  // la fama del muelle llega a 5 → el hito se cumple con la MISMA fórmula del mercado
  c.world.famas ??= {};
  c.world.famas[isla.id] = { comercios: 5 };
  let hito = hitosDe(c).find((h) => h.id === "muelle");
  assert.equal(hito.cumplido, true);
  assert.ok(/6% a tu favor/.test(hito.linea), "la línea cuenta la consecuencia real (6%)");
  // con 4 sigue abierto — el umbral es exacto
  c.world.famas[isla.id] = { comercios: 4 };
  assert.equal(hitosDe(c).find((h) => h.id === "muelle").cumplido, false);
  // la banda: 5 leales cierran el hito y la línea nombra el +8 de defensa
  c.crew = [1, 2, 3, 4, 5].map(() => ({ loyalty: 80 }));
  hito = hitosDe(c).find((h) => h.id === "banda");
  assert.equal(hito.cumplido, true);
  assert.ok(/\+8 de defensa/.test(hito.linea), "la consecuencia (defensa del puerto) está escrita");
  // el paso del Rey: Reverse Mountain abre la Grand Line (la MISMA puerta del Haki)
  c.location.routeIndex = 6;
  assert.equal(hitosDe(c).find((h) => h.id === "grandline").cumplido, true);
  // la fortuna: las berries reales del bolsillo
  c.berries = 10000;
  hito = hitosDe(c).find((h) => h.id === "fortuna");
  assert.equal(hito.cumplido, true);
  assert.ok(/aguanta un naufragio/.test(hito.linea), "la línea dice para qué sirve la fortuna");
});
