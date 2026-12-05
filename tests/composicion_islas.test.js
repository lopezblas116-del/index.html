import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/mapa.js";
import { hasIslandVisualProfile } from "../src/mundo/perfiles_islas.js";

const { MAPA, D } = globalThis;
const especiales = ["baratie", "skypiea", "littlegarden", "zou"];

test("cada isla del atlas tiene un perfil visual explícito, con terreno habitado o silvestre", () => {
  for (const isla of D.ISLAS) {
    assert.ok(hasIslandVisualProfile(isla.id), isla.id + ": perfil visual explícito faltante");
    const perfil = MAPA.perfilVisualIsla(isla);
    assert.ok(perfil.motif, isla.id + ": falta motivo visual");
    assert.equal(typeof perfil.settlement, "boolean", isla.id + ": falta decisión de asentamiento");
    assert.equal(typeof perfil.dock, "boolean", isla.id + ": falta decisión de puerto");
  }
  const silvestres = D.ISLAS.filter(isla => !MAPA.perfilVisualIsla(isla).settlement);
  assert.ok(silvestres.length >= 15, "los lugares salvajes no deben llenarse de aldeas genéricas");
  for (const isla of silvestres) assert.equal(MAPA.layoutIsla(isla).casas.length, 0, isla.id);
  for (const id of ["baratie", "rusukaina", "boin", "littlegarden", "skypiea", "zou", "laugh"]) {
    assert.equal(MAPA.perfilVisualIsla(D.ISLA[id]).dock, false, id + ": no debe inventar un muelle");
  }
  for (const id of ["foosha", "water7", "arabasta"]) {
    assert.equal(MAPA.perfilVisualIsla(D.ISLA[id]).dock, true, id + ": conserva el puerto");
  }
});

test("las composiciones especiales conservan un layout determinista sin aldeas genéricas", () => {
  for (const id of especiales) {
    const isla = D.ISLA[id];
    delete isla._lay;
    const primera = JSON.stringify(MAPA.layoutIsla(isla));
    assert.equal(MAPA.edificiosIsla(isla).length, 0, id);
    delete isla._lay;
    assert.equal(JSON.stringify(MAPA.layoutIsla(isla)), primera, id);
  }
  assert.equal(MAPA.layoutIsla(D.ISLA.baratie).arboles.length, 0);
  assert.equal(MAPA.layoutIsla(D.ISLA.baratie).adornos.length, 0);
  assert.ok(MAPA.layoutIsla(D.ISLA.zou).arboles.length > 0);
  for (const a of MAPA.layoutIsla(D.ISLA.zou).arboles.filter(a => a.y >= 0)) {
    assert.ok(!(a.x + 7 * a.s > D.ISLA.zou.r * 0.42 && a.y - 18 * a.s < D.ISLA.zou.r * 0.57));
  }
  assert.ok(MAPA.layoutIsla(D.ISLA.water7).casas.length > 0);
});

test("el arbolado y los adornos delanteros dejan libre el Árbol del Conocimiento", () => {
  const isla = D.ISLA.ohara, r = isla.r;
  const { arboles, adornos } = MAPA.layoutIsla(isla);
  for (const a of arboles.filter(a => a.y >= 0)) {
    const ancho = 7 * a.s, alto = 18 * a.s;
    assert.ok(!(a.x + ancho > -r * 0.31 && a.x - ancho < r * 0.55 &&
      a.y + 2 * a.s > -r * 0.86 && a.y - alto < r * 0.22));
  }
  for (const a of adornos) {
    assert.ok(!(a.x > -r * 0.31 && a.x < r * 0.55 && a.y > -r * 0.86 && a.y < r * 0.22));
  }
});

test("el sprite mantiene hitos y capas, sin puerto ni plaza genéricos, a ambos zooms y horas", () => {
  const anteriorWindow = globalThis.window, anteriorDocument = globalThis.document;
  const imagenes = [];
  function contexto(trazos, mapa = false) {
    let forma;
    return new Proxy({}, {
      get(obj, k) {
        if (k in obj) return obj[k];
        if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
        if (k === "ellipse" || k === "arc") return (...args) => { forma = [k, ...args]; };
        if (k === "fill") return () => trazos.push(["fill", obj.fillStyle, forma]);
        if (k === "fillRect") return (...args) => trazos.push(["rect", obj.fillStyle, ...args]);
        if (k === "stroke") return () => trazos.push(["stroke", obj.strokeStyle]);
        if (k === "drawImage") return imagen => {
          if (mapa) imagenes.push(imagen);
          else trazos.push(["image", imagen]);
        };
        return () => {};
      }
    });
  }
  const ctx = contexto([], true);
  const padre = { getBoundingClientRect: () => ({ width: 375, height: 667 }), querySelector: () => ({}) };
  const canvas = { parentElement: padre, style: {}, getContext: () => ctx, addEventListener() {} };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {} };
  globalThis.document = {
    body: { dataset: { atmosphere: "day" } },
    createElement: () => {
      const trazos = [];
      return { trazos, getContext: () => contexto(trazos) };
    }
  };
  try {
    MAPA.init(canvas, () => {});
    for (const id of especiales) {
      const isla = D.ISLA[id], r = isla.r;
      MAPA.cam.z = 2;
      document.body.dataset.atmosphere = "day";
      MAPA.pintaIslaConVida(isla, 0, 1000);
      const dia = imagenes.at(-1), trazos = dia.trazos;
      assert.ok(!trazos.some(t => t[0] === "rect" && t[1] === "#8a5a33" &&
        t[2] === -3.6 && t[3] === r * 0.82 && t[4] === 7.2), id + ": muelle genérico");
      assert.ok(!trazos.some(t => t[0] === "fill" && t[1] === "#9aa8b4" &&
        t[2]?.[0] === "ellipse" && t[2][3] === 3.2 && t[2][4] === 2.4), id + ": pozo genérico");
      assert.ok(!trazos.some(t => t[0] === "stroke" && t[1] === "rgba(146,112,66,0.55)"), id + ": caminos genéricos");
      if (id === "baratie") {
        assert.ok(trazos.some(t => t[0] === "rect" && t[1] === "#6b4a2f" && t[4] === r * 1.24));
        assert.ok(!trazos.some(t => t[0] === "fill" && t[1] === "rgba(97,168,158,0.14)"), "sin costa terrestre");
      }
      if (id === "skypiea") {
        assert.ok(trazos.some(t => t[0] === "rect" && t[1] === "#d4af37" && t[3] === -r * 0.19), "campana suspendida");
      }
      if (id === "zou") {
        const cuerpo = trazos.findIndex(t => t[0] === "fill" && t[1] === "#6f7d8c");
        const costa = trazos.findIndex(t => t[0] === "fill" && t[1] === "rgba(97,168,158,0.14)");
        assert.ok(cuerpo >= 0 && cuerpo < costa, "Zunesha sostiene el terreno");
      }
      document.body.dataset.atmosphere = "night";
      MAPA.pintaIslaConVida(isla, 0, 1000);
      const noche = imagenes.at(-1);
      assert.notEqual(noche, dia, id + ": caché nocturna");
      assert.ok(!noche.trazos.some(t => t[0] === "rect" && t[1] === "#8a5a33" &&
        t[2] === -3.6 && t[3] === r * 0.82 && t[4] === 7.2), id + ": muelle nocturno");
      MAPA.cam.z = 0.8;
      MAPA.pintaIslaConVida(isla, 0, 1000);
      assert.equal(imagenes.at(-1).trazos.find(t => t[0] === "image")?.[1], noche, id + ": miniatura nocturna");
      document.body.dataset.atmosphere = "day";
      MAPA.cam.z = 2;
      MAPA.pintaIslaConVida(isla, 0, 1000);
      assert.equal(imagenes.at(-1), dia, id + ": caché diurna");
      MAPA.cam.z = 0.8;
      MAPA.pintaIslaConVida(isla, 0, 1000);
      assert.notEqual(imagenes.at(-1), dia, id + ": miniatura");
      assert.equal(imagenes.at(-1).trazos.find(t => t[0] === "image")?.[1], dia, id + ": miniatura diurna");
      assert.equal(MAPA.islaEn(isla.x, isla.y), isla, id + ": selección");
    }
    MAPA.cam.z = 2;
    MAPA.pintaIslaConVida(D.ISLA.fishman, 0, 1000);
    const fishman = imagenes.at(-1).trazos;
    assert.ok(!fishman.some(t => t[0] === "rect" && t[1] === "#6b4a2f" && t[4] === D.ISLA.fishman.r * 1.24), "el tema mar no implica restaurante");
    MAPA.pintaIslaConVida(D.ISLA.arabasta, 0, 1000);
    assert.ok(imagenes.at(-1).trazos.some(t => t[0] === "rect" && t[1] === "#8a5a33" &&
      t[2] === -3.6 && t[3] === D.ISLA.arabasta.r * 0.82 && t[4] === 7.2), "los puertos no afectados se conservan");
  } finally {
    globalThis.window = anteriorWindow;
    globalThis.document = anteriorDocument;
  }
});
