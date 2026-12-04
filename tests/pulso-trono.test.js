// EL PULSO DEL TRONO (tarea #4): si tu alma pisa una isla libre con nivel para
// mandar, el vacío la llama de vez en cuando — el jugador no descubría que la
// corona le esperaba hasta que el claim pasaba. Intermitente, no spam.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";
import "../src/mundo/abismo.js";

const Sim = globalThis.Sim;
const AB = globalThis.AB;
const D = globalThis.D;

function mundo(seed = 7) {
  const sim = new Sim(seed);
  sim.ensureJefes && sim.ensureJefes();
  AB.ensure(sim);
  return sim;
}

test("el pulso llama al alma parada en una isla libre y no repite antes de su cita", () => {
  const sim = mundo(7);
  // el jugador entra al mundo: un alma libre, nivel para mandar, pisando isla libre
  const u = sim.agents.find((a) => a.state === "libre" || a.state === undefined);
  u.level = 8;
  u.state = "libre";
  const libres = D.ISLAS.filter((i) => !i.noNav && !i.oculta && !i.base && !i.natal && i.reg !== "RL" && i.reg !== "BM" && sim.control[i.id] !== "tirano");
  assert.ok(libres.length > 0, "sanidad: el mundo tiene islas libres");
  u.isl = libres[0].id;
  sim.user = u;

  sim._proxPulso = sim.t; // el pulso vence ya
  const antes = sim.feed.length;
  sim.director();
  const llamadas = sim.feed.slice(antes).filter((e) => e.key === "pulsoTrono");
  assert.equal(llamadas.length, 1, "el trono vacío llama una vez al alma que lo pisa");
  assert.ok(String(llamadas[0].t).includes(libres[0].n) || JSON.stringify(llamadas[0]).includes(libres[0].n), "el pulso nombra la isla");
  assert.ok(sim._proxPulso > sim.t, "el próximo pulso queda agendado lejos");

  // NO SPAM: llamar de nuevo inmediatamente no repite la llamada
  const antes2 = sim.feed.length;
  sim.director();
  assert.ok(!sim.feed.slice(antes2).some((e) => e.key === "pulsoTrono"), "intermitente: sin cita nueva, no hay segunda llamada");
});

test("el pulso calla si el alma no cualifica o la isla ya tiene amo", () => {
  const sim = mundo(11);
  const u = sim.agents[0];
  sim.user = u;
  u.isl = D.ISLAS.find((i) => !i.noNav && !i.oculta && !i.base && !i.natal && i.reg !== "RL" && i.reg !== "BM").id;
  sim._proxPulso = sim.t;

  // nivel bajo: la corona no llama a quien no puede sostenerla
  u.level = 3;
  u.state = "libre";
  const antes = sim.feed.length;
  sim.director();
  assert.ok(!sim.feed.slice(antes).some((e) => e.key === "pulsoTrono"), "sin nivel 8+, el vacío calla");

  // isla ya tomada: el pulso no insiste
  u.level = 8;
  sim.control[u.isl] = "tirano";
  sim._proxPulso = sim.t;
  const antes2 = sim.feed.length;
  sim.director();
  assert.ok(!sim.feed.slice(antes2).some((e) => e.key === "pulsoTrono"), "con trono ocupado, el pulso calla");
});
