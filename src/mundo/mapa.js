import { pintaRelieve } from './relieve.js';
import { crearProyectorGlobo } from './globo_textura.js';

// Mapa del mundo: GLOBO 16-bit girable que baja al mar con el zoom, mares, Muralla Roja,
// Franjas de Calma, islas pixel, barcos y tormentas. Zoom con pinza (dos dedos) y rueda.
(function (G) {
  const { clamp, dist } = G.U;
  const D = G.D;
  const MAPA = (G.MAPA = {});
  const GLIFO_CAMINAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4.4" r="1.9" fill="currentColor" stroke="none"/><path d="M12.3 8.3l-2.9 3.3 2.3 1.5-1.3 4.1M12.3 8.3l2.6 1.8 2.8-.7M11.4 13.1l-2.7 6.2M14.6 12.7l1.7 2.5.5 4.1"/></svg>';

  // Zoom: 0.5 = globo completo (esfera), 0.62 = aterrizando en el mar, 6.0 = dioramas.
  // La rueda y los botones mueven un OBJETIVO (zT) y la cámara lo persigue: zoom lupa, no salto.
  const Z_MIN = 0.42, Z_MAX = 9.5, UMBRAL_GLOBO = 0.48; // el globo solo entra en la franja 0.42-0.48: alejar desde una isla vuelve al MAR, nunca te expulsa a la esfera
  MAPA.LOD_ZOOM = 1.5;          // entrar al diorama
  MAPA.LOD_SALIDA = 1.12;       // salir del diorama (histéresis: alejarse un poco no te expulsa)
  // EL PRIMER MIRADOR ES EL MAR: abrir el mapa en el globo (puntos) hacía el mundo
  // parecer chato; abrirlo a la altura de las islas muestra el universo real de una.
  let cv = null, ctx = null, cam = { x: D.W / 2, y: D.H / 2, z: 1.8 }, ancho = 0, alto = 0;
  let zT = cam.z;               // objetivo de zoom (la lupa persigue esto)
  let ultT = 0;                 // timestamp del último frame, para el easing del zoom
  let vuelo = null;
  let selIsl = null, onSel = null, base = null, eventoIsl = new Set(), eventoT = -1e9;
  // ── Globo ──
  let rotLon = -0.35;                 // rotación horizontal actual (radianes)
  const envuelveX = (x) => ((x % D.W) + D.W) % D.W; // el mapa es un anillo: la costura se cruza sin salto
  const nubes = [];
  for (let i = 0; i < 26; i++) {
    nubes.push({ x: Math.random() * D.W, y: Math.random() * D.H, r: 16 + Math.random() * 30, v: 1.0 + Math.random() * 1.8 });
  }
  // nubes del GLOBO: parches atmosféricos deterministas que derivan y giran con la esfera
  const nubesGlobo = [];
  for (let k = 0; k < 15; k++) {
    nubesGlobo.push({
      lx: ruido(k * 7.3) * D.W,
      fy: 0.14 + ruido(k * 3.1) * 0.72,
      r: 22 + ruido(k * 5.7) * 40,
      v: 0.02 + ruido(k * 9.7) * 0.05
    });
  }

  // Mezcla globo→mar: 1 = esfera pura, 0 = mapa plano. El zoom con el dedo la recorre.
  function globoF() { return clamp((UMBRAL_GLOBO - cam.z) / (UMBRAL_GLOBO - Z_MIN), 0, 1); }
  MAPA.enGlobo = function () { return globoF() > 0.5; };

  MAPA.init = function (canvas, cbSel) {
    cv = canvas; ctx = cv.getContext('2d'); onSel = cbSel;
    cv.style.touchAction = 'none'; // el navegador no se queda con los gestos del mapa
    // EL ZARPE QUE DEFORMABA EL MUNDO: #game-container entra con la animación
    // zarpe-reveal (scale 1.045→1) y getBoundingClientRect MIDE EL TRANSFORM:
    // el canvas nacía un 4.5% más grande que la pantalla y como los transforms
    // no disparan ni ResizeObserver ni resize, quedaba mal para siempre en el
    // teléfono («no está ajustado a mi pantalla»). clientWidth/Height miden el
    // tamaño de LAYOUT — inmunes a transforms — y las re-midas al asentarse el
    // arranque cubren el final de la animación y el dvh que cambia con la
    // barra de direcciones del móvil.
    const fit = () => {
      const p = cv.parentElement, rP = p.getBoundingClientRect();
      // clientWidth/Height miden el LAYOUT — inmunes a transforms —; si el
      // entorno no los da (stubs de tests sin DOM real), el rect manda.
      const anchoP = p.clientWidth > 0 ? p.clientWidth : rP.width;
      const altoP = p.clientHeight > 0 ? p.clientHeight : rP.height;
      // PERF: si el tamaño no cambió, no invalidar NADA. El ResizeObserver del padre
      // puede re-dispararse con nuestro propio ajuste del canvas: sin este guardia,
      // cada disparo tiraba la capa base horneada y el mundo se re-cocinaba por frame.
      if (Math.round(anchoP) === Math.round(ancho) && Math.round(altoP) === Math.round(alto) && base) return;
      ancho = anchoP; alto = altoP;
      const DPR = Math.min(window.devicePixelRatio || 1, 2); // tope 2: 3x en móviles cuadruplica el costo sin ganancia visible
      cv.width = Math.round(ancho * DPR); cv.height = Math.round(alto * DPR);
      cv.style.width = ancho + 'px'; cv.style.height = alto + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.imageSmoothingEnabled = false; // pixel art nítido: ningún escalado borroso
      base = null; estrellado = null;
    };
    MAPA.resize = fit;
    fit();
    window.addEventListener('resize', fit);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(cv.parentElement);
    const vvMapa = window.visualViewport;
    if (vvMapa) vvMapa.addEventListener('resize', fit); // el dvh cambia al esconderse la barra del navegador
    // el asentamiento: zarpe-reveal dura .6s — re-medir DESPUÉS de que termine y
    // cuando el viewport del móvil se estabiliza; el guardia hace estas llamadas
    // casi gratis si nada cambió. Los ambientes sin DOM (tests) ya se desarmaron
    // cuando estos timers despiertan: cada llamada va blindada.
    const rafMapa = typeof requestAnimationFrame === "function" ? requestAnimationFrame : null;
    if (rafMapa) rafMapa(() => rafMapa(fit));
    for (const t of [120, 400, 700, 1200, 2000]) setTimeout(() => { try { fit(); } catch (e) { /* el entorno ya no existe */ } }, t);
    // NIVEL 1: el globo terráqueo vive en CSS (MAR.esfera) bajo este canvas; en órbita el canvas se vuelve transparente y dibuja encima la capa viva
    if (G.MAR && G.MAR.esfera) G.MAR.esfera.instalar(cv.parentElement, cv);
    // pista de interacción (como la referencia): visible con el globo, se apaga al bajar al mar
    if (cv.parentElement && !cv.parentElement.querySelector('.pista-globo')) {
      const p = document.createElement('div');
      p.className = 'pista-globo';
      p.textContent = 'Tocá una isla y su carta se abrirá. Pellizcá para volar.';
      p.style.cssText = 'position:absolute;left:50%;bottom:106px;transform:translateX(-50%);max-width:92%;padding:8px 14px;background:rgba(10,18,34,0.82);border:1px solid rgba(255,255,255,0.28);border-radius:999px;color:#e8ecf2;font:600 13px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .8s;z-index:5;opacity:.95';
      if (getComputedStyle(cv.parentElement).position === 'static') cv.parentElement.style.position = 'relative';
      cv.parentElement.appendChild(p);
      MAPA._pista = p;
    }
    // ── modo inmersión: píldora "Alejar" + banner breve con el nombre de la isla ──
    if (cv.parentElement && !cv.parentElement.querySelector('#mil-salir-cine')) {
      const salir = document.createElement('button');
      salir.type = 'button';
      salir.id = 'mil-salir-cine';
      salir.textContent = '⤡ Alejar';
      salir.setAttribute('aria-label', 'Alejar y salir del modo inmersión');
      salir.addEventListener('click', () => MAPA.volar(cam.x, cam.y, 1.25, 720));
      cv.parentElement.appendChild(salir);
      const nombre = document.createElement('div');
      nombre.id = 'mil-cine-nombre';
      nombre.setAttribute('role', 'status');
      cv.parentElement.appendChild(nombre);
      MAPA._cineNombre = nombre;
    }
    // ── VER o CAMINAR: el interruptor del capitán (desarmado = mirar) ──
    // glifo dibujado, no emoji de celular — misma familia que la mira del minimapa
    if (cv.parentElement && !cv.parentElement.querySelector('#mil-caminar')) {
      const caminar = document.createElement('button');
      caminar.type = 'button';
      caminar.id = 'mil-caminar';
      caminar.innerHTML = GLIFO_CAMINAR + '<span>Caminar</span>';
      caminar.setAttribute('aria-pressed', 'false');
      caminar.setAttribute('aria-label', 'Modo caminar: con este modo armado, tocar tu isla mueve a tu capitán UNA vez; desarmado, tocar abre tu carta');
      caminar.addEventListener('click', (e) => {
        e.stopPropagation();
        MAPA._modoCaminar = !MAPA._modoCaminar;
        caminar.innerHTML = GLIFO_CAMINAR + '<span>' + (MAPA._modoCaminar ? 'Caminando · tocá tu isla' : 'Caminar') + '</span>';
        caminar.setAttribute('aria-pressed', String(!!MAPA._modoCaminar));
        caminar.classList.toggle('armado', !!MAPA._modoCaminar);
      });
      caminar.hidden = true;
      cv.parentElement.appendChild(caminar);
      MAPA._btnCaminar = caminar;
    }
    // el joystick se jubiló: el dedo manda — arrastre mueve, pinza acerca, rueda fija

    // ── interacción: arrastre, rueda, y PINZA con dos dedos centrada en el punto medio ──
    let drag = null, pellizco = null, ignorarClick = false;
    // fluidez: mientras hay gestos el mapa corre a 60 fps (animaMapa consulta este flag)
    MAPA.interactuando = false;
    let quietoTimer = null;
    const toca = () => {
      MAPA.interactuando = true;
      clearTimeout(quietoTimer);
      quietoTimer = setTimeout(() => { MAPA.interactuando = false; }, 450);
    };
    const gira = (dx) => {
      rotLon = ((rotLon + dx * 0.0045 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    };
    cv.addEventListener('mousedown', e => {
      cancelaVuelo(); // el arrastre toma el control
      toca();
      ignorarClick = false;
      drag = { x: e.clientX, y: e.clientY, inicioX: e.clientX, inicioY: e.clientY, cx: cam.x, cy: cam.y, movio: false };
    });
    window.addEventListener('mousemove', e => {
      if (!drag) return;
      toca();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(e.clientX - drag.inicioX, e.clientY - drag.inicioY) > 4) drag.movio = true;
      if (globoF() > 0.5) gira(dx);
      else { cam.x = envuelveX(drag.cx - dx / cam.z); cam.y = clamp(drag.cy - dy / cam.z, 0, D.H); }
      drag.x = e.clientX; drag.y = e.clientY; drag.cx = cam.x; drag.cy = cam.y;
    });
    window.addEventListener('mouseup', () => { if (drag) ignorarClick = drag.movio; drag = null; toca(); });
    // hover sin arrastre: isla bajo el cursor → resalte + cursor de mano (no corre en globo)
    window.addEventListener('mousemove', e => {
      if (drag) { cv.style.cursor = 'grabbing'; return; }
      const r = cv.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      if (px < 0 || py < 0 || px > r.width || py > r.height || globoF() > 0.5) {
        MAPA._hoverIsla = null;
        if (px >= 0 && py >= 0 && px <= r.width && py <= r.height && globoF() > 0.5) cv.style.cursor = 'grab';
        return;
      }
      const wx = px / cam.z + cam.x - ancho / (2 * cam.z);
      const wy = py / cam.z + cam.y - alto / (2 * cam.z);
      MAPA._hoverIsla = islaEn(wx, wy);
      cv.style.cursor = MAPA._hoverIsla ? 'pointer' : 'default';
    });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      cancelaVuelo(); // la lupa manda: un giro de rueda a mitad de vuelo toma el control
      toca();
      MAPA.zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY);
    }, { passive: false });
    cv.addEventListener('touchstart', e => {
      cancelaVuelo(); // el dedo toma el control
      toca();
      if (e.touches.length === 1) {
        drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, inicioX: e.touches[0].clientX, inicioY: e.touches[0].clientY, cx: cam.x, cy: cam.y, movio: false };
      } else if (e.touches.length >= 2) {
        drag = null;
        const [a, b] = e.touches;
        const r = cv.getBoundingClientRect();
        const mx = (a.clientX + b.clientX) / 2 - r.left, my = (a.clientY + b.clientY) / 2 - r.top;
        // punto del mundo que queda clavado bajo el punto medio de los dedos
        pellizco = {
          d0: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
          z0: cam.z,
          wx: cam.x + (mx - ancho / 2) / cam.z,
          wy: cam.y + (my - alto / 2) / cam.z,
          mx, my
        };
      }
    }, { passive: true });
    cv.addEventListener('touchmove', e => {
      toca();
      if (pellizco && e.touches.length >= 2) {
        e.preventDefault();
        const [a, b] = e.touches;
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const r = cv.getBoundingClientRect();
        const mx = (a.clientX + b.clientX) / 2 - r.left, my = (a.clientY + b.clientY) / 2 - r.top;
        cam.z = clamp(pellizco.z0 * (d / pellizco.d0), Z_MIN, Z_MAX);
        zT = cam.z; // la pinza es entrada viva: el objetivo la sigue sin retraso
        if (globoF() < 0.5) {
          // el punto del mundo bajo los dedos sigue bajo los dedos: zoom real, no centrado
          cam.x = envuelveX(pellizco.wx - (mx - ancho / 2) / cam.z);
          cam.y = clamp(pellizco.wy - (my - alto / 2) / cam.z, 0, D.H);
        } else {
          gira(mx - pellizco.mx);
          pellizco.mx = mx;
        }
        return;
      }
      if (drag && e.touches.length === 1) {
        e.preventDefault();
        const dx = e.touches[0].clientX - drag.x, dy = e.touches[0].clientY - drag.y;
        if (Math.hypot(e.touches[0].clientX - drag.inicioX, e.touches[0].clientY - drag.inicioY) > 4) drag.movio = true;
        if (globoF() > 0.5) gira(dx);
        else { cam.x = envuelveX(drag.cx - dx / cam.z); cam.y = clamp(drag.cy - dy / cam.z, 0, D.H); }
        drag.x = e.touches[0].clientX; drag.y = e.touches[0].clientY; drag.cx = cam.x; drag.cy = cam.y;
      }
    }, { passive: false });
    cv.addEventListener('touchend', e => {
      if (pellizco && e.touches.length < 2) {
        pellizco = null;
        if (e.touches.length === 1) drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, inicioX: e.touches[0].clientX, inicioY: e.touches[0].clientY, cx: cam.x, cy: cam.y, movio: true };
      }
      if (e.touches.length === 0) e.preventDefault();
      if (drag && e.touches.length === 0 && !drag.movio) {
        const t = e.changedTouches[0];
        MAPA.click({ clientX: t.clientX, clientY: t.clientY });
      }
      if (e.touches.length === 0) drag = null;
      toca();
    }, { passive: false });
    cv.addEventListener('click', e => {
      if (!ignorarClick) MAPA.click(e);
      ignorarClick = false;
    });
  };

  // Clic / toque: convierte pantalla → punto del mundo (o del globo) y busca la isla.
  MAPA.click = function (e) {
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const g = globoF();
    let wx, wy;
    if (g > 0.5) {
      const R = radioGlobo(g);
      selIsl = MAPA.islaEnGlobo(px, py, R, ancho / 2, alto / 2, rotLon);
      onSel && onSel(selIsl);
      return;
    } else {
      wx = px / cam.z + cam.x - ancho / (2 * cam.z);
      wy = py / cam.z + cam.y - alto / (2 * cam.z);
    }
    MAPA.clickEn(wx, wy);
  };

  MAPA.clickEn = function (wx, wy) {
    // VER no es CAMINAR: dos intenciones, dos herramientas. El tap sobre TU isla
    // abre tu carta (inspección, lugares) — caminar solo con el modo 🚶 armado.
    // Antes TODO tap te mandaba a caminar y ni siquiera podías abrir tu propia carta.
    const u = MAPA._sim && MAPA._sim.user;
    if (u && u.isl && cam.z >= DETALLE_Z && !MAPA._sim._fusionAtSea) {
      const propia = D.ISLA[u.isl];
      if (propia && dist(wx, wy, propia.x, propia.y) < propia.r * 1.15) {
        if (MAPA._modoCaminar) {
          MAPA._caminar = {
            x: clamp((wx - propia.x) / (propia.r * 0.7), -1, 1),
            y: clamp((wy - propia.y) / (propia.r * 0.5), -1, 1)
          };
          // UN SOLO PASO POR ARMAZO: caminar es una ORDEN, no un modo que queda
          // pegado — después de caminar, el mundo vuelve a «mirar» y el tap
          // siguiente abre tu carta. Así «quiero ver» es el estado de reposo.
          MAPA._modoCaminar = false;
          if (MAPA._btnCaminar) {
            MAPA._btnCaminar.innerHTML = GLIFO_CAMINAR + '<span>Caminar</span>';
            MAPA._btnCaminar.setAttribute('aria-pressed', 'false');
            MAPA._btnCaminar.classList.remove('armado');
          }
          return;
        }
        selIsl = propia; onSel && onSel(propia); // mirar: tu carta abre, tu pie no se mueve
        return;
      }
    }
    // islas (con envoltura horizontal)
    for (const i of D.ISLAS) {
      if (i.oculta) continue;
      for (const off of [0, -D.W, D.W]) {
        if (contieneIsla(i, wx, wy, off, cam.z < 1 ? 10 : 0)) { selIsl = i; onSel && onSel(i); return; }
      }
    }
    selIsl = null; onSel && onSel(null);
  };

  MAPA.centra = function (x, y) { cam.x = x; cam.y = y; };
  // Encuadre completo de una isla: calcula el zoom para que la isla DENTRO del
  // mapa entre entera en pantalla (con su playa, aldea y muelle).
  MAPA.enfocarIsla = function (i, opts) {
    if (!i || !ancho) return;
    MAPA._enfocada = i; // la isla encuadrada: el banner del modo inmersión la nombra
    // zMax opcional: el nacimiento aterriza CERCA pero bajo el umbral del cine (1.9),
    // para que el recién llegado vea el diorama Y el dock; la inmersión total queda
    // como decisión del jugador (lupa o pinza), no como sorpresa del arranque.
    const zMax = (opts && opts.zMax) || 7;
    const radioVisual = i.id === 'reverse' ? 100 : i.r;
    const z = clamp(Math.min(ancho / (radioVisual * 3.2), alto / (radioVisual * 3.6)), 1.35, zMax);
    vuelo = null;
    estela = null;
    cam.x = envuelveX(i.x);
    cam.y = clamp(i.y + 8, 0, D.H);
    cam.z = zT = z;
  };
  // ── Vuelo cinematográfico ──
  // Ruta más corta con envoltura horizontal (el mapa es un anillo: la Muralla se cruza por el
  // costurero), duración según distancia y "respiro orbital": los cruces largos elevan la cámara
  // hasta el globo y aterrizan en el destino. La estela dorada dibuja la ruta mientras vuela.
  function distX(d) { if (d > D.W / 2) d -= D.W; else if (d < -D.W / 2) d += D.W; return d; }
  function creaVuelo(x, y, z, dur) {
    const tz = clamp(z, Z_MIN, Z_MAX);
    const dx = distX(x - cam.x), dy = clamp(y, 0, D.H) - cam.y;
    const dNorm = clamp(Math.hypot(dx, dy) / (D.W * 0.8), 0, 1); // 0 = vecino, 1 = cruce del mundo
    const v = {
      t0: performance.now(),
      dur: Math.max(Math.max(1, dur), 700 + 1050 * dNorm),
      fx: cam.x, fy: cam.y, fz: cam.z,
      tx: cam.x + dx, ty: clamp(y, 0, D.H), tz,
      dip: dNorm * (cam.z + tz) / 2 // a cruce completo la cámara llega justo al globo (Z_MIN)
    };
    creaEstela(v);
    return v;
  }
  MAPA.volar = function (x, y, z, dur = 650) {
    vuelo = null;
    estela = null;
    cam.x = envuelveX(x);
    cam.y = clamp(y, 0, D.H);
    cam.z = zT = clamp(z, Z_MIN, Z_MAX);
  };
  MAPA.volando = function () { return Boolean(vuelo); };
  MAPA.avanzaVuelo = function (t) { avanzaVuelo(t); };
  // La lupa (rueda / pinza / arrastre) toma el control: el vuelo cede y su estela se desvanece.
  function cancelaVuelo() {
    if (!vuelo) return;
    if (estela && !estela.fin) estela.fin = performance.now();
    vuelo = null;
  }
  function avanzaVuelo(t) {
    if (!vuelo) return;
    const k = clamp((t - vuelo.t0) / vuelo.dur, 0, 1);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    cam.x = vuelo.fx + (vuelo.tx - vuelo.fx) * e;
    cam.y = vuelo.fy + (vuelo.ty - vuelo.fy) * e;
    cam.z = clamp(vuelo.fz + (vuelo.tz - vuelo.fz) * e - vuelo.dip * Math.sin(Math.PI * e), Z_MIN, Z_MAX);
    zT = cam.z; // el vuelo manda: el objetivo acompaña para que la lupa no pelee con él
    if (estela) estela.prog = e;
    if (k >= 1) {
      if (estela) estela.fin = t; // la ruta dorada se apaga sola tras el aterrizaje
      cam.x = ((cam.x % D.W) + D.W) % D.W;
      vuelo = null;
    }
  }
  // ── Estela del vuelo: la Gran Ruta se dibuja sola hacia el destino (curva + cometa dorado) ──
  let estela = null; // { pts, t0, prog, fin }
  function creaEstela(v) {
    const ax = cam.x, ay = cam.y, bx = v.tx, by = v.ty;
    const lift = Math.min(230, 55 + Math.abs(bx - ax) * 0.14);
    const cyy = Math.min(ay, by) - lift;
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const u = k / 28, iu = 1 - u;
      pts.push({ x: iu * iu * ax + 2 * iu * u * ((ax + bx) / 2) + u * u * bx, y: iu * iu * ay + 2 * iu * u * cyy + u * u * by });
    }
    estela = { pts, t0: v.t0, prog: 0, fin: 0 };
  }
  function pintaEstelaVuelo(t) {
    if (!estela) return;
    const alpha = estela.fin ? clamp(1 - (t - estela.fin) / 430, 0, 1) * 0.8 : 0.8;
    if (alpha <= 0) { estela = null; return; }
    const prog = estela.fin ? 1 : (estela.prog || 0);
    const n = Math.max(2, Math.round(estela.pts.length * prog));
    const inv = 1 / Math.max(0.35, cam.z);
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const off of [0, -D.W, D.W]) {
      ctx.save(); ctx.translate(off, 0);
      ctx.strokeStyle = 'rgba(244,193,26,0.9)'; ctx.lineWidth = 2.6 * inv;
      ctx.setLineDash([10 * inv, 9 * inv]); ctx.lineDashOffset = -t / 22;
      ctx.beginPath();
      for (let k = 0; k < n; k++) { const p = estela.pts[k]; if (k) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
      ctx.stroke();
      if (!estela.fin && n > 1) { // cometa: halo suave + núcleo brillante al frente de la ruta
        const p = estela.pts[n - 1];
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16 * inv);
        g.addColorStop(0, 'rgba(255,224,130,0.5)'); g.addColorStop(1, 'rgba(255,224,130,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 16 * inv, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.6 * inv, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.setLineDash([]);
  }
  // zoom(direction, cx, cy): mueve el OBJETIVO de zoom (la lupa); con foco opcional en el cursor
  MAPA.zoom = function (direction, cx, cy) {
    const z0 = zT;
    zT = clamp(zT * (direction > 0 ? 1.16 : 0.86), Z_MIN, Z_MAX);
    // la banda 0.42–0.48 (medio globo, medio mar) era el limbo que mareaba: ahora
    // el cruce es UNA DECISIÓN — del mar saltas AL globo completo, del globo sales
    // FRANCO al mar. Ningún punto de descanso en la zona de mezcla.
    if (z0 > UMBRAL_GLOBO && zT < 0.55) zT = Z_MIN;       // del mar: compromiso total con el globo
    else if (z0 <= UMBRAL_GLOBO && zT > 0.44) zT = 0.62;  // del globo: salida clara al mar
    else if (z0 <= UMBRAL_GLOBO) zT = Z_MIN;              // dentro del globo: sigue globo
    if (cx != null && globoFT(zT) < 0.5 && cv) {
      const r = cv.getBoundingClientRect();
      const mx = cx - r.left, my = cy - r.top;
      const wx = cam.x + (mx - ancho / 2) / z0, wy = cam.y + (my - alto / 2) / z0;
      cam.x = envuelveX(wx - (mx - ancho / 2) / zT);
      cam.y = clamp(wy - (my - alto / 2) / zT, 0, D.H);
    }
    cam.z = zT;
  };
  // mezcla globo evaluada sobre el objetivo (para decidir el anclaje antes de mover la cámara)
  function globoFT(z) { return clamp((UMBRAL_GLOBO - z) / (UMBRAL_GLOBO - Z_MIN), 0, 1); }
  // El zoom responde en el mismo gesto: sin interpolación que retrase el movimiento.
  function pasaZoom(t) {
    cam.z = zT;
    ultT = t;
  }

  // ── UN SOLO MAPA: la isla crece DENTRO del mapa (sin escenas-rectángulo).
  //    LOD_ZOOM queda como umbral del modo inmersión y del ritmo de animación. ──
  MAPA.LOD_ZOOM = 1.5;
  // Exposiciones para la capa de gráficos mejorados (GFX)
  MAPA.cam = cam;
  MAPA.nubes = nubes;
  MAPA.formaIslaPublica = formaIsla;
  MAPA.pintaIslaVista = pintaIslaVista;
  MAPA.selIslaPublica = () => selIsl;

  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

  // isla tipo blob pixel: polígono irregular fijo por semilla del nombre
  function formaIsla(i) {
    if (i._pts) return i._pts;
    let h = 0;
    for (const ch of i.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pts = [], n = 9;
    for (let k = 0; k < n; k++) {
      h = (h * 1103515245 + 12345) >>> 0;
      const ang = (k / n) * Math.PI * 2;
      const rr = i.r * (0.72 + ((h >>> 16) % 100) / 100 * 0.5);
      pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr * 0.82]);
    }
    i._pts = pts; return pts;
  }

  // ── Vista media de la isla: bajío claro, espuma, arena, tierra con parches,
  //    árboles en anillo exterior y casas interiores — nada apilado ni confeti ──
  function pintaIslaVista(i, ox, t) {
    const T = D.TEMAS[i.tema] || D.TEMAS.verde;
    const pts = formaIsla(i);
    const cx = i.x + ox, cy = i.y, r = i.r;
    // bajío: halo de agua MÁS CLARO que el mar (nunca oscuro), con borde suave
    const baj = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.62);
    baj.addColorStop(0, 'rgba(168,216,238,0.55)');
    baj.addColorStop(0.7, 'rgba(150,205,232,0.30)');
    baj.addColorStop(1, 'rgba(150,205,232,0)');
    ctx.fillStyle = baj;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.62, r * 1.3, 0, 0, 7); ctx.fill();
    // espuma: aro blanco irregular que respira con las olas
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.6;
    const pulso = 1 + Math.sin(t / 1100 + i.x * 0.3) * 0.02;
    ctx.beginPath();
    pts.forEach(([dx, dy], k) => {
      const X = cx + dx * 1.18 * pulso, Y = cy + dy * 1.18 * pulso;
      if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    ctx.closePath(); ctx.stroke();
    ctx.restore();
    // arena
    const camino = () => {
      ctx.beginPath();
      pts.forEach(([dx, dy], k) => {
        const X = cx + dx, Y = cy + dy;
        if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      });
      ctx.closePath();
    };
    camino();
    ctx.fillStyle = rgb(T.sand); ctx.fill();
    ctx.strokeStyle = 'rgba(120,96,54,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    // tierra (blob interior) con parches de segundo tono recortados dentro
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(0.78, 0.72); ctx.translate(-cx, -cy);
    camino();
    ctx.fillStyle = rgb(T.land); ctx.fill();
    ctx.save(); ctx.clip();
    for (let q = 0; q < 5; q++) {
      const a = q * 1.257 + i.r * 0.13, rr = r * (0.18 + ruido(q * 7.7 + i.r) * 0.34);
      ctx.fillStyle = 'rgba(' + T.land2.join(',') + ',0.8)';
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r * 0.3, r * 0.24, a, 0, 7); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    // ── decoración determinista sin superposiciones: casas al centro, árboles al anillo ──
    let h = 7;
    for (const ch of i.id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    const nCasas = 1 + (h % 3) + (i.r > 30 ? 1 : 0);
    const casas = [];
    for (let k = 0; k < nCasas; k++) {
      h = (h * 1103515245 + 12345) >>> 0;
      const a = (k / nCasas) * 6.2832 + ((h >>> 8) % 100) / 100 * 0.9;
      const rr = r * 0.3 * (0.5 + ((h >>> 16) % 100) / 100);
      casas.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.7, s: 0.8 + ((h >>> 20) % 100) / 250, roof: T.roof[k % T.roof.length] });
    }
    for (const c2 of casas) {
      const s = c2.s;
      ctx.fillStyle = 'rgba(20,34,52,0.28)';
      ctx.fillRect(c2.x - 7 * s, c2.y + 2 * s, 16 * s, 3.5 * s);
      ctx.fillStyle = rgb(T.wall);
      ctx.fillRect(c2.x - 7 * s, c2.y - 7 * s, 14 * s, 9 * s);
      ctx.fillStyle = rgb(c2.roof);
      ctx.fillRect(c2.x - 9 * s, c2.y - 11 * s, 18 * s, 5 * s);
      ctx.fillRect(c2.x - 5 * s, c2.y - 13 * s, 10 * s, 2.5 * s);
      ctx.fillStyle = 'rgba(30,20,12,0.55)';
      ctx.fillRect(c2.x - 2 * s, c2.y - 1 * s, 4 * s, 4 * s);
      ctx.strokeStyle = 'rgba(35,25,15,0.45)'; ctx.lineWidth = 0.8;
      ctx.strokeRect(c2.x - 9 * s, c2.y - 13 * s, 18 * s, 14 * s);
    }
    const nArboles = Math.round(4 + (T.trees || 0.3) * 9);
    for (let k = 0; k < nArboles; k++) {
      const a = (k / nArboles) * 6.2832 + i.r * 0.07 + (ruido(k * 13.3 + i.r) - 0.5) * 0.42;
      const rr = r * (0.58 + ruido(k * 3.9 + i.x) * 0.22);
      const px2 = cx + Math.cos(a) * rr, py2 = cy + Math.sin(a) * rr * 0.78;
      ctx.fillStyle = 'rgba(20,34,52,0.22)';
      ctx.beginPath(); ctx.ellipse(px2, py2 + 1.5, 4.5, 2, 0, 0, 7); ctx.fill();
      if (T.palms) { // palmera: trono curvado y penachos
        ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(px2, py2); ctx.quadraticCurveTo(px2 + 1.5, py2 - 5, px2 + 2.5, py2 - 9); ctx.stroke();
        ctx.strokeStyle = rgb(T.tree); ctx.lineWidth = 1.7;
        for (const fr of [-1, 0, 1]) {
          ctx.beginPath(); ctx.moveTo(px2 + 2.5, py2 - 9);
          ctx.quadraticCurveTo(px2 + 2.5 + fr * 5, py2 - 12, px2 + 2.5 + fr * 7, py2 - 8); ctx.stroke();
        }
      } else { // pinito: copa en dos pisos con luz
        ctx.fillStyle = '#5b3f28';
        ctx.fillRect(px2 - 1, py2 - 4, 2, 5);
        ctx.fillStyle = rgb(T.tree);
        ctx.beginPath(); ctx.moveTo(px2 - 4.5, py2 - 3); ctx.lineTo(px2, py2 - 12); ctx.lineTo(px2 + 4.5, py2 - 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.moveTo(px2 - 2.4, py2 - 5); ctx.lineTo(px2, py2 - 11); ctx.lineTo(px2 + 1.6, py2 - 5); ctx.closePath(); ctx.fill();
      }
    }
    // muelle en islas grandes: tablones hacia el mar con un bote
    if (i.r > 26) {
      const mx = cx, my = cy + r * 0.72, saliente = r * 0.62;
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(mx - 4, my, 8, saliente);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let q = 1; q < 4; q++) ctx.fillRect(mx - 4, my + q * saliente / 4, 8, 1.4);
      ctx.fillStyle = '#614536';
      ctx.fillRect(mx + r * 0.18, my + saliente + 2, 14, 6);
      ctx.fillStyle = '#e6dec4';
      ctx.fillRect(mx + r * 0.18 + 5, my + saliente - 6, 1.6, 7);
    }
    // banderines institucionales (base, tribunal, cruce) — sobre la casa central
    if (i.base) {
      ctx.fillStyle = '#5b3f28'; ctx.fillRect(cx + 4, cy - r * 0.5 - 12, 2, 12);
      ctx.fillStyle = '#2b6cb0'; ctx.fillRect(cx + 6, cy - r * 0.5 - 12, 9, 6);
    }
    if (i.tribunal) {
      ctx.fillStyle = '#5b3f28'; ctx.fillRect(cx - 9, cy - r * 0.5 - 12, 2, 12);
      ctx.fillStyle = '#d69e2e'; ctx.beginPath(); ctx.arc(cx - 8, cy - r * 0.5 - 13, 4.5, 0, 7); ctx.fill();
    }
    if (i.cruce || i.entrada) {
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(cx, cy - r * 0.5 - 10, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#b03a3a'; ctx.fillRect(cx - 1.2, cy - r * 0.5 - 14, 2.4, 8);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  UN SOLO MAPA — islas pixel-art detalladas que crecen DENTRO del mapa.
  //  Al acercar el zoom la isla NO se sustituye por una escena aparte:
  //  revela playa, terreno con textura, relieve, aldea temática y muelle,
  //  todo pre-renderizado una vez por isla (sprite cacheado, LRU) y escalado
  //  sin suavizado: píxeles nítidos con la misma estética del globo.
  // ═══════════════════════════════════════════════════════════════════════
  const DETALLE_Z = 1.12;
  MAPA.usaDetalle = function () { return cam.z >= DETALLE_Z; };

  function hIsla(i, k) { // hash determinista isla+slot: el mismo arte cada frame
    let h = 7;
    for (const ch of i.id + '#' + k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const rIsla = (i, k) => (hIsla(i, k) % 1000) / 1000;
  const ES_MOVIL = (typeof screen !== 'undefined' && Math.min(screen.width || 0, screen.height || 0) < 820) || (typeof navigator !== 'undefined' && /Mobi|Android/i.test(navigator.userAgent || ''));
  const SPR_S = ES_MOVIL ? 5 : 6;
  // px del sprite por unidad de mundo. Con las islas grandes 8px eran ~18MB por isla
  // (×16 en caché ≈ 280MB: la GPU del teléfono se ahogaba). 5-6 mantiene el pixel art nítido.

  // ── EL LAYOUT canónico de cada isla: UNA lista determinista de casas, árboles
  //    y adornos compartida por TODO el arte. El zoom ya no cambia de artista:
  //    la misma aldea gana resolución. La noche enciende ESTAS ventanas. ──
  function layoutIsla(i) {
    if (i._lay) return i._lay;
    const T = D.TEMAS[i.tema] || D.TEMAS.verde;
    const tema = i.tema || 'verde';
    const r = i.r;
    const baseCasas = { ciudad: 6, puerto: 4, fortaleza: 3, prision: 0, japon: 5, dulce: 4, gobierno: 5 }[tema] ?? (3 + Math.floor(rIsla(i, 7) * 4));
    const dens = Math.max(1, Math.min(1.6, r / 27)); // islas más grandes: más pueblo, misma proporción
    const nCasas = tema === 'prision' ? 0
      : Math.min(Math.max(2, Math.round(baseCasas * dens * 0.62)), Math.max(4, Math.floor(r * 0.17)));
    const casas = [];
    for (let q = 0; q < nCasas; q++) {
      const a = (q + (rIsla(i, 100 + q) - 0.5) * 0.2) / nCasas * 6.2832 + rIsla(i, 99) * 6.2832;
      const rr = r * (0.48 + rIsla(i, 130 + q) * 0.06);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.7 + 2, s = 0.72 + rIsla(i, 160 + q) * 0.18;
      casas.push({ x, y, wy: y - 4.4 * s, s, roof: T.roof[q % T.roof.length] });
    }
    const barrios = {
      arabasta: [[-0.60, -0.18], [0.60, -0.18], [-0.67, 0.17], [0.67, 0.17], [-0.25, 0.55], [0.25, 0.55]],
      drum: [[-0.62, -0.02], [0.62, -0.02], [-0.32, 0.48], [0.32, 0.48]]
    }[i.id];
    if (barrios) {
      casas.length = 0;
      for (const [q, [x, y]] of barrios.entries()) {
        const s = 0.72 + rIsla(i, 160 + q) * 0.12;
        casas.push({ x: x * r, y: y * r, wy: y * r - 4.4 * s, s, roof: T.roof[q % T.roof.length] });
      }
    }
    casas.sort((a, b) => a.y - b.y);
    const nArb = tema === 'prision' ? 0 : Math.round((1 + (T.trees ?? 0.3) * 8) * Math.max(1, Math.min(1.35, r / 27)));
    const arboles = [];
    for (let q = 0; q < nArb; q++) {
      const s = 0.8 + rIsla(i, 260 + q) * 0.5;
      for (let intento = 0; intento < 36; intento++) {
        const a = (q / nArb) * 6.2832 + (rIsla(i, 200 + q) - 0.5) * 0.5 + intento * 2.4;
        const rr = r * (0.5 + ((rIsla(i, 230 + q) + intento * 0.173) % 1) * 0.3);
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.76;
        const anchoArbol = (T.palms || tema === 'jungla' ? 12 : 7) * s;
        const altoArbol = (tema === 'jungla' ? 23 : 18) * s;
        const tapaCasa = y >= 0 && casas.some(c =>
          x + anchoArbol > c.x - 7.4 * c.s && x - anchoArbol < c.x + 7.4 * c.s &&
          y + 2 * s > c.y - 12.2 * c.s && y - altoArbol < c.y + 2.6 * c.s);
        const tapaCastillo = i.id === 'drum' &&
          x + anchoArbol > -r * 0.14 && x - anchoArbol < r * 0.14 &&
          y + 2 * s > -r * 1.16 && y - altoArbol < -r * 0.56;
        const apilado = arboles.some(a => Math.hypot(a.x - x, a.y - y) < 4);
        if (!tapaCasa && !tapaCastillo && !apilado) { arboles.push({ x, y, s }); break; }
      }
    }
    // adornos de interior: arbustos, matas, rocas y flores (la vida de cerca)
    const adornos = [];
    const nAd = 3 + Math.floor(rIsla(i, 9) * 2);
    for (let q = 0; q < nAd; q++) {
      const a = rIsla(i, 400 + q) * 6.2832;
      const rr = r * (0.2 + rIsla(i, 430 + q) * 0.52);
      adornos.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.66, t: rIsla(i, 460 + q) });
    }
    if (i.id === 'water7') {
      casas.length = 0;
      for (const [q, [x, y]] of [[-0.44, -0.18], [0.44, -0.18], [-0.62, 0.08], [0.62, 0.08], [-0.38, 0.31], [0.38, 0.31]].entries()) {
        const s = 0.8;
        casas.push({ x: x * r, y: y * r, wy: y * r - 4.4 * s, s, roof: T.roof[q % T.roof.length] });
      }
      arboles.length = 0;
      adornos.length = 0;
    }
    if (i.id === 'marineford') {
      casas.length = 0;
      for (const [q, [x, y]] of [[-0.49, 0.39], [0.49, 0.39], [-0.34, 0.53], [0.34, 0.53]].entries()) {
        const s = 0.7 + rIsla(i, 720 + q) * 0.1;
        casas.push({ x: x * r, y: y * r, wy: y * r - 4.4 * s, s, roof: T.roof[q % T.roof.length] });
      }
      arboles.length = 0;
      adornos.length = 0;
    }
    if (['fishman', 'skypiea', 'geoise', 'zou'].includes(i.id)) {
      casas.length = 0;
      arboles.length = 0;
      adornos.length = 0;
    }
    i._lay = { casas, arboles, adornos };
    return i._lay;
  }

  // Chaikin ×2: la MISMA silueta de formaIsla con costa orgánica (continuidad al hacer zoom)
  function suaviza(pts, iter) {
    let out = pts;
    for (let n = 0; n < iter; n++) {
      const nx = [];
      for (let k = 0; k < out.length; k++) {
        const a = out[k], b = out[(k + 1) % out.length];
        nx.push([a[0] * 0.72 + b[0] * 0.28, a[1] * 0.72 + b[1] * 0.28]);
        nx.push([a[0] * 0.28 + b[0] * 0.72, a[1] * 0.28 + b[1] * 0.72]);
      }
      out = nx;
    }
    return out;
  }

  const cacheSprites = new Map();
  // día/noche: DOS caches coexistentes (d: / n: prefijo en la clave). El dataset
  // de <body> lo escriben DOS módulos (hud.js con el reloj real y mundo/ui.js con
  // la atmósfera del sim) y puede alternar entre frames: vaciar la caché en cada
  // cambio re-cocinaba TODAS las islas visibles cada frame (medido: 193ms/frame).
  // Con claves separadas el parpadeo es gratis y el pueblo se enciende y apaga solo.
  const esNoche = () => document.body?.dataset.atmosphere === 'night';
  function spriteDetalle(i) {
    const clave = (esNoche() ? 'n:' : 'd:') + i.id;
    const hit = cacheSprites.get(clave);
    if (hit) { cacheSprites.delete(clave); cacheSprites.set(clave, hit); return hit; }
    const noche = esNoche(); // las ventanas del pueblo se encienden de noche dentro del sprite
    const T = D.TEMAS[i.tema] || D.TEMAS.verde;
    const r = i.r, tema = i.tema || 'verde';
    const R = Math.ceil(r * 1.9 + 54);
    const c = document.createElement('canvas');
    c.width = c.height = R * 2 * SPR_S;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.filter = 'saturate(.68) contrast(1.04)';
    g.scale(SPR_S, SPR_S);
    g.translate(R, R);
    const tono = (col) => col.map((v, k) => Math.round(v * 0.88 + [39, 54, 57][k] * 0.12));
    const rgb2 = (col) => typeof col === 'string' ? col : 'rgb(' + tono(col).join(',') + ')';
    const tierra2 = tono(T.land2).join(',');
    const el = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    const rc = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const pts = suaviza(formaIsla(i), 2);
    const poly = (esc, col, stroke, lw) => {
      g.beginPath();
      pts.forEach(([dx, dy], k) => { const X = dx * esc, Y = dy * esc; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); });
      g.closePath();
      if (col) { g.fillStyle = col; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
    };
    const clipLand = () => { g.save(); g.beginPath(); pts.forEach(([dx, dy], k) => { const X = dx * 0.90, Y = dy * 0.90; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.clip(); };

    // Bajío translúcido y borde de roca: la costa tiene volumen sin aros concéntricos.
    poly(1.16, 'rgba(97,168,158,0.14)');
    g.save();
    g.translate(0, r * 0.08);
    poly(1.01, rgb2(T.sand.map(c => Math.round(c * 0.68))));
    g.restore();
    poly(1.04, rgb2(T.sand), 'rgba(222,229,205,0.38)', 0.7);
    poly(0.92, 'rgba(171,133,81,0.30)');
    poly(0.90, rgb2(T.land));
    // textura dither del terreno: grano determinista en dos tonos
    clipLand();
    for (let yy = -r * 0.9; yy < r * 0.9; yy += 2.8) {
      for (let xx = -r * 0.9; xx < r * 0.9; xx += 2.8) {
        const n = rIsla(i, Math.floor(xx * 3.7 + yy * 91) % 9973);
        if (n > 0.8) rc(xx, yy, 1.5, 1.5, 'rgba(' + tierra2 + ',0.48)');
        else if (n < 0.08) rc(xx, yy, 1.5, 1.5, 'rgba(255,255,255,0.07)');
      }
    }
    for (let q = 0; q < 3; q++) {
      const a = rIsla(i, 40 + q) * 6.2832, rr = r * (0.16 + rIsla(i, 60 + q) * 0.3);
      el(Math.cos(a) * rr, Math.sin(a) * rr * 0.72, r * 0.26, r * 0.18, 'rgba(' + tierra2 + ',0.45)');
    }
    // luz solar del noroeste: el terreno brilla hacia el sol, se apaga al sureste
    const sol = g.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.15, 0, 0, r * 1.35);
    sol.addColorStop(0, 'rgba(255,246,214,0.12)');
    sol.addColorStop(0.55, 'rgba(255,255,255,0)');
    sol.addColorStop(1, 'rgba(8,20,40,0.16)');
    g.fillStyle = sol; g.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
    g.restore();

    if (i.id === 'water7') {
      // Ciudad de piedra escalonada, con el canal conectado al puerto.
      el(0, r * 0.12, r * 0.79, r * 0.55, '#4b4d4d');
      el(0, r * 0.06, r * 0.78, r * 0.53, '#b8a78d');
      el(0, -r * 0.05, r * 0.63, r * 0.40, '#766f65');
      el(0, -r * 0.09, r * 0.61, r * 0.38, '#c7baa0');
      g.strokeStyle = '#345b65'; g.lineWidth = r * 0.13;
      g.beginPath(); g.ellipse(0, r * 0.1, r * 0.61, r * 0.38, 0, 0, 7); g.stroke();
      g.strokeStyle = '#548995'; g.lineWidth = r * 0.075; g.stroke();
      const canalMar = (color) => {
        const grad = g.createLinearGradient(0, r * 0.42, 0, r * 0.92);
        grad.addColorStop(0, color); grad.addColorStop(0.65, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        return grad;
      };
      g.strokeStyle = canalMar('#345b65'); g.lineWidth = r * 0.16;
      g.beginPath(); g.moveTo(0, r * 0.42); g.lineTo(0, r * 0.92); g.stroke();
      g.strokeStyle = canalMar('#548995'); g.lineWidth = r * 0.1; g.stroke();
      rc(-r * 0.12, r * 0.5, r * 0.24, r * 0.06, '#ded1b4');
      rc(-r * 0.12, r * 0.545, r * 0.24, r * 0.025, '#74685b');
    }

    // ── vegetación en el anillo exterior (determinista, con sombra) ──
    const palmeraP = (x, y, s) => {
      el(x + 1, y + 1, 5 * s, 2 * s, 'rgba(6,26,48,0.25)');
      for (let k = 0; k < 6; k++) rc(x + k * 0.9 * s - 1, y - k * 2.1 * s, 1.8 * s, 2.4 * s, '#8a5a33');
      const tx = x + 4.5 * s, ty = y - 12 * s;
      rc(tx - 7 * s, ty - 1 * s, 15 * s, 2.6 * s, rgb2(T.tree));
      rc(tx - 4 * s, ty - 3.4 * s, 11 * s, 2.6 * s, rgb2(T.tree));
      rc(tx + 3 * s, ty + 1 * s, 8 * s, 2.4 * s, rgb2(T.tree));
      rc(tx - 9 * s, ty + 1.2 * s, 8 * s, 2.2 * s, rgb2(T.tree));
      rc(tx - 2 * s, ty - 2 * s, 6 * s, 1.6 * s, 'rgba(255,255,255,0.18)');
      el(tx - 1, ty + 2, 1 * s, 1 * s, '#6b4a2f'); el(tx + 1.5, ty + 2.6, 1 * s, 1 * s, '#6b4a2f');
    };
    const pinoP = (x, y, s, nieve) => {
      el(x + 1, y + 1, 4 * s, 1.8 * s, 'rgba(6,26,48,0.25)');
      rc(x - 0.8 * s, y - 3 * s, 1.6 * s, 4 * s, '#5b3f28');
      const tri = (x0, y0, w0, h0, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x0 - w0, y0); g.lineTo(x0, y0 - h0); g.lineTo(x0 + w0, y0); g.closePath(); g.fill(); };
      tri(x, y - 3 * s, 5 * s, 8 * s, rgb2(T.tree));
      tri(x, y - 8 * s, 4 * s, 7 * s, rgb2(T.tree));
      tri(x, y - 12 * s, 2.6 * s, 5 * s, rgb2(T.tree));
      if (nieve) { tri(x, y - 12 * s, 2.4 * s, 4 * s, 'rgba(238,248,255,0.9)'); rc(x - 3 * s, y - 6 * s, 6 * s, 1.2 * s, 'rgba(238,248,255,0.75)'); }
    };
    const frondosoP = (x, y, s, flor) => {
      el(x + 1, y + 1, 5 * s, 2 * s, 'rgba(6,26,48,0.22)');
      rc(x - 1.2 * s, y - 7 * s, 2.4 * s, 7 * s, '#70503a');
      const base = flor ? '#b76579' : rgb2(T.tree);
      el(x, y - 8 * s, 5.3 * s, 3.8 * s, base);
      el(x - 2.4 * s, y - 9.5 * s, 3.6 * s, 3 * s, base);
      el(x + 2.5 * s, y - 9.2 * s, 3.6 * s, 3 * s, base);
      el(x - 1.2 * s, y - 10.6 * s, 3.4 * s, 2.5 * s, flor ? '#edb4b9' : 'rgba(190,230,160,0.32)');
    };
    const cactusP = (x, y, s) => {
      el(x + 1, y + 1, 3.6 * s, 1.6 * s, 'rgba(6,26,48,0.25)');
      rc(x - 1 * s, y - 8 * s, 2 * s, 8 * s, '#3f8f4f');
      rc(x - 3.4 * s, y - 6 * s, 2.4 * s, 1.6 * s, '#3f8f4f'); rc(x - 3.4 * s, y - 8 * s, 1.4 * s, 3 * s, '#3f8f4f');
      rc(x + 1.6 * s, y - 5 * s, 2.4 * s, 1.6 * s, '#3f8f4f'); rc(x + 3 * s, y - 7.4 * s, 1.4 * s, 3.4 * s, '#3f8f4f');
    };
    const chimeneas = [];
    const casaP = (x, y, s, roof) => {
      rc(x - 6.6 * s, y + 1.8 * s, 14 * s, 2.6 * s, 'rgba(6,26,48,0.28)');
      rc(x - 5.6 * s, y - 5.6 * s, 11.2 * s, 7 * s, rgb2(T.wall));
      rc(x - 5.6 * s, y - 5.6 * s, 11.2 * s, 1.1 * s, 'rgba(255,255,255,0.2)'); // luz del norte en la fachada
      rc(x + 3.4 * s, y - 4.6 * s, 2.2 * s, 6 * s, 'rgba(0,0,0,0.1)'); // sombra del este
      g.strokeStyle = 'rgba(30,22,12,0.5)'; g.lineWidth = 0.5; g.strokeRect(x - 5.6 * s, y - 5.6 * s, 11.2 * s, 7 * s);
      rc(x - 7.4 * s, y - 9 * s, 14.8 * s, 3.6 * s, rgb2(roof));
      rc(x - 7.4 * s, y - 9 * s, 14.8 * s, 1.1 * s, 'rgba(255,255,255,0.25)'); // cumbrera iluminada
      rc(x - 7.4 * s, y - 5.8 * s, 14.8 * s, 0.7 * s, 'rgba(0,0,0,0.18)'); // alero en sombra
      rc(x - 1.7 * s, y - 2.4 * s, 3.4 * s, 4.6 * s, 'rgba(60,42,26,0.85)'); // puerta
      // ventanas: de día vidrio neutro; de noche se encienden — halo cálido,
      // la del fondo del mar también, y un charco de luz en el suelo
      if (noche) {
        rc(x - 5.1 * s, y - 4.4 * s, 3.2 * s, 3.2 * s, 'rgba(255,214,120,0.26)');
        rc(x - 4.6 * s, y - 3.9 * s, 2.2 * s, 2.2 * s, 'rgba(255,226,140,0.98)');
        rc(x + 2.4 * s, y - 3.9 * s, 2.2 * s, 2.2 * s, 'rgba(255,214,120,0.9)');
        el(x - 3.2 * s, y + 2.8 * s, 7.4 * s, 2.6 * s, 'rgba(255,214,120,0.13)');
        g.strokeStyle = 'rgba(30,22,12,0.35)'; g.lineWidth = 0.4;
        g.strokeRect(x - 4.6 * s, y - 3.9 * s, 2.2 * s, 2.2 * s);
        g.strokeRect(x + 2.4 * s, y - 3.9 * s, 2.2 * s, 2.2 * s);
      } else {
        rc(x - 4.6 * s, y - 3.9 * s, 2.2 * s, 2.2 * s, 'rgba(196,218,230,0.72)');
        rc(x + 2.4 * s, y - 3.9 * s, 2.2 * s, 2.2 * s, 'rgba(120,150,180,0.6)');
        g.strokeStyle = 'rgba(30,22,12,0.55)'; g.lineWidth = 0.4;
        g.strokeRect(x - 4.6 * s, y - 3.9 * s, 2.2 * s, 2.2 * s);
        g.strokeRect(x + 2.4 * s, y - 3.9 * s, 2.2 * s, 2.2 * s);
      }
      g.strokeRect(x + 2.4 * s, y - 3.9 * s, 2.2 * s, 2.2 * s);
      if (rIsla(i, 700 + Math.round(x * 7 + y * 13)) > 0.62) { // alguna casa echa humo
        rc(x + 4 * s, y - 11.6 * s, 2.2 * s, 3.4 * s, '#8a6d5a');
        rc(x + 4.4 * s, y - 12.2 * s, 1.4 * s, 0.8 * s, 'rgba(255,255,255,0.2)');
      }
    };
    // ── relieve: montañas con cara en luz y en sombra (por tema) ──
    const tri = (x0, y0, w0, h0, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x0 - w0, y0); g.lineTo(x0, y0 - h0); g.lineTo(x0 + w0, y0); g.closePath(); g.fill(); };
    const nieveTema = tema === 'nieve' || tema === 'blanco';
    const nMont = { rocosa: 2, japon: 1, oscuro: 1, nieve: 1, blanco: 1, jungla: 1 }[tema] || 0;
    for (let q = 0; q < nMont; q++) {
      const mx = (rIsla(i, 70 + q) - 0.5) * r * 0.9, my = (rIsla(i, 80 + q) - 0.3) * r * 0.5;
      const mw = r * (0.5 + rIsla(i, 90 + q) * 0.3), mh = mw * (0.72 + rIsla(i, 95 + q) * 0.4);
      el(mx + mw * 0.15, my + 1.6, mw * 0.85, mw * 0.2, 'rgba(6,26,48,0.18)'); // asiento en el terreno
      g.fillStyle = '#59645f';
      g.beginPath(); g.moveTo(mx - mw, my); g.lineTo(mx - mw * 0.45, my - mh * 0.65);
      g.lineTo(mx - mw * 0.2, my - mh * 0.7); g.lineTo(mx, my - mh);
      g.lineTo(mx + mw * 0.22, my - mh * 0.68); g.lineTo(mx + mw * 0.48, my - mh * 0.54);
      g.lineTo(mx + mw, my); g.closePath(); g.fill();
      g.fillStyle = 'rgba(34,40,43,0.3)';
      g.beginPath(); g.moveTo(mx, my - mh); g.lineTo(mx + mw * 0.22, my - mh * 0.68);
      g.lineTo(mx + mw, my); g.lineTo(mx + mw * 0.12, my); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(215,212,190,0.25)'; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(mx, my - mh); g.lineTo(mx - mw * 0.16, my - mh * 0.53);
      g.lineTo(mx - mw * 0.34, my - mh * 0.28); g.stroke();
      if (nieveTema) tri(mx, my - mh * 0.78, mw * 0.3, mh * 0.3, 'rgba(240,248,255,0.92)');
    }
    if (tema === 'desierto') {
      el(-r * 0.4, r * 0.28, r * 0.5, r * 0.14, '#e8c98a');
      el(r * 0.3, r * 0.42, r * 0.44, r * 0.12, '#dfbe7e');
    }

    const pintaHitoFondo = () => {
      if (i.id === 'arabasta') {
        el(0, r * 0.3 + 2, r * 0.4, r * 0.12, 'rgba(6,26,48,0.22)');
        rc(-r * 0.34, -r * 0.16, r * 0.68, r * 0.42, '#e8d9b8');
        rc(-r * 0.34, -r * 0.16, r * 0.68, r * 0.09, 'rgba(255,255,255,0.22)');
        rc(-r * 0.34, r * 0.18, r * 0.68, r * 0.09, 'rgba(0,0,0,0.12)');
        for (const tx of [-r * 0.34, r * 0.16]) { rc(tx, -r * 0.5, r * 0.18, r * 0.38, '#dccdaa'); el(tx + r * 0.09, -r * 0.5, r * 0.09, r * 0.09, '#c9a227'); }
        rc(-r * 0.12, -r * 0.66, r * 0.24, r * 0.5, '#e8d9b8');
        g.fillStyle = '#d4af37'; g.beginPath(); g.arc(0, -r * 0.66, r * 0.16, Math.PI, 0); g.closePath(); g.fill();
        el(-r * 0.05, -r * 0.72, r * 0.06, r * 0.05, 'rgba(255,246,214,0.55)');
        el(0, r * 0.3, r * 0.06, r * 0.05, '#4a90c2');
      }
      if (i.id === 'drum') {
        // La montaña queda detrás del pueblo, no sobre las casas y los pinos.
        const base = r * 0.13;
        g.fillStyle = '#667682';
        g.beginPath(); g.moveTo(-r * 0.68, base); g.lineTo(-r * 0.46, -r * 0.25);
        g.lineTo(-r * 0.35, -r * 0.30); g.lineTo(-r * 0.16, -r * 0.62);
        g.lineTo(-r * 0.06, -r * 0.58); g.lineTo(0, -r * 0.78);
        g.lineTo(r * 0.19, -r * 0.46); g.lineTo(r * 0.32, -r * 0.42);
        g.lineTo(r * 0.67, base); g.closePath(); g.fill();
        g.fillStyle = '#526371';
        g.beginPath(); g.moveTo(0, -r * 0.78); g.lineTo(r * 0.19, -r * 0.46);
        g.lineTo(r * 0.32, -r * 0.42); g.lineTo(r * 0.67, base);
        g.lineTo(r * 0.04, base); g.closePath(); g.fill();
        g.fillStyle = '#d8e5e8';
        g.beginPath(); g.moveTo(-r * 0.16, -r * 0.62); g.lineTo(-r * 0.06, -r * 0.58);
        g.lineTo(0, -r * 0.78); g.lineTo(r * 0.12, -r * 0.56);
        g.lineTo(r * 0.04, -r * 0.61); g.lineTo(-r * 0.02, -r * 0.55); g.closePath(); g.fill();
        const dy = -r * 0.58;
        rc(-r * 0.11, dy - r * 0.22, r * 0.22, r * 0.24, '#e8e4d4');
        for (const tx of [-r * 0.13, r * 0.04]) { rc(tx, dy - r * 0.34, r * 0.09, r * 0.36, '#e8e4d4'); tri(tx + r * 0.045, dy - r * 0.34, r * 0.07, r * 0.12, '#4a6fa5'); }
        tri(0, dy - r * 0.34, r * 0.12, r * 0.14, '#4a6fa5');
        rc(0, dy - r * 0.58, 1.2, r * 0.14, '#5b3f28'); el(0.6, dy - r * 0.6, 2.2, 1.6, '#e8a0c0');
      }
    };

    // ── aldea temática: el LAYOUT compartido — las mismas casas a todo zoom ──
    const lay = layoutIsla(i);
    const pintaArbol = (a2) => {
      const px = a2.x, py = a2.y, s = a2.s;
      if (T.palms || tema === 'jungla') palmeraP(px, py, tema === 'jungla' ? s * 1.3 : s);
      else if (tema === 'desierto') cactusP(px, py, s);
      else if (tema === 'oscuro') { rc(px - 0.7, py - 5 * s, 1.4, 5 * s, '#3c3440'); rc(px - 3 * s, py - 7 * s, 2.6 * s, 1.2, '#3c3440'); rc(px + 0.6, py - 9 * s, 1.2, 2.8 * s, '#3c3440'); }
      else if (nieveTema || tema === 'rocosa' || tema === 'blanco') pinoP(px, py, s, nieveTema);
      else frondosoP(px, py, s, tema === 'japon');
    };
    for (const a of lay.arboles) if (a.y < 0) pintaArbol(a);
    // Un sendero tenue basta para dar escala; se evita el patrón radial repetido.
    clipLand();
    const camino = (x0, y0, x1, y1, w) => {
      g.strokeStyle = 'rgba(146,112,66,0.55)'; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.18, (y0 + y1) / 2 - (x1 - x0) * 0.18, x1, y1);
      g.stroke();
    };
    const plazaY = r * (i.id === 'arabasta' ? 0.43 : i.id === 'drum' ? 0.27 : 0.04);
    const nexoY = i.id === 'arabasta' || i.id === 'drum' ? plazaY : r * 0.1;
    if (i.id !== 'water7' && lay.casas.length) camino(0, r * 0.78, lay.casas[0].x, lay.casas[0].y, 1.05);
    g.restore();
    pintaHitoFondo();
    for (const c of lay.casas) casaP(c.x, c.y, c.s, c.roof);
    if (i.id === 'water7') {
      // La fuente alta domina los barrios; el cobertizo es el astillero existente.
      el(0, -r * 0.32, r * 0.23, r * 0.13, '#365d69');
      el(0, -r * 0.36, r * 0.19, r * 0.09, '#78b7bd');
      rc(-r * 0.1, -r * 0.87, r * 0.2, r * 0.52, '#d8cbb1');
      rc(r * 0.035, -r * 0.87, r * 0.065, r * 0.52, '#9d927f');
      rc(-r * 0.13, -r * 0.89, r * 0.26, r * 0.06, '#675d56');
      rc(-r * 0.06, -r * 0.96, r * 0.12, r * 0.08, '#d8cbb1');
      tri(0, -r * 0.96, r * 0.09, r * 0.1, '#596d78');
      rc(-r * 0.025, -r * 0.83, r * 0.05, r * 0.32, '#609ea9');
      el(0, -r * 0.35, r * 0.1, r * 0.05, '#b7e0dd');
      rc(-r * 0.68, r * 0.37, r * 0.26, r * 0.19, '#706357');
      rc(-r * 0.71, r * 0.32, r * 0.32, r * 0.07, '#8a594b');
      rc(-r * 0.59, r * 0.43, r * 0.08, r * 0.13, '#302d30');
      g.strokeStyle = '#a89075'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(-r * 0.75, r * 0.32); g.lineTo(-r * 0.75, r * 0.03);
      g.lineTo(-r * 0.53, r * 0.03); g.lineTo(-r * 0.53, r * 0.16); g.stroke();
    }
    if ((i.base || tema === 'fortaleza') && i.id !== 'marineford') { // bastión de la Marina: muralla + torres + asta
      rc(-r * 0.62, r * 0.1, r * 1.24, r * 0.5, '#9aa8b4');
      rc(-r * 0.62, r * 0.1, r * 1.24, r * 0.1, 'rgba(255,255,255,0.25)');
      for (const tx of [-r * 0.62, 0, r * 0.5]) {
        rc(tx, r * 0.1 - r * 0.34, r * 0.16, r * 0.34, '#8794a1');
        for (let m = 0; m < 3; m++) rc(tx + m * r * 0.06, r * 0.1 - r * 0.4, r * 0.035, r * 0.07, '#8794a1');
      }
      rc(-r * 0.18, r * 0.1 - r * 0.62, r * 0.36, r * 0.62, '#7d8b98');
      rc(-r * 0.1, r * 0.1 - r * 0.5, r * 0.2, r * 0.2, 'rgba(20,30,44,0.55)');
      i._flag = [0, r * 0.1 - r * 0.62 - 6];
      rc(-0.7, r * 0.1 - r * 0.62 - 8, 1.4, 8, '#5b3f28');
    }
    if (i.id === 'marineford') {
      // La bahía en herradura y el cuartel central distinguen el cuartel general
      // de la Marina de una fortaleza genérica, sin alterar su zona navegable.
      el(0, r * 0.43 + 2, r * 0.4, r * 0.19, 'rgba(6,26,48,0.28)');
      el(0, r * 0.4, r * 0.36, r * 0.16, '#315f69');
      g.strokeStyle = '#b7a982'; g.lineWidth = r * 0.065;
      g.beginPath(); g.ellipse(0, r * 0.4, r * 0.41, r * 0.2, 0, Math.PI, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(227,211,169,0.72)'; g.lineWidth = r * 0.025; g.stroke();
      rc(-r * 0.59, r * 0.05, r * 1.18, r * 0.13, '#8a969b');
      rc(-r * 0.59, r * 0.05, r * 1.18, r * 0.035, 'rgba(255,255,255,0.3)');
      for (const tx of [-r * 0.57, -r * 0.39, r * 0.39, r * 0.57]) {
        rc(tx, -r * 0.11, r * 0.12, r * 0.2, '#78878e');
        rc(tx - r * 0.025, -r * 0.15, r * 0.17, r * 0.055, '#9ba6a8');
        rc(tx + r * 0.025, -r * 0.06, r * 0.025, r * 0.07, '#303e49');
      }
      // La sede sobresale sobre la muralla: alas escalonadas y torre del mando.
      rc(-r * 0.36, -r * 0.31, r * 0.72, r * 0.36, '#b7b6aa');
      rc(-r * 0.3, -r * 0.43, r * 0.6, r * 0.16, '#d0cbbb');
      rc(-r * 0.22, -r * 0.59, r * 0.44, r * 0.2, '#e0dccd');
      rc(-r * 0.39, -r * 0.33, r * 0.78, r * 0.055, '#6d7a80');
      rc(-r * 0.26, -r * 0.48, r * 0.52, r * 0.04, '#78858a');
      for (const x of [-r * 0.25, -r * 0.12, r * 0.02, r * 0.15]) {
        rc(x, -r * 0.27, r * 0.055, r * 0.12, '#324955');
        rc(x, -r * 0.4, r * 0.045, r * 0.09, '#324955');
      }
      rc(-r * 0.09, -r * 0.77, r * 0.18, r * 0.2, '#b7b6aa');
      rc(-r * 0.14, -r * 0.8, r * 0.28, r * 0.055, '#d0cbbb');
      tri(0, -r * 0.8, r * 0.13, r * 0.14, '#6f7d83');
      g.strokeStyle = '#66533b'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(0, -r * 0.99); g.stroke();
      i._flag = [0, -r * 0.99];
    }
    if (i.tribunal && i.id !== 'enies' && i.id !== 'marineford') { rc(-r * 0.4, -r * 0.62, r * 0.8, r * 0.4, '#e8e2d2'); rc(-r * 0.44, -r * 0.68, r * 0.88, r * 0.1, '#d69e2e'); el(0, -r * 0.48, r * 0.12, r * 0.12, '#d69e2e'); }
    if (tema === 'prision') {
      rc(-r * 0.66, -r * 0.5, r * 1.32, r * 0.8, '#3a4658');
      for (let m = 0; m < 8; m++) rc(-r * 0.6 + m * r * 0.16, -r * 0.7, r * 0.05, r * 1.1, '#4a5568');
      rc(-r * 0.1, -r * 1.05, r * 0.2, r * 0.6, '#2e3a4c');
      i._flag = [r * 0.1, -r * 1.05 - 6];
      rc(r * 0.1 - 0.7, -r * 1.05 - 8, 1.4, 8, '#5b3f28');
    }
    if (i.restaurante) { // casco flotante estilo Baratie
      rc(-r * 0.62, r * 0.24, r * 1.24, r * 0.3, '#6b4a2f');
      casaP(0, r * 0.24, 1.5, '#c0392b');
      rc(0 - 0.8, r * 0.24 - r * 0.9, 1.6, r * 0.7, '#8a6d3b');
      i._flag = [0, r * 0.24 - r * 0.9];
    }
    if (tema === 'burbujas') { // manglares de Yarukiman: troncos gruesos + copa ancha
      for (const tx of [-r * 0.34, r * 0.1, r * 0.4]) {
        rc(tx - 1.6, -r * 0.2 - r * 0.5, 3.2, r * 0.6, '#7a5236');
        el(tx, -r * 0.2 - r * 0.62, r * 0.3, r * 0.16, rgb2(T.tree));
        el(tx - r * 0.14, -r * 0.2 - r * 0.7, r * 0.18, r * 0.1, 'rgba(255,255,255,0.16)');
      }
    }
    if (tema === 'japon') { // meseta con muralla y gran portal
      rc(-r * 0.5, -r * 0.1, r, r * 0.14, '#7a5236');
      rc(-r * 0.42, -r * 0.24, r * 0.84, r * 0.14, '#8a6142');
      rc(-r * 0.3, -r * 0.66, 2.4, r * 0.42, '#b03a3a'); rc(r * 0.3 - 2.4, -r * 0.66, 2.4, r * 0.42, '#b03a3a');
      rc(-r * 0.42, -r * 0.66, r * 0.84, 2, '#b03a3a');
      rc(-r * 0.34, -r * 0.76, r * 0.68, 1.6, '#2b6cb0');
    }
    if (tema === 'dulce') {
      rc(-r * 0.34, -r * 0.3, r * 0.68, r * 0.16, '#f2a7c3');
      rc(-r * 0.26, -r * 0.5, r * 0.52, r * 0.16, '#f7c6d9');
      rc(-r * 0.16, -r * 0.68, r * 0.32, r * 0.16, '#fddfe9');
      for (const dx of [-r * 0.3, 0, r * 0.3]) el(dx, -r * 0.3 + 1, 2.4, 1.6, '#fff0f5');
    }
    if (tema === 'nubes') { // base de nubes bajo la isla (Isla del Cielo)
      el(-r * 0.3, r * 0.72, r * 0.42, r * 0.16, 'rgba(255,255,255,0.85)');
      el(r * 0.26, r * 0.82, r * 0.34, r * 0.13, 'rgba(255,255,255,0.7)');
    }
    if (tema === 'oscuro' && i.fantasma) { // navío fantasma varado
      rc(-r * 0.5, r * 0.3, r, r * 0.22, '#2c3440');
      rc(-r * 0.3, -r * 0.4, 1.6, r * 0.66, '#3c4654');
      rc(-r * 0.14, -r * 0.34, r * 0.34, r * 0.2, 'rgba(190,210,235,0.4)');
    }
    if (i.natal) { // Villa Foosha: molino alto, visible sobre el caserío
      rc(-r * 0.16, -r * 0.46, r * 0.32, r * 0.42, '#e6dec4');
      rc(-r * 0.2, -r * 0.52, r * 0.4, r * 0.09, '#c0533d');
      rc(-r * 0.045, -r * 0.24, r * 0.09, r * 0.2, '#6b4a2f');
    }
    // el Monte Contracorriente ya no se dibuja chico: MAR.preIslas lo yergue
    // GRANDE en el cruce, con sus cuatro corrientes ascendentes y el derrame al Paraíso
    // ── LANDMARKS CANÓNICOS: cada isla icónica con su hito propio de One Piece ──
    // (misma mano que el resto del arte: bloques planos, luz del norte, sombra del este)
    if (i.id === 'skypiea') { // Shandora, la campana dorada y el tallo que une cielo y tierra
      // Ruinas escalonadas de Shandora a un lado de la campana para que ambos
      // hitos sigan legibles incluso en el zoom de mapa.
      rc(r * 0.27, -r * 0.12, r * 0.42, r * 0.12, '#8f805c');
      rc(r * 0.32, -r * 0.24, r * 0.32, r * 0.12, '#a99869');
      rc(r * 0.38, -r * 0.34, r * 0.2, r * 0.1, '#c2ae79');
      for (const x of [r * 0.34, r * 0.52, r * 0.66]) {
        rc(x, -r * 0.27, r * 0.035, r * 0.15, '#75684e');
      }
      g.strokeStyle = '#6e9a55'; g.lineWidth = r * 0.09; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-r * 0.7, r * 0.52);
      g.bezierCurveTo(-r * 0.52, r * 0.08, -r * 0.56, -r * 0.34, -r * 0.31, -r * 0.77);
      g.stroke();
      g.strokeStyle = 'rgba(177,211,137,0.8)'; g.lineWidth = r * 0.025;
      g.beginPath(); g.moveTo(-r * 0.68, r * 0.44);
      g.bezierCurveTo(-r * 0.5, r * 0.08, -r * 0.53, -r * 0.32, -r * 0.3, -r * 0.73);
      g.stroke();
      for (const [x, y] of [[-r * 0.51, r * 0.04], [-r * 0.46, -r * 0.2], [-r * 0.38, -r * 0.47]]) {
        rc(x, y, r * 0.18, r * 0.045, '#80a95f');
      }
      rc(-r * 0.44, -r * 0.06, r * 0.88, r * 0.12, '#d8cfa8');
      rc(-r * 0.36, -r * 0.12, r * 0.72, r * 0.07, '#c9bd92');
      for (const tx of [-r * 0.32, r * 0.2]) rc(tx, -r * 0.4, 2, r * 0.34, '#b8a878');
      rc(-r * 0.4, -r * 0.44, r * 0.8, r * 0.08, '#d8cfa8');
      rc(0 - 0.8, -r * 0.36, 1.6, r * 0.22, '#8a6d3b');
      const cy2 = -r * 0.14 + r * 0.22;
      g.fillStyle = '#d4af37'; g.beginPath(); g.arc(0, cy2, r * 0.13, Math.PI, 0); g.closePath(); g.fill();
      rc(-r * 0.13, cy2, r * 0.26, r * 0.12, '#d4af37');
      el(-r * 0.04, cy2 + r * 0.1, r * 0.05, r * 0.04, 'rgba(255,246,214,0.6)');
      el(0, cy2 + r * 0.16, 2, 1.6, '#8a6d3b');
      el(-r * 0.34, r * 0.66, r * 0.3, r * 0.1, 'rgba(255,255,255,0.8)'); el(r * 0.3, r * 0.74, r * 0.22, r * 0.09, 'rgba(255,255,255,0.6)');
    }
    if (i.id === 'enies') { // la Torre de la Justicia sobre la corriente del vacío
      el(0, r * 0.36, r * 0.5, r * 0.16, '#cfc4a0');
      rc(-r * 0.42, r * 0.22, r * 0.84, r * 0.18, '#e8e2d2');
      rc(-r * 0.24, -r * 0.42, r * 0.48, r * 0.68, '#f2eee2');
      rc(-r * 0.24, -r * 0.42, r * 0.48, r * 0.1, 'rgba(255,255,255,0.3)');
      for (let m = 0; m < 3; m++) rc(-r * 0.16 + m * r * 0.16, -r * 0.24, r * 0.08, r * 0.12, 'rgba(120,150,180,0.7)');
      tri(-r * 0.3, -r * 0.42, r * 0.3, r * 0.14, '#d9d2bc'); tri(r * 0.3, -r * 0.42, r * 0.3, r * 0.14, '#d9d2bc');
      tri(0, -r * 0.42, r * 0.3, r * 0.2, '#c9a227');
      rc(0 - 0.7, -r * 0.62 - 8, 1.4, 8, '#5b3f28'); i._flag = [0, -r * 0.62 - 6];
      rc(-r * 0.6, r * 0.4, r * 0.24, r * 0.34, 'rgba(150,205,238,0.6)'); // la cascada que cae al vacío
      for (let q = 0; q < 3; q++) el(-r * 0.48 + q * 2, r * 0.76 + q * 2, 3, 1.2, 'rgba(150,205,238,0.4)');
    }
    if (i.id === 'zou') { // Zunesha se lee como elefante; Mokomo ocupa la espalda
      // Patas primero para que el lomo-isla se apoye claramente sobre ellas.
      for (const [x, ancho] of [[-r * 0.48, r * 0.14], [-r * 0.16, r * 0.13], [r * 0.18, r * 0.13], [r * 0.46, r * 0.14]]) {
        rc(x, r * 0.27, ancho, r * 0.65, '#65798d');
        rc(x + ancho * 0.12, r * 0.82, ancho * 1.08, r * 0.1, '#4d6173');
        rc(x + ancho * 0.18, r * 0.34, ancho * 0.2, r * 0.48, 'rgba(210,223,227,0.18)');
      }
      el(-r * 0.02, r * 0.1, r * 0.69, r * 0.43, '#73869a');
      el(-r * 0.02, r * 0.02, r * 0.57, r * 0.32, '#62864d');
      // Arboleda y casas diminutas identifican la ciudad sobre la espalda.
      for (const [x, y, size] of [[-0.43, -0.07, 0.1], [-0.27, -0.2, 0.12], [0.06, -0.21, 0.1], [0.35, -0.11, 0.12]]) {
        el(r * x, r * y, r * size, r * size * 0.75, '#3e7046');
        rc(r * (x - 0.035), r * (y + 0.02), r * 0.07, r * 0.08, '#75543a');
      }
      for (const [x, y, w, h] of [[-0.28, 0.02, 0.16, 0.11], [0.08, -0.08, 0.18, 0.12], [0.28, 0.05, 0.13, 0.09]]) {
        rc(r * x, r * y, r * w, r * h, '#a58a61');
        rc(r * (x - 0.025), r * (y - 0.025), r * (w + 0.05), r * 0.035, '#b94f45');
      }
      // Cabeza, oreja, ojo y colmillos en el lado derecho del mapa.
      el(r * 0.58, -r * 0.15, r * 0.29, r * 0.3, '#7f91a2');
      el(r * 0.39, -r * 0.18, r * 0.22, r * 0.25, '#5f7488');
      el(r * 0.67, -r * 0.2, r * 0.036, r * 0.036, '#f4eee0');
      el(r * 0.68, -r * 0.2, r * 0.016, r * 0.02, '#1a202c');
      g.fillStyle = '#e5dcc4';
      g.beginPath(); g.moveTo(r * 0.52, r * 0.02); g.quadraticCurveTo(r * 0.42, r * 0.26, r * 0.34, r * 0.29); g.quadraticCurveTo(r * 0.43, r * 0.05, r * 0.52, r * 0.02); g.fill();
      g.beginPath(); g.moveTo(r * 0.72, r * 0.03); g.quadraticCurveTo(r * 0.83, r * 0.24, r * 0.91, r * 0.25); g.quadraticCurveTo(r * 0.81, r * 0.05, r * 0.72, r * 0.03); g.fill();
      g.strokeStyle = '#63798c'; g.lineWidth = r * 0.13; g.lineCap = 'round';
      g.beginPath(); g.moveTo(r * 0.78, -r * 0.04); g.quadraticCurveTo(r * 0.99, r * 0.12, r * 0.89, r * 0.47); g.quadraticCurveTo(r * 0.85, r * 0.58, r * 0.96, r * 0.62); g.stroke();
      g.strokeStyle = 'rgba(220,232,235,0.35)'; g.lineWidth = r * 0.035;
      g.beginPath(); g.moveTo(r * 0.79, 0); g.quadraticCurveTo(r * 0.95, r * 0.15, r * 0.86, r * 0.46); g.stroke();
      // Cola y nubes de altura que anclan el animal al paisaje.
      g.strokeStyle = '#65798d'; g.lineWidth = r * 0.055;
      g.beginPath(); g.moveTo(-r * 0.65, r * 0.03); g.quadraticCurveTo(-r * 0.85, -r * 0.12, -r * 0.9, -r * 0.3); g.stroke();
      el(-r * 0.66, r * 0.73, r * 0.2, r * 0.07, 'rgba(220,235,240,0.36)');
      el(r * 0.18, r * 0.77, r * 0.28, r * 0.08, 'rgba(220,235,240,0.3)');
    }
    if (i.id === 'dressrosa') { // el Coliseo Corrida: anillo de piedra con arcos
      el(0, -r * 0.12, r * 0.44, r * 0.3, '#c8b48a');
      el(0, -r * 0.14, r * 0.34, r * 0.21, '#e0cba0');
      el(0, -r * 0.16, r * 0.22, r * 0.12, '#d69e5e');
      g.strokeStyle = '#a8906a'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, -r * 0.12, r * 0.44, r * 0.3, 0, 0, 7); g.stroke();
      for (let m = 0; m < 8; m++) { const a = m / 8 * 6.2832; el(Math.cos(a) * r * 0.39, -r * 0.12 + Math.sin(a) * r * 0.26, r * 0.045, r * 0.03, 'rgba(60,48,34,0.6)'); }
      for (const fx of [-r * 0.5, r * 0.5]) { rc(fx, -r * 0.34, 1.2, r * 0.14, '#5b3f28'); el(fx + 0.6, -r * 0.36, 2, 1.5, '#d33'); }
    }
    if (i.id === 'logue') { // la plataforma de ejecución: donde todo empezó
      el(0, r * 0.28 + 2, r * 0.3, r * 0.1, 'rgba(6,26,48,0.2)');
      rc(-r * 0.22, r * 0.06, r * 0.44, r * 0.16, '#d9c9a8');
      rc(-r * 0.16, r * 0.22, r * 0.32, r * 0.08, '#c9b894');
      rc(-r * 0.14, -r * 0.34, 2, r * 0.4, '#8a7a5c'); rc(r * 0.14 - 2, -r * 0.34, 2, r * 0.4, '#8a7a5c');
      rc(-r * 0.16, -r * 0.36, r * 0.32, 2.2, '#8a7a5c');
      i._flag = [0, -r * 0.36]; rc(-0.7, -r * 0.36 - 7, 1.4, 7, '#5b3f28');
    }
    if (i.id === 'ohara') { // Árbol del Conocimiento: biblioteca en el tronco y copa dominante
      el(r * 0.12, r * 0.22, r * 0.34, r * 0.09, 'rgba(6,26,48,0.22)');
      rc(-r * 0.03, -r * 0.53, r * 0.3, r * 0.71, '#76503a');
      rc(r * 0.12, -r * 0.48, r * 0.12, r * 0.63, 'rgba(41,32,28,0.22)');
      rc(0, -r * 0.3, r * 0.24, r * 0.32, '#e8d9b8');
      rc(-r * 0.02, -r * 0.34, r * 0.28, r * 0.06, '#a35f48');
      for (const x of [0.03, 0.1, 0.17]) rc(r * x, -r * 0.23, r * 0.04, r * 0.08, '#507d8a');
      el(r * 0.12, -r * 0.57, r * 0.43, r * 0.29, '#3b7653');
      el(-r * 0.08, -r * 0.63, r * 0.24, r * 0.22, '#498d5e');
      el(r * 0.28, -r * 0.67, r * 0.26, r * 0.2, '#4c9061');
      el(r * 0.09, -r * 0.76, r * 0.24, r * 0.15, 'rgba(172,220,145,0.34)');
    }
    if (i.id === 'lily') { // los arcos de la tribuna Kuja: serpientes de piedra
      for (const [ax, ay, w] of [[-r * 0.34, r * 0.3, r * 0.34], [r * 0.3, r * 0.16, r * 0.3]]) {
        g.strokeStyle = '#5e7d5a'; g.lineWidth = r * 0.07;
        g.beginPath(); g.arc(ax, ay, w, Math.PI * 0.9, Math.PI * 1.9); g.stroke();
        el(ax + w * 0.9, ay - w * 0.5, r * 0.05, r * 0.04, '#3e5e42');
      }
      el(0, r * 0.1, r * 0.16, r * 0.1, '#8a7a9e');
      tri(0, r * 0.1, r * 0.14, r * 0.14, '#6e5e84');
    }
    if (i.id === 'littlegarden') { // los dinosaurios prehistóricos siguen vivos aquí
      el(-r * 0.3, r * 0.3 + 1, r * 0.3, r * 0.05, 'rgba(6,26,48,0.15)');
      el(-r * 0.3, r * 0.3, r * 0.26, r * 0.12, '#5a6e4a');
      g.strokeStyle = '#5a6e4a'; g.lineWidth = r * 0.06; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-r * 0.12, r * 0.28); g.quadraticCurveTo(0, -r * 0.05, r * 0.14, -r * 0.02); g.stroke();
      el(r * 0.17, -r * 0.04, r * 0.05, r * 0.04, '#5a6e4a');
      el(r * 0.34, r * 0.36, r * 0.16, r * 0.1, '#7a5e46');
      el(r * 0.44, r * 0.3, r * 0.09, r * 0.08, '#7a5e46');
      tri(r * 0.5, r * 0.3, r * 0.07, r * 0.05, '#7a5e46');
      el(r * 0.47, r * 0.27, 0.8, 0.8, '#f2eee2'); el(r * 0.47, r * 0.27, 0.35, 0.35, '#1a202c');
      tri(-r * 0.5, r * 0.1, r * 0.24, r * 0.3, '#6e5a48');
      el(-r * 0.5, r * 0.1 - r * 0.3 + 1, r * 0.06, r * 0.03, '#d65a3a');
      el(-r * 0.5, r * 0.1 - r * 0.44, r * 0.1, r * 0.04, 'rgba(200,190,180,0.4)');
    }
    // Hitos visuales de las islas que antes solo heredaban casas y vegetación
    // genéricas. Son siluetas del lugar, no botones ni cambios de navegación.
    const hitoLocal = () => {
      const torre = (x, y, w, h, color, techo = '#d8c49b') => {
        rc(x - w / 2, y - h, w, h, color);
        rc(x - w * 0.62, y - h, w * 1.24, Math.max(1.2, h * 0.12), techo);
        rc(x - w * 0.12, y - h * 0.58, w * 0.24, h * 0.18, 'rgba(27,39,48,0.68)');
        rc(x - w * 0.12, y - h * 0.23, w * 0.24, h * 0.2, 'rgba(27,39,48,0.68)');
      };
      const techoJapon = (y, ancho, color) => {
        rc(-ancho / 2, y, ancho, 2.2, color);
        rc(-ancho * 0.38, y - 3.2, ancho * 0.76, 3.2, color);
        rc(-ancho * 0.22, y - 5.2, ancho * 0.44, 2.1, color);
      };
      switch (i.id) {
        case 'godvalley':
          el(0, r * 0.19, r * 0.72, r * 0.32, '#68615b');
          el(0, r * 0.16, r * 0.49, r * 0.2, '#92775e');
          torre(-r * 0.16, r * 0.17, r * 0.24, r * 0.54, '#77716a', '#b9a17c');
          rc(-r * 0.58, r * 0.36, r * 0.24, r * 0.04, '#b8a47f');
          rc(r * 0.34, r * 0.36, r * 0.24, r * 0.04, '#b8a47f');
          break;
        case 'shells':
          torre(0, r * 0.38, r * 0.62, r * 0.88, '#89959b', '#d2cbb7');
          rc(-r * 0.46, r * 0.3, r * 0.92, r * 0.1, '#77838a');
          for (const x of [-r * 0.38, 0, r * 0.32]) rc(x, r * 0.18, r * 0.08, r * 0.14, '#9ca7a9');
          break;
        case 'naranja':
          rc(-r * 0.58, r * 0.18, r * 1.16, r * 0.45, '#a84736');
          rc(-r * 0.42, -r * 0.14, r * 0.84, r * 0.34, '#d6a64c');
          rc(-r * 0.25, -r * 0.39, r * 0.5, r * 0.28, '#a84736');
          for (const x of [-r * 0.42, r * 0.28]) rc(x, r * 0.24, r * 0.1, r * 0.2, '#e1c99b');
          break;
        case 'syrup':
          torre(-r * 0.18, r * 0.35, r * 0.86, r * 0.72, '#ded5bd', '#8e7050');
          torre(r * 0.2, r * 0.35, r * 0.42, r * 0.46, '#e8dfc8', '#9c8060');
          for (const x of [-r * 0.4, r * 0.34]) {
            rc(x, r * 0.18, r * 0.05, r * 0.28, '#72513a');
            el(x, r * 0.12, r * 0.17, r * 0.1, '#54864d');
          }
          break;
        case 'arlong':
          torre(0, r * 0.34, r * 0.52, r * 1.03, '#6d9394', '#b7493b');
          rc(-r * 0.34, -r * 0.7, r * 0.68, r * 0.12, '#bd5b41');
          rc(-r * 0.47, -r * 0.58, r * 0.94, r * 0.08, '#b7493b');
          break;
        case 'germa':
          for (const x of [-r * 0.43, -r * 0.15, r * 0.15, r * 0.43]) {
            torre(x, r * 0.4, r * 0.2, r * (0.65 + (x === 0 ? 0.32 : 0)), '#667987', '#c5b88e');
          }
          rc(-r * 0.62, r * 0.38, r * 1.24, r * 0.08, '#4b5964');
          break;
        case 'lvneel':
          torre(0, r * 0.42, r * 0.56, r * 0.75, '#806947', '#b9a171');
          techoJapon(-r * 0.26, r * 0.88, '#8b5a42');
          el(r * 0.45, r * 0.29, r * 0.1, r * 0.06, '#dfc27e');
          break;
        case 'downs':
        case 'quebrada':
          for (const [x, y, w, h] of [[-0.48, 0.34, 0.42, 0.6], [-0.08, 0.34, 0.36, 0.86], [0.34, 0.34, 0.4, 0.55]]) {
            rc(r * x, r * (y - h), r * w, r * h, '#74736c');
            rc(r * (x + 0.1), r * (y - h), r * 0.07, r * h, '#a49a85');
          }
          break;
        case 'flence':
          for (const [x, y, w, h] of [[-0.48, 0.34, 0.42, 0.65], [-0.04, 0.34, 0.52, 0.88], [0.48, 0.34, 0.36, 0.58]]) {
            torre(r * x, r * y, r * w, r * h, '#e5e9e5', '#f7f5e9');
          }
          rc(-r * 0.56, r * 0.4, r * 1.12, r * 0.06, '#8ba5ab');
          break;
        case 'basen':
        case 'baseo':
        case 'bases':
        case 'g5':
          rc(-r * 0.64, -r * 0.02, r * 1.28, r * 0.52, '#87949b');
          for (const x of [-r * 0.54, -r * 0.28, 0, r * 0.28, r * 0.54]) {
            rc(x, -r * 0.2, r * 0.15, r * 0.72, '#9aa5a9');
            rc(x - r * 0.025, -r * 0.26, r * 0.2, r * 0.09, '#c6c2b2');
          }
          rc(-r * 0.38, -r * 0.04, r * 0.76, r * 0.13, '#526474');
          break;
        case 'minion':
          for (const [x, y, w, h] of [[-0.5, 0.35, 0.42, 0.62], [-0.06, 0.35, 0.52, 0.9], [0.48, 0.35, 0.38, 0.68]]) {
            rc(r * x, r * (y - h), r * w, r * h, '#8297a2');
            rc(r * (x + 0.08), r * (y - h), r * (w * 0.78), r * 0.12, '#e2eded');
            rc(r * (x + 0.12), r * (y - h * 0.55), r * (w * 0.16), r * h * 0.4, '#a9c5cc');
          }
          break;
        case 'ilusia':
          torre(0, r * 0.37, r * 0.8, r * 0.72, '#a79c83', '#ded3bb');
          techoJapon(-r * 0.24, r * 1.05, '#857153');
          for (const x of [-r * 0.5, r * 0.48]) el(x, r * 0.22, r * 0.16, r * 0.12, '#557b50');
          break;
        case 'kano':
          torre(0, r * 0.38, r * 0.66, r * 0.75, '#8c604b', '#b94f3e');
          for (const y of [-r * 0.78, -r * 0.52, -r * 0.26]) techoJapon(y, r * 0.94, '#a4493d');
          break;
        case 'torino':
          for (const [x, y, w] of [[-0.48, -0.02, 0.48], [-0.12, -0.08, 0.56], [0.34, -0.02, 0.5]]) {
            rc(r * x, r * y, r * 0.08, r * 0.56, '#75543a');
            el(r * (x + 0.04), r * (y - 0.2), r * w, r * 0.2, '#4c814b');
          }
          torre(0, r * 0.38, r * 0.42, r * 0.4, '#916b48', '#bd9860');
          break;
        case 'baterilla':
          for (const x of [-r * 0.48, r * 0.42]) {
            rc(x, -r * 0.04, r * 0.06, r * 0.72, '#80583a');
            el(x + r * 0.03, -r * 0.14, r * 0.3, r * 0.12, '#43814d');
            el(x + r * 0.03, -r * 0.26, r * 0.2, r * 0.1, '#56955c');
          }
          torre(0, r * 0.38, r * 0.48, r * 0.52, '#d7bd8c', '#9d6242');
          break;
        case 'rusukaina':
          for (const [x, y] of [[-0.5, 0.28], [-0.25, 0.36], [0.18, 0.3], [0.46, 0.35]]) {
            rc(r * x, r * (y - 0.58), r * 0.08, r * 0.58, '#664a35');
            el(r * (x + 0.04), r * (y - 0.55), r * 0.2, r * 0.22, '#355e3d');
            el(r * (x + 0.12), r * (y - 0.72), r * 0.16, r * 0.18, '#477a48');
          }
          break;
        case 'redport':
          rc(-r * 0.62, r * 0.14, r * 1.24, r * 0.18, '#a79b83');
          rc(-r * 0.52, r * 0.32, r * 1.04, r * 0.09, '#776753');
          for (const x of [-r * 0.48, -r * 0.24, 0, r * 0.24, r * 0.48]) {
            rc(x, -r * 0.58, r * 0.09, r * 0.72, '#968b78');
            rc(x - r * 0.05, -r * 0.62, r * 0.2, r * 0.08, '#d2c7ae');
          }
          break;
        case 'whisky':
          for (const x of [-r * 0.52, -r * 0.28, 0, r * 0.28, r * 0.52]) {
            const altura = r * (0.32 + rIsla(i, Math.round(x * 100)) * 0.36);
            rc(x - r * 0.035, r * 0.3 - altura, r * 0.07, altura, '#478b4c');
            rc(x - r * 0.13, r * 0.03 - altura * 0.62, r * 0.1, r * 0.055, '#478b4c');
            rc(x + r * 0.03, r * 0.12 - altura * 0.8, r * 0.1, r * 0.055, '#478b4c');
          }
          torre(0, r * 0.34, r * 0.4, r * 0.43, '#d7c49b', '#a96e48');
          break;
        case 'karakuri':
          rc(-r * 0.52, r * 0.29, r * 1.04, r * 0.12, '#5d6469');
          torre(-r * 0.27, r * 0.28, r * 0.35, r * 0.6, '#758184', '#b18a4d');
          torre(r * 0.19, r * 0.28, r * 0.46, r * 0.85, '#838b89', '#a9834e');
          for (const [x, size] of [[-0.42, 0.24], [-0.08, 0.34], [0.35, 0.28]]) {
            el(r * x, -r * 0.48, r * size, r * size, '#b18a4d');
            el(r * x, -r * 0.48, r * size * 0.48, r * size * 0.48, '#536b72');
            el(r * x, -r * 0.48, r * size * 0.12, r * size * 0.12, '#e1c98d');
          }
          break;
        case 'jaya':
          for (const [x, y, w, h] of [[-0.5, 0.34, 0.34, 0.58], [-0.12, 0.34, 0.4, 0.78], [0.34, 0.34, 0.34, 0.55]]) {
            torre(r * x, r * y, r * w, r * h, '#a47652', '#8d5c3f');
          }
          rc(-r * 0.65, r * 0.38, r * 1.3, r * 0.06, '#72503a');
          break;
        case 'hachinosu':
          el(0, -r * 0.1, r * 0.6, r * 0.48, '#5f5861');
          rc(-r * 0.58, r * 0.14, r * 1.16, r * 0.25, '#544b55');
          el(-r * 0.2, -r * 0.08, r * 0.1, r * 0.09, '#171b22');
          el(r * 0.2, -r * 0.08, r * 0.1, r * 0.09, '#171b22');
          rc(-r * 0.17, r * 0.09, r * 0.34, r * 0.08, '#171b22');
          for (const x of [-r * 0.5, r * 0.42]) {
            rc(x, -r * 0.72, 1.4, r * 0.68, '#5a4035');
            rc(x + 1.4, -r * 0.69, r * 0.18, r * 0.12, '#252d38');
          }
          break;
        case 'elbaf':
          rc(-r * 0.1, -r * 0.55, r * 0.2, r * 0.94, '#78543a');
          for (const [x, y, w, h] of [[-0.43, -0.5, 0.55, 0.36], [0.28, -0.58, 0.48, 0.32], [-0.5, -0.1, 0.54, 0.35], [0.32, -0.16, 0.55, 0.36]]) {
            el(r * x, r * y, r * w, r * h, '#3f7745');
          }
          for (const x of [-r * 0.42, r * 0.42]) {
            torre(x, r * 0.34, r * 0.3, r * 0.68, '#866447', '#a17d52');
            rc(x - r * 0.18, r * 0.1, r * 0.36, r * 0.06, '#c2a66f');
          }
          break;
        case 'tottoland':
          for (const x of [-r * 0.5, -r * 0.25, r * 0.24, r * 0.5]) {
            rc(x - r * 0.035, -r * 0.4, r * 0.07, r * 0.72, '#9d6857');
            el(x, -r * 0.43, r * 0.16, r * 0.11, '#e0a4ba');
            el(x - r * 0.07, -r * 0.47, r * 0.05, r * 0.04, '#fff0d6');
          }
          torre(0, r * 0.34, r * 0.5, r * 0.74, '#edc6d0', '#f4d985');
          for (const y of [-r * 0.7, -r * 0.47]) techoJapon(y, r * 0.72, '#d47c9a');
          break;
        case 'egghead':
          rc(-r * 0.48, r * 0.32, r * 0.96, r * 0.09, '#8496a7');
          torre(-r * 0.24, r * 0.3, r * 0.27, r * 0.55, '#aeb8c2', '#d2e0e4');
          torre(r * 0.22, r * 0.3, r * 0.3, r * 0.66, '#aeb8c2', '#d2e0e4');
          el(0, -r * 0.18, r * 0.46, r * 0.34, 'rgba(147,204,217,0.82)');
          g.strokeStyle = '#d7e7e8'; g.lineWidth = Math.max(1, r * 0.035);
          g.beginPath(); g.ellipse(0, -r * 0.18, r * 0.46, r * 0.34, 0, Math.PI, Math.PI * 2); g.stroke();
          rc(-r * 0.36, r * 0.02, r * 0.72, r * 0.06, '#667e91');
          break;
        case 'laugh':
          rc(-r * 0.48, r * 0.32, r * 0.96, r * 0.08, '#796d5d');
          rc(-r * 0.39, -r * 0.2, r * 0.12, r * 0.52, '#a79b83');
          rc(r * 0.27, -r * 0.2, r * 0.12, r * 0.52, '#a79b83');
          rc(-r * 0.45, -r * 0.3, r * 0.9, r * 0.12, '#b9aa89');
          rc(-r * 0.3, -r * 0.45, r * 0.6, r * 0.1, '#c8b994');
          el(0, -r * 0.12, r * 0.14, r * 0.14, '#d1b55c');
          rc(-r * 0.06, -r * 0.12, r * 0.12, r * 0.2, '#d1b55c');
          break;
        case 'geoise':
          // La Línea Roja sostiene la ciudad; terrazas y el castillo de Pangea
          // se recortan contra el cielo para que Mary Geoise no parezca otra villa.
          rc(-r * 0.72, r * 0.14, r * 1.44, r * 0.38, '#914540');
          rc(-r * 0.66, r * 0.14, r * 1.32, r * 0.055, '#c27b68');
          for (const x of [-r * 0.62, -r * 0.38, r * 0.38, r * 0.62]) {
            rc(x, -r * 0.02, r * 0.1, r * 0.18, '#d2c4a8');
            rc(x - r * 0.025, -r * 0.07, r * 0.15, r * 0.055, '#f0e5c9');
          }
          rc(-r * 0.42, -r * 0.12, r * 0.84, r * 0.36, '#e3d8bd');
          rc(-r * 0.34, -r * 0.32, r * 0.68, r * 0.2, '#eee4cd');
          rc(-r * 0.24, -r * 0.51, r * 0.48, r * 0.2, '#d7ccb2');
          rc(-r * 0.15, -r * 0.7, r * 0.3, r * 0.2, '#e8dec5');
          for (const [x, y, w] of [[-0.33, -0.34, 0.22], [-0.22, -0.53, 0.16], [0.12, -0.53, 0.16], [0.22, -0.34, 0.22]]) {
            rc(r * x, r * y, r * w, r * 0.025, '#9e4541');
          }
          rc(-r * 0.09, -r * 0.91, r * 0.18, r * 0.2, '#d9ceb7');
          el(0, -r * 0.91, r * 0.15, r * 0.09, '#e8dec5');
          // Burbujas de los Tenryuubito flotan sobre la ciudad celestial.
          for (const [x, y, size] of [[-0.5, -0.43, 0.09], [0.46, -0.56, 0.1], [0.42, -0.28, 0.06]]) {
            el(r * x, r * y, r * size, r * size, 'rgba(211,235,240,0.3)');
            g.strokeStyle = 'rgba(235,247,246,0.86)'; g.lineWidth = Math.max(0.7, r * 0.018);
            g.beginPath(); g.arc(r * x, r * y, r * size, 0, 7); g.stroke();
            el(r * (x - 0.025), r * (y - 0.03), r * 0.018, r * 0.014, '#f5f4e8');
          }
          break;
        case 'fishman':
          // La burbuja envolvente y la foresta marina encuadran el palacio Ryugu.
          el(0, r * 0.02, r * 0.72, r * 0.58, 'rgba(45,133,158,0.24)');
          g.strokeStyle = 'rgba(154,220,229,0.76)'; g.lineWidth = Math.max(1, r * 0.045);
          g.beginPath(); g.ellipse(0, r * 0.02, r * 0.72, r * 0.58, 0, Math.PI, Math.PI * 2); g.stroke();
          g.beginPath(); g.ellipse(0, r * 0.02, r * 0.72, r * 0.58, 0, 0, Math.PI); g.stroke();
          el(0, r * 0.38, r * 0.65, r * 0.2, 'rgba(33,91,112,0.58)');
          for (const [x, y, h, color] of [[-0.52, 0.28, 0.54, '#4ba1a1'], [-0.4, 0.3, 0.72, '#3c898f'], [0.43, 0.3, 0.68, '#3c898f'], [0.55, 0.28, 0.5, '#4ba1a1']]) {
            rc(r * x, r * (y - h), r * 0.045, r * h, '#8c6748');
            el(r * x, r * (y - h), r * 0.16, r * 0.12, color);
            for (const dx of [-0.08, 0.08]) rc(r * (x + dx), r * (y - h * 0.65), r * 0.035, r * h * 0.35, color);
          }
          // Palacio con tejados coralinos, torres laterales y aguja central.
          rc(-r * 0.38, r * 0.29, r * 0.76, r * 0.14, '#b98f6c');
          rc(-r * 0.31, -r * 0.02, r * 0.62, r * 0.32, '#d8c398');
          rc(-r * 0.24, -r * 0.15, r * 0.48, r * 0.14, '#c9ae83');
          rc(-r * 0.17, -r * 0.32, r * 0.34, r * 0.18, '#e4d7b6');
          for (const x of [-r * 0.31, r * 0.23]) {
            rc(x, -r * 0.36, r * 0.08, r * 0.65, '#c7a978');
            el(x + r * 0.04, -r * 0.38, r * 0.075, r * 0.075, '#e6d5aa');
            rc(x + r * 0.025, r * 0.09, r * 0.03, r * 0.08, '#4f8290');
          }
          rc(-r * 0.055, -r * 0.57, r * 0.11, r * 0.26, '#d8c398');
          el(0, -r * 0.58, r * 0.1, r * 0.07, '#edd9a5');
          for (const [x, y, size] of [[-0.48, -0.4, 0.055], [0.5, -0.47, 0.07], [0.36, -0.18, 0.045]]) {
            el(r * x, r * y, r * size, r * size, 'rgba(190,239,239,0.34)');
            g.strokeStyle = 'rgba(220,249,245,0.84)'; g.lineWidth = 0.8;
            g.beginPath(); g.arc(r * x, r * y, r * size, 0, 7); g.stroke();
          }
          for (const x of [-r * 0.44, r * 0.44]) {
            rc(x, -r * 0.16, r * 0.04, r * 0.5, '#8e684d');
            el(x, -r * 0.18, r * 0.13, r * 0.1, '#79a69c');
          }
          break;
        case 'cactus':
          for (const x of [-r * 0.5, -r * 0.25, r * 0.16, r * 0.46]) {
            rc(x, r * 0.28, r * 0.08, -r * (0.42 + rIsla(i, Math.round(x * 100)) * 0.25), '#478b4c');
            rc(x - r * 0.1, r * 0.05, r * 0.11, r * 0.07, '#478b4c');
            rc(x + r * 0.07, -r * 0.02, r * 0.08, r * 0.1, '#478b4c');
          }
          break;
        case 'momoiro':
          torre(0, r * 0.34, r * 0.56, r * 0.68, '#d9c4a4', '#c26b8a');
          for (const x of [-r * 0.42, r * 0.42]) {
            rc(x, -r * 0.27, r * 0.06, r * 0.58, '#806047');
            el(x, -r * 0.32, r * 0.2, r * 0.13, '#c4778f');
          }
          break;
        case 'boin':
          for (const [x, y, size] of [[-0.48, 0.25, 0.28], [-0.12, 0.34, 0.38], [0.34, 0.24, 0.3]]) {
            el(r * x, r * y, r * size, r * size * 0.72, '#638f4b');
            el(r * x, r * y, r * size * 0.62, r * size * 0.42, '#c18e55');
            el(r * x, r * y, r * size * 0.34, r * size * 0.24, '#4b7042');
          }
          break;
        case 'longring':
          for (const x of [-r * 0.5, -r * 0.24, r * 0.04, r * 0.33, r * 0.52]) {
            rc(x, r * 0.28, r * 0.055, -r * (0.42 + rIsla(i, Math.round(x * 100)) * 0.45), '#6f9c50');
            el(x + r * 0.03, -r * 0.38, r * 0.11, r * 0.08, '#8fb962');
          }
          break;
        case 'kuraigana':
          rc(-r * 0.6, r * 0.37, r * 1.2, r * 0.08, '#544958');
          for (const [x, h] of [[-0.48, 0.62], [-0.23, 0.84], [0.08, 0.72], [0.36, 0.96]]) {
            torre(r * x, r * 0.38, r * 0.16, r * h, '#5b5363', '#77707c');
          }
          rc(-r * 0.2, -r * 0.18, r * 0.4, r * 0.07, '#9a7e83');
          break;
        case 'punk':
          el(-r * 0.28, r * 0.08, r * 0.46, r * 0.62, '#a74f3c');
          el(r * 0.3, r * 0.08, r * 0.44, r * 0.62, '#c5d8df');
          for (const x of [-r * 0.42, -r * 0.12]) rc(x, -r * 0.4, r * 0.08, r * 0.35, '#ed8b48');
          for (const x of [r * 0.14, r * 0.4]) rc(x, -r * 0.32, r * 0.07, r * 0.28, '#f4f4eb');
          break;
        case 'greenbit':
          for (const [x, y] of [[-0.48, 0.22], [-0.18, 0.34], [0.18, 0.27], [0.48, 0.31]]) {
            rc(r * x, r * (y - 0.6), r * 0.045, r * 0.58, '#73543d');
            el(r * x, r * (y - 0.64), r * 0.18, r * 0.15, '#43824a');
          }
          for (const [x, y] of [[-0.27, 0.22], [0.12, 0.31], [0.35, 0.18]]) {
            rc(r * x, r * y, r * 0.1, r * 0.11, '#b99763');
            rc(r * (x + 0.03), r * (y - 0.08), r * 0.04, r * 0.08, '#856744');
          }
          break;
        case 'sorbet':
          torre(0, r * 0.36, r * 0.72, r * 0.7, '#c9bea3', '#b74b4a');
          techoJapon(-r * 0.23, r * 0.96, '#9c3d3c');
          el(-r * 0.43, r * 0.31, r * 0.16, r * 0.08, '#528150');
          el(r * 0.44, r * 0.31, r * 0.16, r * 0.08, '#528150');
          break;
      }
    };
    hitoLocal();
    // Los árboles del primer plano quedan delante; los del fondo no tapan el hito.
    for (const a of lay.arboles) if (a.y >= 0) pintaArbol(a);
    // Detalle de terreno mínimo, sin confeti de flores sobre los hitos.
    for (const ad of lay.adornos) {
      const px = ad.x, py = ad.y;
      if (ad.t < 0.62) { el(px, py + 0.8, 2.6, 1.7, 'rgba(' + tierra2 + ',0.65)'); }
      else {
        g.strokeStyle = rgb2(T.tree); g.lineWidth = 0.8; g.lineCap = 'round';
        for (const dx of [-1, 0, 1]) { g.beginPath(); g.moveTo(px + dx * 1.1, py + 1); g.lineTo(px + dx * 1.6, py - 2.4); g.stroke(); }
      }
    }
    if (tema === 'industrial') { // fábrica + chimeneas (humo vivo encima)
      rc(-r * 0.4, r * 0.06, r * 0.56, r * 0.3, '#9aa5b1');
      rc(-r * 0.24, r * 0.06 - r * 0.22, r * 0.1, r * 0.22, '#7d8794');
      rc(r * 0.04, r * 0.06 - r * 0.3, r * 0.1, r * 0.3, '#7d8794');
      chimeneas.push([r * 0.09, r * 0.06 - r * 0.3]);
      chimeneas.push([-r * 0.19, r * 0.06 - r * 0.22]);
    }
    // ── muelle con bote y farol ──
    if (r >= 22 && tema !== 'nubes' && i.id !== 'marineford' && !i.bajoMar && !i.elefante && !i.gobierno) {
      const my = r * 0.82, mx = i.id === 'water7' ? r * 0.25 : 0;
      rc(mx - 3.6, my, 7.2, r * 0.5, '#8a5a33');
      for (let q = 1; q < 5; q++) rc(mx - 3.6, my + q * r * 0.5 / 5, 7.2, 0.7, 'rgba(0,0,0,0.2)');
      const boteX = i.id === 'water7' ? r * 0.48 : r * 0.26;
      rc(boteX, my + r * 0.5 + 1, 12, 5, '#614536');
      rc(boteX + 4, my + r * 0.5 - 4, 1.6, 5, '#e6dec4');
      rc(-r * 0.62, my - 6, 2.4, 6, '#e8e2d2'); rc(-r * 0.62 + 0.4, my - 8.4, 1.6, 2.6, '#d33');
    }
    if (i.id === 'marineford') {
      const my = r * 0.52;
      rc(-r * 0.045, my, r * 0.09, r * 0.48, '#806044');
      for (let q = 1; q < 5; q++) rc(-r * 0.045, my + q * r * 0.48 / 5, r * 0.09, 0.8, 'rgba(0,0,0,0.24)');
      rc(r * 0.21, r * 0.91, 13, 5, '#614536');
      rc(r * 0.26, r * 0.86, 1.6, 5, '#e6dec4');
      rc(-r * 0.62, r * 0.7, 2.4, 6, '#e8e2d2');
      rc(-r * 0.62 + 0.4, r * 0.675, 1.6, 2.6, '#d33');
    }
    i._chimeneas = chimeneas;
    // LRU generoso: al alejar el zoom la vista entra >40 islas y una cache chica
    // re-cocinaba sprites completos cada frame (medido: islas 133ms/frame).
    // 48 por caché (día y noche viven juntas) cubre la peor vista con margen.
    if (cacheSprites.size > 48) cacheSprites.delete(cacheSprites.keys().next().value);
    const entry = { c, R };
    cacheSprites.set(clave, entry);
    return entry;
  }

  // ── el mismo arte, en MINIATURA: a lo lejos se dibuja esta copia reducida
  //    (suavizada) para que el mapa general se vea denso y estable, sin vibrar.
  //    De cerca el sprite grande toma el relevo: ES el mismo arte, solo más cerca. ──
  const cacheLejos = new Map();
  function spriteLejos(i) {
    const clave = (esNoche() ? 'n:' : 'd:') + i.id;
    const hit = cacheLejos.get(clave);
    if (hit) { cacheLejos.delete(clave); cacheLejos.set(clave, hit); return hit; }
    const big = spriteDetalle(i);
    const F = 1.7; // píxeles del mini-sprite por unidad de mundo
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(4, Math.round(big.R * 2 * F));
    const g = c.getContext('2d');
    // NÍTIDO, no suavizado: la vista mundo era un puré porque escalaba con blur.
    // Con vecinos exactos el pixel art se ve como pixel art a cualquier distancia.
    g.imageSmoothingEnabled = false;
    g.drawImage(big.c, 0, 0, c.width, c.height);
    const entry = { c, R: big.R };
    if (cacheLejos.size > 64) cacheLejos.delete(cacheLejos.keys().next().value);
    cacheLejos.set(clave, entry);
    return entry;
  }

  // ── la isla detallada EN el mapa: sprite + espuma viva + bandera de facción ──
  function pintaIslaDetalle(i, ox, t) {
    const lejos = cam.z < 0.85; // vista general: el mismo arte en miniatura suavizada
    const sp = lejos ? spriteLejos(i) : spriteDetalle(i);
    const cx = i.x + ox, cy = i.y, r = i.r;
    ctx.save();
    // pixel art en todo zoom: píxel nítido de cerca y de lejos
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sp.c, cx - sp.R, cy - sp.R, sp.R * 2, sp.R * 2);
    ctx.restore();
    if (i.natal) {
      ctx.save();
      ctx.translate(cx, cy - r * 0.52);
      ctx.rotate(t * 0.00022);
      for (let blade = 0; blade < 4; blade++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#69482f';
        ctx.fillRect(0, -1, r * 0.25, 2);
        ctx.fillStyle = '#f0e6d2';
        ctx.beginPath();
        ctx.moveTo(r * 0.07, -r * 0.08);
        ctx.lineTo(r * 0.25, -r * 0.025);
        ctx.lineTo(r * 0.25, r * 0.025);
        ctx.lineTo(r * 0.07, r * 0.08);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#c0533d';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
    }
    if (!lejos) { // espuma y crestas solo de cerca: de lejos la costa horneada basta
    // espuma que respira alrededor de la costa
    ctx.save();
    ctx.strokeStyle = 'rgba(216,239,237,0.24)';
    ctx.lineWidth = 1;
    const pulso = 1.05 + Math.sin(t / 1100 + i.x * 0.3) * 0.02;
    const pts = suaviza(formaIsla(i), 2);
    ctx.beginPath();
    pts.forEach(([dx, dy], k) => {
      const X = cx + dx * pulso, Y = cy + dy * pulso;
      if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    ctx.closePath(); ctx.stroke();
    // crestas de ola alrededor (deterministas, derivan con el tiempo): solo al acercar
    if (cam.z >= 0.85) {
      ctx.lineWidth = 1;
      for (let q = 0; q < 5; q++) {
        const a = rIsla(i, 300 + q) * 6.2832;
        const rr = r * (1.32 + rIsla(i, 330 + q) * 0.4);
        const wx = cx + Math.cos(a) * rr, wy = cy + Math.sin(a) * rr * 0.8;
        const fase = Math.sin(t / 950 + q * 2.1 + i.x * 0.2) * 3;
        ctx.beginPath(); ctx.moveTo(wx - 4 + fase, wy); ctx.lineTo(wx + 3 + fase, wy); ctx.stroke();
      }
    }
    ctx.restore();
    }
    // humo vivo de chimeneas industriales (solo tiene sentido de cerca)
    if (i._chimeneas && cam.z >= 0.8) for (const [sx, sy] of i._chimeneas) {
      for (let q = 0; q < 3; q++) {
        const k = ((t / 1400 + q * 0.33) % 1);
        elVivo(cx + sx + Math.sin(t / 800 + q * 3) * 2.4, cy + sy - 4 - k * 14, (1.6 + k * 2.6), 'rgba(226,232,238,' + (0.4 * (1 - k)).toFixed(2) + ')');
      }
    }
    // bandera de facción: la tela ondea, el color lo manda el control del mundo
    if (i._flag && !lejos) {
      const [fx, fy] = i._flag;
      const fac = (MAPA._sim && MAPA._sim.control && MAPA._sim.control[i.id]) || '';
      const color = fac === 'ley' ? '#2b6cb0' : fac === 'tirano' ? '#7d3c98' : '#c9a13d'; // control real: ley/tirano/libre
      const onda = Math.sin(t / 300 + i.x) * 1.6;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx + fx, cy + fy);
      ctx.lineTo(cx + fx + 11, cy + fy + 1.4 + onda * 0.4);
      ctx.lineTo(cx + fx + 11, cy + fy + 5.4 + onda * 0.4);
      ctx.lineTo(cx + fx, cy + fy + 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.5; ctx.stroke();
    }
  }
  function elVivo(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

  // ── el capitán en el mapa: figura pixel a zoom cercano, cubo a lo lejos ──
  // el barco del JUGADOR: casco y vela con los colores de TU bandera del wizard,
  // estela espumosa, banderín propio y tu nombre — cuando navegás, tu barco te representa
  function dibujaBarcoJugador(sim, u, plan, t) {
    const F = u._bandera || {};
    const vela = F.acentoA || '#e6c356';
    const casco = F.acentoB || '#7a4a2a';
    const prog = clamp((sim.t - plan.t0) / Math.max(1, plan.dur), 0, 1);
    let wx, wy;
    if (plan.pts && plan.pts.length > 1) {
      const P = plan.pts;
      const lens = []; let total = 0;
      for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y) || 0.001; lens.push(L); total += L; }
      let dd = prog * total;
      wx = P[0].x; wy = P[0].y;
      for (let i = 0; i < lens.length; i++) {
        if (dd <= lens[i] || i === lens.length - 1) {
          const kk = clamp(dd / lens[i], 0, 1);
          wx = P[i].x + (P[i + 1].x - P[i].x) * kk;
          wy = P[i].y + (P[i + 1].y - P[i].y) * kk;
          break;
        }
        dd -= lens[i];
      }
    } else {
      wx = plan.x0 + (plan.x1 - plan.x0) * prog;
      wy = plan.y0 + (plan.y1 - plan.y0) * prog;
    }
    const bob = Math.sin(t / 260) * 1.1;
    ctx.save();
    ctx.translate(wx, wy + bob);
    // estela de espuma a popa
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-9, 1.6); ctx.quadraticCurveTo(-4.5, 2.8, 0, 1.9); ctx.stroke();
    // casco con tu color de banda
    ctx.fillStyle = casco; ctx.fillRect(-4.5, 0.2, 9, 2.7);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-4.5, 2.1, 9, 0.8);
    ctx.strokeStyle = 'rgba(30,22,12,0.55)'; ctx.lineWidth = 0.5; ctx.strokeRect(-4.5, 0.2, 9, 2.7);
    // mástil + vela ondeando con tu acento
    ctx.fillStyle = '#5b3f28'; ctx.fillRect(-0.4, -6.5, 0.8, 6.9);
    const onda = Math.sin(t / 200) * 0.8;
    ctx.fillStyle = vela;
    ctx.beginPath();
    ctx.moveTo(0.4, -6.2); ctx.quadraticCurveTo(4.4, -3.4 + onda, 0.6, -0.6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,22,12,0.4)'; ctx.lineWidth = 0.4; ctx.stroke();
    // banderín al tope
    ctx.fillStyle = vela;
    ctx.beginPath(); ctx.moveTo(0.4, -6.5); ctx.lineTo(2.7 + onda * 0.4, -5.7); ctx.lineTo(0.4, -4.9); ctx.closePath(); ctx.fill();
    ctx.restore();
    // tu nombre sobre el barco (el mismo chip del capitán)
    if (cam.z >= 0.8 && u.name) {
      const nombre = u.name;
      const s = 1;
      ctx.font = `600 ${(11 / cam.z).toFixed(1)}px Manrope, sans-serif`;
      const tw2 = ctx.measureText(nombre).width + 10 / cam.z, fh = 15 / cam.z;
      const bx = wx - tw2 / 2, by = wy - 13 - 20 / cam.z;
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, tw2, fh, 4 / cam.z); else ctx.rect(bx, by, tw2, fh);
      ctx.fillStyle = 'rgba(18,29,54,0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,180,26,0.45)'; ctx.lineWidth = 0.8 / cam.z; ctx.stroke();
      ctx.fillStyle = '#f0f6fc';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(nombre, wx, by + fh / 2);
      ctx.restore();
    }
  }

  MAPA.escalaCapitan = function (zoom, raza) {
    return 1.15 * clamp(2.6 / zoom, 0.65, 1.4) * (raza === 'giant' ? 1.32 : raza === 'tontatta' ? 0.72 : 1);
  };
  function avatarMundo(sim, t) {
    const u = sim && sim.user;
    // el interruptor 🚶 existe SOLO con tu isla bajo los pies y zoom de diorama
    // (avatarMundo corre desde las DOS rutas de render: la condición no puede vivir fuera)
    if (MAPA._btnCaminar) {
      MAPA._btnCaminar.hidden = !Boolean(u && u.isl && !sim._fusionAtSea && !(u.plan && u.plan.x1 != null) && cam.z >= DETALLE_Z);
    }
    if (!u) return;
    // EN EL MAR TU BARCO TE REPRESENTA: rumbo real, tu bandera, tu nombre.
    // Antes el capitán DESAPARECÍA al zarpar — el mundo se quedaba sin protagonista.
    if (u.plan && u.plan.x1 != null) { dibujaBarcoJugador(sim, u, u.plan, t); return; }
    if (!u.isl || sim._fusionAtSea) return;
    const isl = D.ISLA[u.isl];
    if (!isl) return;
    // el capitán PISA la isla: camina hacia el punto tocado (tap-to-walk), no flota
    let caminando = false;
    if (MAPA._caminar) {
      const dx = MAPA._caminar.x - u.pos.x, dy = MAPA._caminar.y - u.pos.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.015) { const paso = Math.min(d, 0.006); u.pos.x += (dx / d) * paso; u.pos.y += (dy / d) * paso; caminando = true; }
      else MAPA._caminar = null;
    }
    const pasoX = caminando && Math.floor(t / 150) % 2 ? 1 : -1;
    const px = isl.x + u.pos.x * isl.r * 0.7, py = isl.y + u.pos.y * isl.r * 0.5 + bobIsla(isl, t);
    const bob = caminando ? Math.sin(t / 150) * 0.16 : 0; // en tierra NO flota: solo el vaivén del paso
    ctx.save();
    if (cam.z >= DETALLE_Z) {
      // sombra + mini capitán en la MISMA tinta del mundo: outline, luz del norte,
      // ojos y sonrisa — proporción de héroe (algo más alto que una casa, nunca gigante)
      // TU apariencia del wizard manda — y ahora de VERDAD: la raza cambia el cuerpo,
      // la vestimenta elegida dibuja su propia silueta, el abrigo va encima.
      // UNA SOLA PALETA: los tonos son EXACTAMENTE las muestras que elegiste en el
      // creador (island_renderer / COLORES_SWATCH) — antes cada mapa tenía sus
      // propios hexes y tu capitán «no se parecía al que creé».
      const AP = u._apariencia || {};
      const RAZA = AP.race || 'human';
      const s = MAPA.escalaCapitan(cam.z, RAZA);
      const O = 'rgba(30,22,12,0.55)';
      const PIEL = { 'Clara': '#e4b991', 'Bronceada': '#b77a4b', 'Oscura': '#754b35' };
      const piel = (RAZA === 'fishman') ? '#7fb3c9' : (PIEL[AP.skin] || '#e4b991');
      const ROPA = { 'Escarlata': '#c23b2e', 'Rojo': '#a43d2e', 'Azul': '#2585a5', 'Celeste': '#5b8fa8', 'Turquesa': '#3fa896', 'Verde': '#4b8c55', 'Amarillo': '#d6a53c', 'Cobre': '#b06a3c', 'Marrón': '#483126', 'Vino': '#7a2f4a', 'Rosa': '#c26b8a', 'Violeta': '#6b4a7a', 'Negro': '#1c1b22', 'Blanco': '#e8e6e0' };
      const DEFECTO_OUTFIT = { 'chaleco-sol': '#a43d2e', 'uniforme-justicia': '#2585a5', 'chaqueta-viento': '#4b8c55', 'abrigo-travesia': '#1c1b22', 'cuero-loguetown': '#483126', 'kimono-wano': '#a43d2e', 'manto-voluntad': '#2585a5', 'gabardina-colmillo': '#1c1b22' };
      const ropa = ROPA[AP.outfitColor] || DEFECTO_OUTFIT[AP.outfit] || '#a43d2e';
      const coatC = (AP.coat && AP.coat !== 'Ninguno') ? (ROPA[AP.coat] || '#1c1b22') : null;
      const PELO = { 'Negro': '#1c1b22', 'Moreno': '#543320', 'Rubio': '#d6a53c', 'Rojo': '#a43d2e', 'Blanco': '#e8e6e0', 'Gris': '#b9c9c8', 'Verde': '#3d7a5c' };
      const pelo = PELO[AP.hair] || null;
      const OJOS = { 'Marrón': '#483126', 'Azul': '#2585a5', 'Verde': '#4b8c55', 'Gris': '#aab7bf' };
      const ojosC = OJOS[AP.eyes] || '#2b1c10';
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(px + 0.2 * s, py + 0.5 * s, 2.1 * s, 0.85 * s, 0, 0, 7);
      ctx.fillStyle = 'rgba(6,26,48,0.35)';
      ctx.fill();
      ctx.restore();
      // pantalón azul corto + botas con puntas: las piernas alternan al caminar (longlimb: más largas)
      const altoPant = (RAZA === 'longlimb') ? 1.5 : 1.15;
      ctx.fillStyle = '#3a5a8c'; ctx.fillRect(px - 1 * s + pasoX * 0.22 * s, py - 1.9 * s + bob, 0.95 * s, altoPant * s); ctx.fillRect(px + 0.05 * s - pasoX * 0.22 * s, py - 1.9 * s + bob, 0.95 * s, altoPant * s);
      ctx.fillStyle = '#4a3120'; ctx.fillRect(px - 1.1 * s + pasoX * 0.3 * s, py - 0.85 * s + bob, 1.05 * s, 0.85 * s); ctx.fillRect(px + 0.05 * s - pasoX * 0.3 * s, py - 0.85 * s + bob, 1.05 * s, 0.85 * s);
      ctx.strokeStyle = O; ctx.lineWidth = 0.35;
      ctx.strokeRect(px - 1.1 * s + pasoX * 0.3 * s, py - 0.85 * s + bob, 1.05 * s, 0.85 * s); ctx.strokeRect(px + 0.05 * s - pasoX * 0.3 * s, py - 0.85 * s + bob, 1.05 * s, 0.85 * s);
      // alas del cielo: detrás del cuerpo, blancas, de la raza que cayó del Mar Blanco
      if (RAZA === 'sky') {
        ctx.fillStyle = 'rgba(240,244,250,0.9)';
        ctx.beginPath(); ctx.moveTo(px - 1.2 * s, py - 3.6 * s + bob); ctx.lineTo(px - 2.6 * s, py - 5.4 * s + bob); ctx.lineTo(px - 1.1 * s, py - 4.9 * s + bob); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px + 1.2 * s, py - 3.6 * s + bob); ctx.lineTo(px + 2.6 * s, py - 5.4 * s + bob); ctx.lineTo(px + 1.1 * s, py - 4.9 * s + bob); ctx.closePath(); ctx.fill();
      }
      // torso: LA VESTIMENTA QUE ELEGISTE dibuja su propia silueta (ya no un chaleco genérico)
      const TX = px - 1.1 * s, TY = py - 3.7 * s + bob, TW = 2.2 * s, TH = 1.85 * s;
      const OUTFIT = AP.outfit || 'chaleco-sol';
      if (OUTFIT === 'uniforme-justicia') {
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW, TH);
        ctx.fillStyle = '#e8e4da'; ctx.fillRect(TX, TY, TW * 0.3, 0.5 * s); ctx.fillRect(TX + TW * 0.7, TY, TW * 0.3, 0.5 * s); // hombreras
        ctx.fillStyle = '#f6e05e'; for (let i = 0; i < 3; i++) ctx.fillRect(px - 0.15 * s, TY + 0.45 * s + i * 0.55 * s, 0.3 * s, 0.3 * s); // botones dorados
        ctx.strokeStyle = O; ctx.lineWidth = 0.35; ctx.strokeRect(TX, TY, TW, TH);
      } else if (OUTFIT === 'chaqueta-viento') {
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW, TH);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px - 0.08 * s, TY, 0.16 * s, TH); // cierre al medio
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY - 0.35 * s, TW, 0.4 * s); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(TX, TY - 0.35 * s, TW, 0.14 * s); // cuello alzado
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH);
      } else if (OUTFIT === 'abrigo-travesia') {
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW, TH + 0.95 * s); // largo: cubre el pantalón
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(px - 0.35 * s, TY, 0.7 * s, TH + 0.95 * s); // abertura central
        ctx.fillStyle = 'rgba(30,22,12,0.5)'; for (let i = 0; i < 3; i++) ctx.fillRect(px - 0.1 * s, TY + 0.3 * s + i * 0.6 * s, 0.2 * s, 0.22 * s);
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH + 0.95 * s);
      } else if (OUTFIT === 'kimono-wano') {
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW, TH + 0.4 * s);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(TX, TY, TW * 0.45, TH + 0.4 * s); // solapa cruzada a la usanza de Wano
        ctx.fillStyle = '#f6e05e'; ctx.fillRect(TX, TY + TH - 0.15 * s, TW, 0.42 * s); // obi dorado
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH + 0.4 * s);
      } else if (OUTFIT === 'cuero-loguetown') {
        ctx.fillStyle = '#3a3a44'; ctx.fillRect(TX, TY, TW, TH); // remera oscura debajo
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW * 0.3, TH); ctx.fillRect(TX + TW * 0.7, TY, TW * 0.3, TH); // cuero abierto
        ctx.fillStyle = '#4a3120'; ctx.fillRect(TX, TY + TH - 0.45 * s, TW, 0.45 * s); ctx.fillStyle = '#f6e05e'; ctx.fillRect(px - 0.25 * s, TY + TH - 0.42 * s, 0.5 * s, 0.38 * s); // cinturón con hebillas
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH);
      } else if (OUTFIT === 'manto-voluntad') {
        ctx.fillStyle = ropa; ctx.fillRect(TX - 0.75 * s, TY, TW + 1.5 * s, TH + 1.2 * s); // la capa es MÁS ancha que el cuerpo
        ctx.fillStyle = '#e8e4da'; ctx.fillRect(TX, TY + 0.2 * s, TW, TH - 0.2 * s); // camisa clara
        ctx.fillStyle = '#f6e05e'; ctx.fillRect(px - 0.3 * s, TY, 0.6 * s, 0.25 * s); // broche
        ctx.strokeStyle = O; ctx.strokeRect(TX - 0.75 * s, TY, TW + 1.5 * s, TH + 1.2 * s);
      } else if (OUTFIT === 'gabardina-colmillo') {
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW, TH + 0.95 * s);
        ctx.fillStyle = ropa; ctx.fillRect(TX - 0.15 * s, TY - 0.5 * s, 0.6 * s, 0.55 * s); ctx.fillRect(TX + TW - 0.45 * s, TY - 0.5 * s, 0.6 * s, 0.55 * s); // cuello parado
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(px - 0.3 * s, TY, 0.6 * s, TH + 0.95 * s);
        ctx.fillStyle = '#4a3120'; ctx.fillRect(TX, TY + TH - 0.5 * s, TW, 0.5 * s);
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH + 0.95 * s);
      } else { // chaleco-sol y desconocidos: camisa + chaleco abierto a los costados
        ctx.fillStyle = '#e8e4da'; ctx.fillRect(TX, TY, TW, TH);
        ctx.fillStyle = ropa; ctx.fillRect(TX, TY, TW * 0.32, TH); ctx.fillRect(TX + TW * 0.68, TY, TW * 0.32, TH);
        ctx.fillStyle = 'rgba(30,22,12,0.5)'; ctx.fillRect(px - 0.2 * s, TY + 0.35 * s, 0.4 * s, 0.4 * s); ctx.fillRect(px - 0.2 * s, TY + 1.15 * s, 0.4 * s, 0.4 * s);
        ctx.strokeStyle = O; ctx.strokeRect(TX, TY, TW, TH);
      }
      // EL ABRIGO ENCIMA si elegiste color propio: solapas largas que caen sobre el torso
      if (coatC) {
        ctx.fillStyle = coatC; ctx.fillRect(TX - 0.4 * s, TY, 0.72 * s, TH + 1.05 * s); ctx.fillRect(TX + TW - 0.32 * s, TY, 0.72 * s, TH + 1.05 * s);
        ctx.strokeStyle = O; ctx.strokeRect(TX - 0.4 * s, TY, 0.72 * s, TH + 1.05 * s); ctx.strokeRect(TX + TW - 0.32 * s, TY, 0.72 * s, TH + 1.05 * s);
      }
      // brazos con puños: la piel que ELEGISTE (y longlimb los estira de verdad)
      const ALTO_BRAZO = (RAZA === 'longlimb') ? 2.3 : 1.55;
      ctx.fillStyle = piel; ctx.fillRect(px - 1.6 * s, py - 3.5 * s + bob, 0.5 * s, ALTO_BRAZO * s); ctx.fillRect(px + 1.1 * s, py - 3.5 * s + bob, 0.5 * s, ALTO_BRAZO * s);
      ctx.fillStyle = piel; ctx.fillRect(px - 1.6 * s, py - 3.5 * s + ALTO_BRAZO * s + bob, 0.5 * s, 0.5 * s); ctx.fillRect(px + 1.1 * s, py - 3.5 * s + ALTO_BRAZO * s + bob, 0.5 * s, 0.5 * s);
      // cara: TU piel y TU mirada; el pelo sale si vas a pelo; la sonrisa manda
      ctx.fillStyle = piel; ctx.fillRect(px - 0.85 * s, py - 5 * s + bob, 1.7 * s, 1.35 * s);
      if (pelo && (AP.accessory === 'Ninguno' || AP.accessory === 'Bandana')) {
        ctx.fillStyle = pelo; ctx.fillRect(px - 0.9 * s, py - 5.3 * s + bob, 1.8 * s, 0.55 * s);
        ctx.fillRect(px - 0.95 * s, py - 4.95 * s + bob, 0.25 * s, 0.8 * s);
        ctx.fillRect(px + 0.7 * s, py - 4.95 * s + bob, 0.25 * s, 0.8 * s);
      }
      // TU raza se ve en la cara: branquias, tercer ojo, pelaje de mink
      if (RAZA === 'fishman') {
        ctx.strokeStyle = 'rgba(20,40,60,0.55)'; ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.moveTo(px - 0.65 * s, py - 3.6 * s + bob); ctx.lineTo(px - 0.65 * s, py - 3.35 * s + bob); ctx.moveTo(px - 0.3 * s, py - 3.6 * s + bob); ctx.lineTo(px - 0.3 * s, py - 3.35 * s + bob); ctx.moveTo(px + 0.3 * s, py - 3.6 * s + bob); ctx.lineTo(px + 0.3 * s, py - 3.35 * s + bob); ctx.stroke();
      }
      if (RAZA === 'threeeye') {
        ctx.fillStyle = '#e8e4da'; ctx.fillRect(px - 0.18 * s, py - 5.15 * s + bob, 0.36 * s, 0.22 * s);
        ctx.fillStyle = ojosC; ctx.fillRect(px - 0.05 * s, py - 5.1 * s + bob, 0.1 * s, 0.14 * s);
      }
      if (RAZA === 'mink') {
        const pelaje = pelo || '#c9a86a';
        ctx.fillStyle = pelaje;
        ctx.beginPath(); ctx.moveTo(px - 0.9 * s, py - 5.2 * s + bob); ctx.lineTo(px - 0.75 * s, py - 6.3 * s + bob); ctx.lineTo(px - 0.35 * s, py - 5.25 * s + bob); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px + 0.9 * s, py - 5.2 * s + bob); ctx.lineTo(px + 0.75 * s, py - 6.3 * s + bob); ctx.lineTo(px + 0.35 * s, py - 5.25 * s + bob); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = ojosC; ctx.fillRect(px - 0.55 * s, py - 4.6 * s + bob, 0.35 * s, 0.45 * s); ctx.fillRect(px + 0.2 * s, py - 4.6 * s + bob, 0.35 * s, 0.45 * s);
      ctx.fillStyle = '#2b1c10'; ctx.fillRect(px - 0.15 * s, py - 3.95 * s + bob, 0.3 * s, 0.16 * s);
      // los detalles que ELEGISTE: aretes, cicatriz, collar o aro de metal
      const det = AP.detail || 'Ninguno';
      if (det === 'Aretes') { ctx.fillStyle = '#f6e05e'; ctx.fillRect(px - 1 * s, py - 4.2 * s + bob, 0.18 * s, 0.18 * s); ctx.fillRect(px + 0.82 * s, py - 4.2 * s + bob, 0.18 * s, 0.18 * s); }
      if (det === 'Cicatriz') { ctx.strokeStyle = 'rgba(176,58,58,0.85)'; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.moveTo(px - 0.5 * s, py - 4.95 * s + bob); ctx.lineTo(px + 0.1 * s, py - 4.1 * s + bob); ctx.stroke(); }
      if (det === 'Collar') { ctx.fillStyle = '#f6e05e'; ctx.fillRect(px - 0.5 * s, TY + 0.15 * s, 0.2 * s, 0.2 * s); ctx.fillRect(px - 0.1 * s, TY + 0.1 * s, 0.2 * s, 0.2 * s); ctx.fillRect(px + 0.3 * s, TY + 0.15 * s, 0.2 * s, 0.2 * s); }
      if (det === 'Aro de metal') { ctx.strokeStyle = 'rgba(246,224,94,0.7)'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.arc(px, TY + TH / 2, 1.4 * s, 0, 7); ctx.stroke(); }
      // cabeza: el sombrero que ELEGISTE — paja, bandana, tricornio, gorra, capucha o tu pelo
      const acc = AP.accessory || 'Sombrero de paja';
      if (acc === 'Sombrero de paja') {
        ctx.fillStyle = '#e6c356'; ctx.fillRect(px - 1.55 * s, py - 5.7 * s + bob, 3.1 * s, 0.75 * s);
        ctx.fillStyle = '#b03a3a'; ctx.fillRect(px - 1.55 * s, py - 5.05 * s + bob, 3.1 * s, 0.4 * s);
        ctx.fillStyle = '#e6c356'; ctx.fillRect(px - 0.95 * s, py - 6.35 * s + bob, 1.9 * s, 0.65 * s);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(px - 1.55 * s, py - 5.7 * s + bob, 3.1 * s, 0.22 * s);
        ctx.strokeStyle = O;
        ctx.strokeRect(px - 1.55 * s, py - 5.7 * s + bob, 3.1 * s, 1.1 * s); ctx.strokeRect(px - 0.95 * s, py - 6.35 * s + bob, 1.9 * s, 0.65 * s);
      } else if (acc === 'Bandana') {
        ctx.fillStyle = '#b03a3a'; ctx.fillRect(px - 0.95 * s, py - 5.6 * s + bob, 1.9 * s, 0.6 * s);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(px - 0.95 * s, py - 5.6 * s + bob, 1.9 * s, 0.2 * s);
        ctx.strokeStyle = O; ctx.strokeRect(px - 0.95 * s, py - 5.6 * s + bob, 1.9 * s, 0.6 * s);
      } else if (acc === 'Tricornio') {
        ctx.fillStyle = '#2b2b33'; ctx.fillRect(px - 1.5 * s, py - 5.7 * s + bob, 3 * s, 0.55 * s);
        ctx.fillRect(px - 0.85 * s, py - 6.25 * s + bob, 1.7 * s, 0.6 * s);
        ctx.fillStyle = '#f6e05e'; ctx.fillRect(px - 0.3 * s, py - 5.95 * s + bob, 0.6 * s, 0.22 * s);
        ctx.strokeStyle = O; ctx.strokeRect(px - 1.5 * s, py - 5.7 * s + bob, 3 * s, 0.55 * s);
      } else if (acc === 'Gorra marina') {
        ctx.fillStyle = '#e8e4da'; ctx.fillRect(px - 1 * s, py - 5.85 * s + bob, 2 * s, 0.75 * s);
        ctx.fillStyle = '#2c5f9e'; ctx.fillRect(px - 1 * s, py - 5.25 * s + bob, 2 * s, 0.35 * s);
        ctx.strokeStyle = O; ctx.strokeRect(px - 1 * s, py - 5.85 * s + bob, 2 * s, 0.75 * s);
      } else if (acc === 'Capucha') {
        ctx.fillStyle = ropa; ctx.fillRect(px - 1.1 * s, py - 5.9 * s + bob, 2.2 * s, 1.5 * s);
        ctx.fillStyle = piel; ctx.fillRect(px - 0.6 * s, py - 5 * s + bob, 1.2 * s, 0.85 * s);
        ctx.strokeStyle = O; ctx.strokeRect(px - 1.1 * s, py - 5.9 * s + bob, 2.2 * s, 1.5 * s);
      }
      ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.arc(px, py - 2.6 * s + bob, 3.6 * s + Math.sin(t / 300) * 0.5, 0, 7); ctx.stroke();
      // nombre flotante sobre el capitán: chip oscuro redondeado, texto legible a todo zoom
      const nombre = (u.name || 'Capitán');
      ctx.font = `600 ${(11 / cam.z).toFixed(1)}px Manrope, sans-serif`;
      const tw2 = ctx.measureText(nombre).width + 10 / cam.z, fh = 15 / cam.z;
      const bx = px - tw2 / 2, by = py - 7.6 * s - 20 / cam.z;
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, tw2, fh, 4 / cam.z); else ctx.rect(bx, by, tw2, fh);
      ctx.fillStyle = 'rgba(18,29,54,0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,180,26,0.45)'; ctx.lineWidth = 0.8 / cam.z; ctx.stroke();
      ctx.fillStyle = '#f0f6fc';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(nombre, px, by + fh / 2);
      ctx.restore();
      // LA NUBE DE ACCIONES: qué está haciendo el capitán AHORA. El sim lo narra
      // de verdad («En la taberna», «Navegando a Wano», «Descansa») y la nube
      // flota sobre el nombre con colita apuntando a su dueño — saber qué hace
      // tu avatar sin abrir un solo panel
      const act = u.act || (MAPA._caminar ? 'Caminando por la isla' : '');
      // la nube NO aparece de golpe: entra y sale como una olita (lerp por frame)
      // con la última actividad retenida mientras se desvanece — nunca un pop seco
      const _n = MAPA._nube || (MAPA._nube = { a: 0, txt: '' });
      _n.a += ((act ? 1 : 0) - _n.a) * 0.14;
      if (act) _n.txt = act;
      if (_n.a > 0.02) {
        const txt = _n.txt.length > 26 ? _n.txt.slice(0, 25) + '…' : _n.txt;
        ctx.font = `600 ${(11 / cam.z).toFixed(1)}px Manrope, sans-serif`;
        const aw = ctx.measureText(txt).width + 14 / cam.z, ah = 17 / cam.z;
        const sube = (1 - _n.a) * 5 / cam.z; // al aparecer flota desde abajo, al irse sube
        const abx = px - aw / 2, aby = by - ah - 7 / cam.z - sube;
        ctx.save();
        ctx.globalAlpha = Math.min(1, _n.a * 1.1);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(abx, aby, aw, ah, 6 / cam.z); else ctx.rect(abx, aby, aw, ah);
        ctx.fillStyle = 'rgba(244,246,250,0.93)'; // nube de papel claro: responde a la tinta oscura del chip de nombre
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,44,70,0.45)'; ctx.lineWidth = 0.8 / cam.z; ctx.stroke();
        ctx.beginPath(); // la colita de la nube, hacia el capitán
        ctx.moveTo(px - 3.5 / cam.z, aby + ah);
        ctx.lineTo(px, aby + ah + 5 / cam.z);
        ctx.lineTo(px + 3.5 / cam.z, aby + ah);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1d2c44';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, px, aby + ah / 2 + 0.5 / cam.z);
        ctx.restore();
      }
    } else {
      dibujaCubo(px, py);
      ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(px, py - 5, 12 + Math.sin(t / 300) * 2, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  MAPA.avatarMundo = avatarMundo;
  MAPA.edificiosIsla = edificiosIsla; // las casas del layout (la noche enciende sus ventanas)
  MAPA.layoutIsla = layoutIsla;       // el layout canónico compartido por todo el arte

  function sombraIsla(i, ox) {
    ctx.beginPath();
    ctx.ellipse(i.x + ox + 2, i.y + i.r * 0.5 + 8, i.r * 1.25, i.r * 0.7, 0, 0, 7);
    ctx.fillStyle = 'rgba(4,12,26,0.5)'; ctx.fill();
  }

  // La tierra permanece fija; solo las islas del cielo flotan.
  function bobIsla(i, t) {
    return i.cielo || i.tema === 'nubes' ? Math.sin(t / 2800 + i.x * 0.13) * 3 - 3 : 0;
  }
  MAPA.bobIsla = bobIsla;

  // ── pintaIslaConVida: flotación + resaltado al pasar el cursor ──
  // Un solo envoltorio para mapa base y GFX: bajo el cursor la isla crece un
  // 3.5% con suavizado y su bajío se enciende (luz de agua poco profunda).
  function pintaIslaConVida(i, off, t) {
    if (i.id === 'reverse' && G.MAR) {
      dibujaIsla(i, off, t);
      if (window.HUELLAS) window.HUELLAS.pinta(ctx, i, i.x + off, i.y, i.r, t, MAPA._sim, cam.z >= DETALLE_Z * 0.6, false);
      return;
    }
    const hov = MAPA._hoverIsla === i;
    // escala de hover suavizada (lerp por frame: entra y sale sin salto)
    i._hs = (i._hs || 1) + ((hov ? 1.035 : 1) - (i._hs || 1)) * 0.12;
    const cx = i.x + off, cy = i.y, r = i.r;
    if (hov) {
      const pulso = 1 + Math.sin(t / 500) * 0.03;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.55 * pulso, r * 1.22 * pulso, 0, 0, 7);
      ctx.fillStyle = 'rgba(140,215,255,0.28)'; ctx.fill();
      ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, bobIsla(i, t));
    if (i._hs !== 1) {
      ctx.translate(cx, cy); ctx.scale(i._hs, i._hs); ctx.translate(-cx, -cy);
    }
    dibujaIsla(i, off, t);
    pintaVidaIsla(i, cx, cy, r, t); // aves en órbita, humo de chimeneas, el hito de la isla
    if (window.HUELLAS) window.HUELLAS.pinta(ctx, i, cx, cy, r, t, MAPA._sim, cam.z >= DETALLE_Z * 0.6, i.id === 'ohara' || i.id === 'arabasta'); // lo que el mundo le hizo a la isla
    ctx.restore();
  }
  MAPA.pintaIslaConVida = pintaIslaConVida;

  // ══ LA VIDA DE LA ISLA: efectos vivos alrededor del sprite cacheado ══
  // El sprite es arte quieto por diseño (pre-render LRU); la vida va ENCIMA por frame:
  // espuma costera, gaviotas y humo.
  function pintaVidaIsla(i, cx, cy, r, t) {
    const h0 = rIsla(i, 900) * 6.2832;
    // gaviotas del puerto: dos a veces, una a veces — nunca un rebaño previsible
    const nAves = rIsla(i, 910) > 0.25 ? 2 : 1;
    for (let a = 0; a < nAves; a++) {
      const fase = t / (2600 + a * 900) + h0 + a * 3.1;
      const ax = cx + Math.cos(fase) * r * 1.5, ay = cy + Math.sin(fase) * r * 0.55 - r * 1.15 - Math.sin(t / 700 + a) * 1.5;
      const bat = Math.sin(t / 120 + a * 2) * 1.6;
      ctx.strokeStyle = 'rgba(28,36,52,0.75)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(ax - 2.6, ay + bat); ctx.lineTo(ax, ay); ctx.lineTo(ax + 2.6, ay + bat);
      ctx.stroke();
    }
    // a zoom de diorama: humo y faroles encendidos de noche
    if (cam.z < DETALLE_Z) return;
    const casas = (layoutIsla(i).casas || []).slice(0, 3);
    const noche = esNoche();
    for (let q = 0; q < casas.length; q++) {
      const c = casas[q];
      for (let k = 0; k < 3; k++) {
        const fase = (t / 2000 + q * 0.33 + k * 0.11 + rIsla(i, 920 + q)) % 1;
        const hx = cx + c.x + k * 1.4 + fase * 2.2;
        const hy = cy + c.wy - fase * 7;
        ctx.beginPath();
        ctx.arc(hx, hy, 0.9 + fase * 1.5, 0, 7);
        ctx.fillStyle = 'rgba(226,232,240,' + (0.4 * (1 - fase)).toFixed(3) + ')';
        ctx.fill();
      }
      if (noche) { // la noche calienta: halo ámbar sobre cada chimenea
        ctx.beginPath();
        ctx.arc(cx + c.x, cy + c.wy, 3.2, 0, 7);
        ctx.fillStyle = 'rgba(246,200,90,' + (0.16 + Math.sin(t / 300 + q) * 0.05).toFixed(3) + ')';
        ctx.fill();
      }
    }
  }

  // ── hover: isla bajo el cursor (resalta y pone el cursor de mano) ──
  function contieneIsla(i, wx, wy, off, margen) {
    if (i.id === 'reverse' && G.MAR) {
      const dx = (wx - i.x - off) / (78 + margen), dy = (wy - i.y) / (75 + margen);
      return dx * dx + dy * dy < 1;
    }
    return dist(wx, wy, i.x + off, i.y) < Math.max(14, i.r + margen);
  }
  const islaEn = (wx, wy) => {
    for (const i of D.ISLAS) {
      if (i.oculta) continue;
      for (const off of [0, -D.W, D.W]) {
        if (contieneIsla(i, wx, wy, off, 10)) return i;
      }
    }
    return null;
  };
  MAPA.islaEn = islaEn;

  // Las VENTANAS que enciende la noche son las de las casas reales del LAYOUT:
  // la misma lista que pinta el sprite, casa por casa, con la altura de su ventana.
  function edificiosIsla(i) {
    return layoutIsla(i).casas;
  }

  // anillo blanco punteado girando en islas con evento activo;
  // al acercar se hace sutil: avisa sin tapar el arte de la isla
  function anilloIsla(i, ox, t) {
    if (!eventoIsl.has(i.id)) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.32, 1 - (cam.z - 1.1) / 1.1);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 5]); ctx.lineDashOffset = -t / 80;
    ctx.beginPath(); ctx.arc(i.x + ox, i.y, i.r * 1.9, 0, 7); ctx.stroke();
    ctx.restore();
  }

  // En la vista general el arte respira: los nombres aparecen al seleccionar,
  // pasar el cursor o al acercar a sedes importantes.
  function rotulable(i) {
    return i === selIsl || i === MAPA._enfocada || i === MAPA._hoverIsla ||
      (cam.z >= 0.95 && (i.base || i.tribunal || i.cuartel || i.natal));
  }

  // ── Modo inmersión: al acercar el zoom el HUD se retira (clase mil-cine en <body>)
  //    y queda SOLO la isla en pixel art, sin interferencia de nada. La píldora
  //    "Alejar" (o la lupa / la pinza) te devuelve. Histéresis: entra a 2.0, sale a 1.7. ──
  const CINE_ENTRA = 2.0, CINE_SALE = 1.7;
  let cineActivo = false;
  MAPA.enCine = () => cineActivo;
  function muestraNombreCine() {
    const el = MAPA._cineNombre;
    if (!el) return;
    const sm = MAPA._sim;
    // nombre honesto: la isla encuadrada, o la más cercana a la cámara (llegues como llegues)
    let isla = selIsl || MAPA._enfocada || null;
    if (!isla) {
      let mejorD = 1e18;
      for (const i of D.ISLAS) {
        if (i.oculta) continue;
        const dx = distX(i.x - cam.x), d = dx * dx + (i.y - cam.y) * (i.y - cam.y);
        if (d < mejorD) { mejorD = d; isla = i; }
      }
      if (isla && mejorD > 260 * 260) isla = null; // demasiado lejos: no hay isla protagonizando
    }
    if (!isla) isla = (sm && sm.user && D.ISLA[sm.user.isl]) || null;
    if (!isla) return;
    el.textContent = isla.n;
    el.classList.add('ver');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('ver'), 2800);
  }
  function actualizaCine() {
    const cine = cam.z >= (cineActivo ? CINE_SALE : CINE_ENTRA);
    if (cine === cineActivo) return;
    cineActivo = cine;
    document.body.classList.toggle('mil-cine', cine);
    if (cine) muestraNombreCine();
  }
  // GFX sustituye el render del mar: expone el easing de la lupa y el vigilante
  // del modo inmersión para que la capa mejorada los llame en cada frame
  MAPA.actualizaCinePublica = actualizaCine;
  MAPA.pasaZoomPublica = function (t) { pasaZoom(t); };
  MAPA.cancelaVueloPublica = function () { cancelaVuelo(); }; // el teclado panea sin pelear con un vuelo

  // Marcas del mundo sobre cada isla: secretos sin descubrir (?) y Cubos Rojos hallados.
  // Tamaño compensado por zoom: se ven igual de chicos en pantalla a cualquier escala.
  MAPA.marcasIsla = function (c2, i, t, ox) {
    const sm = MAPA._sim;
    if (!sm) return;
    const s = 1 / cam.z;
    const sec = sm.secretos && sm.secretos[i.id];
    if (sec && !sec.descubierto) {
      const pul = 7 + Math.sin(t / 380 + i.x * 1.7) * 1.6;
      c2.save();
      c2.globalAlpha = 0.9;
      c2.fillStyle = '#1d3a63'; c2.strokeStyle = '#f6e05e'; c2.lineWidth = 1.6 * s;
      c2.beginPath(); c2.arc(i.x + ox, i.y - i.r - 16 * s, pul * s, 0, 7); c2.fill(); c2.stroke();
      c2.fillStyle = '#f6e05e'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
      c2.font = 'bold ' + (13 * s) + 'px ui-sans-serif, system-ui, sans-serif';
      c2.fillText('?', i.x + ox, i.y - i.r - 16 * s);
      c2.restore();
    }
    const cb = sm.cubos && sm.cubos[i.id];
    if (cb && cb.hallado) {
      const y = i.y - i.r - 14 * s + Math.sin(t / 600 + i.x) * 1.5 * s;
      c2.save();
      c2.fillStyle = '#8a2b22'; c2.fillRect(i.x + ox - 6 * s, y - 6 * s, 12 * s, 12 * s);
      c2.fillStyle = '#e74c3c'; c2.fillRect(i.x + ox - 6 * s, y - 6 * s, 12 * s, 5 * s);
      c2.strokeStyle = 'rgba(0,0,0,0.35)'; c2.lineWidth = 1 * s;
      c2.strokeRect(i.x + ox - 6 * s, y - 6 * s, 12 * s, 12 * s);
      c2.restore();
    }
  };

  function dibujaIsla(i, ox, t) {
    // UN SOLO ARTISTA a todo zoom: la MISMA isla pixel-art (sprite) de lejos a cerca.
    // El acercamiento no cambia de dibujo: el arte escala y gana nitidez —
    // así la entrada a la isla es un adentrarse real, sin salto ni cambio de artista.
    if (i.id !== 'reverse' || !G.MAR) pintaIslaDetalle(i, ox, t);
    anilloIsla(i, ox, t);
    if (selIsl === i) {
      ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (i.id === 'reverse' && G.MAR) ctx.ellipse(i.x + ox, i.y, 85, 82, 0, 0, 7);
      else ctx.arc(i.x + ox, i.y, i.r + 7, 0, 7);
      ctx.stroke();
    }
    MAPA.marcasIsla(ctx, i, t, ox);
    // islas del cielo: puff de nubes sosteniendo la isla (Skypiea y compañía)
    if (i.cielo || i.id === 'skypiea') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const bob = Math.sin(t / 1100 + i.x) * 2;
      ctx.beginPath(); ctx.ellipse(i.x + ox - 14, i.y + i.r + 10 + bob, 16, 6, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(i.x + ox + 16, i.y + i.r + 13 - bob, 20, 7, 0, 0, 7); ctx.fill();
    }
  }
  MAPA.dibujaIslaPublica = dibujaIsla;

  // tormenta: disco de mala fama + espiral de viento girando + destello eléctrico ocasional
  function pintaTormenta(s, t) {
    ctx.fillStyle = 'rgba(24,36,56,0.5)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(t / 650);
    ctx.strokeStyle = 'rgba(190,210,255,0.5)';
    ctx.lineWidth = 2;
    for (const br of [0.38, 0.62, 0.85]) {
      ctx.beginPath();
      ctx.arc(0, 0, s.r * br, 0, 2.4);
      ctx.stroke();
    }
    if (Math.sin(t / 260 + s.x * 0.7) > 0.93) {
      ctx.strokeStyle = 'rgba(255,255,214,0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-s.r * 0.28, -s.r * 0.42);
      ctx.lineTo(s.r * 0.08, -s.r * 0.05);
      ctx.lineTo(-s.r * 0.06, s.r * 0.05);
      ctx.lineTo(s.r * 0.24, s.r * 0.44);
      ctx.stroke();
    }
    ctx.restore();
  }

  function dibujaBarco(s, sim, t) {
    let x, y, ang;
    if (s.state === 'navegando' && s.plan) {
      const k = clamp((sim.t - s.plan.t0) / Math.max(1, s.plan.dur), 0, 1);
      if (s.plan.pts && s.plan.pts.length > 1) {
        // ruta doblada por el portal: el barco navega CADA tramo (montaña/buceo)
        const P = s.plan.pts;
        const lens = []; let total = 0;
        for (let i = 0; i < P.length - 1; i++) { const L = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y) || 0.001; lens.push(L); total += L; }
        let dd = k * total, seg = lens.length - 1, kk = 1;
        for (let i = 0; i < lens.length; i++) { if (dd <= lens[i]) { seg = i; kk = dd / lens[i]; break; } dd -= lens[i]; }
        x = P[seg].x + (P[seg + 1].x - P[seg].x) * kk;
        y = P[seg].y + (P[seg + 1].y - P[seg].y) * kk;
        ang = Math.atan2(P[seg + 1].y - P[seg].y, P[seg + 1].x - P[seg].x);
      } else {
      const x0 = s.plan.x0, x1 = s.plan.x1;
      let dx = x1 - x0;
      if (Math.abs(dx) > D.W / 2) { // ruta que cruza el borde: interpola por el lado corto
        const sx = dx > 0 ? -D.W : D.W;
        x = ((x0 + dx * k + sx + D.W) % D.W);
      } else x = x0 + dx * k;
      y = s.plan.y0 + (s.plan.y1 - s.plan.y0) * k;
      ang = Math.atan2(s.plan.y1 - s.plan.y0, dx + (Math.abs(dx) > D.W / 2 ? (dx > 0 ? -D.W : D.W) : 0));
      }
    } else {
      const isl = D.ISLA[s.isl]; if (!isl) return;
      // anclado en el AGUA, fuera del bajío: nunca encima de la arena ni del muelle
      const lado = (s.id % 2) ? 1 : -1;
      x = isl.x + lado * (isl.r * 1.45 + 14) + Math.sin(t / 800 + s.id) * 3;
      y = isl.y + isl.r * 0.55 + 14;
      ang = lado > 0 ? 0 : Math.PI;
    }
    s._px = x; s._py = y;
    y += Math.sin(t / 700 + s.id * 1.7) * 0.9; // balanceo: ningún barco quieto en el agua
    if (s.state === 'navegando') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 9, y - Math.sin(ang) * 9); ctx.lineTo(x - Math.cos(ang) * 16, y - Math.sin(ang) * 16); ctx.stroke();
    }
    // Casco, vela y bandera con silueta legible incluso en el mapa general.
    ctx.save(); ctx.translate(x, y);
    if (Math.cos(ang) < 0) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(5,26,43,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 3.5, 7.5, 2.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#694531'; ctx.strokeStyle = '#362d2b'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-7, -1.5); ctx.lineTo(7, -1.5); ctx.lineTo(4.5, 3); ctx.lineTo(-4.5, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c3935b'; ctx.fillRect(-5.4, -1.7, 10.8, 1);
    ctx.strokeStyle = '#503d31'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-1, -1.5); ctx.lineTo(-1, -12); ctx.stroke();
    ctx.fillStyle = '#f4e8c9';
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(6, -8, 4.5, -3); ctx.lineTo(0, -3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(85,67,48,0.6)'; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.fillStyle = s.crew >= 0 && sim.crews[s.crew] ? '#ba5346' : '#c6a45e';
    ctx.beginPath(); ctx.moveTo(-1, -12); ctx.lineTo(3, -11); ctx.lineTo(-1, -9.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ruido determinista (semilla fija) para texturas de la capa base
  function ruido(k) { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

  // ── Capa base: océano texturizado, Franjas de Calma, Gran Ruta y Muralla Roja como continente ──
  function crearBase() {
    MAPA._nCrea=(MAPA._nCrea||0)+1;
    const esc = D.W > 2000 ? 1.4 : 2;
    const cb = document.createElement('canvas');
    cb.width = Math.round(D.W * esc); cb.height = Math.round(D.H * esc);
    const c = cb.getContext('2d');
    c.scale(esc, esc);
    // océano VIVO: gradiente de profundidad norte→sur + fondos irregulares +
    // grano dither — el mar deja de ser un rectángulo plano y gana relieve cartográfico
    const marBase = c.createLinearGradient(0, 0, 0, D.H);
    marBase.addColorStop(0, '#173746');
    marBase.addColorStop(0.28, '#245465');
    marBase.addColorStop(0.52, '#2b6671');
    marBase.addColorStop(0.76, '#214b5c');
    marBase.addColorStop(1, '#163440');
    c.fillStyle = marBase;
    c.fillRect(0, 0, D.W, D.H);
    // manchas amplias, deterministas y sutiles: el océano mantiene su azul claro.
    for (let q = 0; q < 26; q++) {
      const bx = ruido(q * 13.7 + 3) * D.W, by = ruido(q * 7.9 + 11) * D.H;
      const br = 120 + ruido(q * 5.3) * 260;
      const g = c.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(83,139,145,0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(bx, by, br, br * 0.72, 0, 0, 7); c.fill();
    }
    // grano casi imperceptible: evita que la superficie compita con las islas.
    for (let q = 0; q < 3000; q++) {
      const px = ruido(q * 1.37) * D.W, py = ruido(q * 2.77 + 41) * D.H;
      c.fillStyle = 'rgba(255,255,255,0.018)';
      c.fillRect(px, py, 1.4, 1.4);
    }
    c.lineWidth = 1.2;
    for (let q = 0; q < 1050; q++) {
      const x = ruido(q * 3.17 + 71) * D.W, y = ruido(q * 7.31 + 19) * D.H;
      if ((y >= D.CB_T && y <= D.GL_Y0) || (y >= D.GL_Y1 && y <= D.CB_B)) continue;
      const n = ruido(q * 11.9 + 3), len = 3 + n * 12;
      const bend = (ruido(q * 17.3) - 0.5) * 5;
      c.strokeStyle = 'rgba(255,255,255,' + (0.035 + n * 0.075).toFixed(3) + ')';
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + len * 0.48, y + bend, x + len, y + bend * 0.2);
      c.stroke();
    }
    // ── Franjas de Calma: agua estancada verde-azulada, sin olas ──
    for (const [a, b] of [[D.CB_T, D.GL_Y0], [D.GL_Y1, D.CB_B]]) {
      const aguaQuietud = c.createLinearGradient(0, a, 0, b);
      aguaQuietud.addColorStop(0, 'rgba(5,31,43,0.86)');
      aguaQuietud.addColorStop(0.18, 'rgba(7,48,57,0.75)');
      aguaQuietud.addColorStop(0.5, 'rgba(9,58,65,0.72)');
      aguaQuietud.addColorStop(0.82, 'rgba(7,45,55,0.76)');
      aguaQuietud.addColorStop(1, 'rgba(4,30,42,0.88)');
      c.fillStyle = aguaQuietud;
      c.fillRect(0, a, D.W, b - a);
      for (let q = 0; q < 20; q++) {
        const x = ruido(q * 17.1 + a) * D.W;
        const y = a + ruido(q * 9.7 + b) * (b - a);
        const r = 70 + ruido(q * 4.3 + a) * 130;
        const glint = c.createRadialGradient(x, y, 0, x, y, r);
        glint.addColorStop(0, 'rgba(213,245,236,0.055)');
        glint.addColorStop(1, 'rgba(213,245,236,0)');
        c.fillStyle = glint;
        c.beginPath(); c.ellipse(x, y, r, 7 + r * 0.08, ruido(q * 12.1), 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(190,224,220,0.22)'; c.lineWidth = 1.2; c.setLineDash([18, 24]);
      c.beginPath(); c.moveTo(0, a + 1); c.lineTo(D.W, a + 1); c.moveTo(0, b - 1); c.lineTo(D.W, b - 1); c.stroke();
      c.setLineDash([]);
    }
    // ── Gran Ruta: corredor más claro, sin cuadrícula ni retícula ──
    const corrienteCentral = c.createLinearGradient(0, D.GL_Y0, 0, D.GL_Y1);
    corrienteCentral.addColorStop(0, 'rgba(135,207,219,0.025)');
    corrienteCentral.addColorStop(0.5, 'rgba(135,207,219,0.11)');
    corrienteCentral.addColorStop(1, 'rgba(135,207,219,0.025)');
    c.fillStyle = corrienteCentral;
    c.fillRect(0, D.GL_Y0, D.W, D.GL_Y1 - D.GL_Y0);
    // dos caracteres, una ruta: el Nuevo Mundo corre más bravo y oscuro; el Paraíso
    // trae luz cálida de aguas navegables (sin retícula: el mar no es una planilla)
    const caosG = c.createLinearGradient(0, 0, D.RL_X - 60, 0);
    caosG.addColorStop(0, 'rgba(6,20,42,0.20)'); caosG.addColorStop(1, 'rgba(6,20,42,0)');
    c.fillStyle = caosG; c.fillRect(0, D.GL_Y0, D.RL_X - 60, D.GL_Y1 - D.GL_Y0);
    const parG = c.createLinearGradient(D.RL_X + 60, 0, D.W, 0);
    parG.addColorStop(0, 'rgba(255,242,204,0)'); parG.addColorStop(1, 'rgba(255,242,204,0.06)');
    c.fillStyle = parG; c.fillRect(D.RL_X + 60, D.GL_Y0, D.W - D.RL_X - 60, D.GL_Y1 - D.GL_Y0);
    // ── Muralla Roja: cordillera rugosa de polo a polo — EL MISMO relieve que el globo ──
    const x0 = D.RL_X, paso = 12;
    const bordeMuro = (dir) => {
      const pts = [];
      for (let y = -paso; y <= D.H + paso; y += paso) {
        const w = (26 + ruido(y * 0.07 + (dir > 0 ? 5 : 9)) * 30) * (1 + 0.22 * Math.sin((y / D.H) * 6));
        pts.push([x0 + dir * w + Math.sin((y / D.H) * 9 + 1.7) * 14 + (ruido(y * 0.11) - 0.5) * 16, y]);
      }
      return pts;
    };
    const izqM = bordeMuro(-1), derM = bordeMuro(1);
    pintaRelieve(c, [...izqM, ...derM.reverse()], 23);
    // ── El anillo continúa: SEGUNDA franja de la Muralla Roja en el costurero del mapa ──
    // (la Red Line rodea el mundo: en el mapa plano se ve dos veces, como en la referencia)
    const hw2 = 20;
    for (const xs of [0, D.W]) {
      const pts = [];
      for (let y = 0; y <= D.H; y += paso) pts.push([xs - hw2 + (ruido(y / paso + 900) - 0.5) * 8, y]);
      for (let y = D.H; y >= 0; y -= paso) pts.push([xs + hw2 + (ruido(y / paso + 1300) - 0.5) * 8, y]);
      pintaRelieve(c, pts, 37);
    }
    // Guardar solo la superficie: los rótulos y el marco no son parte del planeta.
    const superficie = document.createElement('canvas');
    superficie.width = 1300; superficie.height = 700;
    const superficieCtx = superficie.getContext('2d', { willReadFrequently: true });
    superficieCtx.drawImage(cb, 0, 0, superficie.width, superficie.height);
    if (G.MAR && G.MAR.pintaMonte) {
      superficieCtx.save();
      superficieCtx.scale(superficie.width / D.W, superficie.height / D.H);
      G.MAR.pintaMonte(superficieCtx, 0);
      superficieCtx.restore();
    }
    MAPA._superficieGlobo = superficieCtx.getImageData(0, 0, superficie.width, superficie.height);
    c.textAlign = 'center';
    c.font = '600 26px Georgia, serif'; c.fillStyle = 'rgba(255,255,255,0.30)';
    c.fillText('M A R   D E L   N O R T E', 650, 250);
    c.fillText('M A R   D E L   E S T E', 1950, 250);
    c.fillText('M A R   D E L   O E S T E', 650, 1190);
    c.fillText('M A R   D E L   S U R', 1950, 1190);
    c.font = '700 26px Georgia, serif'; c.fillStyle = 'rgba(255,244,214,0.34)';
    c.fillText('N U E V O   M U N D O', 650, D.GL_Y0 + 105);
    c.fillText('P A R A Í S O', 1950, D.GL_Y0 + 105);
    c.font = '600 13px Georgia, serif'; c.fillStyle = 'rgba(238,246,242,0.55)';
    for (let x = 450; x < D.W; x += 900) {
      c.fillText('F R A N J A   D E   C A L M A', x, (D.CB_T + D.GL_Y0) / 2 + 4);
      c.fillText('F R A N J A   D E   C A L M A', x, (D.GL_Y1 + D.CB_B) / 2 + 4);
    }
    c.font = '700 13px Georgia, serif'; c.fillStyle = 'rgba(255,238,226,0.85)';
    c.save(); c.translate(x0 - 8, D.H - 130); c.rotate(-Math.PI / 2); c.fillText('M U R A L L A   R O J A', 0, 0); c.restore();
    // Ruta canónica: Blues → Reverse Mountain → Paraíso → paso submarino → Nuevo Mundo.
    const isla = (id) => D.ISLA[id];
    const rutaParaiso = [isla('reverse'), ...D.RUTA_GL.PAR.map(isla).filter(Boolean), isla('fishman') && { ...isla('fishman'), x: D.W }].filter(Boolean);
    const rutaNuevoMundo = [isla('fishman'), ...D.RUTA_GL.NW.map(isla).filter(Boolean), isla('reverse')].filter(Boolean);
    const dibujaRuta = (ruta) => {
      if (ruta.length < 2) return;
      c.save();
      c.strokeStyle = 'rgba(244,193,26,0.42)'; c.lineWidth = 2.5; c.setLineDash([14, 10]);
      c.beginPath();
      ruta.forEach((p, k) => {
        if (!k) { c.moveTo(p.x, p.y); return; }
        const prev = ruta[k - 1], mx = (prev.x + p.x) / 2, my = (prev.y + p.y) / 2 - 30;
        c.quadraticCurveTo(mx, my, p.x, p.y);
      });
      c.stroke();
      c.restore();
    };
    dibujaRuta(rutaParaiso);
    dibujaRuta(rutaNuevoMundo);
    // ── niebla cartográfica: el mundo se apaga en los bordes (lo que aún no navegaste) ──
    const niebla = (x0, y0, w, h, horiz, inv) => {
      const gr = horiz ? c.createLinearGradient(x0, 0, x0 + (inv ? -w : w), 0)
                       : c.createLinearGradient(0, y0, 0, y0 + (inv ? -h : h));
      gr.addColorStop(0, 'rgba(7,16,32,0.42)'); gr.addColorStop(1, 'rgba(7,16,32,0)');
      c.fillStyle = gr; c.fillRect(x0, y0, w, h);
    };
    niebla(0, 0, 190, D.H, true, false);
    niebla(D.W - 190, 0, 190, D.H, true, true);
    niebla(0, 0, D.W, 130, false, false);
    niebla(0, D.H - 130, D.W, 130, false, true);
    // ── Rosa de los vientos ──
    const rx = 150, ry = D.H - 118, rr2 = 46;
    c.save();
    c.strokeStyle = 'rgba(255,240,210,0.5)'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(rx, ry, rr2, 0, 7); c.stroke();
    c.beginPath(); c.arc(rx, ry, rr2 * 0.66, 0, 7); c.stroke();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 - Math.PI / 2;
      const largo = k % 2 ? rr2 * 0.62 : rr2 * 0.98;
      c.beginPath();
      c.moveTo(rx + Math.cos(a) * largo, ry + Math.sin(a) * largo);
      c.lineTo(rx + Math.cos(a + 0.26) * largo * 0.26, ry + Math.sin(a + 0.26) * largo * 0.26);
      c.lineTo(rx + Math.cos(a - 0.26) * largo * 0.26, ry + Math.sin(a - 0.26) * largo * 0.26);
      c.closePath();
      c.fillStyle = k % 2 ? 'rgba(255,240,210,0.32)' : 'rgba(255,240,210,0.6)';
      c.fill();
    }
    c.fillStyle = 'rgba(255,240,210,0.75)'; c.font = '700 13px Georgia, serif'; c.textAlign = 'center';
    c.fillText('N', rx, ry - rr2 - 7);
    c.restore();
    // ── Marco de carta náutica con marcas de coordenadas ──
    c.save();
    c.strokeStyle = 'rgba(255,240,210,0.22)'; c.lineWidth = 1.2;
    c.strokeRect(10, 10, D.W - 20, D.H - 20);
    c.beginPath();
    for (let x = 110; x < D.W - 20; x += 200) { c.moveTo(x, 10); c.lineTo(x, 22); c.moveTo(x, D.H - 10); c.lineTo(x, D.H - 22); }
    for (let y = 110; y < D.H - 20; y += 200) { c.moveTo(10, y); c.lineTo(22, y); c.moveTo(D.W - 10, y); c.lineTo(D.W - 22, y); }
    c.stroke();
    c.restore();
    return cb;
  }

  // ── NIVEL 1: ÓRBITA. La esfera vive en CSS (MAR.esfera, instalada bajo este
  //    canvas): estrellas, océano profundo, la Muralla Roja girando como banda
  //    vertical y los sellos de los seis mares. Este canvas se vuelve
  //    transparente en órbita y dibuja ENCIMA la capa viva proyectada: islas del
  //    tema, barcos, avisos y etiquetas — la misma proyección esférica de siempre. ──
  let estrellado = null;
  function radioGlobo(g) {
    const disponible = Math.max(alto * 0.2, alto / 2 - 145);
    return Math.min(Math.min(ancho, alto) * (0.44 + 0.04 * (1 - g)), disponible);
  }

  function dibujaEstrellas(t, alpha) {
    if (!estrellado) {
      estrellado = [];
      for (let k = 0; k < 150; k++) {
        estrellado.push({ x: ruido(k * 3.7) * ancho, y: ruido(k * 9.3) * alto, r: 0.5 + ruido(k * 1.3) * 1.3, tw: ruido(k * 5.1) * 6.28 });
      }
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    // el espacio se pinta SOLO fuera de la esfera (agujero even-odd): la esfera
    // vive en CSS debajo del canvas — taparla sería apagar el planeta
    const RAg = radioGlobo(globoF());
    ctx.fillStyle = '#060d1f';
    ctx.beginPath();
    ctx.rect(0, 0, ancho, alto);
    ctx.moveTo(ancho / 2 + RAg, alto / 2); // subruta propia: sin esta línea, el rect se conecta al arco y la paridad even-odd abre una cuña por la esquina
    ctx.arc(ancho / 2, alto / 2, RAg, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    for (const s of estrellado) {
      if (Math.hypot(s.x - ancho / 2, s.y - alto / 2) <= RAg) continue;
      ctx.globalAlpha = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t / 900 + s.tw)));
      ctx.fillStyle = '#cfe2ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // La proyección se comparte entre el dibujo y la selección.
  function proyectaGlobo(wx, wy, R, cx, cy, lon = rotLon) {
    let lam = (wx / D.W) * 2 * Math.PI - lon - Math.PI;
    lam = ((lam + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (Math.abs(lam) > 1.45) return null;
    const phi = (wy / D.H) * Math.PI - Math.PI / 2;
    const frente = Math.cos(lam) * Math.cos(phi);
    if (frente < 0.15) return null; // de perfil o al otro lado
    return { x: cx + Math.sin(lam) * Math.cos(phi) * R, y: cy + Math.sin(phi) * R, k: frente };
  }

  let texturaGlobo = null;
  function dibujaSuperficieGlobo(cx, cy, R, lon) {
    const lado = ancho < 600 ? 384 : 512;
    if (!texturaGlobo || texturaGlobo.canvas.width !== lado) {
      MAPA.capaBase();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = lado;
      const contexto = canvas.getContext('2d');
      const imagen = contexto.createImageData(canvas.width, canvas.height);
      texturaGlobo = { canvas, contexto, imagen, proyectar: crearProyectorGlobo(MAPA._superficieGlobo, canvas.width), lon: null };
    }
    if (texturaGlobo.lon !== lon) {
      texturaGlobo.imagen.data.set(texturaGlobo.proyectar(lon));
      texturaGlobo.contexto.putImageData(texturaGlobo.imagen, 0, 0);
      texturaGlobo.lon = lon;
    }
    ctx.drawImage(texturaGlobo.canvas, cx - R, cy - R, R * 2, R * 2);
  }

  MAPA.proyectaIslaGlobo = function (i, R, cx, cy, lon) {
    if (i.oculta) return null;
    const p = proyectaGlobo(i.x, i.y, R, cx, cy, lon);
    if (!p) return null;
    return { ...p, r: clamp(i.r / D.W * Math.PI * R * (0.5 + 0.5 * p.k), 3, 10) };
  };

  MAPA.islaEnGlobo = function (x, y, R, cx, cy, lon) {
    if (Math.hypot(x - cx, y - cy) > R) return null;
    let mejor = null, distancia = Infinity;
    for (const i of D.ISLAS) {
      const p = MAPA.proyectaIslaGlobo(i, R, cx, cy, lon);
      if (!p) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= Math.max(12, p.r * 1.18) && d < distancia) {
        mejor = i;
        distancia = d;
      }
    }
    return mejor;
  };

  function dibujaCapaVivaGlobo(t, alpha) {
    const cx = ancho / 2, cy = alto / 2;
    const R = radioGlobo(globoF());
    const proyecta = (wx, wy) => proyectaGlobo(wx, wy, R, cx, cy);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    // Las mismas siluetas y materiales que aparecen al descender al mar.
    for (const i of D.ISLAS) {
      const p = MAPA.proyectaIslaGlobo(i, R, cx, cy, rotLon); if (!p) continue;
      const rp = p.r;
      if (i.id === 'reverse') {
        ctx.fillStyle = '#d7c3a2';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const sp = spriteLejos(i), radioSprite = sp.R * rp / i.r;
        ctx.drawImage(sp.c, p.x - radioSprite, p.y - radioSprite, radioSprite * 2, radioSprite * 2);
      }
      if (selIsl === i) {
        ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, rp + 5, 0, 7); ctx.stroke();
      }
    }
    // avisos: crisis o tormenta sobre una isla (pulso dorado)
    for (const id of eventoIsl) {
      const i = D.ISLA[id]; if (!i || i.oculta) continue;
      const p = proyecta(i.x, i.y); if (!p) continue;
      ctx.strokeStyle = 'rgba(246,224,94,' + (0.45 + 0.35 * Math.sin(t / 320)).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8 + Math.sin(t / 320) * 2.5, 0, 7); ctx.stroke();
    }
    // barcos navegando: velitas doradas que cuentan que el mundo se mueve
    if (MAPA._sim) for (const s of MAPA._sim.ships || []) {
      if (s.state !== 'navegando' || !s.plan) continue;
      const pos = MAPA._sim.posBarco(s);
      const p = proyecta(pos.x, pos.y); if (!p) continue;
      ctx.fillStyle = 'rgba(255,232,150,' + (0.55 + 0.35 * p.k).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x + 3.4, p.y + 2); ctx.lineTo(p.x - 3.4, p.y + 2);
      ctx.closePath(); ctx.fill();
    }
    const capitan = G.ATM && G.ATM.posicionCapitan(MAPA._sim);
    if (capitan) {
      const p = proyecta(capitan.x, capitan.y);
      if (p) {
        ctx.strokeStyle = '#fff3a1'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fff3a1';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    // etiquetas de las islas mayores, sin amontonarse: se prioriza por tamaño
    ctx.textAlign = 'center';
    const puestas = [];
    const grandes = D.ISLAS.filter(i => !i.oculta && i.r >= 20).sort((a, b) => b.r - a.r);
    for (const i of grandes) {
      const p = proyecta(i.x, i.y); if (!p || p.k < 0.3) continue;
      ctx.font = '600 10px system-ui, sans-serif';
      const wT = ctx.measureText(i.n).width;
      const caja = { x0: p.x - wT / 2 - 3, x1: p.x + wT / 2 + 3, y0: p.y + 4, y1: p.y + 18 };
      if (caja.x0 < 4 || caja.x1 > ancho - 4 || caja.y0 < 4 || caja.y1 > alto - 4) continue;
      if (puestas.some(q => caja.x0 < q.x1 && caja.x1 > q.x0 && caja.y0 < q.y1 && caja.y1 > q.y0)) continue;
      if (puestas.length >= (ancho < 600 ? 6 : 9)) break;
      puestas.push(caja);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(6,12,26,0.78)';
      ctx.strokeText(i.n, p.x, p.y + 15);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.fillText(i.n, p.x, p.y + 15);
    }
    ctx.restore();
  }

  // La simulación conserva las tormentas activas; las crisis del juego se sincronizan desde fusion.
  function actualizaEventos(sim, t) {
    if (t - eventoT < 500) return;
    eventoT = t;
    eventoIsl = new Set();
    for (const i of D.ISLAS) {
      if (sim._fusionCrisisIsland === i.id || (sim.storms || []).some(s => dist(s.x, s.y, i.x, i.y) < s.r + i.r)) eventoIsl.add(i.id);
    }
  }

  function dibujaCubo(px, py) {
    const s = 5; // media arista isométrica (~10px de ancho)
    ctx.fillStyle = 'rgba(10,30,50,0.35)';
    ctx.beginPath(); ctx.ellipse(px, py + 2, s * 1.5, s * 0.7, 0, 0, 7); ctx.fill();
    const cy = py - s; // centro de la cara superior
    ctx.fillStyle = '#e05252';
    ctx.beginPath(); ctx.moveTo(px, cy - s); ctx.lineTo(px + s, cy - s / 2); ctx.lineTo(px, cy); ctx.lineTo(px - s, cy - s / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b03a3a';
    ctx.beginPath(); ctx.moveTo(px - s, cy - s / 2); ctx.lineTo(px, cy); ctx.lineTo(px, cy + s); ctx.lineTo(px - s, cy + s / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8f2f2f';
    ctx.beginPath(); ctx.moveTo(px + s, cy - s / 2); ctx.lineTo(px, cy); ctx.lineTo(px, cy + s); ctx.lineTo(px + s, cy + s / 2); ctx.closePath(); ctx.fill();
  }

  MAPA.capaBase = function () { MAPA._nBase=(MAPA._nBase||0)+1; return base || (base = crearBase()); };
  MAPA.actualizaEventos = actualizaEventos;
  MAPA.sombraIsla = sombraIsla;
  MAPA.pintaTormenta = pintaTormenta;
  MAPA.edificiosIsla = edificiosIsla;
  MAPA.anilloIsla = anilloIsla;
  MAPA.cubo = dibujaCubo;
  MAPA.etiquetaIsla = function (i, ox) {
    if (!rotulable(i)) return;
    // UN SOLO MAPA: al acercar el zoom el nombre se desvanece — la isla habla por sí sola.
    // El nombre queda en el popover al tocar la isla y en el banner breve del modo inmersión.
    const alpha = clamp(1 - (cam.z - 1.32) / 0.3, 0, 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    // chip de etiqueta: fondo azul noche, texto blanco 12px, radio 4px — el
    // nombre solo: la banderita emoji era ruido que no decía nada
    ctx.font = '600 12px Manrope, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const rotulo = i.n;
    const wPen = 12; // banderín de carta: asta + triángulo dibujados (la tinta propia)
    const wCh = ctx.measureText(rotulo).width + 16 + wPen, hCh = 20;
    const bx = i.x + ox - wCh / 2, by = i.y + i.r + 9;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, wCh, hCh, 4); else ctx.rect(bx, by, wCh, hCh);
    ctx.fillStyle = '#0b1329'; ctx.fill();
    ctx.strokeStyle = 'rgba(244,180,26,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#e8e2d2'; ctx.fillRect(bx + 8, by + 4.5, 1.4, 11);
    ctx.fillStyle = '#c9302c';
    ctx.beginPath();
    ctx.moveTo(bx + 9.4, by + 4.8); ctx.lineTo(bx + 16.6, by + 7.6); ctx.lineTo(bx + 9.4, by + 10.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(rotulo, bx + wPen + 8 + (wCh - wPen - 16) / 2, by + hCh / 2 + 0.5);
    if (selIsl === i) {
      ctx.strokeStyle = '#f6e05e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(i.x + ox, i.y, i.r + 7, 0, 7); ctx.stroke();
    }
    ctx.restore();
  };

  // ── Reyes del Mar: las serpientes que patrullan las Franjas de Calma ──
  //    Deterministas desde t (sin estado por frame): ondulan, avanzan despacio,
  //    se envuelven por el borde del mundo y solo viven en las aguas sin viento.
  let reyesMar = null;
  function initReyes() {
    reyesMar = [];
    for (const banda of [[D.CB_T, D.GL_Y0, 1], [D.GL_Y1, D.CB_B, -1]]) {
      for (let k = 0; k < 3; k++) {
        reyesMar.push({
          x: ruido(k * 7.3 + banda[0]) * D.W,
          y: banda[0] + (banda[1] - banda[0]) * (0.28 + ruido(k * 3.1 + banda[0] * 0.7) * 0.44),
          v: (9 + ruido(k * 9.7) * 10) * banda[2],
          f: 0.8 + ruido(k * 5.3) * 0.6,
          L: 78 + ruido(k * 11.3) * 54
        });
      }
    }
  }
  MAPA.pintaReyesMar = function (t) {
    if (!reyesMar) initReyes();
    const vx0 = cam.x - ancho / (2 * cam.z) - 160, vx1 = cam.x + ancho / (2 * cam.z) + 160;
    ctx.save();
    for (const r of reyesMar) {
      const x = ((r.x + (t / 1000) * r.v) % D.W + D.W) % D.W;
      if (x < vx0 || x > vx1) continue;
      const y = r.y + Math.sin(t / 2600 + r.x * 0.01) * 5;
      // cada tanto, un rey sube a respirar: arco del lomo, salpicadura y anillo de espuma
      if (!r._sup) r._sup = { prox: t + 16000 + (r.x * 7.9 % 44000), spl: 0 };
      let sum = 0, esc = 1, arco = 0;
      if (t >= r._sup.prox && t < r._sup.prox + 5200) {
        const f = (t - r._sup.prox) / 5200;
        arco = Math.sin(f * Math.PI);
        sum = arco * 26; esc = 1 + arco * 0.5;
        r._sup.spl = (f > 0.06 && f < 0.26) ? arco : 0;
      } else if (t >= r._sup.prox + 5200) {
        r._sup.prox = t + 34000 + (r.y * 5.3 % 46000);
        r._sup.spl = 0;
      }
      ctx.save();
      ctx.translate(x, y - sum); ctx.scale((r.v > 0 ? 1 : -1) * esc, esc);
      if (r._sup.spl) { // gotas y espuma en el instante de romper la superficie
        ctx.fillStyle = 'rgba(235,248,255,' + (0.55 * arco).toFixed(2) + ')';
        for (let p = 0; p < 7; p++) {
          const a = ruido(p * 3.1 + r.x) * Math.PI - Math.PI * 0.9, dd = 8 + ruido(p + Math.floor(t / 90)) * 20;
          ctx.beginPath(); ctx.arc(r.L * 0.45 + Math.cos(a) * dd * 1.7, Math.sin(a) * dd - 6, 1.5 + ruido(p * 2) * 1.7, 0, 7); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(235,248,255,' + (0.35 * arco).toFixed(2) + ')'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(r.L * 0.45, 8, r.L * 0.6, 10 * arco + 3, 0, 0, 7); ctx.stroke();
      }
      const fase = (t / 900) * r.f;
      // estela suave que deja a flote
      ctx.strokeStyle = 'rgba(230,244,252,0.14)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r.L * 0.5 - 6, 6); ctx.lineTo(-r.L * 0.5 + 12, 6); ctx.stroke();
      // cuerpo serpenteante que se afina hacia la cola, con lomo iluminado
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const u = s / 12, px = r.L * 0.5 - u * r.L;
        const py = Math.sin(fase + u * 4.4) * (4 + u * 9);
        if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = 'rgba(13,33,58,0.46)'; ctx.lineWidth = 7.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(26,56,92,0.5)'; ctx.lineWidth = 3; ctx.stroke();
      // crestas dorsales siguiendo la onda
      ctx.fillStyle = 'rgba(13,33,58,0.5)';
      for (let s = 2; s <= 10; s += 2) {
        const u = s / 12, px = r.L * 0.5 - u * r.L;
        const py = Math.sin(fase + u * 4.4) * (4 + u * 9);
        const sgn = Math.cos(fase + u * 4.4) > 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(px - 2, py - 3 * sgn);
        ctx.lineTo(px, py - (7 + u * 4) * sgn);
        ctx.lineTo(px + 2, py - 3 * sgn);
        ctx.closePath(); ctx.fill();
      }
      // cabeza y ojo
      const hy = Math.sin(fase) * 4;
      ctx.fillStyle = 'rgba(13,33,58,0.55)';
      ctx.beginPath(); ctx.ellipse(r.L * 0.5 + 5, hy, 7, 4.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(210,235,250,0.55)';
      ctx.beginPath(); ctx.arc(r.L * 0.5 + 8, hy - 1.4, 1.3, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  MAPA.render = function (sim, t) {
    if (!ctx || !ancho || !alto) return; // el mapa puede iniciar oculto (canvas sin medir): no pintar hasta el refit
    MAPA._sim = sim; // las marcas de isla (secretos, cubos) leen el estado del mundo
    ctx.clearRect(0, 0, ancho, alto); // lienzo limpio SIEMPRE: en órbita el interior del agujero es transparencia sobre la esfera CSS — sin esto, cada frame se acumula sobre el anterior
    // al zarpar el modo caminar se desarma solo (la condición fina vive en avatarMundo)
    if (MAPA._btnCaminar && MAPA._btnCaminar.hidden && MAPA._modoCaminar) {
      MAPA._modoCaminar = false;
      MAPA._btnCaminar.innerHTML = GLIFO_CAMINAR + '<span>Caminar</span>';
      MAPA._btnCaminar.setAttribute('aria-pressed', 'false');
      MAPA._btnCaminar.classList.remove('armado');
    }
    pasaZoom(t); // la lupa persigue su objetivo ANTES de calcular la mezcla del globo
    actualizaCine(); // el HUD se retira solo al acercar (modo inmersión), antes de cualquier retorno
    const g = globoF();
    if (g > 0.5 && MAPA._btnCaminar) MAPA._btnCaminar.hidden = true;
    actualizaEventos(sim, t);
    if (G.MAR && G.MAR.esfera) G.MAR.esfera.sincronizar(g, rotLon, ancho, alto, radioGlobo(g)); // NIVEL 1: la esfera CSS respira con la órbita
    ctx.imageSmoothingEnabled = g < 0.5; // en el mar, píxeles nítidos; en el globo, mezcla suave de celdas
    if (g >= 0.999) {
      // vista globo: estrellas + la cara del planeta (muro, franjas, sellos) en el
      // canvas, con la esfera CSS debajo aportando océano y sombreado
      dibujaEstrellas(t, 1);
      const R = radioGlobo(g), cx = ancho / 2, cy = alto / 2;
      dibujaSuperficieGlobo(cx, cy, R, rotLon);
      if (G.MAR) G.MAR.caraGlobo(ctx, cx, cy, R, (x, y) => proyectaGlobo(x, y, R, cx, cy));
      dibujaCapaVivaGlobo(t, 1);
      return;
    }
    // capa base estática (mar, franjas, muralla, rótulos): se pre-renderiza una vez por refit/resize
    // azul profundo tipo UMP: sin cuadrícula, el brillo lo ponen las olas y la espuma
    // el fondo azul acompaña la disolución del mar: en órbita deja ver la esfera CSS
    ctx.globalAlpha = 1 - g;
    ctx.fillStyle = '#245465'; ctx.fillRect(0, 0, ancho, alto);
    ctx.globalAlpha = 1;
    if (!base) base = crearBase();
    ctx.save();
    ctx.translate(ancho / 2, alto / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    if (g > 0.001) ctx.globalAlpha = 1 - g; // al subir a órbita el mar se disuelve y deja ver la esfera CSS
    // La base se hornea a 1.4px por unidad y en móvil se blitea a ~3.6px (zoom × DPR):
    // con el suavizado global apagado ese reescalado la vuelve bloques gordos — la
    // Muralla Roja salía como manchas cuadradas "distorsionadas" en retrato.
    // Suavizado SOLO para esta capa: las islas se dibujan vector a la resolución real.
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (const off of [-D.W, 0, D.W]) ctx.drawImage(base, off, 0, D.W, D.H);
    ctx.imageSmoothingEnabled = false;
    // MAR GRANDE bajo las islas: agua viva, el túnel de la Isla Gyojin y el Monte Contracorriente
    if (G.MAR) G.MAR.preIslas(ctx, cam, ancho, alto, t);
    // los Reyes del Mar patrullan las Franjas de Calma: el mapa cuenta la historia
    MAPA.pintaReyesMar(t);
    // tormentas: espiral de viento girando + destello eléctrico ocasional
    for (const s of sim.storms) pintaTormenta(s, t);
    // estela del vuelo: la ruta dorada se dibuja sola hacia el destino (bajo las islas)
    pintaEstelaVuelo(t);
    // islas: SOLO las que cruzan la vista (culling con margen por diorama).
    // Orden por prioridad: la seleccionada primero y luego por cercanía a la cámara.
    const vx0 = cam.x - ancho / (2 * cam.z), vx1 = cam.x + ancho / (2 * cam.z);
    const vy0 = cam.y - alto / (2 * cam.z), vy1 = cam.y + alto / (2 * cam.z);
    const visibles = [];
    for (const i of D.ISLAS) {
      if (i.oculta) continue;
      const mg = i.r * 2.6 + 80; // el sprite y su halo llegan a ~r*2.2: margen justo, no r*16
      let entra = false;
      for (const off of [0, -D.W, D.W]) {
        const x = i.x + off;
        if (x + mg >= vx0 && x - mg <= vx1 && i.y + mg >= vy0 && i.y - mg <= vy1) { entra = true; break; }
      }
      if (entra) visibles.push(i);
    }
    visibles.sort((a, b) => {
      if (selIsl === a) return -1;
      if (selIsl === b) return 1;
      return (a.x - cam.x) * (a.x - cam.x) + (a.y - cam.y) * (a.y - cam.y)
        - ((b.x - cam.x) * (b.x - cam.x) + (b.y - cam.y) * (b.y - cam.y));
    });
    // islas visibles: cada una se dibuja en la envoltura más cercana a la cámara
    const mejorEnvoltura = (i) => {
      const mg = i.r * 2.6 + 80;
      let mejor = null, mejorD = 1e18;
      for (const off of [0, -D.W, D.W]) {
        const x = i.x + off;
        if (x + mg < vx0 || x - mg > vx1 || i.y + mg < vy0 || i.y - mg > vy1) continue;
        const d = (x - cam.x) * (x - cam.x) + (i.y - cam.y) * (i.y - cam.y);
        if (d < mejorD) { mejorD = d; mejor = off; }
      }
      return mejor;
    };
    const dibujadas = [];
    // en la banda alta de la transición (g > 0.6) las islas del mar se retiran:
    // las pinta la proyección esférica — nunca las dos a la vez (visión doble)
    if (g < 0.6) {
      for (const i of visibles) {
        const off = mejorEnvoltura(i);
        if (off === null) continue;
        pintaIslaConVida(i, off, t); // flotación + hover: la isla se mece y responde al cursor
        dibujadas.push([i, off]);
      }
      // barcos y luego etiquetas: ningún barco tapa un rótulo
      for (const s of sim.ships) dibujaBarco(s, sim, t);
      for (const [i, off] of dibujadas) MAPA.etiquetaIsla(i, off);
    }
    // nubes: puffs suaves de tres lóbulos, nunca elipses duras
    for (const n of nubes) {
      n.x += n.v / 60; if (n.x > D.W + 60) n.x = -60;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath(); ctx.ellipse(n.x, n.y, n.r, n.r * 0.36, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(n.x + n.r * 0.55, n.y + n.r * 0.1, n.r * 0.6, n.r * 0.28, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(n.x - n.r * 0.5, n.y + n.r * 0.08, n.r * 0.48, n.r * 0.24, 0, 0, 7); ctx.fill();
    }
    // tu capitán: figura pixel con sombrero de paja a zoom cercano, cubo y anillo a lo lejos
    avatarMundo(sim, t);
    // MAR GRANDE sobre las islas: el palacio de Mary Geoise y el sello del paso
    // prohibido — heredan el desvanecimiento del mar: en órbita se van con él
    if (G.MAR && g < 0.6) G.MAR.sobreIslas(ctx, cam, ancho, alto, t);
    ctx.restore();
    // aterrizaje/despegue: el globo se superpone por ENCIMA del mar que se disuelve.
    // La lupa converge asintóticamente (cam.z nunca toca Z_MIN exacto): el umbral
    // del overlay es 0.5 — jamás una rama que el zoom no pueda alcanzar.
    if (g > 0.5) {
      dibujaEstrellas(t, clamp((g - 0.5) / 0.45, 0, 1));
      ctx.save();
      ctx.globalAlpha = clamp((g - 0.5) / 0.5, 0, 1);
      const R = radioGlobo(g), cx = ancho / 2, cy = alto / 2;
      dibujaSuperficieGlobo(cx, cy, R, rotLon);
      if (G.MAR) G.MAR.caraGlobo(ctx, cx, cy, R, (x, y) => proyectaGlobo(x, y, R, cx, cy));
      ctx.restore();
      dibujaCapaVivaGlobo(t, g);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
