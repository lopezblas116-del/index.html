// HUELLAS: lo que el mundo le hace a una isla se queda DIBUJADO en ella.
// Cada marca sale de un dato real del sim (frente de guerra, crisis, control
// político, jefe vivo); si el dato desaparece, la marca también. Nada decorativo.
(function (G) {
  'use strict';

  // identidades que un fan reconoce desde el mar: el saber quemado de Ohara,
  // la bahía-fortaleza de la Justicia, la frontera cerrada de Wano
  const ANCLAS = { ohara: 'arbol', marineford: 'fortaleza', wano: 'wano', arabasta: 'palacio' };

  function lee(sim, isla) {
    const frente = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === isla.id) || null;
    const stock = sim.mercados?.[isla.id]?.grano?.sto;
    // bloqueo naval: el espejo que main.js escribe al decretar el bloqueo del
    // mundo compartido; la marca muere sola cuando vence el plazo anunciado
    const bRaw = sim._bloqueos && sim._bloqueos[isla.id];
    const hoy = typeof sim.dia === 'function' ? sim.dia() : 0;
    const bloqueo = bRaw && Number.isFinite(Number(bRaw.hasta)) && hoy < Number(bRaw.hasta) ? bRaw : null;
    // arrestos: los calabozos de la isla tienen huéspedes (y Impel Down tiene su isla)
    const agentes = Array.isArray(sim.agents) ? sim.agents : [];
    const presos = agentes.filter((a) => a.isl === isla.id && (a.state === 'calabozo' || a.state === 'prision')).length;
    // recompensa: una cabeza grande (≥฿100.000.000) descansa libre en el puerto
    const buscado = agentes.find((a) => a.isl === isla.id && a.state === 'libre' && (a.bounty || 0) >= 1e8) || null;
    // trono vacío: un jefe cayó en su tierra y nadie ha tomado la corona aún
    const jefesIsl = agentes.filter((a) => a.jefe && (a.homeIsl === isla.id || a.isl === isla.id));
    const jefeCaido = jefesIsl.some((a) => a.state === 'muerto') && !jefesIsl.some((a) => a.state !== 'muerto' && a.state !== 'retirado') ? true : null;
    // especulación: un bien sale del precio base más de la mitad (+50% o más)
    const BIENES = globalThis.AB && globalThis.AB.BIENES;
    const mkt = sim.mercados && sim.mercados[isla.id];
    let caliente = null;
    if (BIENES && mkt) {
      for (const bien of BIENES) {
        const fila = mkt[bien.k];
        if (fila && Number.isFinite(fila.p) && fila.p >= bien.base * 1.5) { caliente = bien.k; break; }
      }
    }
    return {
      frente,
      crisis: sim._fusionCrisisIsland === isla.id,
      control: (sim.control && sim.control[isla.id]) || '',
      evento: Boolean(sim.evento && sim.evento.isl === isla.id),
      granoEscaso: Number.isFinite(stock) && stock >= 0 && stock < 28 ? stock : null,
      bloqueo, presos, buscado, jefeCaido, caliente
    };
  }

  function humo(ctx, x, y, t, fase, alto, color) {
    for (let k = 0; k < 4; k++) {
      const f = ((t / 1600) + fase + k * 0.25) % 1;
      ctx.beginPath();
      ctx.arc(x + Math.sin(t / 700 + k + fase * 9) * 2.2 * f, y - f * alto, 1.4 + f * 3.2, 0, 7);
      ctx.fillStyle = 'rgba(' + color + ',' + (0.5 * (1 - f)).toFixed(3) + ')';
      ctx.fill();
    }
  }

  function llama(ctx, x, y, t, fase) {
    const p = 0.7 + Math.sin(t / 90 + fase * 20) * 0.3;
    ctx.fillStyle = 'rgba(255,140,40,' + (0.85 * p).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(x - 1.6, y); ctx.lineTo(x, y - 4.2 * p); ctx.lineTo(x + 1.6, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,120,0.9)';
    ctx.beginPath(); ctx.moveTo(x - 0.7, y); ctx.lineTo(x, y - 2.2 * p); ctx.lineTo(x + 0.7, y); ctx.closePath(); ctx.fill();
  }

  // Árbol del Conocimiento de Ohara: la silueta que un fan reconoce desde el mar.
  function arbolOhara(ctx, cx, cy, r, t) {
    const x = cx, y = cy - r * 0.1;
    ctx.fillStyle = '#5b3f28'; ctx.fillRect(x - 1.8, y - r * 0.2, 3.6, r * 0.34);
    ctx.fillStyle = '#3f7d46';
    for (const [dx, dy, rr] of [[0, -r * 0.5, r * 0.3], [-r * 0.24, -r * 0.34, r * 0.22], [r * 0.24, -r * 0.34, r * 0.22]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,170,100,0.55)';
    ctx.beginPath(); ctx.arc(x - r * 0.05, y - r * 0.56, r * 0.16, 0, 7); ctx.fill();
    // lomos de libros en el follaje y un destello de saber que respira
    const cols = ['#c9a13d', '#b5473a', '#e8e0c8'];
    for (let q = 0; q < 5; q++) {
      ctx.fillStyle = cols[q % 3];
      ctx.fillRect(x - r * 0.2 + q * r * 0.1, y - r * 0.42 - (q % 2) * r * 0.1, 1.5, 2.6);
    }
    ctx.fillStyle = 'rgba(255,240,170,' + (0.1 + Math.sin(t / 900) * 0.05).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y - r * 0.45, r * 0.55, 0, 7); ctx.fill();
  }

  function patrulla(ctx, cx, cy, r, t, fase) {
    const a = t / 5200 + fase * 6.28;
    const x = cx + Math.cos(a) * r * 1.5, y = cy + Math.sin(a) * r * 1.1;
    ctx.fillStyle = '#e8e4da'; ctx.fillRect(x - 1, y - 4, 2.2, 3.6);
    ctx.fillStyle = '#2b6cb0'; ctx.fillRect(x - 2, y - 0.6, 4.4, 1.4);
  }

  function marcaGrano(ctx, cx, cy, r) {
    const x = cx + r * 0.8, y = cy - r * 0.7;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#172234'; ctx.fill();
    ctx.strokeStyle = '#f1c96b'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.strokeStyle = '#f1c96b'; ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x, y - 3);
    ctx.moveTo(x, y - 1); ctx.lineTo(x - 2, y - 2.5);
    ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 1.5);
    ctx.moveTo(x, y + 1.5); ctx.lineTo(x - 2, y);
    ctx.stroke();
    ctx.restore();
  }

  // Fortaleza de Marineford: muros blancos en arco, torres de techo azul y la
  // luz de la Justicia respirando sobre la torre mayor
  function fortalezaMarineford(ctx, cx, cy, r, t) {
    const x = cx, y = cy - r * 0.05;
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.arc(x, y + r * 0.14, r * 0.52, Math.PI, 0); ctx.fill();
    for (const [dx, h, w] of [[-r * 0.34, r * 0.42, r * 0.16], [0, r * 0.55, r * 0.18], [r * 0.34, r * 0.42, r * 0.16]]) {
      ctx.fillStyle = '#e8e4da'; ctx.fillRect(x + dx - w / 2, y + r * 0.14 - h, w, h);
      ctx.fillStyle = '#2b6cb0';
      ctx.beginPath(); ctx.moveTo(x + dx - w * 0.62, y + r * 0.14 - h);
      ctx.lineTo(x + dx, y + r * 0.14 - h - r * 0.16);
      ctx.lineTo(x + dx + w * 0.62, y + r * 0.14 - h);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(120,180,255,' + (0.12 + Math.sin(t / 1100) * 0.06).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y - r * 0.34, r * 0.5, 0, 7); ctx.fill();
  }

  // País de Wano: la montaña que abraza la nación, la cumbre nevada, el torii
  // rojo y la cascada que guarda la frontera
  function wanoTorii(ctx, cx, cy, r, t) {
    const x = cx, y = cy - r * 0.05;
    ctx.fillStyle = '#4a5a48';
    ctx.beginPath(); ctx.moveTo(x - r * 0.62, y + r * 0.3); ctx.lineTo(x, y - r * 0.5); ctx.lineTo(x + r * 0.62, y + r * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dfe8f6';
    ctx.beginPath(); ctx.moveTo(x - r * 0.16, y - r * 0.24); ctx.lineTo(x, y - r * 0.5); ctx.lineTo(x + r * 0.16, y - r * 0.24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(140,190,235,0.75)';
    ctx.fillRect(x + r * 0.08, y - r * 0.18, r * 0.05, r * 0.44);
    ctx.fillStyle = '#b03a2e';
    ctx.fillRect(x - r * 0.2, y - r * 0.05, r * 0.05, r * 0.3);
    ctx.fillRect(x + r * 0.15, y - r * 0.05, r * 0.05, r * 0.3);
    ctx.fillRect(x - r * 0.28, y - r * 0.1, r * 0.56, r * 0.06);
    ctx.fillRect(x - r * 0.24, y - r * 0.18, r * 0.48, r * 0.05);
  }

  // Reino de Arabasta: el palacio de Alubarna con su cúpula dorada entre dunas
  function palacioArabasta(ctx, cx, cy, r, t) {
    const x = cx, y = cy - r * 0.05;
    ctx.fillStyle = '#e8c98a'; // las dunas que abrazan la capital
    for (const [dx, rr] of [[-r * 0.4, r * 0.3], [r * 0.4, r * 0.28]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + r * 0.22, rr, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#f0dcae'; // el cuerpo del palacio
    ctx.fillRect(x - r * 0.22, y - r * 0.02, r * 0.44, r * 0.24);
    ctx.fillStyle = '#d9a441'; // la cúpula dorada del reino
    ctx.beginPath(); ctx.arc(x, y - r * 0.02, r * 0.2, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - r * 0.02, y - r * 0.3, r * 0.04, r * 0.1); // el pincho
    // el calor del desierto respira sobre la arena
    ctx.fillStyle = 'rgba(255,220,150,' + (0.1 + Math.sin(t / 1300) * 0.05).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, 7); ctx.fill();
  }

  // Bloqueo naval: anillo de cadenas con dos cascos oscuros a contracorriente
  function cadenaBloqueo(ctx, cx, cy, r, t) {
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56,98,148,' + (0.55 + Math.sin(t / 420) * 0.12).toFixed(3) + ')';
    ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
    const a = t / 6400;
    for (const off of [0, Math.PI]) {
      const x = cx + Math.cos(a + off) * r * 1.45, y = cy + Math.sin(a + off) * r * 1.45;
      ctx.fillStyle = '#2c3550';
      ctx.fillRect(x - 3.2, y - 1.2, 6.4, 2.4);
      ctx.fillRect(x - 0.7, y - 3.4, 1.4, 2.2);
    }
    ctx.restore();
  }

  // Arrestos: los calabozos con huéspedes dibujan su jaula
  function jaulaPresos(ctx, cx, cy, r) {
    const x = cx - r * 0.85, y = cy - r * 0.75;
    ctx.save();
    ctx.strokeStyle = '#9aa5b5'; ctx.lineWidth = 0.9;
    ctx.strokeRect(x, y, 7, 6);
    ctx.beginPath();
    for (const dx of [1.75, 3.5, 5.25]) { ctx.moveTo(x + dx, y); ctx.lineTo(x + dx, y + 6); }
    ctx.stroke();
    ctx.restore();
  }

  // Recompensa: el cartel del buscado ondea sobre el puerto
  function cartelBuscado(ctx, cx, cy, r, t) {
    const x = cx + r * 0.78, y = cy - r * 0.8;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.sin(t / 800) * 0.08);
    ctx.fillStyle = '#e9e2cf'; ctx.fillRect(-3, -4, 6, 8);
    ctx.strokeStyle = '#4a3d28'; ctx.lineWidth = 0.7; ctx.strokeRect(-3, -4, 6, 8);
    ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, -1.5, 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a2f2f'; ctx.fillRect(-2.4, 1.6, 4.8, 1.2);
    ctx.restore();
  }

  // Trono vacío: la corona gris con la hendidura del golpe fatal
  function tronoVacio(ctx, cx, cy, r) {
    const x = cx - r * 0.8, y = cy + r * 0.72;
    ctx.save();
    ctx.fillStyle = '#8d97a8';
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 2); ctx.lineTo(x - 5, y - 2); ctx.lineTo(x - 2.4, y);
    ctx.lineTo(x, y - 3.4); ctx.lineTo(x + 2.4, y);
    ctx.lineTo(x + 5, y - 2); ctx.lineTo(x + 5, y + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#172234';
    ctx.fillRect(x - 1.1, y - 4.6, 2.2, 2.6);
    ctx.restore();
  }

  // Mercado caliente: la moneda que sube cuando la especulación hierve
  function monedaCaliente(ctx, cx, cy, r, t) {
    const x = cx + r * 0.82, y = cy + r * 0.5;
    const p = 0.75 + Math.sin(t / 300) * 0.25;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f1c96b'; ctx.fill();
    ctx.strokeStyle = '#8a6b1f'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.strokeStyle = '#5a3d10'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 1.4 * p); ctx.lineTo(x, y - 1.8 * p); ctx.lineTo(x + 2, y + 0.4 * p);
    ctx.stroke();
    ctx.restore();
  }

  function pinta(ctx, isla, cx, cy, r, t, sim, cercano, anclaEstatica = false) {
    if (!sim) return;
    const e = lee(sim, isla);
    const fase = ((isla.x * 7 + isla.y * 13) % 100) / 100;
    const ancla = ANCLAS[isla.id];
    if (ancla === 'arbol' && cercano && !anclaEstatica) arbolOhara(ctx, cx, cy, r, t);
    if (ancla === 'fortaleza' && cercano) fortalezaMarineford(ctx, cx, cy, r, t);
    if (ancla === 'wano' && cercano) wanoTorii(ctx, cx, cy, r, t);
    if (ancla === 'palacio' && cercano && !anclaEstatica) palacioArabasta(ctx, cx, cy, r, t);
    if (e.granoEscaso !== null) marcaGrano(ctx, cx, cy, r);
    if (e.bloqueo) cadenaBloqueo(ctx, cx, cy, r, t);
    if (e.presos > 0) jaulaPresos(ctx, cx, cy, r);
    if (e.buscado) cartelBuscado(ctx, cx, cy, r, t);
    if (e.jefeCaido) tronoVacio(ctx, cx, cy, r);
    if (e.caliente) monedaCaliente(ctx, cx, cy, r, t);
    if (e.control === 'ley' && cercano) patrulla(ctx, cx, cy, r, t, fase);
    if (e.control === 'tirano') {
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.18, r * 0.92, 0, 0, 7);
      ctx.strokeStyle = 'rgba(125,60,152,' + (0.28 + Math.sin(t / 700) * 0.08).toFixed(3) + ')';
      ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (e.frente) {
      // el frente quema: columnas de humo negro y fogonazos sobre la costa
      const n = cercano ? 3 : 2;
      for (let q = 0; q < n; q++) {
        const a = fase * 6.28 + q * 2.1;
        const x = cx + Math.cos(a) * r * 0.5, y = cy + Math.sin(a) * r * 0.32;
        humo(ctx, x, y, t, fase + q * 0.3, r * 0.9, '40,36,40');
        llama(ctx, x, y, t, fase + q);
      }
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.25, r, 0, 0, 7);
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(230,70,40,' + (0.45 + Math.sin(t / 260) * 0.2).toFixed(3) + ')';
      ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
    }
    if (e.crisis) {
      // crisis de puerto: antorchas ámbar en el muelle y un halo que pide atención
      ctx.beginPath(); ctx.arc(cx, cy, r * (1.35 + Math.sin(t / 500) * 0.04), 0, 7);
      ctx.strokeStyle = 'rgba(246,190,60,0.5)'; ctx.lineWidth = 1.3; ctx.stroke();
      if (cercano) for (const dx of [-0.35, 0.35]) llama(ctx, cx + dx * r, cy + r * 0.55, t, fase + dx);
    }
    if (e.evento) {
      ctx.beginPath(); ctx.arc(cx, cy - r * 1.05, 2.4 + Math.sin(t / 250) * 0.6, 0, 7);
      ctx.fillStyle = 'rgba(190,120,255,0.9)'; ctx.fill();
    }
  }

  G.HUELLAS = { pinta, lee, ANCLAS };
})(typeof window !== 'undefined' ? window : globalThis);
