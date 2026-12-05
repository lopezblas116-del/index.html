import test from "node:test";
import assert from "node:assert/strict";
import { getMapIslands } from "../src/map.js";
import { ISLAND_DATA } from "../src/islands_data.js";
import { drawIslandScene, drawIslandSceneContext, drawPixelAvatar, npcAppearanceFor } from "../src/island_renderer.js";
import "../src/mundo/datos_mundo.js";

test("each mapped island has its own stable scene and island-specific options", () => {
  const islands = getMapIslands({ id: "captain" });
  assert.equal(new Set(islands.map((island) => island.id)).size, islands.length);
  for (const island of islands) {
    assert.ok(Object.hasOwn(ISLAND_DATA, island.id), `Missing island ${island.id}`);
    assert.ok(island.localScene.options.includes("tavern"));
    assert.ok(Number.isInteger(island.localScene.seed));
    assert.deepEqual(island.localScene, getMapIslands({ id: "captain" }).find((item) => item.id === island.id).localScene);
  }
  assert.equal(islands.find((item) => item.id === "weatheria").localScene.theme, "sky");
  assert.ok(islands.find((item) => item.id === "sabaody").localScene.options.includes("blackmarket"));
  assert.ok(islands.find((item) => item.id === "ohara").localScene.options.includes("poneglyph"));
  assert.ok(!islands.find((item) => item.id === "dawn").localScene.options.includes("blackmarket"));
});

test("every playable and world-map island has its own landmark and lore", () => {
  const islands = getMapIslands();
  for (const island of islands) {
    assert.ok(island.landmark, `${island.id} is missing its landmark`);
    assert.ok(island.lore, `${island.id} is missing its lore`);
    assert.ok(island.districts.length >= 3, `${island.id} is missing local districts`);
    assert.equal(island.localScene.landmark, island.landmark);
    const calls = [];
    const ctx = { fillStyle: "", fillRect(...rect) { calls.push([this.fillStyle, ...rect]); } };
    drawIslandScene({ getContext: () => ctx }, island, null);
    assert.ok(calls.length > 80, `${island.id} landmark did not render`);
  }
  const world = globalThis.D;
  assert.ok(world.ISLAS.length > islands.length);
  for (const island of world.ISLAS) {
    assert.ok(world.LORE[island.id]?.trim(), `${island.id} is missing world-map lore`);
  }
});

test("requested island venues are loaded from island data with medium-map coordinates", () => {
  const islands = getMapIslands();
  const expected = {
    dawn: ["Taberna de Makino", "Muelle de Partida", "Molino de Viento", "Cabaña de Dadan", "Guarida de Higuma", "Tablón de Puerto"],
    shells: ["Base Militar del Capitán Morgan", "Patio de Ejecuciones", "Mercado Urbano", "Tablón de Puerto"],
    baratie: ["Cubierta Principal", "Cocina de Zeff", "Comedor Flotante", "Guarida de Don Krieg", "Tablón de Puerto"],
    arlong: ["Torre de Arlong", "Plaza Conomi", "Astillero de Gyojins", "Tablón de Puerto"],
    loguetown: ["Plaza de la Plataforma de Ejecución", "Tienda de Katanas de Ipponmatsu", "Bar Gold Roger", "Guarida de Capitán Smoker", "Tablón de Puerto"]
  };
  for (const [id, names] of Object.entries(expected)) {
    const points = islands.find((island) => island.id === id).pois;
    assert.deepEqual(points.map((point) => point.name), names);
    assert.ok(points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));
  }
});

test("scene renderer uses each island design without changing game state", () => {
  const calls = [];
  const ctx = { fillRect: (...args) => calls.push(args), createLinearGradient: () => ({ addColorStop() {} }) };
  const canvas = { getContext: () => ctx };
  const islands = getMapIslands();
  const character = { appearance: { skin: "Oscura" } };
  const original = structuredClone(character);
  for (const island of islands) drawIslandScene(canvas, island, character);
  assert.deepEqual(character, original);
  assert.ok(calls.length > islands.length * 20);
});

test("island scenes use an organic shoreline and a restrained color grade", () => {
  const ellipses = [];
  let coastlineCurves = 0;
  const filters = [];
  const ctx = {
    fillStyle: "",
    beginPath() {},
    moveTo() {},
    quadraticCurveTo() { coastlineCurves++; },
    closePath() {},
    ellipse(...shape) { ellipses.push(shape); },
    fill() {},
    stroke() {},
    fillRect() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    set filter(value) { filters.push(value); }
  };
  const island = getMapIslands().find((item) => item.id === "dawn");
  drawIslandScene({ getContext: () => ctx }, island, null);
  assert.ok(coastlineCurves >= 32, "the coast must be irregular, not a repeated oval or rectangular tile");
  assert.ok(ellipses.some(([, , rx]) => rx === 226), "the terrain keeps only a few contour marks");
  assert.equal(filters[0], "saturate(.76) contrast(1.04)");
  assert.equal(filters.at(-1), "none", "the grade must not desaturate UI or characters");
});

test("remote previews do not draw the avatar at the dock", () => {
  const calls = [];
  const canvas = { getContext: () => ({ fillRect: (...args) => calls.push(args), createLinearGradient: () => ({ addColorStop() {} }) }) };
  const island = getMapIslands().find((item) => item.id === "dawn");
  drawIslandScene(canvas, island, null);
  const previewPixels = calls.length;
  calls.length = 0;
  drawIslandScene(canvas, island, { appearance: { skin: "Oscura" } });
  assert.ok(calls.length > previewPixels, "the docked avatar adds its layered pixel-art sprite");
});

test("fortified Shells Town and Loguetown have distinct city landmarks", () => {
  const islands = getMapIslands();
  const render = (id) => {
    const calls = [];
    const ctx = { fillRect: (...args) => calls.push([ctx.fillStyle, ...args]) };
    drawIslandScene({ getContext: () => ctx }, islands.find((island) => island.id === id), null);
    return calls;
  };
  const shells = render("shells"), loguetown = render("loguetown");
  assert.ok(shells.some(([color, x, y]) => color === "#aab7b2" && x === 305 && y === 13));
  assert.ok(loguetown.some(([color, x, y]) => color === "#73533d" && x === 297 && y === 151));
  assert.notDeepEqual(shells, loguetown);
});

test("Water 7 has a canal, two bridges, stepped districts, and a fountain", () => {
  const islands = getMapIslands();
  const render = (id) => {
    const calls = [];
    const ctx = { fillRect: (...args) => calls.push([ctx.fillStyle, ...args]) };
    drawIslandScene({ getContext: () => ctx }, islands.find((island) => island.id === id), null);
    return calls;
  };
  const water7 = render("water7");
  assert.ok(water7.some(([color, x, y, width, height]) =>
    color === "#397d8d" && x === 294 && y === 26 && width === 42 && height === 244));
  assert.ok(water7.some(([color, x, y, width, height]) =>
    color === "#a7835a" && x === 268 && y === 95 && width === 104 && height === 9));
  assert.ok(water7.some(([color, x, y, width, height]) =>
    color === "#a7835a" && x === 268 && y === 184 && width === 104 && height === 9));
  assert.ok(water7.some(([color, x, y]) => color === "#c6bea5" && x === 316 && y === 237));
  assert.ok(!water7.some(([color, x, y]) => color === "#74523a" && x === 170 && y === 272));
  assert.ok(render("dawn").some(([color, x, y, width, height]) =>
    color === "#ad8058" && x === 424 && y === 63 && width === 8 && height === 63));
});

test("Sabaody has giant mangroves and bubbles instead of the generic harbor", () => {
  const islands = getMapIslands();
  const calls = [];
  const ctx = { fillRect: (...args) => calls.push([ctx.fillStyle, ...args]) };
  drawIslandScene({ getContext: () => ctx }, islands.find((island) => island.id === "sabaody"), null);
  assert.ok(calls.some(([color, x, y, width, height]) =>
    color === "#866047" && x === 82 && y === 57 && width === 21 && height === 154));
  assert.ok(calls.some(([color, x, y, width, height]) =>
    color === "rgba(227,245,237,.75)" && x === 352 && y === 61 && width === 13 && height === 13));
  assert.ok(calls.some(([color, x, y]) => color === "#75543f" && x === 61 && y === 191));
  assert.ok(!calls.some(([color, x, y]) => color === "#74523a" && x === 170 && y === 272));
});

test("32-pixel full-body sprite adds legs without drawing outside the portrait canvas", () => {
  const calls = [];
  const ctx = { fillRect: (...args) => calls.push(args) };
  drawPixelAvatar(ctx, {}, { fullBody: true });
  assert.ok(calls.some(([x, y, w, h]) => x === 11 && y === 28 && w === 4 && h === 3));
  assert.ok(calls.every(([, y, , h]) => y >= 0 && y + h <= 32));
  calls.length = 0;
  drawPixelAvatar(ctx, {});
  assert.ok(!calls.some(([, y]) => y >= 32));
});

test("idle sprites animate and equipped armor and weapons add visible pixels", () => {
  const render = (options = {}) => {
    const calls = [];
    const ctx = { fillStyle: "", fillRect(...rect) { calls.push([this.fillStyle, ...rect]); } };
    drawPixelAvatar(ctx, {}, { fullBody: true, ...options });
    return calls;
  };
  assert.notDeepEqual(render({ time: 0 }), render({ time: 600 }));
  const plain = render();
  const equipped = render({ equipment: { armor: "Armadura de placas", weapon: "Sable" } });
  assert.ok(equipped.length > plain.length);
  assert.ok(equipped.every(([, , y, , h]) => y >= 0 && y + h <= 32));
});

test("known NPC portraits are distinct and island names do not impersonate Arlong", () => {
  const portraits = ["Makino", "Capitán Morgan", "Zeff", "Arlong", "Capitán Smoker"].map(npcAppearanceFor);
  assert.deepEqual(portraits.map((portrait) => portrait.portrait), ["makino", "morgan", "zeff", "arlong", "smoker"]);
  assert.equal(npcAppearanceFor("Rumores de Arlong Park"), null);
  const pixels = portraits.map((portrait) => {
    const calls = [];
    const ctx = { fillRect: (...args) => calls.push([ctx.fillStyle, ...args]) };
    drawPixelAvatar(ctx, portrait);
    return JSON.stringify(calls);
  });
  assert.equal(new Set(pixels).size, portraits.length);
});

test("themed NPCs come from island data and walk between frames", () => {
  const islands = getMapIslands();
  for (const [id, names] of [["dawn", ["Makino", "Dadan"]], ["shells", ["Capitán Morgan", "Helmeppo"]], ["baratie", ["Zeff"]], ["arlong", ["Arlong", "Gyojin"]], ["loguetown", ["Capitán Smoker", "Tashigi"]]]) {
    assert.deepEqual(islands.find((item) => item.id === id).npcs.map((npc) => npc.name), names);
  }
  const island = islands.find((item) => item.id === "dawn");
  const render = (time) => {
    const pixels = [];
    const ctx = { fillStyle: "", fillRect: (...args) => pixels.push([ctx.fillStyle, ...args]) };
    drawIslandSceneContext(ctx, island, null, time);
    return pixels;
  };
  assert.notDeepEqual(render(0), render(1000));
});
