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
    for (const isl of D.ISLAS.filter(x => !x.oculta)) MAPA.pintaIslaConVida(isl, 0, 1000);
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
    else if (tema.trees >= 0.3) assert.ok(lay.arboles.length >= 5, isl.id + ' sin vegetación');
    if (isl.id !== 'water7') assert.ok(lay.adornos.length >= 6, isl.id + ' sin adornos de interior');
    if (isl.r >= 24 && isl.tema !== 'prision') assert.ok(lay.casas.length >= 3, isl.id + ' grande sin aldea');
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

test("el layout respeta el número temático de casas (aldea densa donde toca)", () => {
  const port = D.ISLAS.find(x => (x.tema === 'puerto' || x.tema === 'ciudad') && !x.oculta);
  if (port) assert.ok(MAPA.layoutIsla(port).casas.length >= 4, port.id + ' puerto poco poblado');
  const prision = D.ISLAS.find(x => x.tema === 'prision' && !x.oculta);
  if (prision) assert.equal(MAPA.layoutIsla(prision).casas.length, 0); // la cárcel no tiene aldea
});
