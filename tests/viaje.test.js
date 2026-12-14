import test from "node:test";
import assert from "node:assert/strict";
import {
  createCharacter, performAction, coliseoFight, desafiarJefeDeIsla,
  checkDeath, createHeir, hitosDe, routeFor
} from "../src/game.js";
import { ensureBlockOneData } from "../src/block1.js";
import { ensureAdvancedSystems, performDockyardAction, resolverEncargo, sugerirEncargo } from "../src/systems.js";
import { getMapIslands } from "../src/map.js";
import { CARAVEL_COST } from "../src/config.js";

// ═══ LA TRAVESÍA COMPLETA (orden del capitán: «desde inicio de personaje hasta
// el final, sin tomarla a la ligera») ═══
// El ciclo de vida ENTERO con las funciones reales del motor, en sus dos nacimientos:
// la vida común (chalupa heredada del astillero familiar) y el desafío del grumete
// (sin barco, sin navegante: la mar se gana a brazo). Después: zarpar, pelear,
// cazar un jefe, caer, heredar, segunda vida y panteón.

const randomBueno = () => 0.99;    // la suerte de un capitán que todo lo logra
const randomVenturoso = () => 0.1; // la suerte que gana peleas
const randomLaborioso = () => 0.3; // la suerte que cumple encargos (0.99>0.92 los falla: el azar alto es torpeza en el trabajo)

// ZARPAR HASTA LLEGAR: el Log Pose se alinea por etapas (3 zarpes por tramo por
// defecto) — la mar no es un botón, es un ritmo. Stub del azar incluido.
function zarparHastaLlegar(c, objetivo = 1, intentos = 14) {
  const original = Math.random;
  Math.random = randomVenturoso;
  const mensajes = [];
  try {
    for (let i = 0; i < intentos && c.status === "alive"; i++) {
      mensajes.push(String(performAction(c, "navigate", {})));
      if (c.location.routeIndex >= objetivo) break;
    }
  } finally { Math.random = original; }
  return mensajes;
}

function nacer(opciones = {}) {
  const c = createCharacter({ name: "Testigo", originSea: "East Blue", traits: ["Valiente", "Leal"], ...opciones });
  ensureBlockOneData(c);
  ensureAdvancedSystems(c);
  c.soulCard.traits.cons = [];
  return c;
}

test("LA VIDA COMÚN: nace con chalupa y zarpa el día uno", () => {
  const c = nacer();
  const ruta = routeFor(c.originSea);
  assert.equal(c.status, "alive");
  assert.equal(c.level, 1);
  assert.equal(c.ship.acquired, true, "la vida común arranca con barco");
  // la primera contratación del puerto: sin Navegante, la corriente deriva (30%)
  c.crew.push({ id: "nav0", name: "Bings Sable", role: "Navegante", loyalty: 70 });
  assert.equal(hitosDe(c).find((h) => h.id === "barco").cumplido, true, "su Libro lo sabe");
  const mensajes = zarparHastaLlegar(c, 1);
  assert.ok(mensajes.length >= 1, "el zarpar contesta desde el primer día");
  assert.ok(mensajes.some((m) => /se alinea/.test(m)), "el Log Pose se alinea por etapas: el ritmo se siente");
  assert.equal(c.location.routeIndex, 1, "la ruta avanza al llegar");
  assert.equal(c.location.island, ruta[1], "llega a la segunda isla");
  assert.ok(c.mission?.title, "cada isla trae su misión");
});

test("EL DESAFÍO DEL GRUMETE: sin barco ni navegante, la mar se gana a brazo", () => {
  const c = nacer({ starterChallenge: true });
  assert.equal(c.ship.acquired, false, "nace sin barco");
  assert.equal(hitosDe(c).find((h) => h.id === "barco").progreso[1], 3, "su Libro marca 0/3");
  // sin navegante, el zarpar está cerrado — la regla se dice, no se calla
  const bloqueo = performAction(c, "navigate", {});
  assert.match(String(bloqueo), /astillero/i, "la compuerta primero pide el barco");
  // trabaja el astillero hasta los 3 tablones
  while (c.inventory.timber < 3) performDockyardAction(c, "gather", randomBueno);
  assert.equal(hitosDe(c).find((h) => h.id === "barco").progreso[0], 3, "3/3 tablones");
  c.berries = CARAVEL_COST + 500;
  const compra = performDockyardAction(c, "purchase", randomBueno);
  assert.equal(compra.ok, true);
  assert.equal(c.ship.acquired, true, "el barco comprado");
  assert.equal(hitosDe(c).find((h) => h.id === "barco").cumplido, true, "EL PRIMER HITO DEL DESAFÍO SE CUMPLE");
  assert.equal(c.berries, 500, "el astillero cobró el precio exacto");
  // y aún sin navegante no zarpa: la regla sostiene
  const bloqueo2 = performAction(c, "navigate", {});
  assert.match(String(bloqueo2), /Sin navegante/i, "comprado el barco, la compuerta pide navegante");
  // el puerto lo soluciona: la taberna recluta (la escritura que hace la UI)
  c.crew.push({ id: "nav1", name: "Navegante Testigo", role: "Navegante", loyalty: 70 });
  const salida = zarparHastaLlegar(c);
  assert.ok(salida.some((m) => /Arribas|se alinea/.test(m)), "con navegante, el desafío zarpa");
  assert.equal(c.location.routeIndex, 1);
});

test("DEL NACIMIENTO AL PANTEÓN: pelea, jefe, caída, heredero y segunda vida", () => {
  // ── la primera vida: una vida bien vivida (el capitán listo recluta primero) ──
  const c = nacer();
  c.crew.push({ id: "nav0", name: "Bings Sable", role: "Navegante", loyalty: 70 });
  // la taberna paga: el tablón sugiere, el encargo se cumple
  c.berries = 0;
  const sugerido = sugerirEncargo(c, { id: "prueba1", nombre: "Cartas para Loguetown", pago: 150, riesgo: 1 });
  assert.equal(sugerido.ok, true, "el tablón acepta la sugerencia");
  const encargo = resolverEncargo(c, randomLaborioso);
  assert.equal(encargo.ok, true, "el encargo se cumple");
  assert.ok(c.berries >= 150, "el encargo deja berries");
  assert.ok(c.level >= 2 || c.experience > 0, "el encargo deja experiencia");
  // el coliseo responde
  c.berries = Math.max(c.berries, 2000);
  const arena = coliseoFight(c, randomVenturoso);
  assert.ok(arena && typeof arena === "object", "el coliseo responde");
  // la ruta avanza un par de islas: cada tramo pide sus 3 alineaciones y su pelea
  zarparHastaLlegar(c, 1);
  zarparHastaLlegar(c, 2);
  assert.ok(c.location.routeIndex >= 2, "dos tramos del Log Pose, dos islas");
  // el jefe de la isla cae
  const islaActual = getMapIslands(c).find((i) => i.name === c.location.island) || getMapIslands(c)[0];
  c.world.bosses = [{ name: "Don Krieg", status: "active", island_id: islaActual.id, troops: 2, reward: 500000, hideout: islaActual.name }];
  c.level = 12; c.stats.strength = 150;
  c.world.shared = { world: c.world };
  c.world.story ??= { islands: {} };
  c.world.story.islands[islaActual.id] = { trust: 50, tension: 50 };
  const pelea = desafiarJefeDeIsla(c, c.world, "fight", randomVenturoso);
  assert.equal(pelea.wins, true, "el capitán preparado gana la guarida");
  assert.equal(c.world.bosses[0].status, "imprisoned", "el jefe cae");
  assert.ok(c.world.news.some((n) => n.type === "boss_defeated"), "la caída se cuenta en el mundo");

  // ── la caída: panteón, contrato de venganza, memoria ──
  const berriesAlMorir = c.berries;
  c.stats.health = 0;
  assert.equal(checkDeath(c, "caída de prueba del mar"), true);
  assert.equal(c.status, "dead");
  assert.equal(c.world.pantheon[0]?.name, "Testigo", "el panteón lo recuerda");
  const venganza = c.world.contratos_venganza?.[0];
  assert.ok(venganza, "la muerte abre el contrato de venganza");
  assert.equal(venganza.victima, "Testigo");
  assert.ok(venganza.recompensa >= 5000, "la venganza tiene precio");
  assert.ok(c.world.news.some((n) => n.type === "contract"), "el contrato se publica en el mundo");

  // ── la herencia: gravedad (impuesto), barco, banda y mundo con memoria ──
  const heir = createHeir(c, { name: "Hija del Testigo", username: "@linaje2" });
  assert.ok(heir, "el heredero nace del muerto");
  assert.equal(heir.status, "alive");
  assert.equal(heir.lineage.generation, 2, "segunda generación");
  assert.equal(heir.ship.acquired, true, "hereda el barco");
  assert.deepEqual(heir.crew, c.crew, "hereda la banda");
  assert.equal(heir.berries, berriesAlMorir - Math.floor(berriesAlMorir * 0.3), "el Gobierno cobra 30% a la herencia");
  assert.equal(hitosDe(heir).find((h) => h.id === "barco").cumplido, true, "el Libro del heredero arranca con el barco heredado");
  assert.ok(heir.world.pantheon.some((p) => p.name === "Testigo"), "el mundo heredado recuerda al antepasado");

  // ── la segunda vida zarpa y muere: dos leyendas en el panteón ──
  const salidaHeir = zarparHastaLlegar(heir);
  assert.ok(salidaHeir.some((m) => /Arribas|se alinea/.test(m)), "la segunda vida también navega");
  heir.stats.health = 0;
  checkDeath(heir, "vieja en su cama, contando historias");
  assert.equal(heir.status, "dead");
  const generaciones = heir.world.pantheon.slice(0, 2).map((p) => p.generation);
  assert.deepEqual(generaciones.sort(), [1, 2], "el panteón guarda las DOS generaciones");
});
