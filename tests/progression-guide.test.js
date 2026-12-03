import test from "node:test";
import assert from "node:assert/strict";
import { progressionGuide } from "../src/ui/progression-guide.js";

test("power guidance explains the actual unlock conditions and progress", () => {
  const guide = progressionGuide({ haki: { survivalEvents: 2, resonance: 4 } });
  assert.match(guide.haki, /30 días reales/);
  assert.match(guide.haki, /2\/3/);
  assert.match(guide.fruit, /0,01%/);
  assert.match(guide.territory, /ese botón no es una decisión autónoma/);
});

test("fruit guidance reflects an existing fruit without promising a second one", () => {
  const guide = progressionGuide({ fruit: { name: "Bara Bara no Mi" } });
  assert.match(guide.fruit, /Bara Bara no Mi/);
  assert.match(guide.fruit, /no puede nadar/);
  assert.doesNotMatch(guide.fruit, /0,01%/);
});
