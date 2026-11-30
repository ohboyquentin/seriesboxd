import { describe, it, expect, vi, beforeEach } from "vitest";

const calls = [];
vi.mock("./tmdb.js", () => ({ tmdbViaClaude: async (p) => { calls.push(p); return {}; } }));

const { seasonsToKeep, offlineRequests, prefetchForOffline } = await import("./offline.js");

describe("Préparation hors-ligne", () => {
  beforeEach(() => { calls.length = 0; localStorage.clear(); });

  it("garde la saison en cours et la suivante", () => {
    expect(seasonsToKeep({ S1E1: true, S2E3: true, S3E1: false })).toEqual([2, 3]);
    expect(seasonsToKeep({})).toEqual([1, 2]);
  });

  it("seulement les séries en cours (pas les vues ni les abandonnées), sans saison inexistante", () => {
    const library = [
      { tmdbId: 1, seasons: 2 },
      { tmdbId: 2, watched: true },
      { tmdbId: 3, dropped: true },
    ];
    const eps = { 1: { S2E1: true }, 2: { S1E1: true }, 3: { S1E1: true } };
    expect(offlineRequests(library, eps)).toEqual(["/tv/1", "/tv/1/credits", "/tv/1/watch/providers", "/tv/1/season/2"]);
  });

  it("une seule fois par jour", async () => {
    const library = [{ tmdbId: 1 }];
    const eps = { 1: { S1E1: true } };
    const day = new Date("2026-12-01T10:00:00Z");
    expect(await prefetchForOffline(library, eps, "u1", { now: day })).toBe(5);
    expect(await prefetchForOffline(library, eps, "u1", { now: day })).toBe(0);
    expect(await prefetchForOffline(library, eps, "u1", { now: new Date("2026-12-02T10:00:00Z") })).toBe(5);
    expect(calls).toHaveLength(10);
  });

  it("bibliothèque vide (pas encore chargée) → ne compte pas comme fait pour la journée", async () => {
    const day = new Date("2026-12-01T10:00:00Z");
    expect(await prefetchForOffline([], {}, "u1", { now: day })).toBe(0);
    expect(await prefetchForOffline([{ tmdbId: 1 }], { 1: { S1E1: true } }, "u1", { now: day })).toBe(5);
  });
});
