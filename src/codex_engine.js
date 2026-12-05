import catalogData from "./data/codex_data.json" with { type: "json" };
import islandData from "./data/islands_data.json" with { type: "json" };
import loreData from "./data/lore_data.json" with { type: "json" };
import { DEVIL_FRUITS } from "./devil_fruits.js";
import { RACES } from "./races.js";

const categories = [
  ["islands", "Islas"],
  ["fruits", "Akuma no Mi"],
  ["races", "Razas"],
  ["poneglyphs", "Poneglyphs"],
  ["ships", "Modelos de barcos"],
  ["gobierno", "El Gobierno Mundial"],
  ["poder", "Haki y Voluntades"]
];
const silhouettes = Object.freeze({ islands: "◼", fruits: "●", races: "♟", poneglyphs: "▮", ships: "◆", gobierno: "⌂", poder: "✧" });

// los rostros del poder: lo que el Gobierno no pone en ningún libro
const GOBIERNO_CATALOGO = [
  { id: "gorosei", name: "Los Cinco Ancianos", texto: "Los máximos líderes del Gobierno Mundial. Decretan la cacería, el tributo y el silencio; nadie ha visto firmar nada: los decretos aparecen, y el mundo obedece." },
  { id: "tenryuubito", name: "Tenryuubito · Nobles Mundiales", texto: "Descendientes de los fundadores. Pasean bajo burbujas para no respirar el mismo aire que la gente, cobran tributo y toman esclavos. Desoírlos sube tu recompensa y tu leyenda." },
  { id: "cp9", name: "Cipher Pol 9", texto: "La agencia que no existe: espionaje y ejecución silenciosa. Sus agentes dominan el Rokushiki; si tu recompensa crece, uno de ellos ya lee tus cartas." },
  { id: "filosofos", name: "Los Filósofos del Vacío", texto: "Leen lo que el Gobierno quemó. Conversan en linterna baja y cobran poco por lo mucho que saben: cada teoría es un recuerdo del siglo que no existe." },
  { id: "arquitecto", name: "El Arquitecto", texto: "Seis planos que reescriben el mundo: la ciudad-puente, el camino de las estrellas, el sello del silencio. Reúnelos todos y la conspiración se dibuja sola: el Gobierno no teme piratas — teme mapas nuevos." }
];

// la voluntad hecha carne: lo que ningún maestro vende y todo mar sabe
const PODER_CATALOGO = [
  { id: "haki-obs", name: "Haki de Observación (Kenbunshoku)", texto: "Sentir antes de ver: el golpe que viene, la mentira que camina, la muerte que dobla la esquina. En combate es ESQUIVA: quien lo porta recibe un 25% menos de daño — los golpes llegan rozando. Despierta sobreviviendo (unas 25 batallas; al filo de la muerte se acelera), y por eso lo traen los veteranos: años de servicio son la causa, la coraza de percepción es el efecto." },
  { id: "haki-arm", name: "Haki de Armadura (Busoshoku)", texto: "Templar la voluntad hasta la piel: el puño golpea como acero (+8% de fuerza) y la piel aguanta como coraza (−10% de daño recibido). Llega más tarde, al alma con oficio — unas 40 batallas y nivel 10 o más. Un veterano con Armadura y Observación recibe casi un tercio menos de daño: por eso derribar a un vicealmirante cuesta una era." },
  { id: "haki-rey", name: "Haki de Reyes (Haoshoku)", texto: "La voluntad de mando que no se entrena ni se hereda: se nace con ella o no. Su efecto es jerarquía pura: ante alguien cinco niveles por debajo, puede NOQUEAR sin tocar — el débil de voluntad cae inconsciente al primer grito (15% al abrir el combate). Solo despierta en almas valientes consagradas (nivel 25+): un puñado por era." },
  { id: "reclamo", name: "La Costumbre del Reclamo", texto: "Una isla sin amo es una promesa: el mar aborrece el vacío y tarde o temprano alguien alza bandera en ella — un tirano, una célula, o tu propia alma si manda en la tierra libre con nivel 8+. Derrota al que manda y la isla respira libre; defiéndela y será tuya." },
  { id: "jerarquia", name: "La Jerarquía del Mar", texto: "Hay un porque para todo: la Montaña Inversa y la Franja de Calma custodian la Gran Ruta, así que la gente común vive en los cuatro Blues. La Marina guarda el paso con sucursales en los Blues y fortalezas al otro lado (Marineford, G-5), donde sirven los vicealmirantes que años de caza endurecieron con Haki. Los piratas novatos zarpan de un Blue; solo los que cruzan la montaña —los embarcados— pueblan la Gran Ruta con nivel de superviviente." }
];

// SUSURROS DEL SIGLO VACÍO: las ocho piedras se podían desbloquear en el
// códice y las páginas decían "Relato pendiente de completar" — un códice que
// no cuenta nada. Aquí está lo que dice cada monolito, con la voz que el
// Gobierno quemó: historia prohibida, armas heredadas y una inicial que firma.
const SUSURROS = Object.freeze({
  "void-century": "Cien años que el Gobierno quemó de todos los libros. Lo que dice esta piedra es exactamente lo que nadie puede decir en voz alta: fechas, nombres, una promesa rota. Los que la leyeron —Ohara entera— ya no están; la piedra espera al próximo.",
  "pluton": "Un arma que no se construye: se hereda escondida. La piedra no dice dónde duerme, dice QUIÉN sabe — y ese quién lleva siglos sin cobrar. El Gobierno quemó los planos una vez; no ha logrado quemar la piedra.",
  "poseidon": "El arma no es metal: es alguien. Cada tantas eras nace una voz que el mar entero atiende, y cada vez el mundo hace lo posible por que no llegue a adulta. La piedra la llama con un título, no con un nombre.",
  "uranus": "De las tres, la única que el mar no pudo nombrar. La piedra la menciona mirando hacia arriba; el Gobierno clausuró la pregunta. Hay tronos que temen al cielo más de lo que admiten.",
  "chronos": "Una teoría prohibida: la historia no avanza, GIRA. Lo que subió baja; lo que fue borrado vuelve con otro nombre. La piedra apunta el ciclo como quien anota la hora de la próxima marea.",
  "aethelgard": "Un nombre que no está en ningún archivo y está en esta piedra. Las leyendas con origen inventado se venden; esta no tiene origen: tiene herederos. El mar la pronuncia en tormentas y el Gobierno la niega en tinta.",
  "will-of-d": "Una inicial que viaja por sangre y atraviesa ahorcas, celdas y ejecuciones. El mundo llama a esa gente 'enemigo natural de los dioses'. La piedra no explica la D: la firma.",
  "abyss-manuscripts": "Cinco textos que los archivos públicos niegan tener. Los que los leyeron dicen que comparten una misma frase al pie. El Abismo no es un lugar: es donde el Gobierno archiva lo que ocurrió."
});

export const CODEX_CATALOG = Object.freeze({
  islands: Object.entries(islandData).map(([id, island]) => ({ id, name: island.name })),
  fruits: catalogData.fruits.map((fruit) => ({
    ...fruit,
    name: DEVIL_FRUITS.find((entry) => entry.id === fruit.id)?.name || fruit.name
  })),
  races: Object.entries(RACES).map(([id, race]) => ({ id, name: race.name })),
  poneglyphs: loreData.poneglyphTopics.map((topic) => ({ id: topic.id, name: topic.title, type: topic.type, texto: SUSURROS[topic.id] || topic.summary })),
  ships: catalogData.ships,
  gobierno: GOBIERNO_CATALOGO,
  poder: PODER_CATALOGO
});

export function codexProgress(character) {
  const discoveries = new Set(character?.codex?.discoveries || []);
  const mano2 = new Set(Array.isArray(character?.codex?.mano2) ? character.codex.mano2 : []);
  const piedra = new Set(Array.isArray(character?.codex?.piedra) ? character.codex.piedra : []);
  const entries = categories.flatMap(([key, label]) => CODEX_CATALOG[key].map((entry) => ({
    ...entry,
    key,
    category: label,
    unlocked: discoveries.has(`${key}:${entry.id}`),
    mano2: mano2.has(`${key}:${entry.id}`), // estudiada sin pisar la piedra
    piedra: piedra.has(`${key}:${entry.id}`) // confirmada: la piedra la corroboró
  })));
  const total = entries.length;
  const unlocked = entries.filter((entry) => entry.unlocked).length;
  return { entries, total, unlocked, percent: total ? Math.round(unlocked / total * 100) : 0 };
}

// EL CÓDICE QUE SIRVE: la historia prohibida no puede ser solo una sala de
// lectura. Quien estudia una página conoce el mundo antes de pisar la piedra,
// y la piedra premia a quien llega sabiendo — arco completo: leer → reconocer
// en el monolito → traducir en profundidad → el puerto lo rumorea.
export function sabePagina(character, key, id) {
  const token = `${key}:${id}`;
  return (character?.codex?.discoveries || []).includes(token);
}

export function estudiarPagina(character, key, id) {
  if (!character) return { ok: false, message: "Nadie estudia aquí." };
  if (!CODEX_CATALOG[key]?.some((entry) => entry.id === id)) return { ok: false, message: "Esa página no existe en el códice." };
  character.codex ??= { discoveries: [] };
  if (!Array.isArray(character.codex.discoveries)) character.codex.discoveries = [];
  const token = `${key}:${id}`;
  if (character.codex.discoveries.includes(token)) return { ok: false, message: "Ya conocés esta página." };
  character.codex.discoveries.push(token);
  character.codex.mano2 ??= [];
  if (!character.codex.mano2.includes(token)) character.codex.mano2.push(token); // segunda mano: leída, no pisada
  return { ok: true, message: "Página estudiada: historia prohibida, de segunda mano." };
}

export function syncCodex(character) {
  if (!character) return false;
  if (!character.codex || typeof character.codex !== "object" || Array.isArray(character.codex)) {
    character.codex = { discoveries: [] };
  }
  if (!Array.isArray(character.codex.discoveries)) character.codex.discoveries = [];
  const discoveries = new Set(character.codex.discoveries);
  const unlock = (key, id) => {
    if (!id || !CODEX_CATALOG[key]?.some((entry) => entry.id === id)) return;
    discoveries.add(`${key}:${id}`);
  };

  if (!character.location?.atSea) {
    const island = Object.entries(islandData).find(([, entry]) => entry.name === character.location?.island);
    if (island) unlock("islands", island[0]);
  }
  unlock("races", character.race);
  if (character.fruit?.id) unlock("fruits", character.fruit.id);
  // la jerarquía del mar es conocimiento público: quien navega, la sabe
  unlock("poder", "jerarquia");
  // el poder se desbloquea al vivirlo: haki despertado y tronos reclamados
  if (character.haki?.kenbunshoku) unlock("poder", "haki-obs");
  if (character.haki?.busoshoku) unlock("poder", "haki-arm");
  if (character.haki?.haoshoku) unlock("poder", "haki-rey");
  if (Array.isArray(character.world?.shared?.world?.islands_control) &&
    character.world.shared.world.islands_control.some((control) => control.owner_id === character.id)) {
    unlock("poder", "reclamo");
  }
  if (character.ship?.model) {
    const model = String(character.ship.model).toLocaleLowerCase("es");
    const ship = CODEX_CATALOG.ships.find((entry) => entry.id === model || entry.name.toLocaleLowerCase("es") === model);
    if (ship) unlock("ships", ship.id);
  } else {
    unlock("ships", "caravel");
  }
  const piedras = new Set(Array.isArray(character.codex.piedra) ? character.codex.piedra : []);
  for (const translation of Array.isArray(character.archaeology?.translations) ? character.archaeology.translations : []) {
    const topicId = Object.values(loreData.sites).find((site) => site.poi.id === translation.siteId)?.poi.lore;
    if (topicId) { unlock("poneglyphs", topicId); piedras.add(`poneglyphs:${topicId}`); } // ✓ tocada y traducida: la piedra confirma la página
  }
  character.codex.piedra = [...piedras];

  const next = [...discoveries];
  const changed = next.length !== character.codex.discoveries.length;
  character.codex.discoveries = next;
  return changed;
}

// la pestaña elegida del codex sobrevive al repintado por segundo del panel
let codexTabSel = null;

export function renderCodex(container, character, abrirPanel) {
  const progress = codexProgress(character);
  const summary = document.createElement("section");
  summary.className = "one-hud-codex-progress";
  const heading = document.createElement("h3");
  heading.textContent = `ENCICLOPEDIA DEL MAR · ${progress.percent}%`;
  const count = document.createElement("p");
  count.textContent = `${progress.unlocked} de ${progress.total} descubrimientos registrados.`;
  const bar = document.createElement("div");
  bar.className = "one-bar";
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", `Progreso del códice: ${progress.percent}%`);
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(progress.percent));
  const fill = document.createElement("i");
  fill.style.width = `${Math.max(0, Math.min(100, progress.percent))}%`;
  bar.append(fill);
  summary.append(heading, count, bar);

  const body = document.createElement("div");
  const buildEnciclopedia = () => {
    const grid = document.createElement("div");
    grid.className = "one-hud-codex-grid";
    for (const [key, label] of categories) {
      const section = document.createElement("section");
      section.className = "one-hud-codex-category";
      const title = document.createElement("h3");
      title.textContent = label;
      const list = document.createElement("div");
      list.className = "one-hud-codex-items";
      for (const entry of progress.entries.filter((item) => item.key === key)) {
        const item = document.createElement("article");
        item.className = `one-hud-codex-item ${entry.unlocked ? "discovered" : "locked"}`;
        const silhouette = document.createElement("span");
        silhouette.className = "one-hud-codex-silhouette";
        silhouette.setAttribute("aria-hidden", "true");
        silhouette.textContent = silhouettes[key];
        const name = document.createElement("span");
        name.textContent = entry.unlocked ? entry.name : "Sin descubrir";
        if (!entry.unlocked) item.setAttribute("aria-label", `${label}: elemento aún no descubierto`);
        else item.setAttribute("aria-label", `${label}: ${entry.name}${entry.piedra ? ", confirmado en piedra" : entry.mano2 ? ", de segunda mano" : ", descubierto"}`);
        const lock = document.createElement("span");
        lock.className = "one-hud-codex-lock";
        lock.setAttribute("aria-hidden", "true");
        lock.textContent = entry.unlocked ? (entry.piedra ? "✓" : "✦") : "◇";
        if (entry.unlocked && entry.piedra) lock.title = "Confirmado en la piedra: lo tradujiste";
        item.append(silhouette, name, lock);
        // EL CÓDICE SE ESTUDIA: las páginas prohibidas sin descubrir se pueden
        // estudiar aquí mismo — conocer antes de pisar el monolito también vale
        if (!entry.unlocked && key === "poneglyphs") {
          const est = document.createElement("button");
          est.type = "button";
          est.className = "one-hud-codex-estudiar";
          est.textContent = "Estudiar";
          est.setAttribute("aria-label", `Estudiar la página ${entry.name} del códice`);
          est.addEventListener("click", () => {
            const res = estudiarPagina(character, key, entry.id);
            if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("onepiece:systems-toast", { detail: { message: res.message } }));
            buildEnciclopedia(); // repinta con la página abierta
          });
          item.append(est);
        }
        // LECTURA TIKTOK: el susurro entra por los ojos — dos líneas y un toque
        // abre el relato completo (antes el párrafo entero se colgaba a la vista)
        if (entry.unlocked && entry.texto) {
          const lore = document.createElement("small");
          lore.className = "one-hud-codex-lore colapsado";
          lore.textContent = entry.texto;
          lore.setAttribute("role", "button");
          lore.setAttribute("aria-expanded", "false");
          lore.title = "Tocar para leer completo";
          lore.addEventListener("click", () => {
            const abierta = !lore.classList.toggle("colapsado");
            lore.setAttribute("aria-expanded", String(abierta));
          });
          item.append(lore);
        }
        list.append(item);
      }
      section.append(title, list);
      grid.append(section);
    }
    body.replaceChildren(grid);
  };
  const buildCatalogo = async () => {
    body.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "one-hud-muted";
    loading.setAttribute("role", "status");
    loading.textContent = "Cargando los registros del mundo…";
    body.append(loading);
    try {
      const { renderCatalogo } = await import("./catalogo_engine.js");
      if (loading.isConnected) {
        loading.remove();
        renderCatalogo(body);
      }
    } catch (error) {
      console.error("[códice] No se pudo cargar el catálogo del mundo:", error);
      if (!loading.isConnected) return;
      const message = document.createElement("p");
      message.className = "one-hud-muted";
      message.setAttribute("role", "alert");
      message.textContent = "No se pudo cargar el catálogo. Comprueba tu conexión e inténtalo de nuevo.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "one-hud-action";
      retry.textContent = "Reintentar";
      retry.addEventListener("click", buildCatalogo);
      body.replaceChildren(message, retry);
    }
  };

  // ═══ EL MUNDO VIVO: el universo sentado y latiendo — facciones, control,
  // economía, eventos de mundo y el pulso de AHORA (todo leído del sim real) ═══
  const abrir = typeof abrirPanel === "function" ? abrirPanel : () => {};
  const sim = globalThis.JUEGO?.sim;
  const ABv = globalThis.AB;
  const Dv = globalThis.D;
  const buildMundo = () => {
    const caja = document.createElement("div");
    caja.className = "one-hud-codex-mundo";
    const sec = (titulo, nodo) => {
      const s = document.createElement("section");
      s.className = "one-hud-codex-category";
      const h = document.createElement("h3");
      h.textContent = titulo;
      s.append(h, nodo);
      caja.append(s);
    };
    // el universo AHORA: cifras vivas si zarpo, sentadas si aún no
    const resumen = document.createElement("p");
    resumen.className = "one-hud-codex-lore";
    const islas = Dv?.ISLAS ? Dv.ISLAS.filter((i) => !i.oculta).length : 0;
    if (sim && ABv) {
      const vivos = sim.agents.filter((a) => a.state !== "muerto" && a.state !== "retirado").length;
      const frentes = sim.guerra?.frentes?.length || 0;
      resumen.textContent = `AHORA MISMO: ${vivos} almas vivas en ${islas} islas · ${sim.crews?.length || 0} tripulaciones · ${frentes} frente(s) abierto(s) · ${sim.cargas?.length || 0} convoys en el mar · ${sim.evento ? "evento en curso: " + sim.evento.nom : "ningún evento abierto"}.`;
    } else {
      resumen.textContent = `El universo está sentado: cuatro mares (East, North, South, West) en torno a la Grand Line y la Red Line. ${islas} islas navegables, cada una bajo la ley de la Marina, gobernada por un tirano o libre. Cuando zarpe tu alma, unas 300 almas vivirán este mundo CON vos — y seguirán viviéndolo cuando dejes de mirar.`;
    }
    sec("El universo ahora", resumen);
    // las fuerzas del mundo
    const fuerzas = document.createElement("div");
    fuerzas.className = "one-hud-codex-grid";
    [
      ["pir", "Piratas", "Izaron bandera por un sueño propio. Cada hazaña engorda su cartel; la Marina los caza y los puertos los celebran o los temen."],
      ["mar", "La Marina", "El brazo de la ley del Gobierno Mundial: arresta, escolta, protege sus bases y asedia los nidos piratas en campañas."],
      ["caz", "Cazadores", "Cobran por encargo: arrestos limpios, cabezas con cartel y Reyes del Mar cuando el mar se pone feroz."],
      ["rev", "La Revolución", "Células ocultas que liberan islas de sus tiranos y empujan a los oprimidos a la revuelta."],
      ["gob", "El Gobierno Mundial", "Manda desde Mary Geoise: el Consejo, los Gorosei y el tributo que sangra cada isla bajo la ley."]
    ].forEach(([fac, nom, texto]) => {
      const item = document.createElement("article");
      item.className = "one-hud-codex-item discovered";
      item.innerHTML = `<strong>${nom}</strong><small class="one-hud-codex-lore">${texto}</small>`;
      fuerzas.append(item);
    });
    sec("Las fuerzas del mundo", fuerzas);
    // control de islas
    const control = document.createElement("p");
    control.className = "one-hud-codex-lore";
    control.textContent = "EL CONTROL: cada isla vive bajo la ley de la Marina, gobernada por un tirano que cobra tributo, o libre. Las campañas abren frentes de guerra: la moral avanza o se rompe, y la isla CAE — cambia de manos ante el mundo entero. Si tu isla tiene frente abierto, podés lanzarte desde el pop del puerto.";
    sec("El control de las islas", control);
    // economía
    const eco = document.createElement("p");
    eco.className = "one-hud-codex-lore";
    eco.textContent = "LA ECONOMÍA: cada puerto compra y vende Grano, Rum, Medicina, Armas y Cartas de navegar. El precio respira con el stock y la demanda de cada isla: lo que sobra en un puerto vale oro en el vecino. Los convoys mercantes cruzan el mar y los piratas los asaltan — lo que no llega, encarece. Comprá barato, vendé caro: tu carga viaja en tu barco y tu ganancia se cuenta en la Bitácora.";
    sec("La economía de los mares", eco);
    // eventos de mundo
    const listaEv = document.createElement("div");
    listaEv.className = "one-hud-codex-items";
    const evDesc = {
      caceria: "Un Rey del Mar acecha las aguas: los cazadores cobran por cazarlo.",
      hambruna: "El hambre muerde una región: el grano vale oro y zarpan convoys de ayuda.",
      feria: "Un puerto entra en fiesta: precios de rebaja y el mar entero navega para allá.",
      aurora: "Una luz antigua brilla sobre una isla: los arqueólogos afilan sus calcos.",
      duelo: "Dos jefes se retan por el dominio de una región. Apuesten sus barcos.",
      consejo: "Los Gorosei deliberan: la Marina se tensa y el tributo sube."
    };
    (ABv?.EVENTOS || []).forEach((e) => {
      const item = document.createElement("article");
      const activo = sim?.evento?.k === e.k;
      item.className = `one-hud-codex-item ${activo ? "discovered" : "locked"}`;
      item.innerHTML = `<strong>${activo ? "" : ""}${e.nom}</strong><small class="one-hud-codex-lore">${evDesc[e.k] || ""}${activo ? " · EN CURSO AHORA." : ""}</small>`;
      listaEv.append(item);
    });
    if (!ABv?.EVENTOS) listaEv.append(Object.assign(document.createElement("p"), { textContent: "Los eventos se revelan al zarpar." }));
    sec("Los eventos de mundo", listaEv);
    // el pulso de ahora
    if (sim && ABv?.top) {
      const t = ABv.top(sim);
      const pulso = document.createElement("p");
      pulso.className = "one-hud-codex-lore";
      const busc = t.buscados.slice(0, 3).map((b) => b.n).join(", ") || "nadie con cartel grande";
      const hot = t.hot.slice(0, 2).map((h) => `${h.isl}: ${h.bien} ${h.delta > 0 ? "+" : ""}${Math.round(h.delta * 100)}%`).join(" · ") || "mercados en calma";
      pulso.textContent = `Más buscados: ${busc}. Mercados calientes: ${hot}.${t.frentes.length ? " Frentes: " + t.frentes.map((f) => f.nom || f.isl).join(", ") + "." : ""}`;
      sec("El pulso de ahora", pulso);
    }
    body.replaceChildren(caja);
  };

  // ═══ EL CAMINO DEL ALMA: cómo se progresa en este universo ═══
  const buildCamino = () => {
    const caja = document.createElement("div");
    caja.className = "one-hud-codex-mundo";
    const sec = (titulo, nodo) => {
      const s = document.createElement("section");
      s.className = "one-hud-codex-category";
      const h = document.createElement("h3");
      h.textContent = titulo;
      s.append(h, nodo);
      caja.append(s);
    };
    const nivel = character?.level || 1;
    const xpNeed = globalThis.Sim?.XP_NEED?.(nivel);
    const lineas = [];
    lineas.push(`NIVEL: tu alma está en el nivel ${nivel}${xpNeed ? ` — al siguiente le necesita ${xpNeed.toLocaleString("es")} XP` : ""}. Peleas, hallazgos y encargos dan experiencia; cada nivel te hace más fuerte frente a las almas del mundo.`);
    lineas.push(`RECOMPENSA: ${character?.bounty ? "฿" + Number(character.bounty).toLocaleString("es") + " sobre tu cabeza" : "aún sin cartel grande"}. El cartel crece con cada hazaña: liberar una isla, asaltar un frente, cobrar un evento. Es tu fama — y la lista de la Marina.`);
    lineas.push(`AKUMA NO MI: ${character?.fruit?.name || "ninguna"}. Hay ${DEVIL_FRUITS.length} frutas del diablo repartidas por el mundo; cada una reescribe lo que tu cuerpo puede hacer.`);
    const haki = character?.haki;
    if (haki && typeof haki === "object") {
      const tipos = Object.entries(haki).filter(([, v]) => v && (typeof v !== "object" || v.nivel)).map(([k, v]) => `${k} (${typeof v === "object" ? v.nivel ?? 1 : v})`).join(", ");
      if (tipos) lineas.push(`HAKI despertado: ${tipos}. El haki crece con el combate y te deja tocar el alma de los fuerte.`);
    }
    const u = sim?.user;
    const insig = Object.keys(u?.insignias || character?.insignias || {});
    const catalogo = { liberador: "liberaste una isla del tirano", vanguardia: "luchaste en un frente de guerra", "abismo_caceria": "héroe de La Gran Cacería", "abismo_hambruna": "héroe de La Bodega Vacía", "abismo_feria": "héroe de La Feria de los Mares", "abismo_aurora": "héroe de La Aurora del Siglo", "abismo_duelo": "héroe del Duelo de las Cumbres", "abismo_consejo": "héroe del Consejo del Mundo" };
    lineas.push(`INSIGNIAS: ${insig.length ? insig.map((k) => catalogo[k] || k).join("; ") : "ninguna aún — el mundo las reparte a quien hace historia"}.`);
    const gen = character?.lineage?.generation || character?.generation;
    if (gen) lineas.push(`LINAJE: generación ${gen}. Cuando tu alma muere, tu heredero recoge la bandera: el mundo sigue y recuerda.`);
    const lista = document.createElement("div");
    lineas.forEach((t) => {
      const p = document.createElement("p");
      p.className = "one-hud-codex-lore";
      p.textContent = t;
      lista.append(p);
    });
    sec("Cómo sube tu alma", lista);
    const disc = document.createElement("p");
    disc.className = "one-hud-codex-lore";
    disc.textContent = `DESCUBRIMIENTOS: ${progress.percent}% de la enciclopedia (${progress.unlocked}/${progress.total}). Pisar islas, comer frutas y traducir Poneglyphs desbloquea entradas reales de este códice.`;
    sec("La enciclopedia se escribe al jugar", disc);
    body.replaceChildren(caja);
  };

  // ═══ CÓMO SE JUEGA: la guía del jugador — cada puerta abre su panel ═══
  const buildGuia = () => {
    const caja = document.createElement("div");
    caja.className = "one-hud-codex-mundo";
    const intro = document.createElement("p");
    intro.className = "one-hud-codex-lore";
    intro.textContent = "Tocá para leer. Cada puerta es una parte real del mundo — nada de acá es decoración.";
    caja.append(intro);
    // RETENCIÓN PRIMERO: lista colapsada — el título promete, el cuerpo entrega
    // SOLO cuando se toca. Antes era un muro de texto que nadie leía.
    // glifos dibujados: la guía del mar no usa emojis de celular — misma tinta náutica del HUD
    const GLIFOS_GUIA = {
      almadecision: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="3.6"/><path d="M5 20c1.4-4 3.9-6 7-6s5.6 2 7 6"/></svg>',
      mira: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
      bitacora: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7h8M8 10.5h8M8 14h5"/></svg>',
      brujula: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2.1 5.5-5.5 2.1 2.1-5.5z"/></svg>',
      taverna: '<svg viewBox="0 0 24 24"><path d="M6 5h9v6a4.5 4.5 0 0 1-9 0zM15 7h2.5a2.5 2.5 0 0 1 0 5H15M9 15v5m3-5v5"/></svg>',
      ancla: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="M12 7v13M5 13a7 7 0 0 0 14 0M3 13h4m10 0h4"/></svg>',
      alma: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 5.5l1.7 4.8 4.8 1.7-4.8 1.7L12 18.5l-1.7-4.8-4.8-1.7 4.8-1.7z"/></svg>',
      tablon: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="13" rx="1"/><path d="M12 17v4M8 21h8M8.5 8.5h7M8.5 11.5h5"/></svg>',
      mundo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5z"/></svg>',
      ciclo: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6"/><path d="M17.7 2.5v4h-4M6.3 21.5v-4h4"/></svg>'
    };
    const filas = [
      ["almadecision", "Tu capitán decide solo — y a veces desobedece", "Tiene rasgos y sueño propios. Evalúa cada sugerencia tuya. Si desobedece, no es error: es personalidad.", null],
      ["mira", "¿Perdiste a tu capitán en el mapa?", "Tocá la mira (o tecla L): la cámara vuela hasta él.", null],
      ["bitacora", "Bitácora del Mar", "La última hora del mundo: lo que pasó mientras no mirabas, y el chat de tripulaciones.", "news"],
      ["brujula", "Navegar: el Log Pose manda", "Tu rumbo, la carga del Log Pose y el tablón de encargos del puerto. Sin carga no zarpa.", "navigation"],
      ["taverna", "La Taverna: contratos y rumores", "El corazón del puerto: conversaciones, contratos y el mercado donde especular.", "tavern"],
      ["ancla", "Tu Barco: la bodega decide si llegás vivo", "Provisiones, agua, equipo y reliquias para el viaje.", "chest"],
      ["alma", "Tu Alma: haki, fruta y linaje", "Tu tarjeta: nivel, haki, fruta del diablo, linaje y panteón de tu sangre.", "profile"],
      ["tablon", "Tablón: contratos del puerto", "Comercio, caza de recompensas y arqueología: cada contrato cambia el mundo.", "boards"],
      ["mundo", "~300 almas viven este mapa sin pedirte permiso", "El Mundo Vivo: el pop de cada isla. El pulso del mundo.", "mundo"],
      ["ciclo", "El ciclo en 6 latidos", "1) Mirá la Bitácora: el mundo ya pasó cosas.\n2) Sugerí un encargo en Navegar: tu avatar decide.\n3) Zarpá cuando el Log Pose cargue.\n4) Puerto: comprá barato, vendé caro.\n5) Frente abierto: entrá y cobrá fama.\n6) Tus descubrimientos escriben la Enciclopedia.", null]
    ];
    const lista = document.createElement("div");
    lista.className = "mil-guia";
    for (const [ico, titulo, cuerpo, abrirA] of filas) {
      const det = document.createElement("details");
      det.className = "mil-guia-item";
      const sum = document.createElement("summary");
      const icoEl = document.createElement("span");
      icoEl.className = "mil-guia-ico";
      icoEl.innerHTML = GLIFOS_GUIA[ico] || "";
      const titEl = document.createElement("span");
      titEl.className = "mil-guia-tit";
      titEl.textContent = titulo;
      sum.append(icoEl, titEl);
      const cuerpoDiv = document.createElement("div");
      cuerpoDiv.className = "mil-guia-cuerpo";
      cuerpoDiv.textContent = cuerpo;
      det.append(sum, cuerpoDiv);
      if (abrirA) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "one-hud-action";
        btn.textContent = "Abrir →";
        btn.addEventListener("click", () => abrir(abrirA));
        const pie = document.createElement("div");
        pie.style.marginTop = "8px";
        pie.append(btn);
        cuerpoDiv.append(pie);
      }
      lista.append(det);
    }
    caja.append(lista);
    body.replaceChildren(caja);
  };

  // el codex recuerda su pestaña elegida aunque el panel se repinte cada segundo;
  // una pestaña pedida (la ? del encabezado, la guía primera vez) gana UNA vez
  const orden = [["Enciclopedia", buildEnciclopedia, "enciclopedia"], ["Catálogo del mundo", buildCatalogo, "catalogo"], ["El Mundo Vivo", buildMundo, "mundo"], ["El Camino del Alma", buildCamino, "alma"], ["Cómo se juega", buildGuia, "guia"]];
  let inicial = 0;
  const pedida = globalThis.__codexTab;
  globalThis.__codexTab = null;
  if (codexTabSel !== null && codexTabSel !== undefined) inicial = codexTabSel;
  else if (pedida) {
    const idx = orden.findIndex(([, , key]) => key === pedida);
    if (idx >= 0) inicial = idx;
  }
  codexTabSel = inicial;
  const tabs = document.createElement("div");
  tabs.className = "one-hud-tabs";
  tabs.setAttribute("role", "tablist");
  orden.forEach(([label, build], index) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = label;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(index === inicial));
    tab.addEventListener("click", () => {
      [...tabs.children].forEach((node, nodeIndex) => node.setAttribute("aria-selected", String(nodeIndex === index)));
      codexTabSel = index;
      orden[index][1]();
    });
    tabs.append(tab);
  });
  container.replaceChildren(summary, tabs, body);
  orden[inicial][1]();
}
