// LA GRAVEDAD DE LA MUERTE (issue #24) — morir tiene que costar:
// el heredero no recibe todo (impuesto del Gobierno), la tumba queda
// visitable en la isla del adiós y el mundo guarda a sus caídos.
import test from "node:test";
import assert from "node:assert/strict";

import { createCharacter, createHeir } from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { getMapIslands, registrarTumba } from "../src/map.js";

// el mundo global: la plantilla del evento tumba vive en D.TXT (datos_textos)
import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";
import "../src/mundo/abismo.js";

test("la herencia paga el impuesto del Gobierno: el heredero no recibe todo", () => {
  const c = createCharacter({ name: "Caido", traits: ["Valiente", "Leal"] });
  ensureBlockOneData(c);
  c.berries = 1000;
  c.status = "dead";
  const heir = createHeir(c);
  assert.equal(heir.berries, 700, "el 30% de las berries no sobrevive al capitán");
  assert.ok(heir.log.some((l) => /impuesto a la herencia/.test(l.message)), "el costo queda escrito en la bitácora del heredero");
});

test("la tumba del capitán caído queda visitable en su isla", () => {
  const reg = registrarTumba("Isla Dawn", { name: "Tumba de Caido", causa: "el mar decidió" });
  assert.ok(reg?.id, "registrarTumba devuelve la tumba");
  const isla = getMapIslands({ id: "t" }).find((i) => i.name === "Isla Dawn");
  const tumba = isla.pois.find((p) => p.id === reg.id);
  assert.equal(tumba.type, "tumba");
  assert.match(tumba.name, /Tumba de Caido/);
  assert.ok(Number.isFinite(tumba.x) && Number.isFinite(tumba.y), "la tumba tiene lugar en el mapa");
});

test("el rito de la muerte habla: la plantilla del evento tumba existe", () => {
  const D = (typeof window !== "undefined" ? window : globalThis).D;
  assert.ok(D?.TXT?.tumba, "D.TXT.tumba falta: el mundo no contaría la caída");
  assert.match(String(D.TXT.tumba.t), /La tumba de \{a\} queda en \{isla\}: \{causa\}\./);
  assert.ok(D.TXT.tumba.imp >= 5, "la caída entra al archivo permanente del Atlas");
});

test("el doble rito no planta dos tumbas: el registro deduplica", () => {
  const a = registrarTumba("Shells Town", { name: "Tumba de Doble", causa: "prueba" });
  const b = registrarTumba("Shells Town", { name: "Tumba de Doble", causa: "prueba" });
  assert.equal(a, b, "la misma caída devuelve la misma tumba");
});

test("el rito completo: morir deja tumba, evento en el archivo y heredero marcado", () => {
  const Sim = globalThis.Sim;
  const AB = globalThis.AB;
  const Dg = globalThis.D;
  const sim = new Sim(99);
  sim.ensureJefes && sim.ensureJefes();
  AB.ensure(sim);
  const capitan = sim.mkAgent({ fac: "pir", birthIsl: "logue", isl: "logue", level: 5, name: "Marea Fiera" });
  capitan.user = true;
  sim.agents.push(capitan);
  sim.user = capitan;
  sim.muerte(capitan, "reymar");
  const tumba = (sim.tumbas || []).find((tb) => /Marea Fiera/.test(tb.n));
  assert.ok(tumba, "la tumba queda registrada en el mundo");
  assert.equal(tumba.causa, "reymar");
  const enArchivo = sim.archive.find((r) => r.key === "tumba" && /Marea Fiera/.test(r.txt));
  assert.ok(enArchivo, "el evento tumba entra al archivo permanente del Atlas");
  assert.match(enArchivo.txt, /La tumba de/);
  assert.ok(Number(sim.user?.hp) <= 35, "el heredero no despierta entero");
});
