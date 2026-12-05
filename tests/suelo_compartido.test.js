// EL SUELO COMPARTIDO (#13): nadie camina sobre canales ni atraviesa paredes.
// Un único modelo de terreno para el tap-to-walk de la UI y las llegadas de la
// simulación. Water 7 lo pone a prueba: canal recto al puerto, anillo elíptico
// de canales y el puente de madera que los cruza (seco).
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/suelo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";

const D = globalThis.D, SUELO = globalThis.SUELO, Sim = globalThis.Sim;
const water7 = D.ISLA.water7;
const r = water7.r;

test("el canal recto al puerto es agua; el puente que lo cruza es seco", () => {
  assert.equal(SUELO.aguaIsla(water7, 0, 0.7 * r), true, "centro del canal: agua");
  assert.equal(SUELO.aguaIsla(water7, 0, 0.53 * r), false, "donde cruza el puente: suelo");
  assert.equal(SUELO.aguaIsla(water7, 0.3 * r, 0.7 * r), false, "la vereda junto al canal: seca");
  assert.equal(SUELO.aguaIsla(D.ISLA.foosha, 0, 0.7 * r), false, "otras islas: sin canales");
});

test("el anillo elíptico de canales es agua en su banda", () => {
  assert.equal(SUELO.aguaIsla(water7, 0.61 * r, 0.1 * r), true, "boca este del anillo: agua");
  assert.equal(SUELO.aguaIsla(water7, 0, -0.28 * r), true, "boca norte del anillo: agua");
  assert.equal(SUELO.aguaIsla(water7, 0.3 * r, 0.1 * r), false, "el interior del anillo: plaza seca");
});

test("las casas son paredes: se pisa alrededor, no dentro", () => {
  const lay = { casas: [{ x: 0, y: 0, s: 1 }] };
  assert.equal(SUELO.casaIsla(water7, 0, 0, lay.casas), true, "el corazón de la casa: pared");
  assert.equal(SUELO.casaIsla(water7, 10, 8, lay.casas), false, "la calle junto a la casa: se pisa");
});

test("el tap sobre el canal se posa en el borde seco más cercano", () => {
  // el repro del issue: tap en el canal junto al puente (x=0, y=+0.65r del centro)
  const destino = SUELO.sueloCerca(water7, 0.05, 0.88, []);
  const ix = destino.x * r * 0.7, iy = destino.y * r * 0.5;
  assert.equal(SUELO.aguaIsla(water7, ix, iy), false, "el destino ajustado es piso");
  assert.ok(iy < 0.42 * r, "se detiene ANTES del canal, no dentro");
  // y el tap sobre el propio puente se sostiene: se cruza por él
  const puente = SUELO.sueloCerca(water7, 0, 1.0, []);
  assert.equal(SUELO.aguaIsla(water7, 0, puente.y * r * 0.5), false, "el puente se pisa");
});

test("las llegadas de la simulación nunca caen en un canal", () => {
  const sim = new Sim(7);
  const alma = { id: "x", name: "Probe", crew: -1 };
  for (let k = 0; k < 60; k++) {
    sim.llegarIsla(alma, "water7");
    const ix = alma.pos.x * r * 0.7, iy = alma.pos.y * r * 0.5;
    assert.equal(SUELO.aguaIsla(water7, ix, iy), false, `llegada ${k} en suelo seco (${ix.toFixed(3)}, ${iy.toFixed(3)})`);
    assert.ok(Math.abs(alma.pos.x) <= 0.61 && Math.abs(alma.pos.y) <= 0.61, "dentro del radio de llegada");
  }
});
