// Tests de VOLUNTADES Y RECLAMO: el Haki que se despierta sobreviviendo y el
// pulso político que reclama islas libres (con prioridad al alma del jugador).
// Antes: haki no existía en el autómata y las islas liberadas quedaban huérfanas
// para siempre — el vacío que el jugador sentía y nadie explicaba.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/serial.js";
import "../src/mundo/simulacion.js";

const { Sim, D } = globalThis;

test("haki: el Haki de Observación despierta sobreviviendo batallas y se anuncia", () => {
  const sim = new Sim(4242);
  const a = sim.mkAgent({ fac: "pir", level: 20, isl: "foosha" });
  const b = sim.mkAgent({ fac: "pir", level: 5, isl: "foosha" });
  a.haki = { obs: false, arm: false, rey: false };
  a.batallas = 30; // ya sobrevivió suficiente: cada pelea puede despertarlo
  let desperto = false;
  for (let i = 0; i < 300 && !desperto; i++) {
    a.hp = 100;
    b.hp = 100;
    sim.pelea(a, b);
    desperto = a.haki.obs === true || b.haki.obs === true;
  }
  assert.ok(desperto, "batallas acumuladas despiertan Observación");
  assert.ok((sim.feed || []).some((r) => r.key === "hakiObs"), "el despertar llega al feed");
});

test("haki: reyes es exclusivo — sin nivel 25 y valentía jamás despierta", () => {
  const sim = new Sim(99);
  const a = sim.mkAgent({ fac: "pir", level: 5, isl: "foosha" });
  a.haki = { obs: true, arm: true, rey: false };
  for (let i = 0; i < 60; i++) {
    a.hp = 100;
    const b = sim.mkAgent({ fac: "pir", level: 4, isl: "foosha" });
    b.haki = { obs: false, arm: false, rey: false };
    sim.pelea(a, b);
  }
  const almas = sim.agents.filter((x) => x.haki?.rey);
  assert.ok(almas.every((x) => x.level >= 25 && x.rasgos.valor === 0), "reyes exige nivel 25+ y valentía");
});

test("reclamo: el vacío se llena — una isla libre obtiene amo cuando late el pulso", () => {
  const sim = new Sim(4242);
  const antesTirano = Object.keys(sim.control).filter((id) => sim.control[id] === "tirano");
  sim._proxTirano = 0; // fuerza el pulso
  sim.director();
  const despues = Object.keys(sim.control).filter((id) => sim.control[id] === "tirano");
  assert.ok(despues.length > antesTirano.length, "el pulso político reclama una isla libre");
  const claim = (sim.feed || []).some((r) => r.key === "islaClaim" || r.key === "tirano" || r.key === "tiranoCanon");
  assert.ok(claim, "el reclamo se narra en el feed");
});

test("reclamo: tu alma parada en una isla libre la reclama primero", () => {
  const sim = new Sim(777);
  const u = sim.crearJugador({ name: "Tester", fac: "pir", sueno: "rey", oficio: "grumete", rasgos: { valor: 0, mente: 0, trato: 0 } });
  const libre = D.ISLAS.find((i) => !i.noNav && !i.oculta && !i.base && !i.natal && i.reg !== "RL" && sim.control[i.id] !== "tirano");
  assert.ok(libre && u, "hay isla libre y alma de jugador");
  u.isl = libre.id;
  u.state = "libre";
  u.level = 12;
  sim._proxTirano = 0;
  sim.director();
  assert.equal(sim.control[libre.id], "tirano", "la isla del alma queda reclamada");
  assert.ok(u.jefe, "tu alma es el regente vivo");
  assert.equal(u.insignias.gobernante, "gobernante", "la insignia de gobernante se otorga");
  assert.ok((sim.feed || []).some((r) => r.key === "islaClaim" && r.ids && r.ids.includes(u.id)), "el hito narra TU reclamo");
});

test("haki: el despertar sobrevive al guardado columnar (agv2) y la carga", () => {
  const { SERIAL } = globalThis;
  const sim = new Sim(4242);
  const a = sim.mkAgent({ fac: "pir", level: 30, isl: "foosha" });
  a.haki = { obs: true, arm: true, rey: false };
  a.batallas = 44;
  const agg = SERIAL.encodeAlmas([a]);
  const copia = SERIAL.decodeAlmas(agg).find((x) => x.id === a.id);
  assert.ok(copia, "el alma sobrevive el roundtrip");
  assert.equal(copia.haki?.obs, true, "el Haki de Observación persiste");
  assert.equal(copia.haki?.arm, true, "el Haki de Armadura persiste");
  assert.equal(copia.batallas, 44, "las batallas vividas persisten");
  // mundos viejos sin haki: la carga no inventa el campo
  const sinHaki = sim.mkAgent({ fac: "pir", level: 2, isl: "foosha" });
  const copia2 = SERIAL.decodeAlmas(SERIAL.encodeAlmas([sinHaki]))[0];
  assert.equal(copia2.haki, undefined, "haki ausente sigue ausente tras migrar");
});
