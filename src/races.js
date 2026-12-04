export const RACES = {
  human: { name: "Humano", tagline: "Aprendizaje y voluntad", base: true },
  fishman: { name: "Gyojin / Tritón", tagline: "Respira y domina rutas submarinas; sufre discriminación en puertos segregados.", base: true },
  mink: { name: "Mink", tagline: "Agilidad y resistencia eléctrica; el clima seco agota su cuerpo.", base: true },
  threeeye: { name: "Tribu de los Tres Ojos", tagline: "Sentidos agudos y afinidad por los textos antiguos.", base: true },
  giant: { name: "Gigante / Semi-gigante", tagline: "Gran fuerza y salud; consume el doble y requiere un casco reforzado.", base: true },
  sky: { name: "Habitante del Cielo", tagline: "Adaptación a la altura; el Mar Azul puede causarle malestar.", base: true },
  longlimb: { name: "Tribu de Extremidades Largas", tagline: "Alcance marcial; dificultades para infiltrarse en espacios estrechos.", base: true },
  tontatta: { name: "Tontatta", tagline: "Sigilo y fuerza; capacidad de carga limitada y vulnerable a ataques de área.", base: true },
  buccaneer: { name: "Bucanero", tagline: "Sangre extraordinaria y perseguida. Solo aparece por RNG de linaje.", base: false, rare: true },
  lunarian: { name: "Lunarian", tagline: "Llama protectora y cacería del Gobierno. Solo aparece por RNG de linaje.", base: false, rare: true }
};

export function normalizeRace(race, { allowRare = false } = {}) {
  const entry = RACES[race];
  return entry && (allowRare || !entry.rare) ? race : "human";
}

export function rollLineageRace(parentRace, random = Math.random) {
  if (parentRace === "lunarian" && random() < 0.002) return "lunarian";
  if (parentRace === "buccaneer" && random() < 0.002) return "buccaneer";
  if (parentRace && RACES[parentRace]?.base && random() < 0.65) return parentRace;
  const roll = random();
  if (roll < 0.002) return "lunarian";
  if (roll < 0.004) return "buccaneer";
  const common = Object.keys(RACES).filter((race) => RACES[race].base);
  return common[Math.floor(random() * common.length)];
}

export function raceStats(race) {
  return ({
    human: { health: 0, strength: 0, agility: 0 },
    fishman: { health: 5, strength: 1, agility: 0 },
    mink: { health: 0, strength: 0, agility: 2 },
    threeeye: { health: 0, strength: 0, agility: 1 },
    giant: { health: 40, strength: 4, agility: -1 },
    sky: { health: 0, strength: 0, agility: 1 },
    longlimb: { health: 0, strength: 1, agility: 1 },
    tontatta: { health: -10, strength: 2, agility: 2 },
    buccaneer: { health: 25, strength: 2, agility: 0 },
    lunarian: { health: 20, strength: 1, agility: 0 }
  })[race] ?? { health: 0, strength: 0, agility: 0 };
}

export function cargoCapacity(race) {
  return race === "tontatta" ? 6 : race === "giant" || race === "buccaneer" ? 30 : 20;
}

export function isRacePursued(race) {
  return race === "buccaneer" || race === "lunarian";
}

// ── EL GACHA DEL DESTINO: pesos que suman 100 exacto ──
// El humano es la base del mundo (80%): el lore manda. Las demás sangres
// reparten el 20% — el mar guarda linajes y el sorteo lo dice sin mentir:
// la probabilidad que el jugador lee SE CALCULA de estos pesos, nunca se
// escribe a mano (antes la tabla decía 87% y los pesos sumaban 99).
export const GACHA_RAZAS = [
  ["human", "Humano", "Voluntad y aprendizaje rápido. El mar no les regaló nada: por eso llegan más lejos.", 80],
  ["fishman", "Gyojin / Tritón", "Nació bajo el agua y la respiración del abismo. Puertos segregados lo mirarán raro.", 5],
  ["mink", "Mink", "Pelo y trueno. Agilidad felina y una descarga eléctrica guardada en la sangre.", 4],
  ["threeeye", "Tres Ojos", "Un tercer ojo que lee lo que otros no ven: glifos antiguos, mentiras, rumores.", 3],
  ["giant", "Gigante", "El puño es la carta de presentación. Come doble y su casco va reforzado.", 1.5],
  ["sky", "Habitante del Cielo", "Cayó del Mar Blanco. Las alturas lo llaman; el Mar Azul le pesa.", 3],
  ["longlimb", "Extremidades Largas", "Brazos y piernas que alcanzan donde otros no llegan. Alcance marcial puro.", 2.5],
  ["tontatta", "Tontatta", "Pequeño como una sombra, fuerte como un andamio. Sigilo nato.", 1]
];

export function probabilidadGacha(tabla, id) {
  const total = tabla.reduce((suma, fila) => suma + (fila[3] || 0), 0) || 1;
  const fila = tabla.find((f) => f[0] === id);
  if (!fila) return "—";
  return (fila[3] / total * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + "%";
}
