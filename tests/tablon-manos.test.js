import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../src/game.js";
import { tablonDelPuerto, ejecutarEncargo, sugerirEncargo } from "../src/systems.js";

function character() {
  const c = createCharacter({ name: "Aprendiz", traits: ["Valiente"], starterChallenge: true });
  c.ship = { health: 100, maxHealth: 100, acquired: false };
  c.inventory = { provisions: 3, items: [], equipment: [], water: 3, timber: 0 };
  c.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
  return c;
}

test("EL ENCARGO EN MANO (#38): el jugador toma, corre y cobra al toque", () => {
  const c = character();
  const antes = Number(c.berries) || 0;
  const encargo = tablonDelPuerto(c)[0];
  const resultado = ejecutarEncargo(c, encargo.id, () => 0.01); // la suerte no decide: el test sí
  assert.equal(resultado.ok, true, "el encargo corre sin esperar al avatar autónomo");
  assert.equal(Number(c.berries) - antes, encargo.pago, `el pago del tablón (${encargo.pago}) entra al bolsillo`);
  assert.equal(resultado.pago, encargo.pago, "el pago viaja en el resultado para celebrarse en pantalla");
  assert.ok(Number(c.experience) > 0, "la faena también enseña");
  assert.match(String(c.avatarActivity), /victory/, "el avatar celebra");
});

test("SIN DOBLE COBRO: si el avatar ya llevaba el encargo sugerido, se libera", () => {
  const c = character();
  const encargo = tablonDelPuerto(c)[1];
  sugerirEncargo(c, encargo);
  assert.equal(c.encargoSugerido?.id, encargo.id, "el avatar tiene el encargo en mano");
  ejecutarEncargo(c, encargo.id, () => 0.01);
  assert.equal(c.encargoSugerido, undefined, "nadie puede cobrar el mismo encargo dos veces");
});

test("EL ENCARGO QUE NO EXISTE AVISA: sin pago fantasma", () => {
  const c = character();
  const antes = Number(c.berries) || 0;
  const resultado = ejecutarEncargo(c, "encargo-inexistente", () => 0.01);
  assert.equal(resultado.ok, false);
  assert.match(resultado.message, /ya no está en el tablón/);
  assert.equal(Number(c.berries) - antes, 0, "sin monedas por encargos que el puerto no publicó");
});

test("LA FAENA RUDA DEJA BEAT: pago grande enseña el gremio", () => {
  const c = character();
  // un encargo de riesgo 3 (pago ≥ ฿220): la semilla del día manda, lo busco
  const rudo = tablonDelPuerto(c).find((item) => item.riesgo === 3);
  assert.ok(rudo, "hay encargo de riesgo 3 en el tablón");
  const resultado = ejecutarEncargo(c, rudo.id, () => 0.01);
  assert.equal(resultado.ok, true);
  assert.match(resultado.beat, /gremio/, "el beat invita a volver mañana");
});

test("EN MAR ABIERTO NO HAY TABLÓN: el encargo es del puerto", () => {
  const c = character();
  c.location.atSea = true;
  const encargo = tablonDelPuerto(c)[0];
  const resultado = ejecutarEncargo(c, encargo.id, () => 0.01);
  assert.equal(resultado.ok, false);
  assert.match(resultado.message, /atracar/);
});
