// EL DUELO POR FASES — la revolución del combate contra jefes: el jefe
// telegrafía, el capitán lee y responde. Cada ley del duelo se prueba aquí:
// lo pesado se esquiva, lo que carga se corta, lo rápido castiga.
import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, liquidarCaidaJefe, routeFor } from "../src/game.js";
import { createLocalWorld } from "../src/geopolitics.js";
import { iniciarDuelo, responderDuelo, retirarDuelo } from "../src/duelo.js";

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
