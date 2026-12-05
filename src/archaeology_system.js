import { getExtension } from "./data_loader.js";
import { decodeGlyphs, encodeGlyphs } from "./language_engine.js";
import { ensureAncientLanguage } from "./ancient_language.js";
import { assessPortTax, isPortBlockaded } from "./geopolitics.js";
import { awardBerries } from "./gm_engine.js";
import { dispatchTypedEvent, EVENT_TYPES } from "./event_dispatcher.js";
import { sabePagina } from "./codex_engine.js";

export const RUBBING_PRICE = 300;
const normalizeText = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const PONEGLYPH_TYPES = Object.freeze({
  blue: { label: "Historia", color: "#3d8cff" },
  red: { label: "Ruta", color: "#e25252" },
  gold: { label: "Tesoro de 800 años", color: "#f4b41a" }
});

function archaeologyState(character) {
  character.archaeology ??= {};
  character.archaeology.rubbings = Array.isArray(character.archaeology.rubbings)
    ? character.archaeology.rubbings
    : [];
  character.archaeology.translations = Array.isArray(character.archaeology.translations)
    ? character.archaeology.translations
    : [];
  return character.archaeology;
}

export function ensureArchaeologyData(character) {
  if (!character) return character;
  archaeologyState(character);
  ensureAncientLanguage(character);
  return character;
}

export function canReadAncient(character) {
  if (!character) return false;
  if (character.race === "threeeye" || /(archaeolog|arqueolog)/i.test(normalizeText(character.profession))) return true;
  return (character.inventory?.items || []).some((item) =>
    /ancient (?:cipher )?(?:tome|primer)|tomo de glifos|tomo antiguo|manual de glifos/i.test(String(item))
  );
}

function log(character, message) {
  character.log ??= [];
  character.log.unshift({ time: new Date().toISOString(), message });
  character.log = character.log.slice(0, 80);
}

export function examinePoneglyph(character, island, poi) {
  if (!character || character.status === "dead" || character.captured ||
      character.location?.atSea || character.location?.island !== island?.name ||
      character.location?.localVenue?.id !== poi?.id || poi?.type !== "poneglyph") return null;
  const state = archaeologyState(character);
  if (state.rubbings.some((rubbing) => rubbing.siteId === poi.id)) return null;
  const lore = getExtension("lore");
  const topic = lore?.poneglyphTopics?.find((entry) => entry.id === poi.lore);
  if (!topic) return null;
  if (!canReadAncient(character)) {
    // EL CABLE PROFUNDO (códice → piedra): sin oficio no se leen glifos, pero si
    // la página del códice está estudiada, RECONOCES el monolito — sabés qué hay
    // delante aunque no puedas descifrarlo. La historia leída se vuelve ojos.
    const reconoce = sabePagina(character, "poneglyphs", topic.id);
    return { inaccessible: true, siteId: poi.id, type: topic.type,
      glyphs: encodeGlyphs(topic.title, poi.id), ...(reconoce ? { reconocido: topic.title } : {}) };
  }
  const rubbing = {
    id: `rubbing-${poi.id}`,
    siteId: poi.id,
    islandId: island.id,
    islandName: island.name,
    title: topic.title,
    type: topic.type || "blue",
    category: PONEGLYPH_TYPES[topic.type]?.label || PONEGLYPH_TYPES.blue.label,
    color: PONEGLYPH_TYPES[topic.type]?.color || PONEGLYPH_TYPES.blue.color,
    glyphs: encodeGlyphs(`${topic.title}: ${topic.summary}`, poi.id),
    createdDay: Number(character.world?.day) || 0,
    sold: false
  };
  state.rubbings.push(rubbing);
  character.inventory ??= { items: [], equipment: [], provisions: 0 };
  character.inventory.items ??= [];
  character.inventory.items.push(`Calco Poneglyph: ${topic.title}`);
  const text = `[ARQUEOLOGÍA] ${character.name} obtiene un calco en ${island.name}.`;
  log(character, text);
  if (canReadAncient(character)) translateRubbing(character, rubbing.id);
  return rubbing;
}

export function translateRubbing(character, rubbingId) {
  if (!character || character.status === "dead" || !canReadAncient(character)) {
    return { ok: false, message: "Se necesita la Tribu de los Tres Ojos, profesión arqueóloga o un tomo de glifos." };
  }
  const state = archaeologyState(character);
  const rubbing = state.rubbings.find((entry) => entry.id === rubbingId && !entry.sold);
  if (!rubbing) return { ok: false, message: "Ese calco no está disponible para su estudio." };
  if (state.translations.some((entry) => entry.siteId === rubbing.siteId)) {
    return { ok: false, message: "Este monolito ya fue descifrado." };
  }
  const decoded = decodeGlyphs(rubbing.glyphs, rubbing.siteId);
  const [, ...parts] = decoded.split(":");
  const summary = parts.join(":").trim();
  const translation = {
    siteId: rubbing.siteId,
    title: rubbing.title,
    type: rubbing.type || "blue",
    islandId: rubbing.islandId,
    islandName: rubbing.islandName,
    text: summary,
    translatedAt: new Date().toISOString()
  };
  // EL CABLE PROFUNDO (códice → traducción): quien llega a la piedra sabiendo
  // (página estudiada o vivida) hace una LECTURA PROFUNDA — queda marcada en la
  // traducción y el conocimiento antiguo sube extra: lo leído guía la mano.
  const topicIdDeep = Object.values(getExtension("lore")?.sites || {}).find((site) => site.poi.id === rubbing.siteId)?.poi.lore;
  const sabia = topicIdDeep ? sabePagina(character, "poneglyphs", topicIdDeep) : false;
  if (sabia) { translation.deep = true; translation.mano2 = (character.codex?.mano2 || []).includes(`poneglyphs:${topicIdDeep}`); }
  state.translations.push(translation);
  rubbing.translated = true;
  const ancient = ensureAncientLanguage(character);
  // el conocimiento se recalcula como fragments×25: la lectura profunda entra
  // como FRAGMENTO propio (lo leído en el códice cuenta como sabiduría vivida)
  if (sabia && !ancient.fragments.some((fragment) => fragment.id === `codice:${topicIdDeep}`)) {
    ancient.fragments.push({ id: `codice:${topicIdDeep}`, clue: rubbing.title + " (códice)", translatedAt: translation.translatedAt });
  }
  if (!ancient.fragments.some((fragment) => fragment.id === `rubbing:${rubbing.siteId}`)) {
    ancient.fragments.push({ id: `rubbing:${rubbing.siteId}`, clue: rubbing.title, translatedAt: translation.translatedAt });
    ancient.knowledge = Math.min(100, ancient.fragments.length * 25);
  }
  const lore = getExtension("lore");
  if (translation.type === "red") {
    const routeFragments = state.translations.filter((entry) => entry.type === "red").length;
    translation.coordinates = lore?.routeCoordinates?.[rubbing.siteId] || null;
    ancient.routeFragments = routeFragments;
    if (routeFragments >= 4 && !ancient.finalCoordinates) {
      ancient.finalCoordinates = lore?.finalCoordinates || null;
      // LA SABIDURÍA ABRE EL MAR: cuatro Piedras de la Ruta leídas por el alma
      // equivalen a los cuatro Cubos Rojos del mundo vivo — la ruta final se abre
      // para todos, y el mar entero lo narra. Antes esta verdad terminaba en un
      // texto en la Tarjeta del Alma: coordenadas que nadie podía pisar.
      const sim = (typeof window !== "undefined" ? window.JUEGO?.sim : globalThis.JUEGO?.sim) || null;
      if (sim?.abrirRutaPorSabiduria) sim.abrirRutaPorSabiduria(character.name);
      log(character, "[RUTA FINAL] Cuatro Piedras de la Ruta leídas: el mar invisible se pliega.");
    }
  } else if (translation.type === "gold") {
    translation.relic = lore?.relicLocations?.[rubbing.siteId] || null;
    if (translation.relic) {
      character.systems ??= {};
      character.systems.treasureMaps ??= [];
      if (!character.systems.treasureMaps.some((map) => map.id === translation.relic.id)) character.systems.treasureMaps.push({ ...translation.relic });
    }
  }
  if (character.systems?.testament) character.systems.testament.ancientLanguage = structuredClone(ancient);
  const message = `[PONEGLYPH / DESCIFRADO] ${rubbing.title}: ${summary}${sabia ? " — lectura profunda: ya la conocías del códice." : ""}`;
  log(character, message);
  dispatchTypedEvent(EVENT_TYPES.poneglyphTranslated, {
    siteId: rubbing.siteId,
    title: rubbing.title,
    captainId: character.id
  });
  return { ok: true, translation, message };
}

export function exploreLocalArchaeology(character, island) {
  const venue = character?.location?.localVenue;
  const poi = island?.pois?.find((entry) => entry.id === venue?.id && entry.type === "poneglyph");
  return poi ? examinePoneglyph(character, island, poi) : null;
}

export function sellPoneglyphRubbing(character, rubbingId, localWorld = character?.world?.shared?.status === "local" ? character.world.shared.world : null) {
  if (!character || character.status === "dead" || character.captured || character.location?.atSea) {
    return { ok: false, message: "Los calcos solo se venden en un puerto." };
  }
  const state = archaeologyState(character);
  const rubbing = state.rubbings.find((entry) => entry.id === rubbingId && !entry.sold);
  if (!rubbing) return { ok: false, message: "Ese calco ya no está disponible." };
  const island = localWorld?.islands_control?.find((entry) => entry.name === character.location.island);
  if (localWorld && isPortBlockaded(localWorld, island?.island_id, character.world?.day, character.id)) {
    return { ok: false, message: "El bloqueo naval impide comerciar en este puerto." };
  }
  const tax = localWorld
    ? assessPortTax(localWorld, island?.island_id, RUBBING_PRICE, character.id)
    : { net: RUBBING_PRICE, tax: 0 };
  rubbing.sold = true;
  const inventoryIndex = character.inventory?.items?.indexOf(`Calco Poneglyph: ${rubbing.title}`) ?? -1;
  if (inventoryIndex >= 0) character.inventory.items.splice(inventoryIndex, 1);
  const earned = awardBerries(character, tax.net);
  const message = `Vendiste el calco «${rubbing.title}» por ฿${earned}${tax.tax ? ` (impuesto: ฿${tax.tax})` : ""}.`;
  log(character, message);
  return { ok: true, earned, tax: tax.tax, message };
}
