// EL PAGO QUE SE VE (#6): el muelle pagaba y el +฿ solo existía en un número
// lejano del HUD — el jugador trabajaba y la recompensa era invisible. Ahora
// el pago sube flotando desde el punto exacto del toque. El parser es puro:
// extrae el monto del mensaje del motor o devuelve null si la acción no paga.
import test from "node:test";
import assert from "node:assert/strict";

import { textoRecompensaDe, recompensaFlotante, instalarRecompensa } from "../src/vfx_engine.js";

test("el pago de berries se extrae tal cual el motor lo dice", () => {
  assert.equal(textoRecompensaDe("Jornada portuaria: +฿90."), "+฿90");
  assert.equal(textoRecompensaDe("Jornada portuaria con tu barco amarrado: +฿45."), "+฿45");
  assert.equal(textoRecompensaDe("Materiales reunidos: +2 tablón(es)."), "+2 tablón(es)");
});

test("lo que no es recompensa no flota: ni errores ni compras", () => {
  assert.equal(textoRecompensaDe("La carabela cuesta ฿5000; trabaja en el muelle para reunir Berries."), null);
  assert.equal(textoRecompensaDe("Ya tienes un barco; el astillero solo ofrece trabajo y reparaciones."), null);
  assert.equal(textoRecompensaDe(""), null);
  assert.equal(textoRecompensaDe(null), null);
});

test("el float no explota sin documento (node) y se instala una sola vez", () => {
  assert.doesNotThrow(() => recompensaFlotante("+฿90", 100, 200));
  assert.doesNotThrow(() => instalarRecompensa());
  assert.doesNotThrow(() => instalarRecompensa());
});
