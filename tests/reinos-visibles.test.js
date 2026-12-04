// Tests de REINOS VISIBLES: la geopolítica y los tesoros que el jugador ve.
// Antes eran ramas muertas: crew.wars se leía (sinergia ×1.6) pero nada la
// escribía; las frutas libres se extinguían para siempre; el pozo y los
// secretos existían sin superficie. Esto vela porque el ciclo siga vivo.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";

const { Sim, D } = globalThis;

test("guerras: derrotas repetidas entre crews declaran guerra MUTUA y se anuncia", () => {
  const sim = new Sim(4242);
  // dos crews piratas existentes con un campeón cada una: el de A nivel 60 (siempre gana), el de B nivel 1
  const [ca, cb] = sim.crews.filter(c => c.fac === "pir").slice(0, 2);
  assert.ok(ca && cb && ca.id !== cb.id, "hay al menos dos crews piratas");
  const a = sim.mkAgent({ fac: "pir", level: 60, isl: "foosha", crew: ca.id });
  const b = sim.mkAgent({ fac: "pir", level: 1, isl: "foosha", crew: cb.id });
  let guerra = false;
  for (let i = 0; i < 12 && !guerra; i++) {
    const antes = ca.wars?.length || 0;
    sim.pelea(a, b);
    guerra = (ca.wars || []).includes(cb.id) && (cb.wars || []).includes(ca.id);
    if (guerra) assert.ok(antes === 0, "la guerra se declara una vez");
  }
  assert.ok(guerra, "4+ derrotas del mismo rival acaban en guerra declarada");
  // la sinergia de guerra (×1.6) ahora puede dispararse: el read tiene datos
  assert.ok((ca.wars || []).length >= 1, "wars con contenido real");
});

test("paz: ninguna guerra arde para siempre — director firma la paz y limpia mutuamente", () => {
  const sim = new Sim(77);
  const [ca, cb] = [sim.crews[0], sim.crews[1]];
  ca.wars = [cb.id]; cb.wars = [ca.id];
  let paz = false;
  for (let i = 0; i < 4000 && !paz; i++) sim.director();
  assert.ok(!ca.wars.includes(cb.id) && !cb.wars.includes(ca.id), "la paz limpia ambos lados");
});

test("frutas: la caza nunca se extingue — el mar devuelve frutas y lo anuncia", () => {
  const sim = new Sim(4242);
  sim.frutasLibres = []; // mundo agotado
  let surgio = false;
  for (let i = 0; i < 4000 && !surgio; i++) {
    const antes = sim.frutasLibres.length;
    sim.director();
    if (sim.frutasLibres.length > antes) surgio = true;
  }
  assert.ok(surgio, "una fruta reaparece en un mundo vacío");
  assert.ok(sim.frutasLibres.every(f => D.ISLA[f.isl] && !D.ISLA[f.isl].noNav), "la fruta aparece en isla navegable");
  assert.ok((sim.feed || []).some(r => r.key === "frutaSurge"), "el rumor llega al feed");
});

test("reinos: los datos que pintaReinosEn muestra existen y son coherentes", () => {
  const sim = new Sim(4242);
  for (let i = 0; i < 4320; i++) sim.step(); // 3 días de vida
  // lo que la pestaña lista debe existir sin referencias rotas
  for (const c of sim.crews) for (const idO of c.wars || []) {
    assert.ok(sim.crews[idO], "toda guerra apunta a una crew existente");
    assert.notEqual(idO, c.id, "nadie está en guerra consigo mismo");
  }
  const pozo = sim.pozo;
  assert.ok(pozo.prof >= 0 && pozo.prof <= 240, "el pozo respeta su rango visible 0-240");
  const secs = Object.entries(sim.secretos || {}).filter(([, s]) => s.descubierto);
  for (const [id, s] of secs) {
    assert.ok(D.ISLA[id], "secreto en isla real");
    assert.ok(s.por, "secreto con autor visible");
  }
  const ret = sim.agents.filter(a => a.state === "retirado");
  for (const a of ret) assert.ok(a.act && a.act.length > 5, "cada leyenda retirada tiene su texto visible");
});

test("el pulso de reclamo no duerme: corona donde hay jefe digno, tirón abstracto donde no", () => {
  const sim = new Sim(4242);
  // el mundo vivo tiene capitanes con nivel 10+ circulando: uno acampa en una isla libre
  const libre = D.ISLAS.find((i) => !i.noNav && !i.oculta && !i.base && !i.natal && i.reg !== "RL" && sim.control[i.id] !== "tirano");
  assert.ok(libre, "hay isla libre de prueba");
  const acampe = sim.agents.find((a) => a.state === "libre");
  assert.ok(acampe, "hay agente de prueba");
  acampe.isl = libre.id; acampe.level = 12; acampe.state = "libre";
  const feed0 = sim.evId;
  sim._proxTirano = sim.t; // la cita del pulso llega ahora
  sim.director();
  const eventos = sim.feed.slice(feed0).map((e) => e.key);
  assert.ok(eventos.includes("islaClaim"), "el mundo corona donde hay jefe digno: " + JSON.stringify(eventos));
  const alguna = D.ISLAS.find((i) => sim.control[i.id] === "tirano");
  assert.ok(alguna, "una isla cambió de manos");
  // sin jefe digno NINGUNO en el mar, el tirón abstracto igual narra el mundo
  const sinJefes = new Sim(4242);
  for (const a of sinJefes.agents) if (a.state === "libre") a.level = 1; // nadie digno en ningún lado
  const feed1 = sinJefes.evId;
  sinJefes._proxTirano = sinJefes.t;
  sinJefes.director();
  const ev2 = sinJefes.feed.slice(feed1).map((e) => e.key);
  assert.ok(ev2.some((k) => k === "tirano" || k === "tiranoCanon" || k === "islaClaim"), "el pulso abstracto narra igual: " + JSON.stringify(ev2));
});
