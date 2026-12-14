// ═══════════════════════════════════════════════════════════════════════════
// LA CUBIERTA VIVA — el mapa ES el capitán (orden: «innová la interfaz,
// superá lo que tenemos, todo conectado»). Dos piezas que viven SOBRE el
// mapa sin abrir un solo modal:
//
// 1. EL DUELO EN LA CUBIERTA: si hay duelo abierto, la tensión sube al mapa —
//    bottom-sheet con barras de vida, la intención grande, las tres posturas
//    y EL TODO O NADA pulsante. El momento más tenso del juego se JUEGA donde
//    los ojos ya están (el pulgar lo alcanza: móvil primero).
// 2. LA BANDA DEL MUNDO: chips que hablan sin que abras nada — la tripulación
//    que mira (moral media), el rumor del día que corre el puerto, el duelo
//    abierto que pulsa. Tap → la puerta correcta.
//
// Todo se alimenta del mismo estado (character) que el HUD y emite LOS MISMOS
// eventos que el panel del duelo (onepiece:hud-duelo-responder) — cero lógica
// duplicada: la cubierta es una ventana, el motor es uno.
// ═══════════════════════════════════════════════════════════════════════════

let cubierta = null;
let firma = ""; // la firma del estado: reconstruir solo cuando el mundo cambió de verdad

const emitir = (nombre, detalle) => document.dispatchEvent(new CustomEvent(`onepiece:hud-${nombre}`, { detail }));
// LA PUERTA DE LOS CHIPS: la API pública del HUD (window.ONE_HUD.abrirPanel) —
// el mismo canal que el orbe del mapa usa. Cero duplicación de navegación.
const abrirPanel = (panel) => globalThis.ONE_HUD?.abrirPanel?.(panel);

const ETIQUETAS = {
  devastador: "DEVASTADOR · se esquiva",
  rapido: "RÁPIDO · apuesta o Haki",
  aliento: "CARGA · se corta",
  aturdido: "APABULLADO · golpe libre",
  vendado: "VENDADO · sigue veloz"
};

const FASES_NOMBRE = { 1: "Apertura", 2: "La Furia Despierta", 3: "El Último Aliento" };

function css() {
  return `
  .cubierta-root{position:fixed;inset:auto 0 64px 0;z-index:840;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:.5rem;font-family:inherit}
  .cubierta-root[oculta]{display:none}
  .cubierta-chips{pointer-events:auto;display:flex;gap:.45rem;max-width:min(96vw,560px);flex-wrap:wrap;justify-content:center;padding:0 .6rem}
  .cubierta-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.4rem .7rem;border-radius:999px;border:1px solid rgba(224,190,106,.35);background:rgba(9,20,33,.88);color:#e6d9b8;font-size:.74rem;cursor:pointer;backdrop-filter:blur(4px);box-shadow:0 6px 18px rgba(0,0,0,.35)}
  .cubierta-chip b{color:#f0c94a;font-weight:700}
  .cubierta-chip.duelo{border-color:#e5484d;color:#ff9aa0;animation:cubierta-pulso 1.2s ease-in-out infinite}
  .cubierta-chip.bandabaja{border-color:#e5484d}
  .cubierta-chip small{opacity:.75}
  .cubierta-duelo{pointer-events:auto;width:min(96vw,560px);border-radius:16px 16px 0 0;border:1px solid rgba(224,190,106,.4);border-bottom:none;background:linear-gradient(180deg,rgba(10,22,36,.96),rgba(6,14,24,.98));padding:.7rem .85rem .8rem;box-shadow:0 -10px 40px rgba(0,0,0,.5);backdrop-filter:blur(6px)}
  .cubierta-duelo-head{display:flex;justify-content:space-between;align-items:baseline;gap:.5rem;margin-bottom:.45rem}
  .cubierta-duelo-head strong{color:#f0c94a;font-size:.95rem;letter-spacing:.02em}
  .cubierta-duelo-head small{color:#9fb2c8;font-size:.7rem}
  .cubierta-barras{display:flex;flex-direction:column;gap:.3rem;margin-bottom:.5rem}
  .cubierta-barra{display:grid;grid-template-columns:auto 1fr auto;gap:.5rem;align-items:center;font-size:.72rem;color:#cdd8e6}
  .cubierta-track{height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
  .cubierta-fill{height:100%;border-radius:99px;transition:width .4s ease}
  .cubierta-fill.jefe{background:linear-gradient(90deg,#a4262c,#e5484d)}
  .cubierta-fill.alma{background:linear-gradient(90deg,#1f7a4d,#3ecf8e)}
  .cubierta-intencion{border-radius:10px;padding:.5rem .6rem;background:rgba(224,190,106,.09);border:1px solid rgba(224,190,106,.25);margin-bottom:.55rem}
  .cubierta-intencion .cubierta-etiqueta{display:inline-block;font-size:.68rem;font-weight:700;letter-spacing:.06em;color:#f0c94a;margin-bottom:.15rem}
  .cubierta-intencion p{margin:0;font-size:.78rem;color:#dfe7f0;line-height:1.3}
  .cubierta-posturas{display:grid;grid-template-columns:repeat(3,1fr);gap:.45rem;margin-bottom:.45rem}
  .cubierta-posturas button{padding:.6rem .2rem;border-radius:10px;border:1px solid rgba(224,190,106,.4);background:rgba(224,190,106,.1);color:#f2e6c4;font-size:.82rem;font-weight:700;cursor:pointer}
  .cubierta-posturas button:active{transform:scale(.97)}
  .cubierta-posturas button.secundario{background:rgba(255,255,255,.05);color:#cdd8e6;border-color:rgba(255,255,255,.15)}
  .cubierta-posturas button[disabled]{opacity:.45;cursor:not-allowed}
  .cubierta-todo-nada{width:100%;padding:.7rem;border-radius:10px;border:1px solid #e5484d;background:rgba(229,72,77,.16);color:#ff8a8f;font-weight:800;font-size:.9rem;letter-spacing:.05em;cursor:pointer;animation:cubierta-pulso 1.1s ease-in-out infinite;margin-bottom:.45rem}
  .cubierta-resonancia{font-size:.7rem;color:#9fb2c8;letter-spacing:.08em;text-align:center;margin-bottom:.4rem}
  .cubierta-resonancia.listo{color:#ff8a8f;font-weight:700}
  .cubierta-relato{max-height:64px;overflow:hidden;font-size:.72rem;color:#93a5ba;display:flex;flex-direction:column;gap:.15rem}
  .cubierta-relato p{margin:0;line-height:1.35}
  .cubierta-salir{background:none;border:none;color:#7d90a6;font-size:.72rem;cursor:pointer;text-decoration:underline;padding:.2rem;margin-top:.3rem}
  .cubierta-cerrar{position:absolute;top:.4rem;right:.6rem;background:none;border:none;color:#7d90a6;font-size:.9rem;cursor:pointer}
  @media (prefers-reduced-motion: reduce){.cubierta-chip.duelo,.cubierta-todo-nada{animation:none}}
  @keyframes cubierta-pulso{0%,100%{box-shadow:0 0 0 0 rgba(229,72,77,.4)}50%{box-shadow:0 0 0 9px rgba(229,72,77,0)}}
  `;
}

// EL DUELO EN LA CUBIERTA: la hoja inferior que se juega sin abrir nada
function dibujarDuelo(hoja, character) {
  const duelo = character.dueloEnCurso;
  const lecturas = Math.max(0, Math.min(5, Number(duelo.lecturas) || 0));
  const listo = lecturas >= 3;

  const head = document.createElement("div");
  head.className = "cubierta-duelo-head";
  const nombre = document.createElement("strong");
  nombre.textContent = duelo.jefe;
  const fase = document.createElement("small");
  fase.textContent = `${FASES_NOMBRE[duelo.fase] || "Duelo"} · intercambio ${duelo.turno}`;
  head.append(nombre, fase);

  const barras = document.createElement("div");
  barras.className = "cubierta-barras";
  const barraJefe = document.createElement("div");
  barraJefe.className = "cubierta-barra";
  const labelJefe = document.createElement("span");
  labelJefe.textContent = "⚔︎";
  const trackJefe = document.createElement("div");
  trackJefe.className = "cubierta-track";
  trackJefe.setAttribute("role", "img");
  trackJefe.setAttribute("aria-label", `Vida de ${duelo.jefe}: ${Math.round(duelo.hpJefe)}%`);
  const fillJefe = document.createElement("div");
  fillJefe.className = "cubierta-fill jefe";
  fillJefe.style.width = `${Math.max(0, Math.min(100, duelo.hpJefe))}%`;
  trackJefe.append(fillJefe);
  const numJefe = document.createElement("span");
  numJefe.textContent = `${Math.round(duelo.hpJefe)}%`;
  barraJefe.append(labelJefe, trackJefe, numJefe);
  const hp = Number(character.stats?.health) || 0;
  const maxHp = Number(character.stats?.maxHealth) || 100;
  const barraAlma = document.createElement("div");
  barraAlma.className = "cubierta-barra";
  const labelAlma = document.createElement("span");
  labelAlma.textContent = "❤";
  const trackAlma = document.createElement("div");
  trackAlma.className = "cubierta-track";
  trackAlma.setAttribute("role", "img");
  trackAlma.setAttribute("aria-label", `Vida propia: ${Math.round((hp / maxHp) * 100)}%`);
  const fillAlma = document.createElement("div");
  fillAlma.className = "cubierta-fill alma";
  fillAlma.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
  trackAlma.append(fillAlma);
  const numAlma = document.createElement("span");
  numAlma.textContent = `${hp} HP`;
  barraAlma.append(labelAlma, trackAlma, numAlma);
  barras.append(barraJefe, barraAlma);

  const intencion = document.createElement("div");
  intencion.className = "cubierta-intencion";
  const etiqueta = document.createElement("span");
  etiqueta.className = "cubierta-etiqueta";
  etiqueta.textContent = ETIQUETAS[duelo.intencion?.tipo] || "RÁPIDO";
  const texto = document.createElement("p");
  texto.textContent = `${duelo.jefe} ${duelo.intencion?.texto || ""}`;
  intencion.append(etiqueta, texto);

  const resonancia = document.createElement("div");
  resonancia.className = `cubierta-resonancia${listo ? " listo" : ""}`;
  resonancia.textContent = listo
    ? `LECTURAS ${"●".repeat(lecturas)}${"○".repeat(5 - lecturas)} · EL TODO O NADA ESTÁ LISTO`
    : `LECTURAS ${"●".repeat(lecturas)}${"○".repeat(5 - lecturas)} · 3 limpias desbloquean la apuesta`;

  const posturas = document.createElement("div");
  posturas.className = "cubierta-posturas";
  for (const [accion, label, ayuda] of [
    ["golpear", "Golpear", "interrumpe la carga"],
    ["esquivar", "Esquivar", "evita lo pesado"],
    ["haki", "Haki", "la Armadura frena lo veloz"]
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    if (accion !== "golpear") button.className = "secundario";
    button.textContent = label;
    button.title = ayuda;
    button.setAttribute("aria-label", `${label} — ${ayuda}`);
    if (accion === "haki" && !character.haki?.busoshoku) {
      button.disabled = true;
      button.textContent = "Sin Haki";
      button.title = "Necesitás despertar el Haki de Armadura";
    }
    button.addEventListener("click", () => emitir("duelo-responder", { accion }));
    posturas.append(button);
  }

  const relato = document.createElement("div");
  relato.className = "cubierta-relato";
  for (const linea of (duelo.relato || []).slice(0, 2)) {
    const p = document.createElement("p");
    p.textContent = linea;
    relato.append(p);
  }

  const salir = document.createElement("button");
  salir.type = "button";
  salir.className = "cubierta-salir";
  salir.textContent = "Retirarse de la guarida";
  salir.addEventListener("click", () => emitir("duelo-retirar"));

  hoja.append(head, barras, intencion, resonancia);
  if (listo) {
    const apuesta = document.createElement("button");
    apuesta.type = "button";
    apuesta.className = "cubierta-todo-nada";
    apuesta.textContent = "⚡ TODO O NADA";
    apuesta.title = "La apuesta de la voluntad: ×2.2 en un golpe. Si no muere, la bestia respira (+15 HP) y te cobra a 1.7× sin defensa.";
    apuesta.setAttribute("aria-label", "TODO O NADA — el golpe que se apuesta");
    apuesta.addEventListener("click", () => emitir("duelo-responder", { accion: "todo-o-nada" }));
    hoja.append(apuesta);
  }
  hoja.append(posturas, relato, salir);
}

// LA BANDA DEL MUNDO: los chips que hablan sin abrir nada
function dibujarChips(banda, character) {
  const crew = Array.isArray(character.crew) ? character.crew : [];
  if (crew.length) {
    const moral = Math.round(crew.reduce((suma, m) => suma + (Number(m?.loyalty) || 0), 0) / crew.length);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `cubierta-chip${moral < 40 ? " bandabaja" : ""}`;
    chip.title = "Tu tripulación mira cómo capitaneás. Tap para ver la cubierta (panel Barco).";
    const texto = moral < 40
      ? `<b>👥 ${moral}%</b> la banda murmura`
      : `<b>👥 ${moral}%</b> la banda firme`;
    chip.innerHTML = texto;
    chip.addEventListener("click", () => abrirPanel("chest"));
    banda.append(chip);
  }
  const rumor = (character.world?.news || []).find((n) => Number(n?.day) === Number(character.world?.day));
  if (rumor) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "cubierta-chip";
    chip.title = "Lo que se cuenta hoy. Tap para la Bitácora del Mar.";
    chip.innerHTML = `<small>🗞</small> ${String(rumor.text).slice(0, 44)}…`;
    chip.addEventListener("click", () => abrirPanel("news"));
    banda.append(chip);
  }
}

// EL LATIDO: se llama en cada paint del HUD — reconstruye solo si el mundo cambió
export function renderCubierta(character) {
  if (!character) return;
  if (!cubierta) {
    const style = document.createElement("style");
    style.textContent = css();
    document.head.append(style);
    cubierta = document.createElement("div");
    cubierta.className = "cubierta-root";
    cubierta.setAttribute("oculta", "");
    document.body.append(cubierta);
  }
  const duelo = character.dueloEnCurso;
  const crew = Array.isArray(character.crew) ? character.crew : [];
  const moral = crew.length ? Math.round(crew.reduce((suma, m) => suma + (Number(m?.loyalty) || 0), 0) / crew.length) : null;
  const rumor = (character.world?.news || []).find((n) => Number(n?.day) === Number(character.world?.day));
  // LA FIRMA: solo reconstruir cuando algo de verdad cambió (los taps no mueren)
  const nuevaFirma = JSON.stringify([
    Boolean(duelo), duelo?.jefe, duelo?.turno, duelo?.hpJefe, duelo?.fase, duelo?.intencion?.tipo,
    duelo?.lecturas, (duelo?.relato || []).join("|"), character.stats?.health,
    duelo === null && moral, duelo === null && rumor?.text,
    character.haki?.busoshoku
  ]);
  if (nuevaFirma === firma) return;
  firma = nuevaFirma;
  cubierta.replaceChildren();
  if (!duelo && !moral && !rumor) {
    cubierta.setAttribute("oculta", "");
    return;
  }
  cubierta.removeAttribute("oculta");
  if (duelo) {
    const hoja = document.createElement("section");
    hoja.className = "cubierta-duelo";
    hoja.setAttribute("aria-label", `Duelo en curso contra ${duelo.jefe} — se juega desde el mapa`);
    dibujarDuelo(hoja, character);
    cubierta.append(hoja);
  } else {
    const banda = document.createElement("div");
    banda.className = "cubierta-chips";
    dibujarChips(banda, character);
    cubierta.append(banda);
  }
}
