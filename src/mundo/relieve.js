// Relieve cartográfico compartido por la Muralla Roja y Contracorriente.
const ruido = (x, y, semilla) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + semilla;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function pintaRelieve(ctx, puntos, semilla = 1) {
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  ctx.save();
  ctx.beginPath();
  puntos.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.clip();

  const base = ctx.createLinearGradient(x0, 0, x1, 0);
  base.addColorStop(0, '#673d3a');
  base.addColorStop(0.35, '#a35b4c');
  base.addColorStop(0.57, '#b36d58');
  base.addColorStop(1, '#70403d');
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  const paso = 13;
  for (let y = y0 - paso, row = 0; y < y1; y += paso, row++) {
    for (let x = x0 - paso, col = 0; x < x1; x += paso, col++) {
      const n = ruido(col, row, semilla);
      const dx = (ruido(col, row, semilla + 19) - 0.5) * paso * 0.8;
      const dy = (ruido(col, row, semilla + 31) - 0.5) * paso * 0.6;
      ctx.fillStyle = n < 0.33 ? 'rgba(42,27,32,0.07)' :
        n < 0.67 ? 'rgba(230,151,117,0.05)' : 'rgba(75,38,38,0.05)';
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      ctx.lineTo(x + paso * 1.6 + dx, y + paso * 0.5);
      ctx.lineTo(x + paso * 0.2, y + paso * 1.65 + dy);
      ctx.closePath(); ctx.fill();
      if (n > 0.47) {
        ctx.strokeStyle = n > 0.75 ? 'rgba(232,167,136,0.25)' : 'rgba(52,29,30,0.27)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(x + dx + 2, y + dy + 3);
        ctx.lineTo(x + dx + paso * 0.65, y + dy + paso * 0.9);
        ctx.stroke();
      }
    }
  }
  const trazos = Math.ceil((x1 - x0) * (y1 - y0) / 180);
  for (let q = 0; q < trazos; q++) {
    const x = x0 + ruido(q, 4, semilla) * (x1 - x0);
    const y = y0 + ruido(q, 9, semilla) * (y1 - y0);
    const largo = 3 + ruido(q, 15, semilla) * 11;
    ctx.strokeStyle = q % 3 ? 'rgba(52,30,30,0.22)' : 'rgba(233,169,135,0.18)';
    ctx.lineWidth = 0.5 + ruido(q, 27, semilla) * 0.55;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + largo * 0.35, y + largo * 0.4);
    ctx.lineTo(x + largo * 0.2, y + largo);
    ctx.stroke();
  }
  ctx.restore();
}
