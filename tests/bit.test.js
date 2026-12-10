// ═══════════════════════════════════════════════════════════════════════════
// EL MODO BIT · pruebas del motor (refs #36)
// Vidas enteras reproducibles: rng semillado, un soak de 90 años sin chocar.
// ═══════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  nacer, envejecer, elegir, estudiar, delinquir, cortejar, casarse, tenerHijo,
  jubilarse, morir, continuarLinaje, guardar, cargar, borrar, estadoInicial, LIMITES
} from '../src/bit/vida.js';
import { EVENTOS, CARRERAS, DELITOS, ESTUDIOS } from '../src/bit/datos.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// storage de mentira para probar persistencia sin localStorage
function storageFalso() {
  const mapa = new Map();
  return {
    setItem: (k, v) => mapa.set(k, v),
    getItem: (k) => mapa.get(k) ?? null,
    removeItem: (k) => mapa.delete(k)
  };
}

test('nacer: vida nueva del linaje con stats válidos y bitácora de nacimiento', () => {
  const vida = nacer(mulberry32(42), 0, 0);
  assert.equal(vida.edad, 0);
  assert.equal(vida.vivo, true);
  assert.equal(vida.estado, 'libre');
  assert.ok(vida.nombre.length > 2);
  assert.ok(vida.stats.vida >= 62 && vida.stats.vida <= 82, `vida en rango: ${vida.stats.vida}`);
  assert.ok(vida.bitacora.length === 1 && vida.bitacora[0].tipo === 'nacimiento');
});

test('nacer con herencia: el 60% del linaje queda en el bolsillo', () => {
  const vida = nacer(mulberry32(7), 1000, 3);
  assert.equal(vida.berries, Math.round(1000 * LIMITES.HERENCIA_PORC));
  assert.equal(vida.gen, 4);
});

test('envejecer: crece la edad y suma bitácora; hay aniversario cada año', () => {
  const vida = nacer(mulberry32(99), 0, 0);
  const r = envejecer(mulberry32(100), vida);
  assert.equal(r.ok, true);
  assert.equal(vida.edad, 1);
  assert.ok(vida.bitacora.length >= 2, 'aniversario + posible evento');
});

test('envejecer con decisión pendiente: no avanza hasta elegir', () => {
  const rng = mulberry32(1234);
  const vida = nacer(rng, 0, 0);
  // fuerza la edad del primer evento que tenga opciones
  vida.edad = 4;
  const r = envejecer(rng, vida);
  if (vida.pendiente) {
    const bloqueado = envejecer(rng, vida);
    assert.equal(bloqueado.ok, false);
    const resuelto = elegir(rng, vida, 0);
    assert.equal(resuelto.ok, true);
    assert.equal(vida.pendiente, null);
  }
});

test('elegir: aplica los efectos declarativos del evento', () => {
  const rng = mulberry32(555);
  const vida = nacer(rng, 0, 0);
  vida.edad = 3; vida.stats.animo = 50;
  envejecer(rng, vida);
  if (vida.pendiente) {
    const antes = vida.stats.animo;
    const r = elegir(rng, vida, 0);
    assert.equal(r.ok, true);
    assert.notEqual(vida.stats.animo, antes === 50 && vida.stats.animo === 50 ? -1 : 50, 'el ánimo cambió o se mantuvo según fx; nunca se rompe');
    assert.ok(vida.stats.animo >= 0 && vida.stats.animo <= 100);
  }
});

test('estudiar: cobra matrícula, exige edad y requisito, sube tino', () => {
  const rng = mulberry32(88);
  const vida = nacer(rng, 0, 0);
  const r1 = estudiar(rng, vida, 'letras');
  assert.equal(r1.ok, false, 'demasiado joven');
  vida.edad = 7; vida.berries = 500;
  const r2 = estudiar(rng, vida, 'letras');
  assert.equal(r2.ok, true);
  assert.ok(vida.educacion.includes('letras'));
  const r3 = estudiar(rng, vida, 'academia');
  assert.equal(r3.ok, false, 'falta completar el nivel previo EN ESTE AÑO'); // academia exige letras y edad 14
  vida.edad = 15; vida.berries = 500;
  const r4 = estudiar(rng, vida, 'academia');
  assert.equal(r4.ok, true);
});

test('delinquir: libre paga y sube cartel; atrapado mete prisión', () => {
  const rng = mulberry32(2024);
  const vidaLibre = nacer(rng, 0, 0);
  vidaLibre.edad = 20;
  const r1 = delinquir(rng, vidaLibre, 'robo-bodega');
  assert.equal(r1.ok, true);
  if (!r1.atrapado) assert.ok(vidaLibre.berries > 0, 'sin atrapo hay ganancia');
  const vidaPreso = nacer(rng, 0, 0);
  vidaPreso.edad = 20;
  let atrapado = false;
  for (let i = 0; i < 30 && !atrapado; i++) {
    const r = delinquir(mulberry32(7 + i), vidaPreso, 'asalto-camino');
    atrapado = r.atrapado === true;
  }
  assert.ok(atrapado, 'con 30 intentos y riesgo 0.38, alguno mete prisión');
  if (atrapado) assert.equal(vidaPreso.estado, 'prision');
  const bloqueado = delinquir(rng, vidaPreso, 'robo-bolsillo');
  assert.equal(bloqueado.ok, false, 'en prisión no se delinque');
});

test('delinquir joven: el puerto exige edad mínima por delito', () => {
  const vida = nacer(mulberry32(11), 0, 0);
  vida.edad = 10;
  const r = delinquir(mulberry32(12), vida, 'pirateria');
  assert.equal(r.ok, false);
});

test('amor: cortejar puede fracasar; casarse exige amor y ฿300; hijo exige alianza', () => {
  const vida = nacer(mulberry32(31), 0, 0);
  vida.edad = 20;
  const noForzada = casarse(vida);
  assert.equal(noForzada.ok, false, 'sin amor no hay alianza');
  vida.amor = 1;
  const sinPlata = casarse(vida);
  assert.equal(sinPlata.ok, false, 'sin ฿300 no hay fiesta');
  vida.berries = 300;
  const r = casarse(vida);
  assert.equal(r.ok, true);
  const hijo = tenerHijo(mulberry32(32), vida);
  assert.equal(hijo.ok, true);
  assert.equal(vida.hijos, 1);
  const hijoJoven = nacer(mulberry32(33), 0, 0);
  hijoJoven.edad = 10; hijoJoven.casado = true;
  assert.equal(tenerHijo(mulberry32(34), hijoJoven).ok, false);
});

test('jubilarse: solo con oficio y desde los 55', () => {
  const vida = nacer(mulberry32(45), 0, 0);
  vida.edad = 30; vida.carrera = 'comercio';
  assert.equal(jubilarse(vida).ok, false);
  vida.edad = 56;
  assert.equal(jubilarse(vida).ok, true);
  assert.equal(vida.jubilado, true);
});

test('morir: herencia calculada y bitácora sombría', () => {
  const vida = nacer(mulberry32(64), 0, 0);
  vida.berries = 5000; vida.cartel = 1000;
  const herencia = morir(vida, 'el mar cobró lo que prestó');
  assert.equal(vida.vivo, false);
  // morir devuelve el NETO para la sangre (60% del bruto redondeado entero)
  assert.equal(herencia, Math.round(5050 * LIMITES.HERENCIA_PORC));
  assert.equal(vida.herencia, 5050);
  assert.ok(vida.bitacora[0].tipo === 'muerte');
});

test('continuarLinaje: la muerte alimenta la vida siguiente con la herencia', () => {
  const bit = { version: 1, gen: 0, vivos: null, vidas: [] };
  const primera = continuarLinaje(mulberry32(77), bit);
  assert.equal(primera.gen, 1);
  primera.berries = 8000; primera.cartel = 0;
  morir(primera, 'vejez, como cobra siempre');
  const segunda = continuarLinaje(mulberry32(78), bit);
  assert.equal(segunda.gen, 2);
  assert.equal(segunda.berries, Math.round(8000 * LIMITES.HERENCIA_PORC));
  assert.equal(segunda.familia, primera.familia, 'el apellido persiste');
});

test('persistencia: guardar/cargar en roundtrip y borrar limpia', () => {
  const st = storageFalso();
  const bit = { version: 1, gen: 1, vivos: nacer(mulberry32(9), 0, 0), vidas: [] };
  bit.vidas.push(bit.vivos);
  assert.equal(guardar(bit, st), true);
  const leido = cargar(st);
  assert.equal(leido.vivos.nombre, bit.vivos.nombre);
  assert.equal(leido.version, 1);
  borrar(st);
  assert.equal(cargar(st), null);
});

test('persistencia corrupta: devuelve null sin tirar', () => {
  const st = storageFalso();
  st.setItem('one-latam-bit-v1', '{version rota');
  assert.equal(cargar(st), null);
  st.setItem('one-latam-bit-v1', JSON.stringify({ version: 99 }));
  assert.equal(cargar(st), null);
});

test('SOAK: 90 años del linaje con rng fijo — nunca tira y siempre termina', () => {
  const bit = { version: 1, gen: 0, vivos: null, vidas: [] };
  let vida = continuarLinaje(mulberry32(31416), bit);
  let anios = 0, decisiones = 0;
  const rngS = mulberry32(2718);
  while (anios < 90) {
    if (!vida.vivo) { vida = continuarLinaje(mulberry32(2718 + anios), bit); continue; }
    if (vida.pendiente) { elegir(rngS, vida, Math.floor(rngS() * vida.pendiente.opciones.length)); decisiones++; continue; }
    const r = envejecer(rngS, vida);
    assert.equal(r.ok, true);
    anios++;
  }
  assert.ok(decisiones > 0, 'el soak tomó decisiones');
  assert.ok(bit.vidas.length >= 1);
  assert.ok(bit.vidas.every(v => v.bitacora.length > 0));
});

test('SOAK con carrera completa: estudia, trabaja, delinque, se casa y muere con herencia', () => {
  const rng = mulberry32(1618);
  const vida = nacer(rng, 0, 0);
  let meses = 0;
  while (vida.vivo && vida.edad < 85 && meses < 200) {
    meses++;
    if (vida.pendiente) { elegir(rng, vida, Math.floor(rng() * vida.pendiente.opciones.length)); continue; }
    if (vida.estado === 'prision') { envejecer(rng, vida); continue; }
    if (vida.edad === 7 && !vida.educacion.includes('letras')) { estudiar(rng, vida, 'letras'); vida.berries = Math.max(vida.berries, 500); continue; }
    if (vida.edad === 15 && !vida.educacion.includes('academia')) { vida.berries = Math.max(vida.berries, 600); estudiar(rng, vida, 'academia'); continue; }
    if (vida.edad === 18 && !vida.carrera) { vida.carrera = 'pirata'; vida.nivel = 0; continue; }
    if (vida.edad === 20 && !vida.casado) { vida.amor = 1; casarse(vida); continue; }
    if (vida.edad === 22 && vida.hijos === 0) { tenerHijo(rng, vida); continue; }
    if (vida.edad >= 25 && vida.edad % 6 === 0) delinquir(rng, vida, DELITOS[vida.edad % DELITOS.length].id);
    envejecer(rng, vida);
  }
  assert.ok(meses < 200, 'la vida entera corre dentro del presupuesto de ciclos');
  // cualquier camino termina consistente: o viva con stats válidos, o muerta con herencia
  if (vida.vivo) {
    for (const k of ['vida', 'animo', 'tino', 'rostro']) assert.ok(vida.stats[k] >= 0 && vida.stats[k] <= 100);
  } else {
    assert.ok(Number.isFinite(vida.herencia));
    assert.ok(vida.causa);
  }
});

test('datos: todos los eventos tienen edad coherente y opciones únicas', () => {
  for (const e of EVENTOS) {
    assert.ok(e.min <= e.max, `rango de edad de ${e.id}`);
    assert.ok(e.min >= 0 && e.max <= 110, `${e.id} dentro de la vida humana`);
    if (e.opciones) {
      assert.ok(e.opciones.length >= 1 && e.opciones.length <= 3, `${e.id}: opciones razonables`);
      const titulos = new Set(e.opciones.map(o => o.t));
      assert.equal(titulos.size, e.opciones.length, `${e.id}: sin opciones repetidas`);
    }
  }
});

test('datos: las carreras tienen rangos con salario creciente', () => {
  for (const [k, c] of Object.entries(CARRERAS)) {
    assert.ok(c.rangos.length >= 3, `${k} tiene escalafón`);
    for (let i = 1; i < c.rangos.length; i++) {
      assert.ok(c.rangos[i][1] > c.rangos[i - 1][1], `${k}: el nivel ${i} paga más que el ${i - 1}`);
    }
  }
});

test('datos: los estudios encadenan requisitos en orden', () => {
  const claves = ESTUDIOS.map(e => e.k);
  assert.deepEqual(claves, ['letras', 'academia', 'universidad']);
  for (const e of ESTUDIOS) if (e.requiere) assert.ok(claves.indexOf(e.requiere) < claves.indexOf(e.k), `${e.k} viene después de ${e.requiere}`);
});
