import { test } from "node:test";
import assert from "node:assert/strict";
import { createCharacter } from "../src/game.js";
import { ensurePsyche, resolveLocalActivity, chooseAutonomousAction } from "../src/ai_engine.js";
import { energiaDe, sentir, lineaHumana, fichaHumana, actualizarInteres, pesoPorInteres } from "../src/human_state.js";

function character(options = {}) {
  const c = createCharacter({ name: "Humano", traits: ["Valiente"], ...options });
  ensurePsyche(c);
  return c;
}

test("EL HUMANO VISIBLE: la chispa emocional nace, se apaga y nunca queda clavada", () => {
  const c = character();
  const chispa = sentir(c, "orgullo", 74, 4);
  assert.equal(c.psyche.emocion.tipo, "orgullo");
  assert.equal(chispa.intensidad, 74);
  // re-sentir lo mismo y más débil NO reinicia la ráfaga (no hay spam emocional)
  sentir(c, "orgullo", 40, 2);
  assert.equal(c.psyche.emocion.intensidad, 74);
  // una emoción inválida no rompe nada
  sentir(c, "zzz-invalida", 80, 3);
  assert.equal(c.psyche.emocion.tipo, "orgullo");
  // el latido la apaga: tics se consumen y la intensidad cae hasta morir
  for (let i = 0; i < 6; i++) resolveLocalActivity(c, Math.random, { advanceNeeds: true });
  assert.equal(c.psyche.emocion, null, "la chispa se apaga sola, nadie se queda clavado para siempre");
});

test("EL CUERPO HABLA: cansancio e hambre cruzan umbrales y disparan su chispa una sola vez", () => {
  const c = character();
  c.psyche.needs.fatigue = 30;
  c.psyche.needs.hunger = 20;
  assert.equal(energiaDe(c), 70, "energía = 100 - fatiga, redondeada");
  // cruza el umbral de cansancio: la chispa de cansancio se enciende
  c.psyche.needs.fatigue = 70;
  resolveLocalActivity(c, Math.random, { advanceNeeds: true });
  assert.equal(c.psyche.emocion?.tipo, "cansancio");
  // sigue alto: NO vuelve a disparar (el cuerpo no llora dos veces lo mismo)
  c.psyche.emocion = null;
  resolveLocalActivity(c, Math.random, { advanceNeeds: true });
  assert.notEqual(c.psyche.emocion?.tipo, "cansancio");
  // baja por debajo de 45: el umbral se rearma
  c._umbralCansancio = 65;
  c.psyche.needs.fatigue = 40;
  resolveLocalActivity(c, Math.random, { advanceNeeds: true });
  c.psyche.needs.fatigue = 68;
  resolveLocalActivity(c, Math.random, { advanceNeeds: true });
  assert.equal(c.psyche.emocion?.tipo, "cansancio", "el umbral rearmado vuelve a avisar");
});

test("EL INTERÉS TIENE NOMBRE PROPIO: lo que le pica cambia con el cuerpo y el bolsillo", () => {
  const c = character();
  c.ship = null;
  c.inventory ??= {};
  c.inventory.timber = 1;
  c.berries = 20;
  const interes = actualizarInteres(c);
  assert.match(interes.label, /tablón/, "sin barco y sin monedas, le pica laburar por lo que falta");
  assert.equal(interes.tag, "trabajar");
  c.inventory.timber = 3;
  const armado = actualizarInteres(c);
  assert.match(armado.label, /chalupa/, "con madera completa, quiere armar la chalupa");
  assert.equal(armado.tag, "barco");
  c.psyche.needs.hunger = 70;
  const hambriento = actualizarInteres(c);
  assert.equal(hambriento.tag, "comer", "el cuerpo manda: con hambre, primero comida");
  c.location.atSea = true;
  c.navigationTarget = { name: "Shells Town" };
  assert.match(actualizarInteres(c).label, /Shells Town/, "en el mar el interés es llegar");
});

test("EL INSTINTO LEE EL INTERÉS: la decisión autonómica se inclina hacia lo que le pica", () => {
  const c = character();
  c.ship = { acquired: true, model: "chalupa", health: 100 };
  c.psyche.needs.fatigue = 10;
  c.psyche.needs.hunger = 10;
  c.stats.health = c.stats.maxHealth;
  // la decisión es un dado con pesos: el interés INCLINA, no dicta — se mide por muestra
  let dado = 0;
  const random = () => { dado = (dado * 9301 + 49297) % 233280; return dado / 233280; };
  const muestra = () => {
    const conteo = {};
    for (let i = 0; i < 200; i++) {
      const a = chooseAutonomousAction(c, random);
      conteo[a] = (conteo[a] || 0) + 1;
    }
    return conteo;
  };
  c.psyche.interes = { label: "una cama ya", tag: "dormir" };
  const conSueno = muestra();
  c.psyche.interes = { label: "entrenar hasta doler", tag: "entrenar" };
  const conFuria = muestra();
  assert.ok((conSueno.rest || 0) > (conFuria.rest || 0), "con sueño descansa más que con ganas de entrenar");
  assert.ok((conFuria.train || 0) > (conSueno.train || 0), "con ganas de entrenar, entrena más que con sueño");
  const tabla = pesoPorInteres("explorar");
  assert.ok(tabla.searchFruit > 0, "explorar empuja la búsqueda");
});

test("LA LÍNEA TIKTOK: el estado humano entero se lee en un respiro", () => {
  const c = character();
  c.psyche.needs.fatigue = 32;
  sentir(c, "curiosidad", 66, 5);
  actualizarInteres(c);
  // energía decente (68): el chip NO la dice — sobra; dice lo que siente y lo que pica
  const linea = lineaHumana(c);
  assert.doesNotMatch(linea, /energía/, "la energía sobra mientras el cuerpo responde");
  assert.match(linea, /curioso/, "la emoción se ve con palabra humana");
  assert.match(linea, /quiere /, "el interés se ve con su nombre");
  assert.ok(linea.split(" · ").length <= 3, "máximo dos golpes: corto de verdad");
  // el cuerpo se apaga (energía 30): ahí SÍ sale, es un problema ahora
  c.psyche.needs.fatigue = 70;
  assert.match(lineaHumana(c), /energía 30/, "el cansancio entra cuando aprieta");
  const ficha = fichaHumana(c);
  assert.equal(ficha.energia, 30);
  assert.equal(ficha.emocion.palabra, "curioso");
  assert.ok(ficha.interes?.label, "la ficha del panel Yo trae el interés");
});
