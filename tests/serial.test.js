import test from "node:test";
import assert from "node:assert/strict";
import "../src/mundo/serial.js";

const { encodeAlmas, decodeAlmas } = globalThis.SERIAL;

const almaCompleta = {
  id: "a12", name: "Marea Fiera", epi: null, fac: "mar", rank: 2, level: 7, xp: 140,
  stats: { fue: 9, agi: 11, agu: 10, ing: 8 },
  hp: 64, rasgos: { valor: 1, mente: 0, trato: 1, astucia: 0, genio: 1, lazos: 0, justicia: 1 },
  ocultos: { valor: 10, ambicion: 2, lealtad: 7, intel: 4, codicia: 8, curios: 3, social: 8, obed: 8 },
  secreto: "rencoroso", sueno: "libertad", oficio: "navegante",
  birthIsl: "baterilla", isl: "torino", state: "libre", act: "Busca tesoros",
  crew: -1, ship: -1, berries: 843, bounty: 0, inf: 3900000, lowUntil: -1,
  pos: { x: -0.31, y: 0.55 }, plan: null, nextThink: 2768, fruta: null, maestria: 0,
  opinion: { a252: 100, a252_f: 1, a3: -40, a77: 5 },
  insignias: { "primer cartel": "primer cartel" },
  user: true, habil: [], arrestos: 2, cobros: 1, raza: "human", anim: "Tranquilo",
  necesita: { comer: 15, dormir: 0 }, frutasCount: 0,
  _apariencia: { skin: "Clara", hair: "Negro", accessory: "Ninguno", eyes: "Marrón", outfit: "chaleco-sol", outfitColor: "", detail: "Ninguno", coat: "Ninguno", race: "human" },
  _bandera: null, nacidoT: 375, _oneLatamId: "efc6-f4f3",
  cofre: [{ k: "botella8679", n: "Mensaje en botella", r: "pococomun", d: "«...»" }],
  momentos: [{ t: 696, txt: "Pista de Cubo Rojo" }, { t: 1287, txt: "Otra pista" }],
  crimeT: 1593, secretosHallados: 1
};

test("roundtrip de almas: cada campo del esquema sobrevive", () => {
  const agg = encodeAlmas([almaCompleta]);
  assert.equal(agg.agv, 2);
  const [a] = decodeAlmas(agg);
  assert.deepEqual(a, almaCompleta);
});

test("roundtrip en JSON: nulls, extras y sub-objetos intactos", () => {
  const agg = encodeAlmas([almaCompleta]);
  const [a] = decodeAlmas(JSON.parse(JSON.stringify(agg)));
  assert.deepEqual(a, almaCompleta);
});

test("campos futuros (fuera del esquema) no se pierden: red de extras", () => {
  const futurista = { ...almaCompleta, mutacionNueva: { tentaculos: 3 } };
  const [a] = decodeAlmas(JSON.parse(JSON.stringify(encodeAlmas([futurista]))));
  assert.deepEqual(a.mutacionNueva, { tentaculos: 3 });
});

test("almas mínimas (campos ausentes) mantienen su forma", () => {
  const minima = { id: "a99", fac: "ciu", isl: "baterilla", state: "libre" };
  const [a] = decodeAlmas(JSON.parse(JSON.stringify(encodeAlmas([minima]))));
  assert.deepEqual(a, minima);
  assert.equal("momentos" in a, false);
});

test("podas de cola: opinion guarda las 12 más fuertes, momentos/cofre recortan", () => {
  const opin = {};
  for (let i = 0; i < 30; i++) opin["a" + i] = (i % 3 === 0) ? 100 - i : (i - 15); // 6 fuertes >50
  const alma = { ...almaCompleta, opinion: opin, momentos: Array.from({ length: 24 }, (_, i) => ({ t: i, txt: "m" + i })), cofre: Array.from({ length: 14 }, (_, i) => ({ k: "k" + i, n: "n" + i })) };
  const [a] = decodeAlmas(JSON.parse(JSON.stringify(encodeAlmas([alma]))));
  assert.equal(Object.keys(a.opinion).length, 12);
  assert.ok(Math.abs(a.opinion.a0) > 50); // las fuertes quedan
  assert.equal(a.momentos.length, 10);
  assert.equal(a.momentos[9].t, 23); // los últimos (más recientes) sobreviven
  assert.equal(a.cofre.length, 8);
});

test("mundos viejos (array de objetos) pasan sin tocar", () => {
  const viejo = [{ id: "a1", fac: "pir", berries: 10 }];
  assert.deepEqual(decodeAlmas(viejo), viejo);
});

test("el formato columnar pesa menos que los objetos crudos", () => {
  const lista = Array.from({ length: 325 }, (_, i) => ({ ...almaCompleta, id: "a" + i, user: false, _oneLatamId: undefined }));
  const crudo = JSON.stringify(lista).length;
  const compacto = JSON.stringify(encodeAlmas(lista)).length;
  assert.ok(compacto < crudo * 0.62, `columnar ${compacto} debe ser <62% de ${crudo}`);
});
