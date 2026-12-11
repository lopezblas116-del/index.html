import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../src/game.js";
import { performDockyardAction } from "../src/systems.js";
import { trade } from "../src/combat_economy.js";

// ── Oficios con manos (#26) y la memoria de los muelles (#27) ──

function capitanAtracado() {
  const captain = createCharacter({ name: "Pepe Sal", faction: "Pirata", race: "human", originSea: "North Blue" });
  captain.ship = { model: "chalupa", acquired: true, health: 80 };
  captain.berries = 500;
  captain.inventory ??= { provisions: 3, items: [], equipment: [], water: 3, timber: 0 };
  captain.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
  captain.logPose = { alignment: 0, required: 3 };
  captain.stats.health = 60;
  captain.stats.maxHealth = 100;
  return captain;
}

test("el oficio sin tripulante no trabaja: la acción exige su oficio a bordo", () => {
  const captain = capitanAtracado();
  const resultado = performDockyardAction(captain, "job-cocinero");
  assert.equal(resultado.ok, false);
  assert.match(resultado.message, /oficio no navega contigo/);
  assert.equal(captain.berries, 500, "sin oficio a bordo no se cobra nada");
});

test("cocinera a bordo: la gran olla paga ฿25 y suma 2 provisiones (rol en femenino incluido)", () => {
  const captain = capitanAtracado();
  captain.crew = [{ name: "Sena", role: "Cocinera", loyalty: 80 }]; // femenino: empieza con "cocin"
  const resultado = performDockyardAction(captain, "job-cocinero");
  assert.equal(resultado.ok, true);
  assert.equal(captain.inventory.provisions, 5);
  assert.equal(captain.berries, 475);
});

test("médico, carpintero y navegante: cada oficio deja SU efecto medible", () => {
  const medico = capitanAtracado();
  medico.crew = [{ name: "Doc", role: "Médico", loyalty: 70 }];
  assert.equal(performDockyardAction(medico, "job-medico").ok, true);
  assert.equal(medico.stats.health, 85);

  const carpintero = capitanAtracado();
  carpintero.crew = [{ name: "Tomo", role: "Carpintero", loyalty: 70 }];
  assert.equal(performDockyardAction(carpintero, "job-carpintero").ok, true);
  assert.equal(carpintero.ship.health, 95);

  const navegante = capitanAtracado();
  navegante.crew = [{ name: "Nara", role: "Navegante", loyalty: 70 }];
  navegante.mission = { status: "active", island: "Orange Town" };
  assert.equal(performDockyardAction(navegante, "job-navegante").ok, true);
  assert.equal(navegante.logPose.alignment, 1);
});

test("sin monedas el oficio no trabaja, y la bodega llena no compra comida que se pudre", () => {
  const sinMonedas = capitanAtracado();
  sinMonedas.crew = [{ name: "Sena", role: "Cocinera", loyalty: 80 }];
  sinMonedas.berries = 10;
  assert.equal(performDockyardAction(sinMonedas, "job-cocinero").ok, false);

  const bodegaLlena = capitanAtracado();
  bodegaLlena.crew = [{ name: "Sena", role: "Cocinera", loyalty: 80 }];
  bodegaLlena.inventory.provisions = 30;
  const resultado = performDockyardAction(bodegaLlena, "job-cocinero");
  assert.equal(resultado.ok, false);
  assert.match(resultado.message, /pudrir/);
});

test("la isla recuerda los tratos: cinco compras dejan fama local (la tarjeta la lee)", () => {
  const captain = capitanAtracado();
  captain.berries = 5000;
  for (let i = 0; i < 5; i++) assert.equal(trade(captain, "provision", "buy").ok, true);
  const isla = { id: "flevance" };
  // la clave de fama usa el id de la isla del mapa del motor
  const clave = Object.keys(captain.world.famas || {})[0];
  assert.ok(clave, "la fama local queda registrada");
  assert.ok(Number(captain.world.famas[clave].comercios) >= 5, "5+ tratos: precios amables para el próximo capitán");
});
