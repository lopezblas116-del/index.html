import test from "node:test";
import assert from "node:assert/strict";
import { createCharacter, createHeir, simulateOffline } from "../src/game.js";
import { ensureBlockOneData, evaluateContract, resolvePortContracts } from "../src/block1.js";
import { ensureAdvancedSystems } from "../src/systems.js";
import { discoverAncient } from "../src/ancient_language.js";
import { applyLocalAction, createLocalWorld } from "../src/geopolitics.js";
import { createNetwork } from "../src/network.js";
import { getGlobalChat } from "../src/chat_engine.js";

function captain() {
  const c = createCharacter({ name: "Prueba", traits: ["Valiente", "Leal"] });
  ensureBlockOneData(c);
  ensureAdvancedSystems(c);
  return c;
}

test("ancient fragments are unique and the heir retains the final route", () => {
  const c = captain();
  c.location.atSea = true;
  for (const point of [{ x: 70, y: 210 }, { x: 440, y: 90 }, { x: 1060, y: 190 }, { x: 840, y: 650 }]) {
    c.mapPosition = point;
    assert.ok(discoverAncient(c, () => 0));
    assert.equal(discoverAncient(c, () => 0), null);
  }
  assert.equal(c.ancientLanguage.knowledge, 100);
  assert.deepEqual(c.ancientLanguage.finalCoordinates, { x: 1185, y: 815, name: "Laugh Tale" });
  c.status = "dead";
  const heir = createHeir(c);
  assert.deepEqual(heir.ancientLanguage, c.ancientLanguage);
  heir.ancientLanguage.fragments.pop();
  assert.equal(c.ancientLanguage.fragments.length, 4);
});

test("offline simulation respects pause, elapsed time and the eight-hour cap", () => {
  const c = captain();
  c.autonomy.lastSavedAt = 100000;
  const random = Math.random;
  try {
    Math.random = () => 0.99;
    assert.equal(simulateOffline(c, 250000).ticks, 2);
    assert.equal(c.world.minuteOfDay, 10);
    c.autonomy.paused = true;
    assert.equal(simulateOffline(c, 325000).ticks, 0);
    c.autonomy.paused = false;
    const result = simulateOffline(c, 250000 + 9 * 3600000);
    assert.equal(result.ticks, 384);
    assert.equal(result.capped, true);
  } finally { Math.random = random; }
});

test("local conquest, Yonkou threshold and Buster Call have distinct outcomes", () => {
  const world = createLocalWorld();
  const actor = { id: "captain", name: "Prueba" };
  let id = 0;
  const action = (type, data) => applyLocalAction(world, { event_id: String(++id), type, data }, actor);
  action("mission", { island: "Isla Dawn", faction: "Pirata" });
  action("bounty", { captain_id: actor.id, bounty: 1_000_000_001 });
  assert.equal(world.bounties_leaderboard[0].yonkou, undefined);
  action("mission", { island: "Orange Town", faction: "Pirata" });
  action("bounty", { captain_id: actor.id, bounty: 1_000_000_001 });
  assert.equal(world.bounties_leaderboard[0].yonkou, true);
  assert.match(world.global_events[0].text, /YONKOU/);
  action("mission", { island: "Orange Town", faction: "Pirata" });
  assert.equal(world.islands_control.find((entry) => entry.name === "Orange Town").faction, "Marina");
  assert.match(world.global_events[0].text, /Buster Call/);
});

test("accepted port contracts finish only on arrival at another port", () => {
  const c = captain();
  const contract = c.availableContracts[0];
  assert.equal(evaluateContract(c, contract, "accept"), true);
  resolvePortContracts(c, "Isla Dawn");
  assert.equal(c.activeContracts[0].status, "accepted");
  c.location.island = "Orange Town";
  c.location.atSea = true;
  resolvePortContracts(c, "Isla Dawn");
  assert.equal(c.activeContracts[0].status, "accepted");
  c.location.atSea = false;
  resolvePortContracts(c, "Isla Dawn");
  assert.equal(c.activeContracts[0].status, "completed");
  assert.equal(c.berries, 100 + contract.reward);
});

test("unconfigured network stays local without network requests", async () => {
  const net = createNetwork({ config: {}, storage: null, fetcher: () => { throw new Error("unexpected request"); } });
  await net.sync();
  assert.equal(net.snapshot().status, "local");
  let updates = 0;
  net.subscribe(() => { updates += 1; });
  net.batch(() => {
    assert.equal(net.publish("whisper", { island: "Isla Dawn" }, { id: "a", name: "Navegante" }).status, "local");
    net.publish("battle", { island: "Isla Dawn", reward: 350 }, { id: "a", name: "Navegante" });
  });
  assert.equal(updates, 2);
  assert.equal(net.snapshot().world.global_events[0].reward, 350);
  assert.equal(net.snapshot().world.global_events[0].captainName, "Navegante");
  assert.match(net.snapshot().world.global_events[1].text, /susurro/);
});

test("network retries queued actions after an outage without losing the event ID", async () => {
  let online = false;
  const sent = [];
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const fetcher = async (url, options) => {
    if (!online) throw new Error("desconectado");
    if (url.includes("/auth/v1/signup")) return { ok: true, status: 200, json: async () => ({ access_token: "test", refresh_token: "refresh", user: { id: "user" }, expires_in: 3600 }) };
    if (url.includes("/rpc/scout_fugitive")) return { ok: true, status: 200, json: async () => "Arlong" };
    if (url.includes("/rpc/")) { sent.push(JSON.parse(options.body).action); return { ok: true, status: 204 }; }
    return { ok: true, status: 200, json: async () => [] };
  };
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });
  net.publish("battle", { island: "Isla Dawn" }, { id: "captain", name: "Prueba" });
  await net.sync();
  assert.equal(net.snapshot().status, "offline");
  assert.equal(net.snapshot().pending, 1);
  assert.match(net.snapshot().error, /desconectado/);
  const resumed = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });
  assert.equal(resumed.snapshot().pending, 1);
  online = true;
  await resumed.sync();
  assert.equal(resumed.snapshot().status, "online");
  assert.equal(resumed.snapshot().pending, 0);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, "battle");
  assert.equal(await resumed.scout(500, 300), "Arlong");
});

test("network replaces a rejected anonymous session and retains local and shared chats", async () => {
  const memory = new Map([
    ["one-latam-supabase-session:https%3A%2F%2Fexample.test", JSON.stringify({ expires_at: 0, refresh_token: "expired", user: { id: "anonymous-user", is_anonymous: true } })],
    ["one-latam-global-chat-v1", JSON.stringify([{ id: "local-chat", author: "Navegante", text: "Chat local", time: "2026-01-01T00:00:00.000Z" }])]
  ]);
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const requested = [];
  const fetcher = async (url, options) => {
    requested.push(url);
    if (url.includes("/auth/v1/token")) return { ok: false, status: 400 };
    if (url.includes("/auth/v1/signup")) return { ok: true, status: 200, json: async () => ({ access_token: "new-token", refresh_token: "new-refresh", user: { id: "new-user" }, expires_in: 3600 }) };
    if (url.includes("/rest/v1/global_events")) {
      return { ok: true, status: 200, json: async () => [{ event_id: "remote-chat", type: "global_chat", text: "Tripulación: Chat compartido", created_at: "2026-01-02T00:00:00.000Z" }] };
    }
    return { ok: true, status: 200, json: async () => [] };
  };
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });

  await net.sync();

  assert.equal(net.snapshot().status, "online");
  assert.equal(JSON.parse(memory.get("one-latam-supabase-session:https%3A%2F%2Fexample.test")).user.id, "new-user");
  assert.ok(requested.some((url) => url.includes("/auth/v1/token")));
  assert.ok(requested.some((url) => url.includes("/auth/v1/signup")));
  const chats = getGlobalChat(net.snapshot().world.global_events, storage);
  assert.deepEqual(chats.map((message) => message.id), ["local-chat", "remote-chat"]);
});

test("account linking preserves the anonymous identity and uses its bearer token", async () => {
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/auth/v1/signup")) return { ok: true, status: 200, json: async () => ({ access_token: "anon-token", refresh_token: "anon-refresh", user: { id: "same-user", is_anonymous: true }, expires_in: 3600 }) };
    if (url.includes("/auth/v1/user")) return { ok: true, status: 200, json: async () => ({ id: "same-user", email: "captain@example.test", is_anonymous: false }) };
    return { ok: true, status: 200, json: async () => [] };
  };
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });

  const result = await net.linkAccount(" Captain@Example.test ", "safe-password-123");

  assert.equal(result.ok, true);
  const update = calls.find((call) => call.url.includes("/auth/v1/user"));
  assert.equal(update.options.method, "PUT");
  assert.equal(update.options.headers.Authorization, ["Bearer", "anon-token"].join(" "));
  assert.deepEqual(JSON.parse(update.options.body), { email: "captain@example.test", password: "safe-password-123" });
  const saved = JSON.parse(memory.get("one-latam-supabase-session:https%3A%2F%2Fexample.test"));
  assert.equal(saved.user.id, "same-user");
  assert.equal(saved.user.is_anonymous, false);
  assert.equal(JSON.stringify(saved).includes("safe-password-123"), false);
});

test("password sign-in restores the saved shared identity and authorizes world reads", async () => {
  const key = "one-latam-supabase-session:https%3A%2F%2Fexample.test";
  const memory = new Map([[key, JSON.stringify({ access_token: "old-token", refresh_token: "old-refresh", expires_at: 0, user: { id: "captain-id", is_anonymous: true } })]]);
  const storage = { getItem: (name) => memory.get(name), setItem: (name, value) => memory.set(name, value) };
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("grant_type=password")) return { ok: true, status: 200, json: async () => ({ access_token: "recovered-token", refresh_token: "recovered-refresh", user: { id: "captain-id", is_anonymous: false }, expires_in: 3600 }) };
    return { ok: true, status: 200, json: async () => [] };
  };
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });

  const result = await net.signIn("captain@example.test", "safe-password-123");

  assert.equal(result.ok, true);
  assert.equal(net.snapshot().status, "online");
  assert.ok(calls.filter((call) => call.url.includes("/rest/v1/")).every((call) => call.options.headers.Authorization === ["Bearer", "recovered-token"].join(" ")));
  assert.equal(JSON.parse(memory.get(key)).user.id, "captain-id");
});

test("sign-in cannot transfer queued actions to another account", async () => {
  const sessionKey = "one-latam-supabase-session:https%3A%2F%2Fexample.test";
  const queueKey = "one-latam-world-outbox:https%3A%2F%2Fexample.test";
  const queued = [{ event_id: "queued-event", type: "battle", data: {}, actor: { id: "captain", name: "Prueba" } }];
  const memory = new Map([
    [sessionKey, JSON.stringify({ access_token: "old-token", refresh_token: "old-refresh", expires_at: 0, user: { id: "old-user", is_anonymous: true } })],
    [queueKey, JSON.stringify(queued)]
  ]);
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  const fetcher = async () => ({ ok: true, status: 200, json: async () => ({ access_token: "other-token", refresh_token: "other-refresh", user: { id: "other-user", is_anonymous: false }, expires_in: 3600 }) });
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });

  const result = await net.signIn("other@example.test", "safe-password-123");

  assert.equal(result.ok, false);
  assert.match(result.message, /acciones pendientes/);
  assert.equal(net.snapshot().pending, 1);
  assert.equal(JSON.parse(memory.get(sessionKey)).user.id, "old-user");
});

test("an expired registered session asks for sign-in instead of creating a new identity", async () => {
  const key = "one-latam-supabase-session:https%3A%2F%2Fexample.test";
  const memory = new Map([[key, JSON.stringify({ access_token: "old-token", refresh_token: "revoked", expires_at: 0, user: { id: "captain-id", is_anonymous: false } })]]);
  const storage = { getItem: (name) => memory.get(name), setItem: (name, value) => memory.set(name, value) };
  const requested = [];
  const fetcher = async (url) => {
    requested.push(url);
    if (url.includes("grant_type=refresh_token")) return { ok: false, status: 400 };
    return { ok: true, status: 200, json: async () => [] };
  };
  const net = createNetwork({ config: { url: "https://example.test", publishableKey: "test" }, storage, fetcher });

  await net.sync();

  assert.equal(net.snapshot().status, "offline");
  assert.match(net.snapshot().error, /Inicia sesión/);
  assert.equal(requested.some((url) => url.includes("/auth/v1/signup")), false);
});
