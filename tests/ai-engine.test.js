import test from "node:test";
import assert from "node:assert/strict";
import { chooseAutonomousAction, ensurePsyche, evaluateWhisper, recordActionOutcome, resolveLocalActivity, resolvePortDilemma, writeDailyReflection } from "../src/ai_engine.js";
import { createCharacter, sendWhisper } from "../src/game.js";
import { getMapIslands } from "../src/map.js";
import { beginStarterIslandAdventure } from "../src/narrative_engine.js";
import { sugerirEncargo, tablonDelPuerto } from "../src/systems.js";

test("legacy avatars receive a bounded psyche and personality-weighted decisions", () => {
  const captain = createCharacter({ name: "Cartógrafa", alignment: "Justicia", traits: ["Prudente", "Leal"] });
  assert.equal(ensurePsyche(captain).morality.honor, 68);
  assert.equal(chooseAutonomousAction({ ...captain, stats: { health: 10, maxHealth: 100 } }, () => 0.5), "rest");
  assert.ok(captain.psyche.morality.liberty >= 0 && captain.psyche.morality.liberty <= 100);
});

test("contradictory whispers can be reinterpreted and are recorded as reflection", () => {
  const captain = createCharacter({ name: "Valiente", traits: ["Valiente", "Leal"] });
  assert.equal(evaluateWhisper(captain, "rest").against, true);
  const rolls = [0.99, 0, 0.5];
  const result = sendWhisper(captain, "descansa", () => rolls.shift() ?? 0.5);
  assert.ok(result.reinterpretedAction);
  assert.ok(captain.log.some((entry) => entry.message.includes("lo reinterpreta")));
});

test("port dilemmas resolve from the captain's moral compass only once per island and day", () => {
  const captain = createCharacter({ name: "Capitana", alignment: "Justicia" });
  captain.world.day = 3;
  const event = resolvePortDilemma(captain, () => 0);
  assert.ok(event);
  assert.equal(event.location, captain.location.island);
  assert.ok(captain.psyche.diary[0].text.includes(event.choice.text));
  assert.equal(resolvePortDilemma(captain, () => 0), null);
});

test("daily reflections are literary diary entries and idempotent", () => {
  const captain = createCharacter({ name: "Navegante" });
  captain.world.day = 4;
  const entry = writeDailyReflection(captain);
  assert.match(entry.text, /cerrar el día 4/);
  assert.equal(writeDailyReflection(captain), null);
});

test("combat outcomes update mood and honor in the persistent psyche", () => {
  const captain = createCharacter({ name: "Guardia" });
  const honor = captain.psyche.morality.honor;
  recordActionOutcome(captain, "combat", { wins: true });
  assert.equal(captain.psyche.mood, "Eufórico");
  assert.equal(captain.psyche.morality.honor, honor + 2);
  recordActionOutcome(captain, "combat", { wins: false });
  assert.equal(captain.psyche.mood, "Vengativo");
});

test("urgent fatigue defers whispers and the avatar walks to its data-driven local venue", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue" });
  captain.psyche.needs.fatigue = 70;
  const whisper = sendWhisper(captain, "entrena", () => 0);
  assert.equal(whisper.deferred, true);
  assert.equal(captain.location.localTarget.name, "Taberna de Makino");
  captain.world.day = 1; // el ritmo de dos latidos es el del mundo ya asentado; el día 0 llega al toque
  resolveLocalActivity(captain, () => 0);
  const visit = resolveLocalActivity(captain, () => 0);
  assert.match(visit.message, /entra en Taberna de Makino/);
  assert.equal(captain.location.localVenue.id, "makino-tavern");
  assert.equal(captain.location.scenePosition.x, 112);
  assert.ok(captain.psyche.diary[0].text.includes("Taberna de Makino"));
});

test("un encargo sigue pendiente después de descansar y se resuelve al llegar al tablón", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue" });
  captain.world.day = 0;
  captain.psyche.needs.fatigue = 70;
  const encargo = tablonDelPuerto(captain)[0];
  const berries = captain.berries;
  assert.equal(sugerirEncargo(captain, encargo).ok, true);

  resolveLocalActivity(captain, () => 0);
  assert.equal(captain.location.localTarget.type, "tavern");
  resolveLocalActivity(captain, () => 0);
  assert.equal(captain.localSuggestion, "puerto-tablon");
  assert.equal(captain.encargoSugerido.id, encargo.id);
  resolveLocalActivity(captain, () => 0);
  assert.equal(captain.location.localTarget.type, "tablon");
  const result = resolveLocalActivity(captain, () => 0);
  assert.match(result.message, /Encargo cumplido/);
  assert.equal(captain.berries, berries + encargo.pago);
  assert.equal(captain.encargoSugerido, undefined);
  assert.equal(captain.localSuggestion, undefined);
});

test("el resultado del encargo usa el azar de la simulación", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue" });
  captain.world.day = 0;
  const encargo = { id: "prueba", nombre: "Encargo arriesgado", riesgo: 3, pago: 100 };
  sugerirEncargo(captain, encargo);
  const berries = captain.berries;
  resolveLocalActivity(captain, () => 0.99);
  const result = resolveLocalActivity(captain, () => 0.99);
  assert.match(result.message, /salió mal/);
  assert.equal(captain.berries, berries);
  assert.equal(captain.encargoSugerido, undefined);
});

test("un contrato de sangre sugerido captura a la presa del mundo al llegar", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue" });
  captain.world.day = 0;
  const target = { id: "presa", name: "Pirata", isl: "dawn", state: "libre", bounty: 8e6, fac: "pir" };
  const sim = { t: 10, agents: [target] };
  const encargo = tablonDelPuerto(captain, sim).find((item) => item.id === "sangre");
  assert.ok(encargo);
  sugerirEncargo(captain, encargo);
  resolveLocalActivity(captain, () => 0, { sim });
  const result = resolveLocalActivity(captain, () => 0, { sim });
  assert.match(result.message, /Encargo cumplido/);
  assert.equal(target.state, "calabozo");
});

test("arriving at a starting-island point of interest unlocks the starter decision", () => {
  const captain = createCharacter({ name: "Navegante", originSea: "East Blue", starterChallenge: true });
  const island = getMapIslands(captain).find((entry) => entry.name === captain.location.island);
  assert.equal(beginStarterIslandAdventure(captain, island), true);
  const poi = island.pois.find((entry) => entry.id === captain.world.story.starterAdventure.cluePoiId);

  captain.location.localTarget = {
    ...poi,
    position: { x: poi.x, y: poi.y },
    from: captain.location.scenePosition,
    progress: 1
  };
  const visit = resolveLocalActivity(captain, () => 0);

  assert.equal(captain.location.localVenue.id, poi.id);
  assert.equal(captain.world.story.starterAdventure.status, "decision-ready");
  assert.match(visit.message, new RegExp(poi.name));
});
