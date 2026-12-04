// LA RUTA DE LOS CUATRO: dos verdades, una sola. Las Piedras de la Ruta que lee
// el alma son calcas de las Roads que el mundo vivo guarda; leerlas todas abre
// la misma ruta final que reunir los Cubos Rojos. Y la ley de Impel Down es una.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js"; // deja globalThis.Sim
import { getMapIslands } from "../src/map.js";
import { createCharacter } from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { examinePoneglyph, translateRubbing } from "../src/archaeology_system.js";
import { encargoSangre, resolverEncargo, sugerirEncargo } from "../src/systems.js";

const D = globalThis.D;
const lore = JSON.parse(readFileSync(new URL("../src/data/lore_data.json", import.meta.url), "utf8"));
const topicTipo = Object.fromEntries(lore.poneglyphTopics.map((t) => [t.id, t.type]));
const rojas = Object.entries(lore.sites).filter(([, s]) => topicTipo[s.poi.lore] === "red");

test("las cuatro Piedras de la Ruta señalan las islas donde el mar guarda sus Cubos Rojos", () => {
  assert.equal(rojas.length, 4, "cuatro Roads, no más ni menos: " + rojas.map(([k]) => k));
  const roads = rojas.map(([, s]) => s.poi.road).sort();
  assert.deepEqual(roads, ["hachinosu", "tottoland", "wano", "zou"], "las islas del canon vivo");
  for (const [, s] of rojas) {
    assert.ok(D.ISLA[s.poi.road], `la Road '${s.poi.road}' existe en el mundo vivo`);
    const co = lore.routeCoordinates[s.poi.id];
    assert.ok(co, `el calco '${s.poi.id}' tiene coordenadas`);
    assert.equal(co.x, D.ISLA[s.poi.road].x, `la pista de ${s.poi.id} navega a la isla real`);
    assert.equal(co.y, D.ISLA[s.poi.road].y, "y no a un mar vacío de coordenadas viejas");
    assert.equal(co.name, D.ISLA[s.poi.road].n, "con el nombre que la carta muestra");
  }
});

test("el final de los calcas es la isla final del mar: Laugh Tale, no un horizonte muerto", () => {
  const final = D.ISLAS.find((i) => i.final);
  assert.deepEqual(lore.finalCoordinates, { x: final.x, y: final.y, name: final.n });
});

test("el oro es tesoro: los planos de Plutón y el botín del cráneo", () => {
  const dorados = Object.entries(lore.sites).filter(([, s]) => topicTipo[s.poi.lore] === "gold");
  assert.deepEqual(dorados.map(([k]) => k).sort(), ["onyigashima", "reverse"].sort());
  for (const [, s] of dorados) assert.ok(lore.relicLocations[s.poi.id], `la piedra dorada '${s.poi.id}' entrega su reliquia`);
  for (const k of Object.keys(lore.relicLocations)) {
    assert.ok(dorados.some(([, s]) => s.poi.id === k), "ninguna reliquia huérfana");
  }
});

test("la cuarta Piedra leída avisa al mundo vivo: la ruta abre para el mar entero", () => {
  const llamadas = [];
  globalThis.JUEGO = { sim: { abrirRutaPorSabiduria: (quien) => llamadas.push(quien) } };
  try {
    const captain = createCharacter({ name: "Lectora de Piedras", race: "threeeye" });
    ensureBlockOneData(captain);
    for (const island of getMapIslands().filter((e) => ["sabaody", "paradise", "rusty", "wano"].includes(e.id))) {
      const poi = island.pois.find((p) => p.type === "poneglyph");
      captain.location.island = island.name;
      captain.location.localVenue = { id: poi.id, name: poi.name, type: poi.type };
      examinePoneglyph(captain, island, poi);
    }
    assert.equal(captain.ancientLanguage.routeFragments, 4);
    assert.deepEqual(llamadas, ["Lectora de Piedras"], "el mundo escucha la lectura");
  } finally {
    delete globalThis.JUEGO;
  }
});

test("abrirRutaPorSabiduria abre la ruta final real (la misma de los Cubos Rojos) y es idempotente", () => {
  const sim = new globalThis.Sim(4242);
  assert.ok(!sim.cubosFin);
  assert.ok(sim.abrirRutaPorSabiduria("Lectora de Piedras"));
  assert.ok(sim.cubosFin, "el mundo considera la saga iniciada");
  assert.ok(sim.rutas.some((r) => r.a === "g5" && r.b === "laugh"), "la ruta g5→laugh existe");
  assert.ok(sim.feed.some((e) => String(e.txt || "").includes("Laugh Tale")), "el mar lo narra");
  assert.equal(sim.abrirRutaPorSabiduria("Otra vez"), false, "la ruta no se abre dos veces");
});

test("la ley de Impel Down es una sola: ≥฿30M cruza la gran puerta, el resto al calabozo del puerto", () => {
  const car = { name: "Capitán Prueba", location: { island: "Reino Torino", localVenue: null, localTarget: null }, world: { day: 1 }, stats: { strength: 200, agility: 200, health: 100 }, berries: 0, experience: 0, log: [], avatarActivity: "", autonomy: { paused: true } };
  // cabeza grande: ฿50M — Impel Down, no la cárcel del muelle
  const grande = { id: "g1", name: "Muela Grande", isl: "torino", state: "libre", bounty: 5e7, fac: "pir" };
  const movimientos = [];
  const simGrande = { t: 100, agents: [grande], user: null, mover: (a, isla) => { a.isl = isla; movimientos.push([a.id, isla]); }, ev: () => {} };
  const e1 = encargoSangre(car, simGrande, 7);
  sugerirEncargo(car, e1);
  resolverEncargo(car, () => 0, simGrande);
  assert.equal(grande.state, "prision", "cabeza de ฿50M a la gran prisión");
  assert.equal(grande.isl, "impel", "y al nivel que el mundo dicta");
  assert.deepEqual(movimientos, [["g1", "impel"]]);
  // cabeza chica: calabozo del puerto, sin traslado
  const chica = { id: "c1", name: "Muela Chica", isl: "torino", state: "libre", bounty: 8e6, fac: "pir" };
  const simChica = { t: 100, agents: [chica], user: null, ev: () => {} };
  const e2 = encargoSangre(car, simChica, 7);
  sugerirEncargo(car, e2);
  resolverEncargo(car, () => 0, simChica);
  assert.equal(chica.state, "calabozo", "cabeza de ฿8M espera en el puerto");
  assert.equal(chica.isl, "torino", "sin traslado a Impel Down");
});
