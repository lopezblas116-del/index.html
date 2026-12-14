// MAR CANÓNICO: el mundo respeta su lore. Las leyendas no caminan como peones,
// los carteles valen lo que dicen, la isla final no se ríe de sí misma y el
// tablón ofrece lo que un pirata de verdad haría: cobrar cabezas.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import "../src/mundo/datos_textos.js";
import "../src/mundo/simulacion.js";
import { tablonDelPuerto, encargoSangre, resolverEncargo, sugerirEncargo } from "../src/systems.js";

const D = globalThis.D;

test("las leyendas del canon no son peones: el generador de almas no las usa", () => {
  const CANON = ["Usopp", "Kaya", "Yasopp", "Nico", "Croco", "Dofla", "Boorsalino", "Cavendish", "Bepo", "Shachi", "Penguin", "Lucky", "Mone", "Bibi", "Sai", "Leo", "Wicca", "Vito", "Baby"];
  for (const nombre of CANON) {
    assert.ok(!D.NOMBRES.includes(nombre), `«${nombre}» es canon: no se reparte entre las almas anónimas`);
  }
  assert.ok(D.NOMBRES.length >= 60, "el mar sigue lleno de gente nueva: " + D.NOMBRES.length);
  assert.equal(new Set(D.NOMBRES).size, D.NOMBRES.length, "sin nombres repetidos");
});

test("la isla final tiene nombre de canon: Laugh Tale, no un chiste", () => {
  const final = D.ISLAS.find((i) => i.final);
  assert.equal(final.n, "Laugh Tale", "la última isla se llama como la llaman los que la buscan");
  for (const tpl of Object.values(D.TXT)) {
    assert.ok(!String(tpl.t).includes("JAJAJA"), "el fin del mundo no es un chiste");
  }
  assert.ok(!JSON.stringify(D.HERIDOS || {}).includes("JAJAJA"), "ni en las despedidas");
});

test("la memoria del mar: cada cicatriz es una isla real y pesa lo que dice", () => {
  assert.ok(Object.keys(D.LORE).length >= 20, "el canon respirando en el mapa: " + Object.keys(D.LORE).length);
  const ids = new Set(D.ISLAS.map((i) => i.id));
  for (const [id, texto] of Object.entries(D.LORE)) {
    assert.ok(ids.has(id), `D.LORE['${id}'] es una isla real`);
    assert.ok(texto.length >= 80 && texto.length <= 260, `la cicatriz de '${id}' tiene peso (${texto.length})`);
    assert.ok(!/XXX|TODO|undefined/.test(texto), "sin basura de plantilla");
  }
  // y hay sangre canónica donde un fan la espera
  assert.match(D.LORE.ohara, /Buster Call/, "Ohara recuerda el fuego del Gobierno");
  assert.match(D.LORE.godvalley, /borr|silencio/i, "God Valley recuerda que la borraron");
  assert.match(D.LORE.sabaody, /esclavo/i, "Sabaody recuerda el mercado humano");
});

test("las victorias tienen coste: el por qué de una derrota también duele", () => {
  assert.ok(D.PORQUE.length >= 13, "hay más maneras de perder que las viejas ocho");
  assert.ok(D.PORQUE.some((p) => /haki/.test(p)), "el haki decide peleas y lo dice");
  assert.ok(D.PORQUE.some((p) => /misericordia|hambre|brutalidad/.test(p)), "las peleas dejan secuelas en el relato");
});

test("el tablón ofrece contratos de sangre: cazar una cabeza real del sim", () => {
  const car = { name: "Capitán Prueba", location: { island: "Reino Torino" }, world: { day: 1 }, stats: { strength: 200, agility: 200 }, berries: 0, experience: 0, log: [], avatarActivity: "" };
  const presa = { id: "p1", name: "Rata Salaz", isl: "torino", state: "libre", bounty: 8e6, fac: "pir" };
  const sim = { t: 100, agents: [presa], user: null };
  const encargos = tablonDelPuerto(car, sim);
  const sangre = encargos.find((e) => e.id === "sangre");
  assert.ok(sangre, "el tablón cuelga el contrato");
  assert.equal(sangre.presaId, "p1", "la presa es la cabeza real del puerto");
  assert.equal(sangre.pago, 2e6, "una cuarta parte del cartel: ฿8M → ฿2M");
  assert.match(sangre.texto, /Rata Salaz/, "el contrato lleva el nombre de la presa");
  assert.match(sangre.texto, /8M/, "y el cartel que lo respalda");
  // sin cabeza cobrable, el tablón vuelve a sus changas
  const puertoTranquilo = { t: 100, agents: [{ id: "x", isl: "torino", state: "libre", bounty: 5e5, fac: "pir" }], user: null };
  assert.ok(!tablonDelPuerto(car, puertoTranquilo).some((e) => e.id === "sangre"), "฿500K no paga contratos");
});

test("el contrato no se cobra a familia ni a leyendas: jefe, crew y el alma propia quedan fuera", () => {
  const car = { name: "Capitán Prueba", location: { island: "Reino Torino" }, world: { day: 1 }, stats: { strength: 200, agility: 200 } };
  const sim = { agents: [
    { id: "j", name: "Kaido de las Cien Bestias", isl: "torino", state: "libre", bounty: 4.61e9, fac: "pir", jefe: 1 },
    { id: "c", name: "Hermano de bodega", isl: "torino", state: "libre", bounty: 9e6, fac: "pir", crew: 3 },
    { id: "m", name: "El Mismo Alma", isl: "torino", state: "libre", bounty: 9e6, fac: "pir", user: 1 }
  ], user: { crew: 3 } };
  assert.equal(encargoSangre(car, sim, 7), null, "ni jefe canon, ni crew propia, ni tu propio alma");
  // pero una cabeza suelta sí
  const suelto = { agents: [...sim.agents, { id: "s", name: "Suelto Salado", isl: "torino", state: "libre", bounty: 3e6, fac: "rev" }], user: { crew: 3 } };
  const e = encargoSangre(car, suelto, 7);
  assert.ok(e && e.presaId === "s", "el suelto entra en el tablón");
});

test("cobrar la cabeza saca a la presa de circulación: el mundo lo narra", () => {
  const car = { name: "Capitán Prueba", location: { island: "Reino Torino", localVenue: null, localTarget: null }, world: { day: 1 }, stats: { strength: 200, agility: 200 }, berries: 0, experience: 0, log: [], avatarActivity: "", autonomy: { paused: true } };
  const presa = { id: "p1", name: "Rata Salaz", isl: "torino", state: "libre", bounty: 8e6, fac: "pir" };
  const narrados = [];
  const sim = { t: 100, agents: [presa], user: null, ev: (k, v) => narrados.push({ k, v }) };
  const encargo = tablonDelPuerto(car, sim).find((e) => e.id === "sangre");
  const sugerido = sugerirEncargo(car, encargo);
  assert.ok(sugerido.ok, "el alma acepta el encargo");
  // éxito: la presa entra al calabozo y el pago llega
  const r = resolverEncargo(car, () => 0, sim);
  assert.equal(presa.state, "calabozo", "la Rata ya no camina");
  assert.equal(car.berries, 2e6, "la Compañía pagó");
  assert.ok(narrados.some((n) => n.k === "caceriaPirata" && n.v.b === "Rata Salaz"), "el mar narra la cacería");
  assert.match(r.message, /calabozo/);
  // y al día siguiente el tablón ya no la ofrece
  const luego = tablonDelPuerto({ ...car, location: { island: "Reino Torino" }, world: { day: 2 } }, sim);
  assert.ok(!luego.some((e) => e.id === "sangre" && e.presaId === "p1"), "la cabeza cobrada no se cobra dos veces");
});

test("fallar el contrato duele y la presa sigue libre: la sangre no se compra con dados", () => {
  const car = { name: "Capitán Prueba", location: { island: "Reino Torino", localVenue: null, localTarget: null }, world: { day: 1 }, stats: { strength: 200, agility: 200, health: 100 }, berries: 0, experience: 0, log: [], avatarActivity: "", autonomy: { paused: true } };
  const presa = { id: "p2", name: "Cuchillo Lento", isl: "torino", state: "libre", bounty: 6e6, fac: "pir" };
  const sim = { t: 100, agents: [presa], user: null };
  const encargo = tablonDelPuerto(car, sim).find((e) => e.id === "sangre");
  sugerirEncargo(car, encargo);
  const hp0 = car.stats.health ?? car.health ?? 100;
  const r = resolverEncargo(car, () => 0.99, sim);
  assert.equal(presa.state, "libre", "la presa sigue caminando");
  assert.equal(car.berries, 0, "sin pago");
  assert.ok(r.message.length > 0, "el mundo responde al fracaso");
});

test("una presa que salió del puerto no paga un contrato pendiente", () => {
  const car = { name: "Capitán", location: { island: "Reino Torino" }, world: { day: 1 }, stats: { strength: 200 }, berries: 0, experience: 0, log: [], autonomy: {} };
  const presa = { id: "p1", name: "Rata Salaz", isl: "torino", state: "libre", bounty: 8e6, fac: "pir" };
  const sim = { agents: [presa] };
  sugerirEncargo(car, tablonDelPuerto(car, sim).find((encargo) => encargo.id === "sangre"));
  presa.isl = "ohara";
  const result = resolverEncargo(car, () => 0, sim);
  assert.equal(result.ok, false);
  assert.match(result.message, /ya no está disponible/);
  assert.equal(car.berries, 0);
  assert.equal(presa.state, "libre");
  assert.equal(car.encargoSugerido, undefined);
});
