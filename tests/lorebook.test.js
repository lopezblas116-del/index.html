import test from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import path from "node:path";
import { getLoreByKey } from "../src/world_lore.js";

const dataRoot = new URL("../src/data/", import.meta.url);
const readJson = async (url) => JSON.parse(await readFile(url, "utf8"));

test("el conversor resuelve colisiones del mismo lote y es idempotente", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "lorebook-test-"));
  try {
    await mkdir(path.join(root, "scripts"));
    await mkdir(path.join(root, "src/data/lore"), { recursive: true });
    await copyFile(new URL("../scripts/lorebook_a_fragmentos.mjs", import.meta.url), path.join(root, "scripts/lorebook_a_fragmentos.mjs"));
    const originals = ["red-line", "grand-line", "calm-belt", "log-pose", "reverse-mountain"];
    await writeFile(path.join(root, "src/data/world_lore.json"), JSON.stringify({
      version: 1, entries: originals.map((key) => ({ key, aliases: [], file: `lore/${key}.json` }))
    }));
    const review = { description: "Descripción.", climate: "normal", hazards: ["uno", "dos", "tres"], newsSeeds: ["uno", "dos", "tres"] };
    await writeFile(path.join(root, "scripts/lorebook_revisado.json"), JSON.stringify({ 1: review, 2: review }));
    const entries = {
      1: { uid: 1, comment: "[A] Mismo nombre", key: ["Primero"], content: "Primero ".repeat(30) },
      2: { uid: 2, comment: "[B] Mismo nombre", key: ["Segundo"], content: "Segundo ".repeat(30) }
    };
    const source = path.join(root, "book.json");
    await writeFile(source, JSON.stringify({ entries }));
    const run = () => promisify(execFile)(process.execPath, [path.join(root, "scripts/lorebook_a_fragmentos.mjs"), source]);
    await run();
    await run();
    const index = await readJson(new URL(`file://${path.join(root, "src/data/world_lore.json")}`));
    assert.ok(index.entries.some((entry) => entry.key === "mismo-nombre"));
    assert.ok(index.entries.some((entry) => entry.key === "mismo-nombre-2"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("el índice y los fragmentos revisados conservan el contrato del cargador", async () => {
  const index = await readJson(new URL("world_lore.json", dataRoot));
  assert.equal(index.version, 2);
  assert.ok(index.entries.length >= 300, `Se esperaban al menos 300 entradas y hay ${index.entries.length}.`);
  assert.equal(new Set(index.entries.map((entry) => entry.key)).size, index.entries.length);
  assert.equal(new Set(index.entries.map((entry) => entry.file)).size, index.entries.length);
  for (const key of ["red-line", "grand-line", "calm-belt", "log-pose", "reverse-mountain"]) {
    assert.ok(index.entries.some((entry) => entry.key === key && entry.file === `lore/${key}.json`));
  }
  for (const entry of index.entries) {
    assert.match(entry.file, /^lore\/[a-z0-9-]+\.json$/);
    const fragment = await readJson(new URL(entry.file, dataRoot));
    assert.equal(fragment.key, entry.key);
    assert.equal(typeof fragment.title, "string");
    assert.equal(typeof fragment.description, "string");
    assert.ok(fragment.description.trim().length > 0);
    if (!["red-line", "grand-line", "calm-belt", "log-pose", "reverse-mountain"].includes(entry.key)) {
      assert.ok(["normal", "grand-line", "calm-belt"].includes(fragment.climate), `${entry.key} tiene un clima no reconocido.`);
    }
    assert.ok(Array.isArray(fragment.hazards) && fragment.hazards.length > 0);
    assert.ok(Array.isArray(fragment.newsSeeds) && fragment.newsSeeds.length > 0);
  }
});

test("Mary Geoise se resuelve desde el índice y no desde lore procedural", async () => {
  const fetcher = async (url) => ({ ok: true, json: () => readJson(new URL(url)) });
  const lore = await getLoreByKey("Mary Geoise", { fetcher });
  assert.equal(lore.procedural, false);
  assert.match(lore.description, /capital del Gobierno Mundial/);
  assert.ok(lore.hazards.length >= 3);
  assert.ok(lore.newsSeeds.length >= 3);
  for (const island of ["Ohara", "Water 7", "Skypiea", "Dressrosa"]) {
    assert.equal((await getLoreByKey(island, { fetcher })).procedural, false, `${island} debe resolverse desde el índice.`);
  }
});

test("las claves canónicas prevalecen sobre alias compartidos", async () => {
  const fetcher = async (url) => ({ ok: true, json: () => readJson(new URL(url)) });
  assert.equal((await getLoreByKey("Poseidon", { fetcher })).key, "poseidon");
  assert.equal((await getLoreByKey("Whisky Peak", { fetcher })).key, "whisky-peak");
});
