import { activeIslandCrisis } from "./narrative_engine.js";
import { lineaCanon } from "./lore_encuentros.js";

export function islandEncountersFor(island, character) {
  const present = island && character?.status !== "dead" && !character?.captured &&
    !character?.location?.atSea && character?.location?.island === island.name;
  if (!present) return [];

  const world = character.world?.shared?.world;
  const control = world?.islands_control?.find((entry) => entry.island_id === island.id);
  const faction = control?.faction || island.control;
  const day = Number(character.world?.day) || 0;
  const encounters = [];
  const crisis = activeIslandCrisis(character, island.id);
  if (crisis) {
    const adventure = character.world?.story?.starterAdventure;
    const isStarterAdventure = adventure?.crisisId === crisis.id;
    const canChoose = !isStarterAdventure || adventure.status === "decision-ready";
    const cluePoi = isStarterAdventure
      ? island.pois?.find((poi) => poi.id === adventure.cluePoiId) ||
        island.pois?.find((poi) => poi.type === "dock")
      : null;
    const canonIsla = !isStarterAdventure ? lineaCanon({ islaNombre: island?.name }) : "";
    encounters.push({
      action: "story-crisis",
      title: crisis.title,
      description: isStarterAdventure && !canChoose
        ? `${crisis.opening} El manifiesto de ${cluePoi?.name || "un muelle"} puede aclarar si alcanza para todos.`
        : isStarterAdventure
          ? `${crisis.opening} La pista ya está en tu bitácora; decide qué hacer con las provisiones.`
          : crisis.opening + (canonIsla ? ` ${canonIsla}` : ""),
      warning: "La decisión quedará en la bitácora y cambiará los vínculos de esta isla.",
      investigation: isStarterAdventure && !canChoose && cluePoi
        ? { poiId: cluePoi.id, label: `Pedir que investigue ${cluePoi.name}` }
        : null,
      actions: !canChoose ? [] : [
        { choice: "help", label: "Ayudar a la comunidad" },
        { choice: "mediate", label: "Negociar una tregua" },
        { choice: "ignore", label: "Seguir de largo" }
      ]
    });
  }
  const canonTributo = lineaCanon({ tipo: "tribute", maxChars: 200 });
  const lastTributeDay = Number(character.world?.lastTributeDay);
  const tributeAvailable = !Number.isFinite(lastTributeDay) || day - lastTributeDay >= 7;
  if (island.affiliated && tributeAvailable) {
    encounters.push({
      action: "tribute",
      title: "Tributo en disputa",
      description: `La guarnición deja el cargamento expuesto; puedes intervenir antes de que zarpe.${canonTributo ? ` ${canonTributo}` : ""}`,
      warning: "Saquearlo empeorará tu relación con la Marina.",
      buttonLabel: "Intervenir"
    });
  }
  const canonSabotaje = lineaCanon({ tipo: "sabotaje", maxChars: 200 });
  const sabotaged = character.revolutionarySupport?.sabotagedIslands?.includes(island.id);
  if (faction === "Tirano" && !sabotaged && ["Libertad", "Caos"].includes(character.soulCard?.alignment)) {
    encounters.push({
      action: "sabotage",
      title: "Contacto de la resistencia",
      description: `Una célula local ofrece refugio y suministros si ayudas a desarticular el control tiránico.${canonSabotaje ? ` ${canonSabotaje}` : ""}`,
      warning: "",
      buttonLabel: "Ayudar a la resistencia"
    });
  }
  const canonNoble = lineaCanon({ tipo: "noble", maxChars: 200 });
  const convoySeed = [...`${character.id}:${island.id}:${day}`]
    .reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  if (!character.world?.nobleAlert && convoySeed % 9 === 0) {
    encounters.push({
      action: "noble",
      title: "Comitiva bajo escolta",
      description: `Una comitiva noble cruza el puerto con una escolta reducida.${canonNoble ? ` ${canonNoble}` : ""}`,
      warning: "Atacarla provoca una respuesta global de la Marina y una recompensa extraordinaria.",
      buttonLabel: "Interceptar la comitiva"
    });
  }
  return encounters;
}
