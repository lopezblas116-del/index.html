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

import { probabilidadSigiloJefe, routeFor } from "./game.js";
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

// LA HISTORIA VIVE EN LOS GOLPES (capitán: «sentido de historia de One Piece»):
// los jefes canon telegrafían SUS movimientos de firma — el duelo contra
// Arlong se siente como Arlong, no como un stat block genérico
const MOVIMIENTOS_CANON = {
  "Arlong": {
    devastador: ["arquea el cuerpo entero: el SHARK ON DARTS va a partirte en dos", "clava su hocico de sierra en el piso: la embestida del saw-fish llega entera"],
    rapido: ["estira el diente largo hasta el filo: el naso corta antes que parpadees", "roza con la sierra en un arco corto: el corte del pez sierra"],
    aliento: ["bebe del tanque de agua hasta el tope: la piscina de sangre que hundió a Nami se arma", "reúne a sus oficiales al grito: la avaricia de ocho años pesa como un tesoro"]
  },
  "Higuma": {
    devastador: ["lanza el mosquete al hombro sin apuntar dos veces: la bala del bandido del monte", "carga con su banda entera detrás: la jauría del monte Corvo"],
    rapido: ["clava el cuchillo con la zurda: el tajo del que se cree intocable", "escupe y corta de un tajo: la soberbia del bandido famoso"],
    aliento: ["silba fuerte: la banda entera del monte baja a golpear juntos", "junta a los suyos alrededor: siete cobardes valen más que uno"]
  },
  "Capitán Morgan": {
    devastador: ["alza la mandíbula de acero: la guadaña del hacha-brazo baja vertical", "pisa firme y junta todo el acero: MORGAN HOKIRA parte de arriba a abajo"],
    rapido: ["arremete la mandíbula en un arco corto de acero", "gira el torso entero: el hacha roza antes de anunciar"],
    aliento: ["recita su propio rango: «yo soy el Capitán Morgan» — la soberbia se arma", "pisa el suelo del 153 hasta que la piedra cruje: la guadaña se eleva"]
  },
  "Kuro": {
    devastador: ["se ladea los lentes con la palma: el SHAKUSHI va a quedar invisible", "se desvanece entre los gatos: veinte siluetas, una sola hoja real"],
    rapido: ["aparece a un palmo sin sonido: la garra de gato ya pasó", "corre en línea recta imposible de seguir: una sombra con hojas"],
    aliento: ["ordena a los gatos negros rodear: la malla de Kuro se cierra", "recita el plan de tres años: la paciencia del mayordomo asesino"]
  },
  "Don Krieg": {
    devastador: ["abre el manto y alza el lanza-dardos: el veneno llega en lluvia", "apunta el cañón de hombreras a boca de jarro: la andanada del Don"],
    rapido: ["golpea con el guante de acero en un jab de toneladas", "lanza dos dardos venenosos en línea: la ciencia del Don"],
    aliento: ["sonríe con la máscara puesta: el MH-5 se desliza entre sus dedos", "funda el escudo de hombreras: «el arma más grande del East Blue» se arma"]
  },
  "Buggy": {
    devastador: ["se separa del cuerpo entero y vuela a por vos: el festival del cuarteador", "apunta la Bala Muggy al frente: el cañón de la ciruela explota en el piso"],
    rapido: ["lanza los pies descalzos girando: patadas que vuelven solas", "aparece la daga flotando sin mano que la empuje"],
    aliento: ["junta el corazón con las manos: «¡EL GRAN FESTIVAL DEL CUARTEADOR!»", "funde los cuernos de payaso con la Bala Muggy: el boom que arranca techos"]
  },
  "Capitán Smoker": {
    devastador: ["exhala humo blanco por todo el cuerpo: el puño de niebla que no se esquiva a medias", "clava el jutte de piedra marina: el arma que le quita el aire a las frutas"],
    rapido: ["se desliza como bruma y golpea con la punta del jutte", "el humo te rodea: un codo de niebla entra por el flanco"],
    aliento: ["se toma la puro de la boca y sonríe: «no te escaparás, mocoso» — la cacería se arma", "llena la guarida entera de humo blanco: la niebla que atrapó piratas por años"]
  },
  "Vicealmirante Sakazuki": {
    devastador: ["el brazo se vuelve magma: el DAI FUNKA cae como una erupción", "funde el puño en lava viva: la justicia absoluta llega ardiendo"],
    rapido: ["salpica magma en un latigazo corto: la ceniza quema antes del golpe", "golpea con la roca fundida a medio enfriar"],
    aliento: ["levanta los dos brazos al cielo: el RYUSEI KAZAN llueve meteoritos de magma", "el piso se derrite a sus pies: «la justicia es lo único que queda en pie»"]
  },
  "Magellan": {
    devastador: ["abre la boca negra de veneno: la HYDRA de tres cabezas sube por la pared", "apoya las manos en el piso: el charco de veneno burbujea hacia vos"],
    rapido: ["lanza un chorro corto de veneno azulado: el ácido que derretía celdas de Impel Down", "apunta la lanza de veneno en una estocada"],
    aliento: ["se traga su propio té venenoso y sonríe: «DOKU GUMO» — la nube llena la guarida", "junta las palmas: el Venom Demon sube como una marea púrpura"]
  }
};

// LA FAMILIA DE GUARDIAS (20 «Guardián de…» del roster): la causa está en el
// nombre — cuidan la isla, y la isla pesa: defienden el umbral como su dueño
const MOVIMIENTOS_GUARDIA = {
  devastador: ["toma la posta de su templo: la guardia entera de la isla baja sobre vos", "alza el símbolo de su umbral: el peso de la isla entera en el brazo"],
  rapido: ["aparece entre las sombras del umbral: la garra del custodio", "se desliza por la piedra sagrada: un corte de la vieja escuela"],
  aliento: ["invoca a la isla entera: las campanas del umbral anuncian la defensa", "reúne la guardia local alrededor: la isla defiende a su guardián"]
};

// el telegraf: la intención se NOMBRA antes de llegar — leer es jugar
function telegrafiar(tipo, rng, fase, jefe = null) {
  // el canon primero: si el jefe tiene movimientos de firma, esos se leen
  const canon = jefe && MOVIMIENTOS_CANON[jefe];
  // los «Guardián de…» comparten el alma del puesto: la isla defiende a su guardián
  const guardia = !canon && jefe && jefe.startsWith("Guardián") ? MOVIMIENTOS_GUARDIA[tipo] : null;
  const listaCanon = canon?.[tipo] || guardia;
  if (listaCanon) {
    return `${listaCanon[Math.floor(rng() * listaCanon.length)]} — ${fase === 2 ? "la furia lo acelera." : fase === 3 ? "es el final: la guarida entera lo alienta." : "se lee, se contesta."}`;
  }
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

function elegirIntencion(rng, fase, forzada = null, jefe = null) {
  if (forzada) return { tipo: forzada, texto: telegrafiar(forzada, rng, fase, jefe) };
  const pesos = FASES[fase].peso;
  const r = rng();
  let acc = 0;
  for (const [tipo, p] of Object.entries(pesos)) {
    acc += p;
    if (r < acc) return { tipo, texto: telegrafiar(tipo, rng, fase, jefe) };
  }
  return { tipo: "rapido", texto: telegrafiar("rapido", rng, fase, jefe) };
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
    lecturas: 0, // LA RESONANCIA: las lecturas limpias encadenadas alimentan la apuesta
    apuestaGanada: false,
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
  character.dueloEnCurso.intencion = elegirIntencion(rng, 1, tactic === "port-support" || sigiloSorprendio === true ? "vendado" : sigiloSorprendio === false ? "devastador" : null, boss.name);
  character.log.unshift({ time: new Date().toISOString(), message: `Duelo abierto contra ${boss.name}: ${character.dueloEnCurso.intencion.texto}` });
  return { ok: true, message: `El duelo contra ${boss.name} comienza. Leé al jefe.` };
}

// ── el corazón: leer la intención, responder, vivir las consecuencias ────────
export function responderDuelo(character, accion, rng = Math.random) {
  const duelo = character?.dueloEnCurso;
  if (!duelo) return { ok: false, message: "No hay duelo abierto." };
  // la migración del duelo viejo: el medidor nace a 0 aunque el save no lo conozca
  duelo.lecturas ??= 0;
  duelo.apuestaGanada ??= false;
  if (!["esquivar", "golpear", "haki", "todo-o-nada"].includes(accion)) return { ok: false, message: "Esa postura no existe en este duelo." };
  // EL TODO O NADA es la apuesta de la voluntad: solo se abre con 3 lecturas
  // limpias encadenadas — el aire se corta, la guarida aguanta la respiración
  if (accion === "todo-o-nada") {
    if ((Number(duelo.lecturas) || 0) < 3) {
      return { ok: false, message: `La voluntad no está afinada: ${Number(duelo.lecturas) || 0} lecturas limpias de 3. Seguí leyendo.` };
    }
    return responderTodoONada(character, rng);
  }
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

  const leer = (limpia) => { duelo.lecturas = Math.max(0, Math.min(5, (Number(duelo.lecturas) || 0) + (limpia ? 1 : -1))); };
  if (intencion === "devastador") {
    if (accion === "esquivar") {
      lineas.push("El golpe parte el aire donde ya no estás: el jefe queda vendado.");
      daniarJefe(duelo, golpe + 16); // la vendetta por leerlo bien
      vendado = true;
      leer(true); // LECTURA LIMPIA: la más grande del duelo
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.devastador * mult * 0.3, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("El brazo te pasa por encima de la Armadura: duele, pero estás de pie.");
      leer(false);
    } else {
      daniarCapitan(character, DANIO_BASE.devastador * mult, duelo);
      daniarJefe(duelo, golpe);
      lineas.push(`Cambiaste golpes con algo que pesaba como un barco: -${Math.round(DANIO_BASE.devastador * mult)} HP.`);
      leer(false);
    }
  } else if (esRapido) {
    if (accion === "esquivar") {
      if (rng() < 0.45) {
        daniarJefe(duelo, golpe + 8);
        lineas.push("Lo leíste: el zarpazo roza un pelo y tu golpe entra limpio.");
        leer(true); // LECTURA LIMPIA: el doble mentía y el ojo lo vio
      } else {
        daniarCapitan(character, DANIO_BASE.rapido * mult * 0.9 * alivioVendado, duelo);
        daniarJefe(duelo, golpe);
        lineas.push("El zarpazo era mentira del doble: entró antes que tu esquiva.");
        leer(false);
      }
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.rapido * mult * 0.2 * alivioVendado, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("La Armadura come el golpe veloz: casi ni se siente.");
      leer(false);
    } else {
      daniarCapitan(character, DANIO_BASE.rapido * mult * alivioVendado, duelo);
      daniarJefe(duelo, golpe);
      lineas.push("Se lastimaron los dos: velocidad contra volumen.");
      leer(false);
    }
  } else if (intencion === "aliento") {
    if (accion === "golpear") {
      daniarJefe(duelo, golpe + 22); // el corte corta la carga: el aliento muere adentro
      lineas.push("Tu golpe entró en la carga: el aliento le explotó en la cara.");
      vendado = true;
      leer(true); // LECTURA LIMPIA: cortar la carga es el arte del espadachín
    } else if (accion === "haki") {
      daniarCapitan(character, DANIO_BASE.aliento * mult * 0.35, duelo);
      daniarJefe(duelo, 6 + (Number(character.stats?.strength) || 0) / 20);
      lineas.push("Aguantaste el aliento con la Armadura: el piso se quebró, vos no.");
      leer(false);
    } else {
      daniarCapitan(character, DANIO_BASE.aliento * mult, duelo);
      lineas.push("Esquivaste algo que no apuntaba a vos: el aliento se tragó la guarida.");
      leer(false);
    }
  } else if (intencion === "aturdido") {
    aturdidoUsado = true;
    duelo.haoshokuUsado = true;
    daniarJefe(duelo, golpe + 15);
    lineas.push("La voluntad propia dobló la ajena: golpe libre, sin respuesta.");
    leer(true); // la voluntad también se lee
  }

  // EL DUELO ALIMENTA EL HAKI (causa canon): intercambiar con un tirano es
  // batalla peligrosa — las mismas causas que resolveCombat, en el mismo mar
  const ruta = routeFor(character.originSea);
  const enGrandLine = ruta.indexOf("Reverse Mountain") >= 0 && Number(character.location?.routeIndex) >= ruta.indexOf("Reverse Mountain");
  if (enGrandLine) {
    character.haki.grandLineSince ??= Date.now();
    character.haki.survivalEvents += 1;
    character.haki.resonance = (Number(character.haki.resonance) || 0) + 3;
  }

  // HP del jefe en 0 → la victoria es del que lee; devuelvo el veredicto
  if (duelo.hpJefe <= 0) {
    const apuesta = Boolean(duelo.apuestaGanada);
    lineas.push(apuesta
      ? `${duelo.jefe} cae de rodillas: el golpe que apostaste cierra la era del tirano.`
      : `${duelo.jefe} cae de rodillas: la guarida entera aguanta el aire.`);
    character.log.unshift({ time: new Date().toISOString(), message: `Duelo ganado: ${duelo.jefe} cayó tras ${duelo.turno} intercambios${apuesta ? " (TODO O NADA)" : ""}.` });
    reaccionTripulacion(character, rng, apuesta ? "apuestaGanada" : "victoria", duelo.jefe);
    character.dueloEnCurso = null;
    return { ok: true, resultado: "victoria", apuestaGanada: apuesta, relato: lineas, message: `Le ganaste el duelo a ${duelo.jefe}.` };
  }

  // el piso 1 derrotó al capitán antes que el jefe
  if ((Number(character.stats.health) || 0) <= 1) {
    lineas.push("El cuerpo dijo basta: la guarida te escupe hecho pedazos.");
    // EL RUMOR DE LA CAÍDA: el mundo recuerda la humillación — causa y efecto
    // (el que cayó ante un tirano tiene que volver a ganarse el nombre)
    character.world.news ??= [];
    character.world.news.unshift({ type: "rumor", text: `Se rumorea que ${character.name} cayó ante ${duelo.jefe} — el puerto lo susurra y la recompensa espera su próximo intento.`, day: character.world.day, location: character.location?.island });
    character.world.news = character.world.news.slice(0, 60);
    character.log.unshift({ time: new Date().toISOString(), message: `Duelo perdido contra ${duelo.jefe} tras ${duelo.turno} intercambios. La guarida queda en pie.` });
    reaccionTripulacion(character, rng, "derrota", duelo.jefe);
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
      duelo.intencion = elegirIntencion(rng, nuevaFase, "aturdido", duelo.jefe);
      duelo.relato = [...lineas, duelo.intencion.texto, ...(duelo.relato || [])].slice(0, 5);
      return { ok: true, resultado: null, relato: lineas, message: "La furia cambió el duelo." };
    }
  }

  // siguiente intención: vendado juega a lo veloz; si no, el peso de la fase manda
  duelo.intencion = elegirIntencion(rng, duelo.fase, vendado ? "vendado" : null, duelo.jefe);
  duelo.relato = [...lineas, duelo.intencion.texto, ...(duelo.relato || [])].slice(0, 5);
  return { ok: true, resultado: null, relato: lineas, message: "El duelo sigue." };
}

// LA TRIPULACIÓN MIRA EL DUELO: la lealtad no es un número suelto — la banda
// juzga al capitán cuando arriesga. Canon: los que siguen a Luffy lo siguen
// POR cómo arriesga (Zoro juró tras ver el riesgo, no tras las victorias).
//   victoria común +4 · TODO O NADA ganado +8 (la cubierta vibra)
//   TODO O NADA fallado −6 (jugaste con nuestras vidas) · derrota −4
function reaccionTripulacion(character, rng, tipo, jefe) {
  const crew = character.crew;
  if (!Array.isArray(crew) || !crew.length) return;
  const cambios = { victoria: 4, apuestaGanada: 8, apuestaFallada: -6, derrota: -4 };
  const delta = cambios[tipo] ?? 0;
  if (!delta) return;
  for (const member of crew) member.loyalty = Math.max(0, Math.min(100, (Number(member.loyalty) || 50) + delta));
  const member = crew[Math.floor(rng() * crew.length)] || crew[0];
  const lineas = {
    victoria: `${member.name} canta la victoria en la cubierta: ${jefe} cayó y la banda lo vio. La lealtad sube (${delta > 0 ? "+" : ""}${delta}).`,
    apuestaGanada: `${member.name} te mira distinto después del golpe que apostaste: "ese es el capitán que juré seguir". La cubierta entera vibra (+${delta} lealtad).`,
    apuestaFallada: `${member.name} aprieta los puños en la cubierta: "jugaste con nuestras vidas, capitán". La bestia respiró y la banda lo sintió (${delta} lealtad).`,
    derrota: `${member.name} te carga de vuelta al puerto: la derrota pesa doble cuando todos la ven (${delta} lealtad).`
  };
  character.log.unshift({ time: new Date().toISOString(), message: lineas[tipo] });
}

// EL TODO O NADA (capitán: «arriesguense»): con 3 lecturas limpias la voluntad
// se afina y se abre LA apuesta — todo el daño en un golpe que puede cerrar la
// era del tirano, o despertar a la bestia que te cobra con todo. La adicción
// es la casi-derrota: caer al piso 1 y ver al jefe respirar de nuevo.
function responderTodoONada(character, rng) {
  const duelo = character.dueloEnCurso;
  const mult = FASES[duelo.fase].mult;
  const golpe = golpeDelCapitan(character) * 2.2; // LA APUESTA: 2.2× en un solo golpe
  duelo.turno += 1;
  const lineas = [];
  lineas.push("El aire se corta: dejás la guardia y apostás todo el cuerpo en un golpe.");
  daniarJefe(duelo, golpe);
  lineas.push(`Tu golpe entró con todo lo que tenés: -${Math.round(golpe)} HP al tirano.`);
  if (duelo.hpJefe <= 0) {
    duelo.apuestaGanada = true; // la victoria se cobra con el precio del riesgo
    lineas.push(`${duelo.jefe} cae con el golpe que apostaste: la guarida entera no puede respirar.`);
    character.log.unshift({ time: new Date().toISOString(), message: `TODO O NADA: ${duelo.jefe} cayó con la apuesta de ${character.name} tras ${duelo.turno} intercambios.` });
    reaccionTripulacion(character, rng, "apuestaGanada", duelo.jefe);
    character.dueloEnCurso = null;
    return { ok: true, resultado: "victoria", apuestaGanada: true, relato: lineas, message: `La apuesta pagó: ${duelo.jefe} cayó con tu golpe final.` };
  }
  // LA BESTIA RESPIRA: la apuesta falló — contra a 1.7× sin defensa posible,
  // el piso 1 te recibe y el tirano se levanta con el 15% de su vida
  const contra = DANIO_BASE.devastador * mult * 1.7;
  daniarCapitan(character, contra, duelo);
  const respiracion = Math.round(duelo.hpJefe * 0 + 15); // +15 HP: el aliento que volvió
  duelo.hpJefe = Math.min(100, duelo.hpJefe + 15);
  duelo.lecturas = 0; // la voluntad se quebró: hay que volver a leer
  lineas.push(`Falló: ${duelo.jefe} aguanta la apuesta y cobra sin aviso (-${Math.round(contra)} HP).`);
  lineas.push("La bestia respira de nuevo: se levanta con el aliento que creías robado. La guarida ruge.");
  if ((Number(character.stats.health) || 0) <= 1) {
    lineas.push("Quedás de pie por inercia: el cuerpo no aguanta otra apuesta.");
  }
  character.log.unshift({ time: new Date().toISOString(), message: `TODO O NADA falló contra ${duelo.jefe}: la bestia respiró (+${respiracion} HP) y cobró a 1.7×.` });
  reaccionTripulacion(character, rng, "apuestaFallada", duelo.jefe);
  // el jefe sigue vivo: nueva intención con la furia puesta
  duelo.intencion = elegirIntencion(rng, duelo.fase, null, duelo.jefe);
  duelo.relato = [...lineas, duelo.intencion.texto, ...(duelo.relato || [])].slice(0, 5);
  return { ok: true, resultado: null, relato: lineas, message: "La apuesta falló: la bestia respira." };
}

// ── retirarse: la guarida te escupe, el jefe queda en pie, nadie cobra nada ──
export function retirarDuelo(character) {
  const duelo = character?.dueloEnCurso;
  if (!duelo) return { ok: false, message: "No hay duelo que abandonar." };
  character.dueloEnCurso = null;
  character.log.unshift({ time: new Date().toISOString(), message: `Te retiraste del duelo contra ${duelo.jefe}: la guarida queda en pie y lo sabe.` });
  return { ok: true, message: `Te retiraste del duelo contra ${duelo.jefe}. La guarida no olvida.` };
}
