// EL TRIÁNGULO PROFUNDO: códice ↔ piedra ↔ taberna.
// Antes el códice era una sala de lectura sin consecuencias: la arqueología no
// lo leía, la taberna no rumoreaba tus hallazgos. Ahora: quien estudia una
// página reconoce el monolito sin saber glifos, traduce EN PROFUNDIDAD con
// conocimiento extra, la piedra confirma la página (✓), y el puerto murmura
// lo que descifraste.
import test from "node:test";
import assert from "node:assert/strict";

import { getMapIslands } from "../src/map.js";
import { ensureBlockOneData } from "../src/block1.js";
import { createCharacter } from "../src/game.js";
import { canReadAncient, examinePoneglyph, translateRubbing } from "../src/archaeology_system.js";
import { estudiarPagina, sabePagina, syncCodex } from "../src/codex_engine.js";

function capitánEnOhara(nombre, oficio = null) {
  const island = getMapIslands().find((entry) => entry.id === "ohara");
  const poi = island.pois.find((entry) => entry.type === "poneglyph");
  const captain = createCharacter({ name: nombre, originSea: "West Blue" });
  ensureBlockOneData(captain);
  captain.location.island = island.name;
  captain.location.localVenue = { id: poi.id, name: poi.name, type: poi.type };
  if (oficio) captain.profession = oficio;
  return { captain, island, poi };
}

test("estudiar una página la abre de segunda mano y sabePagina la reconoce", () => {
  const { captain, poi } = capitánEnOhara("Cartógrafa Curiosa");
  const res = estudiarPagina(captain, "poneglyphs", poi.lore);
  assert.equal(res.ok, true);
  assert.match(res.message, /segunda mano/);
  assert.equal(sabePagina(captain, "poneglyphs", poi.lore), true);
  assert.ok((captain.codex.mano2 || []).includes(`poneglyphs:${poi.lore}`));
  const otra = estudiarPagina(captain, "poneglyphs", poi.lore);
  assert.equal(otra.ok, false); // idempotente: la página ya está abierta
});

test("sin saber leer, el códice igual te da ojos: reconoces el monolito", () => {
  const { captain, island, poi } = capitánEnOhara("Aprendiz de Ohara");
  const ciego = examinePoneglyph(captain, island, poi);
  assert.equal(ciego.inaccessible, true);
  assert.equal(ciego.reconocido, undefined); // sin códice: pura piedra muda

  const { captain: lectora, island: isla2, poi: poi2 } = capitánEnOhara("Aprendiz con Códice");
  estudiarPagina(lectora, "poneglyphs", poi2.lore);
  const res = examinePoneglyph(lectora, isla2, poi2);
  assert.equal(res.inaccessible, true);
  assert.equal(res.reconocido, "Siglo Vacío"); // la historia leída se vuelve ojos
  assert.equal(canReadAncient(lectora), false); // el oficio no cambió: cambió el saber
});

test("lectura profunda: traducir sabiendo deja marca y conocimiento extra", () => {
  const { captain: recta, island: iA, poi: pA } = capitánEnOhara("Traductora Recta", "Arqueóloga");
  const rA = examinePoneglyph(recta, iA, pA); // traduce de una (tiene oficio)
  assert.equal(rA.translated, true);
  assert.equal(recta.archaeology.translations[0].deep, undefined);
  assert.equal(recta.ancientLanguage.knowledge, 25); // línea base

  const { captain: profunda, island: iB, poi: pB } = capitánEnOhara("Traductora Profunda", "Arqueóloga");
  estudiarPagina(profunda, "poneglyphs", pB.lore); // lee ANTES de pisar la piedra
  const rB = examinePoneglyph(profunda, iB, pB);
  assert.equal(rB.translated, true);
  assert.equal(profunda.archaeology.translations[0].deep, true);
  assert.equal(profunda.archaeology.translations[0].mano2, true);
  assert.equal(profunda.ancientLanguage.knowledge, 50); // piedra (25) + fragmento del códice (25): lo leído cuenta
});

test("la piedra confirma la página: ✓ en el códice, y la mano2 sobrevive", () => {
  const { captain, island, poi } = capitánEnOhara("Confirmadora", "Arqueóloga");
  estudiarPagina(captain, "poneglyphs", poi.lore);
  examinePoneglyph(captain, island, poi);
  syncCodex(captain);
  const token = `poneglyphs:${poi.lore}`;
  assert.ok((captain.codex.piedra || []).includes(token)); // traducida: la piedra la corrobora
  assert.ok((captain.codex.mano2 || []).includes(token)); // y su origen de segunda mano no se borra
});
