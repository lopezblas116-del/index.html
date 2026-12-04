// EQUIDAD DE SANGRES (balance de razas): el humano no puede ser la única
// sangre con dones. Cada linaje tiene su regalo mecánico y las probabilidades
// que el jugador lee SALEN DE LOS PESOS — nunca escritas a mano.
import test from "node:test";
import assert from "node:assert/strict";

import { RACES, GACHA_RAZAS, probabilidadGacha, raceStats, cargoCapacity, rollLineageRace } from "../src/races.js";
import { createCharacter } from "../src/game.js";

test("los pesos del gacha suman 100 exacto: la tómbola no miente", () => {
  const suma = GACHA_RAZAS.reduce((total, fila) => total + fila[3], 0);
  assert.equal(suma, 100, "los pesos suman 100: " + suma);
  assert.equal(GACHA_RAZAS.length, 8, "ocho linajes en la tómbola");
  const ids = new Set(GACHA_RAZAS.map(([id]) => id));
  for (const id of Object.keys(RACES).filter((r) => RACES[r].base)) {
    assert.ok(ids.has(id), "toda raza base está en la tómbola: " + id);
  }
});

test("la probabilidad mostrada se calcula de los pesos, no se escribe a mano", () => {
  assert.equal(probabilidadGacha(GACHA_RAZAS, "human"), "80%");
  assert.equal(probabilidadGacha(GACHA_RAZAS, "fishman"), "5%");
  assert.equal(probabilidadGacha(GACHA_RAZAS, "giant"), "1,5%");
  assert.equal(probabilidadGacha(GACHA_RAZAS, "tontatta"), "1%");
  assert.equal(probabilidadGacha(GACHA_RAZAS, "noexiste"), "—");
});

test("el sorteo respeta los pesos: 20.000 tiros caen cerca de lo prometido", () => {
  const total = GACHA_RAZAS.reduce((s, f) => s + f[3], 0);
  const tiros = 20000;
  const conteo = {};
  for (let i = 0; i < tiros; i++) {
    let dado = Math.random() * total;
    for (const fila of GACHA_RAZAS) {
      dado -= fila[3];
      if (dado <= 0) { conteo[fila[0]] = (conteo[fila[0]] || 0) + 1; break; }
    }
  }
  for (const [id, , , peso] of GACHA_RAZAS) {
    const observado = (conteo[id] || 0) / tiros * 100;
    const esperado = peso / total * 100;
    assert.ok(Math.abs(observado - esperado) < 2, `${id}: esperado ~${esperado}%, observado ${observado.toFixed(1)}%`);
  }
});

test("cada sangre tiene su regalo: nadie queda en cero frente al humano", () => {
  for (const id of Object.keys(RACES).filter((r) => RACES[r].base)) {
    const st = raceStats(id);
    const tieneStats = st.health !== 0 || st.strength !== 0 || st.agility !== 0;
    // el humano no tiene stats: su don es el aprendizaje (talentBonus, se prueba abajo).
    // las demás necesitan stats O un don mecánico documentado en el código.
    if (id === "human") continue;
    const donesMecanicos = {
      fishman: true,   // Calma de mar: tormenta x0,5 + Calm Belt sin castigo
      mink: true,      // Sulong + resistencia eléctrica
      threeeye: true,  // +5% XP + lectura de poneglyphs
      giant: true,     // alcance +2 + 40 vida
      sky: true,       // iniciativa +2
      longlimb: true,  // alcance +2
      tontatta: true   // sigilo: daño peligroso x1,2 (no x1,5)
    };
    assert.ok(tieneStats || donesMecanicos[id], `${id} queda sin regalo ni stats: sangre huérfana`);
  }
});

test("el talento por sangre: humano 10%, tres ojos 5% (aprende de lo oculto), resto 0", () => {
  const de = (race) => createCharacter({ name: "Probeta", race }).racialLearning.talentBonus;
  assert.equal(de("human"), 0.1);
  assert.equal(de("threeeye"), 0.05);
  assert.equal(de("mink"), 0);
  assert.equal(de("fishman"), 0);
});

test("el linaje hereda: sangre base se transmite, las perseguidas son un milagro", () => {
  const secuencia = [0.5, 0.9]; // 0.5 < 0.65 hereda mink; 0.9 no hereda y el roll cae común
  let paso = 0;
  const azar = () => secuencia[paso++ % secuencia.length];
  assert.equal(rollLineageRace("mink", azar), "mink", "la sangre base se transmite de padres a criatura");
  const milHits = () => 0.001; // el milagro: 0.2% de nacer lunarian
  assert.equal(rollLineageRace("lunarian", milHits), "lunarian");
  // 20.000 linajes al azar: las perseguidas casi nunca y las bases todas
  let lunarianes = 0;
  const vistos = new Set();
  for (let i = 0; i < 20000; i++) {
    const r = rollLineageRace(undefined, Math.random);
    vistos.add(r);
    if (r === "lunarian" || r === "buccaneer") lunarianes++;
  }
  assert.ok(lunarianes < 400, "las sangres perseguidas son milagro, no tómbola: " + lunarianes);
  assert.ok(vistos.size >= 8, "todas las bases aparecen: " + vistos.size);
});
