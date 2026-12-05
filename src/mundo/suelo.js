// EL SUELO COMPARTIDO (#13): UN modelo de terreno para UI y simulación.
// Antes cada frente movía almas sin consultar el paisaje: se caminaba sobre
// canales, se aparecía dentro de una casa. Aquí vive la verdad del suelo:
// agua (canales de Water 7), cajas de casas y el snap al borde del obstáculo.
// Módulo puro: lo importan mapa.js (tap-to-walk) y simulacion.js (llegadas).
(function (G) {
  'use strict';
  const S = (G.SUELO = G.SUELO || {});

  // ¿hay agua en (ix, iy) [unidades de isla]?
  // Hoy: los canales de Water 7 — el canal recto al puerto y el anillo elíptico.
  // El puente de madera sobre el canal recto es suelo seco: se cruza por él.
  S.aguaIsla = function (i, ix, iy) {
    if (i.id !== 'water7') return false;
    const r = i.r;
    // canal recto al puerto: franja vertical |x|<0.08r, y∈[0.42r, 0.92r]
    if (ix >= -0.08 * r && ix <= 0.08 * r && iy >= 0.42 * r && iy <= 0.92 * r) {
      // el puente (rc(-0.12r, 0.5r, 0.24r, 0.06r)) cruza el canal: seco
      if (ix >= -0.13 * r && ix <= 0.13 * r && iy >= 0.48 * r && iy <= 0.58 * r) return false;
      return true;
    }
    // anillo elíptico de canales: elipse centrada (0, 0.1r), radios (0.61r, 0.38r)
    // con agua en la banda del trazo (±0.065r) — cerca de e=1 hay agua
    const e = Math.hypot(ix / (0.61 * r), (iy - 0.1 * r) / (0.38 * r));
    if (Math.abs(e - 1) < 0.105) return true;
    return false;
  };

  // ¿la punta pisa una casa? Mismas cajas que usa la exclusión de árboles en
  // layoutIsla: ancho 7.4·s, alto desde y−12.2·s hasta y+2.6·s (unidades isla)
  S.casaIsla = function (i, ix, iy, casas) {
    for (const c of casas || []) {
      if (ix > c.x - 7.4 * c.s && ix < c.x + 7.4 * c.s &&
          iy + 2.2 > c.y - 12.2 * c.s && iy < c.y + 2.8 * c.s) return true;
    }
    return false;
  };

  // ¿(nx, ny) [espacio de caminata normalizado] es pisable? Agua + casas.
  S.pisableIsla = function (i, nx, ny, casas) {
    const ix = nx * i.r * 0.7, iy = ny * i.r * 0.5;
    return !S.aguaIsla(i, ix, iy) && !S.casaIsla(i, ix, iy, casas);
  };

  // El punto pisable más cercano hacia el corazón de la isla: si el destino cae
  // en agua o dentro de una casa, se camina desde el punto hacia el centro en
  // pasos chicos hasta encontrar suelo. El capitán llega al BORDE del
  // obstáculo — se moja jamás (issue #13).
  S.sueloCerca = function (i, nx, ny, casas) {
    if (S.pisableIsla(i, nx, ny, casas)) return { x: nx, y: ny };
    let bx = nx, by = ny;
    for (let t = 1; t >= 0.06; t -= 0.06) {
      const cx = nx * t, cy = ny * t; // hacia el centro (0,0)
      bx = cx; by = cy;
      if (S.pisableIsla(i, cx, cy, casas)) return { x: cx, y: cy };
    }
    return { x: 0, y: 0 }; // imposible pisar: plaza central
  };

  // Para la SIMULACIÓN: las llegadas y paseos asignan posiciones al azar —
  // se valida contra el agua (los rangos ±0.6 nunca alcanzan las casas:
  // quedan dentro de la plaza interior). Devuelve la posición seca más cercana.
  S.posSeca = function (i, nx, ny) {
    if (!S.aguaIsla(i, nx * i.r * 0.7, ny * i.r * 0.5)) return { x: nx, y: ny };
    for (let t = 1; t >= 0.08; t -= 0.08) {
      const cx = nx * t, cy = ny * t;
      if (!S.aguaIsla(i, cx * i.r * 0.7, cy * i.r * 0.5)) return { x: cx, y: cy };
    }
    return { x: 0, y: 0 };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
