// Tests de JERARQUÍA DEL MAR y CAUSA-EFECTO del Haki.
// Antes: almas comunes repartidas al azar entre seis mares (la mitad vivía en
// el Paraíso), piratas novatos con el mismo nivel que los embarcados, rangos
// marinos uniformes, y un Haki que era solo un +% invisible. Ahora hay un
// porque para todo: Blues para la gente común, Gran Ruta para la Marina de
// fortaleza y los piratas que cruzaron la Montaña Inversa, y el Haki con
// efecto real (esquiva, coraza, noqueo de reyes).
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";

const { Sim, D } = globalThis;
const esGL = (reg) => reg === "PAR" || reg === "NW";
const islaDe = (sim, a) => D.ISLA[a.isl] || D.ISLAS.find((i) => i.id === a.isl);

test("jerarquía: la gente común vive mayormente en los Blues", () => {
  const sim = new Sim(4242);
  const civiles = sim.agents.filter((a) => a.fac === "ciu" || a.fac === "caz");
  assert.ok(civiles.length >= 30, "hay población civil suficiente: " + civiles.length);
  const enBlues = civiles.filter((a) => !esGL(islaDe(sim, a)?.reg)).length;
  assert.ok(enBlues / civiles.length >= 0.7, "≥70% de la gente común en los Blues (" + Math.round(enBlues / civiles.length * 100) + "%)");
});

test("jerarquía: los piratas embarcados de la Gran Ruta son más curtidos que los novatos de un Blue", () => {
  const sim = new Sim(4242);
  const nivelMedio = (reg) => {
    const grupo = sim.agents.filter((a) => a.fac === "pir" && islaDe(sim, a)?.reg === reg);
    return grupo.reduce((s, a) => s + a.level, 0) / Math.max(1, grupo.length);
  };
  const gl = (nivelMedio("PAR") + nivelMedio("NW")) / 2;
  const blues = (nivelMedio("NB") + nivelMedio("SB")) / 2;
  assert.ok(gl > blues + 2, "embarcados nivel medio " + gl.toFixed(1) + " > novatos " + blues.toFixed(1));
});

test("jerarquía: las fortalezas de la Gran Ruta guardan veteranos con rango y Haki; las sucursales forman reclutas", () => {
  const sim = new Sim(4242);
  const marines = sim.agents.filter((a) => a.fac === "mar");
  assert.ok(marines.length >= 20, "la Marina existe: " + marines.length);
  const fortaleza = marines.filter((a) => esGL(islaDe(sim, a)?.reg));
  const sucursal = marines.filter((a) => !esGL(islaDe(sim, a)?.reg));
  assert.ok(fortaleza.length >= 10, "hay guarnición en la Gran Ruta");
  assert.ok(fortaleza.every((a) => a.rank >= 2), "ningún recluta manda una fortaleza");
  assert.ok(sucursal.every((a) => a.rank <= 2), "las sucursales de los Blues no generan almirantes");
  const conHaki = fortaleza.filter((a) => a.haki && (a.haki.obs || a.haki.arm || a.haki.rey));
  assert.ok(conHaki.length >= 3, "los años de servicio despiertan Haki en la guarnición (" + conHaki.length + " veteranos)");
  assert.ok(sucursal.every((a) => !a.haki || (!a.haki.obs && !a.haki.arm && !a.haki.rey)), "los reclutas de los Blues aún no despertaron nada");
  const nivelFort = fortaleza.reduce((s, a) => s + a.level, 0) / fortaleza.length;
  const nivelSuc = sucursal.reduce((s, a) => s + a.level, 0) / sucursal.length;
  assert.ok(nivelFort > nivelSuc + 3, "fortaleza media " + nivelFort.toFixed(1) + " > sucursal " + nivelSuc.toFixed(1));
});

test("efecto: el Haki de Observación reduce el daño recibido un 25%", () => {
  const sim = new Sim(1);
  const a = sim.mkAgent({ fac: "pir", level: 10, isl: "foosha" });
  const sin = sim.danioConVoluntad(40, a);
  a.haki = { obs: true, arm: false, rey: false };
  const con = sim.danioConVoluntad(40, a);
  assert.equal(sin, 40, "sin Haki el golpe entra completo");
  assert.equal(con, 30, "Observación esquiva una cuarta parte del golpe");
});

test("efecto: Armadura y Observación se apilan con techo (máx 60% de reducción)", () => {
  const sim = new Sim(1);
  const a = sim.mkAgent({ fac: "mar", level: 20, isl: "foosha" });
  a.haki = { obs: true, arm: true, rey: false };
  assert.equal(sim.danioConVoluntad(40, a), 26, "35% de reducción combinada");
  a.haki.obs = true; a.haki.arm = true; // artificialmente no pasa del techo
  assert.equal(sim.danioConVoluntad(100, a), 65, "el techo protege la balanza del combate");
});

test("jerarquía: la bandera justicia de los marines empuja la caza (peso exacto)", () => {
  const sim = new Sim(4242);
  const marine = sim.agents.find((a) => a.fac === "mar" && a.rasgos.justicia);
  assert.ok(marine, "la semilla marca marines con justicia");
  const clonSin = { ...marine, ocultos: marine.ocultos, rasgos: { ...marine.rasgos } };
  delete clonSin.rasgos.justicia;
  const sinFlag = sim.pesoArrestar(clonSin, {}, {});
  assert.equal(sim.pesoArrestar(marine, {}, {}), Math.round(sinFlag * 1.5 * 1000) / 1000, "justicia = 1.5× el peso de perseguir");
  // y el sesgo «patrulla» de la meta «Hacer justicia» alimenta el mismo flujo
  const conMeta = sim.pesoArrestar(clonSin, { patrulla: 1.7 }, {});
  assert.equal(conMeta, Math.round(sinFlag * 1.7 * 1000) / 1000, "la meta justicia ya no apunta a una acción inexistente");
});

test("efecto: el Haki de Reyes noquea al débil sin tocarlo, y no al fuerte", () => {
  const sim = new Sim(5150);
  const rey = sim.mkAgent({ fac: "pir", level: 30, isl: "foosha" });
  const debil = sim.mkAgent({ fac: "pir", level: 10, isl: "foosha" });
  rey.haki = { obs: true, arm: true, rey: true };
  debil.haki = { obs: false, arm: false, rey: false };
  let KO = null;
  for (let i = 0; i < 120 && !KO; i++) {
    rey.hp = 100; debil.hp = 100;
    const r = sim.pelea(rey, debil);
    if (r && r.por.includes("Reyes")) KO = r;
  }
  assert.ok(KO, "el rey noquea a los débiles");
  assert.ok(KO.win === rey && KO.lose === debil, "el noqueo lo decide la voluntad, no los dados de fuerza");
  const sim2 = new Sim(5150);
  const fuerte = sim2.mkAgent({ fac: "pir", level: 34, isl: "foosha" });
  fuerte.haki = { obs: false, arm: false, rey: false };
  const rey2 = sim2.mkAgent({ fac: "pir", level: 30, isl: "foosha" });
  rey2.haki = { obs: false, arm: false, rey: true };
  let KOs = 0;
  for (let i = 0; i < 120; i++) {
    fuerte.hp = 100; rey2.hp = 100;
    const r = sim2.pelea(rey2, fuerte);
    if (r && r.por.includes("Reyes")) KOs++;
  }
  assert.equal(KOs, 0, "contra un igual de nivel el Haoshoku no decide: peleándolo");
});
