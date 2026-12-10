// ═══════════════════════════════════════════════════════════════════════════
// EL MODO BIT · datos de una vida entera (refs #36 — «mi juego debería ser bit»)
// BitLife a lo One Piece: nacer en un puerto del mundo vivo, envejecer año a
// año, elegir entre el yunque y el mar, y morir — para que el linaje siga.
// Tono: sombrío, seco, rioplatense. Los efectos son DECLARATIVOS (engine los
// aplica con rng inyectado): la suite puede reproducir una vida entera.
// ═══════════════════════════════════════════════════════════════════════════

export const FAMILIAS = ['Grey', 'Vela', 'Tempestad', 'Cuervo', 'Marea', 'Ferro', 'Ánima', 'Breach'];
export const NOMBRES_HOMBRE = ['Rurik', 'Tomás', 'Silas', 'Ezra', 'Nicanor', 'Bran', 'Odrán', 'Fausto'];
export const NOMBRES_MUJER = ['Makino', 'Ada', 'Nerea', 'Lys', 'Corina', 'Salomé', 'Bruna', 'Ines'];
export const PUERTOS_NATALES = ['Isla Dawn', 'Foosha', 'Baterilla', 'Ohara', 'Un puerto sin nombre'];

// ── Oficios: carreras con escalafón. Salario anual por nivel (฿). ──
export const CARRERAS = {
  pirata: { nombre: 'Piratería', sueldoCartel: true, rangos: [
    ['Grumete', 1200], ['Espada del puente', 3600], ['Contramaestre', 9000], ['Capitán pirata', 26000], ['Terror del mar', 90000]
  ] },
  marina: { nombre: 'Marina', sueldoCartel: false, rangos: [
    ['Recluta', 900], ['Sargento', 2800], ['Teniente', 7500], ['Comodoro', 21000], ['Almirante', 80000]
  ] },
  comercio: { nombre: 'Comercio', sueldoCartel: false, rangos: [
    ['Cargador de muelle', 800], ['Corredor de ron', 2400], ['Dueño de bodega', 8000], ['Armador', 30000], ['Señor del puerto', 120000]
  ] },
  oficio: { nombre: 'Oficio portuario', sueldoCartel: false, rangos: [
    ['Aprendiz de carpintero', 600], ['Carpintero de ribera', 1900], ['Constructor de cascos', 6000], ['Maestro astillero', 22000]
  ] }
};

// ── Educación: cada nivel abre salarios mejores y eventos. Estudiar cuesta un
//    año de fila y sube Tino; en familia pobre, estudiar también cansa. ──
export const ESTUDIOS = [
  { k: 'letras', nombre: 'Letras del puerto', edadMin: 6, costo: 60 },
  { k: 'academia', nombre: 'Academia náutica', edadMin: 14, costo: 450, requiere: 'letras' },
  { k: 'universidad', nombre: 'Universidad del Mar', edadMin: 18, costo: 1800, requiere: 'academia' }
];

// ── Eventos de vida. min/max = edad. Opciones con efectos declarativos:
//    vida/animo/tino/rostro ±, berries ±, cartel +, flags: prision|emborracha|
//    amor|casamiento|hijo|enfermo|descuido. El engine los aplica.
export const EVENTOS = [
  // ── infancia (0-5): el mundo ya cobra ──
  { id: 'nino-hambre', min: 1, max: 5, peso: 3, texto: 'El hambre entra sin llamar. Tu madre reparte su porción y dice que no le gusta comer.', opciones: [
    { t: 'Aceptar tu mitad', fx: { animo: -4, vida: -2 } },
    { t: 'Pedir más', fx: { animo: -1, rostro: -2, texto: 'Gritaste. En un puerto hambriento, gritar cobra fama.' } }
  ] },
  { id: 'nino-tormenta', min: 2, max: 6, peso: 2, texto: 'Una tormenta se lleva el techo. Dormís una semana bajo una lona que gotea sal.', opciones: [
    { t: 'Aguantar', fx: { vida: -3, tino: +2 } },
    { t: 'Robar una lona del astillero', fx: { berries: +40, cartel: +30, animo: -3, texto: 'La lona era del astillero. Nadie te buscó. Todavía.' } }
  ] },
  { id: 'nino-mar', min: 3, max: 7, peso: 3, texto: 'El mar te llama. Un viejo lobo de mar te enseña a leer las olas sin dejarte tocar el agua.', opciones: [
    { t: 'Aprender del viejo', fx: { tino: +4, animo: +2 } },
    { t: 'Entrar igual al agua', fx: { tino: +1, vida: -5, texto: 'Casi te comen las corrientes. Aprendiste, igual.' } }
  ] },
  { id: 'nino-bandido', min: 4, max: 8, peso: 2, texto: 'Un bandido de la sierra baja al pueblo y toma rehenes para el pan. Vos te escondés detrás de un barril.', opciones: [
    { t: 'Quedarte quieto', fx: { animo: -3 } },
    { t: 'Mirar todo', fx: { tino: +3, animo: -5, texto: 'Viste cómo se negocia la vida. No se borra fácil.' } }
  ] },

  // ── escuela (6-13) ──
  { id: 'esc-maestro', min: 6, max: 13, peso: 3, texto: 'El maestro del puerto golpea la mesa: «La letra es la única espada que nadie te puede fundir».', opciones: [
    { t: 'Escucharlo de verdad', fx: { tino: +5 } },
    { t: 'Burlarte', fx: { animo: +3, tino: -2, rostro: +1, texto: 'Te reís con los tuyos. El maestro te olvida; vos no.' } }
  ] },
  { id: 'esc-pelea', min: 7, max: 14, peso: 2, texto: 'Un compañero dice que tu padre huyó del mar. Le rompés el labio en el muelle.', opciones: [
    { t: 'Orgullo', fx: { animo: +2, rostro: -2, cartel: +20 } },
    { t: 'Pedir perdón', fx: { tino: +3, animo: -2 } }
  ] },
  { id: 'esc-trabajo', min: 8, max: 15, peso: 3, texto: 'Tu familia necesita la paga de un niño: cargás ron y sal hasta que te sangran las manos.', opciones: [
    { t: 'Trabajar', fx: { berries: +180, tino: -1, vida: -3 } },
    { t: 'Negarte y estudiar', fx: { animo: +1, tino: +4, berries: -30, texto: 'El hambre aprieta en casa; tu tino crece de todos modos.' } }
  ] },
  { id: 'esc-enfermo', min: 6, max: 15, peso: 2, texto: 'La fiebre del muelle te tumba en pleno invierno. Hay un médico, pero cobra.', opciones: [
    { t: 'Pagar al médico', fx: { berries: -220, vida: +8 } },
    { t: 'Aguantar en casa', fx: { vida: -10, animo: -3 } }
  ] },

  // ── adolescencia (14-17) ──
  { id: 'ado-amor', min: 14, max: 17, peso: 3, texto: 'Una muchacha del mercado te mira de reojo cuando descargás sal. El corazón te traiciona.', opciones: [
    { t: 'Cortejarla', fx: { amor: +2, animo: +4 } },
    { t: 'Mirar para otro lado', fx: { animo: -2, tino: +1 } }
  ] },
  { id: 'ado-reclutador', min: 15, max: 17, peso: 2, texto: 'Un sargento de la Marina ofrece paga y techo a los que firmen hoy. En la fila hay dos que no vuelven nunca.', opciones: [
    { t: 'Firmar', fx: { carrera: 'marina', texto: 'Firmaste por el pan, no por la justicia. La Marina no pregunta.' } },
    { t: 'Seguir libre', fx: { animo: +1 } }
  ] },
  { id: 'ado-pirata', min: 15, max: 17, peso: 2, texto: 'Una goleta negra echa anclas de noche. Su capitana ofrece lugar a los que no teman al patíbulo.', opciones: [
    { t: 'Subir a la goleta', fx: { carrera: 'pirata', cartel: +200, texto: 'Tu nombre entró en una lista con precio.' } },
    { t: 'Quedarte en tu puerto', fx: { animo: +2 } }
  ] },
  { id: 'ado-duelo', min: 14, max: 17, peso: 2, texto: 'Un muchacho mayor te corta el camino y pide el respeto «con la punta del cuchillo».', opciones: [
    { t: 'Pelear', fx: { vida: -8, animo: +3, cartel: +40, texto: 'Perdiste sangre, ganaste nombre.' } },
    { t: 'Ceder el paso', fx: { animo: -5, tino: +2, texto: 'El puerto no olvida quién cedió. Vos tampoco.' } }
  ] },

  // ── adulto joven (18-30): trabajo, amor, delito ──
  { id: 'adu-oferta', min: 18, max: 30, peso: 3, texto: 'Un mercader te ofrece cargarte la bodega entera por el doble, «si no preguntás qué hay adentro».', opciones: [
    { t: 'No preguntar', fx: { berries: +900, cartel: +150, animo: -2 } },
    { t: 'Preguntar y negarte', fx: { tino: +2, animo: -1 } }
  ] },
  { id: 'adu-casamiento', min: 20, max: 34, peso: 2, amorMin: 1, texto: 'Hay amor en la mesa y pan para compartir. Se habla de casamiento, sin música, con testigos del muelle.', opciones: [
    { t: 'Casarse', fx: { casamiento: 1, animo: +6, berries: -300 } },
    { t: 'Esperar', fx: { animo: -2 } }
  ] },
  { id: 'adu-hijo', min: 21, max: 38, peso: 2, casado: true, texto: 'Llora un recién nacido en la habitación del fondo. El linaje sigue, con frío y todo.', opciones: [
    { t: 'Recibirlo', fx: { hijo: 1, animo: +5, vida: -2 } }
  ] },
  { id: 'adu-tormenta-cargo', min: 18, max: 45, peso: 2, trabaja: true, texto: 'Tu barco desarga en plena tormenta o pierde la carga. El capitán grita que el mar cobra interés.', opciones: [
    { t: 'Descargar', fx: { berries: +1400, vida: -9, animo: +1 } },
    { t: 'Negarte', fx: { animo: -2, texto: 'El capitán te mira frío. Tu puesto apenas aguanta.' } }
  ] },
  { id: 'adu-emboscada', min: 18, max: 40, peso: 2, texto: 'Volvés del puerto de noche. Tres sombras cierran el callejón: quieren lo que hay en tu bolsillo.', opciones: [
    { t: 'Dar todo', fx: { berries: -600, animo: -5 } },
    { t: 'Pelear', fx: { vida: -12, berries: +200, cartel: +90, texto: 'Sangraste de la frente, pero saliste con lo tuyo y algo ajeno.' } }
  ] },
  { id: 'adu-fortunacorrupta', min: 19, max: 45, peso: 1, texto: 'El recaudador del puerto te propone sumar nombres falsos a la nómina y repartir la diferencia.', opciones: [
    { t: 'Aceptar', fx: { berries: +2600, cartel: +300, animo: -4, descuido: 1 } },
    { t: 'Denunciarlo', fx: { tino: +2, animo: -3, berries: +150, texto: 'El recaudador cayó. Vos quedaste con un gesto amargo y ฿150 de recompensa.' } }
  ] },
  { id: 'adu-alfredmar', min: 22, max: 50, peso: 2, trabaja: true, texto: 'En el fondo de la bodega hay una caja sin registro. Nadie vio nada; el piso la cubre.', opciones: [
    { t: 'Hundirla en el mar', fx: { animo: +3, tino: +1 } },
    { t: 'Cargarla', fx: { berries: +3200, cartel: +400, descuido: 1, texto: 'La caja olía a monedas y a delación.' } }
  ] },

  // ── madurez (31-55): la caída lenta ──
  { id: 'mad-hijolejos', min: 31, max: 55, peso: 2, hijoMin: 1, texto: 'Tu hijo quiere el mar, no el oficio. Discuten en el muelle con la marea subiendo.', opciones: [
    { t: 'Dejarlo ir', fx: { animo: -2, tino: +1 } },
    { t: 'Encadenarlo al oficio', fx: { animo: -5, texto: 'Se quedó. Nunca te lo perdonó del todo.' } }
  ] },
  { id: 'mad-vidaindulgencia', min: 33, max: 55, peso: 2, texto: 'El ron barato del puerto pega fuerte a esta edad. Hay noches que no volvés.', opciones: [
    { t: 'Cortar de una vez', fx: { vida: +5, animo: -2 } },
    { t: 'Seguir la ola', fx: { vida: -7, animo: +3, emborracha: 1 } }
  ] },
  { id: 'mad-carta-marina', min: 30, max: 50, peso: 2, cartelMin: 500, texto: 'Un oficial de la Marina muestra en tu puerta un cartel con tu cara: «Puede entregarse, o puede caer».', opciones: [
    { t: 'Sobornar', fx: { berries: -3000, cartel: -200 } },
    { t: 'Rirse en su cara', fx: { cartel: +400, animo: +3, vida: -3 } }
  ] },
  { id: 'mad-familia-muerte', min: 34, max: 60, peso: 3, texto: 'Llega la carta que se lee de pie: tu padre murió mirando el mar, como vivió.', opciones: [
    { t: 'Volver al entierro', fx: { animo: -6, berries: -400 } },
    { t: 'No volver', fx: { animo: -9, tino: +1 } }
  ] },
  { id: 'mad-espalda', min: 38, max: 58, peso: 3, trabaja: true, texto: 'La espalda ya no perdona el peso del puerto. El médico dice «menos carga, más años».', opciones: [
    { t: 'Aligerar el trabajo', fx: { berries: -800, vida: +6 } },
    { t: 'Seguir cargando', fx: { vida: -8, berries: +600 } }
  ] },

  // ── vejez (56-90): lo que queda ──
  { id: 'vej-nietos', min: 56, max: 80, peso: 3, hijoMin: 1, texto: 'Un nieto te pide historias del mar. Le contás las que se pueden contar de noche.', opciones: [
    { t: 'Contarlas todas', fx: { animo: +6 } },
    { t: 'Callar las oscuras', fx: { animo: +2, tino: +2 } }
  ] },
  { id: 'vej-frente-mar', min: 57, max: 85, peso: 3, texto: 'Te sentás todas las tardes frente al mar. El médico dice que el cuerpo pide menos años de los que promete el alma.', opciones: [
    { t: 'Aceptar el cuerpo', fx: { animo: +4, vida: +2 } },
    { t: 'Renegar', fx: { animo: -3, vida: -3 } }
  ] },
  { id: 'vej-legado', min: 60, max: 88, peso: 2, texto: 'El notario del puerto pregunta qué dejarás a tu sangre: el nombre, la deuda, o el silencio.', opciones: [
    { t: 'El nombre y lo ahorrado', fx: { animo: +3, berries: -200 } },
    { t: 'El silencio', fx: { animo: -1, tino: +2 } }
  ] },
  { id: 'vej-tempestad', min: 56, max: 92, peso: 2, texto: 'Una tempestad histórica arranca el techo del pueblo y parte el muelle en dos. Tu casa aguanta por unas tablas.', opciones: [
    { t: 'Reparar vos mismo', fx: { vida: -6, animo: +2 } },
    { t: 'Pagar reparo', fx: { berries: -1200, vida: +2 } }
  ] }
];

// ── Hechos duros del delito (sin opciones: el engine aplica riesgo) ──
export const DELITOS = [
  { id: 'robo-bolsillo', nombre: 'Vaciar bolsillos en el mercado', minEdad: 12, ganancia: [80, 400], riesgo: 0.22, cartel: 40 },
  { id: 'robo-bodega', nombre: 'Forzar una bodega de ron', minEdad: 16, ganancia: [400, 1600], riesgo: 0.3, cartel: 150 },
  { id: 'asalto-camino', nombre: 'Asaltar un correo en el camino del acantilado', minEdad: 18, ganancia: [1200, 5000], riesgo: 0.38, cartel: 400 },
  { id: 'pirateria', nombre: 'Abordar una goleta de comercio', minEdad: 18, ganancia: [3000, 14000], riesgo: 0.45, cartel: 1200 }
];

// ── Enfermedades y finales sombríos ──
export const ENFERMEDADES = [
  { nombre: 'la fiebre del muelle', fx: { vida: -14 } },
  { nombre: 'el pulmón hundido por la sal', fx: { vida: -18 } },
  { nombre: 'una calentura que sube desde la herida vieja', fx: { vida: -12 } },
  { nombre: 'la sangre espesa del ron', fx: { vida: -16 } }
];

export const CAUSAS_DE_MUERTE = [
  'el mar cobró lo que prestó', 'una calentura sin médico ni moneda',
  'la espalda cedió en plena descarga', 'el patíbulo del puerto por deudas de sangre',
  'una tormenta que no distingue nombres', 'la vejez, como cobra siempre',
  'un cuchillo del callejón que nadie reclamó', 'el ron, que también es deuda'
];

export const FRASES_NACIMIENTO = [
  'Naciste con la marea baja y el puerto en huelga. El mundo ni se enteró.',
  'Lloraste por primera vez entre redes mojadas. Nadie apuntó la fecha.',
  'El parto fue en la trastienda de una taberna. La comadrona cobró en berries falsos.',
  'Llegaste en invierno, cuando el puerto solo paga en deudas.'
];

export const FRASES_ANIVERSARIO = [
  'Un año más. El mar sigue ahí, paciente.',
  'Cumplís años sin torta: la madera del puerto no es dulce.',
  'Otros doce meses de deudas y de sal. Y todavía caminás.',
  'El puerto te recuerda que la vida es crédito: se paga con años.'
];
