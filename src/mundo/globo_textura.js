// Proyección ortográfica de la misma superficie que se usa en el mapa.
export function crearProyectorGlobo(origen, lado) {
  const { width, height, data } = origen;
  const posiciones = new Float32Array(lado * lado);
  const filas = new Int32Array(lado * lado);
  const luz = new Float32Array(lado * lado);
  const borde = new Uint8Array(lado * lado);
  const salida = new Uint8ClampedArray(lado * lado * 4);
  for (let y = 0; y < lado; y++) {
    const ny = (y + 0.5) * 2 / lado - 1;
    for (let x = 0; x < lado; x++) {
      const nx = (x + 0.5) * 2 / lado - 1;
      const d = nx * nx + ny * ny, k = y * lado + x;
      if (d >= 1) continue;
      const frente = Math.sqrt(1 - d);
      posiciones[k] = (Math.atan2(nx, frente) / (Math.PI * 2) + 0.5) * width;
      filas[k] = Math.min(height - 1, Math.floor((Math.asin(ny) / Math.PI + 0.5) * height)) * width;
      luz[k] = Math.max(0.38, Math.min(1.08, 0.58 + frente * 0.4 - nx * 0.10 - ny * 0.12));
      borde[k] = Math.min(255, Math.round((1 - d) * lado * 100));
    }
  }
  return function proyectar(lon) {
    const giro = ((lon / (Math.PI * 2) % 1) + 1) % 1 * width;
    for (let k = 0; k < filas.length; k++) {
      if (!borde[k]) continue;
      const x = Math.floor(posiciones[k] + giro) % width;
      const p = (filas[k] + x) * 4, o = k * 4;
      salida[o] = data[p] * luz[k];
      salida[o + 1] = data[p + 1] * luz[k];
      salida[o + 2] = data[p + 2] * luz[k];
      salida[o + 3] = borde[k];
    }
    return salida;
  };
}
