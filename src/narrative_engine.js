import { CHALUPA_COST } from "./config.js";
import { claimLocalSovereignty } from "./geopolitics.js"; // la bandera que la isla ofrece se reclama con las reglas reales (refs #28)

const MAX_CHRONICLE_EVENTS = 120;
const MAX_WORLD_NEWS = 60;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const CRISIS_TEMPLATES = [
  {
    id: "missing-supplies",
    title: "Los suministros del puerto",
    opening: (first, second) => `${first} reúne a los vecinos para repartir las provisiones que quedan; ${second} quiere reservarlas para quienes puedan pagar.`
  },
  {
    id: "dockside-dispute",
    title: "Disputa en el muelle",
    opening: (first, second) => `${first} acusa a ${second} de cerrar el muelle a los pescadores locales. La discusión empieza a dividir al puerto.`
  },
  {
    id: "missing-cargo",
    title: "Un cargamento desaparecido",
    opening: (first, second) => `${first} busca un cargamento perdido y señala a ${second}, que insiste en que alguien más lo tomó.`
  }
];
const CHOICES = Object.freeze({
  help: { trust: 14, tension: -12, first: 18, second: 4, title: "ayudó a la comunidad" },
  mediate: { trust: 8, tension: -9, first: 8, second: 8, title: "negoció una tregua" },
  ignore: { trust: -8, tension: 12, first: -5, second: -12, title: "dejó que el conflicto siguiera" }
});

export function ensureNarrativeState(character) {
  if (!character?.world) return null;
  character.world.story ??= {};
  const story = character.world.story;
  story.version = 1;
  story.events ??= [];
  story.relationships ??= {};
  story.islands ??= {};
  story.attemptedCrisisDays ??= {};
  story.activeCrisis ??= null;
  story.arcs ??= {}; // ARCO LARGO: la historia de cada isla vive por latidos (refs #28)
  story.coolDown ??= {}; // el duelo y la fiesta de un desenlace: el ciclo respira
  return story;
}

function recordStoryEvent(character, event) {
  const story = ensureNarrativeState(character);
  if (!story || story.events.some((existing) => existing.id === event.id)) return false;
  story.events.push(event);
  story.events = story.events.slice(-MAX_CHRONICLE_EVENTS);
  character.world.news ??= [];
  character.world.news.unshift({
    type: "narrative",
    title: event.title,
    text: event.text,
    location: event.location,
    day: event.day,
    minuteOfDay: event.minuteOfDay,
    actor: event.actor,
    causeId: event.causeId
  });
  character.world.news = character.world.news.slice(0, MAX_WORLD_NEWS);
  character.log ??= [];
  character.log.unshift({ time: new Date().toISOString(), message: `[BITÁCORA] ${event.text}` });
  character.log = character.log.slice(0, 80);
  return true;
}

function pick(items, random) {
  return items[Math.floor(clamp(Number(random()) || 0, 0, 0.999999) * items.length)];
}

export function beginIslandCrisis(character, island, random = Math.random) {
  if (!character || character.status === "dead" || character.location?.atSea ||
      character.location?.island !== island?.name || !island?.id) return null;
  const story = ensureNarrativeState(character);
  if (!story || story.activeCrisis) return null;
  const day = Math.max(0, Number(character.world.day) || 0);
  if (story.attemptedCrisisDays[island.id] === day) return null;
  story.attemptedCrisisDays[island.id] = day;
  // EL CICLO DEL ARCO: cerrado el desenlace, la isla respira antes de volver a tener historia (refs #28)
  const arcoViejo = story.arcs[island.id];
  if (arcoViejo && (arcoViejo.estado === "forjado" || arcoViejo.estado === "caída")) {
    if (day < (Number(story.coolDown[island.id]) || 0)) return null;
    delete story.arcs[island.id];
  }
  const islandState = story.islands[island.id] || { trust: 50, tension: 50 };
  const crisisChance = clamp(0.45 + (islandState.tension - 50) * 0.004 - (islandState.trust - 50) * 0.002, 0.1, 0.8);
  if (Number(random()) >= crisisChance) return null;

  const template = pick(CRISIS_TEMPLATES, random);
  const residents = island.npcs?.map((npc) => npc.name).filter(Boolean) || [];
  const first = residents[0] || `Vecinos de ${island.name}`;
  const second = residents.find((name) => name !== first) || `Gremio del puerto`;
  // EL LATIDO QUE LLEGÓ SOLO: un arco sembrado a distancia despierta al pisar la isla (refs #28)
  const arcoLocal = story.arcs[island.id];
  let title = template.title;
  let opening = template.opening(first, second);
  let participants = [first, second];
  let templateId = template.id;
  if (arcoLocal?.estado === "abierta" && arcoLocal.pending) {
    templateId = arcoLocal.pending.templateId;
    title = arcoLocal.pending.title;
    opening = arcoLocal.pending.opening;
    participants = arcoLocal.pending.participants;
    arcoLocal.pending = null;
  }
  const id = `crisis:${island.id}:${day}`;
  const crisis = {
    id,
    islandId: island.id,
    location: island.name,
    template: templateId,
    title,
    participants,
    opening,
    startedDay: day,
    status: "active"
  };
  story.activeCrisis = crisis;
  // EL ARCO QUEDA EN EL MUNDO: el pleito es de los vecinos, no de la visita (refs #28)
  const arco = arcoLocal && arcoLocal.estado === "abierta" ? arcoLocal : (story.arcs[island.id] = { id: `arco:${island.id}`, islandId: island.id, estado: "abierta", openedDay: day, beat: 1, ignored: 0, helped: 0, nextBeatDay: day + 4 });
  arco.cast = participants;
  arco.islandName = island.name;
  // CEREBRO-TIKTOK: el feed da el título-pleito, no la apertura entera —
  // la apertura completa se lee cuando tocás la crisis y decidís.
  recordStoryEvent(character, {
    id: `${id}:started`,
    type: "crisis-started",
    title: crisis.title,
    text: `${character.name} llegó en medio del pleito: ${crisis.title}`,
    actor: first,
    participants: [...crisis.participants],
    location: island.name,
    day,
    minuteOfDay: Number(character.world.minuteOfDay) || 0,
    causeId: null
  });
  return crisis;
}

export function beginStarterIslandAdventure(character, island) {
  if (!character?.starterChallenge || character.status === "dead" || character.location?.atSea ||
      character.location?.routeIndex !== 0 || character.location?.island !== island?.name || !island?.id) return false;
  const story = ensureNarrativeState(character);
  if (!story || story.starterAdventure) return false;
  const crisis = beginIslandCrisis(character, island, () => 0);
  if (!crisis) return false;
  crisis.starterAdventure = true;
  const cluePoi = island.pois?.find((poi) => poi.type === "dock") || island.pois?.[0];
  story.starterAdventure = {
    crisisId: crisis.id,
    islandId: island.id,
    status: "investigating",
    cluePoiId: cluePoi?.id || null,
    visitedPoiIds: []
  };
  return true;
}

export function recordStarterClueVisit(character, island, poi) {
  const story = ensureNarrativeState(character);
  const adventure = story?.starterAdventure;
  const crisis = story?.activeCrisis;
  const cluePoiId = adventure?.cluePoiId ||
    island?.pois?.find((entry) => entry.type === "dock")?.id ||
    island?.pois?.[0]?.id;
  if (adventure?.status !== "investigating" || adventure.crisisId !== crisis?.id ||
      adventure.islandId !== island?.id || !poi?.id || character.location?.localVenue?.id !== poi.id ||
      poi.id !== cluePoiId || adventure.visitedPoiIds.includes(poi.id)) return false;

  adventure.cluePoiId = cluePoiId;
  adventure.visitedPoiIds.push(poi.id);
  adventure.status = "decision-ready";
  recordStoryEvent(character, {
    id: `${crisis.id}:clue:${poi.id}`,
    type: "crisis-clue",
    title: "El manifiesto de provisiones",
    text: `${character.name} revisó ${poi.name}: el manifiesto confirma que quedan provisiones para las familias del puerto.`,
    actor: character.name,
    location: island.name,
    day: Math.max(0, Number(character.world.day) || 0),
    minuteOfDay: Number(character.world.minuteOfDay) || 0,
    causeId: `${crisis.id}:started`
  });
  return true;
}

export function activeIslandCrisis(character, islandId) {
  const crisis = ensureNarrativeState(character)?.activeCrisis;
  return crisis?.status === "active" && crisis.islandId === islandId ? crisis : null;
}

export function resolveIslandCrisis(character, choice, { source = "jugador" } = {}) {
  const story = ensureNarrativeState(character);
  const crisis = story?.activeCrisis;
  const outcome = CHOICES[choice];
  if (!crisis || crisis.status !== "active" || !outcome || character.status === "dead") {
    return { ok: false, message: "Ese conflicto ya no está disponible." };
  }
  if (character.captured || character.location?.atSea || character.location?.island !== crisis.location) {
    return { ok: false, message: `Para intervenir debes estar libre en ${crisis.location}.` };
  }
  const adventure = story.starterAdventure;
  const isStarterAdventure = adventure?.crisisId === crisis.id;
  if (isStarterAdventure && adventure.status !== "decision-ready") {
    return { ok: false, message: "Primero visita un lugar de la isla para encontrar una pista." };
  }

  const [first, second] = crisis.participants;
  const relationships = story.relationships;
  for (const [name, change] of [[first, outcome.first], [second, outcome.second]]) {
    const current = relationships[name] || { score: 0, allies: 0, rivalries: 0 };
    current.score = clamp((Number(current.score) || 0) + change, -100, 100);
    if (current.score >= 20) current.allies = Math.max(1, Number(current.allies) || 0);
    if (current.score <= -20) current.rivalries = Math.max(1, Number(current.rivalries) || 0);
    relationships[name] = current;
  }

  const islandState = story.islands[crisis.islandId] || { trust: 50, tension: 50 };
  islandState.trust = clamp((Number(islandState.trust) || 0) + outcome.trust, 0, 100);
  islandState.tension = clamp((Number(islandState.tension) || 0) + outcome.tension, 0, 100);
  islandState.lastEventId = `${crisis.id}:resolved`;
  story.islands[crisis.islandId] = islandState;
  crisis.status = "resolved";
  crisis.choice = choice;
  crisis.resolvedDay = Math.max(0, Number(character.world.day) || 0);
  let rewardText = "";
  if (isStarterAdventure) {
    adventure.status = "complete";
    adventure.choice = choice;
    if (choice === "ignore") {
      rewardText = " El puerto no aporta materiales: puedes trabajar y recuperar madera en el astillero para construir tu chalupa.";
    } else {
      character.inventory ??= { provisions: 0, equipment: [], items: [] };
      character.inventory.timber = Math.max(0, Number(character.inventory.timber) || 0) + 3;
      const berryReward = Math.max(20, CHALUPA_COST - Math.max(0, Number(character.berries) || 0));
      character.berries = Math.max(0, Number(character.berries) || 0) + berryReward;
      rewardText = ` En agradecimiento, el puerto aporta 3 tablones y ฿${berryReward}; ya tienes materiales y fondos para construir una chalupa en el astillero.`;
    }
  }

  const event = {
    id: `${crisis.id}:resolved`,
    type: "crisis-resolved",
    title: crisis.title,
    text: `${character.name} ${outcome.title} en ${crisis.location}. Vínculo con ${first}: ${relationships[first].score}/100; con ${second}: ${relationships[second].score}/100. La confianza del puerto queda en ${islandState.trust}/100 y la tensión en ${islandState.tension}/100.${rewardText}`,
    actor: character.name,
    participants: [...crisis.participants],
    location: crisis.location,
    day: crisis.resolvedDay,
    minuteOfDay: Number(character.world.minuteOfDay) || 0,
    choice,
    causeId: `${crisis.id}:started`,
    source
  };
  recordStoryEvent(character, event);
  story.activeCrisis = null;
  // EL ARCO SIGUE: una decisión mueve el latido, no cierra la historia (refs #28)
  let desenlaceTxt = "";
  const arco = story.arcs?.[crisis.islandId];
  if (arco) {
    const controlLocal = character.world?.shared?.world?.islands_control?.find((entry) => entry.island_id === crisis.islandId) || null;
    if (choice === "ignore") {
      arco.ignored = (Number(arco.ignored) || 0) + 1;
      if (controlLocal) controlLocal.chaos = clamp((Number(controlLocal.chaos) || 0) + 6, 0, 100);
      if (arco.ignored >= 2) {
        desenlaceTxt = cerrarArco(character, story, crisis.islandId, arco, "caída", controlLocal);
      } else {
        arco.beat = (Number(arco.beat) || 1) + 1;
        arco.nextBeatDay = crisis.resolvedDay + 3 + arco.beat * 2;
        desenlaceTxt = `La historia de ${crisis.location} sigue abierta: parte ${arco.beat}.`;
      }
    } else {
      arco.helped = (Number(arco.helped) || 0) + 1;
      if ((Number(arco.beat) || 1) >= 3 || ((Number(arco.beat) || 1) >= 2 && (Number(islandState.trust) || 0) >= 75)) {
        islandState.arcsForjados = (Number(islandState.arcsForjados) || 0) + 1;
        if (islandState.arcsForjados >= 2 && !islandState.ofertaSoberania) islandState.ofertaSoberania = { day: crisis.resolvedDay, taxRate: 5 };
        desenlaceTxt = cerrarArco(character, story, crisis.islandId, arco, "forjado", controlLocal);
      } else {
        arco.beat = (Number(arco.beat) || 1) + 1;
        arco.nextBeatDay = crisis.resolvedDay + 4 + arco.beat;
        desenlaceTxt = `La historia de ${crisis.location} sigue abierta: parte ${arco.beat}, y el pueblo ya sabe que ${character.name} respondió.`;
      }
    }
  }
  return { ok: true, event, message: `${event.text}${desenlaceTxt ? ` ${desenlaceTxt}` : ""}` };
}

// ── EL ARCO LARGO (refs #28): la historia de una isla no cabe en una visita ──
// La ausencia EMPEORA el pleito (nadie decide por vos), los latidos llegan
// solos con rumor de lejos, y tras el desenlace el ciclo vuelve a sembrar.
export function advanceIslandStory(character, random = Math.random) {
  const story = ensureNarrativeState(character);
  if (!story) return null;
  const day = Math.max(0, Number(character.world?.day) || 0);
  const crisis = story.activeCrisis;
  if (crisis && crisis.status === "active" && day > crisis.startedDay) {
    if (story.starterAdventure?.crisisId === crisis.id) return null;
    if (crisis.lastEscalationDay === day) return null;
    crisis.lastEscalationDay = day;
    const arco = story.arcs?.[crisis.islandId] || null;
    const controlLocal = character.world?.shared?.world?.islands_control?.find((entry) => entry.island_id === crisis.islandId) || null;
    if (arco) {
      arco.ignored = (Number(arco.ignored) || 0) + 1;
      const islandState = story.islands[crisis.islandId] || (story.islands[crisis.islandId] = { trust: 50, tension: 50 });
      islandState.tension = clamp((Number(islandState.tension) || 0) + 8, 0, 100);
      if (controlLocal) controlLocal.chaos = clamp((Number(controlLocal.chaos) || 0) + 3, 0, 100);
      if (arco.ignored >= 2) {
        cerrarArco(character, story, crisis.islandId, arco, "caída", controlLocal);
        story.activeCrisis = null;
        return { ok: true, escalated: true, fallen: true };
      }
      recordStoryEvent(character, {
        id: `${crisis.id}:escalated-${day}`,
        type: "arc-escalated",
        title: crisis.title,
        text: `El pleito en ${crisis.location} empeora con la ausencia de ${character.name}: la tensión sube a ${islandState.tension}/100.`,
        actor: character.name,
        participants: [...(crisis.participants || [])],
        location: crisis.location,
        day,
        minuteOfDay: Number(character.world.minuteOfDay) || 0,
        source: "mundo"
      });
      return { ok: true, escalated: true };
    }
  }
  let sembrados = 0;
  for (const [islandId, arco] of Object.entries(story.arcs || {})) {
    if (sembrados >= 2) break;
    if (arco.estado === "abierta" && !arco.pending && !story.activeCrisis && day >= (Number(arco.nextBeatDay) || 0)) {
      sembrarLatido(character, story, islandId, arco, day);
      sembrados++;
    } else if ((arco.estado === "forjado" || arco.estado === "caída") && day >= (Number(story.coolDown[islandId]) || 0) && sembrados < 2 && Number(random()) < 0.35) {
      // EL CICLO SE REPITE: vivido el desenlace, la isla vuelve a tener historia
      const nueva = { id: `arco:${islandId}:${day}`, islandId, estado: "abierta", openedDay: day, beat: 1, ignored: 0, helped: 0, nextBeatDay: day + 2, cast: arco.cast || [], islandName: arco.islandName };
      story.arcs[islandId] = nueva;
      sembrarLatido(character, story, islandId, nueva, day);
      sembrados++;
    }
  }
  return sembrados ? { ok: true, seeded: sembrados } : null;
}

function sembrarLatido(character, story, islandId, arco, day) {
  const template = pick(CRISIS_TEMPLATES, Math.random);
  const cast = arco.cast && arco.cast.length ? arco.cast : [`Vecinos de ${arco.islandName || "la isla"}`, "Gremio del puerto"];
  arco.pending = { templateId: template.id, title: template.title, opening: template.opening(cast[0], cast[1]), participants: cast };
  recordStoryEvent(character, {
    id: `arco-rumor:${islandId}:${day}`,
    type: "arc-rumor",
    title: template.title,
    text: `Llegan rumores desde ${arco.islandName || "una isla lejana"}: ${template.title.toLowerCase()} — parte ${arco.beat} de la historia.`,
    actor: cast[0],
    participants: [...cast],
    location: arco.islandName,
    day,
    minuteOfDay: Number(character.world.minuteOfDay) || 0,
    source: "mundo"
  });
  return arco.pending;
}

function cerrarArco(character, story, islandId, arco, desenlace, controlLocal) {
  arco.estado = desenlace;
  arco.closedDay = Math.max(0, Number(character.world?.day) || 0);
  story.coolDown[islandId] = arco.closedDay + 10; // el ciclo respira: diez días de consecuencia viva
  const cast = arco.cast || [];
  if (desenlace === "caída") {
    if (controlLocal) {
      controlLocal.chaos = clamp((Number(controlLocal.chaos) || 0) + 25, 0, 100);
      controlLocal.defense_level = Math.max(0, (Number(controlLocal.defense_level) || 0) - 1);
      controlLocal.owner_id = null;
      controlLocal.owner_name = "Los explotadores locales";
      controlLocal.faction = "Tiranos locales";
      controlLocal.tax_rate = Math.max(Number(controlLocal.tax_rate) || 0, 15); // el puerto empieza a sangrar
    }
    recordStoryEvent(character, {
      id: `arco-caida:${islandId}:${arco.closedDay}`,
      type: "arc-fallen",
      title: arco.islandName ? `La caída de ${arco.islandName}` : "Un arco se cierra mal",
      text: `${arco.islandName || "La isla"} cayó: nadie sostuvo el pleito y los explotadores locales tomaron el puerto. El impuesto ahora se paga con hambre.`,
      actor: cast[0] || "El puerto",
      participants: [...cast],
      location: arco.islandName,
      day: arco.closedDay,
      minuteOfDay: Number(character.world.minuteOfDay) || 0,
      source: "mundo"
    });
    return `${arco.islandName || "La isla"} cayó: los explotadores tomaron el puerto.`;
  }
  const ofertado = story.islands?.[islandId]?.ofertaSoberania;
  recordStoryEvent(character, {
    id: `arco-forjado:${islandId}:${arco.closedDay}`,
    type: "arc-forjado",
    title: arco.islandName ? `Historia forjada en ${arco.islandName}` : "Un arco cierra en alto",
    text: `${arco.islandName || "La isla"} cierra su historia con la bandera en alto${ofertado ? "; el puerto busca un capitán a quien entregarle su bandera" : ""}.`,
    actor: cast[0] || "El pueblo",
    participants: [...cast],
    location: arco.islandName,
    day: arco.closedDay,
    minuteOfDay: Number(character.world.minuteOfDay) || 0,
    source: "mundo"
  });
  return `${arco.islandName || "La isla"} cierra su historia con la bandera en alto${ofertado ? " y busca capitán para su bandera" : ""}.`;
}

// ── EL PRECIO LOCAL DEL BUSTER (refs #35): los arcos mueren sin final y el que no zarpó, arde ──
export function aplicarBusterLocal(character, detail) {
  const story = ensureNarrativeState(character);
  if (!story) return null;
  const { islandId, islandName, fase } = detail || {};
  if (!islandId || !islandName) return null;
  const day = Math.max(0, Number(character.world?.day) || 0);
  const arco = story.arcs?.[islandId];
  if (arco && arco.estado === "abierta" && (fase === "flota" || fase === "bombardeo")) {
    arco.estado = "caída";
    arco.closedDay = day;
    story.coolDown[islandId] = day + 30; // la ceniza tarda en volver a tener historia
    const cast = arco.cast || [];
    recordStoryEvent(character, {
      id: `buster-arco:${islandId}:${day}`,
      type: "arc-fallen",
      title: `El Buster Call borró ${islandName}`,
      text: `La historia de ${islandName} terminó sin final: los cruceros llegaron y ${cast[0] || "los vecinos"} ya no están. Nadie contará cómo terminaba.`,
      actor: "Buster Call",
      participants: [...cast],
      location: islandName,
      day,
      minuteOfDay: Number(character.world.minuteOfDay) || 0,
      source: "mundo"
    });
  }
  if (fase === "bombardeo" && character.status !== "dead" && character.location?.island === islandName) {
    // EL QUE NO ZARPÓ, SE QUEMÓ: el fuego cobra con el cuerpo
    const precio = Math.max(8, Math.round((Number(character.stats?.health) || 0) * 0.65));
    character.stats ??= { health: 10, maxHealth: 10 };
    character.stats.health = Math.max(0, (Number(character.stats.health) || 0) - precio);
    recordStoryEvent(character, {
      id: `buster-huida:${islandId}:${day}`,
      type: "buster-escape",
      title: `Escapada de ${islandName}`,
      text: `${character.name} zarpó de ${islandName} con los cruceros ya sobre el puerto: la espalda ardía. -${precio} HP.`,
      actor: character.name,
      participants: [],
      location: "Mar abierto",
      day,
      minuteOfDay: Number(character.world.minuteOfDay) || 0,
      source: "mundo"
    });
    if (character.stats.health <= 0) return { ok: true, muerte: "El Buster Call" };
  }
  return { ok: true };
}

// ── ACEPTAR LA BANDERA (refs #28): dos historias forjadas y la isla se adueña de su capitán ──
export function aceptarSoberania(character, world) {
  const story = ensureNarrativeState(character);
  if (!story || !character || character.status === "dead" || character.captured || character.location?.atSea || !character.location?.island) {
    return { ok: false, message: "Sin un puerto bajo los pies no hay bandera que aceptar." };
  }
  const controlLocal = world?.islands_control?.find((entry) => entry.name === character.location.island);
  const islandState = story.islands?.[controlLocal?.island_id];
  if (!islandState?.ofertaSoberania) return { ok: false, message: "Nadie está ofreciendo este puerto: las banderas no se toman, se ganan." };
  const tasa = Number(islandState.ofertaSoberania.taxRate) || 5;
  const resultado = claimLocalSovereignty(world, character, controlLocal.island_id, tasa);
  if (resultado.ok) {
    delete islandState.ofertaSoberania;
    recordStoryEvent(character, {
      id: `soberania:${controlLocal.island_id}:${Math.max(0, Number(character.world.day) || 0)}`,
      type: "sovereignty-accepted",
      title: `La bandera de ${controlLocal.name}`,
      text: `${character.name} aceptó la bandera de ${controlLocal.name}: la isla queda bajo su cuidado con un impuesto del ${tasa}%. Lo que sigue es gobernar.`,
      actor: character.name,
      participants: [],
      location: controlLocal.name,
      day: Math.max(0, Number(character.world.day) || 0),
      minuteOfDay: Number(character.world.minuteOfDay) || 0,
      source: "jugador"
    });
    resultado.message = `${resultado.message} La historia de esta isla sigue: ahora bajo tu bandera.`;
  }
  return resultado;
}

