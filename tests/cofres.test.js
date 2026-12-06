import test from "node:test";
import assert from "node:assert/strict";
import { generarCofres, cofreCerca, claveCofre, marcarCavado, botinDe, pistaDeOtraIsla, cuantosCofres } from "../src/mundo/cofres.js";

const ISLA = { id: "ohara", n: "Isla Ohara", r: 0.24 };

test("los cofres son deterministas: misma isla, mismos escondites siempre", () => {
  const a = generarCofres(ISLA, { pisable: () => true, obstaculos: () => [] });
  const b = generarCofres(ISLA, { pisable: () => true, obstaculos: () => [] });
  assert.deepEqual(a, b);
});

test("posiciones dentro de la elipse caminable, separadas y acotadas a 0..2", () => {
  for (const isla of [ISLA, { id: "drum", n: "Drum", r: 0.08 }, { id: "sabaody", n: "Sabaody", r: 0.34 }]) {
    const cofres = generarCofres(isla, { pisable: () => true, obstaculos: () => [] });
    assert.ok(cofres.length >= 0 && cofres.length <= 2, `cantidad fuera de rango en ${isla.id}: ${cofres.length}`);
    for (const c of cofres) {
      assert.ok(Math.abs(c.x) <= 0.62 && Math.abs(c.y) <= 0.44, `${isla.id}: cofre fuera de la elipse`);
      for (const o of cofres) {
        if (o === c) continue;
        assert.ok(Math.hypot(o.x - c.x, o.y - c.y) >= 0.28, `${isla.id}: cofres demasiado juntos`);
      }
    }
  }
});

test("ningún cofre cae sobre una casa: el obstáculo se respeta", () => {
  const obstaculos = () => [{ x: 0, y: 0, w: 0.9, h: 0.8 }]; // tapa casi todo el piso interior
  const cofres = generarCofres(ISLA, { pisable: () => true, obstaculos });
  for (const c of cofres) {
    const dentro = obstaculos().some((o) =>
      Math.abs(c.x - o.x) < o.w / 2 + 0.02 && Math.abs(c.y - o.y) < o.h / 2 + 0.02
    );
    assert.ok(!dentro, `cofre enterrado dentro de un edificio en (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`);
  }
});

test("cofreCerca encuentra el más próximo y NO el ya cavado", () => {
  const cofres = [
    { x: 0.1, y: 0.0, idx: 0, isl: "ohara" },
    { x: 0.16, y: 0.0, idx: 1, isl: "ohara" },
  ];
  const pos = { x: 0.12, y: 0 };
  assert.equal(cofreCerca(cofres, pos, []).idx, 0);
  assert.equal(cofreCerca(cofres, pos, [claveCofre("ohara", 0)]).idx, 1);
  assert.equal(cofreCerca(cofres, { x: 0.9, y: 0 }, []), null);
});

test("marcarCavado es idempotente: el mismo cofre no paga dos veces", () => {
  const registro = [];
  assert.equal(marcarCavado(registro, claveCofre("ohara", 0)), true);
  assert.equal(marcarCavado(registro, claveCofre("ohara", 0)), false);
  assert.equal(registro.length, 1);
});

test("el botín es acotado: nunca menor a 30 ni suficiente para comprar un imperio", () => {
  for (let i = 0; i < 200; i++) {
    const b = botinDe({ r: 42 }, Math.random);
    assert.ok(b >= 30 && b <= 260, `botín fuera de rango: ${b}`);
  }
});

test("la pista apunta a OTRA isla con cofres pendientes; si no hay, silencio", () => {
  const islas = [
    { id: "ohara", n: "Ohara", r: 0.24 },
    { id: "drum", n: "Drum", r: 0.2 },
    { id: "foosha", n: "Foosha", r: 0.12 },
  ];
  const pista = pistaDeOtraIsla(islas, [claveCofre("ohara", 0)], "ohara", () => 0);
  assert.equal(pista.id, "drum");
  assert.equal(pistaDeOtraIsla(islas, [claveCofre("drum", 0), claveCofre("foosha", 0)], "ohara", () => 0), null);
});

test("cuantosCofres está acotado a 0..2 en islas de todos los tamaños", () => {
  const azar = () => 0.5;
  for (const r of [22, 30, 44]) {
    const n = cuantosCofres({ r }, azar);
    assert.ok(n >= 0 && n <= 2, `r=${r}: ${n} cofres`);
  }
});
