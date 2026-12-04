import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/mapa.js";
import { crearProyectorGlobo } from "../src/mundo/globo_textura.js";

const { D, MAPA } = globalThis;
const original = D.ISLAS;
const isla = (id, x, y, extra = {}) => ({ id, x, y, r: 30, ...extra });

test("la textura esférica gira con el mapa y conserva polos y costura", () => {
  const width = 8, height = 4;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = (y * width + x) * 4;
    data[p] = 20 + x * 25; data[p + 1] = 20 + y * 60; data[p + 3] = 255;
  }
  const proyectar = crearProyectorGlobo({ width, height, data }, 101);
  const pixel = (imagen, x, y) => Array.from(imagen.slice((y * 101 + x) * 4, (y * 101 + x) * 4 + 4));
  const inicial = new Uint8ClampedArray(proyectar(0));
  const centro = pixel(inicial, 50, 50);
  assert.ok(centro[0] > 100 && centro[1] > 120);
  assert.ok(pixel(inicial, 50, 5)[1] < centro[1]);
  assert.equal(pixel(inicial, 0, 0)[3], 0);
  assert.notEqual(pixel(proyectar(Math.PI), 50, 50)[0], centro[0]);
  assert.deepEqual(pixel(proyectar(2 * Math.PI), 50, 50), centro);
  assert.deepEqual(pixel(proyectar(-2 * Math.PI), 50, 50), centro);
});

test("el toque del globo usa los mismos puntos visibles al girar y cerca del polo", () => {
  const centro = isla("centro", D.W / 2, D.H / 2);
  const polo = isla("polo", D.W / 2, D.H * 0.16);
  const reves = isla("reves", 0, D.H / 2);
  const oculta = isla("oculta", D.W / 2, D.H / 2, { oculta: true });
  D.ISLAS = [oculta, centro, polo, reves];
  try {
    for (const lon of [0, 0.3, -0.3, Math.PI * 6]) {
      for (const i of [centro, polo]) {
        const p = MAPA.proyectaIslaGlobo(i, 160, 187.5, 333.5, lon);
        assert.ok(p);
        assert.equal(MAPA.islaEnGlobo(p.x, p.y, 160, 187.5, 333.5, lon), i);
      }
      assert.equal(MAPA.proyectaIslaGlobo(reves, 160, 187.5, 333.5, lon), null);
      assert.equal(MAPA.proyectaIslaGlobo(oculta, 160, 187.5, 333.5, lon), null);
    }
    assert.equal(MAPA.islaEnGlobo(348, 333.5, 160, 187.5, 333.5, 0), null);
  } finally {
    D.ISLAS = original;
  }
});

test("en marcas próximas se elige la isla visible más cercana, no la primera", () => {
  const a = isla("a", D.W / 2, D.H / 2);
  const b = isla("b", D.W / 2 + 20, D.H / 2);
  D.ISLAS = [a, b];
  try {
    const p = MAPA.proyectaIslaGlobo(b, 160, 187.5, 333.5, 0);
    assert.equal(MAPA.islaEnGlobo(p.x, p.y, 160, 187.5, 333.5, 0), b);
    assert.equal(MAPA.islaEnGlobo(p.x + 10, p.y, 160, 187.5, 333.5, 0), b);
  } finally {
    D.ISLAS = original;
  }
});

test("mouse y toque seleccionan una vez; un arrastre lento no selecciona", () => {
  const mapaEventos = {}, ventanaEventos = {};
  const parent = {
    getBoundingClientRect: () => ({ width: 375, height: 667 }),
    querySelector: () => ({})
  };
  const cv = {
    parentElement: parent, style: {},
    getContext: () => ({ setTransform() {} }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 375, height: 667 }),
    addEventListener: (tipo, fn) => { mapaEventos[tipo] = fn; }
  };
  const viejoWindow = globalThis.window;
  const viejaIslas = D.ISLAS;
  globalThis.window = { devicePixelRatio: 1, addEventListener: (tipo, fn) => {
    (ventanaEventos[tipo] ||= []).push(fn);
  } };
  D.ISLAS = [isla("centro", D.W * (Math.PI - 0.35) / (2 * Math.PI), D.H / 2)];
  let llamadas = 0;
  try {
    MAPA.init(cv, () => { llamadas++; });
    MAPA.cam.z = 0.42;
    const evento = (x, y) => ({ clientX: x, clientY: y });
    mapaEventos.mousedown(evento(187.5, 333.5));
    ventanaEventos.mouseup[0](evento(187.5, 333.5));
    mapaEventos.click(evento(187.5, 333.5));
    assert.equal(llamadas, 1);
    mapaEventos.mousedown(evento(187.5, 333.5));
    for (const x of [189.5, 191.5, 193.5]) ventanaEventos.mousemove[0](evento(x, 333.5));
    ventanaEventos.mouseup[0](evento(193.5, 333.5));
    mapaEventos.click(evento(193.5, 333.5));
    assert.equal(llamadas, 1);
    let prevenido = false;
    mapaEventos.touchstart({ touches: [evento(187.5, 333.5)] });
    mapaEventos.touchend({ touches: [], changedTouches: [evento(187.5, 333.5)], preventDefault() { prevenido = true; } });
    assert.equal(llamadas, 2);
    assert.equal(prevenido, true);
    mapaEventos.touchstart({ touches: [evento(187.5, 333.5)] });
    for (const x of [189.5, 191.5, 193.5]) mapaEventos.touchmove({ touches: [evento(x, 333.5)], preventDefault() {} });
    mapaEventos.touchend({ touches: [], changedTouches: [evento(193.5, 333.5)], preventDefault() {} });
    assert.equal(llamadas, 2);
  } finally {
    D.ISLAS = viejaIslas;
    globalThis.window = viejoWindow;
  }
});

test("el monte visible responde al toque y el encuadre acerca sin cortar el paisaje", () => {
  const padre = { getBoundingClientRect: () => ({ width: 375, height: 667 }), querySelector: () => ({}) };
  const cv = {
    parentElement: padre, style: {}, getContext: () => ({ setTransform() {} }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 375, height: 667 }),
    addEventListener() {}
  };
  const viejaWindow = globalThis.window, viejoMar = globalThis.MAR;
  globalThis.window = { devicePixelRatio: 1, addEventListener() {} };
  globalThis.MAR = {};
  let seleccion;
  try {
    MAPA.init(cv, i => { seleccion = i; });
    MAPA.enfocarIsla(D.ISLA.ohara);
    assert.ok(2 * D.ISLA.ohara.r * MAPA.cam.z > 220);
    MAPA.enfocarIsla(D.ISLA.ohara, { zMax: 1.9 });
    assert.equal(MAPA.cam.z, 1.9);
    const monte = D.ISLA.reverse;
    MAPA.enfocarIsla(monte);
    assert.ok(200 * MAPA.cam.z <= 375);
    MAPA.clickEn(monte.x - 65, monte.y);
    assert.equal(seleccion, monte);
    assert.equal(MAPA.islaEn(monte.x - 65, monte.y), monte);
    MAPA.clickEn(monte.x - 90, monte.y);
    assert.notEqual(seleccion, monte);
  } finally {
    globalThis.window = viejaWindow;
    globalThis.MAR = viejoMar;
  }
});
