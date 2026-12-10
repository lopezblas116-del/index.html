// ═══════════════════════════════════════════════════════════════════════════
// EL MODO BIT · interfaz (refs #36)
// Una superficie propia e independiente del sistema de paneles del HUD: una
// vida entera no cabe en una hoja. Dark náutico, timeline sombría, decisiones
// al toque. Todo el texto en español, tono seco.
// ═══════════════════════════════════════════════════════════════════════════
import { guardar, cargar, borrar, continuarLinaje, nacer, envejecer, elegir, estudiar, delinquir,
  cortejar, casarse, tenerHijo, jubilarse, estadoInicial } from './vida.js';
import { ESTUDIOS, DELITOS } from './datos.js';

let raiz = null;
let bit = null;
let rngActual = Math.random;

const CSS = `
#bit-veil{position:fixed;inset:0;z-index:1700;display:none;pointer-events:auto;background:
  radial-gradient(120% 90% at 50% 0%, #16233f 0%, #0b1224 55%, #070c18 100%);color:#eef2f9;
  font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
#bit-veil.bit-abierto{display:block}
.bit-marco{height:100%;max-width:680px;margin:0 auto;display:flex;flex-direction:column;padding:clamp(8px,2vw,20px)}
.bit-cabecera{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;padding:8px 56px 8px 4px;border-bottom:1px solid rgba(244,180,26,.25)}
.bit-cabecera h2{font-size:clamp(15px,4vw,20px);letter-spacing:.14em;margin:0;color:#f4b41a;font-weight:800;text-transform:uppercase}
.bit-cabecera .bit-gen{color:#8fa0bd;font-size:12px;letter-spacing:.06em}
.bit-recursos{margin-left:auto;display:flex;gap:10px;font-size:12px;color:#c3cddc;font-variant-numeric:tabular-nums}
.bit-recursos b{color:#f2f5fa}
.bit-chips{display:flex;flex-wrap:wrap;gap:8px;padding:10px 4px}
.bit-chip{flex:1 1 150px;min-width:120px;background:rgba(18,29,54,.9);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:7px 10px}
.bit-chip small{display:block;color:#8fa0bd;font-size:10px;letter-spacing:.12em;text-transform:uppercase}
.bit-chip .bit-barra{margin-top:5px;height:7px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}
.bit-chip .bit-barra i{display:block;height:100%;border-radius:4px;background:#f4b41a;transition:width .3s}
.bit-chip.bit-vida i{background:#e05252}.bit-chip.bit-animo i{background:#f4b41a}
.bit-chip.bit-tino i{background:#5bb3d4}.bit-chip.bit-rostro i{background:#c98fd6}
.bit-chip b{font-size:13px;color:#f2f5fa;font-variant-numeric:tabular-nums}
.bit-timeline{flex:1;overflow-y:auto;padding:6px 4px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.bit-momento{display:grid;grid-template-columns:44px 1fr;gap:10px;padding:8px 2px;border-bottom:1px solid rgba(255,255,255,.05)}
.bit-momento .bit-edad{color:#f4b41a;font-weight:800;font-size:12px;text-align:right;font-variant-numeric:tabular-nums;padding-top:2px}
.bit-momento p{margin:0;font-size:13px;color:#c9d3e4}
.bit-momento.bit-nacimiento p{color:#f4d774}.bit-momento.bit-muerte p{color:#e05252;font-weight:600}
.bit-momento.bit-accion p{color:#9fb4d4}
.bit-pendiente{margin:8px 4px;padding:12px;background:rgba(244,180,26,.08);border:1px solid rgba(244,180,26,.4);border-radius:12px}
.bit-pendiente p{margin:0 0 10px;font-size:13.5px;color:#f2ecd9}
.bit-pendiente .bit-opciones{display:grid;gap:8px}
.bit-pendiente button{min-height:44px;padding:8px 12px;border:1px solid rgba(244,180,26,.5);border-radius:10px;background:rgba(18,29,54,.9);color:#f2f5fa;font-size:13px;font-weight:600;text-align:left}
.bit-pendiente button:active{background:rgba(244,180,26,.2)}
.bit-acciones{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;padding:10px 4px;border-top:1px solid rgba(255,255,255,.08)}
.bit-acciones button{min-height:46px;padding:8px 10px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:transparent;color:#c3cddc;font-size:12px;font-weight:600}
.bit-acciones button:active{background:rgba(255,255,255,.07)}
.bit-acciones .bit-principal{grid-column:1/-1;min-height:52px;background:#f4b41a;color:#1a2236;border:none;font-size:15px;font-weight:800;letter-spacing:.04em}
.bit-acciones select{min-height:46px;padding:8px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:#0e1830;color:#c3cddc;font-size:12px}
.bit-velo-muerto{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(4,7,15,.94);padding:24px;text-align:center}
.bit-velo-muerto h3{margin:0;font-size:clamp(18px,6vw,26px);letter-spacing:.2em;color:#e05252;text-transform:uppercase}
.bit-velo-muerto p{margin:0;color:#9fb4d4;font-size:14px;max-width:420px}
.bit-velo-muerto .bit-herencia{color:#f4d774;font-size:16px;font-weight:700}
.bit-velo-muerto button{min-height:50px;padding:10px 22px;border:none;border-radius:12px;background:#f4b41a;color:#1a2236;font-size:15px;font-weight:800}
.bit-portada{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center}
.bit-portada p{margin:0;color:#9fb4d4;max-width:430px;font-size:14px}
.bit-portada h3{margin:0;color:#f4b41a;font-size:clamp(16px,5vw,22px);letter-spacing:.16em;text-transform:uppercase}
.bit-portada button{min-height:52px;padding:10px 26px;border:none;border-radius:12px;background:#f4b41a;color:#1a2236;font-size:15px;font-weight:800}
.bit-cerrar{position:absolute;top:10px;right:10px;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(18,29,54,.9);color:#eef2f9;font-size:18px}
@media (max-width:480px){.bit-marco{padding:8px}.bit-recursos{width:100%;margin-left:0;justify-content:space-between}}
`;

function el(tag, className, texto) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (texto != null) n.textContent = texto;
  return n;
}

function espejoPrincipal(muerta, mensaje) {
  // la herencia atraviesa al mundo vivo: berries + cartel + bitácora (refs #36)
  // IMPORTANTE: corre CON LA VIDA MUERTA en la mano — si se llama después de
  // continuarLinaje(), bit.vivos ya es el recién nacido y espejaría nada (bug visto jugando).
  try {
    const c = window.ONE_LATAM?.getCharacter?.();
    if (!c || !muerta || muerta.vivo) return;
    const herencia = Math.max(0, Math.round((muerta.herencia || 0) * 0.1)); // el mundo vivo recibe el 10% del bruto
    c.berries = Math.max(0, (c.berries || 0)) + herencia;
    c.reputation = Math.max(0, Math.round((c.reputation || 0)) + Math.round((muerta.cartel || 0) * 0.3));
    c.bounty = Math.max(c.bounty || 0, Math.round((muerta.cartel || 0) * 0.4));
    c.log.unshift({ time: new Date().toISOString(), message: `[BIT · Gen ${muerta.gen}] ${muerta.nombre} murió a los ${muerta.edad}: ${muerta.causa}. El linaje deja ฿${herencia} en tu cofre.` });
    c.log = c.log.slice(0, 80);
    document.dispatchEvent(new CustomEvent('onepiece:systems-toast', { detail: { message: mensaje } }));
    document.dispatchEvent(new CustomEvent('onepiece:block1-render'));
  } catch (e) { /* el modo bit vive aunque el espejo falle */ }
}

function pintaStats() {
  const v = bit.vivos;
  const filas = [
    ['bit-vida', 'Vida', v.stats.vida], ['bit-animo', 'Ánimo', v.stats.animo],
    ['bit-tino', 'Tino', v.stats.tino], ['bit-rostro', 'Rostro', v.stats.rostro]
  ];
  raiz.querySelector('.bit-chips').replaceChildren(...filas.map(([clase, nombre, valor]) => {
    const chip = el('div', `bit-chip ${clase}`);
    chip.append(el('small', null, nombre));
    const barra = el('div', 'bit-barra'); const linea = el('i'); linea.style.width = `${Math.max(2, valor)}%`;
    barra.append(linea); chip.append(el('b', null, `${valor}`), barra);
    return chip;
  }));
  raiz.querySelector('[data-bit-berries]').textContent = `฿${(v.berries || 0).toLocaleString('es')}`;
  raiz.querySelector('[data-bit-cartel]').textContent = `Cartel ฿${(v.cartel || 0).toLocaleString('es')}`;
  raiz.querySelector('[data-bit-gen]').textContent = `Generación ${v.gen} · ${v.familia} · ${v.puerto}`;
}

function pintaTimeline() {
  const caja = raiz.querySelector('.bit-timeline');
  caja.replaceChildren(...bit.vivos.bitacora.map((m) => {
    const fila = el('div', `bit-momento bit-${m.tipo}`);
    fila.append(el('span', 'bit-edad', `${m.edad}a`), el('p', null, m.texto));
    return fila;
  }));
  caja.scrollTop = 0;
}

function pintaAcciones() {
  const v = bit.vivos;
  const zona = raiz.querySelector('.bit-acciones');
  zona.replaceChildren();
  const btnAños = el('button', 'bit-principal', v.estado === 'prision' ? `Cumplir años · prisión (${v.prisionAnios} restantes)` : 'Cumplir años');
  btnAños.addEventListener('click', () => {
    const r = envejecer(rngActual, bit.vivos);
    if (!r.ok) { anuncia(r.mensaje); return; }
    if (r.murio) espejoPrincipal(bit.vivos, `El modo Bit recuerda: ${bit.vivos.nombre} cayó (${bit.vivos.causa}).`);
    persiste(); pinta();
  });
  zona.append(btnAños);
  if (!v.vivo) return;

  if (v.pendiente) {
    const panel = el('div', 'bit-pendiente');
    panel.append(el('p', null, v.pendiente.texto));
    const opciones = el('div', 'bit-opciones');
    v.pendiente.opciones.forEach((t, i) => {
      const b = el('button', null, t);
      b.addEventListener('click', () => { elegir(rngActual, bit.vivos, i); persiste(); pinta(); });
      opciones.append(b);
    });
    panel.append(opciones);
    raiz.querySelector('.bit-timeline').before(panel);
    return; // con decisión pendiente, nada más se toca
  }

  const selEstudios = el('select');
  selEstudios.append(el('option', null, 'Estudiar…'));
  ESTUDIOS.forEach(e => {
    const o = el('option', null, `${e.nombre} · ฿${e.costo}`); o.value = e.k;
    if (v.educacion.includes(e.k)) o.disabled = true;
    selEstudios.append(o);
  });
  selEstudios.addEventListener('change', () => { if (selEstudios.value) { anuncia(estudiar(rngActual, bit.vivos, selEstudios.value).mensaje); selEstudios.selectedIndex = 0; persiste(); pinta(); } });

  const selDelitos = el('select');
  selDelitos.append(el('option', null, 'Delinquir…'));
  DELITOS.forEach(d => { const o = el('option', null, d.nombre); o.value = d.id; selDelitos.append(o); });
  selDelitos.addEventListener('change', () => { if (selDelitos.value) { anuncia(delinquir(rngActual, bit.vivos, selDelitos.value).mensaje); selDelitos.selectedIndex = 0; persiste(); pinta(); } });

  const btnCortejar = el('button', null, v.amor >= 1 ? 'Mantener el amor' : 'Cortejar');
  btnCortejar.addEventListener('click', () => { anuncia(cortejar(rngActual, bit.vivos).mensaje); persiste(); pinta(); });
  const btnCasarse = el('button', null, v.casado ? 'Alianza firmada' : 'Casarse · ฿300');
  btnCasarse.addEventListener('click', () => { anuncia(casarse(bit.vivos).mensaje); persiste(); pinta(); });
  const btnHijo = el('button', null, v.hijos > 0 ? `Tener otro hijo (${v.hijos})` : 'Tener un hijo');
  btnHijo.addEventListener('click', () => { anuncia(tenerHijo(rngActual, bit.vivos).mensaje); persiste(); pinta(); });
  const btnJubilarse = el('button', null, v.carrera ? 'Dejar el oficio' : 'Sin oficio');
  btnJubilarse.addEventListener('click', () => { anuncia(jubilarse(bit.vivos).mensaje); persiste(); pinta(); });
  zona.append(selEstudios, selDelitos, btnCortejar, btnCasarse, btnHijo, btnJubilarse);
}

function pintaVelo() {
  const v = bit.vivos;
  if (v.vivo) { raiz.querySelector('.bit-velo-muerto')?.remove(); return; }
  let velo = raiz.querySelector('.bit-velo-muerto');
  if (!velo) {
    velo = el('div', 'bit-velo-muerto');
    velo.append(
      el('h3', null, 'La vida terminó'),
      el('p', null, ''),
      el('p', 'bit-herencia', ''),
      el('p', null, `${v.nombre} · generación ${v.gen} · ${v.hijos} hijo(s) que llevan la sangre.`),
      (() => { const b = el('button', null, 'Continuar el linaje'); b.addEventListener('click', () => { const muerta = bit.vivos; espejoPrincipal(muerta, `El linaje deja ฿${Math.round((muerta.herencia || 0) * 0.1).toLocaleString('es')} en tu cofre.`); continuarLinaje(rngActual, bit); persiste(); pinta(); }); return b; })()
    );
    raiz.querySelector('.bit-marco').append(velo);
  }
  velo.children[1].textContent = `${v.nombre} murió a los ${v.edad} ${v.edad === 1 ? 'año' : 'años'}: ${v.causa}.`;
  velo.children[2].textContent = `Herencia del linaje: ฿${(v.herencia || 0).toLocaleString('es')}`;
}

function pintaPortada() {
  const marco = raiz.querySelector('.bit-marco');
  if (bit.vivos) { marco.querySelector('.bit-portada')?.remove(); return; }
  const portada = el('div', 'bit-portada');
  portada.append(
    el('h3', null, 'Una vida entera'),
    el('p', null, 'El modo Bit: nacés en un puerto del mundo vivo, envejecés año a año, elegís entre el yunque y el mar. Cada decisión deja huella; la muerte es una más — el linaje sigue.'),
    (() => { const b = el('button', null, 'Nacer en el puerto'); b.addEventListener('click', () => { continuarLinaje(rngActual, bit); persiste(); pinta(); }); return b; })()
  );
  marco.append(portada);
}

function anuncia(mensaje) {
  const chip = raiz.querySelector('[data-bit-anuncio]');
  if (chip) { chip.textContent = mensaje; chip.hidden = false; clearTimeout(anuncia._t); anuncia._t = setTimeout(() => { chip.hidden = true; }, 3200); }
}

function pinta() {
  if (!raiz || !bit) return;
  pintaPortada();
  const sinVida = !bit.vivos;
  raiz.querySelector('.bit-cabecera').style.display = sinVida ? 'none' : 'flex';
  raiz.querySelector('.bit-chips').style.display = sinVida ? 'none' : 'flex';
  raiz.querySelector('.bit-timeline').style.display = sinVida ? 'none' : 'block';
  raiz.querySelector('.bit-acciones').style.display = sinVida ? 'none' : 'grid';
  if (sinVida) return;
  raiz.querySelector('.bit-pendiente')?.remove();
  pintaStats(); pintaTimeline(); pintaAcciones(); pintaVelo();
  raiz.querySelector('[data-bit-nombre]').textContent = `${bit.vivos.nombre} · ${bit.vivos.edad} ${bit.vivos.edad === 1 ? 'año' : 'años'}${bit.vivos.estado === 'prision' ? ' · PRESO' : ''}`;
}

function persiste() { guardar(bit); }

export function abrir(rng = Math.random) {
  rngActual = rng || Math.random;
  bit = cargar();
  if (!bit) bit = { version: 1, gen: 0, vivo: false, nombres: [], vidas: [], vivos: null };
  bit.vivos = bit.vidas?.length ? bit.vidas[bit.vidas.length - 1] : null;
  if (bit.vivos && bit.vivos.vivo === false) { /* la muerte ya está pintada */ }
  if (!raiz) construye();
  raiz.classList.add('bit-abierto');
  pinta();
}

export function cerrar() { raiz?.classList.remove('bit-abierto'); }

function construye() {
  const style = document.createElement('style'); style.textContent = CSS;
  document.head.append(style);
  raiz = document.createElement('div'); raiz.id = 'bit-veil';
  const marco = el('div', 'bit-marco');
  const cabecera = el('div', 'bit-cabecera');
  cabecera.append(el('h2', null, 'El modo Bit'));
  const gen = el('span', 'bit-gen'); gen.setAttribute('data-bit-gen', ''); cabecera.append(gen);
  const recursos = el('div', 'bit-recursos');
  recursos.append(el('b', null, ''), el('span', null, ''));
  recursos.children[0].setAttribute('data-bit-berries', '');
  recursos.children[1].setAttribute('data-bit-cartel', '');
  cabecera.append(recursos);
  const anuncio = el('p', 'bit-gen'); anuncio.setAttribute('data-bit-anuncio', ''); anuncio.hidden = true;
  anuncio.style.cssText = 'width:100%;margin:2px 0 0';
  const nombre = el('span', 'bit-gen'); nombre.setAttribute('data-bit-nombre', '');
  cabecera.append(nombre, anuncio);
  const chips = el('div', 'bit-chips');
  const timeline = el('div', 'bit-timeline');
  const acciones = el('div', 'bit-acciones');
  const btnCerrar = el('button', 'bit-cerrar', '✕');
  btnCerrar.setAttribute('aria-label', 'Cerrar el modo Bit');
  btnCerrar.addEventListener('click', cerrar);
  marco.append(cabecera, chips, timeline, acciones);
  raiz.append(marco, btnCerrar);
  document.body.append(raiz);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && raiz.classList.contains('bit-abierto')) cerrar(); });
}

// el botón BIT del dock llama por aquí
window.BitVida = { abrir, cerrar };
