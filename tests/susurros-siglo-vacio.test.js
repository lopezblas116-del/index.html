// SUSURROS DEL SIGLO VACÍO: las ocho piedras desbloqueaban páginas del códice
// que decían "Relato pendiente de completar" — un códice que no cuenta nada.
// Estos tests exigen lo contrario: cada monolito tiene su texto prohibido y
// traducir una piedra suelta la página que le corresponde.
import test from "node:test";
import assert from "node:assert/strict";

import "../src/mundo/util.js";
import "../src/mundo/datos_mundo.js";
import loreData from "../src/data/lore_data.json" with { type: "json" };
import { CODEX_CATALOG, codexProgress, syncCodex } from "../src/codex_engine.js";

test("cada piedra tiene su susurro: ninguna página del códice queda pendiente", () => {
  const pendientes = CODEX_CATALOG.poneglyphs.filter(
    (entry) => !entry.texto || entry.texto.startsWith("Relato pendiente")
  );
  assert.equal(CODEX_CATALOG.poneglyphs.length, loreData.poneglyphTopics.length);
  assert.deepEqual(pendientes, [], "páginas del códice sin texto: " + pendientes.map((p) => p.id).join(", "));
  // el tono es el del juego: sombrío, no un sumario seco de una línea
  for (const entry of CODEX_CATALOG.poneglyphs) {
    assert.ok(entry.texto.length > 80, `el susurro de ${entry.id} es demasiado corto`);
  }
});

test("traducir una piedra suelta la página exacta del códice", () => {
  const sitio = Object.entries(loreData.sites).find(([, s]) => s.poi.lore === "poseidon");
  assert.ok(sitio, "el mar no tiene piedra de Poseidón");
  const personaje = {
    id: "t1", codex: {},
    archaeology: { translations: [{ siteId: sitio[1].poi.id, type: "blue" }] }
  };
  syncCodex(personaje);
  const estado = codexProgress(personaje);
  const pagina = estado.entries.find((e) => e.key === "poneglyphs" && e.id === "poseidon");
  assert.ok(pagina?.unlocked, "la piedra traducida no desbloqueó su página");
  assert.ok(!pagina.texto.startsWith("Relato pendiente"));
});

test("una piedra sin traducir sigue siendo silencio: la página no se abre sola", () => {
  const personaje = { id: "t2", codex: {}, archaeology: { translations: [] } };
  syncCodex(personaje);
  const estado = codexProgress(personaje);
  const cerradas = estado.entries.filter((e) => e.key === "poneglyphs" && !e.unlocked);
  assert.equal(cerradas.length, estado.entries.filter((e) => e.key === "poneglyphs").length);
});
