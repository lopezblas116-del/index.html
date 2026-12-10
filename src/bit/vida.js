// ═══════════════════════════════════════════════════════════════════════════
// EL MODO BIT · motor de vida (refs #36)
// Una vida entera: nacer, envejecer, elegir, trabajar, amar, delinquir, morir.
// El motor es PURO: todo rng entra por parámetro — la suite reproduce vidas.
// La persistencia es propia (no toca el save del mundo vivo hasta la herencia).
// ═══════════════════════════════════════════════════════════════════════════
import {
  FAMILIAS, NOMBRES_HOMBRE, NOMBRES_MUJER, PUERTOS_NATALES, CARRERAS, ESTUDIOS,
  EVENTOS, DELITOS, ENFERMEDADES, CAUSAS_DE_MUERTE, FRASES_NACIMIENTO, FRASES_ANIVERSARIO
} from './datos.js';

const CLAVE = 'one-latam-bit-v1';
const EDAD_MAX = 110;
const HERENCIA_PORC = 0.6; // lo que la sangre recibe de una vida terminada

const azar = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
const elegirPeso = (rng, lista, pesoFn) => {
  const total = lista.reduce((s, x) => s + (pesoFn ? pesoFn(x) : x.peso || 1), 0);
  let r = rng() * total;
  for (const x of lista) { r -= (pesoFn ? pesoFn(x) : x.peso || 1); if (r <= 0) return x; }
  return lista[lista.length - 1];
};
const clamp100 = (n) => Math.max(0, Math.min(100, Math.round(n)));

export function estadoInicial() {
  return { version: 1, gen: 0, vivo: false, nombres: [], vidas: [] };
}

// ── NACER: una vida nueva del linaje. herencia = moneda que dejó el anterior. ──
export function nacer(rng, herencia = 0, generacionPrev = 0, familia = null, sexoPrev = null) {
  const sexo = rng() < 0.5 ? 'hombre' : 'mujer';
  const nombres = sexo === 'hombre' ? NOMBRES_HOMBRE : NOMBRES_MUJER;
  const nombre = nombres[Math.floor(rng() * nombres.length)];
  const familiaFinal = familia || FAMILIAS[Math.floor(rng() * FAMILIAS.length)];
  const vida = {
    gen: generacionPrev + 1,
    nombre: `${nombre} ${familiaFinal}`,
    familia: familiaFinal,
    sexo,
    puerto: PUERTOS_NATALES[Math.floor(rng() * PUERTOS_NATALES.length)],
    edad: 0,
    vivo: true,
    estado: 'libre', // libre | prision
    prisionAnios: 0,
    stats: { vida: azar(rng, 62, 82), animo: azar(rng, 55, 75), tino: azar(rng, 40, 65), rostro: azar(rng, 40, 65) },
    berries: Math.round(herencia * HERENCIA_PORC),
    cartel: 0,
    educacion: [], // k de ESTUDIOS completados
    carrera: null, nivel: 0, aniosEnNivel: 0, jubilado: false,
    amor: 0, casado: false, hijos: 0,
    bitacora: [], // {edad, texto, tipo: nacimiento|evento|accion|sistema|muerte}
    pendiente: null, // evento con opciones sin resolver
    ultimos: [] // ids de eventos recientes para no repetir
  };
  registrar(vida, 0, FRASES_NACIMIENTO[Math.floor(rng() * FRASES_NACIMIENTO.length)] +
    (vida.berries > 0 ? ` Quedan ฿${vida.berries} del linaje.` : ' El linaje empieza de cero.'), 'nacimiento');
  return vida;
}

function registrar(vida, edad, texto, tipo = 'evento') {
  vida.bitacora.unshift({ edad, texto, tipo });
  if (vida.bitacora.length > 140) vida.bitacora.length = 140;
}

// ── ENVEJECER: el latido del modo. +1 año, eventos, sueldos, cuerpo, muerte. ──
export function envejecer(rng, vida) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó. Continuá el linaje.' };
  if (vida.pendiente) return { ok: false, mensaje: 'Hay una decisión pendiente antes de cumplir años.' };
  vida.edad += 1;
  const eventos = [];
  registrar(vida, vida.edad, FRASES_ANIVERSARIO[Math.floor(rng() * FRASES_ANIVERSARIO.length)], 'sistema');

  // la prisión se cumple: no hay vida paralela detrás de los barrotes
  if (vida.estado === 'prision') {
    vida.prisionAnios -= 1;
    registrar(vida, vida.edad, `Año en prisión. Quedan ${Math.max(0, vida.prisionAnios)}. El patio huele a óxido y a promesas rotas.`, 'sistema');
    vida.stats.animo = clamp100(vida.stats.animo - azar(rng, 2, 6));
    vida.stats.vida = clamp100(vida.stats.vida - azar(rng, 1, 4));
    if (vida.prisionAnios <= 0) { vida.estado = 'libre'; registrar(vida, vida.edad, 'Salís de prisión. El puerto te mira raro y el mar, como siempre, no dice nada.', 'evento'); }
  } else {
    // el sueldo del oficio y su escalafón
    if (vida.carrera && !vida.jubilado && vida.edad >= 18) {
      const carrera = CARRERAS[vida.carrera];
      const [nombre, sueldo] = carrera.rangos[vida.nivel];
      vida.berries += sueldo;
      registrar(vida, vida.edad, `${carrera.nombre}: trabajaste el año como ${nombre} — ฿${sueldo}.`, 'sistema');
      vida.aniosEnNivel += 1;
      const puedeAscender = vida.nivel < carrera.rangos.length - 1 && vida.aniosEnNivel >= 3;
      if (puedeAscender && rng() < 0.45 + vida.stats.tino * 0.003) {
        vida.nivel += 1; vida.aniosEnNivel = 0;
        registrar(vida, vida.edad, `Ascenso: ahora sos ${carrera.rangos[vida.nivel][0]}.`, 'evento');
      } else if (rng() < 0.05) {
        const perdida = Math.round(sueldo * 1.5);
        vida.berries = Math.max(0, vida.berries - perdida);
        registrar(vida, vida.edad, `Año malo: la bodega se quemó y el pago se fue con el humo (−฿${perdida}).`, 'evento');
      }
    }
    // el cuerpo: la vejez cobra interés
    if (vida.edad >= 50) {
      const caida = azar(rng, 1, Math.floor((vida.edad - 45) / 6) + 2);
      vida.stats.vida = clamp100(vida.stats.vida - caida);
    }
    // enfermedad o hecha dura de la edad
    if (rng() < (vida.edad < 30 ? 0.06 : vida.edad < 60 ? 0.13 : 0.28)) {
      const enfermedad = ENFERMEDADES[Math.floor(rng() * ENFERMEDADES.length)];
      aplicarFx(vida, enfermedad.fx);
      registrar(vida, vida.edad, `Caíste con ${enfermedad.nombre}.`, 'evento');
    }
    // UN evento de vida (peso por edad y condición)
    const candidato = elegirPeso(rng, EVENTOS.filter(e => filtraEvento(vida, e)), (e) => {
      let p = e.peso || 1;
      if (vida.ultimos.includes(e.id)) p = 1; // quemados pesan menos
      return p;
    });
    if (candidato) {
      vida.ultimos.unshift(candidato.id); vida.ultimos = vida.ultimos.slice(0, 10);
      aplicarEvento(rng, vida, candidato);
      eventos.push(candidato.id);
    }
  }

  // la muerte: por cuerpo agotado o por edad avanzada (dados sombríos)
  if (vida.stats.vida <= 0 || (vida.edad >= 65 && rng() < (vida.edad - 60) * 0.004) || vida.edad >= EDAD_MAX) {
    const causa = CAUSAS_DE_MUERTE[Math.floor(rng() * CAUSAS_DE_MUERTE.length)];
    morir(vida, causa);
  }
  return { ok: true, eventos, murio: !vida.vivo, causa: vida.causa || null };
}

function filtraEvento(vida, e) {
  if (vida.edad < e.min || vida.edad > e.max) return false;
  if (e.amorMin && vida.amor < e.amorMin) return false;
  if (e.casado && !vida.casado) return false;
  if (e.trabaja && (!vida.carrera || vida.jubilado)) return false;
  if (e.hijoMin && vida.hijos < e.hijoMin) return false;
  if (e.cartelMin && vida.cartel < e.cartelMin) return false;
  return true;
}

function aplicarEvento(rng, vida, evento) {
  const texto = typeof evento.texto === 'function' ? evento.texto(rng) : evento.texto;
  if (evento.opciones) {
    vida.pendiente = { id: evento.id, texto, opciones: evento.opciones.map(o => o.t) };
    registrar(vida, vida.edad, texto, 'evento');
  } else {
    aplicarFx(vida, evento.fx || {}, rng);
    registrar(vida, vida.edad, evento.fx?.texto ? `${texto} ${evento.fx.texto}` : texto, 'evento');
  }
}

// las opciones son DECLARATIVAS: el engine aplica el fx con rng si hace falta
export function elegir(rng, vida, indiceOpcion) {
  if (!vida.vivo || !vida.pendiente) return { ok: false, mensaje: 'No hay decisión pendiente.' };
  const evento = EVENTOS.find(e => e.id === vida.pendiente.id);
  const opcion = evento?.opciones?.[indiceOpcion];
  if (!opcion) return { ok: false, mensaje: 'Esa decisión no existe.' };
  aplicarFx(vida, opcion.fx || {}, rng);
  const extra = opcion.fx?.texto || `Decidiste: ${opcion.t.toLowerCase()}.`;
  registrar(vida, vida.edad, extra, 'accion');
  vida.pendiente = null;
  return { ok: true, texto: extra };
}

function aplicarFx(vida, fx = {}, rng = Math.random) {
  for (const [k, v] of Object.entries(fx)) {
    if (['vida', 'animo', 'tino', 'rostro'].includes(k)) vida.stats[k] = clamp100(vida.stats[k] + v);
    else if (k === 'berries') vida.berries = Math.max(0, vida.berries + v);
    else if (k === 'cartel') vida.cartel = Math.max(0, vida.cartel + v);
    else if (k === 'amor') vida.amor = Math.min(2, vida.amor + v);
    else if (k === 'casamiento' && v) { vida.casado = true; }
    else if (k === 'hijo' && v) { vida.hijos += v; }
    else if (k === 'carrera') { vida.carrera = v; vida.nivel = 0; vida.aniosEnNivel = 0; }
    else if (k === 'texto') { /* se registra en el llamador */ }
    else if (k === 'descuido') { vida._descuidos = (vida._descuidos || 0) + v; }
  }
}

// ── ACCIONES DEL JUGADOR ──
export function estudiar(rng, vida, estudioK) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  const estudio = ESTUDIOS.find(e => e.k === estudioK);
  if (!estudio) return { ok: false, mensaje: 'No existe ese estudio.' };
  if (vida.edad < estudio.edadMin) return { ok: false, mensaje: `Podés entrar a los ${estudio.edadMin} años.` };
  if (estudio.requiere && !vida.educacion.includes(estudio.requiere)) return { ok: false, mensaje: `Primero completá ${ESTUDIOS.find(e => e.k === estudio.requiere)?.nombre || 'el nivel previo'}.` };
  if (vida.educacion.includes(estudioK)) return { ok: false, mensaje: 'Ya terminaste esos estudios.' };
  if (vida.berries < estudio.costo) return { ok: false, mensaje: `Faltan ฿${estudio.costo - vida.berries} para la matrícula.` };
  vida.berries -= estudio.costo;
  vida.educacion.push(estudioK);
  const ganancia = azar(rng, 6, 12);
  vida.stats.tino = clamp100(vida.stats.tino + ganancia);
  registrar(vida, vida.edad, `Terminaste ${estudio.nombre}: el tino creció (+${ganancia}).`, 'accion');
  return { ok: true, mensaje: `${estudio.nombre}: terminado.` };
}

export function delinquir(rng, vida, delitoId) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  if (vida.estado === 'prision') return { ok: false, mensaje: 'Ya estás tras los barrotes.' };
  const delito = DELITOS.find(d => d.id === delitoId);
  if (!delito) return { ok: false, mensaje: 'Ese delito no está en tu mano.' };
  if (vida.edad < delito.minEdad) return { ok: false, mensaje: `Demasiado joven para eso (mínimo ${delito.minEdad}).` };
  const ganancia = azar(rng, delito.ganancia[0], delito.ganancia[1]);
  if (rng() < delito.riesgo) {
    const anios = azar(rng, 1, 4);
    vida.estado = 'prision'; vida.prisionAnios = anios;
    vida.stats.animo = clamp100(vida.stats.animo - 10);
    vida.stats.vida = clamp100(vida.stats.vida - 5);
    registrar(vida, vida.edad, `${delito.nombre}: te agarraron. ${anios} año(s) de prisión; la ganancia se fue en sobornos.`, 'accion');
    return { ok: true, atrapado: true, mensaje: `Te agarraron: ${anios} año(s) de prisión.` };
  }
  vida.berries += ganancia;
  vida.cartel += delito.cartel;
  registrar(vida, vida.edad, `${delito.nombre}: limpio, con ฿${ganancia}. El cartel crece (+${delito.cartel}).`, 'accion');
  return { ok: true, atrapado: false, mensaje: `Limpio: +฿${ganancia}, cartel +${delito.cartel}.` };
}

export function cortejar(rng, vida) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  if (vida.edad < 15) return { ok: false, mensaje: 'El corazón llega más adelante.' };
  if (vida.amor >= 2) return { ok: false, mensaje: 'Ya hay amor en tu vida.' };
  if (rng() < 0.55 + vida.stats.rostro * 0.003 + vida.stats.animo * 0.001) {
    vida.amor = Math.min(2, vida.amor + 1);
    registrar(vida, vida.edad, 'Hay amor: alguien guarda tu silla en la taberna y espera que vuelvas.', 'accion');
    return { ok: true, mensaje: 'Hay amor. Te espera de vuelta.' };
  }
  vida.stats.animo = clamp100(vida.stats.animo - 4);
  registrar(vida, vida.edad, 'Te dijeron que no, con amabilidad. El puerto es chico y la vergüenza, grande.', 'accion');
  return { ok: false, mensaje: 'No fue correspondido.' };
}

export function casarse(vida) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  if (vida.edad < 18) return { ok: false, mensaje: 'El puerto exige mayoría para firmar.' };
  if (vida.casado) return { ok: false, mensaje: 'Ya hay alianza: firmada con testigos.' };
  if (vida.amor < 1) return { ok: false, mensaje: 'Primero hay amor; después, el resto.' };
  if (vida.berries < 300) return { ok: false, mensaje: 'Faltan ฿300 para la fiesta del muelle.' };
  vida.berries -= 300; vida.casado = true;
  vida.stats.animo = clamp100(vida.stats.animo + 6);
  registrar(vida, vida.edad, 'Casamiento en el muelle: sin música, con testigos y pan.', 'accion');
  return { ok: true, mensaje: 'Casados. El pan se reparte.' };
}

export function tenerHijo(rng, vida) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  if (vida.edad < 18 || vida.edad > 55) return { ok: false, mensaje: 'El cuerpo manda: no es momento.' };
  if (!vida.casado) return { ok: false, mensaje: 'En este puerto, primero la alianza.' };
  vida.hijos += 1;
  vida.stats.animo = clamp100(vida.stats.animo + 5);
  registrar(vida, vida.edad, 'Un hijo más del linaje. Llora al nacer y el puerto lo escucha.', 'accion');
  return { ok: true, mensaje: 'El linaje crece.' };
}

export function jubilarse(vida) {
  if (!vida.vivo) return { ok: false, mensaje: 'Esta vida ya terminó.' };
  if (!vida.carrera || vida.jubilado) return { ok: false, mensaje: 'No hay nada que dejar.' };
  if (vida.edad < 55) return { ok: false, mensaje: `El puerto no jubila antes de los 55 años.` };
  vida.jubilado = true;
  registrar(vida, vida.edad, 'Dejaste el oficio. La mesa queda para los que siguen.', 'accion');
  return { ok: true, mensaje: 'Jubilado. Ahora el mar solo mira.' };
}

// ── MORIR + linaje ──
export function morir(vida, causa) {
  vida.vivo = false;
  vida.estado = 'muerto';
  vida.causa = causa;
  // herencia BRUTA: el recorte del 60% lo aplica nacer() de la vida siguiente —
  // una sola vez (el doble descuento dejaba 36% y el linaje se desangraba)
  const herencia = Math.round(vida.berries + vida.cartel * 0.05);
  vida.herencia = herencia;
  registrar(vida, vida.edad, `Muerte: ${causa}. A los ${vida.edad} años. Herencia del linaje: ฿${Math.round(herencia * HERENCIA_PORC)}.`, 'muerte');
  return Math.round(herencia * HERENCIA_PORC);
}

// la vida siguiente del linaje (el botón «Continuar el linaje»)
export function continuarLinaje(rng, bit) {
  const anterior = bit.vidas[bit.vidas.length - 1];
  const herencia = anterior?.vivo === false ? (anterior.herencia || 0) : 0;
  const familia = anterior?.familia || null;
  const nueva = nacer(rng, herencia, bit.gen || 0, familia);
  bit.gen = nueva.gen;
  bit.vivos = nueva;
  bit.vidas.push(nueva);
  return nueva;
}

// ── PERSISTENCIA (propia, aislada del save principal) ──
export function guardar(bit, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  if (!storage) return false;
  try {
    storage.setItem(CLAVE, JSON.stringify(bit));
    return true;
  } catch (e) { return false; }
}

export function cargar(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CLAVE);
    if (!raw) return null;
    const bit = JSON.parse(raw);
    if (!bit || bit.version !== 1) return null;
    return bit;
  } catch (e) { return null; }
}

export function borrar(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  try { storage?.removeItem(CLAVE); } catch (e) { /* sin storage no hay nada que borrar */ }
}

export const CLAVE_BIT = CLAVE;
export const LIMITES = { EDAD_MAX, HERENCIA_PORC };
