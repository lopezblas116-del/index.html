import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter, loadGame, performAction, saveGame } from "../src/game.js";
import { cancelarEncargo, encargoIntentadoHoy, performDockyardAction, resolverEncargo, sugerirEncargo, tablonDelPuerto, tomarEncargo } from "../src/systems.js";
import { resolveLocalActivity } from "../src/ai_engine.js";
import { getMapIslands } from "../src/map.js";

function character(options = {}) {
  // el funnel del jugador nuevo es el starterChallenge: sin barco, sin tripulación náutica
  const c = createCharacter({ name: "Aprendiz", traits: ["Valiente"], starterChallenge: true, ...options });
  c.ship = { health: 100, maxHealth: 100, acquired: false };
  c.inventory ??= { provisions: 3, items: [], equipment: [], water: 3, timber: 0 };
  c.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
  return c;
}

test("LA PRIMERA JORNADA PAGA MÁS: los primeros 60 segundos enseñan, pagan y emocionan", () => {
  const c = character();
  const antes = Number(c.berries) || 0;
  const primera = performDockyardAction(c, "work");
  assert.match(primera.message, /\+฿150/, "el primer pago es generoso: el valor de un click se entiende al toque");
  assert.equal(Number(c.berries) - antes, 150);
  assert.match(primera.beat, /3 tablones.*฿120/, "el pago enseña el paso 2 en la misma ráfaga");
  const segunda = performDockyardAction(c, "work");
  assert.match(segunda.message, /\+฿90/, "después la faena vuelve a su precio normal");
  assert.equal(segunda.beat, null, "el beat es de una sola vez: sin spam de tutorial");
  assert.equal(Number(c.berries) - antes, 240);
});

test("EL ONBOARDING TIENE TRES PASOS: chalupa lista dice el paso 3", () => {
  const c = character();
  c.inventory.timber = 3;
  c.berries = 200;
  const resultado = performDockyardAction(c, "craft");
  assert.equal(resultado.ok, true);
  assert.match(resultado.beat, /Paso 3.*Navegante.*฿75/, "el último beat apunta a la tripulación náutica");
  assert.equal(c.ship.acquired, true);
});

test("LA PISTA LLEGA AL TOQUE EL DÍA 0: un latido, no dos minutos", () => {
  const c = character();
  c.world ??= { day: 0, minuteOfDay: 480 };
  c.location.localTarget = { id: "dock-1", name: "Muelle de Partida", type: "dock", position: { x: 0.3, y: 0.2 }, from: { x: 0, y: 0 }, progress: 0 };
  resolveLocalActivity(c, Math.random);
  assert.equal(c.location.localVenue?.name, "Muelle de Partida", "el venue está activo al primer pulso");
  assert.equal(c.location.localTarget, undefined);
  assert.match(Number(c.location.scenePosition.x).toFixed(1), /0\.3/, "la posición final es la del destino");
});

test("EL DÍA 1 EL MUNDO VUELVE A SU RITMO: dos latidos por rumbo", () => {
  const c = character();
  c.world.day = 1; // createCharacter nace en día 0: aquí ya pasó una noche
  c.location.localTarget = { id: "market-1", name: "Mercado", type: "market", position: { x: 0.3, y: 0.2 }, from: { x: 0, y: 0 }, progress: 0 };
  resolveLocalActivity(c, Math.random);
  assert.match(String(c.location.localTarget?.progress || 0), /1/, "el día 1 avanza a medio rumbo");
  assert.equal(c.location.localVenue, undefined, "todavía no llegó");
  resolveLocalActivity(c, Math.random);
  assert.equal(c.location.localVenue?.name, "Mercado", "al segundo latido llegó");
});

test("EL FUNNEL COMPLETO CABE EN UN RESPIRO: tablones + trabajos = chalupa con margen", () => {
  const c = character();
  // dos jornadas (150 + 90) + tres faenas de tablones (1 garantizado por faena)
  performDockyardAction(c, "work");
  performDockyardAction(c, "work");
  performDockyardAction(c, "gather", () => 0.9); // sin suerte: 1 tablón
  performDockyardAction(c, "gather", () => 0.9);
  performDockyardAction(c, "gather", () => 0.9);
  assert.ok(c.inventory.timber >= 3, "tres faenas alcanzan los 3 tablones");
  assert.ok(c.berries >= 120, `฿${c.berries} alcanza los ฿120 de herrajes`);
  const resultado = performDockyardAction(c, "craft");
  assert.equal(resultado.ok, true, "el jugador nuevo llega al barco sin grind infinito");
});

test("cada isla ofrece un encargo accesible al comenzar", () => {
  const c = character();
  c.world.day = 0;
  for (const island of getMapIslands(c)) {
    c.location.island = island.name;
    const offers = tablonDelPuerto(c);
    assert.equal(offers.length, 4);
    assert.equal(new Set(offers.map((offer) => offer.id)).size, 4);
    assert.ok(offers.some((offer) => offer.pago >= 80 && offer.pago <= 150), island.name);
  }
});

test("un encargo se resuelve al instante, paga una vez y permite subir de nivel", () => {
  const c = character();
  c.experience = 99;
  const offer = tablonDelPuerto(c)[0];
  const berries = c.berries;
  const result = tomarEncargo(c, offer.id, () => 0);
  assert.equal(result.ok, true);
  assert.equal(result.exito, true);
  assert.equal(c.berries, berries + offer.pago);
  assert.equal(c.level, 2);
  assert.ok(c.experience < 100);
  assert.equal(c.psyche.emocion.tipo, "entusiasmo");
  assert.equal(encargoIntentadoHoy(c, offer), true);
  assert.equal(tomarEncargo(c, offer.id, () => 0).ok, false);
  assert.equal(c.berries, berries + offer.pago);
});

test("el intento fallido queda guardado y se renueva al día siguiente", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value)
  } });
  try {
    const c = createCharacter({ name: "Aprendiz", originSea: "East Blue", starterChallenge: true });
    const offer = tablonDelPuerto(c)[0];
    const berries = c.berries;
    const result = tomarEncargo(c, offer.id, () => 0.999);
    assert.equal(result.ok, true);
    assert.equal(result.exito, false);
    assert.equal(c.berries, berries);
    assert.equal(saveGame(c), true);
    const restored = loadGame();
    assert.equal(encargoIntentadoHoy(restored, offer), true);
    assert.equal(tomarEncargo(restored, offer.id, () => 0).ok, false);
    restored.world.day++;
    assert.equal(encargoIntentadoHoy(restored, offer), false);
    restored.encargoSugerido = { ...offer, isla: restored.location.island };
    assert.equal(resolverEncargo(restored, () => 0).exito, true);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

test("un encargo pendiente se puede cancelar sin borrar otro destino", () => {
  const c = character();
  const [first, second] = tablonDelPuerto(c);
  sugerirEncargo(c, first);
  assert.equal(tomarEncargo(c, second.id, () => 0).ok, false);
  c.location.localTarget = { id: "otro-lugar" };
  assert.equal(cancelarEncargo(c).ok, true);
  assert.equal(c.location.localTarget.id, "otro-lugar");
  assert.equal(c.encargoSugerido, undefined);
  assert.equal(tomarEncargo(c, second.id, () => 0).exito, true);
});

test("un encargo pendiente no se cobra en otra isla y sus intentos son por puerto", () => {
  const c = character();
  const offer = tablonDelPuerto(c)[0];
  sugerirEncargo(c, offer);
  const original = c.location.island;
  c.location.island = "Isla Ohara";
  assert.equal(resolverEncargo(c, () => 0).ok, false);
  assert.equal(c.encargoSugerido.id, offer.id);
  c.location.island = original;
  assert.equal(resolverEncargo(c, () => 0).exito, true);
  assert.equal(encargoIntentadoHoy(c, offer), true);
  c.location.island = "Isla Ohara";
  assert.equal(encargoIntentadoHoy(c, offer), false);
});

test("no se pueden tomar encargos en el mar, cautivo o sin una oferta válida", () => {
  const c = character();
  const offer = tablonDelPuerto(c)[0];
  c.location.atSea = true;
  assert.equal(tomarEncargo(c, offer.id).ok, false);
  c.location.atSea = false;
  c.captured = true;
  assert.equal(tomarEncargo(c, offer.id).ok, false);
  c.captured = false;
  assert.equal(tomarEncargo(c, "inexistente").ok, false);
  assert.equal(c.encargoSugerido, undefined);
});
