import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, createHeir, checkDeath, performAction } from "../src/game.js";
import { performDockyardAction } from "../src/systems.js";
import { trade, marketPrices, marketStoryEffect, seaEncounter } from "../src/combat_economy.js";
import { beginStarterIslandAdventure, recordStarterClueVisit, resolveIslandCrisis } from "../src/narrative_engine.js";
import { getMapIslands } from "../src/map.js";
import { advanceLocalWorld, createLocalWorld } from "../src/geopolitics.js";

// ── MMORPG frentes #25/#26/#27/#29/#30: cada sumidero y cada decisión, con prueba ──

function capitan(parches = {}) {
  const captain = createCharacter({ name: "Sumidero", faction: "Pirata", race: "human", originSea: "East Blue" });
  captain.inventory ??= { provisions: 0, items: [], equipment: [], water: 0, timber: 0 };
  captain.ship = { model: "Bote", acquired: true, health: 100 };
  captain.crew = [{ name: "Fara", role: "Navegante", loyalty: 80 }];
  captain.inventory.provisions = 12;
  captain.soulCard.traits = { pros: [], cons: [] }; // sin prudente/impulsivo: combate determinista
  captain.location = { island: "Foosha", atSea: false, region: "East Blue" };
  captain.stats.agility = 1;
  Object.assign(captain, parches);
  return captain;
}

// dado en cola: la enésima tirada de random() devuelve el enésimo valor
function dadoCon(...valores) {
  const cola = [...valores];
  return () => (cola.length ? cola.shift() : 0.3);
}

test("#25 astillero: reparar el casco se paga y el casco vuelve al 100%", () => {
  const captain = capitan({ berries: 1000 });
  captain.ship.health = 40; // falta 60% → ฿(60*5+20) = ฿320
  const pobre = capitan({ berries: 100 });
  pobre.ship.health = 40;
  const rechazo = performDockyardAction(pobre, "repair");
  assert.equal(rechazo.ok, false);
  assert.match(rechazo.message, /฿320/);
  const ok = performDockyardAction(captain, "repair");
  assert.equal(ok.ok, true);
  assert.equal(captain.ship.health, 100);
  assert.equal(captain.berries, 680);
  const entero = performDockyardAction(captain, "repair");
  assert.equal(entero.ok, false); // casco sano: el carpintero no cobra por nada
});

test("#25 navegación: cada zarpe come una provisión y el exceso se pudre", () => {
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.5; // ni deriva (0.3), ni casco (0.35), ni encuentro (0.18)
    const uno = capitan();
    uno.inventory.provisions = 3;
    performAction(uno, "navigate");
    assert.ok(uno.inventory.provisions < 3, `el zarpe consume provisiones: 3 → ${uno.inventory.provisions}`);
    const codicioso = capitan();
    codicioso.inventory.provisions = 30;
    performAction(codicioso, "navigate");
    assert.ok(codicioso.inventory.provisions < 29, `la bodega no es bóveda: quedan ${codicioso.inventory.provisions}`);
  } finally {
    Math.random = originalRandom;
  }
});

test("#26 cocinero: el guiso sostiene de verdad en el zarpe", () => {
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.5;
    const cocinero = capitan({ profession: "Cocinero" });
    cocinero.stats.health = cocinero.stats.maxHealth - 20;
    const antes = cocinero.stats.health;
    performAction(cocinero, "navigate");
    assert.ok(cocinero.stats.health > antes, `el guiso cura: ${antes} → ${cocinero.stats.health}`);
  } finally {
    Math.random = originalRandom;
  }
});

test("#25 mercado: vender mucho satura el puerto y deprime el precio de venta", () => {
  const captain = capitan({ berries: 0 });
  const base = marketPrices(captain).wood.sell;
  for (let i = 0; i < 15; i++) {
    captain.inventory.items.push("Madera");
    const resultado = trade(captain, "wood", "sell");
    assert.equal(resultado.ok, true);
  }
  const despues = marketPrices(captain).wood.sell;
  assert.ok(despues < base, `vender 15 maderas deprime el precio: ${base} → ${despues}`);
});

test("comprar agota existencias y las operaciones rechazadas no alteran el mercado", () => {
  const captain = capitan({ berries: 100000 });
  captain.location.island = "Isla Dawn";
  const base = marketPrices(captain).reinforcedHull.buy;
  assert.equal(trade(captain, "reinforcedHull", "buy").ok, true);
  assert.ok(marketPrices(captain).reinforcedHull.buy > base);
  const fama = structuredClone(captain.world.famas);
  const stock = structuredClone(captain.world.market_stock);
  assert.equal(trade(captain, "no-existe", "buy").ok, false);
  assert.equal(trade(captain, "reinforcedHull", "sell").ok, false);
  captain.berries = 0;
  assert.equal(trade(captain, "reinforcedHull", "buy").ok, false);
  assert.deepEqual(captain.world.famas, fama);
  assert.deepEqual(captain.world.market_stock, stock);
});

test("las decisiones de la historia afectan los precios del puerto, no de otras islas", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue", starterChallenge: true });
  const island = getMapIslands(captain).find((entry) => entry.name === captain.location.island);
  beginStarterIslandAdventure(captain, island);
  const poi = island.pois.find((entry) => entry.id === captain.world.story.starterAdventure.cluePoiId);
  captain.location.localVenue = { id: poi.id };
  recordStarterClueVisit(captain, island, poi);
  const helped = structuredClone(captain);
  const ignored = structuredClone(captain);
  assert.equal(resolveIslandCrisis(helped, "help").ok, true);
  assert.equal(resolveIslandCrisis(ignored, "ignore").ok, true);
  assert.ok(marketPrices(helped).reinforcedHull.buy < marketPrices(ignored).reinforcedHull.buy);
  assert.match(marketStoryEffect(helped).message, /confianza ganada/);
  assert.match(marketStoryEffect(ignored).message, /desconfianza/);
  const other = getMapIslands(helped).find((entry) => entry.id !== island.id);
  helped.location.island = other.name;
  assert.equal(marketStoryEffect(helped).buy, 1);
  assert.equal(performDockyardAction(ignored, "work").ok, true);
  assert.equal(performDockyardAction(ignored, "gather", () => 0).ok, true);
  assert.equal(performDockyardAction(ignored, "gather", () => 0).ok, true);
  assert.equal(performDockyardAction(ignored, "craft").ok, true);
  assert.equal(ignored.ship.acquired, true);
});

test("#27 memoria NPC: la isla recuerda los tratos del capitán", () => {
  const captain = capitan();
  captain.inventory.items.push("Madera", "Madera");
  trade(captain, "wood", "sell");
  trade(captain, "wood", "sell");
  const clave = Object.keys(captain.world.famas || {})[0];
  assert.ok(clave, "la isla registra fama");
  assert.equal(captain.world.famas[clave].comercios, 2);
});

test("#25 tributo: el Gobierno drena el 10% de la tesorería de cada isla gobernada", () => {
  const world = createLocalWorld();
  const isla = world.islands_control[0];
  isla.owner_id = "capitan";
  isla.owner_name = "Capitana Sumidero";
  isla.treasury = 1000;
  world.gobierno_tesoro = 0;
  advanceLocalWorld(world, 1, () => 0.5);
  assert.equal(isla.treasury, 900);
  assert.equal(world.gobierno_tesoro, 100);
});

test("#30 Haki de Armadura y Observación reducen el daño real del combate de mar", () => {
  const originalRandom = Math.random;
  try {
    const combate = (haki) => {
      const captain = capitan({ level: 10 });
      captain.stats.strength = 12;
      captain.haki = { survivalEvents: 0, resonance: 0, busoshoku: false, kenbunshoku: false, haoshoku: false, ...haki };
      const saludInicial = captain.stats.maxHealth;
      const resultado = seaEncounter(captain, dadoCon(0.01, 0.999));
      if (!resultado?.won) return null;
      return saludInicial - captain.stats.health;
    };
    const sinHaki = combate({});
    const conHaki = combate({ busoshoku: true, kenbunshoku: true });
    assert.ok(sinHaki !== null && conHaki !== null, `ambos combates deben resolverse (sin=${sinHaki} con=${conHaki})`);
    assert.ok(conHaki < sinHaki, `con Armadura+Observación el daño baja: ${conHaki} vs ${sinHaki}`);
  } finally {
    Math.random = originalRandom;
  }
});

test("#30 Haki vs Fruta: contra la Marina la fruta pierde filo, contra piratas manda", () => {
  const originalRandom = Math.random;
  try {
    const golpeInicial = () => {
      const captain = capitan({ level: 10 });
      captain.stats.strength = 12;
      captain.fruit = { id: "prueba", name: "Fruta de prueba", bonus: 20 };
      captain.politicalStance = { patrolUntilDay: 999 }; // patrulla activa: pesos Pirata .2 / Marina .6 / Monstruo .2
      // tiradas: 0.01 pasa la puerta del encuentro; el segundo valor elige al enemigo
      const resultado = seaEncounter(captain, dadoCon(0.01, 0.3, 0, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3));
      const turno1 = captain.log.map((line) => line.message).find((message) => message.includes("Turno 1:"));
      return { resultado, golpe: Number((turno1 || "").match(/recibe (\d+)/)?.[1] || 0) };
    };
    const contraMarina = golpeInicial();
    assert.equal(contraMarina.resultado?.enemy, "Marina");
    assert.equal(contraMarina.golpe, 12 + Math.round(20 * 0.4) + 0 + 1, `fruta contra Marina pierde filo: ${contraMarina.golpe}`);
    const contraPirata = (() => {
      const captain = capitan({ level: 10 });
      captain.stats.strength = 12;
      captain.fruit = { id: "prueba", name: "Fruta de prueba", bonus: 20 };
      captain.politicalStance = { patrolUntilDay: 999 };
      const resultado = seaEncounter(captain, dadoCon(0.01, 0.05, 0, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3));
      const turno1 = captain.log.map((line) => line.message).find((message) => message.includes("Turno 1:"));
      return { resultado, golpe: Number((turno1 || "").match(/recibe (\d+)/)?.[1] || 0) };
    })();
    assert.equal(contraPirata.resultado?.enemy, "Barco Pirata");
    assert.equal(contraPirata.golpe, 12 + Math.round(20 * 1.4) + 0 + 1, `la fruta manda contra piratas: ${contraPirata.golpe}`);
  } finally {
    Math.random = originalRandom;
  }
});

test("#29 la muerte abre un contrato de venganza y el linaje lo cobra en el mar", () => {
  const caido = capitan({ bounty: 100000 });
  caido.stats.health = 0;
  assert.equal(checkDeath(caido, "Marina"), true);
  const contrato = caido.world.contratos_venganza?.[0];
  assert.ok(contrato, "la muerte deja contrato");
  assert.equal(contrato.victima, "Sumidero");
  assert.equal(contrato.enemigo, "Marina");
  assert.ok(contrato.recompensa >= 5000);
  assert.match(caido.world.news[0]?.text || "", /CONTRATO ABIERTO/);
  const heredero = createHeir(caido, { name: "Vengador" });
  assert.ok(heredero, "el linaje continúa");
  heredero.inventory ??= { provisions: 0, items: [], equipment: [], water: 0, timber: 0 };
  heredero.ship = { model: "Bote", acquired: true, health: 100 };
  heredero.crew = [{ name: "Fara", role: "Navegante", loyalty: 80 }];
  heredero.inventory.provisions = 20;
  heredero.stats.strength = 60;
  heredero.world = caido.world; // el contrato vive en el mundo, no en el capitán
  heredero.world.contratos_venganza = [{ ...contrato, enemigo: "Barco Pirata" }]; // el linaje decide cobrar contra piratas
  const originalRandom = Math.random;
  try {
    // tiradas: 0.01 abre el encuentro, 0.05 elige Barco Pirata (sesgo), el resto resuelve
    const resultado = seaEncounter(heredero, dadoCon(0.01, 0.05, 0, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3));
    assert.equal(resultado?.enemy, "Barco Pirata");
    assert.equal(resultado?.won, true);
    assert.equal(heredero.world.contratos_venganza[0].cobrado, true, "el contrato se marca cobrado");
    assert.ok(heredero.log.some((line) => /Venganza cumplida/.test(line.message)), "el cobro queda en la bitácora");
  } finally {
    Math.random = originalRandom;
  }
});

test("#24 heredero: arranca con el estado del anterior, no de cero (impuesto del linaje)", () => {
  const caido = capitan({ berries: 10000 });
  caido.ship.health = 55;
  caido.stats.health = 0;
  checkDeath(caido, "Tormenta");
  const heredero = createHeir(caido, {});
  assert.equal(heredero.berries, 7000); // el Gobierno cobra el 30% de la herencia
  assert.equal(heredero.ship.health, 55); // el casco herido hereda, no se renueva
  assert.equal(heredero.lineage.generation, caido.lineage.generation + 1);
});
