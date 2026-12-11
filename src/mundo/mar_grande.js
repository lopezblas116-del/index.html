import { pintaRelieve } from './relieve.js';

// ═══════════════════════════════════════════════════════════════════════
//  MAR GRANDE — el motor visual del mundo, escrito desde cero.
//  Ocupa el hueco del extinto GFX (cargaba sprites que nunca existieron):
//  todo se pinta con canvas propio y una esfera DOM/CSS, sin assets.
//
//  Las tres capas que publica:
//   · MAR.preIslas  — agua viva (olas por paralaje, blancocapas del Nuevo
//     Mundo, calma de vidrio en las Franjas) + el túnel de la Isla Gyojin
//     + el Monte Contracorriente con sus cuatro corrientes ascendentes.
//   · MAR.sobreIslas — el palacio de Mary Geoise y el sello del paso
//     prohibido, coronando el cruce de la Muralla Roja con la Gran Ruta.
//   · MAR.esfera    — el fondo y atmósfera de la vista orbital; el mapa
//     proyecta la superficie y los sellos en canvas.
// ═══════════════════════════════════════════════════════════════════════
(function (G) {
  const D = G.D;
  const MAR = (G.MAR = {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;
  // ruido determinista con semilla fija: nada de estado por frame, nada de GC
  function ruido(k) { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

  // La Red Line cruza la Gran Ruta en Reverse Mountain y, al cerrar el mapa
  // cilíndrico, en la costura donde Mary Geoise domina el paso submarino.
  const CRUCE_X = D.RL_X;
  const CRUCE_Y = D.GL_MID_Y;
  const PASO_X = D.GL_SEAM_X;
  const GYOJIN = D.ISLA.fishman || { x: PASO_X, y: CRUCE_Y + 42, r: 36 };
  const GEOISE = D.ISLA.geoise || { x: PASO_X, y: CRUCE_Y - 42, r: 33 };
  const MONTE = D.ISLA.reverse || { x: CRUCE_X, y: CRUCE_Y, r: 41 };
  const enCalma = (y) => (y >= D.CB_T && y <= D.GL_Y0) || (y >= D.GL_Y1 && y <= D.CB_B);
  const enNuevoMundo = (x) => x < CRUCE_X - 60; // mitad oeste de la Gran Ruta

  // ═══ 1. AGUA VIVA: reflejos dispersos, espuma y brillo de sol ═══
  // Cada marca depende de una celda bidimensional con jitter determinista;
  // el movimiento es continuo y las Franjas de Calma siguen siendo vidrio.
  MAR.preIslas = function (ctx, cam, ancho, alto, t) {
    const z = cam.z;
    const vx0 = cam.x - ancho / (2 * z) - 40, vx1 = cam.x + ancho / (2 * z) + 40;
    const vy0 = Math.max(0, cam.y - alto / (2 * z) - 40), vy1 = Math.min(D.H, cam.y + alto / (2 * z) + 40);
    const celdaX = 88, celdaY = 76;
    const columna0 = Math.floor(vx0 / celdaX), columna1 = Math.ceil(vx1 / celdaX);
    const fila0 = Math.floor(vy0 / celdaY), fila1 = Math.ceil(vy1 / celdaY);
    ctx.save();
    ctx.lineCap = 'round';
    for (let fila = fila0; fila <= fila1; fila++) {
      for (let columna = columna0; columna <= columna1; columna++) {
        const semilla = fila * 157.3 + columna * 269.9;
        const h = ruido(semilla);
        if (h < 0.22) continue;
        const x = columna * celdaX + ruido(semilla + 1.7) * celdaX + Math.sin(t / 2400 + h * TAU) * 5;
        const y = fila * celdaY + ruido(semilla + 3.1) * celdaY + Math.cos(t / 3100 + h * TAU) * 2.5;
        if (x < vx0 - 20 || x > vx1 + 20 || enCalma(y)) continue;
        const profundo = y < D.GL_Y0 - 60 || y > D.GL_Y1 + 60;
        const caos = y >= D.GL_Y0 && y <= D.GL_Y1;
        const nuevoMundo = enNuevoMundo(x);
        const vv = 0.5 + 0.5 * Math.sin(t / 1400 + h * TAU);
        const len = 6 + h * (caos ? 16 : 10) + vv * 4;
        const curva = (ruido(semilla + 5.9) - 0.5) * 5;
        const alpha = (profundo ? 0.10 : 0.16) * (0.45 + 0.55 * vv) * (caos ? 1.25 : 1);
        ctx.strokeStyle = 'rgba(214,236,252,' + alpha.toFixed(3) + ')';
        ctx.lineWidth = caos && h > 0.78 ? 1.9 : 1.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len / 2, y + curva, x + len, y);
        ctx.stroke();
        // Espuma ocasional en las aguas más agitadas del Nuevo Mundo.
        if (caos && nuevoMundo && h > 0.82) {
          ctx.fillStyle = 'rgba(240,250,255,' + (0.28 * vv).toFixed(3) + ')';
          ctx.beginPath();
          ctx.ellipse(x + len * 0.4, y - 1.4, 3.4, 1.3, 0, 0, TAU);
          ctx.fill();
        }
      }
    }
    // brillo del sol: una banda de destellos que cruza el trópico
    const sy = D.GL_Y0 - 130 + Math.sin(t / 7000) * 26;
    for (let k = 0; k < 42; k++) {
      const h = ruido(k * 29.3);
      const x = ((h * D.W + t * 7) % D.W + D.W) % D.W;
      if (x < vx0 || x > vx1) continue;
      const y2 = sy + ruido(k * 7.1) * 60;
      if (y2 < vy0 || y2 > vy1) continue;
      const vv = Math.sin(t / 800 + k * 2.4);
      if (vv < 0.55) continue;
      ctx.fillStyle = 'rgba(255,244,214,' + ((vv - 0.55) * 0.5).toFixed(3) + ')';
      ctx.fillRect(x, y2, 2.2, 1.1);
    }
    ctx.restore();
    // El monte es el propio lugar, no un pedestal para una isla genérica.
    if (MONTE.y + 110 > vy0 && MONTE.y - 80 < vy1) {
      for (const off of [-D.W, 0, D.W]) {
        if (MONTE.x + off + 130 <= vx0 || MONTE.x + off - 130 >= vx1) continue;
        ctx.save(); ctx.translate(off, 0); pintaMonte(ctx, t); ctx.restore();
      }
    }
  };

  // ═══ 2. EL TÚNEL DE LA ISLA GYOJIN: el ÚNICO paso al Nuevo Mundo, por debajo ═══
  // Bajo el cruce, un cauce bioluminiscente atraviesa la Muralla: burbujas que
  // corren hacia el Nuevo Mundo, rayos de luz desde la superficie y un anillo
  // de vida alrededor de la isla del Hombre-Pez.
  function pintaTunel(ctx, t, pasoX) {
    const y = CRUCE_Y;
    const pulso = 0.5 + 0.5 * Math.sin(t / 1800);
    // resplandor del cauce bajo el muro
    const g = ctx.createRadialGradient(pasoX, y, 10, pasoX, y, 150);
    g.addColorStop(0, 'rgba(70,215,225,' + (0.16 + pulso * 0.07).toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(50,180,200,0.08)');
    g.addColorStop(1, 'rgba(50,180,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(pasoX, y, 150, 66, 0, 0, TAU); ctx.fill();
    // cauce horizontal con bordes vivos: la corriente corre hacia el Nuevo Mundo
    const cauce = (dy, col, lw, dash) => {
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      if (dash) { ctx.setLineDash([16, 13]); ctx.lineDashOffset = t / 26; }
      ctx.beginPath();
      ctx.moveTo(pasoX - 104, y + dy);
      ctx.quadraticCurveTo(pasoX, y + dy * 1.9, pasoX + 104, y + dy);
      ctx.stroke();
      ctx.restore();
    };
    cauce(-15, 'rgba(120,240,240,0.34)', 2.4, true);
    cauce(15, 'rgba(120,240,240,0.26)', 2.2, true);
    cauce(0, 'rgba(180,250,250,0.13)', 9, false);
    // rayos de luz que bajan de la superficie al túnel
    for (const dx of [-38, 0, 38]) {
      const lx = pasoX + dx + Math.sin(t / 2100 + dx) * 5;
      const lr = ctx.createLinearGradient(0, y - 130, 0, y + 10);
      lr.addColorStop(0, 'rgba(190,245,250,0)');
      lr.addColorStop(0.7, 'rgba(190,245,250,' + (0.07 + pulso * 0.05).toFixed(3) + ')');
      lr.addColorStop(1, 'rgba(220,250,255,0.16)');
      ctx.fillStyle = lr;
      ctx.beginPath();
      ctx.moveTo(lx - 7, y - 130); ctx.lineTo(lx + 7, y - 130);
      ctx.lineTo(lx + 15, y + 8); ctx.lineTo(lx - 15, y + 8);
      ctx.closePath(); ctx.fill();
    }
    // El Nuevo Mundo queda al este de esta costura, en el mapa desplegado.
    for (let k = 0; k < 14; k++) {
      const u = ((t / 2600 + k / 14) % 1);
      const bx = pasoX - 96 + u * 192 + Math.sin(t / 400 + k * 2.1) * 6;
      const by = y + Math.sin(t / 300 + k * 3.3) * 7 - u * 8;
      const rr = 1.1 + u * 2.3;
      ctx.fillStyle = 'rgba(210,250,252,' + ((1 - u) * 0.5).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(bx, by, rr, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + ((1 - u) * 0.35).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(bx - rr * 0.3, by - rr * 0.3, rr * 0.35, 0, TAU); ctx.fill();
    }
    // anillo de vida alrededor de la isla del Hombre-Pez
    const rg = GYOJIN.r * (1.55 + Math.sin(t / 1100) * 0.08);
    ctx.strokeStyle = 'rgba(110,235,235,' + (0.22 + pulso * 0.12).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(GYOJIN.x + pasoX - PASO_X, GYOJIN.y, rg, rg * 0.8, 0, 0, TAU); ctx.stroke();
  }

  // ═══ 3. MONTE CONTRACORRIENTE: el único embudo entre los Blues y la Gran Ruta ═══
  // Cuatro corrientes suben hasta la cumbre y salen por un quinto cauce.
  let relieveMonte;
  function pintaMonte(ctx, t) {
    const cx = MONTE.x, cy = MONTE.y;
    if (!relieveMonte) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 600;
      const roca = cv.getContext('2d');
      roca.scale(3, 3); roca.translate(100, 100);
      pintaRelieve(roca, [
        [-42, -80], [-56, -67], [-61, -51], [-76, -36], [-70, -18],
        [-78, 4], [-71, 23], [-75, 38], [-56, 58], [-44, 80],
        [44, 80], [57, 59], [73, 42], [70, 22], [78, 4],
        [70, -18], [77, -35], [60, -53], [54, -68], [42, -80]
      ], 47);
      roca.globalCompositeOperation = 'destination-in';
      const borde = roca.createLinearGradient(0, -80, 0, 80);
      borde.addColorStop(0, 'rgba(0,0,0,0)');
      borde.addColorStop(0.13, 'rgba(0,0,0,1)');
      borde.addColorStop(0.87, 'rgba(0,0,0,1)');
      borde.addColorStop(1, 'rgba(0,0,0,0)');
      roca.fillStyle = borde; roca.fillRect(-100, -100, 200, 200);
      relieveMonte = cv;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.drawImage(relieveMonte, -100, -100, 200, 200);
    // el agua SE HUNDE donde la roca entra al mar (#16): anillo profundo en la base,
    // para que el embudo se lea hundido y no apoyado sobre el agua
    ctx.strokeStyle = 'rgba(10,34,44,0.26)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(0, 0, 96, 76, 0, 0, TAU); ctx.stroke();

    // Cada trazo mantiene el agua continua; solo la espuma se anima.
    const canales = [
      [-85, -65, -72, -49, -30, -42, 0, 0],
      [85, -65, 67, -60, 31, -27, 0, 0],
      [-85, 65, -67, 60, -31, 27, 0, 0],
      [85, 65, 72, 49, 30, 42, 0, 0],
      [0, 0, 25, -5, 65, 4, 94, 0]
    ];
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (const [x, y, x1, y1, x2, y2, ex, ey] of canales) {
      const salida = x === 0 && y === 0;
      const gradiente = (color) => {
        const g = ctx.createLinearGradient(x, y, ex, ey);
        g.addColorStop(0, salida ? color : 'rgba(0,0,0,0)');
        g.addColorStop(salida ? 0.7 : 0.3, color);
        g.addColorStop(1, salida ? 'rgba(0,0,0,0)' : color);
        return g;
      };
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x1, y1, x2, y2, ex, ey);
      // LA CUENCA TALLADA (#16): el agua no es una línea sobre la roca, es un cauce
      // hundido — sombra profunda, agua de fondo, cauce vivo y luz del norte en la orilla.
      // La salida al Paraíso es EL embudo: más ancha, más profunda, más espuma.
      const ancho = salida ? 1.3 : 1;
      ctx.strokeStyle = gradiente('rgba(22,14,13,0.52)'); ctx.lineWidth = 18 * ancho; ctx.stroke();
      ctx.strokeStyle = gradiente('rgba(48,66,68,0.88)'); ctx.lineWidth = 13 * ancho; ctx.stroke();
      ctx.strokeStyle = gradiente('#3d6a70'); ctx.lineWidth = 9 * ancho; ctx.stroke();
      ctx.strokeStyle = gradiente('rgba(130,186,188,0.5)'); ctx.lineWidth = 4 * ancho; ctx.stroke();
      // orilla iluminada: la misma curva, desplazada hacia la luz — la roca lee tallada
      ctx.save();
      ctx.translate(-0.9, -1.3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x1, y1, x2, y2, ex, ey);
      ctx.strokeStyle = 'rgba(226,239,224,0.30)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.restore();
      // LA CORRIENTE SE LEE: espumas alargadas EN dirección del flujo (no marcas sueltas),
      // dos capas de velocidad — las cuatro aguas SUBEN a la cumbre, la salida DERRAMA al este
      ctx.strokeStyle = 'rgba(226,244,236,0.72)'; ctx.lineWidth = 1.4;
      const espumas = salida ? 10 : 7;
      for (let k = 0; k < espumas; k++) {
        const u = (t / (salida ? 2600 : 3800) + k / espumas) % 1;
        const v = 1 - u;
        const px = v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * ex;
        const py = v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * ey;
        const dx = v * v * (x1 - x) + 2 * v * u * (x2 - x1) + u * u * (ex - x2);
        const dy = v * v * (y1 - y) + 2 * v * u * (y2 - y1) + u * u * (ey - y2);
        const len = Math.hypot(dx, dy) || 1;
        const nx = dx / len, ny = dy / len;
        const vida = Math.sin(u * 19 + k * 2.7) * 0.5 + 0.5; // cada espuma respira en su tramo
        ctx.beginPath();
        ctx.moveTo(px - nx * 3.6, py - ny * 3.6 - ny * 0.6);
        ctx.lineTo(px + nx * 3.6, py + ny * 3.6 + nx * 0.4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(235,248,244,' + (vida * 0.5).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(px - ny * 2.2, py + nx * 2.2, 0.9 + vida * 0.7, 0, TAU); ctx.fill();
      }
    }
    // el OJO del embudo: donde las cuatro aguas chocan, el agua se hunde y gira
    const ojo = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    ojo.addColorStop(0, 'rgba(16,40,46,0.55)');
    ojo.addColorStop(0.55, 'rgba(70,120,124,0.3)');
    ojo.addColorStop(1, 'rgba(70,120,124,0)');
    ctx.fillStyle = ojo;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8ab9b5';
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(226,239,224,0.65)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(0, 0, 4, 0.2 + (t / 1400) % TAU, 4.8 + (t / 1400) % TAU); ctx.stroke();
    ctx.restore();
  }
  MAR.pintaMonte = pintaMonte;

  // ═══ 3-b. EL MONTE VISTO DE LEJOS (#16): emblema para la superficie del globo ═══
  // El stamp cercano congelado (espumas a t=0, orillas de 1px) se aplana en una
  // X de guiones a escala planetaria. De lejos, el embudo se cuenta con menos
  // palabras y más cuerpo: roca, anillo de agua profunda, cuatro corrientes que
  // CURVAN hacia el ojo (ríos, no diagonales) y el derrame al este. La misma
  // paleta y orientación que el cercano: la transición globo→mar no cambia de mundo.
  let relieveMonteLejos;
  MAR.pintaMonteLejos = function (ctx) {
    ctx.save();
    ctx.translate(MONTE.x, MONTE.y);
    if (!relieveMonteLejos) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 600;
      const roca = cv.getContext('2d');
      roca.scale(3, 3); roca.translate(100, 100);
      pintaRelieve(roca, [
        [-42, -80], [-56, -67], [-61, -51], [-76, -36], [-70, -18],
        [-78, 4], [-71, 23], [-75, 38], [-56, 58], [-44, 80],
        [44, 80], [57, 59], [73, 42], [70, 22], [78, 4],
        [70, -18], [77, -35], [60, -53], [54, -68], [42, -80]
      ], 47);
      roca.globalCompositeOperation = 'destination-in';
      const borde = roca.createLinearGradient(0, -80, 0, 80);
      borde.addColorStop(0, 'rgba(0,0,0,0)');
      borde.addColorStop(0.13, 'rgba(0,0,0,1)');
      borde.addColorStop(0.87, 'rgba(0,0,0,1)');
      borde.addColorStop(1, 'rgba(0,0,0,0)');
      roca.fillStyle = borde; roca.fillRect(-100, -100, 200, 200);
      relieveMonteLejos = cv;
    }
    // el agua SE HUNDE alrededor: el mismo anillo profundo del cercano, más rotundo de lejos
    ctx.strokeStyle = 'rgba(9,30,40,0.4)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.ellipse(0, 0, 99, 79, 0, 0, TAU); ctx.stroke();
    ctx.drawImage(relieveMonteLejos, -100, -100, 200, 200);
    // CUATRO CORRIENTES EN ESPIRAL (#16): la lección del crop — cuatro trazos que
    // APUNTAN al ojo desde esquinas opuestas se leen como una X sin importar cuánto
    // curven. El remolino se cuenta TANGENCIAL: cada corriente entra por su Blue y
    // SE ENROLLA alrededor del ojo (espiral que aprieta de r≈92 a r≈9 girando ~110°),
    // así ninguna anti-diagonal cruza la cumbre. La misma paleta del cercano.
    const espiral = (theta0, theta1, r0, r1) => {
      const pts = [];
      const pasos = 7;
      for (let k = 0; k <= pasos; k++) {
        const u = k / pasos;
        const ang = theta0 + (theta1 - theta0) * u;
        const r = r0 * Math.pow(r1 / r0, u) + (ruido(k * 3.7 + theta0 * 9) - 0.5) * 4;
        pts.push([Math.cos(ang) * r, Math.sin(ang) * r * 0.82]);
      }
      return pts;
    };
    const traza = (pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length - 1; k++) {
        const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[k][0], pts[k][1], mx, my);
      }
      const fin = pts[pts.length - 1];
      ctx.lineTo(fin[0], fin[1]);
    };
    const agua = (lw) => {
      ctx.strokeStyle = 'rgba(22,14,13,0.42)'; ctx.lineWidth = lw + 4; ctx.stroke();
      ctx.strokeStyle = 'rgba(48,66,68,0.8)'; ctx.lineWidth = lw + 1.5; ctx.stroke();
      ctx.strokeStyle = '#3d6a70'; ctx.lineWidth = lw; ctx.stroke();
      ctx.strokeStyle = 'rgba(130,186,188,0.4)'; ctx.lineWidth = Math.max(1.6, lw * 0.4); ctx.stroke();
    };
    for (let v = 0; v < 4; v++) {
      const base = -Math.PI * 0.82 + v * (Math.PI / 2); // cuatro entradas a 90°
      const pts = espiral(base, base + Math.PI * 0.62, 92, 9);
      traza(pts); agua(5.5);
    }
    // EL DERRAME al este: la salida al Paraíso — sigue la vuelta del remolino y sale
    // tangencialmente al este, como desagüe del embudo (lore: única ruta a la Gran Ruta)
    const salida = espiral(Math.PI * 0.1, -Math.PI * 0.06, 11, 94);
    traza(salida); agua(7.5);
    // espuma mínima del derrame: dos arcos vivos donde el agua cae
    ctx.strokeStyle = 'rgba(226,244,236,0.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(34, -6, 9, -0.6, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(58, -2, 11, -0.9, 0.9); ctx.stroke();
    // EL OJO: donde las cuatro aguas chocan — remolino con cuerpo, no un punto
    const ojo = ctx.createRadialGradient(0, 0, 1, 0, 0, 17);
    ojo.addColorStop(0, 'rgba(14,36,42,0.6)');
    ojo.addColorStop(0.55, 'rgba(70,120,124,0.34)');
    ojo.addColorStop(1, 'rgba(70,120,124,0)');
    ctx.fillStyle = ojo;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8ab9b5';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(226,239,224,0.6)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0.3, 4.9); ctx.stroke();
    ctx.restore();
  };

  // ═══ 4. SOBRE LAS ISLAS: Mary Geoise coronando el muro + sello del paso ═══
  MAR.sobreIslas = function (ctx, cam, ancho, alto, t) {
    const z = cam.z;
    const vx0 = cam.x - ancho / (2 * z), vx1 = cam.x + ancho / (2 * z);
    const vy0 = cam.y - alto / (2 * z), vy1 = cam.y + alto / (2 * z);
    const ver = (x, y, m) => x + m > vx0 && x - m < vx1 && y + m > vy0 && y - m < vy1;
    for (const offset of [-D.W, 0, D.W]) {
      const x = PASO_X + offset;
      if (ver(x, CRUCE_Y, 170)) pintaTunel(ctx, t, x);
      if (ver(GEOISE.x + offset, GEOISE.y, 90)) pintaPalacio(ctx, t, offset);
      if (ver(x, CRUCE_Y, 190)) {
        ctx.save();
        ctx.font = '600 12px Georgia, serif';
        ctx.textAlign = 'left';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(5,15,32,0.82)';
        ctx.fillStyle = 'rgba(255,239,198,0.9)';
        ctx.strokeText('MARY GEOISE · SUPERFICIE', x + 52, GEOISE.y - 16);
        ctx.fillText('MARY GEOISE · SUPERFICIE', x + 52, GEOISE.y - 16);
        ctx.strokeText('ISLA GYOJIN · 10.000 M', x + 52, GYOJIN.y + 23);
        ctx.fillText('ISLA GYOJIN · 10.000 M', x + 52, GYOJIN.y + 23);
        ctx.restore();
      }
    }
  };

  // el palacio sagrado sobre el muro: tres cuerpos, cúpula dorada, estandartes
  function pintaPalacio(ctx, t, offset) {
    const cx = GEOISE.x + offset, baseY = GEOISE.y + GEOISE.r * 0.55;
    const noche = (typeof document !== 'undefined' && document.body?.dataset.atmosphere === 'night');
    ctx.save();
    ctx.fillStyle = 'rgba(6,16,34,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 26, 6, 0, 0, TAU); ctx.fill();
    // tres cuerpos decrecientes con luz del norte y sombra del este
    const cuerpo = (w, h, y0, col) => {
      ctx.fillStyle = col; ctx.fillRect(cx - w / 2, y0 - h, w, h);
      ctx.fillStyle = 'rgba(255,246,214,0.2)'; ctx.fillRect(cx - w / 2, y0 - h, w * 0.34, h);
      ctx.fillStyle = 'rgba(8,16,30,0.22)'; ctx.fillRect(cx + w * 0.22, y0 - h, w * 0.28, h);
      ctx.strokeStyle = 'rgba(40,26,14,0.45)'; ctx.lineWidth = 0.8;
      ctx.strokeRect(cx - w / 2, y0 - h, w, h);
    };
    cuerpo(40, 13, baseY, '#e8dcc0');
    cuerpo(28, 11, baseY - 13, '#eee2c8');
    cuerpo(16, 10, baseY - 24, '#f4e8d0');
    // cúpula dorada con brillo propio (de noche, farol del Gobierno)
    const cy = baseY - 34;
    ctx.fillStyle = '#d4af37';
    ctx.beginPath(); ctx.arc(cx, cy, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.55)';
    ctx.beginPath(); ctx.arc(cx - 3, cy - 4, 3.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(cx, cy, 9, Math.PI, 0); ctx.stroke();
    if (noche) {
      const hal = ctx.createRadialGradient(cx, cy - 2, 2, cx, cy - 2, 22);
      hal.addColorStop(0, 'rgba(255,220,130,0.30)');
      hal.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = hal;
      ctx.beginPath(); ctx.arc(cx, cy - 2, 22, 0, TAU); ctx.fill();
    }
    // dos estandartes ondeando al viento del cruce
    for (const dx of [-17, 17]) {
      ctx.fillStyle = '#5b3f28';
      ctx.fillRect(cx + dx - 0.7, baseY - 26, 1.4, 15);
      const onda = Math.sin(t / 340 + dx) * 1.6;
      ctx.fillStyle = '#b03a3a';
      ctx.beginPath();
      ctx.moveTo(cx + dx, baseY - 26);
      ctx.lineTo(cx + dx + 8, baseY - 24.4 + onda * 0.4);
      ctx.lineTo(cx + dx, baseY - 22);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // El sello marca el cruce de superficie bloqueado; el túnel es la ruta segura.
    const sy = CRUCE_Y;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#d4af37';
    ctx.beginPath(); ctx.arc(cx, sy, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a2b22';
    ctx.beginPath(); ctx.arc(cx, sy, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, sy, 10, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#f0dcb0'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4.4, sy - 4.4); ctx.lineTo(cx + 4.4, sy + 4.4);
    ctx.moveTo(cx + 4.4, sy - 4.4); ctx.lineTo(cx - 4.4, sy + 4.4);
    ctx.stroke();
    ctx.restore();
  }

  // ═══ 5. NIVEL 1: EL GLOBO TERRÁQUEO EN CSS ═══
  // El fondo DOM acompaña la superficie y la capa viva proyectadas en canvas.
  const esfera = { el: null, muro: null, listo: false };
  MAR.esfera = esfera;
  esfera.instalar = function (contenedor, canvas) {
    if (esfera.listo || !contenedor) return;
    const el = document.createElement('div');
    el.className = 'mil-esfera';
    // Océano de fondo, brillo y atmósfera; la superficie se proyecta en canvas.
    el.innerHTML =
      '<div class="mil-esfera-disc"></div>' +
      '<div class="mil-esfera-brillo"></div>' +
      '<div class="mil-esfera-atmosfera"></div>';
    contenedor.insertBefore(el, canvas);
    canvas.style.position = 'relative';
    canvas.style.zIndex = '2';
    el.style.zIndex = '1';
    esfera.el = el;
    esfera.disc = el.querySelector('.mil-esfera-disc');
    esfera.cv = canvas;
    esfera.listo = true;
  };
  // g: mezcla globo→mar (0 mar, 1 esfera); lon: rotación en radianes;
  // R: radio EXACTO de la proyección del canvas — el disco CSS se le ajusta
  // para que las islas proyectadas pisen la superficie del planeta
  esfera.sincronizar = function (g, lon, ancho, alto, R) {
    if (!esfera.listo) return;
    const el = esfera.el;
    el.style.opacity = g.toFixed(3);
    el.style.pointerEvents = 'none';
    if (g <= 0) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';
    if (R > 0) el.style.setProperty('--mil-esfera-d', Math.round(R * 2) + 'px');
    // el disco se centra en el CENTRO DEL CANVAS (no del contenedor: pueden diferir)
    const cv = esfera.cv;
    if (cv) {
      esfera.disc.style.left = (cv.offsetLeft + cv.clientWidth / 2) + 'px';
      esfera.disc.style.top = (cv.offsetTop + cv.clientHeight / 2) + 'px';
      const br = el.querySelector('.mil-esfera-brillo'), at = el.querySelector('.mil-esfera-atmosfera');
      if (br) { br.style.left = esfera.disc.style.left; br.style.top = esfera.disc.style.top; }
      if (at) { at.style.left = esfera.disc.style.left; at.style.top = esfera.disc.style.top; }
    }
    const esc = 0.9 + 0.1 * g;
    esfera.disc.style.transform = 'translate(-50%,-50%) scale(' + esc.toFixed(3) + ')';
    esfera.lon = lon; // la rotación la consume MAR.caraGlobo (canvas)
  };


  // ═══ LA CARA DEL GLOBO EN EL CANVAS ═══
  // Los nombres se proyectan junto con sus posiciones geográficas.
  const SELLOS = [
    ['MAR DEL NORTE', 0.25, 0.22, 0], ['MAR DEL ESTE', 0.75, 0.22, 0],
    ['MAR DEL SUR', 0.75, 0.74, 0], ['MAR DEL OESTE', 0.25, 0.74, 0],
    ['PARAÍSO', 0.75, 0.465, 1], ['NUEVO MUNDO', 0.25, 0.465, 1],
    ['FRANJA DE CALMA', 0.5, (D.CB_T + D.GL_Y0) / (2 * D.H), 2],
    ['FRANJA DE CALMA', 0.5, (D.GL_Y1 + D.CB_B) / (2 * D.H), 2]
  ];
  MAR.caraGlobo = function (ctx, cx, cy, R, proyecta) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [txt, fx, fy, tipo] of SELLOS) {
      const punto = proyecta(fx * D.W, fy * D.H);
      if (!punto || punto.k < 0.45) continue;
      if (tipo === 0) {
        ctx.font = '600 ' + Math.max(9, R * 0.055).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(222,232,224,0.72)';
      } else if (tipo === 1) {
        ctx.font = '700 ' + Math.max(10, R * 0.062).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,240,198,0.95)';
      } else {
        ctx.font = '600 ' + Math.max(8, R * 0.042).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(238,246,242,0.6)';
      }
      ctx.shadowColor = 'rgba(4,10,26,0.95)'; ctx.shadowBlur = 5;
      const esp = txt.split('').join(' ');
      ctx.fillText(esp, punto.x, punto.y);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  };

  G.MAR = MAR;
})(typeof window !== 'undefined' ? window : globalThis);
