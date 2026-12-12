// EL HUMANO VISIBLE (refs: "haceme un humano con emociones, estado de ánimo
// y cansancio e interés"): la psique ya simulaba ánimo y necesidades (ai_engine)
// pero NADA lo mostraba — el jugador no veía a una persona, veía un marcador.
// Este módulo completa el cuerpo: emociones momentáneas que se apagan, un interés
// concreto ("qué me pica ahora") y una línea corta estilo TikTok que lo dice todo.
// Sobrio de vocabulario, corto de texto: el alma se lee en un respiro.

import { dispatchTypedEvent, EVENT_TYPES } from "./event_dispatcher.js";

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));

// LA PSIQUE GARANTIZADA: los disparadores corren desde cualquier flujo (taberna,
// combate, muelle) donde la psique pudo no haberse construido aún — el cuerpo
// no puede tirar una excepción porque alguien apretó un botón temprano.
function psiqueSegura(character) {
  if (!character.psyche || typeof character.psyche !== "object" || Array.isArray(character.psyche)) character.psyche = {};
  if (!character.psyche.needs || typeof character.psyche.needs !== "object") character.psyche.needs = { fatigue: 0, hunger: 0 };
  return character.psyche;
}

// EMOCIONES MOMENTÁNEAS: chispas con intensidad que se apagan con los tics.
// El ánimo (MOODS de ai_engine) es el clima; la emoción es la ráfaga.
export const EMOCIONES = Object.freeze({
  curiosidad: "curioso",
  entusiasmo: "entusiasmado",
  orgullo: "orgulloso",
  frustracion: "frustrado",
  cansancio: "rendido de cansancio",
  hambre: "con hambre",
  dolor: "dolorido",
  fiebre: "con fiebre de venganza",
  alivio: "en paz",
  fiebreDuelo: "con sed de duelo"
});

const PALABRA_ANIMO = Object.freeze({
  "Eufórico": "eufórico",
  "Cauteloso": "cauteloso",
  "Ambicioso": "ambicioso",
  "Melancólico": "melancólico",
  "Vengativo": "vengativo"
});

export function energiaDe(character) {
  const fatigue = Number(character?.psyche?.needs?.fatigue) || 0;
  return Math.round(clamp(100 - fatigue));
}

// SENTIR: la ráfaga emocional. Reemplaza si es nueva o más fuerte; se apaga sola.
export function sentir(character, tipo, intensidad, tics = 6) {
  if (!character || !EMOCIONES[tipo]) return null;
  const psyche = psiqueSegura(character);
  const fuerza = clamp(intensidad);
  const previa = psyche.emocion;
  const repite = previa && previa.tipo === tipo;
  if (repite && fuerza <= Number(previa.intensidad) && Number(previa.tics) > 0) {
    previa.tics = Math.max(Number(previa.tics), tics);
    return previa;
  }
  const em = { tipo, intensidad: fuerza, tics: Math.max(1, Math.round(Number(tics) || 6)) };
  psyche.emocion = em;
  dispatchTypedEvent(EVENT_TYPES.emocion, { tipo, intensidad: em.intensidad, palabra: EMOCIONES[tipo] });
  return em;
}

// LAS CHISPAS QUE YA DISPARA EL MUNDO: pago, derrota, victoria, estudio, descanso.
export function sentirPorPago(character, monto) {
  const fuerza = clamp(38 + (Number(monto) || 0) / 12, 38, 78);
  return sentir(character, "entusiasmo", fuerza, 5);
}
export function sentirPorVictoria(character) { return sentir(character, "orgullo", 74, 7); }
export function sentirPorDerrota(character) { return sentir(character, "dolor", 62, 6); }
export function sentirPorEstudio(character) { return sentir(character, "curiosidad", 66, 7); }
export function sentirPorDescanso(character) { return sentir(character, "alivio", 58, 6); }
export function sentirPorFrustracion(character) { return sentir(character, "frustracion", 60, 6); }

// EL INTERÉS: qué le pica ahora, con nombre concreto y una etiqueta para el instinto.
// No es decoración: chooseAutonomousAction lo lee para decidir (el humano actúa
// por lo que quiere, no por un dado).
export function actualizarInteres(character, island = null) {
  if (!character) return null;
  const psyche = psiqueSegura(character);
  const needs = psyche.needs;
  const hp = (Number(character.stats?.health) || 0) / Math.max(1, Number(character.stats?.maxHealth) || 100);
  const timber = Number(character.inventory?.timber) || 0;
  const berries = Number(character.berries) || 0;
  let interes = null;
  if (character.location?.atSea) {
    const destino = character.navigationTarget?.name || character.location?.destination?.name;
    interes = { label: destino ? `llegar a ${destino}` : "que el mar deje de morder", tag: "navegar" };
  } else if (Number(needs?.hunger) >= 60) {
    interes = { label: "comer algo caliente", tag: "comer" };
  } else if (Number(needs?.fatigue) >= 65) {
    interes = { label: "una cama ya", tag: "dormir" };
  } else if (hp <= 0.3) {
    interes = { label: "que nadie vea mi sangre", tag: "curarse" };
  } else if (!character.ship?.acquired && timber >= 3) {
    interes = { label: "armar la chalupa de una vez", tag: "barco" };
  } else if (!character.ship?.acquired && timber > 0) {
    interes = { label: `${3 - timber} tablón${3 - timber > 1 ? "es" : ""} y zarpo`, tag: "trabajar" };
  } else if (!character.ship?.acquired && berries < 60) {
    interes = { label: "laburar el muelle por monedas", tag: "trabajar" };
  } else if (!character.ship?.acquired && berries >= 300) {
    interes = { label: "comprar una carabela", tag: "barco" };
  } else {
    const world = character.world?.shared?.world;
    const jefe = world?.bosses?.find((entry) => entry.island_id === island?.id && entry.status === "active");
    if (jefe) {
      interes = { label: `espiar la guarida de ${jefe.name}`, tag: "pelea" };
    } else if (character.location?.localVenue) {
      interes = { label: `husmear en ${character.location.localVenue.name}`, tag: "explorar" };
    } else {
      const porAnimo = {
        "Ambicioso": { label: "entrenar hasta doler", tag: "entrenar" },
        "Eufórico": { label: "explorar cada calle de esta isla", tag: "explorar" },
        "Melancólico": { label: "una ronda en la taberna", tag: "comer" },
        "Vengativo": { label: "encontrar una pelea que valga", tag: "pelea" },
        "Cauteloso": { label: "recorrer el puerto con ojos", tag: "explorar" }
      };
      interes = porAnimo[psyche.mood] || { label: "ver qué rompe la rutina", tag: "explorar" };
    }
  }
  const cambio = !psyche.interes || psyche.interes.label !== interes.label;
  psyche.interes = interes;
  if (cambio) dispatchTypedEvent(EVENT_TYPES.interes, { label: interes.label, tag: interes.tag });
  return interes;
}

// LA LÍNEA TIKTOK: el estado humano entero en un respiro. Se lee en la nube
// del capitán y en el panel Yo — sin párrafos, sin jerga de sistema.
// DISCIPLINA TIKTOK: una idea por línea. La energía solo sale cuando es un
// problema (<=50) — si el cuerpo está bien, el chip dice lo que siente y lo
// que le pica, nada más. La ficha completa vive en Tu cuerpo hoy (panel Yo).
export function lineaHumana(character) {
  if (!character) return "";
  const psyche = psiqueSegura(character);
  const partes = [];
  const energia = energiaDe(character);
  if (energia <= 50) partes.push(`energía ${energia}`);
  const em = psyche.emocion;
  if (em && Number(em.tics) > 0) partes.push(EMOCIONES[em.tipo] || em.tipo);
  else if (psyche.mood) partes.push(PALABRA_ANIMO[psyche.mood] || String(psyche.mood).toLocaleLowerCase("es"));
  if (psyche.interes?.label) partes.push(`quiere ${psyche.interes.label}`);
  return partes.join(" · ");
}

// El TEXTO para el panel Yo: un poco más de carne, mismo pulso corto.
export function fichaHumana(character) {
  if (!character) return null;
  const psyche = character.psyche || {};
  const em = psyche.emocion;
  return {
    energia: energiaDe(character),
    hambre: Math.round(clamp(Number(psyche.needs?.hunger) || 0)),
    animo: psyche.mood || "Eufórico",
    emocion: em && Number(em.tics) > 0 ? { palabra: EMOCIONES[em.tipo] || em.tipo, intensidad: Math.round(Number(em.intensidad) || 0) } : null,
    interes: psyche.interes ? { label: psyche.interes.label } : null,
    linea: lineaHumana(character)
  };
}

// EL INSTINTO LEE EL INTERÉS: elige lo que le pica antes que el dado.
export function pesoPorInteres(tag) {
  const tabla = {
    comer: { rest: 2.2 },
    dormir: { rest: 2.6 },
    curarse: { rest: 2 },
    trabajar: { train: 1.6, searchFruit: 0.6 },
    barco: { train: 1.2, searchFruit: 0.8 },
    explorar: { searchFruit: 1.8, navigate: 0.5 },
    entrenar: { train: 2.2 },
    pelea: { navigate: 1.4, train: 0.6 },
    navegar: { navigate: 2.4 }
  };
  return tabla[tag] || null;
}
