// GRIM (refs #33): capa de animación sombría — el tono no es infantil.
// El mar anuncia (Den Den Mushi), la flota llega (siluetas), el fuego cobra
// (temblor + pulso rojo) y la ceniza se asienta. Cero rebotes de juguete.

let timers = [];

function esc(value) {
  return String(value ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
}

function limpia() {
  timers.forEach(clearTimeout);
  timers = [];
  document.getElementById("grim-cine")?.remove();
  document.body?.classList.remove("grim-temblor");
}

export function grimVignette(on = true) {
  document.body?.classList.toggle("grim-on", Boolean(on));
}

export function grimAsh(on = false) {
  document.body?.classList.toggle("ash-on", Boolean(on));
}

const FASES = {
  aviso: { clase: "grim-aviso", texto: "ALERTA ROJA · BUSTER CALL", sub: (d) => `Den Den Mushi: cinco cruceros navegan hacia ${esc(d.islandName)}. Evacuación: tres días.` },
  flota: { clase: "grim-flota", texto: "LA FLOTA ESTÁ AQUÍ", sub: (d) => `${esc(d.islandName)} queda bajo los cruceros. Nadie zarpa.` },
  bombardeo: { clase: "grim-fuego", texto: "BUSTER CALL", sub: (d) => `${esc(d.islandName)} arde. La ley marcial es la única ley.` },
  ceniza: { clase: "grim-ceniza", texto: "LA CENIZA SE ASIENTA", sub: (d) => `Lo que fue ${esc(d.islandName)}, no volverá a ser.` }
};

export function grimShow(detail = {}) {
  if (typeof document === "undefined" || !document.body) return null;
  const fase = FASES[detail?.fase];
  if (!fase) return null;
  limpia();
  const capa = document.createElement("div");
  capa.id = "grim-cine";
  capa.className = `grim-cine ${fase.clase}`;
  capa.innerHTML = `
    <div class="grim-barra grim-barra-top" aria-hidden="true"></div>
    <div class="grim-nucleo" role="alert">
      ${detail.fase === "flota"
        ? `<div class="grim-flota-mar" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<div class="grim-crucero" style="animation-delay:${(i * 0.35).toFixed(2)}s"></div>`).join("")}</div>`
        : ""}
      <div class="grim-den" aria-hidden="true"></div>
      <div class="grim-titulo">${fase.texto}</div>
      <div class="grim-sub">${fase.sub(detail)}</div>
    </div>
    <div class="grim-barra grim-barra-bot" aria-hidden="true"></div>
    <div class="grim-capa ash-capa" aria-hidden="true"></div>
    <div class="grim-capa smoke-capa" aria-hidden="true"></div>`;
  document.body.appendChild(capa);
  if (detail.fase === "bombardeo") document.body.classList.add("grim-temblor");
  const dur = detail.fase === "bombardeo" ? 6200 : 5000;
  timers.push(setTimeout(() => {
    capa.classList.add("grim-cierre");
    document.body.classList.remove("grim-temblor");
    timers.push(setTimeout(() => capa.remove(), 700));
  }, dur));
  return { ok: true, fase: detail.fase };
}
