// ═══ LOS COFRES DEL CAPITÁN ═══
// El modo caminar tenía suelo (#13) pero no tenía META: se caminaba porque sí.
// Cada isla esconde de 0 a 2 cofres enterrados, GENERADOS DE FORMA DETERMINISTA
// desde la semilla de la isla — mismo mundo, mismos escondites, siempre. Nadie
// los marca en el mapa: en modo caminar solo se ve una ✕ tenue sobre la arena.
// Al llegar caminando al punto, el capitán cava: berries + a veces un fragmento
// de mapa que nombra OTRA isla con cofre pendiente (la cadena del tesoro).
// El otorgamiento vive en main.js (evento «onepiece:cofre-dug»): el mapa solo
// DETECTA, la partida es dueña del botín y del registro de lo cavado.

// hash determinista: la misma isla produce la misma semilla en cualquier arranque
function semillaIsla(id) {
  let h = 2166136261;
  const texto = String(id || "?");
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// PRNG mulberry32: chico, rápido, determinista — el mismo de las semillas del mundo
function rng32(semilla) {
  let a = semilla >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function claveCofre(islaId, idx) {
  return `${islaId}:${idx}`;
}

// pure y testeable: dado un registro (array de claves), marca y responde si era nuevo
export function marcarCavado(registro, clave) {
  if (!Array.isArray(registro)) return false;
  if (registro.includes(clave)) return false;
  registro.push(clave);
  return true;
}

// botín por escala de isla: r grande = isla rica — acotado para no romper la economía.
// ESCALA REAL: los r del mundo son px del mapa (~20 chica, ~46 gigante), no ratios.
export function botinDe(isl, azar) {
  const r = Number(isl?.r) || 20;
  const escala = Math.min(1, r / 42);
  const base = Math.round(70 + 150 * escala);
  const variacion = Math.round(40 * (azar() * 2 - 1)); // ±40
  return Math.max(30, base + variacion);
}

// cuántos cofres tiene la isla: las chicas a veces no tienen ninguno (el mar no reparte parejo)
export function cuantosCofres(isl, azar) {
  const r = Number(isl?.r) || 20;
  if (r < 26) return azar() < 0.45 ? 1 : 0;
  if (r < 34) return azar() < 0.75 ? 1 : 0;
  return azar() < 0.55 ? 2 : 1;
}

/**
 * Cofres deterministas de una isla, en coords normalizadas del suelo (como u.pos).
 * deps: { pisable(isl, x, y, obstaculos), obstaculos(isl) } — el mapa pasa
 * G.SUELO.pisableIsla y layoutIsla; los tests pasan cuchas falsas.
 * El azar es el de la semilla de la isla: NADA de Math.random en el mundo.
 */
export function generarCofres(isl, deps) {
  const pisable = deps?.pisable || (() => true);
  const obstaculos = deps?.obstaculos || (() => []);
  const azar = rng32(semillaIsla(isl?.id));
  const total = cuantosCofres(isl, azar);
  const obst = obstaculos(isl);
  const cofres = [];
  let intentos = 0;
  while (cofres.length < total && intentos < 60) {
    intentos++;
    // candidata uniforme dentro de la elipse interna (r*0.62, r*0.44): piso caminable,
    // lejos del borde mojado y del centro atestado de edificios
    const ang = azar() * Math.PI * 2;
    const rad = Math.sqrt(azar()) * 0.62;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad * (0.44 / 0.62);
    if (!pisable(isl, x, y, obst)) continue;
    // sin cofres encima de casas: el punto debe quedar fuera del radio de cada obstáculo
    const sobreObstaculo = obst.some((o) => {
      const dx = x - o.x, dy = y - o.y;
      const rx = (o.w || 0.05) / 2 + 0.02, ry = (o.h || 0.04) / 2 + 0.02;
      return Math.abs(dx) < rx && Math.abs(dy) < ry;
    });
    if (sobreObstaculo) continue;
    // separación entre cofres: dos ✕ juntas no se leen como dos hallazgos
    if (cofres.some((c) => Math.hypot(c.x - x, c.y - y) < 0.28)) continue;
    cofres.push({ x, y, idx: cofres.length, isl: isl.id });
  }
  return cofres;
}

/**
 * ¿Hay cofre pisable cerca de la posición del capitán? Devuelve el cofre o null.
 * Radio 0.085 en coords normalizadas — lo que el pie alcanza a «sentir».
 */
export function cofreCerca(cofres, pos, cavados) {
  if (!Array.isArray(cofres) || !pos) return null;
  let mejor = null, mejorD = 0.085;
  for (const c of cofres) {
    const d = Math.hypot(c.x - pos.x, c.y - pos.y);
    if (d < mejorD && !cavados?.includes(claveCofre(c.isl, c.idx))) { mejor = c; mejorD = d; }
  }
  return mejor;
}

// la cadena del tesoro: otra isla con cofres pendientes, elegida determinista
export function pistaDeOtraIsla(islas, cavados, excluida, azar) {
  const candidatas = (islas || []).filter((i) =>
    i && i.id !== excluida && !cavados?.some((k) => k.startsWith(`${i.id}:`)) && i.r > 0.10
  );
  if (!candidatas.length) return null;
  return candidatas[Math.floor(azar() * candidatas.length)];
}
