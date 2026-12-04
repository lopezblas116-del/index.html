// EL ATLAS DE LAS OCHO PIEDRAS: el mar guarda ocho monolitos y no todos hablan
// de lo mismo. Rojas (Ruta): calcas de las Roads que el mundo vivo guarda —
// cada una señala la isla donde duerme su Cubo Rojo. Azules (Historia): el
// Siglo Vacío habla. Doradas (Tesoro): la reliquia de 800 años con su mapa.
// Antes todo eso vivía aplastado en una lista plana de calcos: el panel del
// alma no distinguía una Road de un chismoso azul. Aquí cada tipo se trata
// por lo que ES. Builder puro: el HUD solo dibuja lo que esto devuelve.
import loreData from "../data/lore_data.json" with { type: "json" };
import { canReadAncient } from "../archaeology_system.js";

export function atlasPiedras(character = {}, lore = loreData, resolverNombre = null) {
  const L = lore || loreData; // el HUD pasa null para usar los datos del mar: null no activa defaults
  const topicDe = (loreId) => L.poneglyphTopics.find((t) => t.id === loreId) || null;
  const calcos = Array.isArray(character.archaeology?.rubbings) ? character.archaeology.rubbings : [];
  const traducciones = Array.isArray(character.archaeology?.translations) ? character.archaeology.translations : [];
  const piedras = Object.entries(L.sites).map(([sitio, s]) => {
    const poi = s.poi, topic = topicDe(poi.lore), tipo = topic?.type || "blue";
    const calco = calcos.find((r) => r.siteId === poi.id) || null;
    const trad = traducciones.find((t) => t.siteId === poi.id) || null;
    const estado = trad ? "descifrado" : calco ? (calco.sold ? "vendido" : "calco") : "sin-calco";
    return {
      id: poi.id,
      sitio,
      nombre: poi.name,
      isla: sitio,
      tema: poi.lore,
      titulo: topic?.title || poi.name,
      tipo,
      road: poi.road || null,
      roadName: poi.road ? (resolverNombre ? (resolverNombre(poi.road) || poi.road) : poi.road) : null,
      estado,
      coordenadas: trad?.coordinates || null,
      reliquia: trad?.relic || null,
      texto: trad?.text || null,
      glyphs: calco && !calco.sold ? calco.glyphs : null,
      calcoId: calco && !calco.sold ? calco.id : null,
      descifrado: Boolean(trad)
    };
  });
  const porTipo = (tipo) => piedras.filter((p) => p.tipo === tipo);
  const rojas = porTipo("red");
  const ruta = {
    leidas: rojas.filter((p) => p.descifrado).length,
    de: rojas.length,
    abierta: Boolean(character.ancientLanguage?.finalCoordinates),
    final: character.ancientLanguage?.finalCoordinates || null
  };
  return {
    lector: Boolean(canReadAncient(character)),
    ruta,
    conocimiento: {
      fragmentos: Array.isArray(character.ancientLanguage?.fragments) ? character.ancientLanguage.fragments.length : 0,
      conocimiento: Number(character.ancientLanguage?.knowledge) || 0
    },
    reliquias: Array.isArray(character.systems?.treasureMaps) ? character.systems.treasureMaps : [],
    rojas,
    azules: porTipo("blue"),
    doradas: porTipo("gold"),
    total: piedras.length
  };
}
