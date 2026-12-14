import "./mundo/sonido.js"; // el mundo suena: síntesis propia, cero assets
import {
  SAVE_KEY, PULSE_MS, checkDeath, coliseoFight, confrontFugitive, createCharacter, createHeir,
  desafiarJefeDeIsla, liquidarCaidaJefe, loadGame, resolveAutonomousBranch, resolveBranch, saveGame, setAutonomyPaused, simulateOffline, suggestSail
} from "./game.js";
import {
  closeLegacyModal, closePantheon, HISTORIAS_DADO, initWizard, openPantheon,
  renderGame, resetWizard, showSetup, escenaIzada
} from "./ui/ui.js";
import { initHud, renderHud, setHudVisible } from "./ui/hud.js";
import { definirCartelPersonaje } from "./ui/cartel.js";
import { renderGameStateUI } from "../js/ui.js";
import { sincronizarEstado } from "../js/state.js";
import { generateRandomOrigin, isBiographyValid } from "./character_creation.js";
import { ensureBlockOneData, initBlock1 } from "./block1.js";
import {
  cancelarEncargo, draftTestament, encargoIntentadoHoy, ensureAdvancedSystems, performDockyardAction,
  setClimateZone, suggestNavigation, tavernAction, tablonDelPuerto, sugerirEncargo, ejecutarEncargo
} from "./systems.js";
import { pagarTributo, desoibirTributo, consultarFilosofo } from "./world_government.js";
import { trade } from "./combat_economy.js";
import { createNetwork } from "./network.js";
import { SUPABASE_CONFIG } from "./network-config.js";
import { attackWorldNoble, lootCelestialTribute, resolveCapture, sabotageTyrantPort } from "./politics.js";
import { removeStorage } from "./storage_adapter.js";
import { ensurePoliticalStance } from "./lore_engine.js";
import { instalarEspejo } from "./espejo_capitan.js";
import { claveCofre, marcarCavado, pistaDeOtraIsla } from "./mundo/cofres.js";
import { EVENT_TYPES, onTypedEvent } from "./event_dispatcher.js";
import { grimAsh, grimShow, grimVignette } from "./grim.js"; // la capa sombría: el mar es oscuro, no infantil (refs #33)
import { sendConsciousnessWhisper } from "./chat_engine.js";
import { adjustLocalBounty, applyGMEvent, isLocalGMAvailable, scheduleGMEvent, transmitLocalGMMessage } from "./gm_engine.js";
import { getMapIslands } from "./map.js";
import { claimLocalSovereignty, startNavalBlockade } from "./geopolitics.js";
import { aceptarSoberania, aplicarBusterLocal, beginStarterIslandAdventure, resolveIslandCrisis } from "./narrative_engine.js";
import { CHALUPA_COST } from "./config.js";
import { anunciarLlegada, initUIBinding } from "../js/ui.js";
import { canReadAncient, examinePoneglyph, sellPoneglyphRubbing, translateRubbing } from "./archaeology_system.js";
import { syncCodex } from "./codex_engine.js";
import { emitVfx, initVfx, recompensaFlotante, showDockyardWork, textoRecompensaDe, trackVisualChanges } from "./vfx_engine.js";
import { celebrateAvatar } from "./island_renderer.js";
import { sentirPorPago, lineaHumana } from "./human_state.js";
import { iniciarDuelo, responderDuelo, retirarDuelo } from "./duelo.js";
import { registerCharacter, retirarUser, susurrar, syncCharacter } from "./mundo/fusion.js";
import "./mundo/index.js";

let character = loadGame();
document.documentElement.classList.remove("boot"); // el juego arrancó: adiós pantalla de espera
initVfx();
initUIBinding(); // conecta gameState → pantalla (js/state.js + js/ui.js)
const network = createNetwork();
let sharedState = network.snapshot();
if (character?.world) Object.defineProperty(character.world, "shared", { value: sharedState, writable: true, configurable: true, enumerable: false });
let timerId = null;
let syncTimer = null;
let branchTimer = null;
let scouting = false;
const byId = (id) => document.getElementById(id);
const listen = (element, type, handler, options) => { if (element) element.addEventListener(type, handler, options); };
function paint() {
  if (!character) return;
  ensureBlockOneData(character);
  ensureAdvancedSystems(character);
  ensurePoliticalStance(character); // la marea política existe desde el primer latido (y se persiste)
  const startingIsland = getMapIslands(character).find((island) => island.name === character.location?.island);
  const starterAdventureStarted = beginStarterIslandAdventure(character, startingIsland);
  if (syncCodex(character)) saveGame(character);
  Object.defineProperty(character.world, "shared", { value: sharedState, writable: true, configurable: true, enumerable: false });
  renderGame(character, instalarEspejo);
  renderHud(character);
  definirCartelPersonaje(character); // el cartel siempre sabe de quién es la cara (paint es el hub: restauración incluida)
  // banner de llegada: anuncia cada isla nueva que pisa el avatar (con su bioma)
  const islaActual = character.location?.atSea ? null : (character.location?.island || null);
  if (islaActual && islaActual !== (window.__islaAnunciada || null)) {
    window.__islaAnunciada = islaActual;
    const datos = getMapIslands(character).find((island) => island.name === islaActual);
    if (datos) anunciarLlegada(datos);
    else {
      // el mapa del sim puede no conocer este nombre (isla del mundo fusion): buscarla
      // allí para dar el TEMA real al chip — y nunca un "Isla" pegado al nombre
      const fi = window.D?.ISLA && Object.values(window.D.ISLA).find((x) => x.n === islaActual || "Isla " + x.n === islaActual || (islaActual || "").endsWith(x.n));
      anunciarLlegada(fi ? { name: islaActual, tema: fi.tema, region: fi.reg } : { name: islaActual });
    }
  }
  trackVisualChanges(character);
  if (syncCharacter(character) || starterAdventureStarted) saveGame(character);
  clearTimeout(branchTimer);
  const pending = character.autonomy?.pendingBranch;
  if (pending && !character.autonomy.paused) {
    branchTimer = setTimeout(() => {
      if (character?.autonomy?.pendingBranch === pending && resolveAutonomousBranch(character)) persistRender();
    }, Math.max(0, pending.deadline - Date.now()));
  }
}
function publicSnapshot(c) {
  return { day: c.world?.day || 0, completed: c.mission?.completed || 0, contracts: (c.activeContracts || []).filter((item) => item.status === "completed").length, bounty: c.bounty || 0, berries: c.berries || 0, status: c.status, firstLog: c.log?.[0] };
}
function availableFruitIds() {
  return (sharedState.world?.devil_fruits || []).filter((fruit) => fruit.state === "wild").map((fruit) => fruit.id);
}
function claimPendingFruit(actor) {
  const pending = actor?.pendingFruit;
  if (!pending || actor.status === "dead") return;
  delete actor.pendingFruit;
  network.claimFruit(pending.fruitId, actor.id, pending.position).then((fruit) => {
    if (character !== actor) return;
    if (!fruit) {
      actor.log.unshift({ time: new Date().toISOString(), message: "[BITÁCORA] La fruta ya no estaba disponible; su hallazgo no pudo sellarse." });
    } else if (actor.status === "dead") {
      network.releaseFruit(fruit.id, actor.id);
    } else {
      actor.fruit = { ...fruit, swimming: false };
      actor.log.unshift({ time: new Date().toISOString(), message: `${fruit.name} queda vinculada a ${actor.name}. Ya no puede nadar.` });
    }
    saveGame(actor);
    paint();
  });
}
onTypedEvent(EVENT_TYPES.globalChatMessage, (event) => {
  if (!character || character.status === "dead") return;
  const { message } = event.detail;
  network.publish("global_chat", { text: message.text }, character, message.id);
  persistRender();
});
onTypedEvent(EVENT_TYPES.journalEntry, (event) => {
  if (!character || character.status === "dead") return;
  character.log.unshift({ time: new Date().toISOString(), message: event.detail.message });
  character.log = character.log.slice(0, 80);
  persistRender();
});
onTypedEvent(EVENT_TYPES.newsArticle, (event) => {
  if (!character || character.status === "dead") return;
  character.world.news.unshift(event.detail.article);
  character.world.news = character.world.news.slice(0, 60);
  persistRender();
});
async function scoutFugitive(actor) {
    if (scouting || !actor?.location?.atSea || !actor.mapPosition || actor.status === "dead") return;
    const { x, y } = actor.mapPosition;
    scouting = true;
    try {
      const name = await network.scout(x, y);
      if (!name || character !== actor || actor.status === "dead" || !actor.location?.atSea || actor.mapPosition?.x !== x || actor.mapPosition?.y !== y) return;
      const before = publicSnapshot(actor);
      const result = confrontFugitive(actor, name);
      publishChanges(before, actor);
      if (result?.wins) network.publish("boss_defeated", { boss: name, x, y }, actor);
      persistRender(true);
    } finally { scouting = false; }
}
function publishChanges(before, c, whispered = false) {
  if (!c || !before) return;
  if ((c.world?.day || 0) > before.day) network.advanceCycle(c.world.day);
  const island = c.location?.atSea ? "alta mar" : c.location?.island;
  if ((c.mission?.completed || 0) > before.completed) {
    network.publish("mission", { island, faction: c.faction, level: c.level, crewSize: c.crew?.length || 0 }, c);
  }
  if ((c.activeContracts || []).filter((item) => item.status === "completed").length > before.contracts) {
    network.publish("contract", { island, completed: true }, c);
  }
  const newLogs = [];
  for (const entry of c.log || []) { if (entry === before.firstLog) break; newLogs.push(entry); }
  if (newLogs.some((entry) => /^Victoria/.test(entry.message))) {
    celebrateAvatar(c);
    emitVfx("victory");
  }
  if (newLogs.some((entry) => /^\[COMBATE\] Encuentro|^Victoria|^Derrota contra/.test(entry.message))) {
    network.publish("battle", { island, reward: Math.max(0, (Number(c.berries) || 0) - before.berries) }, c);
  }
  if (c.bounty !== before.bounty || (c.mission?.completed || 0) > before.completed) {
    network.publish("bounty", { captain_id: c.id, bounty: c.bounty }, c);
  }
  if (before.status !== "dead" && c.status === "dead") {
    network.publish("death", { captain_id: c.id, island, maps: c.systems?.treasureMaps || [], notes: c.ancientLanguage?.fragments || [], fruit_id: c.fruit?.id, cause: c.world.pantheon?.[0]?.cause || "desconocida" }, c);
    // el cartel vuelve como epítafio: el mundo imprime tu nombre una última vez
    document.dispatchEvent(new CustomEvent("onepiece:cartel-epitafio", { detail: { causa: c.world?.pantheon?.[0]?.cause || "" } }));
  }
  if (whispered) network.publish("whisper", { island }, c);
}
function scheduleTick() {
  clearTimeout(timerId);
  if (document.hidden || !character || character.status === "dead" || character.autonomy?.paused || character.captured) return;
  timerId = setTimeout(() => {
    if (!character || character.status === "dead" || character.autonomy?.paused || character.captured) return;
    network.batch(() => simulateOffline(character, Date.now(), { before: publicSnapshot, after: publishChanges, interactive: !document.hidden && navigator.onLine, availableFruitIds: availableFruitIds() }));
    if (sharedState.status === "local") network.persistLocalWorld();
    claimPendingFruit(character);
    if (character.location?.atSea) scoutFugitive(character);
    // EL HUMANO EN PANTALLA, POR LATIDO (refs: emociones + ánimo + cansancio + interés):
    // la línea TikTok que la nube del capitán pinta bajo el nombre — cada pulso
    // del mar actualiza el alma visible, no solo los explícitos
    window.ESTADO_HUMANO = lineaHumana(character);
    saveGame(character);
    paint();
    scheduleTick();
  }, Math.max(0, (character.autonomy.lastPulseAt ?? Date.now()) + PULSE_MS - Date.now()));
}
function persistRender(reschedule = false) {
  if (!character) return;
  ensureBlockOneData(character);
  ensureAdvancedSystems(character);
  sincronizarEstado(character); // el chip del capitán y el chrome reflejan el alma viva
  decirPaso1(); // el paso 1 del funnel corre con cada render: nace con el personaje, no con la página
  // EL HUMANO EN PANTALLA (refs: emociones + ánimo + cansancio + interés): la
  // línea TikTok que el mapa pinta bajo el nombre del capitán — una sola línea,
  // siempre visible, el alma se lee en un respiro
  window.ESTADO_HUMANO = lineaHumana(character);
  renderGameStateUI();
  saveGame(character);
  paint();
  if (reschedule) scheduleTick();
}

initWizard();
initHud();
initBlock1({ getCharacter: () => character, onChange: () => persistRender(), onPublicAction: (type, data, actor) => network.publish(type, data, actor) });
network.subscribe((state) => { sharedState = state; if (character) paint(); });
network.sync();
/* refs #36: el alma del jugador no puede depender de una carrera de arranque.
   mundo/main.js dispara `mil-almas:ready` en top-level durante las importaciones —
   este listener se cuelga DESPUÉS: el evento ya se fue. Si además el save viejo
   trae un `user` que ya no resuelve (byId → null), nadie re-registraba jamás y
   Mi Alma / Atlas del Mar le decían al jugador «Tu alma aún no existe» para
   siempre. Ahora: registrar YA si el mundo ya está vivo, en el evento si llega,
   y con un reintento único como red de seguridad. registerCharacter es
   idempotente (mismo _oneLatamId → sync, no crea almas nuevas). */
const registraAlma = () => {
  if (!character || !window.JUEGO?.sim) return;
  registerCharacter(character);
  paint();
};
window.addEventListener("mil-almas:ready", registraAlma);
registraAlma();
setTimeout(registraAlma, 800);
// el espejo de eventos del mundo vivo corre dentro de syncCharacter (paint):
// un segundo listener por tick duplicaba el recorrido del feed
function resumeOffline() {
  if (!character) return;
  const pending = character.autonomy.pendingBranch;
  const result = network.batch(() => simulateOffline(character, Date.now(), { before: publicSnapshot, after: publishChanges, availableFruitIds: availableFruitIds() }));
  if (sharedState.status === "local") network.persistLocalWorld();
  claimPendingFruit(character);
  if (result.ticks || pending !== character.autonomy.pendingBranch) { persistRender(true); if (character.location?.atSea) scoutFugitive(character); }
}
window.addEventListener("online", () => { resumeOffline(); network.sync(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { clearTimeout(timerId); clearTimeout(syncTimer); }
  else { resumeOffline(); scheduleTick(); scheduleNetworkSync(); }
});
function scheduleNetworkSync() {
  clearTimeout(syncTimer);
  if (document.hidden || (!SUPABASE_CONFIG.url && !SUPABASE_CONFIG.publishableKey)) return;
  syncTimer = setTimeout(async () => {
    await network.sync();
    scheduleNetworkSync();
  }, 30000);
}
scheduleNetworkSync();
listen(document, "onepiece:hud-whisper", (event) => {
  if (!character || character.status === "dead") return;
  const before = publicSnapshot(character);
  const text = event.detail?.text || "";
  sendConsciousnessWhisper(character, text);
  susurrar(text);
  publishChanges(before, character, true);
  if (character.location?.atSea) scoutFugitive(character);
  persistRender();
});
if (character) {
  if (character.status !== "dead" && character.autonomy?.paused) {
    setAutonomyPaused(character, false);
    saveGame(character);
  }
  ensureBlockOneData(character);
  const pending = character.autonomy.pendingBranch;
  const offline = network.batch(() => simulateOffline(character, Date.now(), { before: publicSnapshot, after: publishChanges, availableFruitIds: availableFruitIds() }));
  if (sharedState.status === "local") network.persistLocalWorld();
  claimPendingFruit(character);
  if (offline.ticks || pending !== character.autonomy.pendingBranch) saveGame(character);
  paint();
  // el alma visible desde el primer frame: nadie espera 75 segundos para
  // saber quién es su capitán hoy
  window.ESTADO_HUMANO = lineaHumana(character);
  if (character.status !== "dead" && !character.captured) scheduleTick();
} else showSetup();

// PASO 1 DEL ONBOARDING (refs: primeros 60 segundos): el día 0 sin barco, una
// sola frase que arranca el funnel. Vive en persistRender — NO en el boot —
// porque el personaje nace DESPUÉS del arranque (el asistente lo crea a mitad
// de la carga): el boot se pasa de largo y el paso 1 nunca sonaría.
function decirPaso1() {
  if (!character || character._onboardingPaso1) return;
  if (character.ship?.acquired || (Number(character.world?.day) || 0) !== 0) return;
  character._onboardingPaso1 = true;
  saveGame(character);
  setTimeout(() => document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "Paso 1: laburá el muelle. Monedas al toque." } })), 1800);
}

function startQuickAdventure() {
  if (character) return;
  const origin = generateRandomOrigin();
  const names = ["Bruma Roja", "Nácar Libre", "Vela del Alba", "Marea Fiera"];
  const name = names[Math.floor(Math.random() * names.length)];
  const factions = ["Pirata", "Marine", "Aventurero", "Revolucionario"];
  const faction = factions[Math.floor(Math.random() * factions.length)];
  const story = HISTORIAS_DADO[Math.floor(Math.random() * HISTORIAS_DADO.length)];
  character = createCharacter({
    name,
    username: `@capitan${Date.now().toString().slice(-6)}`,
    faction,
    originSea: origin.originSea,
    race: origin.race,
    allowRareRace: origin.allowRareRace,
    starterChallenge: true,
    profession: "Grumete",
    dream: "Libertad",
    alignment: "Libertad",
    story,
    traits: ["Valiente", "Leal"]
  });
  registerCharacter(character);
  escenaIzada(character);
  if (sharedState.status === "local") {
    character.world.day = sharedState.world?.last_cycle_day || 0;
    character.world.year = Math.floor(character.world.day / 365) + 1;
  }
  ensureBlockOneData(character);
  persistRender(true);
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", {
    detail: { message: `La isla está en conflicto: investiga el muelle y decide. Si ayudas, el puerto aportará materiales para tu chalupa (฿${CHALUPA_COST}); también puedes trabajar en el astillero.` }
  }));
}
listen(document, "onepiece:quick-start", startQuickAdventure);

listen(byId("character-form"), "submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  // la historia es opcional: si quedó vacía, el dado del mar cuenta una por vos
  let historia = String(data.get("story") || "").trim();
  if (!historia) historia = HISTORIAS_DADO[Math.floor(Math.random() * HISTORIAS_DADO.length)];
  const traits = [String(data.get("traitPrimary") || ""), String(data.get("traitSecondary") || "")].filter(Boolean);
  if (traits.length !== 2) {
    // nada de window.alert: el wizard devuelve al jugador al anillo con su aviso propio
    document.dispatchEvent(new CustomEvent("onepiece:wizard-goto", { detail: { step: 1 } }));
    return;
  }
  // la bandera del alma viaja con el resto del formulario
  const flag = {
    campo: String(data.get("flagCampo") || "negro"), patron: String(data.get("flagPatron") || "liso"),
    emblema: String(data.get("flagEmblema") || "calavera"), acentoA: String(data.get("flagAcentoA") || "oro"),
    acentoB: String(data.get("flagAcentoB") || "rojo"), tripulacion: String(data.get("flagTripulacion") || "").trim()
  };
  const avatarConfig = {
    skin: String(data.get("skin") || "Clara"), eyes: String(data.get("eyes") || "Marrón"),
    hair: String(data.get("hair") || "Negro"), outfit: String(data.get("outfit") || "chaleco-sol"),
    outfitColor: String(data.get("outfitColor") || ""), accessory: String(data.get("accessory") || "Ninguno"),
    detail: String(data.get("detail") || "Ninguno"), coat: String(data.get("coat") || "Ninguno")
  };
  const randomOrigin = generateRandomOrigin();
  // raza y mar pueden venir del Gacha del Destino (3 monedas); si no, azar puro al zarpar
  const raceGacha = String(data.get("race") || "");
  const seaGacha = String(data.get("originSea") || "");
  const faction = String(data.get("faction") || "Pirata");
  character = createCharacter({ name: String(data.get("name") || "Aventurero"), username: String(data.get("handle") || "@usuario"), faction: faction === "Autonomo" ? "Autonomo" : faction, originSea: seaGacha || randomOrigin.originSea, race: raceGacha || randomOrigin.race, starterChallenge: true, profession: "Grumete", dream: String(data.get("dream") || "Libertad"), alignment: String(data.get("alignment") || "Libertad"), story: historia, traits, appearance: avatarConfig, flag });
  registerCharacter(character);
  // la escena de la primera izada: la bandera sube por el mástil antes del mundo
  escenaIzada(character);
  if (sharedState.status === "local") {
    character.world.day = sharedState.world?.last_cycle_day || 0;
    character.world.year = Math.floor(character.world.day / 365) + 1;
  }
  ensureBlockOneData(character);
  persistRender(true);
});
// ═══ LOS COFRES DEL CAPITÁN: el mapa detecta (llegada caminando), la partida otorga ═══
// Registro idempotente: el mismo cofre jamás paga dos veces, ni recargando la página.
// El botín entra como berries y a veces canta un fragmento de mapa hacia OTRA isla
// con cofres pendientes: la cadena del tesoro que da un rumbo al caminar.
listen(document, "onepiece:cofre-dug", (event) => {
  const d = event.detail || {};
  if (!character || d.isla == null || d.idx == null) return;
  const registro = character.world.cofresDug || (character.world.cofresDug = []);
  if (!marcarCavado(registro, claveCofre(d.isla, d.idx))) return;
  character.berries = (character.berries || 0) + d.berries;
  saveGame(character); // el botín se persiste YA: recargar no roba el hallazgo
  const pista = pistaDeOtraIsla(window.D?.ISLAS || [], registro, d.isla, Math.random);
  const pistaMsg = pista ? ` Un fragmento de mapa canta la ruta hacia ${pista.n}.` : "";
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: `Enterrado en ${d.nombreIsla}: ฿${d.berries}.${pistaMsg}` } }));
});
listen(byId("whisper-form"), "submit", (event) => { event.preventDefault(); if (!character || character.status === "dead") return; const input = byId("whisper-input"); if (!input) return; const text = input.value; const before = publicSnapshot(character); sendConsciousnessWhisper(character, text); susurrar(text); publishChanges(before, character, true); if (character.location?.atSea) scoutFugitive(character); input.value = ""; persistRender(); input.focus(); });
listen(byId("heir-form"), "submit", (event) => { event.preventDefault(); if (!character || character.status !== "dead") return; const heir = createHeir(character, { name: byId("heir-name")?.value.trim() || undefined, username: byId("heir-username")?.value.trim() || undefined }); if (!heir) return; character = heir; registerCharacter(character); ensureBlockOneData(character); event.currentTarget.reset(); closeLegacyModal(); persistRender(true); });
listen(document.querySelector("[data-close-pantheon]"), "click", closePantheon);
listen(document.querySelector("[data-close-legacy]"), "click", closeLegacyModal);
listen(document.querySelector("[data-open-heir]"), "click", () => { const modal = byId("legacy-modal"); if (modal && !modal.open) modal.showModal(); });
function startNewGame() {
  clearTimeout(timerId);
  clearTimeout(branchTimer);
  window.MAPA?.volar?.((window.D?.W || 1600) / 2, (window.D?.H || 800) / 2, 1, 600);
  retirarUser("nueva partida");
  removeStorage(SAVE_KEY);
  character = null;
  byId("character-form")?.reset();
  closeLegacyModal();
  closePantheon();
  setHudVisible(false);
  document.body.classList.remove("mil-cine"); // sin esto, la nueva partida arrancaba sin HUD (inmersión heredada)
  resetWizard();
  showSetup();
}
listen(byId("reset-button"), "click", () => { if (window.confirm("¿Empezar una nueva partida? Se borrará el avatar actual; el mundo local se conservará.")) startNewGame(); });
listen(document, "onepiece:hud-new-game", startNewGame);
listen(document, "onepiece:hud-branch-choice", (event) => {
  if (!character || character.autonomy?.paused || !character.autonomy?.pendingBranch) return;
  const resolved = character.autonomy.pendingBranch.deadline <= Date.now()
    ? resolveAutonomousBranch(character)
    : resolveBranch(character, event.detail?.choice);
  if (!resolved) return;
  persistRender();
});
listen(document, "onepiece:hud-tavern-action", (event) => {
  if (!character || character.status === "dead" || character.location?.atSea) return;
  const result = tavernAction(character, event.detail?.visitorId, event.detail?.action);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-shipyard-action", (event) => {
  if (!character) return;
  const result = performDockyardAction(character, event.detail?.action);
  persistRender();
  if (result.ok && event.detail?.action === "work") showDockyardWork(character, result.message);
  const pago = result.ok ? textoRecompensaDe(result.message) : null;
  if (pago) recompensaFlotante(pago, event.detail?.x, event.detail?.y); // #6: el pago se VE desde el toque
  if (pago) sentirPorPago(character, Number(String(pago).replace(/[^0-9]/g, "")) || 0); // la moneda que entra, la ráfaga que se siente
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
  // EL BEAT DEL ONBOARDING (refs: primeros 60 segundos que enseñan): el paso
  // siguiente llega a los 2.6s — se lee el pago primero, el rumbo después.
  // Y si al llegar ya quedó obsoleto (jugador veloz: barco antes del paso 2),
  // no suena — un tutorial nunca le explica al que ya llegó
  if (result.ok && result.beat) setTimeout(() => {
    const sigueAqui = window.ONE_LATAM?.getCharacter?.();
    if (/tablones/.test(result.beat) && sigueAqui?.ship?.acquired) return;
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.beat } }));
  }, 2600);
});
listen(document, "onepiece:hud-sail-suggest", (event) => {
  if (!character || character.status === "dead") return;
  const target = event.detail?.location;
  if (character.location?.atSea) return;
  const result = suggestSail(character, target);
  if (result.accepted) {
    character.navigationTarget = { ...target, type: "sail" };
    persistRender(true); // el zarpe corre en el próximo latido del mar
    window.MAPA?.volar?.(target.x, target.y, 1.5, 700);
  }
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-local-visit-suggest", (event) => {
  if (!character || character.status === "dead" || character.location?.atSea) return;
  const targetIsland = getMapIslands(character).find((island) =>
    island.id === event.detail?.islandId && island.name === character.location?.island
  );
  const poi = targetIsland?.pois?.find((entry) => entry.id === event.detail?.poiId);
  if (!poi) {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "Ese lugar ya no está disponible en este puerto." } }));
    return;
  }
  character.localSuggestion = poi.id;
  const from = character.location.scenePosition || { x: 320, y: 240 };
  character.location.localTarget = {
    ...poi,
    position: { x: poi.x, y: poi.y },
    from: { ...from },
    progress: 0
  };
  character.location.localVenue = null;
  character.avatarActivity = "walking";
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: `${character.name} va a investigar ${poi.name}. La pista llega al toque.` } }));
});
listen(document, "onepiece:hud-tablon-suggest", (event) => {
  // sugerir, no controlar: el encargo viaja al avatar, el mar decide el resto
  if (!character || character.status === "dead") return;
  const encargo = tablonDelPuerto(character, globalThis.JUEGO?.sim).find((item) => item.id === event.detail?.encargoId);
  if (!encargo || (encargo.id === "sangre" && encargo.presaId !== event.detail?.presaId)) {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "Ese encargo ya no está disponible. Revisá el tablón." } }));
    return;
  }
  const result = sugerirEncargo(character, encargo);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
  document.dispatchEvent(new CustomEvent("onepiece:hud-island-repaint"));
});
listen(document, "onepiece:hud-tablon-take", (event) => {
  const sim = globalThis.JUEGO?.sim;
  const encargo = tablonDelPuerto(character, sim).find((item) => item.id === event.detail?.encargoId);
  const result = !encargo || (encargo.id === "sangre" && encargo.presaId !== event.detail?.presaId)
    ? { ok: false, message: "Ese encargo ya no está disponible. Revisá el tablón." }
    : ejecutarEncargo(character, encargo.id, Math.random, sim);
  if (result.ok) {
    persistRender();
    if (result.exito) recompensaFlotante(`+฿${result.pago}`, event.detail?.x, event.detail?.y);
    document.dispatchEvent(new CustomEvent("onepiece:hud-island-repaint"));
  }
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
  if (result.ok && result.beat) setTimeout(() => {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.beat } }));
  }, 2600);
});
listen(document, "onepiece:hud-tablon-cancel", () => {
  const result = cancelarEncargo(character);
  if (result.ok) persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-tributo-action", (event) => {
  // el desfile celestial: la cortesía o la leyenda, con las consecuencias incluidas
  if (!character || character.status === "dead") return;
  const desfile = character.desfilePendiente;
  if (!desfile) return;
  const result = event.detail?.action === "desoir" ? desoibirTributo(character, desfile) : pagarTributo(character, desfile);
  if (result.ok) delete character.desfilePendiente;
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-filosofo-consult", () => {
  // los Filósofos del Vacío: teoría del siglo perdido y, a veces, un plano
  if (!character || character.status === "dead") return;
  const result = consultarFilosofo(character);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-coliseo-fight", () => {
  if (!character || character.status === "dead") return;
  const result = coliseoFight(character);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
  document.dispatchEvent(new CustomEvent("onepiece:hud-island-repaint"));
});
listen(document, "onepiece:hud-draft-will", () => {
  if (!character || character.status === "dead") return;
  draftTestament(character);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "Testamento redactado y guardado en la bitácora." } }));
});
listen(document, "onepiece:hud-set-climate", (event) => {
  if (!character || character.status === "dead" || !setClimateZone(character, event.detail?.zone)) return;
  persistRender();
});
listen(document, "onepiece:hud-investigate-news", (event) => {
  const location = event.detail?.location;
  if (!character || character.status === "dead" || !Number.isFinite(location?.x) || !Number.isFinite(location?.y)) return;
  character.navigationTarget = { ...location, type: "news" };
  persistRender();
  window.MAPA?.volar?.(location.x, location.y, 1.8, 700);
});
listen(document, "onepiece:hud-redirect", (event) => {
  const location = event.detail?.location;
  if (!character || character.status === "dead") return;
  const result = suggestNavigation(character, location);
  if (result.accepted) character.navigationTarget = { ...location, type: "news" };
  persistRender();
  if (result.accepted) window.MAPA?.volar?.(location.x, location.y, 1.8, 700);
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-trade", (event) => {
  if (!character || character.status === "dead") return;
  const localWorld = sharedState.status === "local" ? sharedState.world : null;
  const result = trade(character, event.detail?.id, event.detail?.action, localWorld);
  const persisted = result.ok && localWorld ? network.persistLocalWorld() : true;
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: persisted ? result.message : `${result.message} No se pudo guardar el mundo local.` } }));
});
listen(document, "onepiece:hud-territory-claim", (event) => {
  if (!character || sharedState.status !== "local") return;
  const result = network.mutateLocalWorld((world) => claimLocalSovereignty(world, character, event.detail?.islandId, Number(event.detail?.taxRate)));
  if (result?.ok) persistRender(true);
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result?.message || "No se pudo guardar el mundo local." } }));
});
listen(document, "onepiece:hud-coliseo-bet", (event) => {
  if (!character || character.status === "dead" || character.location?.atSea) return;
  const fighter = String(event.detail?.fighter || "");
  const rival = String(event.detail?.rival || "el favorito");
  const amount = Math.floor(Number(event.detail?.amount));
  if (!fighter || !Number.isFinite(amount) || amount < 10 || amount > 500 || amount > Number(character.berries)) return;
  character.berries = Number(character.berries) - amount;
  character.coliseo = { last: character.coliseo?.last, resolving: { fighter, rival, amount, deadline: Date.now() + 9000 + Math.floor(Math.random() * 6000) } };
  character.log.unshift({ time: new Date().toISOString(), message: `Coliseo de ${character.location?.island || "puerto"}: apostaste ฿${amount} por ${fighter}. La arena se llena de gritos…` });
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: `Apuesta aceptada: ฿${amount} por ${fighter}` } }));
});
// La campana del coliseo: resuelve apuestas vencidas — también las que quedaron
// colgadas si el jugador cerró la página antes del resultado.
setInterval(() => {
  const resolving = character?.coliseo?.resolving;
  if (!resolving || Date.now() < resolving.deadline) return;
  const { fighter, rival, amount } = resolving;
  if (Math.random() < 0.42) {
    const premio = Math.round(amount * 2.6);
    character.berries = Number(character.berries) + premio;
    character.coliseo.last = `${fighter} ganó la jornada: cobraste ฿${premio}.`;
    character.log.unshift({ time: new Date().toISOString(), message: `Coliseo: ${fighter} levanta la copa. Cobras ฿${premio}.` });
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: `Coliseo: ${fighter} levanta la copa. +฿${premio}` } }));
  } else {
    character.coliseo.last = `${rival} noqueó a ${fighter}: perdiste ฿${amount}.`;
    character.log.unshift({ time: new Date().toISOString(), message: `Coliseo: ${rival} noqueó a ${fighter}. Perdiste ฿${amount}.` });
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: `El Coliseo no perdona: -฿${amount}` } }));
  }
  delete character.coliseo.resolving;
  persistRender();
}, 4000);
listen(document, "onepiece:hud-territory-blockade", (event) => {
  if (!character || sharedState.status !== "local") return;
  const berries = character.berries;
  const result = network.mutateLocalWorld((world) => startNavalBlockade(world, character, event.detail?.islandId, {
    durationDays: Number(event.detail?.durationDays),
    day: Number(world.last_cycle_day ?? character.world.day) || 0
  }));
  if (result?.ok) {
    persistRender(true);
    // EL ESPEJO DEL BLOQUEO: la huella del mapa lee el sim, y el bloqueo vive
    // en el mundo compartido — aquí lo copio con la fecha de vencimiento (en
    // día del sim, que nace en 1; el bloqueo dura lo anunciado y la marca muere sola)
    const sim = window.JUEGO && window.JUEGO.sim;
    const islaBloqueada = result.island;
    if (sim && islaBloqueada) {
      sim._bloqueos = sim._bloqueos || {};
      sim._bloqueos[islaBloqueada.island_id] = { hasta: (Number(islaBloqueada.blockade_until_day) || 0) + 1, por: character.name };
    }
  }
  else if (character.berries !== berries) character.berries = berries;
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result?.message || "No se pudo guardar el mundo local." } }));
});
listen(document, "onepiece:story-crisis-choice", (event) => {
  if (!character || character.status === "dead" || character.location?.atSea) return;
  const result = resolveIslandCrisis(character, event.detail?.choice);
  if (!result.ok) {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
    return;
  }
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-translate-rubbing", (event) => {
  if (!character) return;
  const result = translateRubbing(character, event.detail?.rubbingId);
  if (result.ok) persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-sell-rubbing", (event) => {
  if (!character) return;
  const localWorld = sharedState.status === "local" ? sharedState.world : null;
  const berries = character.berries;
  const log = [...(character.log || [])];
  const inventoryItems = [...(character.inventory?.items || [])];
  const rubbing = character.archaeology?.rubbings?.find((entry) => entry.id === event.detail?.rubbingId);
  const wasSold = rubbing?.sold;
  const result = localWorld
    ? network.mutateLocalWorld((world) => sellPoneglyphRubbing(character, event.detail?.rubbingId, world))
    : sellPoneglyphRubbing(character, event.detail?.rubbingId, null);
  if (result?.ok) persistRender();
  else {
    character.berries = berries;
    character.log = log;
    if (character.inventory) character.inventory.items = inventoryItems;
    if (rubbing) rubbing.sold = wasSold;
  }
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result?.message || "No se pudo vender el calco." } }));
});
listen(document, "onepiece:hud-open-pantheon", openPantheon);
// (el oyente huérfano de "onepiece:hud-network-refresh" murió: nadie lo emitía;
// network.sync() corre de verdad al reconectar y al abrir el estado de red)
listen(document, "onepiece:hud-politics", (event) => {
  if (!character || character.status === "dead") return;
  const action = event.detail?.action;
  const result = action === "tribute" ? lootCelestialTribute(character, sharedState.world)
    : action === "sabotage" ? sabotageTyrantPort(character, sharedState.world)
      : action === "noble" ? attackWorldNoble(character, sharedState.world)
        : resolveCapture(character, action);
  if (result.ok && result.type) {
    network.publish(result.type, { island: result.island, alignment: character.soulCard?.alignment }, character);
    if (action === "noble") network.publish("bounty", { captain_id: character.id, bounty: character.bounty }, character);
  }
  persistRender(true);
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});
listen(document, "onepiece:hud-gm-broadcast", (event) => {
  if (!isLocalGMAvailable(character)) return;
  const result = transmitLocalGMMessage(event.detail?.text);
  if (result.ok) {
    character.log.unshift({ time: new Date().toISOString(), message: "[GM] Comunicado guardado en el Chat local; no se envió al servidor." });
    persistRender();
  }
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.ok ? "Comunicado publicado solo en el Chat local." : result.message } }));
});
listen(document, "onepiece:hud-gm-event", (event) => {
  if (!isLocalGMAvailable(character)) return;
  const result = applyGMEvent(character, event.detail?.type, "manual");
  if (!result) return;
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "Evento GM aplicado a esta partida local." } }));
});
listen(document, "onepiece:hud-gm-schedule", (event) => {
  if (!isLocalGMAvailable(character)) return;
  const result = scheduleGMEvent(character, event.detail?.type, event.detail?.delayMinutes);
  if (result.ok) persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.ok ? "Evento añadido a la agenda local." : result.message } }));
});
listen(document, "onepiece:hud-gm-bounty", (event) => {
  if (!isLocalGMAvailable(character)) return;
  const result = adjustLocalBounty(character, event.detail?.value);
  if (result.ok) persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.ok ? "Recompensa local actualizada." : result.message } }));
});

// Puente con el mundo vivo: el popup de isla dispara 'mil-encuentro' y aquí
// se ejecuta con las reglas reales de politics.js y narrative_engine.js.
window.ONE_LATAM = { getCharacter: () => character, getWorld: () => character?.world?.shared?.world || character?.world || null, getIslands: () => getMapIslands(character) };
listen(document, "mil-encuentro", (event) => {
  if (!character || character.status === "dead") return;
  const { action, choice } = event.detail || {};
  if (action === "story-crisis") {
    document.dispatchEvent(new CustomEvent("onepiece:story-crisis-choice", { detail: { choice } }));
    return;
  }
  const world = character.world?.shared?.world || character.world;
  const before = action === "boss" ? publicSnapshot(character) : null;
  let result = null;
  if (action === "tribute") result = lootCelestialTribute(character, world);
  else if (action === "sabotage") result = sabotageTyrantPort(character, world);
  else if (action === "noble") result = attackWorldNoble(character, world);
  else if (action === "sovereignty") result = aceptarSoberania(character, world); // la bandera que la isla ofrece (refs #28)
  else if (action === "boss") {
    // LA COMPOSICIÓN DEL DUELO (capitán: «arriesguense con los jefes»): la
    // táctica del arquitecto es CÓMO entrás a la guarida (sigilo, defensiva,
    // pelear) y el duelo por fases es LA PELEA misma — el sigilo sorprende al
    // jefe, la defensiva blinda el cuerpo, y la victoria liquida igual por
    // liquidarCaidaJefe. El mundo local guarda el resultado; el compartido
    // aún no (gate del arquitecto, se respeta).
    if (sharedState.status !== "local") {
      result = { ok: false, message: "Los duelos de guarida solo están disponibles en el mundo local; la versión compartida aún no puede guardar el resultado." };
    } else {
      const isla = getMapIslands(character).find((entry) => entry.name === character.location?.island);
      const jefe = world?.bosses?.find((entry) => entry.island_id === isla?.id && entry.status === "active");
      const inicio = jefe
        ? iniciarDuelo(character, jefe, Math.random, isla?.id, choice || "fight")
        : { ok: false, message: "Sin jefe en pie en esta isla." };
      if (inicio.ok) {
        persistRender();
        document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: inicio.message } }));
        document.dispatchEvent(new CustomEvent("onepiece:hud-abrir", { detail: { panel: "duelo" } }));
      } else {
        result = inicio; // el candado del duelo viaja al toast de siempre
      }
    }
  }
  if (result) {
    if (action === "boss" && result.ok) publishChanges(before, character);
    persistRender(action === "boss");
    const persisted = action !== "boss" || !result.ok || network.persistLocalWorld();
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: persisted ? result.message : `${result.message} No se pudo guardar el mundo local.` } }));
    if (action === "boss" && result.ok) document.dispatchEvent(new CustomEvent("onepiece:hud-island-repaint"));
  }
});

listen(document, "onepiece:hud-duelo-responder", (event) => {
  // leer y responder: cada postura vive sus consecuencias — el panel re-renderiza
  // solo (la firma del HUD vigila turno y vida del jefe); el final cierra y celebra
  if (!character || character.status === "dead" || !character.dueloEnCurso) return;
  if (sharedState.status !== "local") {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: "El duelo solo puede resolverse en el mundo local." } }));
    return;
  }
  const world = character.world?.shared?.world || character.world;
  const dueloPrevio = character.dueloEnCurso; // el duelo muere al responder: su isla viaja con él
  const before = publicSnapshot(character);
  const result = responderDuelo(character, event.detail?.accion);
  let message = result.message;
  let worldChanged = false;
  if (result.ok && result.resultado === "victoria") {
    const islas = getMapIslands(character);
    const isla = dueloPrevio.islaId ? islas.find((entry) => entry.id === dueloPrevio.islaId) : islas.find((entry) => entry.name === character.location?.island);
    const jefe = world?.bosses?.find((entry) => entry.island_id === isla?.id && entry.name === dueloPrevio.jefe && entry.status === "active");
    if (jefe && isla) {
      const { earned, haki } = liquidarCaidaJefe(character, world, jefe, isla, { arriesgado: Boolean(result.apuestaGanada) });
      recompensaFlotante(`+฿${earned}`);
      sentirPorPago(character, earned);
      if (haki && /Despierta/.test(haki)) {
        // EL CIELO SE RAJA OTRA VEZ: el despertar es EL momento — se anuncia
        // (mi intento compuesto con la integración al red del arquitecto)
        document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: haki.trim() } }));
      }
      worldChanged = true;
    } else message = "El jefe del duelo ya no está disponible; no se ha entregado recompensa.";
  }
  if (result.ok && result.resultado) {
    publishChanges(before, character);
    network.publish("battle", { island: character.location?.island, reward: Math.max(0, character.berries - before.berries) }, character);
  }
  persistRender(Boolean(result.resultado));
  if (worldChanged && !network.persistLocalWorld()) message += " No se pudo guardar el mundo local.";
  if (!result.ok || result.resultado) {
    document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message } }));
  }
  if (result.ok && result.resultado === "victoria") {
    document.dispatchEvent(new CustomEvent("onepiece:force-close-modal"));
    document.dispatchEvent(new CustomEvent("onepiece:hud-island-repaint"));
  } else if (result.ok && result.resultado === "derrota") {
    document.dispatchEvent(new CustomEvent("onepiece:force-close-modal"));
  }
});
listen(document, "onepiece:hud-duelo-retirar", () => {
  if (!character) return;
  const result = retirarDuelo(character);
  persistRender();
  document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: result.message } }));
});

// EL MUNDO OSCURECE (refs #33/#35): el Buster Call tiene cara, peso y ceniza —
// y el que estaba en el puerto paga con el cuerpo.
onTypedEvent(EVENT_TYPES.busterCallStarted, (event) => {
  if (!character) return;
  const fase = event.detail?.fase;
  grimShow(event.detail);
  grimAsh(fase === "aviso" || fase === "flota" || fase === "bombardeo"); // la ceniza cae mientras el mundo arde
  const local = aplicarBusterLocal(character, event.detail);
  if (local?.muerte) checkDeath(character, local.muerte);
  persistRender();
});
grimVignette(true); // viñeta + grano: el tono sombrío es permanente (refs #33)

// puente para el pop de isla del mundo vivo: el monolito se examina con la voz del juego
window.__ARQUEOLOGIA__ = { examinePoneglyph, canReadAncient };
// puente para el lugar "Tablón de encargos" del pop de isla: los encargos del día
// los calcula el motor raíz (semilla por isla+día) y el pop los muestra por capas
window.__TABLON__ = { encargos: tablonDelPuerto, intentado: encargoIntentadoHoy };
