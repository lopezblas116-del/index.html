import test from "node:test";
import assert from "node:assert/strict";
import { countUnreadWorldEvents } from "../src/mundo/notificaciones.js";

test("counts personal events and critical world events, not routine global noise", () => {
  const feed = [
    { i: 1, imp: 4, reg: "EB", ids: [] },
    { i: 2, imp: 5, reg: "EB", ids: [] },
    { i: 3, imp: 5, reg: "PAR", ids: [] },
    { i: 4, imp: 6, reg: "PAR", ids: [] },
    { i: 5, imp: 2, reg: "PAR", ids: ["player-1"] },
  ];

  assert.equal(countUnreadWorldEvents(feed, 0, "player-1", "EB"), 3);
});

test("ignores already-read events and malformed entries safely", () => {
  const feed = [
    { i: 3, imp: 6 },
    { i: "invalid", imp: 6 },
    { imp: 6 },
    null,
  ];

  assert.equal(countUnreadWorldEvents(feed, 3, null, null), 0);
});
