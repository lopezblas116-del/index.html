import { GM_CONFIG, STORAGE_KEYS } from "./config.js";
import { dispatchTypedEvent, EVENT_TYPES } from "./event_dispatcher.js";
import { readJSON, writeJSON } from "./storage_adapter.js";
import { movilizarBusterCall } from "./geopolitics.js"; // el GM deja de avisar fantasmas: la flota llega (refs #35)

const MAX_NEWS = 60;
const MAX_LOG = 80;
const MAX_CHAT = 100;
const GM_EVENTS = Object.freeze({
  buster_call: "Alerta local del mar: un Buster Call ha sido avistado en alta mar.",
  rogue_wave: "Una marejada repentina sacude las rutas del Calm Belt.",
  berry_boon: "El Game Master anuncia un hallazgo extraordinario de Berries.",
  berry_multiplier: "El Game Master activa un multiplicador local de Berries por ocho horas de simulación.",
  legendary_sighting: "Varios vigías reportan un barco legendario en el horizonte."
});

function gameMinute(character) {
  return (Number(character.world.day) || 0) * 1440 + (Number(character.world.minuteOfDay) || 0);
}

function recordEvent(character, type, text, source) {
  const event = { id: `gm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, type, text, source, minute: gameMinute(character) };
  character.world.news.unshift({ type: "gm", text, day: character.world.day, location: character.location?.island, gmEvent: type });
  character.world.news = character.world.news.slice(0, MAX_NEWS);
  character.log.unshift({ time: new Date().toISOString(), message: `[GM] ${text}` });
  character.log = character.log.slice(0, MAX_LOG);
  character.world.gm.events.unshift(event);
  character.world.gm.events = character.world.gm.events.slice(0, 30);
  dispatchTypedEvent(EVENT_TYPES.gmEvent, { type, text });
  return event;
}

export function applyGMEvent(character, type, source = "manual") {
  if (!character || character.status === "dead" || !Object.hasOwn(GM_EVENTS, type)) return null;
  character.world ??= { day: 0, minuteOfDay: 0, news: [], pantheon: [] };
  character.world.news ??= [];
  character.log ??= [];
  character.world.gm ??= { lastCheckedHour: -1, lastEventMinute: 0, events: [] };
  if (!Array.isArray(character.world.gm.events)) character.world.gm.events = [];
  let text = GM_EVENTS[type]; // el Buster reescribe el aviso con la flota real (refs #35)
  if (type === "rogue_wave") {
    const now = gameMinute(character);
    character.world.gm.stormUntil = now + 240;
    character.travel ??= {};
    character.travel.weather = "storm";
  } else if (type === "buster_call") {
    // EL BUSTER CALL YA NO ES UN AVISO VACÍO: la flota apunta a una isla real (refs #35)
    const worldLocal = character.world?.shared?.world || null;
    const controladas = worldLocal?.islands_control || [];
    const objetivo = !character.location?.atSea && controladas.find((entry) => entry.name === character.location?.island)
      || controladas[Math.floor(random() * Math.max(1, controladas.length))]
      || null;
    if (objetivo && movilizarBusterCall(worldLocal, objetivo.island_id, Math.max(0, Number(character.world.day) || 0), "una orden del Gobierno Mundial")) {
      text = `ALERTA ROJA: el Gobierno movilizó un Buster Call contra ${objetivo.name}. Tres días de gracia; después, ceniza.`;
    }
  } else if (type === "berry_boon") {
    character.berries = Math.max(0, Number(character.berries) || 0) + 500;
  } else if (type === "berry_multiplier") {
    const now = gameMinute(character);
    character.world.gm.berryMultiplier = {
      value: GM_CONFIG.berryMultiplier,
      expiresAt: now + GM_CONFIG.berryMultiplierDurationMinutes
    };
  }
  return recordEvent(character, type, text, source);
}

export function getBerryMultiplier(character) {
  if (!character?.world) return 1;
  const active = character?.world?.gm?.berryMultiplier;
  return Number(active?.expiresAt) > gameMinute(character) && Number.isFinite(active?.value)
    ? Math.max(1, Math.min(10, active.value))
    : 1;
}

export function awardBerries(character, amount) {
  if (!character) return 0;
  const base = Math.max(0, Number(amount) || 0);
  const reward = Math.round(base * getBerryMultiplier(character));
  character.berries = Math.max(0, Number(character.berries) || 0) + reward;
  return reward;
}

export function scheduleGMEvent(character, type, delayMinutes = 60) {
  if (!character || character.status === "dead" || !Object.hasOwn(GM_EVENTS, type)) {
    return { ok: false, message: "El evento local no es válido para esta partida." };
  }
  const delay = Number(delayMinutes);
  if (!Number.isSafeInteger(delay) || delay < 5 || delay > 10_080) {
    return { ok: false, message: "Programa el evento entre 5 minutos y 7 días de simulación." };
  }
  character.world ??= { day: 0, minuteOfDay: 0, news: [], pantheon: [] };
  character.world.gm ??= { lastCheckedHour: -1, lastEventMinute: 0, events: [] };
  if (!Array.isArray(character.world.gm.scheduled)) character.world.gm.scheduled = [];
  if (character.world.gm.scheduled.length >= GM_CONFIG.maxScheduledEvents) {
    return { ok: false, message: "La agenda local está llena; elimina o espera eventos pendientes." };
  }
  const event = { type, dueAt: gameMinute(character) + delay };
  character.world.gm.scheduled.push(event);
  character.world.gm.scheduled.sort((a, b) => a.dueAt - b.dueAt);
  return { ok: true, event };
}

export function advanceGM(character, random = Math.random) {
  if (!character || character.status === "dead" || character.autonomy?.paused || character.captured) return null;
  character.world ??= { day: 0, minuteOfDay: 0, news: [], pantheon: [] };
  character.world.gm ??= { lastCheckedHour: -1, lastEventMinute: 0, events: [] };
  const state = character.world.gm;
  if (!Array.isArray(state.events)) state.events = [];
  if (!Array.isArray(state.scheduled)) state.scheduled = [];
  const minute = gameMinute(character);
  const scheduledIndex = state.scheduled.findIndex((entry) => entry.dueAt <= minute);
  if (scheduledIndex >= 0) {
    const [scheduled] = state.scheduled.splice(scheduledIndex, 1);
    return applyGMEvent(character, scheduled.type, "scheduled");
  }
  const hour = Math.floor(minute / 60);
  if (hour <= state.lastCheckedHour) return null;
  state.lastCheckedHour = hour;
  if (minute - state.lastEventMinute < GM_CONFIG.eventCooldownMinutes || random() >= GM_CONFIG.eventChancePerHour) return null;
  const choices = character.location?.atSea && character.travel?.climate === "calm-belt"
    ? ["rogue_wave", "legendary_sighting", "buster_call"]
    : ["legendary_sighting", "buster_call", "berry_boon"];
  const event = applyGMEvent(character, choices[Math.floor(random() * choices.length)], "autonomous");
  if (event) state.lastEventMinute = minute;
  return event;
}

export function transmitLocalGMMessage(text, storage) {
  const messageText = String(text ?? "").trim().slice(0, 280);
  if (!messageText) return { ok: false, message: "Escribe un comunicado antes de transmitirlo." };
  const messages = readJSON(STORAGE_KEYS.chat, [], storage);
  const safeMessages = Array.isArray(messages) ? messages.filter((message) =>
    message && typeof message.id === "string" && typeof message.author === "string" && typeof message.text === "string"
  ) : [];
  safeMessages.push({
    id: globalThis.crypto?.randomUUID?.() ?? `gm-chat-${Date.now()}`,
    author: "Game Master · Local",
    text: messageText,
    time: new Date().toISOString()
  });
  if (!writeJSON(STORAGE_KEYS.chat, safeMessages.slice(-MAX_CHAT), storage)) {
    return { ok: false, message: "No se pudo guardar el comunicado local." };
  }
  return { ok: true };
}

export function adjustLocalBounty(character, value) {
  const bounty = Number(value);
  if (!character || character.status === "dead" || !Number.isSafeInteger(bounty) || bounty < 0 || bounty > 1_000_000_000) {
    return { ok: false, message: "La recompensa debe ser un entero entre 0 y 1.000.000.000." };
  }
  character.bounty = bounty;
  character.reputation = Math.max(Number(character.reputation) || 0, bounty);
  const text = bounty
    ? `[GM] La recompensa de ${character.name} se fija en ฿${new Intl.NumberFormat("es-ES").format(bounty)} Berries.`
    : `[GM] Se retira el cartel de ${character.name}.`;
  character.log.unshift({ time: new Date().toISOString(), message: text });
  character.world.news.unshift({ type: "bounty", text, day: character.world.day, location: character.location?.island });
  character.world.news = character.world.news.slice(0, MAX_NEWS);
  character.log = character.log.slice(0, MAX_LOG);
  return { ok: true };
}

export function isLocalGMAvailable(character) {
  return Boolean(character && character.status !== "dead" && character.world?.shared?.status === "local");
}

const PIN_PATTERN = /^\d{4,12}$/;

async function pinDigest(salt, pin, cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.subtle) throw new Error("Este navegador no permite verificar el PIN local.");
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await cryptoProvider.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hasLocalGMPin(storage) {
  const record = readJSON(STORAGE_KEYS.gmPin, null, storage);
  return Boolean(record && typeof record.salt === "string" && typeof record.digest === "string");
}

export async function setLocalGMPin(pin, storage, cryptoProvider = globalThis.crypto) {
  if (!PIN_PATTERN.test(String(pin))) {
    return { ok: false, message: "El PIN debe contener entre 4 y 12 dígitos." };
  }
  try {
    if (!cryptoProvider?.getRandomValues) throw new Error("Este navegador no permite crear un PIN local.");
    const saltBytes = cryptoProvider.getRandomValues(new Uint8Array(16));
    const salt = [...saltBytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const digest = await pinDigest(salt, String(pin), cryptoProvider);
    if (!writeJSON(STORAGE_KEYS.gmPin, { salt, digest }, storage)) {
      return { ok: false, message: "No se pudo guardar el PIN en este navegador." };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "No se pudo crear el PIN local." };
  }
}

export async function verifyLocalGMPin(pin, storage, cryptoProvider = globalThis.crypto) {
  if (!PIN_PATTERN.test(String(pin))) return false;
  const record = readJSON(STORAGE_KEYS.gmPin, null, storage);
  if (!record || typeof record.salt !== "string" || typeof record.digest !== "string") return false;
  try {
    return await pinDigest(record.salt, String(pin), cryptoProvider) === record.digest;
  } catch {
    return false;
  }
}
