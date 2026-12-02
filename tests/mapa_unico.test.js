import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import "../src/mundo/util.js";
import { islaDeJuego } from "../src/mundo/datos_mundo.js";

const { D } = globalThis;
const juego = JSON.parse(readFileSync(new URL("../src/data/islands_data.json", import.meta.url), "utf8"));

test("las 28 islas del juego están en el registro único, enlazadas o agregadas", () => {
  const ids = Object.keys(juego);
  assert.equal(ids.length, 29);
  for (const id of ids) {
    const isla = D.ISLAS.find((entry) => entry.juegoId === id);
    assert.ok(isla?.juego, `falta ${id}`);
    assert.equal(isla.juegoNombre, juego[id].name);
  }
  assert.equal(D.ISLAS.filter((entry) => entry.juego).length, ids.length);
});

test("no hay nombres ni ids duplicados y las islas agregadas no se superponen", () => {
  assert.equal(new Set(D.ISLAS.map((i) => i.n)).size, D.ISLAS.length);
  assert.equal(new Set(D.ISLAS.map((i) => i.id)).size, D.ISLAS.length);
  const nuevas = D.ISLAS.filter((i) => i.id.startsWith("j_"));
  for (const a of nuevas) {
    const region = D.REGIONS[a.reg];
    assert.ok(a.x - a.r >= region.x0 && a.x + a.r <= region.x1 && a.y - a.r >= region.y0 && a.y + a.r <= region.y1, `${a.n} fuera de su región`);
    for (const b of D.ISLAS) {
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= Math.max(26, a.r + b.r + 2), `${a.n} pisa a ${b.n}`);
    }
  }
});

test("las islas emblemáticas tienen escala para sus hitos y conservan agua entre costas", () => {
  assert.ok(D.ISLA.foosha.r >= D.ISLA.baterilla.r * 1.45);
  assert.ok(D.ISLA.arabasta.r > D.ISLA.cactus.r);
  for (let a = 0; a < D.ISLAS.length; a++) {
    for (let b = a + 1; b < D.ISLAS.length; b++) {
      const first = D.ISLAS[a], second = D.ISLAS[b];
      const rawDx = Math.abs(first.x - second.x);
      const dx = Math.min(rawDx, D.W - rawDx);
      const distance = Math.hypot(dx, first.y - second.y);
      assert.ok(distance >= first.r + second.r + 8, `${first.n} y ${second.n} pierden su canal de agua`);
    }
  }
});

test("vincular de nuevo no crea islas adicionales", () => {
  const before = D.ISLAS.map(({ id, x, y }) => ({ id, x, y }));
  D.vincularIslasJuego();
  assert.deepEqual(D.ISLAS.map(({ id, x, y }) => ({ id, x, y })), before);
});

test("islaDeJuego resuelve islas conocidas", () => {
  for (const [nombre, id] of [["Isla Dawn", "foosha"], ["Loguetown", "logue"], ["Water 7", "water7"], ["Whiskey Peak", "whisky"], ["Isla Flevance", "flence"], ["Wano", "wano"]]) {
    assert.equal(islaDeJuego(nombre)?.id, id);
  }
  assert.equal(D.islaDeJuego("Isla Inventada"), null);
});

test("los dos cruces de la Muralla Roja ocupan extremos distintos del mundo cilíndrico", () => {
  const reverse = D.ISLA.reverse;
  const geoise = D.ISLA.geoise;
  const fishman = D.ISLA.fishman;

  assert.equal(reverse.x, D.RL_X);
  assert.equal(reverse.y, D.GL_MID_Y);
  assert.equal(geoise.x, D.GL_SEAM_X);
  assert.equal(fishman.x, D.GL_SEAM_X);
  assert.equal(geoise.cruce, fishman.cruce);
  assert.equal(geoise.nivel, "superficie");
  assert.equal(fishman.nivel, "submarino");
  assert.ok(geoise.y < D.GL_MID_Y && fishman.y > D.GL_MID_Y);
  assert.equal(D.GL_SEAM_X + D.W, D.W);
});

test("las rutas visibles de la Gran Ruta avanzan desde Reverse Mountain, pasan por Gyojin y entran al Nuevo Mundo", () => {
  const paraiso = D.RUTA_GL.PAR.map((id) => D.ISLA[id]);
  const nuevoMundo = D.RUTA_GL.NW.map((id) => D.ISLA[id]);

  assert.equal(paraiso[0].reg, "PAR");
  assert.equal(paraiso.at(-1).id, "sabaody");
  assert.equal(nuevoMundo[0].reg, "NW");
  assert.equal(nuevoMundo.at(-1).id, "laugh");
  assert.ok(paraiso.every((i) => i.x > D.RL_X && i.y > D.GL_Y0 && i.y < D.GL_Y1));
  assert.ok(nuevoMundo.every((i) => i.x < D.RL_X && i.y > D.GL_Y0 && i.y < D.GL_Y1));
});
