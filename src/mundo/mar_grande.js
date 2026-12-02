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
//   · MAR.esfera    — el NIVEL 1: globo terráqueo en CSS puro (estrellas,
//     bandas, sellos de los mares) que el mapa transparenta al alejar.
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

  // ═══ 1. AGUA VIVA: olas deterministas por fila, blancocapas, brillo de sol ═══
  // Cada dash es una función pura de (fila, índice, t): el mar corre sin
  // asignar objetos, se recorta a la vista y respeta las Franjas de Calma
  // (allí el agua es vidrio: ni una cresta, ni una corriente).
  MAR.preIslas = function (ctx, cam, ancho, alto, t) {
    const z = cam.z;
    const vx0 = cam.x - ancho / (2 * z) - 40, vx1 = cam.x + ancho / (2 * z) + 40;
    const vy0 = Math.max(0, cam.y - alto / (2 * z) - 40), vy1 = Math.min(D.H, cam.y + alto / (2 * z) + 40);
    const pasoFila = 30;
    const fila0 = Math.floor(vy0 / pasoFila), fila1 = Math.ceil(vy1 / pasoFila);
    ctx.save();
    ctx.lineCap = 'round';
    for (let fila = fila0; fila <= fila1; fila++) {
      const y = fila * pasoFila + 8 + ruido(fila * 13.7) * 10;
      if (enCalma(y)) continue; // la Calma no tiene olas: agua estancada
      const profundo = y < D.GL_Y0 - 60 || y > D.GL_Y1 + 60;
      const caos = y >= D.GL_Y0 && y <= D.GL_Y1; // la Gran Ruta corre más viva
      const velocidad = caos ? (enNuevoMundo(vx0 + (vx1 - vx0) / 2) ? 46 : 30) : 18;
      const pasoDash = 62 + ruido(fila * 7.3) * 22;
      const k0 = Math.floor(vx0 / pasoDash), k1 = Math.ceil(vx1 / pasoDash);
      for (let k = k0; k <= k1; k++) {
        const h = ruido(fila * 91.3 + k * 17.7);
        if (h < 0.3) continue; // huecos: el mar respira
        const fase = ((t / (9000 / velocidad)) + h * 9.7) % 1;
        const x = k * pasoDash + fase * pasoDash + (ruido(k * 3.1 + fila) - 0.5) * 26;
        if (x < vx0 - 14 || x > vx1 + 14) continue;
        const vv = 0.5 + 0.5 * Math.sin(t / 1400 + h * TAU);
        const len = 6 + h * (caos ? 16 : 10) + vv * 4;
        const curva = (ruido(k * 5.9 + fila * 2) - 0.5) * 3;
        const alpha = (profundo ? 0.10 : 0.16) * (0.45 + 0.55 * vv) * (caos ? 1.25 : 1);
        ctx.strokeStyle = 'rgba(214,236,252,' + alpha.toFixed(3) + ')';
        ctx.lineWidth = caos && h > 0.78 ? 1.9 : 1.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len / 2, y + curva, x + len, y);
        ctx.stroke();
        // blancocapas del Nuevo Mundo: espuma que revienta en las aguas caóticas
        if (caos && enNuevoMundo(x) && h > 0.82) {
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
    // el Monte Contracorriente se yergue ANTES de las islas: es el pedestal del
    // cruce — la isla de la cumbre y sus vecinas dibujan ENCIMA de su roca
    if (MONTE.x + 130 > vx0 && MONTE.x - 130 < vx1 && MONTE.y + 110 > vy0 && MONTE.y - 80 < vy1) pintaMonte(ctx, t);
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
  // Cuatro corrientes (una por cuadrante) suben en cascada INVERTIDA hasta la
  // balsa de la cumbre, y de allí el mundo entero se derrama al Paraíso.
  function pintaMonte(ctx, t) {
    const cx = MONTE.x, cy = MONTE.y;
    // asiento: sombra compacta en el agua — el monte mide lo que una isla grande,
    // no un continente: sus vecinos y el pueblo de la cumbre deben respirar
    ctx.fillStyle = 'rgba(6,20,40,0.30)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 30, 94, 12, 0, 0, TAU); ctx.fill();
    // CUERPO: doble lomo con la collada honda — el mar sube por los flancos y se
    // junta al centro; la isla de la cumbre (su sprite) puebla la meseta ENCIMA
    ctx.fillStyle = '#42556a';
    ctx.beginPath();
    ctx.moveTo(cx - 82, cy + 26);                               // pie oeste
    ctx.quadraticCurveTo(cx - 66, cy - 42, cx - 32, cy - 58);   // lomo oeste
    ctx.quadraticCurveTo(cx - 10, cy - 36, cx + 12, cy - 44);   // collada y arranque este
    ctx.quadraticCurveTo(cx + 42, cy - 56, cx + 64, cy - 28);   // lomo este
    ctx.quadraticCurveTo(cx + 80, cy + 2, cx + 82, cy + 26);    // pie este
    ctx.closePath(); ctx.fill();
    // luz del noroeste y sombra del sudeste: la roca tiene volumen, no es una losa
    ctx.fillStyle = 'rgba(214,236,252,0.16)';
    ctx.beginPath();
    ctx.moveTo(cx - 82, cy + 26);
    ctx.quadraticCurveTo(cx - 66, cy - 42, cx - 32, cy - 58);
    ctx.quadraticCurveTo(cx - 16, cy - 40, cx - 2, cy + 12);
    ctx.lineTo(cx - 40, cy + 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(10,22,36,0.32)';
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 44);
    ctx.quadraticCurveTo(cx + 42, cy - 56, cx + 64, cy - 28);
    ctx.quadraticCurveTo(cx + 80, cy + 2, cx + 82, cy + 26);
    ctx.lineTo(cx + 20, cy + 26);
    ctx.quadraticCurveTo(cx + 26, cy - 10, cx + 12, cy - 44);
    ctx.closePath(); ctx.fill();
    // estratos: la roca sedimentada que el mar escaló
    ctx.strokeStyle = 'rgba(20,34,50,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 62, cy + 2); ctx.quadraticCurveTo(cx - 34, cy - 18, cx - 6, cy - 14);
    ctx.moveTo(cx + 28, cy - 12); ctx.quadraticCurveTo(cx + 52, cy - 18, cx + 68, cy + 4);
    ctx.stroke();
    // collada: el mar subido se junta al centro y brilla (bajo el pueblo de la cumbre)
    const vC = 0.5 + 0.5 * Math.sin(t / 700);
    const gs = ctx.createRadialGradient(cx + 10, cy - 30, 3, cx + 10, cy - 30, 30);
    gs.addColorStop(0, 'rgba(220,244,255,' + (0.42 + vC * 0.16).toFixed(3) + ')');
    gs.addColorStop(0.6, 'rgba(150,215,250,0.18)');
    gs.addColorStop(1, 'rgba(150,215,250,0)');
    ctx.fillStyle = gs;
    ctx.beginPath(); ctx.ellipse(cx + 10, cy - 30, 30, 14, 0, 0, TAU); ctx.fill();
    // canales: el agua de los cuatro Blues SUBE por el flanco — cortos, sin pisar
    // islas vecinas: alcanzan el radio del propio monte y mueren en la collada
    const canales = [
      { a: -2.32 }, { a: -0.79 }, { a: 2.32 }, { a: 0.79 }
    ];
    for (const c of canales) {
      const R = 74;
      const x1 = cx + Math.cos(c.a) * R, y1 = cy + Math.sin(c.a) * R * 0.72;
      const xm = cx + Math.cos(c.a) * 38, ym = cy + Math.sin(c.a) * 26;
      ctx.save();
      ctx.strokeStyle = 'rgba(150,215,250,0.5)';
      ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.setLineDash([11, 9]); ctx.lineDashOffset = -t / 22;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(xm, ym - 10, cx + Math.cos(c.a) * 20, cy - 24 + Math.sin(c.a) * 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220,242,255,0.26)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 12]);
      ctx.lineDashOffset = -t / 13;
      ctx.stroke();
      ctx.restore();
      // espuma en la boca de cada canal
      const vb = 0.5 + 0.5 * Math.sin(t / 900 + c.a * 3);
      ctx.fillStyle = 'rgba(235,248,255,' + (0.16 + vb * 0.12).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(x1, y1, 8 + vb * 3, 4.5 + vb * 1.5, 0, 0, TAU); ctx.fill();
    }
    // el derrame al Paraíso: la cascada cae al arranque de la Gran Ruta, por el
    // canal de agua al sudeste — sin derramarse sobre la isla ni sus vecinos
    ctx.save();
    ctx.strokeStyle = 'rgba(190,232,255,0.5)';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.setLineDash([16, 11]); ctx.lineDashOffset = -t / 16;
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy - 16);
    ctx.quadraticCurveTo(cx + 62, cy - 4, cx + 74, cy + 34);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 13]);
    ctx.lineDashOffset = -t / 9;
    ctx.stroke();
    ctx.restore();
    // salpicadura al pie de la cascada
    const vS = 0.5 + 0.5 * Math.sin(t / 500);
    ctx.fillStyle = 'rgba(240,250,255,' + (0.18 + vS * 0.1).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(cx + 76, cy + 38, 18 + vS * 4, 7, 0, 0, TAU); ctx.fill();
    // casquetes de espuma en los dos lomos: el agua rompe ahí arriba
    ctx.fillStyle = 'rgba(230,246,255,0.6)';
    ctx.beginPath(); ctx.ellipse(cx - 32, cy - 58, 10, 3.4, -0.35, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 44, cy - 52, 9, 3.2, 0.3, 0, TAU); ctx.fill();
  }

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
  // Una esfera DOM bajo el canvas: estrellas propias del canvas arriba, océano
  // profundo, la Muralla Roja girando como banda vertical, la Gran Ruta y sus
  // Franjas de Calma horizontales, y los sellos de los seis mares.
  // El canvas se vuelve transparente en órbita y dibuja ENCIMA la capa viva
  // (islas, barcos, avisos) con su proyección esférica intacta.
  const esfera = { el: null, muro: null, listo: false };
  MAR.esfera = esfera;
  esfera.instalar = function (contenedor, canvas) {
    if (esfera.listo || !contenedor) return;
    const el = document.createElement('div');
    el.className = 'mil-esfera';
    // SOLO océano + brillo + atmósfera en DOM: el muro, las franjas y los sellos
    // se dibujan EN EL CANVAS (MAR.caraGlobo) — la misma capa que las islas
    // proyectadas, sin depender del apilamiento DOM bajo un canvas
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
  // Dibujada dentro del círculo proyectado, en la MISMA capa que las islas:
  // la Muralla Roja gira con la rotación (dos pasos por vuelta), la Gran Ruta
  // y sus Franjas de Calma cruzan horizontales, y los seis sellos nombran los mares.
  const SELLOS = [
    ['MAR DEL NORTE', 0.25, 0.22, 0], ['MAR DEL ESTE', 0.75, 0.22, 0],
    ['MAR DEL SUR', 0.75, 0.74, 0], ['MAR DEL OESTE', 0.25, 0.74, 0],
    ['PARAÍSO', 0.75, 0.465, 1], ['NUEVO MUNDO', 0.25, 0.465, 1],
    ['FRANJA DE CALMA', 0.5, 0.385, 2], ['FRANJA DE CALMA', 0.5, 0.615, 2]
  ];
  MAR.caraGlobo = function (ctx, cx, cy, R, lon, ancho, alto) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    // ── la Gran Ruta y sus Franjas de Calma (latitudes fijas) ──
    const yGL0 = cy + Math.sin((D.GL_Y0 / D.H) * Math.PI - Math.PI / 2) * R;
    const yGL1 = cy + Math.sin((D.GL_Y1 / D.H) * Math.PI - Math.PI / 2) * R;
    const yCBT = cy + Math.sin((D.CB_T / D.H) * Math.PI - Math.PI / 2) * R;
    const yCBB = cy + Math.sin((D.CB_B / D.H) * Math.PI - Math.PI / 2) * R;
    ctx.fillStyle = 'rgba(226,244,252,0.13)';
    ctx.fillRect(cx - R, yGL0, R * 2, yGL1 - yGL0);
    ctx.fillStyle = 'rgba(74,124,126,0.34)';
    ctx.fillRect(cx - R, yCBT, R * 2, yGL0 - yCBT);
    ctx.fillRect(cx - R, yGL1, R * 2, yCBB - yGL1);
    // ── la Muralla Roja: banda vertical que gira — dos pasos por vuelta ──
    for (const off of [0, -D.W]) {
      const wx = D.RL_X + off;
      let lam = (wx / D.W) * TAU - lon - Math.PI;
      lam = ((lam + Math.PI * 3) % TAU) - Math.PI;
      if (Math.abs(lam) > 1.5) continue;
      const frente = Math.cos(lam);
      const X = cx + Math.sin(lam) * R;
      const anchoB = Math.max(3, (120 / D.W) * TAU * R * frente * 0.5);
      const gr = ctx.createLinearGradient(X - anchoB, 0, X + anchoB, 0);
      gr.addColorStop(0, 'rgba(96,34,26,0)');
      gr.addColorStop(0.32, 'rgba(150,52,38,0.92)');
      gr.addColorStop(0.5, 'rgba(206,86,58,0.98)');
      gr.addColorStop(0.68, 'rgba(150,52,38,0.92)');
      gr.addColorStop(1, 'rgba(96,34,26,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(X - anchoB, cy - R, anchoB * 2, R * 2);
      // vetas rocosas: trazos verticales curvos dentro del muro
      ctx.strokeStyle = 'rgba(40,12,8,0.4)';
      ctx.lineWidth = 1.2;
      for (let q = 0; q < 5; q++) {
        const xq = X - anchoB * 0.7 + (q / 4) * anchoB * 1.4;
        ctx.beginPath();
        ctx.moveTo(xq + Math.sin(q * 2.2) * 3, cy - R);
        ctx.bezierCurveTo(xq + Math.sin(q * 3.1) * 5, cy - R * 0.4, xq + Math.sin(q * 1.7) * 5, cy + R * 0.4, xq + Math.sin(q * 2.9) * 3, cy + R);
        ctx.stroke();
      }
      // cumbres iluminadas
      ctx.strokeStyle = 'rgba(255,170,140,0.35)';
      ctx.lineWidth = 1;
      for (let q = 0; q < 7; q++) {
        const yq = cy - R + (q / 6) * R * 2;
        const xq = X - anchoB * 0.5 + ruido(q * 7.7 + Math.floor(lon * 3)) * anchoB;
        ctx.beginPath(); ctx.moveTo(xq, yq); ctx.lineTo(xq + 4 + ruido(q) * 5, yq); ctx.stroke();
      }
    }
    // ── sellos de los seis mares ──
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [txt, fx, fy, tipo] of SELLOS) {
      const sx = cx + (fx - 0.5) * 2 * R, sy = cy + (fy - 0.5) * 2 * R;
      if (tipo === 0) {
        ctx.font = '600 ' + Math.max(9, R * 0.055).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(222,242,255,0.85)';
      } else if (tipo === 1) {
        ctx.font = '700 ' + Math.max(10, R * 0.062).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255,240,198,0.95)';
      } else {
        ctx.font = '600 ' + Math.max(8, R * 0.042).toFixed(0) + 'px Manrope, system-ui, sans-serif';
        ctx.fillStyle = 'rgba(238,246,242,0.6)';
      }
      ctx.shadowColor = 'rgba(4,10,26,0.95)'; ctx.shadowBlur = 5;
      const esp = txt.split('').join(' ');
      ctx.fillText(esp, sx, sy);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  };

  G.MAR = MAR;
})(typeof window !== 'undefined' ? window : globalThis);
