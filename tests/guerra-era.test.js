import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, checkDeath } from "../src/game.js";
import { marketPrices, seaEncounter } from "../src/combat_economy.js";
import { advanceLocalWorld, createLocalWorld, dominioDeMar, ajusteDeEra } from "../src/geopolitics.js";

// ── La Guerra de la Era (#31) y los depósitos de la venganza (#29) ──

function capitan(parches = {}) {
  const captain = createCharacter({ name: "Era", faction: "Pirata", race: "human", originSea: "East Blue" });
  captain.inventory ??= { provisions: 12, items: [], equipment: [], water: 0, timber: 0 };
  captain.ship = { model: "Bote", acquired: true, health: 100 };
  captain.crew = [{ name: "Fara", role: "Navegante", loyalty: 80 }];
  captain.soulCard.traits = { pros: [], cons: [] };
  captain.location = { island: "Foosha", atSea: false, region: "East Blue" };
  captain.stats.agility = 1;
  Object.assign(captain, parches);
  return captain;
}

function dadoCon(...valores) {
  const cola = [...valores];
  return () => (cola.length ? cola.shift() : 0.3);
}

function combateGanado(captain, world, dado = dadoCon(0.01, 0.999)) {
  captain.world = world;
  const resultado = seaEncounter(captain, dado);
  assert.ok(resultado?.won, "el combate debe ganarse con el dado en cola");
  return resultado;
}

test("#31 las islas de un mar alimentan la era: el dominio se declara y queda ante el mundo", () => {
  const world = createLocalWorld();
  for (const isla of world.islands_control.filter((i) => i.sea === "North Blue")) isla.faction = "Marina";
  for (let dia = 1; dia <= 10; dia++) advanceLocalWorld(world, dia);
  assert.equal(dominioDeMar(world, "North Blue"), "Marina");
  const evento = (world.global_events || []).find((e) => e.type === "era" && e.location === "North Blue");
  assert.ok(evento, "el cambio de era se anuncia en la Gaceta del mundo");
  assert.match(evento.text, /Marina.*caza|caza.*\+25%/);
});

test("#31 la era se erosiona: cuando las islas cambian de bando, el dominio se pierde", () => {
  const world = createLocalWorld();
  for (const isla of world.islands_control.filter((i) => i.sea === "North Blue")) isla.faction = "Marina";
  for (let dia = 1; dia <= 10; dia++) advanceLocalWorld(world, dia);
  assert.equal(dominioDeMar(world, "North Blue"), "Marina");
  // el pueblo se levanta: las islas del mar dejan de alimentar a la Marina
  for (const isla of world.islands_control.filter((i) => i.sea === "North Blue")) isla.faction = "Tirano";
  for (let dia = 11; dia <= 40; dia++) advanceLocalWorld(world, dia);
  assert.equal(dominioDeMar(world, "North Blue"), "Piratas");
  assert.match((world.global_events || []).find((e) => e.type === "era" && /piratería/.test(e.text))?.text || "", /contrabando/);
});

test("#31 ajusteDeEra: Marina aprieta (caza ×1.25, venta ×0.9), piratería paga (×0.85/×1.1), disputa neutral", () => {
  const world = createLocalWorld();
  assert.deepEqual(ajusteDeEra(world, "North Blue"), { caza: 1, venta: 1 });
  world.guerra_era = { por_mar: { "North Blue": { marina: 10, piratas: 0, dominio: "Marina", declarado_day: 1 } } };
  assert.deepEqual(ajusteDeEra(world, "North Blue"), { caza: 1.25, venta: 0.9 });
  world.guerra_era = { por_mar: { "North Blue": { marina: 0, piratas: 10, dominio: "Piratas", declarado_day: 1 } } };
  assert.deepEqual(ajusteDeEra(world, "North Blue"), { caza: 0.85, venta: 1.1 });
});

test("#31 el dominio toca los precios: vender en mar dominado por piratas paga +10%", () => {
  const neutro = capitan();
  const contrabandista = capitan();
  contrabandista.world = createLocalWorld();
  contrabandista.world.guerra_era = { por_mar: { "East Blue": { marina: 0, piratas: 10, dominio: "Piratas", declarado_day: 1 } } };
  const precioNeutro = marketPrices(neutro)["wood"].sell;
  const precioContrabando = marketPrices(contrabandista)["wood"].sell;
  // el precio base se redondea antes del multiplicador: tolerancia de ±1 por doble redondeo
  assert.ok(Math.abs(precioContrabando - Math.round(precioNeutro * 1.1)) <= 1, `contrabando ×1.1: ${precioContrabando} vs ${precioNeutro}`);
});

test("#31 la caza escalada: victoria contra la Marina en mar dominado por la Marina sube más el cartel", () => {
  const enDisputa = capitan({ level: 10 });
  enDisputa.stats.strength = 12;
  const cazado = capitan({ level: 10 });
  cazado.stats.strength = 12;
  const world = createLocalWorld();
  world.guerra_era = { por_mar: { "East Blue": { marina: 10, piratas: 0, dominio: "Marina", declarado_day: 1 } } };
  // dado 0.4: la segunda tirada trae a la Marina al combate (sondeo determinista)
  combateGanado(enDisputa, createLocalWorld(), dadoCon(0.01, 0.4));
  assert.equal(enDisputa.bounty, 5000, "victoria contra la Marina en mar en disputa: +฿5000");
  combateGanado(cazado, world, dadoCon(0.01, 0.4));
  assert.equal(cazado.bounty, 6250, "la Marina dominante intensifica la caza: ×1.25");
});

test("#29 la muerte deposita la recompensa en la isla de la caída y lo anuncia", () => {
  const caida = capitan();
  caida.location = { island: "Shells Town", atSea: false, region: "East Blue" };
  caida.stats.health = 0; // checkDeath solo procede con el capitán sin salud
  assert.equal(checkDeath(caida, "caída en combate contra un barco pirata"), true);
  const contrato = caida.world.contratos_venganza[0];
  assert.ok(contrato, "la muerte abre el contrato");
  assert.equal(contrato.deposito, "Shells Town");
  assert.equal(contrato.mar_deposito, "East Blue");
  assert.match(caida.world.news[0].text, /depositada en Shells Town \(East Blue\)/);
});

test("#29 cualquiera cobra en el mar del depósito; fuera de él, solo la familia", () => {
  const mundo = createLocalWorld();
  // sonda: qué enemigo trae este mar con el dado en cola (no reclama: sin contrato aún)
  const sonda = capitan({ level: 10 });
  sonda.stats.strength = 12;
  sonda.world = mundo;
  const enemigo = seaEncounter(sonda, dadoCon(0.01, 0.999))?.enemy;
  assert.ok(enemigo, "la sonda encuentra enemigo");
  const ajeno = capitan({ level: 10 });
  ajeno.stats.strength = 12;
  ajeno.lineage = { family: "Linaje Ajeno", generation: 1 };
  mundo.contratos_venganza = [{ id: "venganza-nemo", victima: "Nemo", lineage: "Familia Nemo", causa: "combate", recompensa: 9000, enemigo, day: 1, cobrado: false, deposito: "Shells Town", mar_deposito: "East Blue" }];
  combateGanado(ajeno, mundo);
  assert.equal(mundo.contratos_venganza[0].cobrado, true, "el ajeno en el mar del depósito cobra");
  assert.match(String(ajeno.log.find((l) => /\[CONTRATO\]/.test(l.message))?.message || ""), /depositada en Shells Town/, "la bitácora nombra el depósito");

  // fuera del mar del depósito, el ajeno NO cobra: la recompensa espera en Foosha
  const mundo2 = createLocalWorld();
  const sonda2 = capitan({ level: 10 });
  sonda2.stats.strength = 12;
  sonda2.world = mundo2;
  const enemigo2 = seaEncounter(sonda2, dadoCon(0.01, 0.999))?.enemy;
  const ajeno2 = capitan({ level: 10 });
  ajeno2.stats.strength = 12;
  ajeno2.lineage = { family: "Linaje Ajeno", generation: 1 };
  mundo2.contratos_venganza = [{ id: "venganza-nemo2", victima: "Nemo", lineage: "Familia Nemo", causa: "combate", recompensa: 9000, enemigo: enemigo2, day: 1, cobrado: false, deposito: "Orange Town", mar_deposito: "Calm Belt" }];
  combateGanado(ajeno2, mundo2);
  assert.equal(mundo2.contratos_venganza[0].cobrado, false, "fuera del mar del depósito el ajeno no cobra");
  assert.ok(ajeno2.berries < 9000, "no cobra la recompensa ajena");
});
