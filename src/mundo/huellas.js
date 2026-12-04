// HUELLAS: lo que el mundo le hace a una isla se queda DIBUJADO en ella.
// Cada marca sale de un dato real del sim (frente de guerra, crisis, control
// político, jefe vivo); si el dato desaparece, la marca también. Nada decorativo.
(function (G) {
  'use strict';

  const ANCLAS = { ohara: 'arbol' };

  function lee(sim, isla) {
    const frente = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === isla.id) || null;
    const stock = sim.mercados?.[isla.id]?.grano?.sto;
    return {
      frente,
      crisis: sim._fusionCrisisIsland === isla.id,
      control: (sim.control && sim.control[isla.id]) || '',
      evento: Boolean(sim.evento && sim.evento.isl === isla.id),
      granoEscaso: Number.isFinite(stock) && stock >= 0 && stock < 28 ? stock : null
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

  function pinta(ctx, isla, cx, cy, r, t, sim, cercano) {
    if (!sim) return;
    const e = lee(sim, isla);
    const fase = ((isla.x * 7 + isla.y * 13) % 100) / 100;
    if (ANCLAS[isla.id] === 'arbol' && cercano) arbolOhara(ctx, cx, cy, r, t);
    if (e.granoEscaso !== null) marcaGrano(ctx, cx, cy, r);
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

  G.HUELLAS = { pinta, lee };
})(typeof window !== 'undefined' ? window : globalThis);
