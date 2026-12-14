// BUSTER CALL REAL + JEFES EN GUARDIA (issues #34/#35) — lo que era texto
// ahora llega: cinco cruceros, fuego, ceniza; y el tirano se enfrenta en su guarida.
import test from "node:test";
import assert from "node:assert/strict";
import { movilizarBusterCall, advanceLocalWorld, createLocalWorld } from "../src/geopolitics.js";
import { desafiarJefeDeIsla } from "../src/game.js";
import { attackWorldNoble } from "../src/politics.js";
import { applyGMEvent } from "../src/gm_engine.js";
import { aplicarBusterLocal } from "../src/narrative_engine.js";
import { EVENT_TYPES } from "../src/event_dispatcher.js";
import { createCharacter } from "../src/game.js";
import { islandEncountersFor } from "../src/island_encounters.js";
import { getMapIslands } from "../src/map.js";
import { createNetwork } from "../src/network.js";

function makeWorld() {
  const world = createLocalWorld();
  world.last_cycle_day = 0;
  return world;
}

function makeCaptain() {
  const captain = createCharacter({ name: "Capitana", originSea: "East Blue" });
  captain.location = { island: "Isla Dawn", atSea: false };
  return captain;
}

function capturarEventos() {
  const events = [];
  const target = new EventTarget();
  target.addEventListener(`onepiece:${EVENT_TYPES.busterCallStarted}`, (e) => events.push(e.detail));
  globalThis.document = target;
  return events;
}

test("el Buster Call avisa una vez: Den Den Mushi, tres días, el mar cerrado", () => {
  const world = makeWorld();
  const events = capturarEventos();
  const buster = movilizarBusterCall(world, "dawn", 10, "atacó a la comitiva noble");
  assert.equal(buster.fase, "aviso");
  assert.equal(buster.llegadaDay, 13);
  assert.equal(buster.bombardeoDay, 15);
  assert.ok(world.islands_control.find((i) => i.island_id === "dawn").blockade_until_day >= 17);
  assert.match(world.global_events[0].text, /BUSTER CALL/);
  assert.match(world.global_events[0].text, /tres días/);
  assert.deepEqual(events, [{ islandId: "dawn", islandName: "Isla Dawn", fase: "aviso", llegadaDay: 13, bombardeoDay: 15 }]);
  assert.equal(movilizarBusterCall(world, "arlong", 10, "otra causa"), null); // una flota a la vez
});

test("la flota cumple: aviso → cruceros → fuego → ceniza", () => {
  const world = makeWorld();
  movilizarBusterCall(world, "dawn", 0, "una anarquía que el Gobierno no negocia");
  advanceLocalWorld(world, 3, () => 1); // los cruceros emergen
  const dawn = world.islands_control.find((i) => i.island_id === "dawn");
  assert.equal(dawn.buster.fase, "flota");
  assert.equal(dawn.besieged_by, "Buster Call");
  assert.equal(dawn.defense_level, 0);
  advanceLocalWorld(world, 5, () => 1); // el fuego
  assert.equal(dawn.buster.fase, "bombardeo");
  assert.equal(dawn.owner_name, "Gobierno Mundial");
  assert.equal(dawn.faction, "Marina");
  assert.equal(dawn.chaos, 100);
  assert.equal(dawn.treasury, 0);
  assert.match(world.global_events[0].text, /arde/);
  advanceLocalWorld(world, 22, () => 1); // la ceniza se asienta
  assert.equal(dawn.buster.fase, "ceniza");
  assert.equal(dawn.chaos, 40);
  assert.equal(dawn.besieged_by, undefined);
  assert.match(world.global_events[0].text, /ceniza/);
});

test("el Gobierno no negocia la anarquía: caos 90+ y la flota responde", () => {
  const world = makeWorld();
  const dawn = world.islands_control.find((i) => i.island_id === "dawn");
  dawn.chaos = 95;
  dawn.faction = "Marina";
  advanceLocalWorld(world, 1, () => 0); // random 0 < 0.04 → moviliza
  assert.equal(dawn.buster.fase, "aviso");
});

test("atacar a la comitiva noble tiene precio: la flota zarpa hacia la isla", () => {
  const world = makeWorld();
  const captain = makeCaptain();
  captain.world.shared = { world };
  const resultado = attackWorldNoble(captain, world);
  assert.equal(resultado.ok, true);
  assert.match(resultado.message, /tres días/);
  const dawn = world.islands_control.find((i) => i.island_id === "dawn");
  assert.equal(dawn.buster.fase, "aviso");
  assert.match(dawn.buster.causa, /comitiva noble/);
});

test("el evento GM del Buster ya no es un aviso vacío: moviliza de verdad", () => {
  const world = makeWorld();
  const captain = makeCaptain();
  captain.world.shared = { world };
  const evento = applyGMEvent(captain, "buster_call", "manual");
  assert.match(evento.text, /Buster Call contra Isla Dawn/);
  assert.equal(world.islands_control.find((i) => i.island_id === "dawn").buster.fase, "aviso");
});

test("el jefe de la guarida se enfrenta: peaje de tropas, recompensa, isla libre", () => {
  const world = makeWorld();
  world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 2, reward: 500000, hideout: "Isla Dawn" }];
  world.islands_control.find((i) => i.island_id === "dawn").faction = "Tirano";
  world.islands_control.find((i) => i.island_id === "dawn").chaos = 80;
  const captain = makeCaptain();
  captain.level = 25;
  captain.stats.strength = 200;
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  const hpInicial = captain.stats.health;
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.1;
    const result = desafiarJefeDeIsla(captain, world);
    assert.equal(result.wins, true);
    assert.ok(captain.berries >= 500000 - 1000); // la recompensa se paga
    const jefe = world.bosses[0];
    assert.equal(jefe.status, "imprisoned");
    assert.equal(jefe.troops, 0);
    const dawn = world.islands_control.find((i) => i.island_id === "dawn");
    assert.equal(dawn.faction, "Libre"); // la isla liberada
    assert.equal(dawn.chaos, 40);
    assert.equal(captain.world.story.islands.dawn.trust, 65); // el pueblo recuerda quién vino
    assert.ok(captain.stats.health <= hpInicial - 8); // el peaje de 2 tropas + el duelo duele
    assert.match(captain.world.news[0].text, /cayó en su guarida/);
  } finally { Math.random = originalRandom; }
});

test("las tácticas alteran el riesgo y muestran la probabilidad real", () => {
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.1;
    const fight = (tactic, roll = () => 0) => {
      const world = makeWorld();
      world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 2, reward: 500 }];
      const captain = makeCaptain();
      captain.level = 25;
      captain.stats.strength = 200;
      captain.stats.agility = 0;
      captain.stats.health = captain.stats.maxHealth = 200;
      captain.world.shared = { status: "local", world };
      const card = islandEncountersFor(getMapIslands(captain).find((island) => island.id === "dawn"), captain).find((entry) => entry.action === "boss");
      assert.deepEqual(card.actions.map((action) => action.choice), ["fight", "defensive", "stealth"]);
      assert.match(card.warning, /35%/);
      const result = desafiarJefeDeIsla(captain, world, tactic, roll);
      assert.equal(result.wins, true);
      return { result, lost: 200 - captain.stats.health };
    };
    const direct = fight("fight");
    const guard = fight("defensive");
    const stealth = fight("stealth");
    const ambush = fight("stealth", () => 0.99);
    assert.equal(direct.lost, 13);
    assert.equal(guard.lost, 7);
    assert.equal(stealth.lost, 7);
    assert.equal(ambush.lost, 17);
    assert.equal(stealth.result.stealthSucceeded, true);
    assert.equal(ambush.result.stealthSucceeded, false);
  } finally { Math.random = originalRandom; }
});

test("una táctica inválida no modifica la partida y una derrota deja al jefe en pie", () => {
  const world = makeWorld();
  world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 2, reward: 500 }];
  const captain = makeCaptain();
  captain.level = 1;
  captain.stats.strength = 0;
  captain.stats.agility = 0;
  captain.stats.health = 10;
  const before = JSON.stringify({ captain, world });
  assert.equal(desafiarJefeDeIsla(captain, world, "unknown").ok, false);
  assert.equal(JSON.stringify({ captain, world }), before);
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.99;
    const result = desafiarJefeDeIsla(captain, world, "fight");
    assert.equal(result.wins, false);
    assert.equal(result.dead, true);
    assert.equal(world.bosses[0].status, "active");
  } finally { Math.random = originalRandom; }
});

test("la guardia reduce el poder de ataque y puede cambiar el resultado", () => {
  const originalRandom = Math.random;
  try {
    Math.random = () => 0;
    const fight = (tactic) => {
      const world = makeWorld();
      world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 0, reward: 0 }];
      const captain = makeCaptain();
      captain.level = 1;
      captain.stats.strength = 8;
      captain.stats.agility = 0;
      captain.stats.ingenuity = 0;
      return desafiarJefeDeIsla(captain, world, tactic);
    };
    assert.equal(fight("fight").wins, true);
    assert.equal(fight("defensive").wins, false);
  } finally { Math.random = originalRandom; }
});

test("el sigilo cambia el duelo incluso cuando no hay tropas", () => {
  const originalRandom = Math.random;
  try {
    Math.random = () => 0;
    const fight = (roll) => {
      const world = makeWorld();
      world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 0, reward: 0 }];
      const captain = makeCaptain();
      captain.level = 1;
      captain.stats.strength = 4;
      captain.stats.agility = 0;
      captain.stats.ingenuity = 0;
      return desafiarJefeDeIsla(captain, world, "stealth", roll);
    };
    assert.equal(fight(() => 0).wins, true);
    assert.equal(fight(() => 1).wins, false);
  } finally { Math.random = originalRandom; }
});

test("la victoria en una guarida persiste en el mundo local", () => {
  const entries = new Map();
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key)
  };
  const network = createNetwork({ config: {}, storage });
  const world = network.snapshot().world;
  world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 2, reward: 500 }];
  const captain = makeCaptain();
  captain.level = 25;
  captain.stats.strength = 200;
  captain.world.shared = { status: "local", world };
  const originalRandom = Math.random;
  try {
    Math.random = () => 0.1;
    assert.equal(desafiarJefeDeIsla(captain, world, "defensive").wins, true);
    assert.equal(network.persistLocalWorld(), true);
    const reloaded = createNetwork({ config: {}, storage }).snapshot().world;
    assert.equal(reloaded.bosses.find((boss) => boss.island_id === "dawn").status, "imprisoned");
  } finally { Math.random = originalRandom; }
});

test("el Buster cobra local: los arcos mueren sin final y el que no zarpó, arde", () => {
  const captain = makeCaptain();
  captain.world.story = { arcs: { dawn: { estado: "abierta", beat: 2, cast: ["Makino", "Higuma"], islandName: "Isla Dawn" } }, coolDown: {} };
  const r1 = aplicarBusterLocal(captain, { islandId: "dawn", islandName: "Isla Dawn", fase: "flota" });
  assert.equal(r1.ok, true);
  assert.equal(captain.world.story.arcs.dawn.estado, "caída");
  assert.equal(captain.world.story.coolDown.dawn, captain.world.day + 30);
  assert.match(captain.world.news[0].text, /terminó sin final/);
  // bombardeo con el capitán en el puerto: el fuego cobra con el cuerpo
  captain.world.day = 5;
  captain.stats.health = 100;
  aplicarBusterLocal(captain, { islandId: "dawn", islandName: "Isla Dawn", fase: "bombardeo" });
  assert.equal(captain.stats.health, 35);
  // y con poca vida: la muerte
  captain.stats.health = 8;
  const muerte = aplicarBusterLocal(captain, { islandId: "dawn", islandName: "Isla Dawn", fase: "bombardeo" });
  assert.equal(muerte.muerte, "El Buster Call");
  assert.equal(captain.stats.health, 0);
});
