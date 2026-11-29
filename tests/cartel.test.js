import { test } from "node:test";
import assert from "node:assert/strict";
import { umbralCartel, epitetoPara, dibujaCartel } from "../src/ui/cartel.js";

test("umbralCartel: la PRIMERA recompensa se estampa, no se avisa apenas", () => {
  assert.equal(umbralCartel(0, 5000), "primero", "la primera recompensa es un momento");
  assert.equal(umbralCartel(0, 120), "primero", "aunque sea chica: el mundo ya te tiene");
});

test("umbralCartel: solo se estampa si la recompensa al menos se DUPLICA", () => {
  assert.equal(umbralCartel(10000, 20000), "grande", "duplicarse es leyenda");
  assert.equal(umbralCartel(10000, 25000), "grande", "más del doble también");
  assert.equal(umbralCartel(10000, 19000), "nada", "una subida menor no estampa el pergamino");
  assert.equal(umbralCartel(20000, 21000), "nada", "ni una subida chica");
});

test("umbralCartel: recompensa baja o cero no estampa nunca", () => {
  assert.equal(umbralCartel(20000, 15000), "nada", "bajar de recompensa no es fiesta");
  assert.equal(umbralCartel(5000, 0), "nada");
  assert.equal(umbralCartel(0, 0), "nada");
  assert.equal(umbralCartel(-5, 0), "nada", "basura numérica no rompe");
  assert.equal(umbralCartel(undefined, 3000), "primero", "sin historial, la primera es primera");
});

test("epitetoPara: cada sueño tiene su epíteto, y dos veces seguidas es el mismo", () => {
  for (const sueno of ["Libertad", "Poder", "Riqueza", "Fama", "Lazos", "Conocimiento", "Destrucción"]) {
    const uno = epitetoPara(sueno);
    assert.ok(uno && uno.length > 3, `el sueño ${sueno} merece un epíteto con cuerpo`);
    assert.equal(uno, epitetoPara(sueno), "determinista: el mar no cambia de idea");
  }
  assert.equal(epitetoPara(""), "El Rumbo Sin Mapa", "sin sueño, el rumbo libre");
  assert.equal(epitetoPara(undefined), "El Rumbo Sin Mapa");
  assert.notEqual(epitetoPara("Libertad"), epitetoPara("Destrucción"), "sueños distintos, destinos distintos");
});

test("dibujaCartel: sin contexto 2D sale en falso sin romper (node no tiene canvas)", () => {
  const falso = { width: 1080, height: 1528, getContext: () => null };
  assert.equal(dibujaCartel(falso, { name: "Test" }), false);
});
