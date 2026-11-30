import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cwd } from "node:process";

// Exécute public/sw.js dans un faux environnement (caches + réseau simulés)
const SRC = readFileSync(join(cwd(), "public", "sw.js"), "utf8");

function makeEnv() {
  const store = new Map(); // nom → Map(url → réponse)
  const key = (r) => (typeof r === "string" ? r : r.url);
  const caches = {
    open: async (name) => {
      if (!store.has(name)) store.set(name, new Map());
      const m = store.get(name);
      return {
        match: async (r) => m.get(key(r)),
        put: async (r, res) => { m.set(key(r), res); },
        delete: async (r) => m.delete(key(r)),
        keys: async () => [...m.keys()].map(url => ({ url })),
        addAll: async () => {},
      };
    },
    match: async () => undefined,
    keys: async () => [...store.keys()],
    delete: async (n) => store.delete(n),
  };
  const env = { online: true, calls: [] };
  const fakeFetch = async (r) => {
    env.calls.push(key(r));
    if (!env.online) throw new TypeError("Failed to fetch");
    const body = `réponse ${key(r)}`;
    return { ok: true, body, clone() { return { ...this }; } };
  };
  const listeners = {};
  const self = { location: { origin: "https://app.test" }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  new Function("self", "caches", "fetch", "Response", SRC)(self, caches, fakeFetch, { error: () => ({ ok: false, error: true }) });
  const request = async (url, mode = "cors") => {
    let p = null;
    listeners.fetch({ request: { url, method: "GET", mode }, respondWith: (x) => { p = x; } });
    return p ? await p : "non intercepté";
  };
  return { env, store, request };
}

const settle = () => new Promise(r => setTimeout(r, 0));

describe("Service worker — hors-ligne", () => {
  let t;
  beforeEach(() => { t = makeEnv(); });

  it("données TMDB : réseau d'abord, puis la copie gardée quand le réseau coupe", async () => {
    const url = "https://app.test/api/tmdb/tv/1396/season/2";
    expect((await t.request(url)).body).toBe(`réponse ${url}`);
    await settle();
    t.env.online = false;
    expect((await t.request(url)).body).toBe(`réponse ${url}`);
  });

  it("données TMDB jamais chargées + hors-ligne → erreur (la fiche gère l'absence)", async () => {
    t.env.online = false;
    expect(await t.request("https://app.test/api/tmdb/tv/1")).toEqual({ ok: false, error: true });
  });

  it("affiches : gardées et resservies sans réseau", async () => {
    const img = "https://image.tmdb.org/t/p/w185/a.jpg";
    await t.request(img, "no-cors");
    await settle();
    t.env.online = false;
    expect((await t.request(img, "no-cors")).body).toBe(`réponse ${img}`);
  });

  it("affiches : 300 au maximum, les plus anciennes retirées", async () => {
    for (let i = 0; i < 305; i++) { await t.request(`https://image.tmdb.org/t/p/w185/${i}.jpg`, "no-cors"); await settle(); }
    const kept = [...t.store.get("seriesboxd-img-v1").keys()];
    expect(kept).toHaveLength(300);
    expect(kept[0]).toBe("https://image.tmdb.org/t/p/w185/5.jpg");
  });

  it("Supabase et le reste de l'API ne sont jamais interceptés", async () => {
    expect(await t.request("https://xyz.supabase.co/rest/v1/profiles")).toBe("non intercepté");
    expect(await t.request("https://app.test/api/autre")).toBe("non intercepté");
  });
});
