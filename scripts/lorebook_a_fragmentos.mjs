import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = process.argv[2];
if (!source) throw new Error("Uso: node scripts/lorebook_a_fragmentos.mjs <lorebook.json>");

const [book, reviewed, index] = await Promise.all([
  readFile(source, "utf8").then(JSON.parse),
  readFile(path.join(root, "scripts/lorebook_revisado.json"), "utf8").then(JSON.parse),
  readFile(path.join(root, "src/data/world_lore.json"), "utf8").then(JSON.parse)
]);
if (!book.entries || Array.isArray(book.entries) || typeof book.entries !== "object" || !Array.isArray(index.entries)) {
  throw new TypeError("El lorebook o el índice no tienen el formato esperado.");
}

const entries = Object.values(book.entries);
const originalKeys = ["red-line", "grand-line", "calm-belt", "log-pose", "reverse-mountain"];
for (const key of originalKeys) {
  if (!index.entries.some((item) => item.key === key && item.file === `lore/${key}.json`)) {
    throw new Error(`Falta la entrada original ${key}.`);
  }
}
const reasons = { contenido_corto: 0, directiva: 0, sin_claves_latinas: 0 };
const eligible = [];
for (const entry of entries) {
  const invalid = {
    contenido_corto: typeof entry.content !== "string" || entry.content.trim().length < 200,
    directiva: /READ THIS|Writing Style|World Setting|═══════/i.test(entry.comment || ""),
    sin_claves_latinas: !Array.isArray(entry.key) || !entry.key.some((key) => typeof key === "string" && /\p{Script=Latin}/u.test(key))
  };
  if (Object.values(invalid).some(Boolean)) {
    for (const [reason, matches] of Object.entries(invalid)) if (matches) reasons[reason]++;
  } else eligible.push(entry);
}

const cleanTitle = (value) => String(value || "").replace(/\[[^\]]*\]/gu, "").replace(/\s+/g, " ").trim();
const slugify = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const existing = new Map(index.entries.map((entry) => [entry.key, entry]));
const selected = eligible.filter((entry) => Object.hasOwn(reviewed, String(entry.uid)));
if (selected.length !== Object.keys(reviewed).length) throw new Error("Alguna entrada revisada no existe o no supera el filtro.");
let collisions = 0;
const writes = [];
const queued = new Map();
for (const entry of selected) {
  const title = cleanTitle(entry.comment);
  const slug = slugify(title);
  if (!slug) throw new Error(`Entrada ${entry.uid} sin título utilizable.`);
  const data = reviewed[String(entry.uid)];
  if (typeof data.description !== "string" || typeof data.climate !== "string" ||
      !["normal", "grand-line", "calm-belt"].includes(data.climate) ||
      !Array.isArray(data.hazards) || data.hazards.length < 3 || data.hazards.length > 6 ||
      !Array.isArray(data.newsSeeds) || data.newsSeeds.length < 3 || data.newsSeeds.length > 5 ||
      [...data.hazards, ...data.newsSeeds].some((value) => typeof value !== "string" || !value.trim())) {
    throw new TypeError(`La revisión de ${title} está incompleta.`);
  }
  const { aliases: reviewedAliases = [], ...details } = data;
  if (!Array.isArray(reviewedAliases) || reviewedAliases.some(alias => typeof alias !== "string" || !alias.trim())) {
    throw new TypeError(`Los alias de ${title} no son válidos.`);
  }
  const aliases = [...new Set([...entry.key.filter((key) => /\p{Script=Latin}/u.test(key)), title, ...reviewedAliases])];
  const loreEn = entry.content.replace(/<\/?[a-zA-Z][^>]*>/g, "").trim().slice(0, 1500);
  let key = slug;
  for (let suffix = 2; existing.has(key); suffix++) {
    const old = existing.get(key);
    if (!originalKeys.includes(key) && old.file === `lore/${key}.json`) {
      const previous = queued.get(key) ?? JSON.parse(await readFile(path.join(root, "src/data", old.file), "utf8"));
      if (previous.title === title && previous.loreEn === loreEn) break;
    }
    collisions++;
    key = `${slug}-${suffix}`;
  }
  const item = { key, aliases, file: `lore/${key}.json` };
  const fragment = {
    key, title, ...details,
    loreEn
  };
  const destination = path.join(root, "src/data", item.file);
  const content = `${JSON.stringify(fragment, null, 2)}\n`;
  try {
    const previous = await readFile(destination, "utf8");
    if (previous !== content) throw new Error(`No se sobrescribe el fragmento existente: ${item.file}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    writes.push({ destination, content });
    queued.set(key, fragment);
  }
  if (existing.has(key) && JSON.stringify(existing.get(key)) !== JSON.stringify(item)) {
    throw new Error(`No se modifica la entrada existente ${key}.`);
  }
  existing.set(key, item);
}

for (const { destination, content } of writes) await writeFile(destination, content, { flag: "wx" });
index.version = 2;
index.entries = [...existing.values()].sort((a, b) => a.key.localeCompare(b.key, "en"));
await writeFile(path.join(root, "src/data/world_lore.json"), `${JSON.stringify(index, null, 2)}\n`);
console.log(`Entradas: ${entries.length}; descartadas: ${entries.length - eligible.length}; elegibles: ${eligible.length}.`);
console.log(`Motivos (pueden coincidir): ${JSON.stringify(reasons)}.`);
console.log(`Revisadas: ${selected.length}; archivos nuevos: ${writes.length}; pendientes de revisión: ${eligible.length - selected.length}; colisiones: ${collisions}.`);
