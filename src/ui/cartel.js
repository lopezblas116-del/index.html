// ═══ EL CARTEL WANTED COMPARTIBLE ═══
// El artefacto que todo fan sueña desde niño, ahora con TU alma adentro:
// cuando la recompensa da un salto que el mundo tiene que ver, el cartel se
// estampa a pantalla completa — pergamino, retrato pixel, epíteto y berries —
// y se guarda como PNG en vertical (1080×1528), listo para el TikTok.
// Al morir, el mismo cartel es el epítafio: el mar lo recuerda.
//
// Puro y testeable: umbralCartel / epitetoPara / dibujaCartel no tocan el DOM.
// La escena (abrirCartel) vive solo en el navegador; drawFlag se importa
// dinámicamente porque ui.js arrastra media casa y en tests no la necesitamos.
import { drawPixelAvatar } from "../island_renderer.js";

const ANCHO = 1080, ALTO = 1528; // 2:3 vertical — el formato del teléfono
const fmt = (n) => new Intl.NumberFormat("es-ES").format(Number(n) || 0);

// ── puro: cuándo el cartel SE ESTAMPA y cuándo solo suena el aviso ──────────
// "primero": tu primera recompensa (el mundo ya te tiene en su lista).
// "grande": la recompensa al menos se duplica (la leyenda crece).
// "nada": subida menor — el toast del HUD alcanza.
export function umbralCartel(prev, next) {
  const a = Number(prev) || 0, b = Number(next) || 0;
  if (b <= 0) return "nada";
  if (a <= 0) return "primero";
  if (b >= a * 2) return "grande";
  return "nada";
}

// ── puro: el epíteto sale del sueño elegido, nunca inventado ────────────────
const EPITETOS = {
  Libertad: "El Que No Se Dobla",
  Poder: "La Tormenta Que Crece",
  Riqueza: "El Cofre Andante",
  Fama: "La Leyenda Que Camina",
  Lazos: "El Corazón de la Flota",
  Conocimiento: "El Ojo del Siglo Perdido",
  Destrucción: "El Vendaval Rojo",
};
export function epitetoPara(dream) {
  const clave = String(dream || "").trim();
  return EPITETOS[clave] || "El Rumbo Sin Mapa";
}

// ── puro: el pintor del pergamino (mismo dibujo para pantalla y PNG) ─────────
// opts: { epiteto, bounty, causa, epitafio, flag, appearance, name, tripulacion }
export function dibujaCartel(canvas, data = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const W = canvas.width, H = canvas.height;
  const azar = mulberry32(0xC4A7E5); // grano determinista: el mismo pergamino siempre
  const TINTA = "#261f16", ORO = "#7a5c22", ROJO = "#a3271f";

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;

  // pergamino: base cálida + grano + viñeta de borde quemado
  ctx.fillStyle = "#e7dcc1";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(154,124,72,0.16)";
  for (let i = 0; i < 2600; i++) ctx.fillRect(azar() * W, azar() * H, 1 + azar() * 2, 1);
  const quema = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
  quema.addColorStop(0, "rgba(120,90,40,0)");
  quema.addColorStop(1, "rgba(72,52,22,0.36)");
  ctx.fillStyle = quema;
  ctx.fillRect(0, 0, W, H);

  // marco doble del gobierno
  ctx.strokeStyle = TINTA; ctx.lineWidth = 10;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  const centro = W / 2;
  ctx.textAlign = "center";

  // WANTED — la palabra que atraviesa mares
  ctx.fillStyle = TINTA;
  ctx.font = "400 188px Anton, 'Arial Narrow', sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("WANTED", centro, 296);
  ctx.font = "400 44px Anton, 'Arial Narrow', sans-serif";
  ctx.fillText("DEAD OR ALIVE", centro, 364);

  // retrato pixel: 64 px escalados sin suavizar (el pixel art se respeta)
  const FOTO = 380, FY = 420;
  ctx.fillStyle = "#0b1329";
  ctx.fillRect(centro - FOTO / 2, FY, FOTO, FOTO);
  const retrato = document.createElement("canvas");
  retrato.width = 64; retrato.height = 64;
  const rctx = retrato.getContext("2d");
  if (rctx && data.appearance) {
    drawPixelAvatar(rctx, data.appearance, { size: 64, equipment: data.equipped || {}, time: 0 });
    ctx.drawImage(retrato, centro - FOTO / 2 + (FOTO - 64 * (FOTO / 64)) / 2, FY, FOTO, FOTO);
  }
  ctx.strokeStyle = TINTA; ctx.lineWidth = 6;
  ctx.strokeRect(centro - FOTO / 2, FY, FOTO, FOTO);

  // nombre + epíteto
  ctx.fillStyle = TINTA;
  const nombre = String(data.name || "Aventurero").slice(0, 22);
  ctx.font = "400 " + (nombre.length > 14 ? 82 : 102) + "px Anton, 'Arial Narrow', sans-serif";
  ctx.fillText(nombre.toUpperCase(), centro, FY + FOTO + 118);
  ctx.font = "italic 700 46px Georgia, serif";
  ctx.fillText("« " + String(data.epiteto || "El Rumbo Sin Mapa") + " »", centro, FY + FOTO + 186);

  // la recompensa: la cifra que recorren los mares
  ctx.font = "400 74px Anton, 'Arial Narrow', sans-serif";
  ctx.fillStyle = TINTA;
  ctx.fillText("฿ " + fmt(data.bounty), centro, FY + FOTO + 300);

  // banda de la ley: el sello rojo del mundo
  ctx.fillStyle = ROJO;
  ctx.fillRect(centro - 330, FY + FOTO + 344, 660, 84);
  ctx.fillStyle = "#f2e6c8";
  ctx.font = "400 56px Anton, 'Arial Narrow', sans-serif";
  ctx.fillText(data.epitafio ? "FALLECIÓ EN EL MAR" : "MUERTO O VIVO", centro, FY + FOTO + 402);

  const pieY = FY + FOTO + 344 + 84; // bajo la banda roja: 1228
  if (data.epitafio) {
    ctx.fillStyle = "rgba(227,218,193,0.5)"; // el tiempo pasa por encima del cartel viejo
    ctx.fillRect(0, 0, W, H);
    // el linaje vuelve a la tinta: lo que sigue es fresco
    ctx.fillStyle = TINTA;
    ctx.font = "italic 700 44px Georgia, serif";
    ctx.fillText("EL MAR LO RECUERDA", centro, pieY + 50);
    // la causa se envuelve: el marco del gobierno no se negocia
    ctx.font = "600 34px Manrope, sans-serif";
    ctx.fillStyle = "#4a3d28";
    const palabras = String(data.causa || "Causa desconocida").split(/\s+/);
    const lineas = [""];
    for (const palabra of palabras) {
      const intento = lineas[lineas.length - 1] ? lineas[lineas.length - 1] + " " + palabra : palabra;
      if (intento.length > 40 && lineas[lineas.length - 1]) lineas.push(palabra);
      else lineas[lineas.length - 1] = intento;
    }
    for (const [i, linea] of lineas.slice(0, 2).entries()) ctx.fillText(linea, centro, pieY + 96 + i * 40);
  }

  // pie: bandera izada, gobierno y tripulación (nada pisa nada)
  const banderaY = data.epitafio ? pieY + 156 : pieY + 32;
  const banderaH = data.epitafio ? 86 : 94;
  ctx.fillStyle = "#0b1329";
  ctx.fillRect(centro - 75, banderaY, 150, banderaH);
  ctx.strokeStyle = TINTA; ctx.lineWidth = 4;
  ctx.strokeRect(centro - 75, banderaY, 150, banderaH);
  if (data.flag && data._drawFlag) {
    data._drawFlag(ctx, data.flag, centro - 75, banderaY, 150, banderaH);
  }
  if (!data.epitafio) {
    ctx.fillStyle = ORO;
    ctx.font = "700 34px Manrope, sans-serif";
    ctx.fillText("GOBIERNO MUNDIAL · MARINA", centro, banderaY + 152);
    if (data.tripulacion) {
      ctx.fillStyle = TINTA;
      ctx.font = "800 40px Manrope, sans-serif";
      ctx.fillText("⚓ " + String(data.tripulacion).slice(0, 26), centro, banderaY + 204);
    }
  }
  return true;
}

// ── la escena: pantalla completa, estampado, sello y botones ────────────────
let personajeActual = null;

export function definirCartelPersonaje(c) { personajeActual = c || null; }

function estaReducido() {
  return document.body?.classList?.contains("reduced-motion")
    || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
}

export async function abrirCartel(opts = {}) {
  const c = personajeActual || opts.character;
  // el guard mira el DOM, no un flag: si algo sacó la escena de la pantalla,
  // el siguiente estampado puede entrar igual
  if (!c || typeof document === "undefined" || document.getElementById("cartel-escena")) return;
  const epitafio = Boolean(opts.epitafio);
  // la cifra del cartel: la que el mundo anunció; si no, la que lleva el alma
  const bounty = opts.bounty != null
    ? Math.max(0, Number(opts.bounty) || 0)
    : Math.max(0, Number(c.bounty) || 0);

  // la bandera se pinta con la misma tela del juego (import tardío: solo aquí)
  let drawFlagAdaptado = null;
  try {
    const { drawFlag } = await import("./ui.js");
    if (typeof drawFlag === "function") {
      drawFlagAdaptado = (ctx, flag, x, y, w, h) => {
        ctx.save();
        ctx.translate(x, y);
        drawFlag(ctx, flag, w, h, 0);
        ctx.restore();
      };
    }
  } catch { /* sin bandera importable, el cartel sale sin tela */ }

  // fuente de la leyenda: Anton ya viaja con el juego
  try { await document.fonts.load("400 188px Anton"); } catch { /* serif alcanza */ }

  const lienzo = document.createElement("canvas");
  lienzo.width = ANCHO; lienzo.height = ALTO;
  lienzo.className = "cartel-lienzo";
  dibujaCartel(lienzo, {
    appearance: c.appearance, equipped: c.equipped, name: c.name,
    epiteto: epitetoPara(c.soulCard?.dream || c.dream), bounty,
    tripulacion: c.flag?.tripulacion || "", flag: c.flag || null,
    _drawFlag: drawFlagAdaptado, epitafio, causa: opts.causa || "",
  });

  const escena = document.createElement("div");
  escena.id = "cartel-escena";
  escena.setAttribute("role", "dialog");
  escena.setAttribute("aria-modal", "true");
  escena.setAttribute("aria-label", epitafio ? "Cartel en memoria del capitán" : "Cartel de recompensa");
  const sello = document.createElement("div");
  sello.className = "cartel-sello";
  sello.setAttribute("aria-hidden", "true");
  sello.textContent = epitafio ? "EL MAR\nLO RECUERDA" : "SE APLICA\nLA LEY";
  sello.style.whiteSpace = "pre-line";
  const botones = document.createElement("div");
  botones.className = "cartel-botones";
  const guardar = document.createElement("button");
  guardar.type = "button";
  guardar.className = "one-hud-action sao-primary";
  guardar.textContent = epitafio ? "📸 Guardar memoria" : "📸 Guardar cartel";
  guardar.addEventListener("click", () => guardarPng(lienzo, c, epitafio));
  const seguir = document.createElement("button");
  seguir.type = "button";
  seguir.className = "one-hud-action";
  seguir.textContent = epitafio ? "Continuar el linaje" : "Seguir navegando";
  seguir.addEventListener("click", cerrar, { once: false });
  botones.append(guardar, seguir);
  const marco = document.createElement("div");
  marco.className = "cartel-marco";
  marco.append(lienzo, sello, botones);
  escena.append(marco);
  document.body.append(escena);
  if (!estaReducido()) {
    requestAnimationFrame(() => escena.classList.add("sacudon"));
    const detiene = () => escena.classList.remove("sacudon");
    escena.addEventListener("animationend", detiene, { once: true });
  }
  seguir.focus();

  function cerrar() {
    if (!escena.isConnected) return;
    escena.remove();
    document.removeEventListener("keydown", enEscape);
  }
  const enEscape = (e) => { if (e.key === "Escape") cerrar(); };
  document.addEventListener("keydown", enEscape);
  escena.addEventListener("click", (e) => { if (e.target === escena) cerrar(); });
}

function guardarPng(lienzo, c, epitafio) {
  try {
    const nombre = String(c?.name || "capitan").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || "capitan";
    const a = document.createElement("a");
    a.href = lienzo.toDataURL("image/png");
    a.download = (epitafio ? "memoria-" : "wanted-") + nombre + ".png";
    a.click();
  } catch { /* un navegador privado sin descargas no rompe la escena */ }
}

// ── los disparadores, solo en navegador ──────────────────────────────────────
if (typeof window !== "undefined") {
  // el salto de recompensa: game.js ya emite el aviso; acá decidimos si se estampa
  window.addEventListener("onepiece:hud-wanted", (event) => {
    const siguiente = Number(event.detail?.bounty) || 0;
    let anterior = 0;
    try { anterior = Number(localStorage.getItem("one_cartel_previo")) || 0; } catch { /* sin storage, sin historial */ }
    const salto = umbralCartel(anterior, siguiente);
    try { localStorage.setItem("one_cartel_previo", String(siguiente)); } catch { /* sin storage */ }
    if (salto === "primero" || salto === "grande") abrirCartel({ motivo: salto, bounty: siguiente });
    // la subida menor sigue siendo noticia: el toast del HUD ya la cuenta
  });
  // tocar el cartel chico del alma: el cartel grande, siempre disponible
  document.addEventListener("onepiece:cartel-abrir", () => abrirCartel({ motivo: "vista" }));
  // la muerte: el cartel vuelve como epítafio antes de la pantalla del linaje
  document.addEventListener("onepiece:cartel-epitafio", (event) => {
    abrirCartel({ epitafio: true, causa: event.detail?.causa || "" });
  });
}

// grano determinista: mismo pergamino en cada estampado
function mulberry32(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
