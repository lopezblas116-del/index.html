import { ensureBlockOneData } from "./block1.js";
import { createScenePosition, getMapIslands } from "./map.js";
import { cargoCapacity, raceTreatmentAtPort } from "./race_system.js";
import { politicalTradeAdjustment, pickWeightedEnemy } from "./lore_engine.js";
import { awardBerries } from "./gm_engine.js";
import { assessPortTax, isPortBlockaded, ajusteDeEra } from "./geopolitics.js";
import { gainExperience } from "./game.js";

const GOODS = {
  provision: { label: "Provisiones de viaje", price: 15, kind: "provision" },
  wood: { label: "Madera", price: 20, kind: "items" },
  water: { label: "Agua", price: 10, kind: "water" },
  rum: { label: "Ron", price: 18, kind: "items" },
  weapon: { label: "Arma de puerto", price: 60, kind: "equipment" },
  reinforcedHull: { label: "Casco reforzado", price: 500, kind: "ship" }
};
const ENEMIES = ["Barco Pirata", "Marina", "Monstruo Marino"];
const log = (character, message) => {
  character.log.unshift({ time: new Date().toISOString(), message });
  character.log = character.log.slice(0, 80);
};
const hash = (value) => [...String(value)].reduce((result, char) => (result * 31 + char.charCodeAt(0)) >>> 0, 7);

export function marketStoryEffect(character) {
  const island = getMapIslands(character).find((entry) => entry.name === character.location?.island);
  const state = character.world?.story?.islands?.[island?.id];
  if (!state) return { buy: 1, message: "" };
  const trust = Number.isFinite(Number(state.trust)) ? Number(state.trust) : 50;
  const tension = Number.isFinite(Number(state.tension)) ? Number(state.tension) : 50;
  const relationship = trust >= 60 ? -0.05 : trust < 50 ? 0.05 : 0;
  const scarcity = tension >= 70 ? 0.1 : 0;
  const reasons = [];
  if (relationship < 0) reasons.push("la confianza ganada abarata las compras un 5%");
  if (relationship > 0) reasons.push("la desconfianza encarece las compras un 5%");
  if (scarcity) reasons.push("la tensión del puerto encarece los suministros un 10%");
  return { buy: 1 + relationship + scarcity, message: reasons.length ? `En este puerto, ${reasons.join(" y ")}.` : "" };
}

// EL MERCADO EXPLICA SUS PRECIOS (orden: «causa → efecto → consecuencia, bien
// escrita»): la misma función que fija los precios devuelve las RAZONES de cada
// uno — cero números inventados, una sola fuente de verdad para motor y UI.
export function analisisMercado(character) {
  const port = character.location?.island || "Puerto";
  const day = Number(character.world?.day) || 0;
  const island = getMapIslands(character).find((entry) => entry.name === port);
  const { portPriceModifier } = raceTreatmentAtPort(character.race, island);
  const political = politicalTradeAdjustment(character);
  const story = marketStoryEffect(character);
  // EL MERCADO RESPIRA (refs #25): vender mucho satura el puerto (baja el precio de
  // venta); comprar mucho lo desabastece (sube el de compra). Y LA FAMA LOCAL (refs
  // #27): quien comercio repetido conoce a los del muelle — mejor trato, hasta 6%.
  const famaComercios = Number(character.world?.famas?.[island?.id || port]?.comercios) || 0;
  const tratoFama = Math.min(0.06, famaComercios * 0.006);
  const resumen = [];
  if (island?.specialty) resumen.push(`${island.name} produce ${GOODS[island.specialty]?.label || island.specialty}: la especialidad compra 25% más barato.`);
  if (tratoFama > 0) resumen.push(`Tu fama en este muelle (${famaComercios} tratos): cada operación sale ${Math.round(tratoFama * 100)}% a tu favor.`);
  if (portPriceModifier > 1) resumen.push(`El puerto mira tu raza (${character.race || "desconocida"}) con desconfianza: te cobra ${Math.round((portPriceModifier - 1) * 100)}% más y te paga menos.`);
  if (portPriceModifier < 1) resumen.push(`El puerto recibe bien tu raza (${character.race || "desconocida"}): trato preferente en cada precio.`);
  if (political.buy < 1 || political.sell !== 1) resumen.push(`La política del mundo tuerce los precios a tu favor hoy.`);
  if (story.message) resumen.push(story.message);
  const porBueno = {};
  const precios = Object.fromEntries(Object.entries(GOODS).map(([id, good]) => {
    const change = (hash(`${port}:${day}:${id}`) % 41 - 20) / 100;
    const specialty = island?.specialty === id ? 0.75 : 1;
    const discrimination = portPriceModifier;
    const stock = Number(character.world?.market_stock?.[island?.id || port]?.[id]) || 0;
    const compra = Math.max(-0.15, Math.min(0.3, -stock * 0.015));
    const venta = Math.max(-0.15, Math.min(0.35, stock * 0.02));
    // LA GUERRA DE LA ERA (refs #31): el dominio del mar toca los precios — la
    // Marina dominante aprieta el contrabando (ventas −10%), la piratería lo paga (+10%).
    // La era vive en el mundo que PULSA (shared.world) o, en pruebas, en el personal.
    const era = ajusteDeEra(character.world?.shared?.world || character.world, island?.sea);
    const razones = [];
    if (specialty < 1) razones.push(`especialidad de ${island.name} (−25%)`);
    if (stock >= 3) razones.push(`puerto saturado: comprar barato, vender rinde poco`);
    if (stock <= -3) razones.push(`desabastecido: comprar caro, vender caro`);
    if (tratoFama > 0) razones.push(`fama del muelle (−${Math.round(tratoFama * 100)}%)`);
    if (era.venta < 1) razones.push(`la Marina aprieta el contrabando (venta −10%)`);
    if (era.venta > 1) razones.push(`la piratería manda en este mar (venta +10%)`);
    if (discrimination > 1) razones.push(`impuesto de raza en el muelle`);
    if (Math.abs(change) >= 0.12) razones.push(`día movido en el mercado (${change > 0 ? "+" : ""}${Math.round(change * 100)}%)`);
    porBueno[id] = razones;
    return [id, { ...good, buy: Math.max(1, Math.round(good.price * (1 + change) * specialty * discrimination * political.buy * story.buy * (1 + compra - tratoFama))), sell: Math.max(1, Math.round(good.price * (1 + change) * specialty / discrimination * 0.6 * political.sell * era.venta * (1 - venta + tratoFama))) }];
  }));
  return { precios, resumen, porBueno };
}
export function marketPrices(character) {
  return analisisMercado(character).precios;
}
export function trade(character, id, action, localWorld) {
  ensureBlockOneData(character);
  if (character.status === "dead" || character.location?.atSea) return { ok: false, message: "El mercado solo está disponible en puerto." };
  const island = getMapIslands(character).find((entry) => entry.name === character.location.island);
  const control = localWorld?.islands_control?.find((entry) => entry.island_id === island?.id);
  if (localWorld && isPortBlockaded(localWorld, island?.id, character.world?.day, character.id)) {
    return { ok: false, message: "El bloqueo naval impide operar en este puerto." };
  }
  const prices = marketPrices(character);
  // LA MEMORIA DE LOS MUELLES (refs #27): cada trato queda en la memoria de la isla
  // — persiste entre capitanes (la isla recuerda, el capitán muere). Y EL STOCK
  // (refs #25): vender satura el puerto; comprar lo desabastece.
  const claveIsla = island?.id || character.location.island;
  if (!Object.hasOwn(prices, id) || !["buy", "sell"].includes(action)) return { ok: false, message: "Operación de mercado inválida." };
  const good = prices[id];
  if (action === "sell" && good.kind === "ship") return { ok: false, message: "La mejora del casco no se puede vender por separado." };
  const recordTrade = () => {
    const famas = (character.world.famas ??= {});
    const fama = (famas[claveIsla] ??= { comercios: 0, ultimoDia: 0 });
    fama.comercios += 1;
    fama.ultimoDia = Number(character.world?.day) || 0;
    const stocks = (character.world.market_stock ??= {});
    const stockBien = (stocks[claveIsla] ??= {});
    stockBien[id] = Math.max(-30, Math.min(30, (Number(stockBien[id]) || 0) + (action === "buy" ? -1 : 1)));
    return fama.comercios >= 5 ? ` (los de ${character.location.island} ya te conocen: ${fama.comercios} tratos)` : "";
  };
  const inv = character.inventory;
  const carried = inv.items.length + inv.equipment.length + inv.provisions;
  if (action === "buy" && carried >= cargoCapacity(character.race)) return { ok: false, message: "La capacidad de carga de esta raza está completa." };
  if (action === "buy" && id === "reinforcedHull" && character.race === "fishman" && getMapIslands(character).find((island) => island.name === character.location.island)?.segregated) return { ok: false, message: "El astillero rechaza atender a esta raza en este puerto." };
  if (action === "buy") {
    const taxRate = control?.owner_id && control.owner_id === character.id ? 0 : Math.max(0, Math.min(20, Number(control?.tax_rate) || 0));
    const taxAmount = Math.floor(good.buy * taxRate / 100);
    const total = good.buy + taxAmount;
    if (character.berries < total) return { ok: false, message: `Necesitas ฿${total}, incluido el impuesto portuario.` };
    const tax = localWorld ? assessPortTax(localWorld, island?.id, good.buy, character.id) : { tax: 0 };
    character.berries -= total;
    if (good.kind === "ship") character.ship.reinforced = true;
    else if (good.kind === "water") inv.water = (Number(inv.water) || 0) + 1;
    else if (good.kind === "provision") inv.provisions = (Number(inv.provisions) || 0) + 1; // LA COMIDA EXISTE: el hambre ya es evitable comprando (refs #25)
    else inv[good.kind].push(good.label);
    const teConocen = recordTrade();
    log(character, `Compra ${good.label} por ฿${good.buy}${tax.tax ? ` + ฿${tax.tax} de impuesto` : ""} en ${character.location.island}.${teConocen}`);
    return { ok: true, message: `Compraste ${good.label} por ฿${total}${tax.tax ? ` (impuesto: ฿${tax.tax})` : ""}.` };
  }
  const ref = { kind: good.kind === "equipment" ? "equipment" : "item", name: good.label };
  if (character.whisper.priorityItems.some((item) => item.kind === ref.kind && item.name === ref.name)) {
    return { ok: false, message: "Ese objeto está marcado como prioritario." };
  }
  if (good.kind === "water") {
    if (!(inv.water > 0)) return { ok: false, message: "No hay agua para vender." };
    inv.water -= 1;
  } else if (good.kind === "provision") {
    if (!(Number(inv.provisions) > 0)) return { ok: false, message: "No hay provisiones para vender." };
    inv.provisions -= 1;
  } else {
    const index = inv[good.kind].indexOf(good.label);
    if (index < 0) return { ok: false, message: `No tienes ${good.label} para vender.` };
    inv[good.kind].splice(index, 1);
  }
  const tax = localWorld ? assessPortTax(localWorld, island?.id, good.sell, character.id) : { net: good.sell, tax: 0 };
  const earned = awardBerries(character, tax.net);
  const teConocen = recordTrade();
  log(character, `Vende ${good.label} por ฿${earned} en ${character.location.island}.${teConocen}`);
  return { ok: true, message: `Vendiste ${good.label} por ฿${earned}${tax.tax ? ` (impuesto: ฿${tax.tax})` : ""}.` };
}

// ── ESCALADO RPG DE MAR: el mar crece contigo y por dónde navegas ──
// Los Blues son aguas de aprendizaje; la Grand Line aprieta; el Nuevo Mundo castiga.
const ESCALA_REGION = (region) => {
  const r = String(region || "");
  if (r.includes("Nuevo Mundo")) return 2.2;
  if (r.includes("Calm Belt")) return 1.8;
  if (r.includes("Grand Line")) return 1.5;
  return 1;
};
// botín distinto por enemigo: la Marina carga agua y armas; los piratas, ron y madera;
// el monstruo deja restos que sirven. Todo son bienes existentes del mercado.
const BOTIN_POR_ENEMIGO = {
  "Marina": ["Agua", "Madera", "Arma de puerto"],
  "Barco Pirata": ["Rum", "Madera", "Arma de puerto"],
  "Monstruo Marino": ["Madera", "Agua", "Rum"]
};
const PAGA_POR_ENEMIGO = { "Marina": 1.3, "Barco Pirata": 1.15, "Monstruo Marino": 1.25 };
const XP_POR_ENEMIGO = { "Marina": 22, "Barco Pirata": 18, "Monstruo Marino": 30 };

export function seaEncounter(character, random = Math.random) {
  ensureBlockOneData(character);
  if (character.status === "dead" || random() >= 0.18) return null;
  // El patrón naval (eco político) inclina el mar hacia la Marina.
  const enemy = pickWeightedEnemy(character, random) || ENEMIES[Math.floor(random() * ENEMIES.length)];
  const traits = [...(character.soulCard?.traits?.pros ?? []), ...(character.soulCard?.traits?.cons ?? [])].map((trait) => trait.toLocaleLowerCase("es"));
  const cautious = traits.some((trait) => ["prudente", "cauteloso", "astuto"].includes(trait));
  const bold = traits.some((trait) => ["impulsivo", "agresivo"].includes(trait));
  if (cautious && character.stats.health < character.stats.maxHealth * 0.3) {
    log(character, `[COMBATE] ${character.name} huye de ${enemy}: salud crítica y prudencia.`);
    return { enemy, fled: true };
  }
  const escala = ESCALA_REGION(character.location?.region || character.originSea);
  let enemyHealth = Math.round((20 + character.level * 3) * escala);
  let turn = 0;
  log(character, `[COMBATE] Encuentro en alta mar (${character.location?.region || "aguas conocidas"}): ${enemy}. ${bold ? "Ataque total." : "Maniobras defensivas."}`);
  // EL MAR LEE QUIÉN PELEA (refs #30): clima, casco, Haki, fruta y oficio cambian
  // el resultado real — los stats solos no alcanzan.
  character.haki ??= { survivalEvents: 0, resonance: 0 };
  const armamento = character.haki?.busoshoku === true;
  const observacion = character.haki?.kenbunshoku === true;
  const conquista = character.haki?.haoshoku === true;
  const fruta = character.fruit || null;
  const esMarina = enemy === "Marina";
  // HAKI VS FRUTA (refs #30): los oficiales de la Marina leen y contrarrestan frutas;
  // contra piratas y monstruos la fruta manda. El mismo poder, dos resultados.
  const golpeFruta = fruta ? Math.max(0, Math.round((fruta.bonus ?? 8) * (esMarina ? 0.4 : 1.4))) : 0;
  const cascoFuerte = character.ship?.reinforced === true;
  const conArtillero = character.profession === "Artillero" || (character.crew || []).some((member) => member?.role === "Artillero" || member?.profesion === "Artillero");
  const tormenta = character.travel?.weather === "storm" || character.world?.travel?.weather === "storm";
  if (conquista && enemy === "Barco Pirata" && Number(character.level) >= 25 && random() < 0.32) {
    log(character, `[COMBATE] El Haki de Reyes estalla sobre la cubierta pirata: la tripulación cae inconsciente sin que ${character.name} toque un cañón.`);
    enemyHealth = 0;
  }
  while (enemyHealth > 0 && character.stats.health > 0 && turn < 8) {
    if (cautious && character.stats.health < character.stats.maxHealth * 0.3) {
      log(character, `[COMBATE] ${character.name} huye de ${enemy}: salud crítica y prudencia.`);
      return { enemy, fled: true };
    }
    turn += 1;
    const hit = Math.max(1, Math.round((character.stats.strength + golpeFruta) * (armamento ? 1.08 : 1)) + Math.floor(random() * 6) + (bold ? 5 : 1) + (conArtillero ? 3 : 0));
    enemyHealth = Math.max(0, enemyHealth - hit);
    let damage = 0;
    if (enemyHealth > 0) {
      damage = Math.max(1, Math.round((4 + Math.floor(random() * 7) + (bold ? 3 : 0) + Math.max(0, Math.floor(escala) - 1) - Math.floor(character.stats.agility / 5) - (armamento ? 2 : 0)) * (observacion ? 0.75 : 1) * (cascoFuerte ? 0.85 : 1)) + (tormenta ? 2 : 0));
      character.stats.health = Math.max(0, character.stats.health - damage);
    }
    log(character, `[COMBATE] Turno ${turn}: ${enemy} recibe ${hit}; ${character.name} pierde ${damage} HP.`);
  }
  if (character.stats.health <= 0) {
    // LA MARINA NO SIEMPRE MATA: con cartel sobre ฿100.000 hay un cuarto
    // esperando en el Nivel 4 de la gran prisión submarina
    if (enemy === "Marina" && (Number(character.bounty) || 0) >= 1e5 && random() < 0.6) {
      character.stats.health = Math.max(3, Math.round(character.stats.maxHealth * 0.12));
      const ransom = Math.max(5000, Math.round((Number(character.bounty) || 0) * 0.5));
      character.captured = { island: "Impel Down", ransom, day: character.world.day, intentos: 0 };
      character.location = { island: "Impel Down", atSea: false, region: "Calm Belt", scenePosition: createScenePosition("impel", character.id) };
      character.avatarActivity = "prisoner";
      // EL ESPEJO DEL CAPITÁN: tu captura es noticia — el mundo ve tu cadena
      globalThis.JUEGO?.sim?.encarcelarUsuario?.("Impel Down", ransom);
      log(character, `${character.name} cae ante la Marina y despierta encadenado en el Nivel 4 de Impel Down. Rescate: ฿${ransom}; la fuga, tarde o temprano, se intenta sola.`);
      return { enemy, captured: true };
    }
    log(character, `[COMBATE] ${character.name} cae ante ${enemy}.`);
    return { enemy, dead: true };
  }
  if (enemyHealth > 0) {
    log(character, `[COMBATE] ${enemy} se retira tras ${turn} turnos.`);
    return { enemy, fled: true };
  }
  // EL FILO DE LA MUERTE FORJA (refs #30): sobrevivir al límite alimenta la
  // resonancia de Haki — la causa real de que un veterano despierte (codex).
  if (character.stats.health > 0 && character.stats.health < character.stats.maxHealth * 0.3) {
    character.haki.survivalEvents = (Number(character.haki.survivalEvents) || 0) + 1;
    character.haki.resonance = Math.min(5, (Number(character.haki.resonance) || 0) + 1);
  }
  const conMedico = character.profession === "Médico" || (character.crew || []).some((member) => member?.role === "Médico" || member?.profesion === "Médico");
  if (conMedico && character.stats.health > 0 && character.stats.health < character.stats.maxHealth) {
    // EL MÉDICO MIDE (refs #26): remienda de verdad tras la refriega.
    const cura = Math.min(Math.ceil(character.stats.maxHealth * 0.12), character.stats.maxHealth - character.stats.health);
    character.stats.health += cura;
    log(character, `[COMBATE] El médico a bordo remienda a la tripulación: +${cura} HP tras la refriega.`);
  }
  const tabla = BOTIN_POR_ENEMIGO[enemy] || ["Madera", "Ron", "Arma de puerto"];
  const booty = tabla[Math.floor(random() * tabla.length)];
  if (booty === "Arma de puerto") character.inventory.equipment.push(booty);
  else if (booty === "Agua") character.inventory.water = (Number(character.inventory.water) || 0) + 1;
  else character.inventory.items.push(booty);
  const paga = Math.max(15, Math.round(40 * escala * (PAGA_POR_ENEMIGO[enemy] || 1) * (1 + (Number(character.level) || 1) * 0.08)));
  const berries = awardBerries(character, paga);
  // EL COMBATE ENSEÑA: cada victoria da XP (escalada por enemigo y por mar) —
  // antes solo la arena daba experiencia y el mar era un esfuerzo sin recompensa de nivel.
  const xp = Math.round((XP_POR_ENEMIGO[enemy] || 18) * escala);
  const subio = gainExperience(character, xp);
  const before = character.bounty;
  // LA GUERRA DE LA ERA (refs #31): el dominio del mar toca la caza — en un mar
  // dominado por la Marina las recompensas suben (×1.25); bajo piratería, decaen (×0.85).
  // La era vive en el mundo que PULSA (shared.world) o, en pruebas, en el personal.
  const cazaEra = ajusteDeEra(character.world?.shared?.world || character.world, character.location?.region).caza;
  if (character.faction === "Pirata") character.bounty = Math.max(0, Math.round(before + (enemy === "Marina" ? 5000 : enemy === "Barco Pirata" ? 2000 : -500) * cazaEra));
  // LA VENGANZA SE COBRA (refs #29): derrotar al enemigo del contrato de familia
  // paga la recompensa puesta por la muerte del antecesor — el contrato sobrevive al capitán.
  // EL DEPÓSITO EN LA ISLA (refs #29): y no solo para la familia — quien navegue el
  // mar del depósito y derrote al enemigo cobra igual: la recompensa espera en ese puerto.
  const familia = character.lineage?.family || character.name;
  const marActual = character.location?.region || character.originSea;
  const contrato = (character.world?.contratos_venganza || []).find((entry) => !entry.cobrado && entry.enemigo === enemy && ((entry.lineage === familia || entry.victima === familia) || (entry.mar_deposito && entry.mar_deposito === marActual)));
  if (contrato) {
    contrato.cobrado = true;
    const pagoVenganza = awardBerries(character, contrato.recompensa);
    const porDeposito = !(contrato.lineage === familia || contrato.victima === familia);
    log(character, `[CONTRATO] Venganza cumplida: por ${contrato.victima} (caída: ${contrato.causa}) — ${enemy} derrotado${porDeposito ? ` en el mar de su depósito (${contrato.mar_deposito})` : ""}. +฿${pagoVenganza} de la recompensa depositada en ${contrato.deposito || "un puerto del mar"}.`);
    globalThis.dispatchEvent?.(new CustomEvent("onepiece:systems-toast", { detail: { message: `Venganza cumplida por ${character.name}: +฿${pagoVenganza}.` } }));
  }
  log(character, `[COMBATE] Victoria sobre ${enemy}. Botín: ${booty} y ฿${berries}. +${xp} XP${subio ? " · subís de nivel." : ""}`);
  if (subio) globalThis.dispatchEvent?.(new CustomEvent("onepiece:systems-toast", { detail: { message: `¡${character.name} alcanza el nivel ${character.level}! El mar forja a los suyos.` } }));
  if (character.bounty !== before) {
    const text = `SE BUSCA · ${character.name} · Recompensa: ฿${character.bounty} Berries.`;
    character.world.news.unshift({ type: "bounty", text, day: character.world.day, location: character.location?.atSea ? undefined : character.location?.island, coordinates: character.location?.atSea ? character.mapPosition : undefined });
    character.world.news = character.world.news.slice(0, 60);
    log(character, text);
  }
  return { enemy, won: true, booty, xp };
}
