// EL DUELO POR FASES — la revolución del combate contra jefes: el jefe
// telegrafía, el capitán lee y responde. Cada ley del duelo se prueba aquí:
// lo pesado se esquiva, lo que carga se corta, lo rápido castiga.
import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, liquidarCaidaJefe, loadGame, routeFor, saveGame } from "../src/game.js";
import { createLocalWorld } from "../src/geopolitics.js";
import { iniciarDuelo, responderDuelo, retirarDuelo } from "../src/duelo.js";
import { islandEncountersFor } from "../src/island_encounters.js";
import { marketStoryEffect } from "../src/combat_economy.js";
import { beginIslandCrisis, resolveIslandCrisis } from "../src/narrative_engine.js";
import { getMapIslands } from "../src/map.js";

const AZAR_FIJO = () => 0.05; // siempre devastador y el primer renglón del telegraf

function character_haki(c) { return c.haki || {}; }

function makeCaptain() {
  const captain = createCharacter({ name: "Capitana", originSea: "East Blue" });
  captain.location = { island: "Isla Dawn", atSea: false };
  captain.stats.strength = 200; // el golpe del test entra al tope (26)
  return captain;
}

function makeWorldConJefe() {
  const world = createLocalWorld();
  world.last_cycle_day = 0;
  world.bosses = [{ name: "Arlong", status: "active", island_id: "dawn", troops: 2, reward: 500000, hideout: "Isla Dawn" }];
  return world;
}

test("SIN JEFE NO HAY DUELO: los candados de la guarida se respetan", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const sinJefe = iniciarDuelo(captain, null, AZAR_FIJO);
  assert.equal(sinJefe.ok, false);
  const capitanEnMar = makeCaptain();
  capitanEnMar.location.atSea = true;
  const enMar = iniciarDuelo(capitanEnMar, world.bosses[0], AZAR_FIJO);
  assert.equal(enMar.ok, false);
  assert.match(enMar.message, /atracar/);
  const muerto = makeCaptain();
  muerto.status = "dead";
  assert.equal(iniciarDuelo(muerto, world.bosses[0], AZAR_FIJO).ok, false);
});

test("LA GUARIDA NO SE ENFRENTA LIMPIO: el peaje de tropas entra antes del duelo", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  assert.equal(inicio.ok, true);
  assert.equal(captain.stats.health, 92, "2 tropas × 4 HP de peaje");
  assert.equal(captain.dueloEnCurso.jefe, "Arlong");
  assert.equal(captain.dueloEnCurso.fase, 1);
  assert.ok(captain.dueloEnCurso.intencion?.texto, "el jefe telegrafía desde el arranque");
  assert.ok(captain.log[0].message.includes("Duelo abierto"));
});

test("LA LEY DEL DUELO: lo pesado se esquiva y el jefe queda vendado", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const hpJefeAntes = captain.dueloEnCurso.hpJefe;
  const respuesta = responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.equal(respuesta.ok, true);
  assert.equal(captain.stats.health, 92, "la esquiva perfecta no deja pasar nada");
  assert.equal(captain.dueloEnCurso.hpJefe, hpJefeAntes - 42, "golpe (26) + vendetta (16) por leerlo bien");
  assert.equal(captain.dueloEnCurso.intencion.tipo, "vendado", "el jefe herido juega a lo veloz");
});

test("LA LEY DEL DUELO: lo que carga se corta (golpear interrumpe el aliento)", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  // rng alto: la intención cae siempre en aliento (peso desde 0.65/0.75 según fase)
  const azarAliento = () => 0.9;
  iniciarDuelo(captain, world.bosses[0], azarAliento);
  assert.equal(captain.dueloEnCurso.intencion.tipo, "aliento");
  const hpJefeAntes = captain.dueloEnCurso.hpJefe;
  const respuesta = responderDuelo(captain, "golpear", azarAliento);
  assert.equal(captain.stats.health, 92, "el corte interrumpe la carga: cero daño al capitán");
  assert.equal(captain.dueloEnCurso.hpJefe, hpJefeAntes - 48, "golpe (26) + el aliento le explota adentro (22)");
});

test("LA LEY DEL DUELO: lo rápido castiga la esquiva arriesgada y el Haki frena", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const azarRapido = () => 0.55; // r < 0.5 (fase 1) no; entra al renglón de rapido
  iniciarDuelo(captain, world.bosses[0], azarRapido);
  assert.equal(captain.dueloEnCurso.intencion.tipo, "rapido");
  // esquiva fallada (rng 0.55 > 0.45): el zarpazo entra
  responderDuelo(captain, "esquivar", azarRapido);
  assert.ok(captain.stats.health < 92, "la esquiva a lo loco paga con el cuerpo");
  // el Haki siempre frena: devastador a 30% es menos que el 100% de golpear
  const capitan2 = makeCaptain();
  capitan2.haki.busoshoku = true;
  iniciarDuelo(capitan2, world.bosses[0], AZAR_FIJO);
  const hpAntes = capitan2.stats.health;
  responderDuelo(capitan2, "haki", AZAR_FIJO);
  assert.equal(capitan2.stats.health, hpAntes - Math.round(24 * 0.3), "la Armadura come el 70% del devastador");
});

test("LAS TRES FASES CANON: la furia despierta al 66 y el último aliento al 33", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 95; // cruzamos el umbral a mano (el intercambio baja 42): lo que importa es la transición
  const respuesta = responderDuelo(captain, "esquivar", AZAR_FIJO); // 70 - 42 = 28 → fase 2
  assert.equal(captain.dueloEnCurso.fase, 2);
  assert.equal(captain.dueloEnCurso.faseNombre, "La furia");
  assert.ok(respuesta.relato.some((l) => /furia despierta/.test(l)), "la transición se narra, no se anuncia seca");
  captain.dueloEnCurso.hpJefe = 45;
  responderDuelo(captain, "esquivar", AZAR_FIJO); // 45 - 42 = 3 → fase 3, el jefe sigue vivo
  assert.equal(captain.dueloEnCurso.fase, 3);
  assert.equal(captain.dueloEnCurso.faseNombre, "El último aliento");
});

test("EL CIELO SE RAJA: el Haoshoku apabulla una vez, al empezar el último aliento", () => {
  const captain = makeCaptain();
  captain.haki.haoshoku = true;
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 50;
  const respuesta = responderDuelo(captain, "esquivar", AZAR_FIJO); // 50 - 42 = 8 → fase 3, vivo por un hilo
  assert.equal(captain.dueloEnCurso.intencion.tipo, "aturdido", "la voluntad del capitán dobla la del jefe");
  assert.match(captain.dueloEnCurso.intencion.texto, /cielo se raja/, "el telegraf del aturdido se nombra");
  // el aturdido se resuelve una vez: después no vuelve
  captain.dueloEnCurso.hpJefe = 60;
  responderDuelo(captain, "golpear", AZAR_FIJO); // resuelve el aturdido
  assert.notEqual(captain.dueloEnCurso?.intencion?.tipo, "aturdido");
  assert.equal(captain.dueloEnCurso.haoshokuUsado, true, "una vez por duelo, como el canon");
});

test("VICTORIA, Y EL MUNDO RESPONDE IGUAL: recompensa, isla libre, noticia, confianza", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  world.islands_control.find((i) => i.island_id === "dawn").faction = "Tirano";
  world.islands_control.find((i) => i.island_id === "dawn").chaos = 80;
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  captain.level = 25;
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  // rng fijo = siempre devastador; esquivar siempre acierta: tres lecturas limpias
  let veredicto = null;
  for (let i = 0; i < 6 && !veredicto; i++) {
    veredicto = responderDuelo(captain, "esquivar", AZAR_FIJO).resultado || null;
  }
  assert.equal(veredicto, "victoria", "leer al jefe tres veces lo tira al piso");
  assert.equal(captain.dueloEnCurso, null, "el duelo se cierra al caer el jefe");
  const { earned } = liquidarCaidaJefe(captain, world, world.bosses[0], world.islands_control && { id: "dawn", name: "Isla Dawn" });
  assert.ok(earned >= 499000);
  assert.equal(world.bosses[0].status, "imprisoned");
  assert.equal(world.islands_control.find((i) => i.island_id === "dawn").faction, "Libre");
  assert.equal(captain.captures, 1);
  assert.equal(captain.world.story.islands.dawn.trust, 65);
  assert.match(captain.world.news[0].text, /cayó en su guarida/);
  assert.ok(captain.log.some((l) => l.message.includes("Duelo ganado")));
});

test("DERROTA HONESTA: el cuerpo paga de verdad (piso 1) y la guarida queda en pie", () => {
  const captain = makeCaptain();
  captain.stats.health = 4; // apenas en pie
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const respuesta = responderDuelo(captain, "golpear", AZAR_FIJO); // cambia golpes con un devastador
  assert.equal(respuesta.resultado, "derrota");
  assert.equal(captain.stats.health, 1, "el duelo apabulla, no asesina");
  assert.equal(captain.dueloEnCurso, null);
  assert.equal(world.bosses[0].status, "active", "el jefe sigue en su guarida");
  assert.ok(captain.log.some((l) => l.message.includes("Duelo perdido")));
});

test("EL DUELO SOBREVIVE LA RECARGA: el estado viaja en el personaje", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const recargado = JSON.parse(JSON.stringify(captain)); // saveGame/loadGame hacen esto
  const respuesta = responderDuelo(recargado, "esquivar", AZAR_FIJO);
  assert.equal(respuesta.ok, true);
  assert.equal(recargado.dueloEnCurso.turno, 1, "el intercambio continúa donde quedó");
});

test("RETIRARSE ES LEGAL: la guarida te escupe y nadie cobra nada", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const salida = retirarDuelo(captain);
  assert.equal(salida.ok, true);
  assert.equal(captain.dueloEnCurso, null);
  assert.equal(world.bosses[0].status, "active");
  assert.match(salida.message, /Te retiraste/);
});

test("POSTURAS QUE NO EXISTEN AVISAN: sin efecto fantasma en el duelo", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const respuesta = responderDuelo(captain, "volar", AZAR_FIJO);
  assert.equal(respuesta.ok, false);
  assert.match(respuesta.message, /postura no existe/);
  assert.equal(captain.dueloEnCurso.turno, 0, "el turno no avanza con una postura inventada");
});

test("EL DUELO SE ANCLA A SU ISLA: no se pelea desde otra isla o el mar", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn");
  assert.equal(inicio.ok, true);
  assert.equal(captain.dueloEnCurso.islaId, "dawn", "la isla del duelo viaja en el estado");
  captain.location.island = "Otra Isla";
  assert.equal(responderDuelo(captain, "esquivar", AZAR_FIJO).ok, false);
  assert.equal(captain.dueloEnCurso.turno, 0);
  captain.location.island = "Isla Dawn";
  captain.location.atSea = true;
  assert.equal(responderDuelo(captain, "esquivar", AZAR_FIJO).ok, false);
  captain.location.atSea = false;
  let veredicto = null;
  for (let i = 0; i < 6 && !veredicto; i++) {
    veredicto = responderDuelo(captain, "esquivar", AZAR_FIJO).resultado || null;
  }
  assert.equal(veredicto, "victoria");
  const { earned } = liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" });
  assert.equal(world.bosses[0].status, "imprisoned");
  assert.ok(earned > 0);
});

test("el Haki de Armadura exige haberlo despertado y no consume turno si falta", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn");
  const result = responderDuelo(captain, "haki", AZAR_FIJO);
  assert.equal(result.ok, false);
  assert.match(result.message, /no has despertado/);
  assert.equal(captain.dueloEnCurso.turno, 0);
});

test("LA TÁCTICA DEL ARQUITECTO ENTRA AL DUELO: sigilo sorprendido deja al jefe vendado", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], () => 0.01, "dawn", "stealth"); // sigilo acierta
  assert.equal(inicio.ok, true);
  assert.equal(captain.stats.health, 98, "peaje × 0.25: 2 tropas cuestan 1 HP");
  assert.equal(captain.dueloEnCurso.intencion.tipo, "vendado", "el jefe ni te vio llegar");
  assert.ok(captain.log.some((l) => l.message.includes("La infiltración sorprende")));
});

test("LA TÁCTICA DEL ARQUITECTO ENTRA AL DUELO: la emboscada llega con el golpe pesado", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], () => 0.99, "dawn", "stealth"); // sigilo falla
  assert.equal(inicio.ok, true);
  assert.equal(captain.stats.health, 88, "peaje × 1.5: la emboscada cobra 12");
  assert.equal(captain.dueloEnCurso.intencion.tipo, "devastador", "el golpe pesado ya viene en el aire");
  assert.ok(captain.log.some((l) => l.message.includes("prepara una emboscada")));
});

test("LA TÁCTICA DEL ARQUITECTO ENTRA AL DUELO: la defensiva blinda el cuerpo (×0.85)", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "defensive");
  assert.equal(inicio.ok, true);
  assert.equal(captain.dueloEnCurso.blindaje, 0.85);
  const hpAntes = captain.stats.health;
  responderDuelo(captain, "golpear", AZAR_FIJO); // come el devastador entero: 24 × 0.85 = 20
  assert.equal(captain.stats.health, hpAntes - 20, "la guardia rebaja cada golpe que entra");
});

test("TÁCTICA QUE NO EXISTE NO ABRE DUELO: los candados del arquitecto se respetan", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const inicio = iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "volar");
  assert.equal(inicio.ok, false);
  assert.match(inicio.message, /táctica no está disponible/);
  assert.equal(captain.dueloEnCurso, undefined);
});

test("ayudar al puerto abre una alianza arriesgada que afecta el duelo y el mercado", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  captain.world.shared = { status: "local", world };
  const island = getMapIslands(captain).find((entry) => entry.id === "dawn");
  beginIslandCrisis(captain, island, () => 0);
  assert.equal(resolveIslandCrisis(captain, "help").ok, true);
  assert.equal(captain.world.story.islands.dawn.trust, 64);
  assert.equal(marketStoryEffect(captain).buy, 0.95);
  const card = islandEncountersFor(island, captain).find((entry) => entry.action === "boss");
  assert.ok(card.actions.some((action) => action.choice === "port-support"));
  assert.match(card.warning, /cuesta 15 de confianza incluso si te retiras/);

  const health = captain.stats.health;
  assert.equal(iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "port-support").ok, true);
  assert.equal(captain.stats.health, health);
  assert.equal(captain.dueloEnCurso.intencion.tipo, "vendado");
  assert.equal(captain.world.story.islands.dawn.trust, 49);
  assert.equal(marketStoryEffect(captain).buy, 1.05);
  assert.match(captain.log.find((line) => /El puerto distrae/.test(line.message)).message, /49\/100/);
  retirarDuelo(captain);
  assert.equal(captain.world.story.islands.dawn.trust, 49);
  assert.equal(world.bosses[0].status, "active");
  assert.ok(!islandEncountersFor(island, captain).find((entry) => entry.action === "boss").actions.some((action) => action.choice === "port-support"));
});

test("el apoyo exige confianza y la isla correcta, sin consumir nada al rechazarlo", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const island = getMapIslands(captain).find((entry) => entry.id === "dawn");
  beginIslandCrisis(captain, island, () => 0);
  assert.equal(resolveIslandCrisis(captain, "ignore").ok, true);
  const health = captain.stats.health;
  assert.match(iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "port-support").message, /Necesitas 60/);
  assert.equal(captain.world.story.islands.dawn.trust, 42);
  assert.equal(captain.stats.health, health);
  assert.equal(captain.dueloEnCurso, undefined);
  captain.world.story.islands.dawn.trust = 64;
  world.bosses[0].island_id = "otra";
  assert.match(iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "port-support").message, /isla del jefe/);
  assert.equal(captain.world.story.islands.dawn.trust, 64);
  assert.equal(captain.dueloEnCurso, undefined);
});

test("una victoria con apoyo derrota al jefe y recupera la confianza", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  captain.faction = "Pirata";
  captain.location.routeIndex = routeFor("East Blue").indexOf("Reverse Mountain");
  captain.world.story = { islands: { dawn: { trust: 64, tension: 50 } } };
  assert.equal(iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "port-support").ok, true);
  const cicatrices = captain.haki.survivalEvents;
  assert.equal(responderDuelo(captain, "esquivar", AZAR_FIJO).ok, true);
  assert.equal(captain.haki.survivalEvents, cicatrices + 1);
  assert.match(captain.dueloEnCurso.intencion.texto, /SHARK ON DARTS|hocico de sierra/);
  let resultado;
  for (let i = 0; i < 6 && !resultado; i++) resultado = responderDuelo(captain, "esquivar", AZAR_FIJO).resultado;
  assert.equal(resultado, "victoria");
  liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" });
  assert.equal(world.bosses[0].status, "imprisoned");
  assert.equal(captain.world.story.islands.dawn.trust, 64);
  assert.equal(captain.captures, 1);
  assert.ok(captain.bounty > 0);
});

test("la confianza gastada y el duelo con apoyo sobreviven al guardado real", () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value)
  } });
  try {
    const captain = makeCaptain();
    const world = makeWorldConJefe();
    captain.world.story = { islands: { dawn: { trust: 60, tension: 50 } } };
    assert.equal(iniciarDuelo(captain, world.bosses[0], AZAR_FIJO, "dawn", "port-support").ok, true);
    assert.equal(saveGame(captain), true);
    const restored = loadGame();
    assert.equal(restored.world.story.islands.dawn.trust, 45);
    assert.equal(restored.dueloEnCurso.intencion.tipo, "vendado");
    assert.equal(retirarDuelo(restored).ok, true);
    assert.equal(saveGame(restored), true);
    assert.equal(loadGame().world.story.islands.dawn.trust, 45);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
});

// ── LAS CONEXIONES ESENCIALES (capitán: «causa y efecto, el porqué de las cosas») ──

test("SABOR CANON: el telegraf de Arlong nombra su diente de sierra, no un golpe genérico", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO); // rng 0.05 → devastador
  assert.match(captain.dueloEnCurso.intencion.texto, /SHARK ON DARTS|hocico de sierra/, "la historia vive en los golpes");
  // el telegraf canon respeta las fases: la furia acelera la misma firma
  captain.dueloEnCurso.hpJefe = 95; // el intercambio baja 42: 95-42 = 53 → fase 2
  responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.match(captain.dueloEnCurso.intencion.texto, /la furia lo acelera/);
});

test("SABOR CANON: los jefes sin ficha canon tienen telegraf genérico (ningún texto roto)", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  world.bosses = [{ name: "Tirano Sin Nombre", status: "active", island_id: "dawn", troops: 0, reward: 100000, hideout: "Isla Dawn" }];
  const inicio = iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  assert.equal(inicio.ok, true);
  assert.ok(captain.dueloEnCurso.intencion.texto.length > 20, "el fallback genérico siempre habla");
});

test("EL DUELO ALIMENTA EL HAKI (causa canon): batalla peligrosa suma cicatrices y resonancia en el Grand Line", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  const idx = routeFor("East Blue").indexOf("Reverse Mountain"); // la puerta al Paraíso (idx 6)
  captain.location.routeIndex = idx; // cruzar la puerta: mismo cálculo que resolveCombat
  const cicatricesAntes = character_haki(captain).survivalEvents || 0;
  const resonanciaAntes = character_haki(captain).resonance || 0;
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.equal(character_haki(captain).survivalEvents, cicatricesAntes + 1, "cada intercambio con un tirano deja marca");
  assert.equal(character_haki(captain).resonance, resonanciaAntes + 3, "el duelo es batalla peligrosa (+3, como el mar manda)");
});

test("EL HAKI NO DESPIERTA EN LOS CUATRO MARES: la ley canon se respeta (East Blue no alimenta)", () => {
  const captain = makeCaptain(); // East Blue, routeIndex 0: antes de Reverse Mountain
  const world = makeWorldConJefe();
  const resonanciaAntes = captain.haki.resonance; // East Blue fresca: undefined, el Haki aún no respira
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.equal(character_haki(captain).resonance, resonanciaAntes, "sin Grand Line, sin causa: el canon manda");
});

test("LA CABEZA VALE: caer un tirano sube el cartel SE BUSCA (causa → efecto canon)", () => {
  const captain = makeCaptain();
  captain.faction = "Pirata";
  const world = makeWorldConJefe();
  world.bosses[0].reward = 600000; // Arlong: ฿600k → reputación ≈ 200k
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  let veredicto = null;
  for (let i = 0; i < 6 && !veredicto; i++) {
    veredicto = responderDuelo(captain, "esquivar", AZAR_FIJO).resultado || null;
  }
  assert.equal(veredicto, "victoria");
  liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" });
  assert.ok(captain.bounty >= 200000 - 1000, `la Marina registra la hazaña (bounty: ${captain.bounty})`);
  assert.ok(captain.world.news.some((n) => n.text.includes("SE BUSCA")), "el cartel se cuelga en la Bitácora");
  assert.match(captain.world.news[0].text, /cayó en su guarida/, "la hazaña sigue siendo la primera noticia");
});

test("EL DESPERTAR LLEGA CUANDO LA CAUSA EXISTE: resonancia + cicatrices + Grand Line abren la puerta", () => {
  const captain = makeCaptain();
  captain.faction = "Pirata";
  captain.haki.grandLineSince = Date.now() - 45 * 24 * 60 * 60 * 1000; // meses en el Paraíso
  captain.haki.survivalEvents = 5; // cicatrices reales (umbral: 3 sin resonancia)
  const world = makeWorldConJefe();
  const idx = routeFor("East Blue").indexOf("Reverse Mountain");
  captain.location.routeIndex = idx; // cruzar la puerta
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  let veredicto = null;
  for (let i = 0; i < 6 && !veredicto; i++) {
    veredicto = responderDuelo(captain, "esquivar", AZAR_FIJO).resultado || null;
  }
  assert.equal(veredicto, "victoria");
  const azarDespierto = () => 0.01; // el dado del despertar entra (chance 0.1)
  const originalRandom = Math.random;
  try {
    Math.random = azarDespierto;
    const { haki } = liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" });
    assert.match(haki, /Despierta el Haki/, "la puerta se abre: el duelo fue la causa final");
  } finally { Math.random = originalRandom; }
});

// ── EL RIESGO ES LA ESENCIA (capitán: «arriesgado, moderno, adictivo — innova») ──

test("LA RESONANCIA: tres lecturas limpias encadenadas afilan la voluntad (y el error la quebró)", () => {
  const captain = makeCaptain();
  captain.stats.strength = 12; // el aprendiz: lee bien pero pega poco — las lecturas muerden, no matan
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO); // devastador
  responderDuelo(captain, "esquivar", AZAR_FIJO);    // lectura limpia 1
  assert.equal(captain.dueloEnCurso.lecturas, 1);
  responderDuelo(captain, "esquivar", AZAR_FIJO);    // vendado + dado 0.05 < 0.45: limpia 2
  assert.equal(captain.dueloEnCurso.lecturas, 2);
  responderDuelo(captain, "esquivar", AZAR_FIJO);    // devastador de nuevo: limpia 3
  assert.equal(captain.dueloEnCurso.lecturas, 3, "tres limpias encadenadas");
  captain.dueloEnCurso.hpJefe = 60; // el jefe aguanta: el error no lo mata (queremos ver el medidor caer)
  responderDuelo(captain, "golpear", AZAR_FIJO); // golpear vs devastador: lectura fallada
  assert.equal(captain.dueloEnCurso.lecturas, 2, "el error cuesta lectura");
});

test("EL TODO O NADA se niega sin lecturas: la voluntad no se apuesta vacía", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  const negado = responderDuelo(captain, "todo-o-nada", AZAR_FIJO);
  assert.equal(negado.ok, false);
  assert.match(negado.message, /no está afinada/, "sin lecturas limpias no hay apuesta");
  assert.ok(captain.dueloEnCurso, "el duelo sigue abierto: el rechazo no castiga");
});

test("EL TODO O NADA MATA: la apuesta pagó — botín ×1.35 y cartel EL GOLPE QUE SE APOSTÓ", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  world.bosses[0].reward = 500000;
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  captain.stats.strength = 12; // el aprendiz: las tres lecturas muerden sin matar
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  for (let i = 0; i < 3; i++) responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.equal(captain.dueloEnCurso.lecturas, 3);
  captain.dueloEnCurso.hpJefe = 3; // la apuesta cierra de una: la promesa del golpe final
  const berriesAntes = captain.berries;
  const veredicto = responderDuelo(captain, "todo-o-nada", AZAR_FIJO);
  assert.equal(veredicto.resultado, "victoria");
  assert.equal(veredicto.apuestaGanada, true);
  liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" }, { arriesgado: true });
  assert.ok(captain.berries >= Math.round(500000 * 1.35) - 1000, `el atrevimiento paga (฿${captain.berries - berriesAntes})`);
  assert.ok(captain.world.news.some((n) => /EL GOLPE QUE SE APOSTÓ/.test(n.text)), "la noticia del golpe que se apostó corre el puerto");
  assert.ok(captain.bounty >= 300000 - 1000, `gloria ×1.5 (bounty: ฿${captain.bounty})`);
});

test("LA BESTIA RESPIRA: la apuesta que no mata cobra a 1.7×, el tirano se levanta y la voluntad se quebró", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  captain.stats.strength = 12;
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  for (let i = 0; i < 3; i++) responderDuelo(captain, "esquivar", AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 90; // la apuesta del aprendiz NO cierra
  const hpAntes = captain.stats.health;
  const hpJefeAntes = captain.dueloEnCurso.hpJefe;
  const veredicto = responderDuelo(captain, "todo-o-nada", AZAR_FIJO);
  assert.equal(veredicto.resultado, null, "el duelo sigue: la casi-derrota es el anzuelo");
  assert.ok(captain.dueloEnCurso.hpJefe > hpJefeAntes - 40, "la apuesta mordió y la bestia respiró: termina con más vida que el daño neto");
  assert.ok(captain.dueloEnCurso.hpJefe <= 100, "el aliento que volvió respeta el tope");
  assert.equal(captain.dueloEnCurso.lecturas, 0, "la voluntad se quebró: hay que volver a leer");
  assert.ok(captain.stats.health < hpAntes, "el contra a 1.7× se cobró");
  assert.match(veredicto.message, /respira/);
});

test("LA CAÍDA QUE SE CUENTA: caer un nombre del doble de tu cartel multiplica; caer chicos no crece el nombre", () => {
  const captain = makeCaptain();
  captain.faction = "Pirata";
  captain.bounty = 50000;
  const world = makeWorldConJefe();
  captain.world.shared = { world };
  captain.world.story = { islands: { dawn: { trust: 50, tension: 50 } } };
  // nombre grande: el jefe vale 4× mi cabeza → ×1.5
  world.bosses[0].reward = 200000;
  liquidarCaidaJefe(captain, world, world.bosses[0], { id: "dawn", name: "Isla Dawn" });
  const bountyGrande = captain.bounty;
  assert.ok(bountyGrande >= 100000 - 1000, `la hazaña ante el grande paga ×1.5 (฿${bountyGrande})`);
  assert.ok(captain.world.news.some((n) => /LA CAÍDA QUE SE CUENTA/.test(n.text)), "la Marina repite la historia");
  // nombre chico: vale menos que la mitad de mi cabeza → ×0.5
  const world2 = createLocalWorld();
  const jefeChico = { name: "Ladrón de Bolsillo", status: "active", island_id: "dawn", troops: 0, reward: 10000, hideout: "Isla Dawn" };
  world2.bosses = [jefeChico];
  captain.world.shared = { world: world2 };
  liquidarCaidaJefe(captain, world2, jefeChico, { id: "dawn", name: "Isla Dawn" });
  assert.ok(captain.bounty < bountyGrande + 70000, `caer chicos apenas mueve el cartel (฿${captain.bounty})`);
});

test("EL RUMOR DE LA CAÍDA: la derrota deja noticia y el mundo recuerda", () => {
  const captain = makeCaptain();
  captain.stats.health = 1; // el próximo golpe real manda al piso: derrota
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO); // devastador
  captain.dueloEnCurso.intencion = { tipo: "devastador", texto: "todo encima" };
  const veredicto = responderDuelo(captain, "golpear", AZAR_FIJO); // cambiar golpes con el devastador: el cuerpo cae
  assert.equal(veredicto.resultado, "derrota");
  assert.ok(captain.world.news.some((n) => /cayó ante/.test(n.text) && /Se rumorea/.test(n.text)), "el puerto susurra la caída");
});

test("MIGRACIÓN DE SAVES: un duelo restaurado del save viejo (sin medidor) se juega sin romper nada", () => {
  const captain = makeCaptain();
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  // el save viejo: el medidor no existe en el objeto guardado
  delete captain.dueloEnCurso.lecturas;
  delete captain.dueloEnCurso.apuestaGanada;
  const negado = responderDuelo(captain, "todo-o-nada", AZAR_FIJO);
  assert.equal(negado.ok, false, "sin lecturas, la apuesta se niega con gracia");
  assert.match(negado.message, /0 lecturas limpias/);
  const respuesta = responderDuelo(captain, "esquivar", AZAR_FIJO);
  assert.equal(respuesta.ok, true, "el duelo viejo responde normal");
  assert.equal(captain.dueloEnCurso.lecturas, 1, "y el medidor nace: la migración es viva");
});

// ── LA TRIPULACIÓN MIRA EL DUELO (orden: «conecta lo que debe ser conectado») ──

test("LA BANDA JUEGA: la tripulación sube la lealtad cuando el capitán vence (+4) y vibra con la apuesta ganada (+8)", () => {
  const captain = makeCaptain();
  captain.stats.strength = 12;
  captain.crew = [
    { name: "Nami del Sur", role: "Navegante", loyalty: 60 },
    { name: "Roronoa Joven", role: "Espadachín", loyalty: 55 }
  ];
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  for (let i = 0; i < 3; i++) responderDuelo(captain, "esquivar", AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 5;
  responderDuelo(captain, "golpear", AZAR_FIJO); // victoria común (no apuesta)
  assert.deepEqual(captain.crew.map((m) => m.loyalty), [64, 59], "+4 a cada uno por la victoria común");
  // la apuesta ganada: +8 y la línea del juramento
  const world2 = makeWorldConJefe();
  iniciarDuelo(captain, world2.bosses[0], AZAR_FIJO);
  captain.crew = [{ name: "Nami del Sur", role: "Navegante", loyalty: 50 }];
  for (let i = 0; i < 3; i++) responderDuelo(captain, "esquivar", AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 3;
  const veredicto = responderDuelo(captain, "todo-o-nada", AZAR_FIJO);
  assert.equal(veredicto.apuestaGanada, true);
  assert.equal(captain.crew[0].loyalty, 58, "la apuesta ganada vale +8");
  assert.ok(captain.log.some((l) => /capitán que juré seguir/.test(l.message)), "la cubierta vibra con nombre y apellido");
});

test("LA BANDA JUEGA II: la apuesta fallada asusta (−6), la derrota pesa (−4) y el tope no se rompe", () => {
  const captain = makeCaptain();
  captain.stats.strength = 12;
  const world = makeWorldConJefe();
  iniciarDuelo(captain, world.bosses[0], AZAR_FIJO);
  captain.crew = [{ name: "Usopp Nervioso", role: "Tirador", loyalty: 70 }];
  for (let i = 0; i < 3; i++) responderDuelo(captain, "esquivar", AZAR_FIJO);
  captain.dueloEnCurso.hpJefe = 90;
  responderDuelo(captain, "todo-o-nada", AZAR_FIJO); // la bestia respira
  assert.equal(captain.crew[0].loyalty, 64, "la apuesta fallada cuesta −6");
  assert.ok(captain.log.some((l) => /jugaste con nuestras vidas/.test(l.message)), "la banda protesta con nombre");
  // derrota: −4
  const captain2 = makeCaptain();
  captain2.stats.health = 1;
  captain2.crew = [{ name: "Chico Valiente", loyalty: 50 }];
  iniciarDuelo(captain2, world.bosses[0], AZAR_FIJO);
  captain2.dueloEnCurso.intencion = { tipo: "devastador", texto: "todo encima" };
  const veredicto = responderDuelo(captain2, "golpear", AZAR_FIJO);
  assert.equal(veredicto.resultado, "derrota");
  assert.equal(captain2.crew[0].loyalty, 46, "la derrota cuesta −4");
  // el tope: lealtad 99 + victoria no rompe el 100
  const captain3 = makeCaptain();
  captain3.stats.strength = 12;
  captain3.crew = [{ name: "Fan Total", loyalty: 99 }];
  const world3 = makeWorldConJefe();
  iniciarDuelo(captain3, world3.bosses[0], AZAR_FIJO);
  captain3.dueloEnCurso.hpJefe = 5;
  responderDuelo(captain3, "golpear", AZAR_FIJO);
  assert.equal(captain3.crew[0].loyalty, 100, "el tope de la lealtad respeta 100");
});
