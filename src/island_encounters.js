import { activeIslandCrisis } from "./narrative_engine.js";
import { lineaCanon } from "./lore_encuentros.js";
import { probabilidadSigiloJefe } from "./game.js";
import { confianzaParaApoyo, CONFIANZA_APOYO_PUERTO, COSTO_APOYO_PUERTO } from "./duelo.js";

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
    const arcoVivo = character.world?.story?.arcs?.[island.id];
    encounters.push({
      action: "story-crisis",
      title: arcoVivo && Number(arcoVivo.beat) > 1 ? `Parte ${arcoVivo.beat} · ${crisis.title}` : crisis.title,
      description: isStarterAdventure && !canChoose
        ? `${crisis.opening} El manifiesto de ${cluePoi?.name || "un muelle"} puede aclarar si alcanza para todos.`
        : isStarterAdventure
          ? `${crisis.opening} La pista ya está en tu bitácora; decide qué hacer con las provisiones.`
          : crisis.opening + (canonIsla ? ` ${canonIsla}` : ""),
      warning: isStarterAdventure
        ? "Ayudar o mediar gana el apoyo del puerto; si seguís de largo tendrás que reunir tus propios materiales. La confianza también influye en el mercado de viaje."
        : "La decisión quedará en la bitácora y cambiará la confianza y los precios del mercado de viaje de esta isla.",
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
  // LA OFERTA DE LA ISLA: dos historias forjadas y el puerto pone su bandera sobre la mesa (refs #28)
  const oferta = character.world?.story?.islands?.[island.id]?.ofertaSoberania;
  if (oferta && (!control?.owner_id || control.owner_id === character.id)) {
    encounters.push({
      action: "sovereignty",
      title: "La isla pone su bandera sobre la mesa",
      description: `Después de lo que pasó aquí, los de ${island.name} ofrecen su puerto a ${character.name}. Aceptar es gobernar: el impuesto también se hereda.`,
      warning: "La bandera se acepta una vez; lo que sigue es cuidarla o perderla.",
      investigation: null,
      actions: [{ choice: "accept", label: `Aceptar ${island.name}` }]
    });
  }
  // EL JEFE EN SU GUARIDA: ahora sí se le puede enfrentar (refs #34)
  const jefe = world?.bosses?.find((entry) => entry.island_id === island.id && entry.status === "active");
  if (jefe) {
    const sigilo = Math.round(probabilidadSigiloJefe(character) * 100);
    const confianza = confianzaParaApoyo(character, island.id);
    const apoyo = confianza >= CONFIANZA_APOYO_PUERTO;
    encounters.push({
      action: "boss",
      title: `La guarida de ${jefe.name}`,
      description: `El tirano sigue en pie: ${Math.max(0, Number(jefe.troops) || 0)} tropas defienden su guarida. La recompensa pende de su cabeza: ฿${Number(jefe.reward || 0).toLocaleString("es")}.`,
      warning: `Asalto: entrada directa. Guardia: mitad del daño de tropas y 15% menos daño durante el duelo. Sigilo (${sigilo}%): si funciona, evita la mayor parte de las tropas y sorprende al jefe; si falla, aumenta el daño de tropas y el jefe ataca primero. Apoyo del puerto: requiere ${CONFIANZA_APOYO_PUERTO} de confianza (actual: ${confianza}); los vecinos distraen a todas las tropas y sorprenden al jefe, pero exponerlos cuesta ${COSTO_APOYO_PUERTO} de confianza incluso si te retiras. Puede afectar los precios del mercado de viaje. El duelo puede dejarte con 1 HP.${character.world?.shared?.status && character.world.shared.status !== "local" ? " Disponible solo en el mundo local." : ""}`,
      investigation: null,
      actions: [
        { choice: "fight", label: "Asalto directo" },
        { choice: "defensive", label: "Avanzar con guardia" },
        { choice: "stealth", label: "Intentar infiltración" },
        ...(apoyo ? [{ choice: "port-support", label: "Pedir apoyo al puerto" }] : [])
      ]
    });
  }
  // LA FLOTA DEL GOBIERNO: el Buster Call se lee en la isla (refs #35)
  const buster = control?.buster;
  if (buster && (buster.fase === "aviso" || buster.fase === "flota" || buster.fase === "bombardeo")) {
    const textosBuster = {
      aviso: `Den Den Mushi en todos los muelles: cinco cruceros del Gobierno llegan en ${Math.max(0, (Number(buster.llegadaDay) || 0) - day)} días. Causa: ${buster.causa}.`,
      flota: "Los cinco cruceros bloquean la costa. Nadie zarpa; el fuego espera orden.",
      bombardeo: "El puerto arde. La ley marcial es la única ley."
    };
    encounters.push({
      action: "buster",
      title: `BUSTER CALL · ${buster.fase.toUpperCase()}`,
      description: textosBuster[buster.fase],
      warning: "Zarpar puede ser la única decisión que cuente.",
      investigation: null,
      actions: []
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
