import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, suggestSail, autonomousTick, performAction } from "../src/game.js";
import { trade, marketPrices } from "../src/combat_economy.js";

// ── Jugabilidad: el zarpe elegido por el capitán llega, el hambre es evitable ──

function capitan() {
  const captain = createCharacter({ name: "Pepe Sal", faction: "Pirata", race: "human", originSea: "North Blue" });
  captain.ship = { model: "chalupa", acquired: true, health: 100 };
  captain.crew = [{ name: "Nara", role: "Navegante", loyalty: 80 }];
  captain.inventory ??= { provisions: 6, items: [], equipment: [], water: 3, timber: 0 };
  captain.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
  return captain;
}

test("la orden explícita del capitán se acepta aunque el avatar sea tímido o rebelde", () => {
  const captain = capitan();
  captain.whisper = { affinity: 0, rebellion: 100 }; // la peor personalidad posible
  const resultado = suggestSail(captain, { name: "Orange Town", x: 100, y: 100 });
  assert.equal(resultado.accepted, true, "el jugador manda: el avatar puede quejarse, no desobedecer");
  assert.ok(captain.sailOrder, "la orden queda pendiente para el próximo latido");
});

test("el zarpe elegido llega a la isla pedida aunque el mundo vivo use otro mapa de coordenadas", () => {
  // DOS MAPAS, UN MAR: el mundo vivo dibuja Water 7 en (815,310); el motor la tiene
  // en otra escala. La orden debe aterrizar por NOMBRE, no por distancia.
  const captain = capitan();
  const resultado = suggestSail(captain, { name: "Water 7", x: 815, y: 310 }); // coords del mapa vivo
  assert.equal(resultado.accepted, true);
  for (let i = 0; i < 4 && captain.location.island !== "Water 7"; i++) {
    autonomousTick(captain, { now: Date.now() + (i + 1) * 75_000 });
  }
  assert.equal(captain.location.island, "Water 7", `la carabela debe llegar a Water 7, no derivar: quedó en ${captain.location.island}`);
  assert.equal(captain.location.atSea, false);
});

test("el mercado vende provisiones: el hambre en alta mar es evitable comprando", () => {
  const captain = capitan();
  const precios = marketPrices(captain);
  assert.ok(precios.provision, "el mercado tiene provisiones de viaje");
  captain.berries = 500;
  const antes = captain.inventory.provisions;
  const compra = trade(captain, "provision", "buy");
  assert.equal(compra.ok, true);
  assert.equal(captain.inventory.provisions, antes + 1);
  const venta = trade(captain, "provision", "sell");
  assert.equal(venta.ok, true);
  assert.equal(captain.inventory.provisions, antes);
});

test("el bloqueo de zarpe se DICE, no se calla: el desafío inicial avisa en bitácora", () => {
  const novato = createCharacter({ name: "Novato", faction: "Pirata", race: "human", originSea: "North Blue", starterChallenge: true });
  novato.ship = { model: "chalupa", acquired: true, health: 100 };
  novato.crew = [{ name: "Sena", role: "Cocinera", loyalty: 80 }]; // sin navegante: el gate del desafío
  novato.inventory ??= { provisions: 3, items: [], equipment: [], water: 3, timber: 0 };
  novato.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
  // 1) al PEDIR el zarpe, el gate avisa a tiempo (no 75 segundos después)
  const orden = suggestSail(novato, { name: "Orange Town", x: 100, y: 100 });
  assert.equal(orden.ok, false);
  assert.match(orden.message, /navegante o carpintero/);
  // 2) si el latido igual intenta zarpar, el gate queda en la bitácora (visible, no spam)
  const mensaje = performAction(novato, "navigate");
  assert.match(mensaje, /reclutar al menos un navegante/);
  assert.ok(novato.log.some((line) => line.message.includes("reclutar")), "el gate no puede ser mudo");
  const segunda = performAction(novato, "navigate");
  assert.equal(segunda, mensaje); // mismo gate, sin repetir la entrada
  assert.equal(novato.log.filter((line) => line.message.includes("reclutar")).length, 1, "una sola entrada: sin spam de latidos");
});
