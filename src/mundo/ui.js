// UI: portada viva, feed, wizard de creación, ficha/Tarjeta del Alma, susurros, ajustes.
// Los encuentros conectan el mundo vivo con la política del juego raíz (main.js).
import { islandEncountersFor } from '../island_encounters.js';
import { getMapIslands } from '../map.js';
import { getTavernCandidates } from '../systems.js';
import { CARAVEL_COST, CHALUPA_COST } from '../config.js';
import { svgIcon } from '../ui/icons.js';
import { countUnreadWorldEvents } from './notificaciones.js';
(function (G) {
  const { esc, fmtBelis, hhmm, esNoche } = G.U;
  const D = G.D;
  const UI = (G.UI = G.UI || {});
  let sim = null; // lo inyecta main
  let leidasHasta = -1;
  UI.setSim = function (s) {
    const changed = s !== sim;
    sim = s;
    if (changed) {
      leidasHasta = (sim?.feed || []).reduce(
        (latest, event) => Math.max(latest, Number(event.i) || -1),
        -1
      );
    }
    // LAS TUMBAS VUELVEN: un mundo cargado re-planta sus caídos en el mapa (refs #24)
    (sim?.tumbas || []).forEach((tb) => { const islN = D.ISLA[tb.isl]?.n; if (islN) registrarTumba(islN, { name: 'Tumba de ' + tb.n, causa: tb.causa }); });
    pintaBadges();
  };
  // EL PUENTE DEL ADIÓS: la muerte del sim planta la tumba sin importar módulos
  UI.plantaTumba = (islaNombre, tumba) => registrarTumba(islaNombre, tumba);
  const $ = (id) => document.getElementById(id);

  // ── Utilidades DOM ──
  UI.el = function (html) {
    const d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstChild;
  };
  UI.textoCharla = function (linea) {
    // *insultos* en rojo
    return esc(linea).replace(/\*(.+?)\*/g, '<span class="insulto">*$1*</span>');
  };

  // ── Cabecera ──
  UI.renderHeader = function () {
    const almas = sim.agents.filter(a => a.state !== 'muerto' && a.state !== 'retirado').length;
    // UN SOLO RELOJ en pantalla: el de la barra del mundo vivo (con su luna).
    // La marca del HUD RPG ya no repite día/hora — no hay dos motores de tiempo visibles.
    // Una sola luz: la atmósfera (noche/día) sigue al MISMO reloj que se pinta.
    // El HUD solo puede añadir "mist" (Franja de Calma); nunca un reloj distinto.
    const luz = esNoche(sim.minOfDay()) ? 'night' : 'day';
    if (document.body.dataset.atmosphere !== 'mist') document.body.dataset.atmosphere = luz;
  };

  // ── Feed ──
  let filtro = 'mimar'; // canon por defecto: tu feed narra TU mar, no el mundo entero
  // Solo destaca sucesos personales, hitos globales y noticias importantes del mar propio.
  function sinLeer() {
    if (!sim) return 0;
    const region = sim.user && D.ISLA[sim.user.isl]?.reg;
    return countUnreadWorldEvents(sim.feed, leidasHasta, sim.user?.id, region);
  }
  function pintaBadges() {
    const n = sinLeer();
    const marca = (el, clase) => {
      let b = el.querySelector('.' + clase);
      if (n <= 0) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('span'); b.className = clase; el.append(b); }
      b.textContent = n > 9 ? '9+' : String(n);
    };
    // Bitácora ya no tiene botón propio en el dock: su pulso de avisos sin leer
    // vive en la puerta MUNDO (la Bitácora se abre dentro, en «Descubre»)
    document.querySelectorAll('#bottom-nav [data-hud-panel="mundo"]').forEach((el) => {
      marca(el, 'mil-badge');
      if (n > 0) {
        el.setAttribute('aria-label', `El Mundo Vivo: ${n} avisos sin leer`);
        el.title = `${n} avisos del mundo sin leer (la Bitácora vive dentro)`;
      } else {
        el.removeAttribute('aria-label');
        el.title = 'El Mundo Vivo';
      }
    });
    // el teleportador también grita: el ítem del menú y el propio orbe
    const itemMenu = document.querySelector('[data-mil-accion="bitacora"]');
    if (itemMenu) marca(itemMenu, 'mil-badge');
    const globo = document.getElementById('mil-globo');
    if (globo) {
      marca(globo, 'mil-badge-globo');
      globo.title = n > 0 ? `${n} avisos del mundo sin leer` : 'Menú del mundo vivo';
    }
  }
  // el mundo no duerme: el orbe y el teleportador se revisan en cada respiro
  setInterval(() => pintaBadges(), 4000);
  UI.marcarLeidas = function () {
    if (sim && sim.feed.length) leidasHasta = sim.feed[sim.feed.length - 1].i;
    pintaBadges();
  };
  UI.setFiltro = function (f) {
    filtro = f; UI.renderFeed(true);
    if (UI._refrescoFeed) UI._refrescoFeed(); // la Bitácora del HUD se repinta con el filtro nuevo
  };
  UI.renderFeed = function (soloNuevos) {
    const caja = $('feed');
    if (!caja || !caja.offsetParent) return; // el drawer viejo ya no existe: no pintar en lo invisible
    let lista = sim.feed.slice(-120).reverse();
    const usuario = sim.user;
    const marDelUsuario = usuario && D.ISLA[usuario.isl] ? D.ISLA[usuario.isl].reg : null;
    if (filtro === 'mimar') lista = marDelUsuario ? lista.filter(e => e.reg === marDelUsuario || !e.reg || (usuario && e.ids.includes(usuario.id))) : lista;
    if (filtro === 'importante') lista = lista.filter(e => e.imp >= 4);
    if (filtro === 'mio') lista = lista.filter(e => usuario && e.ids.includes(usuario.id));
    const html = lista.map(e => {
      const cls = e.imp >= 6 ? 'imp-alta' : e.imp >= 4 ? 'imp-media' : '';
      const marca = e.imp >= 4 ? '★' : '·';
      const mar = e.reg && D.NOMBRE_MAR[e.reg] ? D.NOMBRE_MAR[e.reg] : '';
      const tag = mar ? '<span class="fmar">' + esc(mar) + '</span>' : '';
      return '<div class="fe ' + cls + '"><span class="fh">' + 'D' + Math.floor(e.t / 1440) + ' ' + hhmm(e.t % 1440) + '</span><span class="fi">' + marca + '</span>' + tag + ' ' + esc(e.txt) + '</div>';
    }).join('');
    caja.innerHTML = html || '<div class="fe vacio">Silencio en el mar…</div>';
    const abierta = !($('mil-feed-drawer')?.classList.contains('oculto'));
    if (abierta) UI.marcarLeidas(); else pintaBadges();
  };

  // ── LA FRASE QUE VENDE LA ISLA: armada SOLO con datos reales del mundo
  //    (tema, amo vigente, frente abierto, ocultación). Nada inventado: es la
  //    presentación dramática que separa esta isla de las demás. ──
  const HOOK_TEMA = {
    verde: 'el verde de esta tierra no pide permiso a nadie', bosque: 'los árboles viejos no cuentan lo que vieron caer',
    tropical: 'el calor del puerto esconde apuestas más calientes', ciudad: 'las calles tienen memoria, y deudas',
    desierto: 'la arena guarda monedas de capitanes sin nombre', nieve: 'bajo la nieve, el hielo conserva promesas rotas',
    jungla: 'lo que la jungla toma, la jungla no lo devuelve', industrial: 'el humo de las fábricas paga mejor que la pesca',
    futurista: 'aquí el futuro llegó antes que la ley', mar: 'el puerto vive del mar y muere por él',
    fortaleza: 'los muros altos cobran alquileres altos', oscuro: 'de noche aquí nadie camina solo',
    rocosa: 'los acantilados devuelven los gritos de los que saltaron', puerto: 'todo pasa primero por este muelle',
    blanco: 'una isla sin sombra no puede esconder nada… dicen', japon: 'las tradiciones pesan más que los cañones',
    dulce: 'el azúcar quema más que la pólvora', prision: 'los candados no distinguen culpables',
    gobierno: 'aquí la justicia se mide en plumas y sellos', burbujas: 'las burbujas suben; los secretos bajan',
    nubes: 'quemar una isla de cielo la vuelve leyenda'
  };
  UI.hookDe = function (i) {
    const partes = [];
    const aqui = sim.user && !sim._fusionAtSea && sim.user.isl === i.id;
    if (aqui) partes.push('Tu puerto: tu gente, tus precios, tus deudas.');
    const tem = HOOK_TEMA[i.tema] || 'una isla que no está en ninguna carta oficial';
    partes.push(tem.charAt(0).toUpperCase() + tem.slice(1) + '.');
    // LA MEMORIA DEL MAR: la cicatriz canónica de esta tierra (D.LORE) —
    // Ohara no es solo bosque, God Valley no es solo jungla. Un fan lo siente.
    const memoria = D.LORE && D.LORE[i.id];
    if (memoria) partes.push(memoria);
    const jefe = D.JEFES && D.JEFES[i.id];
    const vive = jefe ? (sim.agents || []).some((a) => a.jefe && a.isl === i.id && a.state !== 'retirado') : false;
    if (jefe && vive) partes.push('Manda ' + jefe.nombre + ' aquí: no le sonríen dos veces.');
    else if (jefe) partes.push(jefe.nombre + ' ya no manda: la tierra respira libre.');
    const fr = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === i.id);
    if (fr) partes.push('Hay cañones al fondo: el frente está abierto.');
    if (i.oculta) partes.push('No aparece en ninguna carta oficial.');
    return partes.join(' ');
  };

  // ── Popover de isla ──
  // Parte ESTÁTICA (título, región, encuentros, viaje): solo al abrir o cambiar de isla.
  let islaAbierta = null; // la isla cuyo popover está abierto
  function pintaEncuentrosIsla(i) {
    const pe = $('pi-encuentros');
    if (!pe) return;
    const car = window.ONE_LATAM?.getCharacter?.();
    const islRaiz = car && getMapIslands(car).find(x => x.id === i.juegoId || x.name === i.n);
    const tarjetas = islRaiz ? islandEncountersFor(islRaiz, car) : [];
    const firma = JSON.stringify({
      isla: i.id,
      personaje: car?.id,
      fueraDelMapa: Boolean(car && !islRaiz),
      tarjetas: tarjetas.map(({ action, title, description, warning, investigation, actions, buttonLabel }) =>
        ({ action, title, description, warning, investigation, actions, buttonLabel }))
    });
    if (pe.dataset.firmaEncuentros === firma) return;
    pe.dataset.firmaEncuentros = firma;
    pe.innerHTML = '';
    if (car && !islRaiz) {
      pe.innerHTML = '<div class="mil-encuentro vacio"><small>Isla fuera del mapa canónico: la política jugable ocurre en las 29 islas del atlas antiguo.</small></div>';
    }
    tarjetas.forEach(t => {
      const card = document.createElement('div');
      card.className = 'mil-encuentro';
      card.innerHTML = '<b>' + esc(t.title) + '</b><p>' + esc(t.description) + '</p>' + (t.warning ? '<small>' + esc(t.warning) + '</small>' : '');
      if (t.investigation && islRaiz) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = t.investigation.label;
        btn.addEventListener('click', () => {
          document.dispatchEvent(new CustomEvent('onepiece:hud-local-visit-suggest', {
            detail: { islandId: islRaiz.id, poiId: t.investigation.poiId }
          }));
        });
        card.appendChild(btn);
      }
      (t.actions || []).forEach(act => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.textContent = act.label;
        btn.addEventListener('click', () => {
          document.dispatchEvent(new CustomEvent('mil-encuentro', { detail: { action: t.action, choice: act.choice } }));
          setTimeout(() => UI.abrirIsla(i), 300);
        });
        card.appendChild(btn);
      });
      if (t.buttonLabel) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.textContent = t.buttonLabel;
        btn.addEventListener('click', () => {
          document.dispatchEvent(new CustomEvent('mil-encuentro', { detail: { action: t.action } }));
          setTimeout(() => UI.abrirIsla(i), 300);
        });
        card.appendChild(btn);
      }
      pe.appendChild(card);
    });
  }
  // LA HOJA QUE RESPETA EL DIORAMA (#8): en móvil la carta es una hoja inferior
  // con manija — nace plegada (el mar primero), «Ver Isla» y el detalle de cada
  // lugar la despliegan porque ahí la isla ES la escena. En escritorio la clase
  // no pinta nada: la manija no existe ahí.
  UI.plegarCarta = function (pl) {
    const pop = $('pop-isla'), p = $('pop-plegar');
    if (!pop || !p) return;
    pop.classList.toggle('mil-plegada', pl);
    p.setAttribute('aria-expanded', String(!pl));
  };
  UI.abrirIsla = function (i) {
    const pop = $('pop-isla');
    if (!i) { pop.classList.add('oculto'); islaAbierta = null; document.body.classList.remove('mil-pop-open'); document.body.classList.remove('mil-isla-viva'); return; }
    pop.classList.remove('oculto');
    document.body.classList.add('mil-pop-open'); // el chrome cede el paso a la carta (móvil)
    // la carta y el diálogo principal no coexisten: si había un panel abierto, se cierra
    document.dispatchEvent(new CustomEvent('onepiece:force-close-modal'));
    const cambio = !islaAbierta || islaAbierta.id !== i.id;
    islaAbierta = i;
    if (cambio) {
      $('pi-titulo').textContent = i.n;
      // EL QUE MANDA AQUÍ: la visión del spec hecha alma viva — se ve ANTES de pisar
      const jefe = D.JEFES && D.JEFES[i.id];
      const S = window.JUEGO && window.JUEGO.sim;
      const vive = jefe ? (S && S.agents || []).some(a => a.jefe && a.isl === i.id && a.state !== 'retirado') : false;
      // EL MONOLITO: si la isla enlazada tiene Poneglyph, se ve y se toca
      const pm = document.getElementById('pi-poneglyph');
      if (pm) pm.remove();
      const carM = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
      const islRaiz = carM && getMapIslands(carM).find(x => x.id === i.juegoId || x.name === i.n);
      const mono = islRaiz && (islRaiz.pois || []).find(p => p.type === 'poneglyph');
      if (mono) {
        const tipo = { blue: 'Historia', red: 'Ruta', gold: 'Tesoro' }[mono.glyphType || 'blue'] || 'Historia';
        const caja = document.createElement('div');
        caja.id = 'pi-poneglyph';
        caja.className = 'mil-encuentro';
        const rumbo = mono.road && D.ISLA && D.ISLA[mono.road] ? ' Piedra de la Ruta: señala ' + D.ISLA[mono.road].n + '.' : '';
        caja.innerHTML = '<b>' + svgIcon('scroll') + ' Monolito Poneglyph · ' + tipo + '</b><p>Glifos antiguos tallados en piedra viva. Los que saben leer la historia oculta pueden tomar un calco.' + rumbo + '</p>';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Examinar el monolito';
        btn.addEventListener('click', () => {
          const c = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
          if (!c) return;
          if (c.location?.island !== islRaiz.name || c.location?.atSea) {
            document.dispatchEvent(new CustomEvent('onepiece:systems-toast', { detail: { message: 'El monolito espera en ' + islRaiz.name + ': hay que pisar la isla.' } }));
            return;
          }
          // ACONSEJAR, NO CONTROLAR: el monolito queda como sugerencia y el
          // propio avatar camina hasta él en el próximo latido y lo examina
          c.localSuggestion = mono.id;
          c.location.localVenue = { id: mono.id, name: mono.name, type: 'poneglyph' };
          const mod = window.__ARQUEOLOGIA__;
          const res = mod && mod.examinePoneglyph ? mod.examinePoneglyph(c, islRaiz, mono) : null;
          if (!res) {
            document.dispatchEvent(new CustomEvent('onepiece:systems-toast', { detail: { message: 'El monolito ya dio lo que tenía.' } }));
          } else if (res.inaccessible) {
            document.dispatchEvent(new CustomEvent('onepiece:systems-toast', { detail: { message: res.reconocido
              ? 'Glifos que no dominás… pero tu códice te susurra el título: «' + res.reconocido + '».'
              : 'Glifos que no dominás: oficio arqueólogo, Tribu del Tres Ojos o un tomo de glifos.' } }));
          } else {
            document.dispatchEvent(new CustomEvent('onepiece:systems-toast', { detail: { message: 'Calco tomado: «' + res.title + '». Va directo a tu Tarjeta del Alma.' } }));
          }
          UI.abrirIsla(i);
        });
        caja.appendChild(btn);
        $('pi-region').insertAdjacentElement('afterend', caja);
      }
      let pj = document.getElementById('pi-jefe');
      if (!pj) { pj = document.createElement('p'); pj.id = 'pi-jefe'; pj.className = 'one-hud-muted'; pj.style.margin = '4px 0'; $('pi-region').insertAdjacentElement('afterend', pj); }
      // el amo REAL es un alma viva con bandera (el pulso político del director
      // crea regentes); el canon estático manda solo cuando nadie vive ahí
      const jefeVivo = (sim.agents || []).find((a) => a.jefe && a.isl === i.id && a.state !== 'retirado');
      if (jefeVivo) {
        pj.textContent = 'Manda aquí: ' + sim.nm(jefeVivo) + ' · nivel ' + jefeVivo.level + (jefeVivo.bounty ? ' · cabeza por ฿' + (jefeVivo.bounty >= 1e9 ? (jefeVivo.bounty / 1e9) + 'B' : (jefeVivo.bounty / 1e6) + 'M') : '') + (jefeVivo.user ? ' — TU alma manda aquí: reclamas islas libres y defiendes el trono.' : ' · cae como caen los tiranos: derótalo y la isla respira libre.');
      } else if (jefe) {
        pj.textContent = vive ? 'Manda aquí: ' + jefe.nombre + ' · nivel ' + jefe.nivel + (jefe.recompensa ? ' · cabeza por ฿' + (jefe.recompensa >= 1e9 ? (jefe.recompensa / 1e9) + 'B' : (jefe.recompensa / 1e6) + 'M') : ' · ' + (jefe.fac === 'mar' ? 'rango de la Marina' : 'corona sin precio')) + ' — ' + jefe.d
          : jefe.nombre + ' ya no manda: la isla respira libre, y pronto alguien querrá el trono vacío.';
      } else {
        pj.textContent = 'Tierra libre: sin amo conocido. El mar aborrece el vacío: tarde o temprano alguien la reclama — si tu alma manda aquí con nivel 8+, puede ser tú.';
      }
      $('pi-region').textContent = (D.REGIONS[i.reg] ? D.REGIONS[i.reg].name : i.reg === 'RL' ? 'Línea Roja' : i.reg === 'CB' ? 'Franja de Calma' : 'Bajo el Mar') +
        (i.noNav ? ' · aguas sin viento (no navegable)' : '') + (i.oculta ? ' · Isla oculta' : '');
      // encuentros jugables: crisis narrativa, tributo, sabotaje, comitiva noble
      pintaEncuentrosIsla(i);
      const viajar = $('pi-viajar');
      if (viajar) {
        const u = sim.user;
        const aqui = u && !sim._fusionAtSea && u.isl === i.id;
        viajar.classList.toggle('oculto', !i.juego || aqui);
        viajar.disabled = Boolean(sim._fusionAtSea);
        viajar.textContent = sim._fusionAtSea ? 'En alta mar: primero hay que llegar a puerto' : 'Pedir a tu avatar zarpar aquí';
        viajar.title = 'El avatar evalúa el rumbo con su carácter; si acepta, el viaje toma tiempo y el mar cobra';
        // EL ZARPE ES DEL AVATAR: pedís, él evalúa (suggestSail), el mar decide.
        // El viaje corre en el motor y la cámara sigue la ruta dorada.
        viajar.onclick = () => {
          document.dispatchEvent(new CustomEvent('onepiece:hud-sail-suggest', { detail: { location: { name: i.n, x: i.x, y: i.y } } }));
          MAPA.volar(i.x, i.y, 1.5, 800);
        };
      }
    }
    // LA CARTA POR CAPAS: el click abre la CARTA BREVE (quién es esta isla + un
    // CTA). La Isla Viva completa (lugares, gente, encuentros) se abre SOLO con
    // "Ver Isla" — el jugador elige cuándo entrar. En re-llamadas (acciones que
    // refrescan el pop) el estado de la capa se conserva.
    const breve = $('pi-breve'), llena = $('pi-llena');
    if (breve && llena) {
      if (cambio) {
        breve.classList.remove('oculto');
        llena.classList.add('oculto');
        document.body.classList.remove('mil-isla-viva');
        $('pi-hook').textContent = UI.hookDe(i);
        UI.renderLugares(i);
        UI.plegarCarta(true); // isla nueva: primero el diorama, la carta a pedido
        const pt = $('pop-plegar-titulo');
        if (pt) pt.textContent = i.n || 'Carta de isla';
      }
      const ver = $('pi-ver');
      if (ver && !ver._vivo) {
        ver._vivo = true;
        ver.addEventListener('click', () => { if (islaAbierta) UI.verIsla(islaAbierta); });
      }
      const volver = $('pi-volver-carta');
      if (volver && !volver._vivo) {
        volver._vivo = true;
        volver.addEventListener('click', UI.volverCartaBreve);
      }
      const plegar = $('pop-plegar');
      if (plegar && !plegar._vivo) {
        plegar._vivo = true;
        plegar.addEventListener('click', () => UI.plegarCarta(!$('pop-isla').classList.contains('mil-plegada')));
      }
    } else {
      UI.renderLugares(i); // DOM viejo sin capas: la carta completa siempre
    }
    const lugarCaja = $('pi-lugar');
    if (lugarCaja) lugarCaja.classList.add('oculto');
    const cartaCaja = $('pi-carta');
    if (cartaCaja) cartaCaja.classList.remove('oculto');
    UI.pintaPopDinamico(i);
  };

  // CAPA 2 — LA ISLA VIVA: la cámara se adentra (lo pediste) y el sub-panel
  // con lugares/encuentros/gente toma la escena. Nada mueve al avatar: mirar es mirar.
  UI.verIsla = function (i) {
    if (!i) return;
    UI.plegarCarta(false); // la isla viva ES la escena: hoja desplegada
    document.body.classList.add('mil-isla-viva');
    const breve = $('pi-breve'), llena = $('pi-llena');
    if (breve) breve.classList.add('oculto');
    if (llena) llena.classList.remove('oculto');
    if (typeof MAPA.enfocarIsla === 'function') MAPA.enfocarIsla(i);
    UI.renderLugares(i);
    UI.pintaPopDinamico(i);
  };
  UI.volverCartaBreve = function () {
    document.body.classList.remove('mil-isla-viva');
    const breve = $('pi-breve'), llena = $('pi-llena');
    if (breve) breve.classList.remove('oculto');
    if (llena) llena.classList.add('oculto');
  };

  // Parte VIVA del pop: portada (control, qué se cuenta de la isla, ambiente) y
  // el subpanel abierto respira con el tick. Barata: nada se reconstruye entero.
  const belis = (n) => '฿' + Math.round(n).toLocaleString('es');
  UI.pintaPopDinamico = function (i) {
    const disc = sim.descubiertas[i.id];
    const discEl = $('pi-disc');
    if (discEl) discEl.textContent = disc ? 'Descubierta por ' + esc(sim.nm(sim.byId(disc))) : 'Nadie ha pisado esta isla todavía';
    // control político: ley / tirano / libre (la cadena raza→opresión→revuelta vive aquí)
    const ctrl = sim.control && sim.control[i.id];
    const ctrlEl = $('pi-control');
    if (ctrlEl) {
      ctrlEl.innerHTML = ctrl ? '<span class="mil-ctrl c-' + ctrl + '">' + (ctrl === 'ley' ? 'Bajo la ley de la Marina' : ctrl === 'tirano' ? 'Gobernador tirano · el tributo sangra' : 'Libre') + '</span>' : '';
      const grano = window.HUELLAS?.lee(sim, i).granoEscaso;
      if (grano != null) {
        const aviso = document.createElement('span');
        aviso.className = 'mil-ctrl c-escasez';
        aviso.textContent = 'Reserva de grano baja';
        ctrlEl.append(aviso);
      }
    }
    // LA VISTA DE LEJOS: papeles públicos de la isla mientras tu avatar no esté en ella
    const u = sim.user;
    const aqui = u && !sim._fusionAtSea && u.isl === i.id;
    const dis = $('pi-distante');
    if (dis) {
      if (aqui) {
        dis.innerHTML = '<p class="mil-estoy">' + svgIcon('anchor') + ' Tu avatar está en este puerto: entrá a los lugares de la isla.</p>';
      } else {
        const AB = globalThis.AB;
        const filas = AB ? AB.precioFila(sim, i.id).slice(0, 3) : [];
        const nAlmas = sim.popOf(i.id).filter(a => a.state === 'libre').length;
        const lejos = sim._fusionAtSea ? 'Están en alta mar. ' : 'Tu avatar está en otro puerto. ';
        dis.innerHTML = '<p class="mil-lejos">' + lejos + 'Lo que cuentan de ' + esc(i.n) + ':</p>' +
          (filas.length ? filas.map(f => '<span class="mil-pase">' + esc(f.n) + ' <b>' + belis(f.p) + '</b>' + (f.dir > 0 ? ' ▲' : f.dir < 0 ? ' ▼' : '') + '</span>').join('') : '<span class="mil-pase">sin mercado conocido</span>') +
          '<span class="mil-pase">' + nAlmas + ' alma' + (nAlmas === 1 ? '' : 's') + ' presente' + (nAlmas === 1 ? '' : 's') + '</span>';
      }
    }
    UI.renderLugares(i); // los chips reflejan dónde estás: activos en el puerto, de lejos solo se miran
    pintaEncuentrosIsla(i);
    UI.pintaAbismo(i);
    UI.renderBurbujas(i);
    UI.pintaLugar(i); // el subpanel abierto sigue los precios y la gente en vivo
  };

  // ═══ EL ABISMO EN EL POP: frente de guerra con su moral y el evento de mundo
  // al que te puedes unir — en la PORTADA; el mercado vive en su lugar (capas) ═══
  UI.pintaAbismo = function (i) {
    const AB = globalThis.AB;
    const cajaF = $('pi-frente'), cajaE = $('pi-evento');
    if (!cajaF || !AB || !sim) return;
    // frente de guerra: barra de moral y el botón de lanzarse
    const fr = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === i.id);
    cajaF.innerHTML = fr
      ? '<div class="ab-frente"><b>' + svgIcon('sword') + ' ' + esc(fr.nom || 'Frente abierto') + '</b>' +
        '<span class="ab-barra" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, fr.moral)) + '%"></i></span>' +
        '<small>' + esc(fr.desc || '') + '</small>' +
        '<button type="button" class="ab-btn ab-btn-grande" data-ab="frente">Lanzarse al frente</button></div>'
      : '';
    // evento de mundo: se puede unir si tu isla (o tu mar) es el escenario
    const ev = sim.evento;
    const enEscenario = ev && ((ev.isl && ev.isl === i.id) || (ev.reg && ev.reg === i.reg));
    cajaE.innerHTML = enEscenario
      ? '<div class="ab-evento"><b>✦ ' + esc(ev.nom) + '</b><small>El mundo lo narra. Los héroes cobran al cerrar.</small>' +
        '<button type="button" class="ab-btn ab-btn-grande" data-ab="evento">✦ Unirme al evento</button></div>'
      : '';
  };

  // ═══ LA ISLA POR CAPAS: portada → lugares → un panel por lugar ═══
  // Simple para el jugador (tocá lo que querés ver), prolijo para el código:
  // cada lugar es un builder que llena #pi-lugar-cuerpo y delega en los sistemas
  // que ya existían (mercado del abismo, coliseo, astillero, tablón del raíz).
  const LUGARES = [
    ['mercado', 'coin', 'Mercado del puerto', 'Los precios que respiran con el mar', 'oro'],
    ['taberna', 'mug', 'Taberna del puerto', 'Rumores que se cuentan hoy', 'vida'],
    ['tablon', 'news', 'Tablón de encargos', 'El puerto paga por hacer', 'tierra'],
    ['coliseo', 'arena', 'Coliseo', 'La arena paga al que aguantó', 'peligro'],
    ['astillero', 'anchor', 'Astillero', 'El casco que te salva el viaje', 'mar'],
    ['almas', 'captain', 'Almas presentes', 'Quien anda por el puerto ahora', 'arcano']
  ];
  // ── LA ISLA DICE QUÉ TIENE: el menú se filtra con tema y flags reales ──
  // Antes: seis tarjetas idénticas en todas las islas, hasta en Impel Down.
  // Ahora: la prisión no tiene mercado ni muelle (nada atraca), las islas sin
  // puerto (noNav) tampoco, y el coliseo solo donde hay multitud urbana.
  UI.lugaresDeIsla = function (isla) {
    if (!isla) return LUGARES;
    const esPrision = isla.tema === 'prision' || Boolean(isla.prision);
    const aislada = Boolean(isla.noNav) || esPrision;
    const urbana = ['ciudad', 'fortaleza', 'agua', 'burbujas'].includes(isla.tema);
    return LUGARES.filter(([key]) => {
      if (key === 'almas') return true; // donde hay almas, se ven
      if (key === 'coliseo') return urbana && !aislada; // la arena necesita gradas que llenar
      return !aislada; // puerto de verdad: mercado, taberna, tablón, astillero
    });
  };

  UI.renderLugares = function (i) {
    const caja = $('pi-lugares');
    if (!caja) return;
    const u = sim.user;
    const aqui = u && !sim._fusionAtSea && u.isl === i.id;
    caja.innerHTML = '';
    const h = document.createElement('h3');
    h.textContent = aqui ? 'Lugares de ' + i.n : 'Lugares de la isla (se abren al pisar el puerto)';
    caja.append(h);
    const grid = document.createElement('div');
    grid.className = 'mil-lugares';
    for (const [key, icono, nom, desc, tono] of UI.lugaresDeIsla(i)) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'mil-lugar tono-' + tono + (aqui ? ' abierto' : ' a-distancia');
      chip.innerHTML = '<span class="mil-lugar-icono">' + svgIcon(icono) + '</span><span class="mil-lugar-nombre">' + nom + '</span><small>' + (aqui ? desc : 'de lejos solo se mira') + '</small>';
      if (aqui) {
        chip.addEventListener('click', () => UI.abrirLugar(i, key));
      } else {
        chip.disabled = true;
        chip.title = 'Entrá al puerto para abrir ' + nom;
      }
      grid.append(chip);
    }
    caja.append(grid);
  };

  // el cuerpo de cada lugar, vivo con el tick (precios, gente, charlas)
  UI.pintaLugar = function (i) {
    const caja = $('pi-lugar');
    if (!caja || caja.classList.contains('oculto') || caja.dataset.key !== i.id) return;
    const clave = caja.dataset.lugar;
    const cuerpo = $('pi-lugar-cuerpo');
    if (!cuerpo) return;
    const build = {
      mercado: UI.lugarMercado,
      taberna: UI.lugarTaberna,
      tablon: UI.lugarTablon,
      coliseo: UI.lugarColiseo,
      astillero: UI.lugarAstillero,
      almas: UI.lugarAlmas
    }[clave];
    if (build) build(cuerpo, i);
  };

  UI.abrirLugar = function (i, clave) {
    const caja = $('pi-lugar'), carta = $('pi-carta'), cuerpo = $('pi-lugar-cuerpo');
    if (!caja || !carta || !cuerpo) return;
    caja.dataset.key = i.id;
    caja.dataset.lugar = clave;
    const lugar = LUGARES.find((l) => l[0] === clave);
    $('pi-lugar-titulo').textContent = (lugar ? lugar[2] : clave);
    UI.plegarCarta(false); // entraste a un lugar: la hoja se despliega
    caja.classList.remove('oculto');
    carta.classList.add('oculto');
    UI.pintaLugar(i);
  };

  UI.volverCarta = function () {
    const caja = $('pi-lugar'), carta = $('pi-carta');
    if (!caja) return;
    caja.classList.add('oculto');
    caja.dataset.lugar = '';
    if (carta) carta.classList.remove('oculto');
    if (islaAbierta) UI.pintaPopDinamico(islaAbierta);
  };

  // ── MERCADO: las mismas filas vivas del abismo, ahora con techo propio ──
  UI.lugarMercado = function (cuerpo, i) {
    const AB = globalThis.AB;
    const filas = AB ? AB.precioFila(sim, i.id) : [];
    cuerpo.innerHTML = filas.length
      ? filas.map((f) =>
          '<div class="ab-fila"><span class="ab-bien">' + esc(f.n) + '</span>' +
          '<span class="ab-p ' + (f.dir > 0 ? 'sube' : f.dir < 0 ? 'baja' : '') + '">' + belis(f.p) + (f.dir > 0 ? ' ▲' : f.dir < 0 ? ' ▼' : '') + '</span>' +
          '<button type="button" class="ab-btn" data-ab="comprar:' + f.k + '" aria-label="Comprar ' + esc(f.n) + '" title="Comprar 1">＋</button>' +
          '<button type="button" class="ab-btn" data-ab="vender:' + f.k + '" aria-label="Vender ' + esc(f.n) + '" title="Vender 1">－</button></div>').join('') +
        '<p class="mil-muted ab-carga">Carga ' + AB.cargaDe(sim) + '/' + AB.cargaCap(sim) + ' · el precio respira con el stock</p>' +
        '<p class="mil-muted">Comprá barato en la isla que sobra, vendé caro en la que falta: la ganancia es tu mapa.</p>'
      : '<p class="mil-muted">Sin mercado abierto en esta isla.</p>';
  };

  // ── TABERNA: rumores que SE GENERAN de los datos reales del mundo (nada inventado:
  //    precios, control, frentes, cartel de buscados, jefes vistos) con giro de dudas ──
  UI.rumoresDe = function (i) {
    const AB = globalThis.AB;
    const h = (i.id || '') + ':' + Math.floor((sim.t || 0) / 60); // rotación por hora de mundo
    let s = 7;
    for (const ch of h) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    const ale = () => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 16) % 100; };
    const lineas = [];
    // el orden importa: las historias van primero, los números se susurran al final.
    // antes la primera frase de la taberna era una cotización: planilla de cálculo
    // con ron encima, y la mesa se quedaba muda.
    const ctrl = sim.control && sim.control[i.id];
    if (ctrl === 'tirano') lineas.push('El gobernador subió el tributo otra vez: las mesas hablan de poco más.');
    if (ctrl === 'libre') lineas.push('Sin amo que cobre, el puerto respira — por ahora.');
    if (ctrl === 'ley') lineas.push('La patrulla de la Marina pasa cada hora; hasta los gaviotas obedecen.');
    const fr = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === i.id);
    if (fr) lineas.push('Se escuchan cañones desde el frente. Nadie apuesta ya a una banda.');
    if (sim.evento) lineas.push('En tres mesas distintas contaron lo mismo: ' + sim.evento.nom + '. Nadie se anima a ignorarlo.');
    const ABt = AB && sim && globalThis.AB.top ? globalThis.AB.top(sim) : null;
    if (ABt && ABt.buscados.length) {
      const b = ABt.buscados[ale() % Math.min(3, ABt.buscados.length)];
      lineas.push('Cartel nuevo en la comisaría: ' + b.n + ' — la cabeza vale ' + belis(b.bounty || 0) + '.');
    }
    const jefe = sim.agents && sim.agents.find((a) => a.jefe && a.isl === i.id && a.state !== 'retirado');
    if (jefe) lineas.push('Un pescador jura que vio a ' + sim.nm(jefe) + ' desembarcar al alba. Mejor no mirarle la cara.');
    const carga = sim.cargas && sim.cargas.length ? sim.cargas[0] : null;
    if (carga && carga.bien) lineas.push('Zarpó un convoy cargado de ' + carga.bien + ' esta mañana. Hay ojos que lo siguen.');
    // la apuesta personal: si tu cartel ronda a los buscados, la taberna lo sabe
    const yo = sim.user;
    if (yo && yo.bounty > 0 && ABt && ABt.buscados.length) {
      const rival = ABt.buscados[0];
      if (rival && (rival.bounty || 0) < yo.bounty) lineas.push('Tu cartel (' + belis(yo.bounty) + ') ya cubre al de ' + rival.n + ' — en este puerto hay quien cobra dos cabezas con una sola bala.');
    }
    // TU HUELLA NARRA (códice → taberna): lo que descifraste ya no muere en una
    // tarjeta — corre por el puerto como corre el ron, y la lectura profunda da
    // de qué hablar a los entendidos
    const pj = window.ONE_LATAM && window.ONE_LATAM.getCharacter ? window.ONE_LATAM.getCharacter() : window.JUEGO?.character;
    const misTraducciones = pj?.archaeology?.translations || []; // el personaje real, no el alma del sim
    const ultima = misTraducciones[misTraducciones.length - 1];
    if (ultima) lineas.push(ultima.deep
      ? 'Los entendidos te rodean: «' + ultima.title + '», leída de memoria. Quieren ver tu traducción.'
      : 'Alguien paga ron por saber qué dice la piedra que leíste: «' + ultima.title + '».');
    // y cuando las historias ya están sobre la mesa, el dinero habla bajito
    const filas = AB ? AB.precioFila(sim, i.id) : [];
    if (filas.length) {
      const f = filas[(ale() % filas.length + filas.length) % filas.length];
      lineas.push('El especulador del muelle, bajito: «' + f.n + ' hoy cotiza a ' + belis(f.p) + (f.dir > 0 ? ' — y el que tiene bodega finge que no la tiene.»' : f.dir < 0 ? ' — el que compró caro ya no mira el mar.»' : ' — nadie sabe por qué, el puerto lo sabe.»'));
    }
    if (lineas.length && ale() < 30) lineas.push('…pero la boca que lo contó ya había corrido tres rones.');
    return lineas.length ? lineas : ['En la taberna solo se habla del viento: nada digno de copla.'];
  };
  UI.lugarTaberna = function (cuerpo, i) {
    cuerpo.innerHTML = '<h4>Lo que se cuenta hoy</h4>' + UI.rumoresDe(i).map((r) => '<p class="mil-rumor">' + esc(r) + '</p>').join('') +
      '<h4>Quien anda por el puerto</h4><div id="pi-taberna-gente"></div>';
    const gente = $('pi-taberna-gente');
    UI.htmlPresentes(gente, i);
    // UNA SOLA TABERNA en todo el juego: aquí también se recluta con las MISMAS
    // reglas que el HUD (ronda ฿25, firma con lealtad 60) y el mismo evento raíz —
    // antes «Taberna del puerto» mostraba rumores y el nav mostraba reclutas:
    // mismo nombre, comportamientos distintos. Eso era el embrollo.
    const car = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
    // el join canónico (el mismo de la carta): mapa.juegoId ↔ isla del modelo raíz —
    // «Isla Flevance» (modelo) y «Flevance» (mapa) son la misma tierra
    const raiz = car ? getMapIslands(car).find(x => x.id === i.juegoId || x.name === i.n) : null;
    const enPuerto = raiz && car.location && !car.location.atSea && car.location.island === raiz.name;
    if (!enPuerto) return;
    const titulo = document.createElement('h4');
    titulo.textContent = 'Reclutas que buscan bandera';
    cuerpo.append(titulo);
    const visitantes = getTavernCandidates(car);
    if (!visitantes.length) {
      const vacio = document.createElement('p');
      vacio.className = 'mil-muted';
      vacio.textContent = 'Hoy nadie busca bandera en este puerto: la marea trae gente nueva.';
      cuerpo.append(vacio);
      return;
    }
    for (const v of visitantes) {
      const fila = document.createElement('div');
      fila.className = 'mil-encuentro mil-recluta';
      fila.innerHTML = '<b>' + esc(v.name) + '</b><p>' + esc(v.role) + ' · ' + esc(v.trait) + ' · lealtad ' + v.loyalty + '%</p>';
      const acciones = document.createElement('div');
      acciones.className = 'mil-recluta-btns';
      for (const [accion, etiqueta] of [['round', 'Invitar una ronda · ฿25'], ['recruit', 'Reclutar · ฿75']]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ab-btn';
        btn.textContent = etiqueta;
        btn.disabled = accion === 'recruit' && v.loyalty < 60;
        btn.addEventListener('click', () => {
          document.dispatchEvent(new CustomEvent('onepiece:hud-tavern-action', { detail: { visitorId: v.id, action: accion } }));
          UI.pintaLugar(i); // la fila respira: lealtad y lista se actualizan al instante
        });
        acciones.append(btn);
      }
      fila.append(acciones);
      cuerpo.append(fila);
    }
  };

  // ── TABLÓN: los encargos del día del puerto (motor raíz, sugerir no es controlar) ──
  UI.lugarTablon = function (cuerpo, i) {
    const car = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
    const TAB = window.__TABLON__;
    const encargos = TAB && car ? TAB.encargos(car, sim) : [];
    if (!encargos.length) {
      cuerpo.innerHTML = '<p class="mil-muted">El tablón queda en silencio hoy (o tu avatar está en mar abierto).</p>';
      return;
    }
    const nivelRiesgo = { 1: 'bajo', 2: 'medio', 3: 'alto' };
    cuerpo.innerHTML = '<p class="mil-muted">Tomá un encargo al instante o sugeríselo a tu avatar. Hay riesgo de heridas y cada encargo se intenta una vez al día.</p>';
    if (car.encargoSugerido) {
      const pendiente = document.createElement('p');
      pendiente.textContent = 'Encargo pendiente: ' + car.encargoSugerido.nombre;
      const cancelar = document.createElement('button');
      cancelar.type = 'button';
      cancelar.textContent = 'Cancelar encargo pendiente';
      cancelar.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('onepiece:hud-tablon-cancel'));
        UI.lugarTablon(cuerpo, i);
      });
      cuerpo.append(pendiente, cancelar);
    }
    for (const encargo of encargos) {
      const fila = document.createElement('div');
      fila.className = 'mil-encargo';
      fila.innerHTML = '<div><span class="mil-riesgo r-' + nivelRiesgo[encargo.riesgo] + '">riesgo ' + nivelRiesgo[encargo.riesgo] + '</span> <b>' + esc(encargo.nombre) + '</b><small>' + esc(encargo.texto) + ' · Pago ฿' + encargo.pago + '</small></div>';
      const intentado = TAB.intentado(car, encargo);
      const tomar = document.createElement('button');
      tomar.type = 'button';
      tomar.className = 'ab-btn';
      tomar.textContent = intentado ? 'Intentado hoy' : 'Tomar';
      tomar.disabled = intentado || Boolean(car.captured);
      tomar.addEventListener('click', () => {
        const r = tomar.getBoundingClientRect();
        document.dispatchEvent(new CustomEvent('onepiece:hud-tablon-take', { detail: { encargoId: encargo.id, presaId: encargo.presaId, x: r.left + r.width / 2, y: r.top + r.height / 2 } }));
        UI.lugarTablon(cuerpo, i);
      });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ab-btn';
      btn.textContent = 'Sugerir';
      btn.disabled = intentado || Boolean(car.captured);
      btn.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('onepiece:hud-tablon-suggest', { detail: { encargoId: encargo.id, presaId: encargo.presaId } }));
        UI.lugarTablon(cuerpo, i);
      });
      fila.append(tomar, btn);
      cuerpo.append(fila);
    }
  };

  // ── COLISEO: la arena del puerto; el avatar baja con su temple de rasgos ──
  UI.lugarColiseo = function (cuerpo, i) {
    const car = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
    const hoy = Number(car?.world?.day) || 0;
    const peleoHoy = car?.coliseo?.fightDay === hoy;
    const res = car?.coliseo?.lastResult;
    const resHoy = res && res.day === hoy ? res : null;
    cuerpo.innerHTML = '<p class="mil-rumor">Abre al alba · ฿15. La arena recuerda al que gana con estilo.</p>' +
      (resHoy ? '<p class="mil-encuentro ' + (resHoy.won ? 'mil-victoria' : 'mil-derrota') + '">Función de hoy: ' + esc(resHoy.texto) + '</p>' : '') +
      '<p class="mil-muted">Récord de hoy: ' + (peleoHoy ? 'ya peleó hoy — la arena da una función por día.' : 'aún no bajó hoy.') + '</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ab-btn ab-btn-grande';
    btn.textContent = peleoHoy ? 'Ya bajó hoy' : 'Bajar a la arena (฿15)';
    btn.disabled = peleoHoy;
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('onepiece:hud-coliseo-fight'));
    });
    cuerpo.append(btn);
  };

  // ── ASTILLERO: el muelle paga, el casco se cuida — acciones reales del raíz ──
  UI.lugarAstillero = function (cuerpo, i) {
    const car = window.ONE_LATAM && window.ONE_LATAM.getCharacter && window.ONE_LATAM.getCharacter();
    const casco = car?.ship?.acquired ? 'Casco de tu barco: ' + Math.round(car.ship.health) + '%' : 'Sin barco: el muelle paga y los tablones se reúnen.';
    cuerpo.innerHTML = '<p class="mil-rumor">' + casco + '</p>';
    const acciones = document.createElement('div');
    acciones.className = 'mil-lugares';
    const actuar = (action, e) => {
      // el toque acompaña SUS coordenadas: el pago flotará desde el punto exacto
      document.dispatchEvent(new CustomEvent('onepiece:hud-shipyard-action', { detail: { action, x: e?.clientX, y: e?.clientY } }));
      UI.pintaPopDinamico(i);
    };
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mil-lugar tono-mar abierto';
    btn.innerHTML = '<span class="mil-lugar-nombre">Jornada portuaria</span><small>braza y cajas · +฿' + (car?.ship?.acquired ? 45 : 90) + '</small>';
    btn.addEventListener('click', (e) => {
      actuar('work', e);
    });
    acciones.append(btn);
    if (car && !car.ship?.acquired) {
      const b2 = document.createElement('button');
      b2.type = 'button';
      b2.className = 'mil-lugar tono-mar abierto';
      b2.innerHTML = '<span class="mil-lugar-icono">' + svgIcon('coin') + '</span><span class="mil-lugar-nombre">Comprar la carabela</span><small>฿' + CARAVEL_COST.toLocaleString('es') + ' · tu primer zarpe</small>';
      b2.addEventListener('click', (e) => {
        actuar('purchase', e);
      });
      acciones.append(b2);
      const timber = Number(car.inventory?.timber) || 0;
      const berries = Number(car.berries) || 0;
      const craft = document.createElement('button');
      craft.type = 'button';
      craft.className = 'mil-lugar tono-mar abierto';
      craft.disabled = timber < 3 || berries < CHALUPA_COST;
      craft.innerHTML = '<span class="mil-lugar-nombre">Construir chalupa</span><small>3 tablones + ฿' + CHALUPA_COST.toLocaleString('es') + ' · tu primer zarpe</small>';
      craft.addEventListener('click', (e) => {
        actuar('craft', e);
      });
      acciones.append(craft);
    }
    cuerpo.append(acciones);
  };

  // ── ALMAS: quien anda por el puerto; un toque abre su carta viva ──
  UI.lugarAlmas = function (cuerpo, i) {
    cuerpo.innerHTML = '';
    UI.htmlPresentes(cuerpo, i);
  };

  // la lista de presentes, compartida por taberna y almas (retratos si cargó GFX)
  UI.htmlPresentes = function (caja, i) {
    if (!caja) return;
    const presentes = sim.popOf(i.id).filter(a => a.state === 'libre');
    caja.innerHTML = presentes.length
      ? presentes.slice(0, 12).map(a => {
        const ch = sim.charlaDe(a.id);
        const act = ch ? '<i>charlando</i>' : esc(a.act || a.state);
        return '<div class="pre" data-id="' + a.id + '" style="cursor:pointer" title="Ver su carta">' + esc(sim.nm(a)) + ' <small>' + act + '</small></div>';
      }).join('') : '<div class="pre vacio">No hay nadie ahora mismo.</div>';
    caja.querySelectorAll('.pre').forEach((fila) => {
      fila.addEventListener('click', () => {
        const al = presentes.find(x => x.id === fila.dataset.id);
        if (al) UI.abrirFicha(al);
      });
    });
    // retratos pixel (capa GFX si cargó)
    if (G.GFX && G.GFX.cargado && G.GFX.imgs.personajes) {
      const filas = caja.querySelectorAll('.pre');
      presentes.slice(0, 12).forEach((a, k) => {
        const retr = G.GFX.retrato(a, 3);
        if (retr && filas[k]) { retr.classList.add('con-retrato'); filas[k].prepend(retr); }
      });
    }
  };

  // ═══ LA BRÚJULA DEL JUGADOR: una línea que le dice qué puede hacer AHORA ═══
  // Prioridad real: evento de mundo > frente en tu isla > carga con ganancia >
  // primer mercado > el pulso del mundo. Un click abre el Mundo (donde vive todo).
  UI.pintaHint = function () {
    const el = $('hud-hint');
    if (!el || !sim) return;
    try {
      const u = sim.user;
      const ev = sim.evento;
      const frente = (sim.guerra && sim.guerra.frentes || []).find((f) => f.isl === u?.isl);
      const AB = globalThis.AB;
      // RETENCIÓN: la pantalla se calla si no tiene algo ACCIONABLE que decir.
      // Los textos genéricos ("el mundo late…") nadie los leía: solo hablan el
      // evento vivo, el frente abierto en tu isla o la carga que ya vale más.
      let txt = null;
      const avatar = window.ONE_LATAM?.getCharacter?.();
      const aventura = avatar?.world?.story?.starterAdventure;
      const islaInicio = avatar?.location?.island || 'tu isla';
      if (aventura?.status === 'investigating') {
        const isla = getMapIslands(avatar).find((entry) => entry.id === aventura.islandId);
        const pista = isla?.pois?.find((poi) => poi.id === aventura.cluePoiId) ||
          isla?.pois?.find((poi) => poi.type === 'dock');
        const nombrePista = pista?.name || 'un lugar del puerto';
        const camino = avatar.location?.localTarget;
        txt = avatar.location?.atSea
          ? 'La pista espera en ' + nombrePista + ', ' + islaInicio
          : camino && camino.id === pista?.id
            ? 'Tu avatar va caminando a ' + (camino.name || nombrePista) + ': la pista queda al llegar.'
            : 'La pista está en ' + nombrePista + '. Tocá tu isla.';
      } else if (aventura?.status === 'decision-ready') {
        txt = 'Pista conseguida. Decidí tu rumbo.';
      } else if (aventura?.status === 'complete' && !avatar.ship?.acquired) {
        const madera = Number(avatar.inventory?.timber) || 0;
        const berries = Number(avatar.berries) || 0;
        // EL PANEL SE NOMBRA: "construí tu chalupa" sin decir DÓNDE era un acertijo —
        // el astillero vive en MÁS → Barco y ningún jugador primerizo lo encuentra.
        if (madera >= 3 && berries >= CHALUPA_COST) {
          txt = 'Materiales listos: MÁS → Barco → «Construir chalupa».';
        } else if (madera >= 3) {
          txt = 'Te faltan ฿' + (CHALUPA_COST - berries).toLocaleString('es') + ' para la chalupa: el muelle paga («Trabajar» en MÁS → Barco).';
        } else {
          txt = 'Sin barco no hay mar: el astillero espera en MÁS → Barco — el muelle paga ฿90 y la madera se recupera en tu isla.';
        }
      } else if (avatar?.ship?.acquired && avatar?.starterChallenge && !((avatar.crew || []).some((m) => /^(naveg|carpint)/i.test(String(m.role || ''))))) {
        txt = 'Tu barco flota pero el mar exige oficio: recluta navegante o carpintero en Puerto → Reclutar.';
      } else if (avatar?.ship?.acquired && (avatar.crew || []).some((m) => /^(naveg|carpint)/i.test(String(m.role || ''))) && (Number(avatar.inventory?.provisions) || 0) <= 0) {
        txt = 'Provisiones en cero: el Mercado de tu isla vende comida antes de zarpar.';
      } else if (ev) {
        txt = '' + ev.nom + (ev.isl && D.ISLA[ev.isl] ? ' · ' + D.ISLA[ev.isl].n : '') + ': está pasando — los héroes cobran al cerrar';
      } else if (frente) {
        txt = 'Frente abierto en tu isla (' + (D.ISLA[frente.isl] ? D.ISLA[frente.isl].n : '') + '): lánzate desde el pop del puerto';
      } else if (u && u.cargo && Object.keys(u.cargo).length && AB) {
        const k = Object.keys(u.cargo)[0];
        const p = AB.precio(sim, u.isl, k);
        if (p && p > u.cargo[k].costo) txt = 'Oportunidad: tu ' + k + ' vale ฿' + p.toLocaleString('es') + ' en este puerto (pagaste ฿' + Math.round(u.cargo[k].costo).toLocaleString('es') + '): vendé en el pop de la isla';
      }
      // LOS PRIMEROS MINUTOS: el cerebro-TikTok se va si la pantalla no le dice
      // qué hacer YA. Mientras la partida es recién nacida (pocos latidos del
      // jugador), el rumbo del día SIEMPRE entra — después, silencio salvo
      // lo accionable (retención: no molestar sin motivo).
      if (!txt && sim.user?.user && (globalThis.JUEGO?.character?.autonomy?.tickCount ?? 99) < 6) {
        const r = sim.rumboDelDia ? sim.rumboDelDia() : null;
        if (r && r.txt) txt = '' + r.txt;
      }
      if (txt) {
        // RESURRECCIÓN DEL GUÍA: cada texto NUEVO accionable lo despierta (clase
        // retirado fuera + fade-in) y agenda su retiro a los 9.5s. Antes una
        // animación keyframes lo mataba para siempre desde la carga de la
        // página: la aventura, los frentes y las oportunidades hablaban solos.
        clearTimeout(UI.pintaHint._t);
        if (UI.pintaHint._ultimo !== txt) {
          UI.pintaHint._ultimo = txt;
          el.classList.remove("retirado");
          void el.offsetWidth; // reinicia la transición de entrada
        }
        el.textContent = txt; el.hidden = false;
        UI.pintaHint._t = setTimeout(() => el.classList.add("retirado"), 9500);
      }
      else el.hidden = true;
    } catch (e) { el.hidden = true; /* la brújula no tumba nada */ }
  };

  // El reloj de la simulación llama esto cada tick: solo refresca si el popover está abierto.
  UI.tickIsla = function () {
    if (islaAbierta && !$('pop-isla').classList.contains('oculto')) UI.pintaPopDinamico(islaAbierta);
  };

  UI.renderBurbujas = function (i) {
    const caja = $('pi-charlas');
    if (!caja) return;
    const activa = (sim.charlasActivas || []).filter(c => c.isl === i.id && sim.t < c.t1);
    let html = '';
    for (const c of activa) {
      const A = sim.byId(c.A), B = sim.byId(c.B);
      if (!A || !B) continue;
      const idx = Math.min(c.guion.l.length - 1, Math.floor((sim.t - c.t0) / 7));
      const lin = c.guion.l[idx];
      if (!lin) continue;
      const quien = lin[0] === 'A' ? A : B;
      html += '<div class="bubble"><b>' + esc(quien.name) + ':</b> ' + UI.textoCharla(lin[1]) + '</div>';
    }
    caja.innerHTML = html;
  };

  // ── Ficha del jugador (Tarjeta del Alma + susurros) ──
  UI.abrirFicha = function (agente) {
    const a = agente || sim.user;
    if (!a) { UI.toast('Tu alma aún no existe: creala desde la portada.'); return; }
    $('ficha').classList.remove('oculto');
    $('ficha')._a = a;
    const S = D.SUEÑOS.find(s => s.k === a.sueno);
    $('ft-nombre').textContent = a.name;
    $('ft-epi').textContent = a.epi ? '«' + a.epi + '»' : 'sin apodo todavía';
    $('ft-fac').textContent = D.FACCIONES[a.fac].n + ' · ' + D.RANGOS[a.fac][Math.min(a.rank, D.RANGOS[a.fac].length - 1)];
    const rz = (D.RAZAS_SIM[a.raza] || D.RAZAS_SIM.human).n;
    $('ft-raza').textContent = rz + (D.OPRIMIDAS.includes(a.raza) ? ' · raza perseguida: la Marina te mira de más' : ' · raza sin tributo de sangre');
    $('ft-sueno').textContent = S ? S.n : '';
    $('ft-frase').textContent = S ? '«' + S.cita + '»' : '';
    $('ft-nivel').textContent = 'Nivel ' + a.level + ' · ' + a.xp + '/' + G.Sim.xpNecesaria(a) + ' XP';
    $('ft-stats').innerHTML = D.STATS.map(k => '<span><b>' + D.STAT_N[k] + '</b> ' + a.stats[k] + '</span>').join('');
    $('ft-belis').textContent = fmtBelis(a.berries) + ' Berries (฿)';
    $('ft-cartel').innerHTML = a.bounty > 0 ? 'Cartel: <b class="oro">' + fmtBelis(a.bounty) + '</b>' : 'Sin cartel. Todavía.';
    $('ft-animo').textContent = 'Ánimo: ' + (a.anim || 'Tranquilo') + ' · HP ' + a.hp + ' · ' + (a.state === 'libre' ? (a.act || 'Libre') : a.state);
    $('ft-fruta').innerHTML = a.fruta ? 'Fruta: <b>' + (D.FRUTAS.find(f => f.k === a.fruta) || {}).n + '</b> (maestría ' + a.maestria + ')' : 'Sin Fruta del Diablo';
    const rasgosTxt = D.EJES.map(e => e.polos[a.rasgos[e.k]].n).join(' · ');
    $('ft-rasgos').textContent = rasgosTxt;
    $('ft-cofre').innerHTML = (a.cofre || []).length
      ? a.cofre.slice(-8).reverse().map(o => '<div class="obj"><span class="rar r-' + o.r + '">' + o.n + '</span> <small>' + esc(o.d || '') + '</small></div>').join('')
      : '<div class="obj vacio">Cofre vacío. A explorar.</div>';
    const insig = Object.keys(a.insignias || {}).filter(k => D.INSIGNIAS[k]);
    $('ft-insignias').innerHTML = insig.length
      ? insig.slice(-6).map(k => '<span class="ins ' + D.INSIGNIAS[k].r + '" title="' + esc(D.INSIGNIAS[k].d) + '">' + D.INSIGNIAS[k].n + '</span>').join('')
      : '<small>Sin insignias aún.</small>';
    UI.renderSusurros();
  };
  UI.cerrarFicha = function () { $('ficha').classList.add('oculto'); };

  // ── Atlas del Mar: islas pisadas, momentos y los Cuatro Cubos Rojos ──
  

  // cada susurro lleva su intención en la mano: un glifo del set propio que se
  // lee de un golpe, y la obediencia en un chip que colorea la apuesta
  // (verde seguro, ámbar duelo, rojo rebelión) — nada de emojis de celular
  const ICONO_SUSURRO = { quedate: 'candle', cuidado: 'shield', descansar: 'moon', explorar: 'compass', tesoro: 'chest', taberna: 'mug', entrenar: 'flex', pelea: 'sword', zarpar: 'ship', amigos: 'rings' };

  UI.renderSusurros = function () {
    const a = $('ficha')._a || sim.user; if (!a) return;
    $('ft-susurros').innerHTML = D.SUSURROS.map(s => {
      const p = sim.probObediencia(a, s.k);
      const nivel = p >= 0.7 ? 'alto' : p >= 0.55 ? 'medio' : 'bajo';
      return '<button class="sus sus-' + nivel + '" data-k="' + s.k + '">'
        + '<span class="sus-icono" aria-hidden="true">' + svgIcon(ICONO_SUSURRO[s.k] || 'anchor') + '</span>'
        + esc(s.n) + ' <small>' + Math.round(p * 100) + '%</small></button>';
    }).join('');
    $('ft-susurros').querySelectorAll('button.sus').forEach(b => {
      b.addEventListener('click', () => {
        const r = sim.doWhisper(a, b.dataset.k);
        UI.toast('«' + a.name + '»: "' + (r.voz || (r.obe ? 'Voy.' : 'Hoy no, capi.')) + '"');
        UI.renderSusurros();
        UI.abrirFicha(a);
      });
    });
  };

  // ── LA ESCENA DEL HEREDERO: el sombrero pasa a la siguiente mano ──
  // Pantalla completa, un nombre que se apaga y otro que despierta. Se va sola
  // a los 10 s o con un tap; jamás bloquea el mundo detrás.
  UI.escenaHeredero = function (viejo, heredero, causa) {
    if (typeof document === 'undefined') return;
    try {
      const antes = document.getElementById('mil-escena');
      if (antes) antes.remove();
      const ov = document.createElement('div');
      ov.id = 'mil-escena';
      ov.innerHTML =
        '<div class="mil-escena-caja">' +
        '<div class="mil-escena-sombrero">&dagger;</div>' +
        '<p class="mil-escena-muerte">&dagger; ' + esc(viejo && viejo.name || 'El capitán') + ' se fue</p>' +
        (causa ? '<p class="mil-escena-causa">' + esc(String(causa)) + '</p>' : '') +
        '<p class="mil-escena-luz">El sombrero pasa a la siguiente mano.</p>' +
        '<p class="mil-escena-heredero">' + esc(heredero && heredero.name || 'Un heredero') + ' despierta en una playa del sur</p>' +
        '<button type="button" class="one-hud-action">Continuar la historia</button>' +
        '</div>';
      const cerrar = () => { ov.classList.add('mil-escena-salida'); setTimeout(() => { if (ov.isConnected) ov.remove(); }, 450); };
      ov.querySelector('button').addEventListener('click', cerrar);
      ov.addEventListener('click', (e) => { if (e.target === ov) cerrar(); });
      document.body.append(ov);
      setTimeout(() => { if (ov.isConnected) cerrar(); }, 10000);
      UI.toast('«' + (viejo && viejo.name || '') + '» se fue. «' + (heredero && heredero.name || '') + '» recoge su bandera.');
    } catch (e) { /* la escena no tumba la muerte */ }
  };

  UI.toast = function (txt) {
    const t = $('toast');
    t.textContent = txt; t.classList.remove('oculto');
    clearTimeout(t._to); t._to = setTimeout(() => t.classList.add('oculto'), 2600);
  };


  

  
  // ═══ CONTENIDO DEL MUNDO DENTRO DEL PANEL DEL HUD ═══
  // El mundo deja de tener paneles flotantes propios: estos renderizadores
  // escriben en una <section> que el HUD le pasa. Una puerta, un destino,
  // un diseño. (Los modales antiguos siguen existiendo pero ya no se abren.)
  const seccion = (caja, titulo, glifo) => {
    const h = document.createElement('h3');
    h.style.cssText = 'margin:2px 0 8px;display:flex;align-items:center;gap:8px';
    if (glifo) { const i = document.createElement('span'); i.className = 'titulo-glifo'; i.setAttribute('aria-hidden', 'true'); i.innerHTML = svgIcon(glifo); h.append(i); }
    h.append(document.createTextNode(titulo));
    caja.append(h);
  };
  const fila = (caja, b, s2) => caja.insertAdjacentHTML('beforeend', '<p class="one-hud-muted" style="margin:2px 0">' + esc(b) + (s2 ? ' <small>' + esc(s2) + '</small>' : '') + '</p>');
  const accion = (caja, txt, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'one-hud-action'; b.textContent = txt;
    b.addEventListener('click', fn); caja.append(b);
    return b;
  };

  // ── Última hora: el feed del mar vivo, con sus filtros canónicos ──
  UI.pintaFeedEn = function (caja) {
    seccion(caja, 'Última hora del mar', 'wave');
    if (!sim || !sim.user) { fila(caja, 'El mundo aún no despierta.'); return; }
    const usuario = sim.user;
    const marDelUsuario = D.ISLA[usuario.isl] ? D.ISLA[usuario.isl].reg : null;
    let lista = sim.feed.slice(-40).reverse();
    if (filtro === 'mimar') lista = marDelUsuario ? lista.filter(e => e.reg === marDelUsuario || !e.reg || e.ids.includes(usuario.id)) : lista;
    if (filtro === 'importante') lista = lista.filter(e => e.imp >= 4);
    if (filtro === 'mio') lista = lista.filter(e => e.ids.includes(usuario.id));
    const chips = document.createElement('div');
    chips.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px';
    [['mimar', 'Mi mar'], ['importante', 'Lo importante'], ['mio', 'Lo mío']].forEach(([k, n]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'filtro' + (filtro === k ? ' sel' : ''); b.dataset.f = k; b.textContent = n;
      b.addEventListener('click', () => { UI.setFiltro(k); });
      chips.append(b);
    });
    caja.append(chips);
    // TU PRÓXIMO PASO: el mundo lee la situación y propone UNA cosa concreta
    try {
      const rumbo = sim && sim.rumboDelDia && sim.rumboDelDia();
      if (rumbo) caja.insertAdjacentHTML('beforeend', '<div class="mil-rumbo"><b>' + svgIcon('compass') + 'Tu próximo paso</b><span>' + esc(rumbo.txt) + '</span></div>');
    } catch (e) { /* un rumbo perdido no tumba la bitácora */ }
    const html = lista.map(e => {
      const cls = e.imp >= 6 ? 'imp-alta' : e.imp >= 4 ? 'imp-media' : '';
      const mar = e.reg && D.NOMBRE_MAR[e.reg] ? '<span class="fmar">' + esc(D.NOMBRE_MAR[e.reg]) + '</span>' : '';
      return '<div class="fe ' + cls + '"><span class="fh">D' + Math.floor(e.t / 1440) + ' ' + hhmm(e.t % 1440) + '</span> ' + mar + esc(e.txt) + '</div>';
    }).join('');
    caja.insertAdjacentHTML('beforeend', html || '<p class="one-hud-muted">Silencio en el mar…</p>');
    UI.marcarLeidas();
    UI._refrescoFeed = () => { caja.innerHTML = ''; UI.pintaFeedEn(caja); };
  };

  // ── Hemeroteca: todo lo que el mundo vivió ──
  UI.pintaHemerotecaEn = function (caja) {
    seccion(caja, 'Hemeroteca', 'news');
    if (!sim) { fila(caja, 'El mundo aún no despierta.'); return; }
    const lista = sim.archive.slice(-30).reverse();
    caja.insertAdjacentHTML('beforeend', lista.length
      ? lista.map(e => '<div class="fe imp-media"><span class="fh">D' + Math.floor(e.t / 1440) + '</span> ' + esc(e.txt) + '</div>').join('')
      : '<p class="one-hud-muted">Nada importante aún.</p>');
  };

  // ── Tu alma en el mundo: la ficha viva, dentro del panel Alma del HUD ──
  UI.pintaFichaEn = function (caja) {
    seccion(caja, 'Tu alma en el mundo', 'captain');
    const a = sim && sim.user;
    if (!a) { fila(caja, 'Tu alma aún no existe: creala desde la portada.'); return; }
    const S = D.SUEÑOS.find(x => x.k === a.sueno);
    const rz = (D.RAZAS_SIM[a.raza] || D.RAZAS_SIM.human).n;
    caja.insertAdjacentHTML('beforeend',
      '<div class="one-hud-stats">' +
      '<div><strong>' + esc(a.name) + '</strong><span class="one-hud-muted">' + esc(a.epi ? '«' + a.epi + '»' : 'sin apodo todavía') + '</span></div>' +
      '<div><strong>' + esc(D.FACCIONES[a.fac].n) + '</strong><span>' + esc(D.RANGOS[a.fac][Math.min(a.rank, D.RANGOS[a.fac].length - 1)]) + '</span></div>' +
      '<div><strong>' + esc(rz) + '</strong><span>' + (D.OPRIMIDAS.includes(a.raza) ? 'raza perseguida' : 'raza sin tributo') + '</span></div>' +
      '<div><strong>Nivel ' + a.level + '</strong><span>' + a.xp + '/' + G.Sim.xpNecesaria(a) + ' XP · ' + esc(D.SUEÑOS.find(x => x.k === a.sueno) ? S.n : '') + '</span></div>' +
      '</div>');
    // la barra del nivel: progreso con destino conocido — crece, nunca alarma
    const celdaNivel = caja.querySelector('.one-hud-stats > div:last-child');
    if (celdaNivel) {
      const xp = Number(a.xp) || 0, need = Number(G.Sim.xpNecesaria(a)) || 20;
      const bar = document.createElement('div');
      bar.className = 'one-bar one-bar-mini';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', 'Progreso al próximo nivel');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(need));
      bar.setAttribute('aria-valuenow', String(xp));
      const fill = document.createElement('i');
      fill.style.width = Math.max(0, Math.min(100, xp / need * 100)) + '%';
      bar.append(fill);
      celdaNivel.append(bar);
    }
    caja.insertAdjacentHTML('beforeend', '<p class="soul-motto">«' + esc(S ? S.cita : '') + '»</p>');
    fila(caja, fmtBelis(a.berries) + ' Belis' + (a.bounty > 0 ? ' · Cartel: ' + fmtBelis(a.bounty) : ' · Sin cartel. Todavía.'), 'HP ' + a.hp + ' · ' + (a.state === 'libre' ? (a.act || 'Libre') : a.state));
    // el Haki del alma: existe, se ve y se explica — con causa y con efecto
    const hk = a.haki || { obs: false, arm: false, rey: false };
    const marca = (x) => x ? '✓' : '—';
    fila(caja, 'Haki: Observación ' + marca(hk.obs) + ' · Armadura ' + marca(hk.arm) + ' · Reyes ' + marca(hk.rey), (a.batallas || 0) + ' batallas sobrevividas — el Haki no se compra, se sobrevive (Obs. ~25, Arm. ~40 y nivel 10+, Reyes nivel 25+ valiente)');
    fila(caja, 'Efectos: Obs ' + (hk.obs ? 've venir los golpes (−25% daño recibido)' : '—') + ' · Arm ' + (hk.arm ? 'golpea como acero (+8% fuerza, −10% daño)' : '—') + ' · Reyes ' + (hk.rey ? 'noquea a los débiles sin tocarlos' : '—'), 'Los veteranos de fortaleza lo traen de años de servicio: por eso los marinos de la Gran Ruta son duros');
    if (a.fac === 'mar' && D.RANGOS_MAR && D.RANGOS_MAR[a.rank]) fila(caja, 'Marina · ' + D.RANGOS_MAR[a.rank], a.rank >= 3 ? 'mando de fortaleza en la Gran Ruta: combate a piratas embarcados' : 'sucursal de los Blues: patrulla aguas tranquilas');
    if (a.fruta) { const F = D.FRUTAS.find(f => f.k === a.fruta); fila(caja, 'Fruta: ' + (F ? F.n : '?'), 'maestría ' + a.maestria); }
    const cofre = (a.cofre || []).slice(-5).reverse();
    if (cofre.length) {
      const div = document.createElement('div');
      div.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
      cofre.forEach(o => { const sp = document.createElement('span'); sp.className = 'rar r-' + o.r; sp.textContent = o.n; sp.title = o.d || ''; div.append(sp); });
      caja.append(div);
    } else fila(caja, 'Cofre vacío. A explorar.');
    // susurros: tu voluntad contra su carácter — cada uno con su intención en la mano
    const sus = document.createElement('div');
    sus.className = 'alma-sus-grid';
    // el % de obediencia habla solo cuando aporta: si rige igual a todos,
    // vive una vez arriba; si difiere, es un chip pequeño en cada susurro
    const lineaProb = document.createElement('p');
    lineaProb.className = 'one-hud-muted alma-prob-linea';
    lineaProb.hidden = true;
    sus.append(lineaProb);
    const chips = [];
    const refresca = () => {
      const ps = D.SUSURROS.map(x => Math.round(sim.probObediencia(a, x.k) * 100));
      const uni = ps.every(p => p === ps[0]) ? ps[0] : null;
      lineaProb.hidden = uni === null;
      if (uni !== null) lineaProb.textContent = 'Obediencia del alma: ' + uni + '% · rige a todos los susurros';
      ps.forEach((p, i) => {
        chips[i].textContent = p + '%';
        chips[i].hidden = uni !== null;
        const b = chips[i].closest('button');
        if (b) {
          b.classList.toggle('sus-alto', uni === null && p >= 70);
          b.classList.toggle('sus-medio', uni === null && p >= 55 && p < 70);
          b.classList.toggle('sus-bajo', uni === null && p < 55);
        }
      });
    };
    D.SUSURROS.forEach(x => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'one-hud-action alma-sus';
      const icono = document.createElement('span'); icono.className = 'sus-icono'; icono.setAttribute('aria-hidden', 'true'); icono.innerHTML = svgIcon(ICONO_SUSURRO[x.k] || 'anchor');
      const etiqueta = document.createElement('span'); etiqueta.textContent = x.n;
      const prob = document.createElement('small'); prob.className = 'alma-prob';
      b.append(icono, etiqueta, prob); chips.push(prob);
      b.addEventListener('click', () => {
        const r = sim.doWhisper(a, x.k);
        UI.toast('«' + a.name + '»: "' + (r.voz || (r.obe ? 'Voy.' : 'Hoy no, capi.')) + '"');
        refresca();
      });
      sus.append(b);
    });
    refresca();
    caja.append(sus);
  };

  // ── Atlas del Mar: progreso, momentos, Cubos ──
  UI.pintaAtlasEn = function (caja) {
    seccion(caja, 'Atlas del Mar', 'compass');
    const a = sim && sim.user;
    if (!a) { fila(caja, 'Tu alma aún no existe.'); return; }
    const total = D.ISLAS.filter(i => !i.oculta && !i.noNav && i.reg !== 'RL' && i.reg !== 'BM').length;
    const pisadas = Object.keys(a.atlas || {});
    const pct = Math.min(100, Math.round(pisadas.length * 100 / Math.max(1, total)));
    caja.insertAdjacentHTML('beforeend',
      '<p><b>' + pisadas.length + '</b> de ' + total + ' islas cartografiadas (' + pct + '%)</p>' +
      '<progress max="100" value="' + pct + '" style="width:100%"></progress>');
    // LA RUTA DEL LOG POSE: la progresión canónica de la Gran Ruta — Paraíso
    // y Nuevo Mundo en orden de visita, marcada con ✓ donde ya pusiste pieza
    const ruta = D.RUTA_GL || {};
    const marca = (id) => ((a.islasPisadas && a.islasPisadas[id]) || (a.atlas && a.atlas[id])) ? ' ✓' : '';
    const pintaRuta = (etiqueta, ids) => {
      if (!ids || !ids.length) return;
      const seq = ids.map(id => (D.ISLA[id] ? D.ISLA[id].n : id) + marca(id)).join(' → ');
      caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">' + etiqueta + '</h4>' +
        '<p class="one-hud-muted" style="margin:2px 0">' + esc(seq) + '</p>');
    };
    pintaRuta('Ruta del Log Pose · Paraíso', ruta.PAR);
    pintaRuta('Ruta del Log Pose · Nuevo Mundo', ruta.NW);
    const mos = (sim.archive || []).filter(r => r.ids && r.ids.includes(a.id)).slice(-6).reverse();
    caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Momentos</h4>' +
      (mos.length ? mos.map(r => '<p class="one-hud-muted" style="margin:2px 0"><small>Día ' + Math.ceil(r.t / 1440) + '</small> ' + esc(r.txt) + '</p>').join('') : '<p class="one-hud-muted">Tu historia apenas empieza: zarpa, explora, pelea.</p>'));
    // los Cuatro Cubos Rojos
    const cubos = sim.cubos || {};
    if (Object.keys(cubos).length) {
      caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Cuatro Cubos Rojos</h4>');
      Object.keys(cubos).forEach(id => {
        const c = cubos[id], isl = D.ISLA[id]; if (!isl) return;
        const estado = c.hallado ? (c.esMio ? 'hallado por ti' : 'hallado por ' + esc(c.por || 'otros')) : (c.pistas ? c.pistas + ' pista(s)' : 'sin pistas');
        fila(caja, isl.n, estado + (c.pista && !c.hallado ? ' · «' + esc(c.pista) + '»' : ''));
      });
      fila(caja, sim.cubosFin ? 'La ruta final está abierta.' : 'Las tabernas susurran pistas; quien reúna los cuatro escribe la próxima era.');
    }
    // LAS TUMBAS DEL MAR: los caídos no se borran con el día (refs #24)
    const tumbas = sim.tumbas || [];
    if (tumbas.length) {
      caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Las tumbas del mar</h4>');
      tumbas.slice(-8).reverse().forEach((tb) => {
        const islT = D.ISLA[tb.isl];
        caja.insertAdjacentHTML('beforeend', '<p class="one-hud-muted" style="margin:2px 0"><small>Día ' + Math.ceil(tb.t / 1440) + '</small> &dagger; ' + esc(tb.n) + ' — ' + (islT ? esc(islT.n) : 'mar desconocido') + ' <small>' + esc(tb.causa) + '</small></p>');
      });
    }
  };

  // ── REINOS DEL MUNDO: la geopolítica que el sim produce y nadie veía ──
  // Guerras entre tripulaciones (antes: wars se leía para la sinergia pero
  // nada lo escribía), el pozo del Oro Rosa con su avance, las frutas del
  // diablo en caza abierta, los secretos ya descubiertos y las leyendas
  // retiradas. Solo lectura: mostrar el mundo, no mandarlo.
  UI.pintaReinosEn = function (caja) {
    seccion(caja, 'Reinos del Mundo', 'sword');
    if (!sim) { fila(caja, 'El mundo aún no despierta.'); return; }
    // guerras abiertas (cada pareja se lista una sola vez: wars es mutuo)
    const vistas = {};
    let nGuerras = 0;
    const baseDe = cr => (D.ISLA[cr.base] ? D.ISLA[cr.base].n : '');
    const nomDe = (cr, duplicado) => cr.name + (duplicado && baseDe(cr) ? ' de ' + baseDe(cr) : '');
    (sim.crews || []).forEach(c => (c.wars || []).forEach(idO => {
      const key = [c.id, idO].sort((x, y) => x - y).join('-');
      if (vistas[key]) return;
      const o = sim.crews[idO]; if (!o) return;
      vistas[key] = true; nGuerras++;
      const dup = c.name === o.name; // dos banderas, mismo animal: se distinguen por su base
      fila(caja, '⚔ ' + nomDe(c, dup) + ' contra ' + nomDe(o, dup), 'guerra abierta: sus peleas duelen más');
    }));
    if (!nGuerras) fila(caja, 'El mar está en paz… por ahora.', 'Las derrotas de hoy siembran las guerras de mañana.');
    // el pozo del Oro Rosa: la meta comunitaria, antes invisible
    const pozo = sim.pozo || {};
    const prof = Number(pozo.prof) || 0;
    const pct = Math.min(100, Math.round(prof * 100 / 240));
    caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Pozo del Oro Rosa · Arabasta</h4>' +
      '<p><b>' + prof + '</b> de 240 m excavados (' + pct + '%)</p>' +
      '<progress max="100" value="' + pct + '" style="width:100%"></progress>' +
      '<p class="one-hud-muted"><small>' + (pozo.fin ? 'El Oro Rosa floreció: la cuadrilla repartió su tesoro.' : Object.keys(pozo.cavadores || {}).length + ' almas han cavado. Quien quiera, cava en Arabasta.') + '</small></p>');
    // frutas del diablo en libertad: dónde está la caza
    const frutas = sim.frutasLibres || [];
    caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Frutas del diablo en libertad</h4>');
    if (frutas.length) {
      frutas.forEach(f => {
        const met = D.FRUTAS.find(x => x.k === f.k), isl = D.ISLA[f.isl];
        fila(caja, met ? met.n : f.k, isl ? isl.n : 'mar abierto');
      });
    } else {
      fila(caja, 'Ninguna fruta suelta: todas tienen dueño.', 'el mar devuelve las que caen');
    }
    // secretos que la mar ha soltado
    const secs = Object.entries(sim.secretos || {}).filter(([, s]) => s && s.descubierto);
    if (secs.length) {
      caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Secretos descubiertos</h4>');
      secs.slice(0, 10).forEach(([id, s]) => {
        const isl = D.ISLA[id];
        fila(caja, isl ? isl.n : id, s.obj + ' · visto por ' + (s.por || 'alguien') + ' · día ' + Math.ceil((s.t || 0) / 1440));
      });
    }
    // las leyendas que colgaron el sombrero (antes offstage: nadie las veía)
    const ret = (sim.agents || []).filter(a => a.state === 'retirado');
    if (ret.length) {
      caja.insertAdjacentHTML('beforeend', '<h4 style="margin:10px 0 4px">Leyendas retiradas</h4>');
      ret.slice(0, 8).forEach(a => fila(caja, sim.nm(a), a.act || 'Regenta una taberna'));
    }
  };

  // ── Sistema del mundo: ritmo, sonido, guardado — dentro del panel Mundo ──
  UI.pintaAjustesEn = function (caja) {
    seccion(caja, 'Sistema del mundo', 'gear');
    const J = window.JUEGO || {};
    const fil = document.createElement('div');
    fil.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:8px 0';
    fila(caja, 'Ritmo del mundo:');
    [1, 2, 4].forEach(r => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'one-hud-action' + (J.ritmo === r ? '' : '');
      b.textContent = '×' + r;
      b.addEventListener('click', () => { J.ritmo = r; UI.toast('Ritmo ×' + r); });
      fil.append(b);
    });
    caja.append(fil);
    // el sonido vive en SU puerta (el chip flotante del mar y el engranaje): aquí no se repite
    accion(caja, 'Guardar el mundo', () => J.guardar && J.guardar(false));
    accion(caja, 'Importar partida', () => {
      // el importar vive aquí: su única puerta es este panel (el modal viejo se retiró)
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json';
      inp.addEventListener('change', () => {
        const f = inp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const d = JSON.parse(rd.result);
            if (d.v !== 1 || !d.agents) throw new Error('formato');
            localStorage.setItem('mp-latam-save-v1', JSON.stringify(d));
            location.reload();
          } catch (err) { UI.toast('Archivo no válido'); }
        };
        rd.readAsText(f);
      });
      inp.click();
    });
    accion(caja, 'Exportar partida', () => {
      if (!J.guardar) return;
      J.guardar(true);
      try {
        const raw = localStorage.getItem('mp-latam-save-v1');
        const blob = new Blob([raw || '{}'], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'mundo-pirata-' + Date.now() + '.json';
        a.click();
      } catch (e) { UI.toast('No se pudo exportar.'); }
    });
    accion(caja, 'Empezar un mundo nuevo', () => {
      if (confirm('¿Empezar un mundo nuevo? Se borra la partida actual.')) { if (J.borrar) J.borrar(); location.reload(); }
    });
    fila(caja, 'El Panel GM y los Ajustes del Sistema raíz siguen en el engranaje de la cabecera.');
  };

  // REPINTADO POR ACCIÓN: el coliseo y el tablón avisan cuando cambia el mundo;
  // la carta abierta refleja el resultado al instante, sin esperar el tick.
  document.addEventListener('onepiece:hud-island-repaint', () => {
    if (islaAbierta && !$('pop-isla').classList.contains('oculto')) UI.pintaPopDinamico(islaAbierta);
  });
  // ESCAPE cierra la carta de isla (igual que cierra el diálogo principal)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('pop-isla').classList.contains('oculto')) UI.abrirIsla(null);
  });
})(typeof window !== 'undefined' ? window : globalThis);
