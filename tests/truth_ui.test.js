import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { ensureAdvancedSystems } from "../src/systems.js";
import { analisisMercado, marketPrices } from "../src/combat_economy.js";
import { estadoHaki } from "../src/game.js";
import { getMapIslands } from "../src/map.js";

function character(options = {}) {
  const c = createCharacter({ name: "Testigo", traits: ["Valiente", "Leal"], ...options });
  ensureBlockOneData(c);
  ensureAdvancedSystems(c);
  c.soulCard.traits.cons = [];
  return c;
}

// ── LA VERDAD EN EL MERCADO: las razones salen de la misma aritmética que fija los precios ──
test("EL MERCADO EXPLICA: precios idénticos a los que cobra, razones con las reglas reales", () => {
  const c = character();
  const isla = getMapIslands(c)[0]; // una isla REAL del mundo: nombre e id los que lee el motor
  c.location = { island: isla.name, region: isla.sea || "East Blue", atSea: false };
  const analisis = analisisMercado(c);
  const precios = marketPrices(c);
  // la única fuente de verdad: los precios del análisis SON los precios del mercado
  for (const [id, good] of Object.entries(precios)) {
    assert.equal(analisis.precios[id].buy, good.buy, `compra de ${id} idéntica`);
    assert.equal(analisis.precios[id].sell, good.sell, `venta de ${id} idéntica`);
  }
  // saturación y fama con la MISMA isla que el puerto lee (nombre e id reales)
  if (isla?.id) {
    c.world.market_stock = { [isla.id]: { water: 10 } };
    const saturado = analisisMercado(c);
    assert.ok(saturado.porBueno.water.some((r) => /saturado/.test(r)), "el puerto saturado se explica");
    // desabastecido: el otro extremo del mercado que respira
    c.world.market_stock = { [isla.id]: { water: -5 } };
    const vacio = analisisMercado(c);
    assert.ok(vacio.porBueno.water.some((r) => /desabastecido/.test(r)), "la escasez se explica");
    // fama del muelle: 12 tratos → −6% (el tope) y la razón lo nombra
    c.world.famas ??= {};
    c.world.famas[isla.id] = { comercios: 12 };
    const conocido = analisisMercado(c);
    assert.ok(conocido.resumen.some((r) => /6% a tu favor/.test(r)), "la fama local se cuenta con su tope");
  }
});

// ── EL DESPERTAR DEL HAKI, CONTADO: los números del tracker SON los del motor ──
test("EL HAKI CON CAUSA: en los Cuatro Mares se dice por qué no despierta; en Grand Line, cicatrices y resonancia exactas", () => {
  const c = character();
  c.location = { island: "Shells Town", region: "East Blue", atSea: false, routeIndex: 0 };
  const cuatro = estadoHaki(c);
  assert.equal(cuatro.enGrandLine, false);
  assert.ok(cuatro.lineas.some((l) => /Cuatro Mares/.test(l)), "la verdad: el Haki duerme fuera de la Grand Line");
  // en Grand Line: el Reverse Mountain es el índice 6 de la ruta del East Blue —
  // la MISMA puerta que el motor usa para decidir si el Haki puede despertar
  c.location.routeIndex = 6;
  c.haki.grandLineSince = Date.now();
  c.haki.survivalEvents = 2;
  c.haki.resonance = 0;
  const temprano = estadoHaki(c);
  assert.equal(temprano.necesarias, 5, "sin resonancia, la voluntad exige 5 cicatrices");
  assert.ok(temprano.lineas.some((l) => /2 cicatrices de 5/.test(l)), "el contador dice dónde estás");
  assert.equal(temprano.probabilidad, 10, "sin resonancia, 10% de chance");
  // resonancia 4: el umbral baja a 3 y la chance se duplica — causa y efecto visibles
  c.haki.resonance = 4;
  c.haki.survivalEvents = 3;
  const afinada = estadoHaki(c);
  assert.equal(afinada.necesarias, 3, "resonancia 4 baja el umbral a 3");
  assert.equal(afinada.probabilidad, 20, "resonancia ≥3 duplica la chance");
  assert.ok(afinada.lineas.some((l) => /se duplica/.test(l)), "la consecuencia está escrita");
  // madurado: 30 días reales — la línea cambia cuando el tiempo se cumplió
  c.haki.grandLineSince = Date.now() - 31 * 24 * 60 * 60 * 1000;
  c.haki.survivalEvents = 3;
  const maduro = estadoHaki(c);
  assert.equal(maduro.maduro, true);
  assert.ok(maduro.lineas.some((l) => /ya pagó el precio/.test(l)), "el cuerpo que pagó se lo dice");
});
