// Tests de continuidad del arte de islas: UN layout canónico compartido por
// la vista general y el detalle (el zoom no cambia de artista).
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/mapa.js";
import { pintaRelieve } from "../src/mundo/relieve.js";

const { MAPA, D } = globalThis;

test("el relieve compartido limita el trabajo por superficie y es determinista", () => {
  const pintar = () => {
    const trazos = [];
    const ctx = new Proxy({}, { get: (obj, k) => {
      if (k in obj) return obj[k];
      if (k === "createLinearGradient") return () => ({ addColorStop() {} });
      if (k === "moveTo" || k === "lineTo") return (...args) => trazos.push([k, ...args]);
      return () => {};
    } });
    pintaRelieve(ctx, [[0, 0], [100, 0], [100, 1400], [0, 1400]], 23);
    return trazos;
  };
  const trazos = pintar();
  assert.ok(trazos.length > 100 && trazos.length < 10000);
  assert.deepEqual(pintar(), trazos);
});

test("edificiosIsla = las casas del layout compartido, una por una (la noche enciende lo que se ve)", () => {
  for (const isl of D.ISLAS.filter(x => !x.oculta).slice(0, 14)) {
    const ed = MAPA.edificiosIsla(isl);
    const lay = MAPA.layoutIsla(isl);
    assert.equal(ed.length, lay.casas.length, isl.id);
    ed.forEach((e, k) => {
      assert.equal(e.x, lay.casas[k].x, isl.id + ' casa ' + k);
      assert.equal(e.y, lay.casas[k].y, isl.id + ' casa ' + k);
    });
  }
});

test("el layout es determinista: el mismo arte en cada frame y tras recalcular", () => {
  const isl = D.ISLAS.find(x => x.id === 'arabasta') || D.ISLAS[0];
  delete isl._lay;
  const a = JSON.stringify(MAPA.layoutIsla(isl));
  assert.equal(JSON.stringify(MAPA.layoutIsla(isl)), a); // desde la caché
  delete isl._lay;
  assert.equal(JSON.stringify(MAPA.layoutIsla(isl)), a); // recalculado
});

test("las aldeas genéricas se distribuyen en lugar de apilar casas", () => {
  for (const isl of D.ISLAS.filter(x => !x.oculta && x.id !== "water7")) {
    const casas = MAPA.layoutIsla(isl).casas;
    for (let a = 0; a < casas.length; a++) {
      for (let b = a + 1; b < casas.length; b++) {
        assert.ok(Math.hypot(casas[a].x - casas[b].x, casas[a].y - casas[b].y) > isl.r * 0.2, isl.id);
      }
    }
  }
});

test("el arbolado delantero deja visibles las casas y el castillo de Drum", () => {
  for (const isl of D.ISLAS.filter(x => !x.oculta && x.id !== "water7")) {
    const tema = D.TEMAS[isl.tema] || D.TEMAS.verde;
    const { casas, arboles } = MAPA.layoutIsla(isl);
    for (const [indice, a] of arboles.entries()) {
      for (const otro of arboles.slice(indice + 1)) {
        assert.ok(Math.hypot(a.x - otro.x, a.y - otro.y) >= 4, isl.id + ": árboles apilados");
      }
      const ancho = (tema.palms || isl.tema === "jungla" ? 12 : 7) * a.s;
      const alto = (isl.tema === "jungla" ? 23 : 18) * a.s;
      if (a.y >= 0) for (const c of casas) {
        const tapa = a.x + ancho > c.x - 7.4 * c.s && a.x - ancho < c.x + 7.4 * c.s &&
          a.y + 2 * a.s > c.y - 12.2 * c.s && a.y - alto < c.y + 2.6 * c.s;
        assert.equal(tapa, false, isl.id);
      }
      if (isl.id === "drum") {
        const tapa = a.x + ancho > -isl.r * 0.14 && a.x - ancho < isl.r * 0.14 &&
          a.y + 2 * a.s > -isl.r * 1.16 && a.y - alto < -isl.r * 0.56;
        assert.equal(tapa, false, "el castillo debe verse");
      }
    }
  }
});

test("Arabasta deja espacio al palacio y Drum conserva casas al pie de la montaña", () => {
  const arabasta = D.ISLA.arabasta;
  for (const c of MAPA.layoutIsla(arabasta).casas) {
    const tocaPalacio = c.x + 7.4 * c.s > -arabasta.r * 0.34 &&
      c.x - 7.4 * c.s < arabasta.r * 0.34 &&
      c.y + 2.6 * c.s > -arabasta.r * 0.75 && c.y - 12.2 * c.s < arabasta.r * 0.3;
    assert.equal(tocaPalacio, false);
  }
  assert.equal(MAPA.layoutIsla(D.ISLA.drum).casas.length, 4);
  assert.ok(MAPA.layoutIsla(D.ISLA.drum).casas.every(c => c.y > -D.ISLA.drum.r * 0.05));
});

test("los sprites lejanos respetan día y noche y se dibujan todos los temas", () => {
  const anteriorWindow = globalThis.window, anteriorDocument = globalThis.document;
  const imagenes = [];
  const contexto = (esMapa = false) => new Proxy({}, {
    get: (obj, k) => {
      if (k in obj) return obj[k];
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
      if (k === "drawImage") return (imagen) => { if (esMapa) imagenes.push(imagen); };
      return () => {};
    }
  });
  const ctx = contexto(true);
  const padre = { getBoundingClientRect: () => ({ width: 375, height: 667 }), querySelector: () => ({}) };
  const canvas = { parentElement: padre, style: {}, getContext: () => ctx, addEventListener() {} };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {} };
  globalThis.document = {
    body: { dataset: { atmosphere: "day" } },
    createElement: () => ({ getContext: () => contexto() })
  };
  try {
    MAPA.init(canvas, () => {});
    MAPA.cam.z = 0.8;
    MAPA.pintaIslaConVida(D.ISLA.baratie, 0, 1000);
    const dia = imagenes.at(-1);
    document.body.dataset.atmosphere = "night";
    MAPA.pintaIslaConVida(D.ISLA.baratie, 0, 1000);
    assert.notEqual(imagenes.at(-1), dia);
    document.body.dataset.atmosphere = "day";
    MAPA.pintaIslaConVida(D.ISLA.baratie, 0, 1000);
    assert.equal(imagenes.at(-1), dia);
    MAPA.cam.z = 2;
    let anclaEstatica = false;
    window.HUELLAS = { pinta: (...args) => { if (args[1].id === "arabasta") anclaEstatica = args[8]; } };
    for (const isl of D.ISLAS.filter(x => !x.oculta)) MAPA.pintaIslaConVida(isl, 0, 1000);
    assert.equal(anclaEstatica, true);
  } finally {
    globalThis.window = anteriorWindow;
    globalThis.document = anteriorDocument;
  }
});

test("the world-map diorama renders distinct landmark silhouettes across island groups", () => {
  const anteriorWindow = globalThis.window, anteriorDocument = globalThis.document;
  const marcas = new Map();
  const marcasPorIsla = new Map();
  const trazosPorIsla = new Map();
  let islaActual = null;
  const contexto = (id = null) => new Proxy({}, {
    get: (obj, key) => {
      if (key in obj) return obj[key];
      if (key === "fillRect") return (...rect) => {
        if (id) {
          if (!marcas.has(id)) marcas.set(id, new Set());
          marcas.get(id).add(obj.fillStyle);
          if (!marcasPorIsla.has(islaActual)) marcasPorIsla.set(islaActual, new Set());
          marcasPorIsla.get(islaActual).add(obj.fillStyle);
          if (!trazosPorIsla.has(islaActual)) trazosPorIsla.set(islaActual, []);
          trazosPorIsla.get(islaActual).push([obj.fillStyle, ...rect]);
        }
      };
      if (key === "fill") return () => {
        if (id) {
          if (!marcas.has(id)) marcas.set(id, new Set());
          marcas.get(id).add(obj.fillStyle);
          if (!marcasPorIsla.has(islaActual)) marcasPorIsla.set(islaActual, new Set());
          marcasPorIsla.get(islaActual).add(obj.fillStyle);
        }
      };
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => ({ addColorStop() {} });
      if (key === "fillStyle") return obj.fillStyle;
      return () => {};
    },
    set: (obj, key, value) => { obj[key] = value; return true; }
  });
  const padre = { getBoundingClientRect: () => ({ width: 375, height: 667 }), querySelector: () => ({}) };
  const canvas = { parentElement: padre, style: {}, getContext: () => contexto(), addEventListener() {} };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {} };
  globalThis.document = {
    body: { dataset: { atmosphere: "night" } },
    createElement: (tag) => ({ width: 0, height: 0, getContext: () => contexto(tag) })
  };
  const esperados = {
    godvalley: "#68615b",
    shells: "#89959b", naranja: "#a84736", syrup: "#ded5bd", arlong: "#6d9394",
    germa: "#667987", lvneel: "#806947", downs: "#74736c", flence: "#e5e9e5",
    basen: "#87949b", minion: "#8297a2", ilusia: "#a79c83", kano: "#8c604b",
    baseo: "#87949b", torino: "#4c814b", baterilla: "#80583a", bases: "#87949b",
    quebrada: "#74736c", rusukaina: "#355e3d", redport: "#a79b83",
    whisky: "#d7c49b", karakuri: "#b18a4d", jaya: "#a47652", hachinosu: "#5f5861",
    elbaf: "#3f7745", tottoland: "#edc6d0", egghead: "#aeb8c2", laugh: "#b9aa89",
    geoise: "#914540", fishman: "#d8c398", skypiea: "#80a95f", zou: "#73869a",
    cactus: "#478b4c", momoiro: "#d9c4a4",
    boin: "#638f4b", longring: "#6f9c50", kuraigana: "#5b5363", g5: "#87949b",
    punk: "#a74f3c", greenbit: "#43824a", sorbet: "#c9bea3"
  };
  try {
    MAPA.init(canvas, () => {});
    MAPA.cam.z = 2;
    for (const [id, color] of Object.entries(esperados)) {
      islaActual = id;
      MAPA.pintaIslaConVida(D.ISLAS.find((island) => island.id === id), 0, 1000);
      assert.ok(marcas.get("canvas")?.has(color), `${id} must render its island-specific landmark`);
    }
    const fishmanProbe = { ...D.ISLA.fishman, id: "fishman-visual-probe" };
    islaActual = fishmanProbe.id;
    MAPA.pintaIslaConVida(fishmanProbe, 0, 1000);
    const fishmanMarks = marcasPorIsla.get(fishmanProbe.id) || new Set();
    const fishmanStrokes = trazosPorIsla.get(fishmanProbe.id) || [];
    assert.equal(fishmanMarks.has("#c0392b"), false, "Fish-Man Island must not inherit Baratie's restaurant hull");
    assert.equal(fishmanStrokes.some(([color, x, y, width, height]) =>
      color === "#8a5a33" && x === -3.6 && y === D.ISLA.fishman.r * 0.82 &&
      width === 7.2 && height === D.ISLA.fishman.r * 0.5), false, "Fish-Man Island must not have a surface dock");
    const zouProbe = { ...D.ISLA.zou, id: "zou-visual-probe" };
    islaActual = zouProbe.id;
    MAPA.pintaIslaConVida(zouProbe, 0, 1000);
    assert.equal((trazosPorIsla.get(zouProbe.id) || []).some(([color, , , width]) =>
      color === "#8a5a33" && width === 7.2), false, "Zou must not have a generic sea dock on Zunesha");
    const geoiseProbe = { ...D.ISLA.geoise, id: "geoise-visual-probe" };
    islaActual = geoiseProbe.id;
    MAPA.pintaIslaConVida(geoiseProbe, 0, 1000);
    assert.equal((trazosPorIsla.get(geoiseProbe.id) || []).some(([color, , , width]) =>
      color === "#8a5a33" && width === 7.2), false, "Mary Geoise must not have a generic sea dock");
  } finally {
    globalThis.window = anteriorWindow;
    globalThis.document = anteriorDocument;
  }
});

test("la vegetación respeta el clima y las islas grandes tienen aldea", () => {
  for (const isl of D.ISLAS.filter(x => !x.oculta)) {
    const lay = MAPA.layoutIsla(isl);
    const tema = D.TEMAS[isl.tema] || D.TEMAS.verde;
    if (isl.tema === 'prision') assert.equal(lay.arboles.length, 0);
    else if (tema.trees >= 0.3 && !['fishman', 'skypiea', 'geoise', 'zou'].includes(isl.id)) assert.ok(lay.arboles.length >= 2, isl.id + ' sin vegetación');
    if (isl.r >= 24 && isl.tema !== 'prision' && !['fishman', 'skypiea', 'geoise', 'zou'].includes(isl.id)) assert.ok(lay.casas.length >= 2, isl.id + ' grande sin aldea');
    for (const c of lay.casas) {
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.wy), isl.id);
      assert.ok(Math.hypot(c.x, c.y / 0.7) < isl.r, isl.id + ': casa fuera de la isla');
    }
  }
});

test("Water 7 distribuye sus edificios alrededor del canal sin el bosque genérico", () => {
  const ciudad = D.ISLA.water7;
  const lay = MAPA.layoutIsla(ciudad);
  assert.ok(ciudad.astillero);
  assert.equal(lay.casas.length, 6);
  assert.equal(lay.arboles.length, 0);
  for (let a = 0; a < lay.casas.length; a++) {
    assert.ok(Math.abs(lay.casas[a].x) > ciudad.r * 0.25, "el canal central queda libre");
    for (let b = a + 1; b < lay.casas.length; b++) {
      assert.ok(Math.hypot(lay.casas[a].x - lay.casas[b].x, lay.casas[a].y - lay.casas[b].y) > 10, "las casas no se apilan");
    }
  }
  assert.deepEqual(MAPA.edificiosIsla(ciudad), lay.casas);
});

test("Marineford reserva una bahía y un eje despejado para su cuartel general", () => {
  const cuartel = D.ISLA.marineford;
  const lay = MAPA.layoutIsla(cuartel);
  assert.equal(lay.casas.length, 4);
  assert.equal(lay.arboles.length, 0);
  assert.equal(lay.adornos.length, 0);
  assert.ok(lay.casas.every(c => Math.abs(c.x) > cuartel.r * 0.3 && c.y > cuartel.r * 0.3));
  assert.ok(lay.casas.every(c => Math.hypot(c.x, c.y / 0.7) < cuartel.r));
});

test("las cuatro islas complejas reservan el primer plano para sus hitos", () => {
  for (const id of ["fishman", "skypiea", "geoise", "zou"]) {
    const layout = MAPA.layoutIsla(D.ISLA[id]);
    assert.equal(layout.casas.length, 0, id + ": sin aldea genérica sobre el hito");
    assert.equal(layout.arboles.length, 0, id + ": sin árboles delante del hito");
    assert.equal(layout.adornos.length, 0, id + ": sin adornos genéricos");
  }
});

test("solo las islas del cielo flotan; el resto permanece sobre el mar", () => {
  for (const t of [0, 1000, 5000]) assert.equal(MAPA.bobIsla(D.ISLA.ohara, t), 0);
  assert.notEqual(MAPA.bobIsla(D.ISLA.skypiea, 0), MAPA.bobIsla(D.ISLA.skypiea, 1000));
});

test("el capitán sigue legible sin crecer más rápido que los edificios al acercar", () => {
  const normal = MAPA.escalaCapitan(7, 'human');
  assert.ok(normal < MAPA.escalaCapitan(2.6, 'human'));
  assert.ok(normal * 7 * 6.35 >= 25);
  assert.ok(normal * 6.35 < 6);
  assert.ok(MAPA.escalaCapitan(7, 'giant') > normal);
  assert.ok(MAPA.escalaCapitan(7, 'tontatta') < normal);
});

test("el layout conserva asentamientos legibles sin saturar el plano", () => {
  const port = D.ISLAS.find(x => (x.tema === 'puerto' || x.tema === 'ciudad') && !x.oculta);
  if (port) assert.ok(MAPA.layoutIsla(port).casas.length >= 2, port.id + ' asentamiento ilegible');
  for (const island of D.ISLAS.filter(x => !x.oculta)) {
    assert.ok(MAPA.layoutIsla(island).adornos.length <= 5, island.id + ' demasiado ruido de terreno');
  }
  const prision = D.ISLAS.find(x => x.tema === 'prision' && !x.oculta);
  if (prision) assert.equal(MAPA.layoutIsla(prision).casas.length, 0); // la cárcel no tiene aldea
});
