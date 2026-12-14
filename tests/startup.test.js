import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("el script de arranque registra el service worker y captura la instalación", async () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, "existe el script de arranque");
  const handlers = new Map();
  const registrations = [];
  const window = {};
  runInNewContext(script, {
    navigator: { serviceWorker: { register: (url) => { registrations.push(url); return Promise.resolve(); } } },
    addEventListener: (name, handler) => handlers.set(name, handler),
    document: { dispatchEvent() {} },
    CustomEvent: class {},
    console,
    window
  });
  handlers.get("load")();
  assert.deepEqual(registrations, ["sw.js?v=3"]);
  const event = { preventDefault() { this.prevented = true; } };
  handlers.get("beforeinstallprompt")(event);
  assert.equal(event.prevented, true);
  assert.equal(window.__instalador, event);
});
