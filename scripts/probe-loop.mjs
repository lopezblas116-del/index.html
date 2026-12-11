import { createCharacter, suggestSail, autonomousTick, checkDeath, createHeir } from "../src/game.js";
import { trade, marketPrices } from "../src/combat_economy.js";
import { performDockyardAction } from "../src/systems.js";

// ── EL LOOP COMPLETO DE UN CAPITÁN NUEVO: barco → orden de zarpe → llegada ──
const c = createCharacter({ name: "Pepe Sal", faction: "Pirata", race: "human", originSea: "North Blue" });
c.ship = { model: "chalupa", acquired: true, health: 100 };
c.crew = [{ name: "Nara", role: "Navegante", loyalty: 80 }];
c.inventory ??= { provisions: 6, items: [], equipment: [], water: 3, timber: 0 };
c.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
c.stats.health = 96;

// 1) la orden del jugador SE ACEPTA SIEMPRE (forzada) aunque el avatar sea cobarde
c.whisper = { affinity: 0, rebellion: 100 }; // personalidad hostil: antes rebotaba
const orden = suggestSail(c, { name: "Water 7", x: 815, y: 310 });
console.log("1) orden forzada:", orden.accepted === true ? "ACEPTADA ✓" : "RECHAZADA ✗ " + orden.message);

// 2) la misión de ESTA isla no bloquea: zarpe directo con navegante
for (let i = 0; i < 3 && c.location.island !== "Water 7"; i++) {
  autonomousTick(c, { now: Date.now() + (i + 1) * 75_000 });
  console.log(`   pulso ${i + 1}:`, (c.log[0]?.message || "").slice(0, 66));
}
console.log("2) llegada:", c.location.island === "Water 7" ? `✓ Water 7` : `✗ quedó en ${c.location.island} (atSea:${c.location.atSea})`);

// 3) provisiones comprables en el mercado del nuevo puerto
c.location.atSea = false;
const precios = marketPrices(c);
console.log("3) provisiones en mercado:", precios.provision ? `✓ buy ฿${precios.provision.buy}` : "✗ no existe");
c.berries = 500;
const antes = c.inventory.provisions;
const compra = trade(c, "provision", "buy");
console.log("   comprar:", compra.ok ? `✓ ${antes} → ${c.inventory.provisions} (฿${c.berries})` : "✗ " + compra.message);
const venta = trade(c, "provision", "sell");
console.log("   vender:", venta.ok ? `✓ ${c.inventory.provisions} provisiones` : "✗ " + venta.message);

// 4) reparación en el astillero del nuevo puerto
c.ship.health = 55;
const rep = performDockyardAction(c, "repair");
console.log("4) reparar:", rep.ok ? `✓ casco ${c.ship.health}% (฿${500 - c.berries + 0})` : "✗ " + rep.message);

// ── 5) EL GATE SE DICE, NO SE CALLA: capitan del desafio inicial sin navegante ──
import { performAction } from "../src/game.js";
const novato = createCharacter({ name: "Novato", faction: "Pirata", race: "human", originSea: "North Blue", starterChallenge: true });
novato.ship = { model: "chalupa", acquired: true, health: 100 };
novato.crew = [{ name: "Sena", role: "Cocinera", loyalty: 80 }];
novato.inventory ??= { provisions: 3, items: [], equipment: [], water: 3, timber: 0 };
novato.location = { island: "Isla Flevance", atSea: false, region: "North Blue", routeIndex: 0, scenePosition: { x: 0, y: 0 } };
const ordenNovato = suggestSail(novato, { name: "Orange Town", x: 100, y: 100 });
console.log("5) orden sin navegante:", !ordenNovato.ok && /navegante|carpintero/.test(ordenNovato.message) ? "✓ avisa a tiempo" : `✗ ${JSON.stringify(ordenNovato)}`);
const msg = performAction(novato, "navigate");
console.log("   gate en el mar:", /reclutar al menos un navegante/.test(msg) ? "✓ el gate responde" : `✗ "${msg}"`);
console.log("   queda en bitácora:", novato.log[0]?.message?.includes("reclutar") ? "✓ visible" : "✗ silencioso");
