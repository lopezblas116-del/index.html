// LAS VETAS ENCENDIDAS: datos que existían y nadie mostraba. Las RAREZAS con
// sus colores reales (D.RAREZAS) y los OFICIOS con su efecto escrito (fx) —
// antes el cofre adivinaba la rareza con regex y el oficio de la tarjeta del
// alma era una palabra sin consecuencia. El HUD solo pinta lo que esto devuelve.
const PROFESION_A_K = {
  Navegante: "navegante", Arqueólogo: "arqueologo", Arqueóloga: "arqueologo", Médico: "medico",
  Cocinero: "cocinero", Carpintero: "carpintero", Artillero: "tirador", Espadachín: "espadachin",
  Músico: "musico", Cazarecompensas: "tirador", Timonel: "navegante", Vigía: "navegante",
  Cartógrafo: "navegante", Herrero: "carpintero"
};

export function rarezaDe(nombre, D = globalThis.D) {
  const s = String(nombre || "");
  const clave = ((D?.OBJETOS || []).concat(D?.CONCHAS || []).find((o) => o.n === s)?.r)
    || (/^Mensaje en botella/i.test(s) ? "pococomun" : "")
    || (/poneglyph|arma ancestral|akuma|fruta|legendario/i.test(s) ? "legendaria" : "")
    || (/mapa|log pose|medalla|katana|brújula|reliquia/i.test(s) ? "rara" : "")
    || "comun";
  const R = D?.RAREZAS?.[clave];
  return { clave, n: R?.n || clave, c: R?.c || "#a0aec0" };
}

export function efectoDeProfesion(profesion, D = globalThis.D) {
  const s = String(profesion || "");
  return (D?.OFICIOS || []).find((o) => o.k === PROFESION_A_K[s] || o.n === s)?.fx || null;
}
