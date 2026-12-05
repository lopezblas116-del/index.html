import { avatarScenePosition, localWaypointPosition } from "./map.js";

const PALETTES = {
  green: { sky: ["#71878c", "#405a64"], mountain: "#536765", land: "#65765b", light: "#89937a", earth: "#615143" },
  sky: { sky: ["#91a7ad", "#536e7b"], mountain: "#9aa9a5", land: "#76876b", light: "#a5ad8f", earth: "#728784" },
  snow: { sky: ["#899ca3", "#4f6878"], mountain: "#87999e", land: "#b4c0b9", light: "#d0d2c3", earth: "#77858a" },
  desert: { sky: ["#a48b72", "#6c5a50"], mountain: "#8b6a51", land: "#b39a70", light: "#c7b185", earth: "#795b48" },
  volcanic: { sky: ["#79848a", "#4b545d"], mountain: "#504b4c", land: "#685f55", light: "#8b7560", earth: "#473f3c" },
  stone: { sky: ["#829697", "#536c71"], mountain: "#788682", land: "#879184", light: "#a6aa98", earth: "#626a64" }
};

function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function oval(ctx, x, y, rx, ry, color, stroke, lineWidth = 1) {
  if (!ctx.beginPath || !ctx.ellipse || !ctx.fill) {
    box(ctx, x - rx, y - ry, rx * 2, ry * 2, color);
    return;
  }
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke && ctx.stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}
function coastline(ctx, x, y, rx, ry, color, stroke, lineWidth, seed) {
  if (!ctx.beginPath || !ctx.moveTo || !ctx.quadraticCurveTo || !ctx.closePath || !ctx.fill) {
    oval(ctx, x, y, rx, ry, color, stroke, lineWidth);
    return;
  }
  const points = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    const noise = Math.sin((index + 1) * 12.9898 + seed * 0.017) * 0.5 + 0.5;
    const radius = 0.78 + noise * 0.42;
    return [x + Math.cos(angle) * rx * radius, y + Math.sin(angle) * ry * radius];
  });
  const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = midpoint(points.at(-1), points[0]);
  ctx.beginPath();
  ctx.moveTo(start[0], start[1]);
  points.forEach((point, index) => {
    const next = midpoint(point, points[(index + 1) % points.length]);
    ctx.quadraticCurveTo(point[0], point[1], next[0], next[1]);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke && ctx.stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}
// Degradado radial tolerante: los entornos de prueba usan un ctx sin createRadialGradient
function radialSuave(ctx, px, py, r0, r1, c0, c1) {
  if (!ctx.createRadialGradient) return null;
  const g = ctx.createRadialGradient(px, py, r0, px, py, r1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}
// Degradado lineal tolerante: sin soporte devuelve null y el pintor usa color plano
function linearSuave(ctx, x0, y0, x1, y1, stops) {
  if (!ctx.createLinearGradient) return null;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
const normalizeText = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function tree(ctx, x, y, color, fruit = false) {
  box(ctx, x + 10, y + 25, 8, 24, "#6a4934");
  box(ctx, x + 3, y + 9, 22, 23, color);
  box(ctx, x + 8, y + 3, 15, 8, color);
  box(ctx, x, y + 16, 29, 10, color);
  if (fruit) { box(ctx, x + 6, y + 18, 4, 4, "#f7a43c"); box(ctx, x + 18, y + 12, 4, 4, "#f7a43c"); }
}

const NPC_PORTRAITS = [
  { pattern: /\bmakino\b/i, appearance: { portrait: "makino", hair: "Moreno" } },
  { pattern: /\bmorgan\b/i, appearance: { portrait: "morgan", hair: "Rubio" } },
  { pattern: /\bzeff\b/i, appearance: { portrait: "zeff", hair: "Rubio" } },
  { pattern: /\barlong\b(?!\s+park\b)/i, appearance: { portrait: "arlong", hair: "Negro", skin: "Azul" } },
  { pattern: /\bsmoker\b/i, appearance: { portrait: "smoker", hair: "Gris" } }
];
const victoryMoments = new WeakMap();

export function npcAppearanceFor(text) {
  return NPC_PORTRAITS.find((entry) => entry.pattern.test(String(text ?? "")))?.appearance ?? null;
}

function avatarLayers(appearance, options) {
  const { x, y, scale, fullBody, action, frame, blink, equipment, emotion, race } = options;
  const skin = ({ Clara: "#e4b991", Bronceada: "#b77a4b", Oscura: "#754b35", Azul: "#639fa8" })[appearance.skin] || "#e4b991";
  const skinSombra = ({ Clara: "#c89a70", Bronceada: "#93592e", Oscura: "#5c3625", Azul: "#4c7f88" })[appearance.skin] || "#c89a70";
  const hair = ({ Negro: "#1c1b22", Moreno: "#543320", Rubio: "#d6a53c", Rojo: "#a43d2e", Gris: "#b9c9c8", Blanco: "#e8e6e0", Verde: "#3d7a5c" })[appearance.hair] || "#1c1b22";
  const hairLuz = ({ Negro: "#3d3b49", Moreno: "#7d5533", Rubio: "#f2c96a", Rojo: "#cc5f4a", Gris: "#dde8e7", Blanco: "#ffffff", Verde: "#5ca37f" })[appearance.hair] || "#3d3b49";
  const coats = { makino: "#728d72", morgan: "#576c89", zeff: "#e2d7b6", arlong: "#d09b55", smoker: "#718796" };
  // abrigo elegido a mano: su color manda sobre la vestimenta base
  const COAT_COLOR = { Rojo: "#9b443a", Azul: "#355f82", Verde: "#46735a", Negro: "#343a48", Blanco: "#ddd8cc", Amarillo: "#d6a53c", Violeta: "#6b4a7a", Marrón: "#79513b", Celeste: "#5b8fa8", Rosa: "#c26b8a", Escarlata: "#c23b2e", Turquesa: "#3fa896", Vino: "#7a2f4a", Cobre: "#b06a3c" };
  const armor = String(equipment?.armor || "");
  const weapon = String(equipment?.weapon || "");
  // vestimenta: cada atuendo es una silueta distinta (referencias del mar), no un cambio de color.
  // El color de la ropa es su propio campo: el tipo y el tono se eligen por separado.
  const VESTIMENTA = {
    "chaleco-sol": { base: "#9b443a", luz: "#c25d4e", osc: "#6f2f28", detalle: "chaleco" },
    "uniforme-justicia": { base: "#355f82", luz: "#4b7ca3", osc: "#25445f", detalle: "uniforme" },
    "chaqueta-viento": { base: "#46735a", luz: "#5d9273", osc: "#31513f", detalle: "chaqueta" },
    "abrigo-travesia": { base: "#343a48", luz: "#4b5364", osc: "#23272f", detalle: "abrigo" },
    "cuero-loguetown": { base: "#79513b", luz: "#946a4e", osc: "#573a2b", detalle: "cuero" },
    "kimono-wano": { base: "#8e4460", luz: "#ab5a78", osc: "#6a3246", detalle: "kimono" },
    "manto-voluntad": { base: "#2e3a54", luz: "#41527a", osc: "#1f2838", detalle: "manto" },
    "gabardina-colmillo": { base: "#c9a86a", luz: "#ddc084", osc: "#9e824c", detalle: "gabardina" }
  };
  // saves viejos: los atuendos por color se mapean a su silueta equivalente
  const VESTIMENTA_LEGACY = { Rojo: "chaleco-sol", Azul: "uniforme-justicia", Verde: "chaqueta-viento", Negro: "abrigo-travesia", Marrón: "cuero-loguetown", Kimono: "kimono-wano", Manto: "manto-voluntad", Gabardina: "gabardina-colmillo" };
  // copia OWNED: mutar la entrada compartida de VESTIMENTA teñía la silueta
  // para TODOS los avatares siguientes (el color de uno se pegaba al de otros)
  const v = { ...VESTIMENTA[appearance.outfit] || VESTIMENTA[VESTIMENTA_LEGACY[appearance.outfit]] || VESTIMENTA["chaleco-sol"] };
  // el color de la ropa elegido manda sobre el tono base de la silueta
  const outfitColor = COAT_COLOR[appearance.outfitColor];
  if (outfitColor) { v.base = outfitColor; }
  const coat = /armadura|placa|metal/i.test(armor) ? "#768494"
    : /capa|manto|abrigo/i.test(armor) ? "#36445c"
      : (COAT_COLOR[appearance.coat] || coats[appearance.portrait] || v.base);
  const eyes = ({ Marrón: "#483126", Azul: "#2585a5", Verde: "#4b8c55", Gris: "#aab7bf" })[appearance.eyes] || "#0b1329";
  const OUT = "rgba(14,10,9,0.4)"; // la misma tinta que bordea el mundo pixel
  const pixel = (px, py, w, h, color) => box(options.ctx, x + px * scale, y + py * scale, w * scale, h * scale, color);

  const victoryAura = () => {
    if (emotion !== "victory") return;
    for (const [px, py] of [[6, 9], [7, 6], [25, 8], [26, 13], [7, 19], [25, 22]]) {
      pixel(px, py, 2, 2, "#f4b41a");
    }
  };
  const rasgosRaza = () => {
    // lo que la sangre marca, detrás del cuerpo
    if (race === "sky") { pixel(6, 14, 2, 5, "#eef2f7"); pixel(6, 12, 2, 2, "#d9e2ec"); pixel(24, 14, 2, 5, "#eef2f7"); pixel(24, 12, 2, 2, "#d9e2ec"); }
    if (race === "lunarian") {
      const f = frame % 2 ? 1 : 0;
      pixel(24 + f, 12, 3, 4, "#f2a03c"); pixel(25 + f, 10, 2, 2, "#f6c26a"); pixel(24 + f, 17, 2, 2, "#c96a1e");
    }
  };
  const body = () => {
    const breath = action === "idle" && frame % 4 === 1 ? -1 : 0;
    // sombra al piso: el avatar está EN el suelo, no flotando
    if (fullBody) pixel(9, 30, 14, 2, "rgba(6,14,26,0.32)");
    // torso con luz del norte y sombra lateral: volumen, no un rectángulo plano
    pixel(11, 16 + breath, 10, 7, coat);
    pixel(11, 16 + breath, 10, 2, v.luz);
    pixel(20, 17 + breath, 1, 5, v.osc);
    pixel(10, 16 + breath, 1, 7, OUT); pixel(21, 16 + breath, 1, 7, OUT);
    // silueta por atuendo
    if (v.detalle === "chaleco") { pixel(13, 18 + breath, 2, 4, skin); pixel(17, 18 + breath, 2, 4, skin); pixel(12, 23 + breath, 8, 1, "#f4b41a"); }
    else if (v.detalle === "uniforme") { pixel(13, 17 + breath, 1, 5, v.luz); pixel(18, 17 + breath, 1, 5, v.luz); pixel(15, 19 + breath, 2, 2, "#f4b41a"); pixel(12, 23 + breath, 8, 1, v.osc); }
    else if (v.detalle === "chaqueta") { for (let i = 0; i < 6; i++) pixel(12 + i, 17 + i, 1, 1, v.osc); pixel(12, 23 + breath, 8, 1, v.osc); }
    else if (v.detalle === "abrigo") { pixel(11, 16 + breath, 10, 1, v.osc); pixel(13, 15 + breath, 6, 2, "#e8e4d8"); pixel(12, 23 + breath, 8, 1, v.osc); }
    else if (v.detalle === "cuero") { pixel(12, 22 + breath, 8, 2, "#3b2822"); pixel(15, 22 + breath, 2, 2, "#e1c46d"); pixel(11, 17 + breath, 1, 5, v.luz); }
    else if (v.detalle === "kimono") { pixel(11, 16 + breath, 3, 7, v.luz); pixel(19, 16 + breath, 3, 7, v.osc); pixel(15, 19 + breath, 2, 2, "#e1c46d"); }
    else if (v.detalle === "manto") { pixel(9, 16 + breath, 2, 8, v.osc); pixel(21, 16 + breath, 2, 8, v.osc); pixel(14, 16 + breath, 4, 1, "#f4b41a"); }
    else if (v.detalle === "gabardina") { pixel(12, 22 + breath, 8, 2, v.osc); pixel(15, 22 + breath, 2, 2, "#6e5a35"); pixel(13, 16 + breath, 1, 6, v.luz); }
    // brazos con sombra interior; el metal lleva hombreras pulidas
    pixel(10, 17 + breath, 2, 6, skinSombra); pixel(20, 17 + breath, 2, 6, skin);
    if (/armadura|placa|metal/i.test(armor)) { pixel(10, 16 + breath, 3, 3, "#a9b5bd"); pixel(19, 16 + breath, 3, 3, "#a9b5bd"); }
    // lo que la sangre marca por delante: branquias, colmillos, tercer ojo
    if (race === "fishman") { pixel(12, 20 + breath, 1, 1, "#7fb5b6"); pixel(12, 22 + breath, 1, 1, "#7fb5b6"); pixel(19, 20 + breath, 1, 1, "#7fb5b6"); pixel(19, 22 + breath, 1, 1, "#7fb5b6"); }
    if (race === "giant") { pixel(9, 16 + breath, 2, 6, coat); pixel(21, 16 + breath, 2, 6, coat); }
    if (race === "threeeye") { pixel(15, 7 + breath, 2, 2, "#c9683a"); pixel(15, 7 + breath, 2, 1, "#8c3a22"); }
    if (fullBody) {
      const step = ["navigating", "walking"].includes(action) && frame % 2 ? 2 : 0;
      pixel(11 + step, 24, 4, 4, "#35455c"); pixel(18 - step, 24, 4, 4, "#35455c");
      pixel(11 + step, 24, 1, 4, "#2a3848"); pixel(18 - step, 24, 1, 4, "#2a3848");
      pixel(11 + step, 28, 4, 3, "#3b2822"); pixel(18 - step, 28, 4, 3, "#3b2822");
      pixel(11 + step, 30, 4, 1, "#241813"); pixel(18 - step, 30, 4, 1, "#241813");
    }
  };
  const face = () => {
    pixel(11, 7, 10, 10, skin);
    pixel(19, 8, 2, 8, skinSombra); // perfil sombreado: volumen
    pixel(11, 7, 10, 1, OUT); pixel(11, 16, 10, 1, OUT); pixel(11, 7, 1, 10, OUT); pixel(20, 7, 1, 10, OUT);
    // cejas: la actitud antes que la palabra
    pixel(12, 9, 3, 1, hair); pixel(17, 9, 3, 1, hair);
    if (emotion === "exhausted") {
      pixel(12, 12, 3, 1, "#30251f");
      pixel(18, 12, 3, 1, "#30251f");
      pixel(15, 15, 3, 2, "#66392f");
    } else if (blink) pixel(12, 12, 8, 1, "#30251f");
    else {
      pixel(12, 11, 3, 2, "#f4f0ea"); pixel(18, 11, 3, 2, "#f4f0ea");
      pixel(13, 11, 2, 2, eyes); pixel(18, 11, 2, 2, eyes);
    }
    if (emotion !== "exhausted") pixel(14, 14, 4, 1, emotion === "victory" ? "#8c3328" : "#a14a36");
    if (emotion === "victory") { pixel(12, 13, 1, 1, "#d9a06b"); pixel(19, 13, 1, 1, "#d9a06b"); }
    if (emotion === "exhausted") pixel(22, 8, 2, 3, "#64c9e8");
  };
  const hairLayer = () => {
    const wind = action === "idle" && frame % 4 === 2 ? 1 : 0;
    pixel(10 + wind, 4, 12, 4, hair);
    pixel(9 + wind, 5, 3, 6, hair); pixel(20 + wind, 5, 3, 6, hair);
    pixel(10 + wind, 4, 4, 1, hairLuz); // mechón iluminado
    pixel(13 + wind, 4, 3, 1, hairLuz);
    if (race === "mink") { pixel(9, 2, 3, 4, hair); pixel(20, 2, 3, 4, hair); pixel(10, 2, 1, 2, hairLuz); pixel(21, 2, 1, 2, hairLuz); }
    if (appearance.portrait === "makino") {
      pixel(8, 11, 3, 7, hair); pixel(21, 11, 3, 7, hair); pixel(10, 15, 2, 2, "#f4b41a");
    } else if (appearance.portrait === "zeff") {
      pixel(9, 1, 14, 4, "#f4efdf"); pixel(8, 5, 16, 2, "#d4ccb9"); pixel(13, 16, 7, 2, hair);
    } else if (appearance.portrait === "morgan") {
      pixel(8, 16, 5, 3, "#c9ad67"); pixel(20, 16, 5, 3, "#c9ad67"); pixel(16, 16, 5, 2, "#8b9695");
    } else if (race === "lunarian") {
      pixel(10 + wind, 2, 3, 3, "#f2e8dc"); pixel(19 + wind, 2, 3, 3, "#f2e8dc");
    }
  };
  const outfit = () => {
    pixel(12, 17, 8, 5, coat);
    if (appearance.portrait === "arlong") {
      pixel(14, 12, 7, 2, "#93c3c4"); pixel(20, 12, 4, 2, skin); pixel(14, 15, 6, 2, "#e6ded1");
    } else if (appearance.portrait === "smoker") {
      pixel(9, 15, 4, 4, "#e7e6d8"); pixel(20, 15, 4, 4, "#e7e6d8"); pixel(18, 13, 6, 1, "#7b5142");
    }
  };
  const accessories = () => {
    const hat = String(equipment?.accessory || appearance.accessory || "").toLocaleLowerCase("es");
    if (hat.includes("tricornio")) { pixel(8, 3, 16, 2, "#2b2f38"); pixel(10, 0, 12, 3, "#3a4048"); pixel(10, 3, 12, 1, "#e1c46d"); }
    else if (hat.includes("gorra marina")) { pixel(10, 2, 12, 3, "#e8e6e0"); pixel(9, 5, 14, 2, "#3a5578"); pixel(15, 1, 3, 1, "#3a5578"); }
    else if (hat.includes("sombrero") || hat.includes("hat")) { pixel(6, 5, 20, 2, "#8b6038"); pixel(6, 6, 20, 1, "#6d4a2b"); pixel(10, 1, 12, 4, "#c79a54"); pixel(10, 4, 12, 1, "#b03a3a"); }
    else if (hat.includes("bandana")) { pixel(9, 5, 14, 3, "#c84237"); pixel(22, 6, 4, 2, "#c84237"); pixel(9, 5, 14, 1, "#e0655a"); }
    else if (hat.includes("capucha")) { pixel(9, 4, 14, 4, coat); pixel(8, 8, 2, 5, coat); pixel(22, 8, 2, 5, coat); }
    else if (appearance.accessory === "Aro de metal") pixel(22, 13, 2, 3, "#e1c46d");
    else if (appearance.accessory === "Collar") { pixel(14, 16, 6, 2, "#e1c46d"); pixel(16, 18, 2, 3, "#f4b41a"); }
    else if (appearance.accessory === "Aretes") { pixel(10, 14, 1, 1, "#e1c46d"); pixel(10, 16, 1, 1, "#e1c46d"); pixel(21, 14, 1, 1, "#e1c46d"); pixel(21, 16, 1, 1, "#e1c46d"); }
    else if (appearance.accessory === "Cicatriz") { pixel(17, 12, 1, 3, "#8c5a48"); pixel(18, 13, 1, 2, "#8c5a48"); }
    // detalle secundario: se puede combinar con el accesorio principal (2 a la vez)
    const detalle = String(appearance.detail || "").toLocaleLowerCase("es");
    if (detalle.includes("cicatriz")) { pixel(14, 10, 1, 3, "#8c5a48"); pixel(14, 13, 1, 1, "#a8735e"); }
    else if (detalle.includes("aretes")) { pixel(10, 14, 1, 1, "#e1c46d"); pixel(21, 14, 1, 1, "#e1c46d"); }
    else if (detalle.includes("collar")) { pixel(14, 16, 6, 1, "#e1c46d"); pixel(16, 17, 2, 2, "#8fd0d6"); }
    else if (detalle.includes("aro")) { pixel(9, 13, 1, 3, "#e1c46d"); }
    if (appearance.glasses) { pixel(10, 11, 5, 2, "#26394b"); pixel(18, 11, 5, 2, "#26394b"); pixel(15, 11, 3, 1, "#d5b66e"); }
    if (appearance.eyepatch) { pixel(17, 10, 4, 4, "#211c1a"); pixel(17, 9, 5, 1, "#3b3028"); }
    if (weapon || action === "combat") {
      pixel(26, 13, 2, 13, "#d7dce0");
      pixel(24, 14, 6, 2, "#b58b3a");
      pixel(26, 25, 2, 5, "#694732");
    }
    if (emotion === "weather") {
      pixel(7, 2, 5, 1, "#b8e3f0");
      pixel(4, 6, 4, 1, "#b8e3f0");
      pixel(21, 4, 5, 1, "#b8e3f0");
      pixel(9, 15, 3, 4, skin);
      pixel(8, 13, 4, 2, coat);
    }
    if (action === "tavern") { pixel(24, 19, 5, 6, "#bd8641"); pixel(25, 17, 3, 2, "#f3d37a"); }
    if (action === "resting" && frame % 4 === 0) { pixel(23, 3, 3, 2, "#e8d9ad"); pixel(27, 1, 3, 2, "#e8d9ad"); }
  };
  return [victoryAura, rasgosRaza, body, face, hairLayer, outfit, accessories];
}

export function avatarEmotion(character) {
  if (!character) return "neutral";
  if (character.avatarActivity === "victory" || (victoryMoments.get(character) || 0) > Date.now()) return "victory";
  const health = Number(character.stats?.health);
  const maxHealth = Math.max(1, Number(character.stats?.maxHealth) || 100);
  if (Number.isFinite(health) && health / maxHealth <= 0.2) return "exhausted";
  if (character.travel?.weather === "storm" || character.travel?.climate === "rogue-wave") return "weather";
  return "neutral";
}

export function celebrateAvatar(character, duration = 1800) {
  if (character && typeof character === "object") victoryMoments.set(character, Date.now() + duration);
}

export function avatarAction(character) {
  if (!character || character.status === "dead") return "resting";
  if (avatarEmotion(character) === "victory") return "victory";
  if (character.location?.atSea) return "navigating";
  if (character.avatarActivity === "victory") return "victory";
  const action = character.avatarActivity;
  return ["tavern", "combat", "resting", "walking", "inspecting", "victory"].includes(action) ? action : "idle";
}

export function drawPixelAvatar(ctx, appearance = {}, options = {}) {
  const equipment = options.equipment || appearance.equipped || {};
  const time = options.time ?? 0;
  const pixelScale = options.size === 64 ? 2 : 1;
  const state = {
    ctx, x: options.x ?? 0, y: options.y ?? 0, scale: (options.scale ?? 1) * pixelScale,
    fullBody: Boolean(options.fullBody), action: options.action || "idle",
    frame: Math.floor(time / 300) % 8,
    blink: time > 0 && time % 4200 < 150,
    emotion: options.emotion || "neutral",
    equipment,
    race: options.race || appearance.race || null
  };
  const bob = state.action === "resting" ? 0 : state.action === "idle" ? (state.frame % 4 === 1 ? -1 : 0) : state.frame % 2;
  state.y += bob * state.scale;
  for (const layer of avatarLayers(appearance, state)) layer();
}

export const ISLAND_SCENE_WIDTH = 640;
export const ISLAND_SCENE_HEIGHT = 400;
export const ISLAND_HOTSPOTS = {
  tavern: { x: 112, y: 129 },
  market: { x: 514, y: 129 },
  blackmarket: { x: 135, y: 240 },
  poneglyph: { x: 548, y: 236 },
  chest: { x: 400, y: 260 }
};

function building(ctx, x, y, w, h, roof, wall) {
  ctx.fillStyle = "rgba(6,14,26,.2)"; // sombra suave al piso: profundidad 32-bit
  ctx.fillRect(x - 4, y + h - 4, w + 10, 9);
  box(ctx, x + 4, y + 9, w, h, "#423a35");
  box(ctx, x, y, w, h, wall);
  box(ctx, x - 5, y - 8, w + 10, 13, roof);
  box(ctx, x + 4, y - 13, w - 8, 6, roof);
  for (let px = x + 10; px < x + w - 8; px += 24) {
    box(ctx, px, y + 15, 11, 13, "#594c40");
    box(ctx, px + 2, y + 17, 7, 9, "#f5cf7a");
  }
  box(ctx, x + w / 2 - 7, y + h - 22, 14, 22, "#4b342a");
}

function ship(ctx, x, y, flag) {
  box(ctx, x, y + 26, 74, 13, "#614536");
  box(ctx, x + 6, y + 39, 62, 6, "#3e342e");
  box(ctx, x + 35, y - 10, 3, 37, "#5b4030");
  box(ctx, x + 38, y - 7, 22, 23, "#e6dec4");
  box(ctx, x + 38, y - 13, 14, 6, flag);
  box(ctx, x + 13, y + 22, 48, 4, "#c29a6b");
}

function drawWater7Landmarks(ctx) {
  box(ctx, 281, 26, 68, 244, "#765b42");
  box(ctx, 287, 26, 56, 244, "#527d82");
  box(ctx, 294, 26, 42, 244, "#397d8d");
  for (let y = 38; y < 263; y += 27) {
    box(ctx, 299 + (y % 2 ? 0 : 7), y, 27, 2, "#71afaf");
  }
  for (const y of [101, 190]) {
    box(ctx, 272, y - 11, 96, 5, "#4f453b");
    box(ctx, 268, y - 6, 104, 9, "#a7835a");
    box(ctx, 271, y + 3, 98, 3, "#6a503b");
    for (let x = 278; x < 368; x += 18) box(ctx, x, y - 9, 8, 3, "#d0b27d");
    box(ctx, 275, y - 14, 90, 3, "#76593e");
  }

  building(ctx, 64, 46, 112, 58, "#687e82", "#c2bda5");
  building(ctx, 78, 124, 86, 51, "#80664e", "#d0c3a0");
  building(ctx, 177, 64, 91, 48, "#9a7957", "#c7b995");
  building(ctx, 425, 48, 143, 67, "#61777c", "#b8bca9");
  building(ctx, 458, 132, 105, 54, "#8c6b50", "#d2c2a0");
  building(ctx, 378, 199, 101, 45, "#9c7951", "#c9bea0");

  // Astillero en la ribera: casco en construcción y bastidores de madera.
  box(ctx, 492, 198, 71, 8, "#684936");
  box(ctx, 500, 190, 56, 8, "#79563a");
  box(ctx, 510, 182, 38, 8, "#906744");
  box(ctx, 496, 170, 4, 29, "#684936");
  box(ctx, 554, 170, 4, 29, "#684936");
  box(ctx, 492, 168, 70, 4, "#a47b50");
  box(ctx, 508, 174, 4, 18, "#a47b50");
  box(ctx, 538, 174, 4, 18, "#a47b50");

  // La fuente marca la plaza donde el canal se abre al puerto.
  box(ctx, 302, 252, 36, 8, "#776044");
  box(ctx, 308, 245, 24, 7, "#b8aa8a");
  box(ctx, 316, 237, 8, 8, "#c6bea5");
  box(ctx, 319, 230, 2, 8, "#8dc1bf");
  box(ctx, 313, 234, 3, 2, "#8dc1bf");
  box(ctx, 324, 234, 3, 2, "#8dc1bf");
}

function drawSabaodyLandmarks(ctx) {
  const groves = [
    { x: 92, crown: "#789c61" },
    { x: 218, crown: "#8da968" },
    { x: 426, crown: "#76985b" },
    { x: 548, crown: "#8ba36a" }
  ];
  for (const { x, crown } of groves) {
    box(ctx, x - 30, 43, 62, 18, crown);
    box(ctx, x - 22, 31, 47, 17, crown);
    box(ctx, x - 13, 23, 29, 13, "#a6b779");
    box(ctx, x - 10, 57, 21, 154, "#866047");
    box(ctx, x - 6, 62, 7, 139, "#a27a55");
    box(ctx, x - 31, 191, 24, 8, "#75543f");
    box(ctx, x + 7, 191, 25, 8, "#75543f");
    box(ctx, x - 42, 199, 25, 7, "#75543f");
    box(ctx, x + 17, 199, 25, 7, "#75543f");
  }
  for (const [x, y, size] of [[134, 54, 12], [273, 43, 10], [352, 61, 13], [485, 38, 11], [162, 108, 9], [383, 117, 10]]) {
    box(ctx, x, y, size, size, "rgba(227,245,237,.75)");
    box(ctx, x + 2, y + 2, size - 4, size - 4, "rgba(118,185,188,.42)");
    box(ctx, x + 3, y + 2, 3, 2, "#eff9e9");
  }

  building(ctx, 274, 104, 91, 52, "#7b6952", "#d0bd93");
  building(ctx, 306, 171, 82, 45, "#9a7550", "#d3c09a");
}

function drawIslandLandmark(ctx, id) {
  switch (id) {
    case "dawn":
      building(ctx, 239, 112, 108, 73, "#a9503b", "#e7d19f");
      box(ctx, 424, 63, 8, 63, "#ad8058");
      box(ctx, 406, 78, 45, 5, "#e6d3a6");
      box(ctx, 426, 58, 5, 48, "#e6d3a6");
      tree(ctx, 127, 170, "#4c8d60");
      break;
    case "shells":
      building(ctx, 224, 59, 190, 101, "#667a83", "#adb7ae");
      box(ctx, 270, 38, 100, 32, "#889897");
      box(ctx, 305, 13, 28, 49, "#aab7b2");
      box(ctx, 318, 0, 3, 19, "#4a3b2b");
      for (let x = 228; x < 415; x += 21) box(ctx, x, 50, 13, 12, "#778b8d");
      break;
    case "orange":
      box(ctx, 231, 125, 176, 63, "#b74736");
      box(ctx, 244, 98, 150, 30, "#e3b24e");
      box(ctx, 276, 73, 85, 28, "#b74736");
      box(ctx, 304, 57, 29, 18, "#e3b24e");
      for (let x = 245; x < 395; x += 30) box(ctx, x, 129, 10, 58, "#e7d19f");
      box(ctx, 272, 184, 96, 7, "#654735");
      box(ctx, 408, 185, 26, 13, "#58463a");
      box(ctx, 414, 178, 14, 8, "#78604b");
      break;
    case "syrup":
      building(ctx, 215, 83, 182, 98, "#82624a", "#e4d7b6");
      for (const x of [239, 291, 347]) {
        box(ctx, x, 69, 34, 20, "#9a7659");
        box(ctx, x + 7, 59, 20, 12, "#d5c6a4");
      }
      tree(ctx, 442, 159, "#4a8654");
      tree(ctx, 174, 178, "#578f50");
      break;
    case "baratie":
      box(ctx, 207, 151, 221, 12, "#6b4935");
      box(ctx, 229, 163, 177, 12, "#4a3931");
      box(ctx, 248, 175, 140, 8, "#927047");
      box(ctx, 225, 80, 190, 77, "#78513b");
      box(ctx, 210, 111, 220, 28, "#b9844e");
      box(ctx, 191, 99, 25, 52, "#b9844e");
      building(ctx, 260, 64, 120, 55, "#527c84", "#e5ca8d");
      for (let x = 263; x < 379; x += 22) box(ctx, x, 146, 8, 5, "#e4c67f");
      break;
    case "arlong":
      building(ctx, 244, 69, 152, 86, "#a54238", "#6b9da3");
      box(ctx, 232, 60, 176, 12, "#b7493b");
      box(ctx, 254, 44, 132, 16, "#bd5b41");
      tree(ctx, 430, 171, "#508e55", true);
      break;
    case "loguetown":
      building(ctx, 216, 43, 208, 75, "#a86e58", "#e3d4b8");
      box(ctx, 253, 139, 134, 57, "#989b94");
      for (let x = 261; x < 385; x += 16) box(ctx, x, 146, 12, 45, "#c3c0ac");
      box(ctx, 297, 151, 46, 27, "#73533d");
      box(ctx, 304, 126, 4, 30, "#4f392e");
      box(ctx, 332, 126, 4, 30, "#4f392e");
      box(ctx, 304, 126, 32, 4, "#4f392e");
      break;
    case "ohara":
      box(ctx, 302, 70, 38, 153, "#694a35");
      for (const [x, y, w, h] of [[225, 87, 190, 25], [250, 62, 142, 25], [270, 41, 98, 22], [210, 114, 75, 20], [355, 117, 78, 18]]) {
        box(ctx, x, y, w, h, "#527a4c");
        box(ctx, x + 14, y + 5, w - 28, h - 9, "#6e9557");
      }
      building(ctx, 76, 158, 118, 63, "#80664e", "#d0c3a0");
      box(ctx, 91, 145, 88, 14, "#665541");
      break;
    case "kano":
      building(ctx, 244, 103, 152, 92, "#75483a", "#d5bd8d");
      for (const [x, y, w, h] of [[265, 85, 110, 17], [282, 66, 76, 18], [299, 47, 42, 19]]) {
        box(ctx, x, y, w, h, "#9b493c");
        box(ctx, x - 8, y + h - 3, w + 16, 5, "#d8bd83");
      }
      box(ctx, 229, 205, 182, 7, "#a27d54");
      break;
    case "flevance":
      for (const [x, y, w, h] of [[167, 132, 88, 74], [259, 105, 117, 101], [380, 126, 94, 80]]) {
        building(ctx, x, y, w, h, "#e6eceb", "#f7f5e9");
        box(ctx, x + 8, y - 10, w - 16, 12, "#f5f5ec");
      }
      box(ctx, 244, 87, 22, 17, "#e0e9e9");
      box(ctx, 360, 77, 18, 26, "#e5ecea");
      break;
    case "minion":
      for (const [x, y, w, h] of [[152, 151, 135, 71], [251, 107, 130, 115], [355, 153, 126, 69]]) {
        box(ctx, x, y, w, h, "#7792a1");
        box(ctx, x + 15, y - 12, w - 30, 15, "#dce9e9");
        box(ctx, x + 24, y + 13, w - 48, 9, "#b5d0d6");
      }
      box(ctx, 270, 179, 115, 11, "#5e4637");
      box(ctx, 286, 165, 79, 14, "#745440");
      break;
    case "swallow":
      box(ctx, 160, 173, 104, 51, "#69635c");
      box(ctx, 186, 139, 76, 43, "#777168");
      box(ctx, 377, 154, 102, 70, "#655e56");
      box(ctx, 404, 116, 69, 47, "#797268");
      box(ctx, 305, 103, 31, 108, "#777468");
      box(ctx, 296, 94, 49, 13, "#e4d9b8");
      box(ctx, 315, 80, 11, 16, "#c49b58");
      box(ctx, 311, 76, 19, 5, "#e4d9b8");
      break;
    case "torino":
      for (const [x, y, w] of [[118, 103, 83], [433, 113, 90], [496, 158, 72]]) {
        box(ctx, x + w / 2 - 7, y + 31, 15, 104, "#715238");
        box(ctx, x, y, w, 42, "#477b48");
        box(ctx, x + 12, y - 15, w - 24, 20, "#659553");
      }
      box(ctx, 258, 124, 120, 18, "#8d6948");
      box(ctx, 270, 113, 94, 12, "#b38a58");
      box(ctx, 292, 92, 48, 22, "#754b35");
      box(ctx, 214, 209, 195, 8, "#72523a");
      break;
    case "baterilla":
      building(ctx, 258, 131, 117, 76, "#a86d45", "#dfc18d");
      for (const x of [151, 454]) {
        box(ctx, x + 18, 104, 9, 108, "#80583a");
        box(ctx, x - 4, 97, 51, 13, "#3f8050");
        box(ctx, x + 1, 84, 40, 13, "#4c925a");
        box(ctx, x + 6, 74, 29, 10, "#66a564");
      }
      box(ctx, 295, 119, 43, 12, "#77553a");
      break;
    case "karate":
      building(ctx, 232, 108, 176, 94, "#81563b", "#d8c49b");
      box(ctx, 218, 96, 205, 15, "#b2473b");
      box(ctx, 247, 75, 144, 20, "#9a4438");
      box(ctx, 279, 147, 84, 55, "#513c2f");
      box(ctx, 290, 153, 62, 49, "#bea979");
      box(ctx, 181, 208, 278, 7, "#805b3a");
      break;
    case "reverse":
      box(ctx, 277, 59, 88, 164, "#777b78");
      box(ctx, 253, 103, 136, 120, "#8d9189");
      box(ctx, 293, 34, 56, 49, "#a8aaa0");
      box(ctx, 310, 18, 25, 29, "#c1c1b2");
      for (const [x, y, color, direction] of [[127, 207, "#4b8fb4", 1], [472, 206, "#5a9db7", -1], [180, 238, "#629eb0", 1], [417, 238, "#5188a5", -1]]) {
        for (let step = 0; step < 15; step++) box(ctx, x + step * 6 * direction, y - step * 7, 7, 4, color);
      }
      box(ctx, 294, 219, 54, 7, "#ddd2b0");
      break;
    case "impel":
      box(ctx, 219, 55, 202, 158, "#6b3031");
      box(ctx, 246, 36, 149, 27, "#8a3c36");
      box(ctx, 285, 14, 73, 27, "#633032");
      for (let x = 230; x < 414; x += 23) {
        box(ctx, x, 82, 9, 112, "#4b282c");
        box(ctx, x + 11, 91, 5, 104, "#b9956c");
      }
      box(ctx, 288, 165, 63, 48, "#3b2525");
      box(ctx, 307, 151, 25, 16, "#c19d70");
      break;
    case "whiskey":
      for (const [x, y] of [[126, 122], [187, 162], [439, 123], [496, 167], [365, 72]]) {
        box(ctx, x + 11, y, 14, 62, "#52884a");
        box(ctx, x, y + 17, 12, 23, "#619857");
        box(ctx, x + 23, y + 27, 11, 24, "#619857");
        box(ctx, x + 4, y - 7, 26, 9, "#7ca55e");
      }
      for (const [x, y] of [[249, 146], [328, 132], [283, 179]]) building(ctx, x, y, 45, 42, "#b57849", "#dbc298");
      break;
    case "water7":
      drawWater7Landmarks(ctx);
      break;
    case "ennies":
      box(ctx, 226, 104, 188, 106, "#d7d1b8");
      box(ctx, 249, 76, 142, 37, "#ece5cb");
      box(ctx, 276, 49, 88, 31, "#c9c1a8");
      box(ctx, 304, 17, 31, 37, "#e6dfc7");
      for (let x = 238; x < 411; x += 25) box(ctx, x, 119, 13, 20, "#a8a38e");
      box(ctx, 299, 144, 42, 66, "#71533b");
      box(ctx, 446, 53, 6, 63, "#d9b45e");
      box(ctx, 430, 49, 38, 6, "#d9b45e");
      break;
    case "sabaody":
      drawSabaodyLandmarks(ctx);
      break;
    case "wano":
      building(ctx, 242, 109, 156, 100, "#71513e", "#d1b982");
      for (const [x, y, w] of [[255, 88, 130], [276, 67, 87], [295, 46, 49]]) {
        box(ctx, x, y, w, 17, "#913d37");
        box(ctx, x - 10, y + 14, w + 20, 5, "#d8bf82");
      }
      box(ctx, 269, 192, 102, 18, "#5d3c2b");
      break;
    case "onyigashima":
      box(ctx, 223, 121, 194, 91, "#62534b");
      box(ctx, 250, 83, 141, 72, "#776158");
      box(ctx, 204, 65, 38, 83, "#807069");
      box(ctx, 398, 65, 38, 83, "#807069");
      box(ctx, 206, 54, 11, 34, "#ddd2b8");
      box(ctx, 427, 54, 11, 34, "#ddd2b8");
      box(ctx, 265, 164, 112, 13, "#342b2a");
      for (let x = 273; x < 369; x += 16) box(ctx, x, 164, 6, 8, "#d5c7aa");
      break;
    case "paradise":
      box(ctx, 210, 201, 220, 5, "#7e9c9b");
      box(ctx, 275, 113, 91, 89, "#8c8063");
      box(ctx, 292, 91, 56, 26, "#bda977");
      box(ctx, 307, 72, 26, 22, "#e1c98b");
      box(ctx, 234, 224, 172, 5, "#c3a46b");
      break;
    case "new-world":
      box(ctx, 164, 185, 116, 39, "#666c76");
      box(ctx, 193, 159, 74, 29, "#848992");
      box(ctx, 370, 175, 112, 48, "#535d69");
      box(ctx, 397, 140, 63, 39, "#767f8b");
      box(ctx, 284, 147, 74, 76, "#815b40");
      box(ctx, 309, 131, 25, 18, "#d7b96a");
      box(ctx, 267, 229, 108, 5, "#91afb4");
      break;
    case "weatheria":
      for (const [x, y, w, h] of [[148, 117, 126, 34], [225, 88, 161, 41], [345, 122, 147, 34]]) {
        box(ctx, x, y, w, h, "#edf3e6");
        box(ctx, x + 18, y - 12, w - 36, 20, "#fffdf1");
      }
      building(ctx, 266, 136, 102, 69, "#d9cba4", "#e9e5d3");
      box(ctx, 312, 103, 8, 35, "#6e8f9a");
      box(ctx, 294, 108, 46, 5, "#8ab7c6");
      box(ctx, 303, 92, 26, 5, "#8ab7c6");
      break;
    case "karakuri":
      building(ctx, 230, 114, 179, 91, "#555d66", "#9aa4a6");
      for (const [x, y, size] of [[259, 85, 36], [343, 78, 46], [409, 130, 30]]) {
        box(ctx, x, y, size, size, "#b18a4d");
        box(ctx, x + 8, y + 8, size - 16, size - 16, "#60787b");
        box(ctx, x + size / 2 - 2, y + size / 2 - 2, 4, 4, "#d7c58d");
      }
      box(ctx, 283, 92, 7, 23, "#82918e");
      box(ctx, 371, 102, 7, 13, "#82918e");
      break;
    case "namakura":
      box(ctx, 236, 144, 170, 68, "#78766e");
      box(ctx, 256, 113, 130, 35, "#8c897e");
      box(ctx, 277, 93, 88, 25, "#9e9989");
      box(ctx, 218, 133, 34, 79, "#615e56");
      box(ctx, 388, 121, 33, 91, "#656259");
      box(ctx, 287, 157, 69, 55, "#443c34");
      box(ctx, 300, 170, 42, 42, "#a59270");
      break;
    case "rusty":
      for (const [x, y, w] of [[116, 164, 145], [386, 175, 132], [248, 125, 160]]) {
        box(ctx, x, y, w, 17, "#614737");
        box(ctx, x + 17, y + 17, w - 34, 8, "#403b38");
        box(ctx, x + w / 2 - 3, y - 54, 6, 55, "#684936");
        box(ctx, x + w / 2 + 3, y - 45, 39, 36, "#c9c1ad");
        box(ctx, x + w / 2 + 3, y - 45, 4, 36, "#6d5943");
      }
      box(ctx, 175, 124, 28, 40, "#574338");
      box(ctx, 437, 146, 26, 29, "#594438");
      break;
  }
}

export function drawIslandSceneContext(ctx, island, character, now = 0) {
  const scene = island.localScene;
  const isWater7 = island.id === "water7";
  const isSabaody = island.id === "sabaody";
  const hasLandmark = Boolean(scene.landmark);
  const palette = PALETTES[scene.theme] || PALETTES.green;
  const seed = scene.seed;
  ctx.imageSmoothingEnabled = false;
  ctx.filter = "saturate(.76) contrast(1.04)";
  const mar = linearSuave(ctx, 0, 0, 0, 400, [[0, "#334f58"], [.55, "#263e48"], [1, "#192e38"]]);
  ctx.fillStyle = mar || "#263e48";
  ctx.fillRect(0, 0, 640, 400);
  for (let y = 28; y < 400; y += 43) {
    for (let x = 18 + ((y + seed) % 4) * 17; x < 640; x += 91) {
      box(ctx, x, y, 17, 1, (x + y + seed) % 3 ? "rgba(151,177,177,.15)" : "rgba(192,202,190,.18)");
    }
  }

  // Una costa continua reemplaza la cuadrícula de pavimento repetida en todas
  // las escenas; cada hito se asienta sobre tierra y roca, no sobre un rectángulo.
  oval(ctx, 322, 158, 296, 132, "rgba(4,13,20,.48)");
  coastline(ctx, 320, 145, 292, 130, palette.earth, "#172c35", 2, seed);
  coastline(ctx, 320, 138, 284, 121, palette.land, "#9b8060", 8, seed + 13);
  oval(ctx, 320, 120, 236, 82, "rgba(204,207,177,.08)");
  oval(ctx, 204, 174, 76, 35, "rgba(35,61,49,.16)");
  oval(ctx, 435, 151, 84, 40, "rgba(199,195,159,.09)");
  // Marcas topográficas sobrias, espaciadas y sin tapizar el terreno.
  if (ctx.beginPath && ctx.ellipse && ctx.stroke) {
    for (const [rx, ry, y] of [[226, 85, 130], [155, 55, 132]]) {
      ctx.beginPath();
      ctx.ellipse(320, y, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.91);
      ctx.strokeStyle = "rgba(223,216,185,.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (isWater7) {
    drawWater7Landmarks(ctx);
  } else if (isSabaody) {
    drawSabaodyLandmarks(ctx);
  } else if (!hasLandmark) {
    box(ctx, 27, 21, 15, 217, "#656b65");
    box(ctx, 598, 21, 15, 217, "#656b65");
    box(ctx, 30, 10, 580, 17, "#6c7774");
    for (let x = 33; x < 610; x += 24) box(ctx, x, 5, 14, 10, "#85918c");
    box(ctx, 170, 272, 300, 21, "#74523a");
    for (let x = 172; x < 466; x += 14) box(ctx, x, 275, 11, 15, "#aa7e52");
    for (const x of [190, 450]) {
      box(ctx, x, 290, 40, 62, "#694732");
      for (let y = 292; y < 350; y += 9) box(ctx, x + 3, y, 34, 7, "#b08354");
    }
    ship(ctx, 92, 317, "#f4b41a");
    ship(ctx, 495, 322, "#e6ded2");
  }
  if (!hasLandmark) {
    for (const [from, to] of [[{ x: 150, y: 145 }, { x: 320, y: 272 }], [{ x: 320, y: 272 }, { x: 490, y: 145 }], [{ x: 320, y: 272 }, { x: 320, y: 215 }]]) {
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8);
      for (let step = 0; step <= steps; step++) {
        const progress = step / Math.max(1, steps);
        box(ctx, from.x + (to.x - from.x) * progress - 3, from.y + (to.y - from.y) * progress - 2, 6, 5, "#a98b63");
      }
    }
  }

  const arch = scene.architecture;
  if (!hasLandmark) {
    building(ctx, 65, 65, 96, 68, "#a9503b", "#e7d19f");
    building(ctx, 473, 65, 96, 68, "#82624a", "#d9c5a1");
    building(ctx, 56, 179, 78, 51, "#9e5e47", "#ddc59a");
    building(ctx, 506, 179, 78, 51, "#997850", "#d4c2a1");
    box(ctx, 99, 52, 29, 11, "#704c32");
    box(ctx, 102, 54, 23, 6, "#e1b95f");
    box(ctx, 507, 52, 28, 11, "#704c32");
    box(ctx, 510, 54, 22, 6, "#82b99a");
  }

  if (hasLandmark) {
    if (!isWater7 && !isSabaody) drawIslandLandmark(ctx, island.id);
  } else if (arch === "fortress" || island.id === "ennies") {
    building(ctx, 225, 59, 190, 101, "#667a83", "#adb7ae");
    box(ctx, 270, 38, 100, 32, "#889897");
    box(ctx, 305, 13, 28, 49, "#aab7b2");
    box(ctx, 318, 0, 3, 19, "#4a3b2b");
    box(ctx, 321, 3, 25, 9, "#e7e9d8");
    box(ctx, 327, 5, 10, 5, "#537d9a");
    for (let x = 228; x < 415; x += 21) box(ctx, x, 50, 13, 12, "#778b8d");
  } else if (arch === "loguetown") {
    building(ctx, 216, 43, 208, 75, "#a86e58", "#e3d4b8");
    box(ctx, 253, 139, 134, 57, "#989b94");
    for (let x = 261; x < 385; x += 16) box(ctx, x, 146, 12, 45, "#c3c0ac");
    box(ctx, 297, 151, 46, 27, "#73533d");
    box(ctx, 304, 126, 4, 30, "#4f392e");
    box(ctx, 332, 126, 4, 30, "#4f392e");
    box(ctx, 304, 126, 32, 4, "#4f392e");
  } else if (arch === "baratie") {
    box(ctx, 225, 80, 190, 77, "#78513b");
    box(ctx, 210, 111, 220, 28, "#b9844e");
    box(ctx, 191, 99, 25, 52, "#b9844e");
    building(ctx, 260, 64, 120, 55, "#527c84", "#e5ca8d");
  } else if (arch === "arlong" || island.id === "wano") {
    building(ctx, 244, 69, 152, 86, "#a54238", "#6b9da3");
    box(ctx, 232, 60, 176, 12, "#b7493b");
    box(ctx, 254, 44, 132, 16, "#bd5b41");
    tree(ctx, 430, 171, "#508e55", true);
  } else {
    building(ctx, 245, 65, 150, 90, arch === "sky" ? "#d9cba4" : "#b85a41", "#e7d09c");
    if (arch === "foosha") {
      box(ctx, 413, 66, 12, 70, "#ad8058");
      box(ctx, 397, 79, 45, 5, "#e6d3a6");
      box(ctx, 416, 59, 5, 45, "#e6d3a6");
    } else tree(ctx, 410, 155, "#4c8d60", true);
  }
  if (!hasLandmark) {
    box(ctx, 388, 232, 26, 17, "#6c3e2d");
    box(ctx, 390, 226, 22, 8, "#bc8641");
    box(ctx, 399, 235, 5, 6, "#f4b41a");
  }
  // Characters and points of interest retain their intentional UI colors.
  ctx.filter = "none";
  (island.npcs || []).forEach((npc, index) => {
    const position = localWaypointPosition(island, index, now);
    const x = position.x - 12;
    const y = position.y - 16;
    box(ctx, x + 7, y + 27, 16, 3, "rgba(0,0,0,.25)");
    drawPixelAvatar(ctx, npcAppearanceFor(npc.name) || npc, { x, y, scale: .4, size: 64, fullBody: true, time: now });
  });
  (island.pois || []).forEach((poi) => {
    const canRead = character?.race === "threeeye" ||
        /(archaeolog|arqueolog)/i.test(normalizeText(character?.profession)) ||
        (character?.inventory?.items || []).some((item) => /ancient (?:cipher )?(?:tome|primer)|tomo de glifos|tomo antiguo|manual de glifos/i.test(String(item)));
    if (poi.type === "poneglyph" && !canRead) {
      const x = Number(poi.x);
      const y = Number(poi.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      box(ctx, x - 8, y - 12, 16, 24, "#625f58");
      box(ctx, x - 6, y - 15, 12, 4, "#817d72");
      box(ctx, x - 5, y - 7, 2, 2, "#c4b8a0");
      box(ctx, x + 1, y - 2, 3, 2, "#b9ad96");
      box(ctx, x - 3, y + 4, 2, 2, "#d0c3a9");
      box(ctx, x - 10, y + 12, 20, 3, "#454b4a");
      return;
    }
    const colors = {
      tavern: "#d27d47", restaurant: "#da9c48", market: "#e5bd63",
      weapon_shop: "#c7a2c2", base: "#849aa3", plaza: "#d2c49d",
      dock: "#c18e55", shipyard: "#9db4a0", kitchen: "#c77b5d"
    };
    const x = Number(poi.x);
    const y = Number(poi.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (poi.type === "poneglyph") {
      const glyphColor = ({ blue: "#3d8cff", red: "#e25252", gold: "#f4b41a" })[poi.glyphType] || "#3d8cff";
      box(ctx, x - 8, y - 12, 16, 24, "#625f58");
      box(ctx, x - 6, y - 15, 12, 4, "#817d72");
      box(ctx, x - 5, y - 7, 2, 2, glyphColor);
      box(ctx, x + 1, y - 2, 3, 2, glyphColor);
      box(ctx, x - 3, y + 4, 2, 2, glyphColor);
      box(ctx, x - 10, y + 12, 20, 3, "#454b4a");
      return;
    }
    const color = colors[poi.type] || "#f4b41a";
    box(ctx, x - 5, y - 5, 12, 12, "#18263a");
    box(ctx, x - 3, y - 3, 8, 8, color);
    if (ctx.fillText) {
      const labels = { tavern: "TABERNA", inn: "POSADA", market: "MERCADO", restaurant: "COMEDOR", base: "BASE", boss_lair: "GUARIDA", dock: "MUELLE", weapon_shop: "ARMAS", kitchen: "COCINA", shipyard: "ASTILLERO", plaza: "PLAZA" };
      const label = labels[poi.type];
      if (label) {
        const signX = x - 18, signY = y - 17;
        box(ctx, signX, signY, 38, 9, "#493727");
        box(ctx, signX + 1, signY + 1, 36, 7, "#b68c50");
        ctx.fillStyle = "#211b16";
        ctx.font = "bold 5px monospace";
        ctx.textAlign = "center";
        ctx.fillText(label, x + 1, signY + 6, 34);
      }
    }
  });
  if (character) {
    const action = avatarAction(character);
    const position = avatarScenePosition(island.id, character.id, action, character.location?.scenePosition);
    box(ctx, position.x - 21, position.y + 4, 42, 7, "rgba(0,0,0,.25)");
    drawPixelAvatar(ctx, character.avatarConfig || character.appearance, {
      x: position.x - 32, y: position.y - 62, scale: 1, size: 64, fullBody: true, action, time: now,
      equipment: character.equipped, emotion: avatarEmotion(character)
    });
  }
  // Viñeta suave de estudio: cierra la escena con profundidad (32-bit)
  const vina = radialSuave(ctx, 320, 176, 170, 430, "rgba(0,0,0,0)", "rgba(3,10,22,.16)");
  if (vina) {
    ctx.fillStyle = vina;
    ctx.fillRect(0, 0, 640, 400);
  }
}

export function drawIslandScene(canvas, island, character) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo inicializar la vista de isla.");
  drawIslandSceneContext(ctx, island, character);
}
