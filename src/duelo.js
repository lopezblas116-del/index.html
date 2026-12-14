// ── EL DUELO POR FASES ────────────────────────────────────────────────────────
// LA REVOLUCIÓN DEL COMBATE (capitán: «arriésguense con los jefes; revolucionen
// la manera en que se juega»): desafiar un jefe ya no es un click y una tirada
// muda — es una CONVERSACIÓN DE GOLPES. El jefe telegrafía su intención (como
// un boss de verdad: lo pesado se anuncia, lo veloz castiga al distraído, lo
// que carga se puede cortar) y el capitán responde con una de tres posturas.
// Leer al jefe es la habilidad: la misma ley que manda el espíritu del barco
// («el Haki esquiva; nada existe sin un porqué»).
//
// Ley del duelo, una sola vez, para siempre:
//   · DEVASTADOR — lento y aplastante → SE ESQUIVA (y el jefe queda vendado).
//   · RÁPIDO — veloz y traicionero → la esquiva es apuesta; el Haki lo frena.
//   · CARGANDO — el aliento del infierno → SE CORTA (golpear interrumpe).
//
// Tres fases como los jefes canon: el anteojelador, la furia, el último aliento.
// El cuerpo del capitán paga de verdad (HP reales, piso 1): arriesgarse es
// arriesgarse. El estado vive en character.dueloEnCurso y sobrevive la recarga.

import { probabilidadSigiloJefe } from "./game.js";
import { getMapIslands } from "./map.js";

const FASES = {
  1: { nombre: "El anteojelador", mult: 1, peso: { devastador: 0.3, rapido: 0.5, aliento: 0.2 } },
  2: { nombre: "La furia", mult: 1.35, peso: { devastador: 0.35, rapido: 0.4, aliento: 0.25 } },
  3: { nombre: "El último aliento", mult: 1.7, peso: { devastador: 0.3, rapido: 0.35, aliento: 0.35 } }
};

const DANIO_BASE = { devastador: 24, rapido: 11, aliento: 30 };

export const CONFIANZA_APOYO_PUERTO = 60;
export const COSTO_APOYO_PUERTO = 15;

export function confianzaParaApoyo(character, islaId) {
  const confianza = character?.world?.story?.islands?.[islaId]?.trust;
  return confianza != null && Number.isFinite(Number(confianza)) ? Number(confianza) : 50;
}

// el telegraf: la intención se NOMBRA antes de llegar — leer es jugar
function telegrafiar(tipo, rng, fase) {
  const frases = {
    devastador: [
      "alza el brazo entero: el golpe parte va a partir el aire en dos",
      "retrocede un paso y junta todo el peso en un solo brazo"
    ],
    rapido: [
      "afila la mirada: va a venir un zarpazo veloz",
      "carga el pie trasero: un golpe corto, rápido, sin aviso"
    ],
    aliento: [
      "reúne aire entre los dientes: algo grande se está cargando",
      "se clava en el piso: el aliento del infierno se arma despacio"
    ],
    aturdido: [
      "el cielo se raja: tu voluntad dobla la de todos en la guarida",
      "tus ojos arden: el jefe tiembla, por un latido, sin querer"
    ],
    vendado: [
      "se sostiene el costado: su golpe veloz viene desarmado",
      "jadea: solo le queda la velocidad, sin fuerza detrás"
    ]
  };
  const lista = frases[tipo] || frases.rapido;
  return `${lista[Math.floor(rng() * lista.length)]} — ${fase === 2 ? "la furia lo acelera." : fase === 3 ? "es el final: la guarida entera lo alienta." : "se lee, se contesta."}`;
}

function elegirIntencion(rng, fase, forzada = null) {
  if (forzada) return { tipo: forzada, texto: telegrafiar(forzada, rng, fase) };
  const pesos = FASES[fase].peso;
  const r = rng();
  let acc = 0;
  for (const [tipo, p] of Object.entries(pesos)) {
    acc += p;
    if (r < acc) return { tipo, texto: telegrafiar(tipo, rng, fase) };
  }
  return { tipo: "rapido", texto: telegrafiar("rapido", rng, fase) };
}

// el golpe del capitán: fuerza, fruta y nivel pesan — el duelo premia el cuerpo entrenado
function golpeDelCapitan(character) {
  const base = 14 + (Number(character.stats?.strength) || 0) / 14 + (Number(character.fruit?.bonus) || 0) * 4;
  return Math.max(10, Math.min(26, Math.round(base)));
}

function daniarJefe(duelo, cantidad) {
  duelo.hpJefe = Math.max(0, Math.round((duelo.hpJefe - cantidad) * 10) / 10);
}

function daniarCapitan(character, cantidad, duelo = null) {
  // el piso 1 es la ley del mar en este juego: el duelo apabulla, no asesina
  // (el remate lo deciden los eventos del mundo, no un intercambio de golpes)
  // el blindaje defensivo (táctica del arquitecto) come un 15% de cada golpe
  const efectivo = cantidad * (duelo?.blindaje ?? 1);
  character.stats.health = Math.max(1, (Number(character.stats.health) || 1) - Math.round(efectivo));
}

function fasePorVida(hpJefe) {
  return hpJefe <= 33 ? 3 : hpJefe <= 66 ? 2 : 1;
}

// ── el duelo arranca: peaje de tropas, presentación y la primera intención ──
export function iniciarDuelo(character, boss, rng = Math.random, islaId = null, tactic = "fight") {
  if (!character || character.status === "dead" || character.captured) {
    return { ok: false, message: "Sin cuerpo para desafiar a nadie." };
  }
  if (character.location?.atSea) return { ok: false, message: "La guarida está en tierra: primero hay que atracar." };
  if (!boss || boss.status !== "active") return { ok: false, message: "Sin jefe en pie en esta isla." };
  if (character.dueloEnCurso) return { ok: false, message: "Hay un duelo abierto: terminarlo antes de desafiar a otro." };
  if (!["fight", "stealth", "defensive", "port-support"].includes(tactic)) return { ok: false, message: "Esa táctica no está disponible." };
  if (tactic === "port-support") {
    const isla = getMapIslands(character).find((entry) => entry.id === islaId && entry.name === character.location?.island);
    if (!isla || boss.island_id !== isla.id) return { ok: false, message: "El apoyo solo puede pedirse en la isla del jefe." };
    if (confianzaParaApoyo(character, islaId) < CONFIANZA_APOYO_PUERTO) {
      return { ok: false, message: `Necesitas ${CONFIANZA_APOYO_PUERTO} de confianza en este puerto para pedir apoyo.` };
    }
  }

  // LA GUARIDA NO SE ENFRENTA LIMPIO: las tropas cobran su peaje antes del duelo
  // — y la TÁCTICA del arquitecto decide CUÁNTO pesa: sigilo 0.25 si sorprende
  // (o 1.5 si embosca), defensiva 0.5, pelear el precio entero
  const troops = Math.max(0, Number(boss.troops) || 0);
  let multiplicador = tactic === "port-support" ? 0 : tactic === "defensive" ? 0.5 : 1;
  let sigiloSorprendio = null;
  if (tactic === "port-support") {
    const estado = character.world.story.islands[islaId];
    estado.trust = confianzaParaApoyo(character, islaId) - COSTO_APOYO_PUERTO;
    character.log.unshift({ time: new Date().toISOString(), message: `El puerto distrae a las tropas de ${boss.name}. Exponer a sus vecinos reduce la confianza a ${estado.trust}/100, incluso si te retiras.` });
  }
  if (tactic === "stealth") {
    sigiloSorprendio = rng() < probabilidadSigiloJefe(character);
    multiplicador = sigiloSorprendio ? 0.25 : 1.5;
    character.log.unshift({ time: new Date().toISOString(), message: sigiloSorprendio
      ? `La infiltración sorprende a ${boss.name} y evita a la mayor parte de sus tropas.`
      : `La infiltración fracasa: ${boss.name} prepara una emboscada.` });
  }
  const peaje = troops > 0 ? Math.min(Math.max(0, (Number(character.stats.health) || 0) - 1), Math.ceil(troops * 4 * multiplicador)) : 0;
  if (peaje > 0) {
    character.stats.health -= peaje;
    character.log.unshift({ time: new Date().toISOString(), message: `Las tropas de ${boss.name} (${troops}) cobran su peaje antes del duelo: -${peaje} HP.` });
  }

  character.dueloEnCurso = {
    jefe: boss.name,
    islaId: islaId,
    hpJefe: 100,
    fase: 1,
    faseNombre: FASES[1].nombre,
    turno: 0,
    haoshokuUsado: false,
    blindaje: tactic === "defensive" ? 0.85 : 1,
    intencion: null,
    relato: [
      tactic === "port-support" ? "Los vecinos distrajeron a las tropas y sorprendieron al jefe. El puerto teme represalias por haberse expuesto."
      : tactic === "defensive" ? "Entraste en guardia: menos peaje en las tropas y el cuerpo aguanta más cada golpe."
      : sigiloSorprendio ? `La infiltración funcionó: sorprendiste a ${boss.name} antes de que pudiera prepararse.`
      : sigiloSorprendio === false ? "La emboscada te recibió: llegás al duelo sangrando y él ya sabía que venías."
      : `${boss.name} te reconoce y sonríe con la boca llena de años de impunidad.`,
      "Ley del duelo: lo pesado se esquiva, lo que carga se corta, lo rápido castiga."
    ]
  };
  // la táctica abre el duelo: el sigilo sorprendido deja al jefe vendado; la
  // emboscada llega con el golpe pesado ya en el aire
  character.dueloEnCurso.intencion = elegirIntencion(rng, 1, tactic === "port-support" || sigiloSorprendio === true ? "vendado" : sigiloSorprendio === false ? "devastador" : null);
  character.log.unshift({ time: new Date().toISOString(), message: `Duelo abierto contra ${boss.name}: ${character.dueloEnCurso.intencion.texto}` });
  return { ok: true, message: `El duelo contra ${boss.name} comienza. Leé al jefe.` };
}

// ── el corazón: leer la intención, responder, vivir las consecuencias ────────
export function responderDuelo(character, accion, rng = Math.random) {
  const duelo = character?.dueloEnCurso;
  if (!duelo) return { ok: false, message: "No hay duelo abierto." };
  if (!["esquivar", "golpear", "haki"].includes(accion)) return { ok: false, message: "Esa postura no existe en este duelo." };
  if (character.status === "dead") return { ok: false, message: "El duelo terminó con el capitán." };
  if (character.captured || character.location?.atSea || (duelo.islaId && !getMapIslands(character).some((isla) => isla.id === duelo.islaId && isla.name === character.location?.island))) {
    return { ok: false, message: "Debes estar libre en la isla del duelo; también puedes retirarte." };
  }
  if (accion === "haki" && !character.haki?.busoshoku) {
    return { ok: false, message: "Todavía no has despertado el Haki de Armadura." };
  }

  const intencion = duelo.intencion?.tipo || "rapido";
  // EL JEFE VENDADO juega a lo veloz pero desarmado: misma lectura que «rápido»,
  // 60% del daño — leerlo bien igual paga (la venda se abre con un esquiva limpia)
  const esRapido = intencion === "rapido" || intencion === "vendado";
  const alivioVendado = intencion === "vendado" ? 0.6 : 1;
  const mult = FASES[duelo.fase].mult;
  const lineas = [];
  duelo.turno += 1;
  let golpe = golpeDelCapitan(character);
  let vendado = false;
  let aturdidoUsado = false;

  if (intencion === "devastador") {
    if (accion === "esquivar") {
      lineas.push("El golpe parte el aire donde ya no estás: el jefe queda vendado.");
      daniarJefe(duelo, golpe + 16); // la vendetta por leerlo bien
      vendado = true;
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.devastador * mult * 0.3, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("El brazo te pasa por encima de la Armadura: duele, pero estás de pie.");
    } else {
      daniarCapitan(character, DANIO_BASE.devastador * mult, duelo);
      daniarJefe(duelo, golpe);
      lineas.push(`Cambiaste golpes con algo que pesaba como un barco: -${Math.round(DANIO_BASE.devastador * mult)} HP.`);
    }
  } else if (esRapido) {
    if (accion === "esquivar") {
      if (rng() < 0.45) {
        daniarJefe(duelo, golpe + 8);
        lineas.push("Lo leíste: el zarpazo roza un pelo y tu golpe entra limpio.");
      } else {
        daniarCapitan(character, DANIO_BASE.rapido * mult * 0.9 * alivioVendado, duelo);
        daniarJefe(duelo, golpe);
        lineas.push("El zarpazo era mentira del doble: entró antes que tu esquiva.");
      }
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.rapido * mult * 0.2 * alivioVendado, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("La Armadura come el golpe veloz: casi ni se siente.");
    } else {
      daniarCapitan(character, DANIO_BASE.rapido * mult * alivioVendado, duelo);
      daniarJefe(duelo, golpe);
      lineas.push("Se lastimaron los dos: velocidad contra volumen.");
    }
  } else if (intencion === "aliento") {
    if (accion === "golpear") {
      daniarJefe(duelo, golpe + 22); // el corte corta la carga: el aliento muere adentro
      lineas.push("Tu golpe entró en la carga: el aliento le explotó en la cara.");
      vendado = true;
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.aliento * mult * 0.35, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("Aguantaste el aliento con la Armadura: el piso se quebró, vos no.");
    } else {
      daniarCapitan(character, DANIO_BASE.aliento * mult, duelo);
      lineas.push("Esquivaste algo que no apuntaba a vos: el aliento se tragó la guarida.");
    }
  } else if (intencion === "aturdido") {
    aturdidoUsado = true;
    duelo.haoshokuUsado = true;
    daniarJefe(duelo, golpe + 15);
    lineas.push("La voluntad propia dobló la ajena: golpe libre, sin respuesta.");
  }

  // HP del jefe en 0 → la victoria es del que lee; devuelvo el veredicto
  if (duelo.hpJefe <= 0) {
    lineas.push(`${duelo.jefe} cae de rodillas: la guarida entera aguanta el aire.`);
    character.log.unshift({ time: new Date().toISOString(), message: `Duelo ganado: ${duelo.jefe} cayó tras ${duelo.turno} intercambios.` });
    character.dueloEnCurso = null;
    return { ok: true, resultado: "victoria", relato: lineas, message: `Le ganaste el duelo a ${duelo.jefe}.` };
  }

  // el piso 1 derrotó al capitán antes que el jefe
  if ((Number(character.stats.health) || 0) <= 1) {
    lineas.push("El cuerpo dijo basta: la guarida te escupe hecho pedazos.");
    character.log.unshift({ time: new Date().toISOString(), message: `Duelo perdido contra ${duelo.jefe} tras ${duelo.turno} intercambios. La guarida queda en pie.` });
    character.dueloEnCurso = null;
    return { ok: true, resultado: "derrota", relato: lineas, message: `El duelo contra ${duelo.jefe} te venció. Volvé cuando el cuerpo aguante más.` };
  }

  // LA FURIA DESPIERTA: el jefe cambia cuando la vida cambia de tercio
  const nuevaFase = fasePorVida(duelo.hpJefe);
  if (nuevaFase !== duelo.fase) {
    duelo.fase = nuevaFase;
    duelo.faseNombre = FASES[nuevaFase].nombre;
    lineas.push(nuevaFase === 2
      ? "El jefe se levanta distinto: la furia despierta y golpea más fuerte."
      : "La guarida entera contiene el aire: es el último aliento de tu enemigo.");
    if (nuevaFase === 3 && character.haki?.haoshoku && !duelo.haoshokuUsado) {
      duelo.intencion = elegirIntencion(rng, nuevaFase, "aturdido");
      duelo.relato = [...lineas, duelo.intencion.texto, ...(duelo.relato || [])].slice(0, 5);
      return { ok: true, resultado: null, relato: lineas, message: "La furia cambió el duelo." };
    }
  }

  // siguiente intención: vendado juega a lo veloz; si no, el peso de la fase manda
  duelo.intencion = elegirIntencion(rng, duelo.fase, vendado ? "vendado" : null);
  duelo.relato = [...lineas, duelo.intencion.texto, ...(duelo.relato || [])].slice(0, 5);
  return { ok: true, resultado: null, relato: lineas, message: "El duelo sigue." };
}

// ── retirarse: la guarida te escupe, el jefe queda en pie, nadie cobra nada ──
export function retirarDuelo(character) {
  const duelo = character?.dueloEnCurso;
  if (!duelo) return { ok: false, message: "No hay duelo que abandonar." };
  character.dueloEnCurso = null;
  character.log.unshift({ time: new Date().toISOString(), message: `Te retiraste del duelo contra ${duelo.jefe}: la guarida queda en pie y lo sabe.` });
  return { ok: true, message: `Te retiraste del duelo contra ${duelo.jefe}. La guarida no olvida.` };
}
