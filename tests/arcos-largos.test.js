// ARCOS LARGOS (issue #28) — la historia de una isla no cabe en una visita:
// latidos que escalan, la caída cuando nadie sostiene, la bandera cuando el
// pueblo forja, y el ciclo que vuelve a sembrar cuando el desenlace vivió.
import test from "node:test";
import assert from "node:assert/strict";
import { islandEncountersFor } from "../src/island_encounters.js";
import { activeIslandCrisis, aceptarSoberania, advanceIslandStory, beginIslandCrisis, resolveIslandCrisis } from "../src/narrative_engine.js";
import { createLocalWorld } from "../src/geopolitics.js";

const island = { id: "dawn", name: "Isla Dawn", npcs: [{ name: "Makino" }, { name: "Higuma" }] };

function makeCaptain() {
  return {
    id: "captain-1",
    name: "Capitana",
    status: "alive",
    location: { island: "Isla Dawn", atSea: false },
    world: { day: 2, minuteOfDay: 420, news: [], shared: { world: createLocalWorld() } },
    log: [],
    soulCard: { traits: { pros: [], cons: [] } },
    psyche: { morality: { honor: 10, liberty: 10 } }
  };
}

test("el arco vive por latidos: ayudar abre la parte 2, no cierra la historia", () => {
  const captain = makeCaptain();
  const crisis = beginIslandCrisis(captain, island, () => 0);
  assert.ok(crisis);
  const result = resolveIslandCrisis(captain, "help");
  assert.equal(result.ok, true);
  const arco = captain.world.story.arcs.dawn;
  assert.equal(arco.estado, "abierta");
  assert.equal(arco.beat, 2);
  assert.equal(arco.nextBeatDay, 2 + 4 + 2);
  assert.deepEqual(arco.cast, ["Makino", "Higuma"]); // el pleito es de LOS NPC de la isla
  assert.match(result.message, /parte 2/);
});

test("el latido llega solo: rumor de lejos y despertar al pisar la isla", () => {
  const captain = makeCaptain();
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "help");
  captain.world.day = 8; // nextBeatDay
  const sembrado = advanceIslandStory(captain);
  assert.equal(sembrado.seeded, 1);
  assert.match(captain.world.news[0].text, /Llegan rumores desde Isla Dawn/);
  const despertado = beginIslandCrisis(captain, island, () => 0);
  assert.ok(despertado);
  assert.match(despertado.title, /Los suministros del puerto|Disputa en el muelle|Un cargamento desaparecido/);
  assert.equal(activeIslandCrisis(captain, "dawn").id, despertado.id);
  const carta = islandEncountersFor(island, captain).find((e) => e.action === "story-crisis");
  assert.match(carta.title, /^Parte 2 · /); // el arco se lee en la carta
});

test("dos historias forjadas y la isla ofrece su bandera: se adueña el capitán", () => {
  const captain = makeCaptain();
  const world = captain.world.shared.world;
  // arco uno: beat 1 y 2 (la confianza llega a 78 ≥ 75 → cierra forjado)
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "help");
  captain.world.day = 9;
  advanceIslandStory(captain);
  beginIslandCrisis(captain, island, () => 0);
  const cierreUno = resolveIslandCrisis(captain, "help");
  assert.equal(captain.world.story.arcs.dawn.estado, "forjado");
  assert.equal(captain.world.story.islands.dawn.arcsForjados, 1);
  assert.equal(captain.world.story.islands.dawn.ofertaSoberania, undefined);
  assert.match(cierreUno.message, /bandera en alto/);
  // el ciclo respira: pasado el duelo, la isla vuelve a tener historia
  captain.world.day = 25;
  const nueva = advanceIslandStory(captain, () => 0);
  assert.equal(nueva.seeded, 1);
  assert.equal(captain.world.story.arcs.dawn.beat, 1);
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "help"); // latido 1 del arco nuevo
  captain.world.day = 40;
  advanceIslandStory(captain);
  beginIslandCrisis(captain, island, () => 0);
  const cierreDos = resolveIslandCrisis(captain, "help"); // latido 2: confianza 92 → cierra forjado
  assert.match(cierreDos.message, /busca capitán/);
  assert.ok(captain.world.story.islands.dawn.ofertaSoberania);
  const carta = islandEncountersFor(island, captain).find((e) => e.action === "sovereignty");
  assert.ok(carta, "la oferta aparece en la isla");
  const aceptada = aceptarSoberania(captain, world);
  assert.equal(aceptada.ok, true);
  const control = world.islands_control.find((e) => e.island_id === "dawn");
  assert.equal(control.owner_id, "captain-1");
  assert.equal(control.owner_name, "Capitana");
  assert.equal(control.tax_rate, 5);
  assert.equal(control.chaos, 0);
  assert.equal(captain.world.story.islands.dawn.ofertaSoberania, undefined);
});

test("ignorar dos latidos y la isla cae: los explotadores toman el puerto", () => {
  const captain = makeCaptain();
  const world = captain.world.shared.world;
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "ignore"); // latido 1 ignorado: caos +6
  captain.world.day = 9;
  advanceIslandStory(captain);
  beginIslandCrisis(captain, island, () => 0);
  const cierre = resolveIslandCrisis(captain, "ignore"); // latido 2 ignorado: cae
  assert.equal(captain.world.story.arcs.dawn.estado, "caída");
  assert.match(cierre.message, /cayó/);
  const control = world.islands_control.find((e) => e.island_id === "dawn");
  assert.equal(control.owner_name, "Los explotadores locales");
  assert.equal(control.faction, "Tiranos locales");
  assert.equal(control.tax_rate, 15); // el puerto empieza a sangrar
  assert.ok(control.chaos >= 30);
  assert.match(captain.world.news[0].text, /nadie sostuvo el pleito/);
});

test("la caída deja respirar: durante el cooldown no nace historia nueva", () => {
  const captain = makeCaptain();
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "ignore");
  captain.world.day = 9;
  advanceIslandStory(captain);
  beginIslandCrisis(captain, island, () => 0);
  resolveIslandCrisis(captain, "ignore");
  captain.world.day = 12; // dentro del cooldown (cerró en 9 + 10)
  assert.equal(beginIslandCrisis(captain, island, () => 0), null, "la isla vive su consecuencia");
  const nadie = advanceIslandStory(captain, () => 0);
  assert.equal(nadie?.seeded || 0, 0, "el ciclo no siembra antes de tiempo");
});
