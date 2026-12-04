// EL ATLAS DE LAS OCHO PIEDRAS: cada tipo de piedra se trata por lo que es —
// rojas señalan las Roads del mundo vivo, azules hablan, doradas esconden
// reliquias. El builder puro alimenta el panel; estos tests exigen que la
// lógica distinga, que antes todo era una lista plana de calcos.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import { createCharacter } from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { getMapIslands } from "../src/map.js";
import { examinePoneglyph } from "../src/archaeology_system.js";
import { atlasPiedras } from "../src/ui/atlas_piedras.js";

const D = globalThis.D;
const resolver = (id) => D?.ISLA?.[id]?.n || null;

test("el atlas cuenta ocho piedras y cada tipo pesa lo que el canon manda", () => {
  const atlas = atlasPiedras({});
  assert.equal(atlas.total, 8, "ocho monolitos, no más ni menos");
  assert.equal(atlas.rojas.length, 4, "cuatro Piedras de la Ruta");
  assert.equal(atlas.azules.length, 2, "dos piedras de Historia");
  assert.equal(atlas.doradas.length, 2, "dos piedras de Tesoro");
  for (const p of atlas.rojas) {
    assert.ok(p.road, `${p.id} señala una Road`);
    assert.ok(D.ISLA[p.road], `la Road de ${p.id} existe en el mundo vivo`);
    assert.equal(p.estado, "sin-calco");
  }
});

test("las rojas nombran la isla real a la que señalan: calcas que navegan", () => {
  const atlas = atlasPiedras({}, null, resolver);
  const wano = atlas.rojas.find((p) => p.id === "wano-stone");
  assert.equal(wano.roadName, "País de Wano", "el nombre que la carta del mundo muestra");
  const sabaody = atlas.rojas.find((p) => p.id === "sabaody-stone");
  assert.equal(sabaody.roadName, "Totto Land", "el calco del muelle apunta a la isla del cubo");
  assert.equal(atlas.azules.every((p) => !p.road), true, "las azules no inventan rutas");
  assert.equal(atlas.doradas.every((p) => !p.road), true, "las doradas tampoco");
});

test("alma nueva: ruta 0/4, sin lectura, conocimiento en cero", () => {
  const atlas = atlasPiedras(createCharacter({ name: "Novata" }));
  assert.deepEqual(atlas.ruta, { leidas: 0, de: 4, abierta: false, final: null });
  assert.equal(atlas.lector, false);
  assert.equal(atlas.conocimiento.conocimiento, 0);
  assert.deepEqual(atlas.reliquias, []);
});

test("cuatro calcas leídos: la ruta se abre y cada roja cuenta su verdad", () => {
  const captain = createCharacter({ name: "Cartógrafa de Piedras", race: "threeeye" });
  ensureBlockOneData(captain);
  for (const island of getMapIslands(captain).filter((e) => ["sabaody", "paradise", "rusty", "wano"].includes(e.id))) {
    const poi = island.pois.find((p) => p.type === "poneglyph");
    captain.location.island = island.name;
    captain.location.localVenue = { id: poi.id, name: poi.name, type: poi.type };
    examinePoneglyph(captain, island, poi);
  }
  const atlas = atlasPiedras(captain, null, resolver);
  assert.equal(atlas.lector, true, "la Tribu del Tres Ojos lee");
  assert.equal(atlas.ruta.leidas, 4);
  assert.equal(atlas.ruta.abierta, true, "el mar se pliega");
  assert.equal(atlas.ruta.final.name, "Laugh Tale");
  for (const p of atlas.rojas) {
    assert.equal(p.estado, "descifrado");
    assert.ok(p.coordenadas, `${p.id} aporta coordenadas`);
    assert.ok(p.texto, "y la historia descifrada");
  }
});

test("el oro entrega reliquias y el calco vendido se honra como venta, no como silencio", () => {
  const captain = createCharacter({ name: "Buscador de Botines", race: "threeeye" });
  ensureBlockOneData(captain);
  for (const island of getMapIslands(captain).filter((e) => ["reverse", "onyigashima"].includes(e.id))) {
    const poi = island.pois.find((p) => p.type === "poneglyph");
    captain.location.island = island.name;
    captain.location.localVenue = { id: poi.id, name: poi.name, type: poi.type };
    examinePoneglyph(captain, island, poi);
  }
  const atlas = atlasPiedras(captain, null, resolver);
  for (const p of atlas.doradas) {
    assert.equal(p.estado, "descifrado");
    assert.ok(p.reliquia, `${p.id} entrega su reliquia`);
  }
  assert.equal(atlas.reliquias.length, 2, "los mapas del tesoro viven en el alma");
  // un calco SIN traducción tiene su propio estado: 'calco' en mano, 'vendido' al venderlo —
  // y vender no borra la piedra del atlas ni revienta el builder (el HUD pasa lore=null)
  captain.archaeology.rubbings.push({ id: "rubbing-ohara-stone", siteId: "ohara-stone", glyphs: "xx", sold: false });
  const enMano = atlasPiedras(captain).azules.find((p) => p.id === "ohara-stone");
  assert.equal(enMano.estado, "calco");
  assert.equal(enMano.calcoId, "rubbing-ohara-stone", "hay botón de venta mientras el calco esté en mano");
  captain.archaeology.rubbings[2].sold = true;
  const vendido = atlasPiedras(captain).azules.find((p) => p.id === "ohara-stone");
  assert.equal(vendido.estado, "vendido");
  assert.equal(vendido.calcoId, null, "sin calco en mano no hay botón de venta");
  // lore null no revienta: el HUD invoca así
  assert.equal(atlasPiedras(captain, null).total, 8);
});
