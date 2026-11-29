import { describe, it, expect } from "vitest";
import { computeYearRecap, recapYearFor, isRecapSeason, isRecapAvailable, AVERAGE_EPISODE_MIN } from "./recap.js";

const dark = { tmdbId: 1, title: "Dark", genres: ["Sci-Fi", "Drame"], watched: true, userRating: 5, poster: "p1" };
const lost = { tmdbId: 2, title: "Lost", genres: ["Mystère"], watched: false, poster: "p2" };
const old = { tmdbId: 3, title: "Ancienne", genres: ["Comédie"], watched: true, userRating: 3 };
const library = [dark, lost, old];

const ep = (tmdbId, title, ts, extra = {}) => ({ type: "episode", act: "episode", tmdbId, title, ts, ...extra });

const base = {
  year: 2026,
  library,
  watchedEpisodes: { 1: { S1E1: true, S1E2: true, S1E3: true, S1E4: true }, 2: { S1E1: true, S1E2: true }, 3: { S1E1: true } },
  watchHistory: { 1: "2026-03-20", 3: "2025-05-01" },          // Dark finie en 2026, Ancienne en 2025
  activityLog: [
    ep(1, "Dark", "2026-03-10T20:00:00Z", { durationMin: 60 }),
    ep(1, "Dark", "2026-03-12T20:00:00Z", { durationMin: 60 }),
    ep(2, "Lost", "2026-07-01T20:00:00Z"),
    ep(2, "Lost", "2026-07-02T20:00:00Z"),
    ep(2, "Lost", "2025-12-30T20:00:00Z"),                       // année précédente : ignoré
    { type: "episode", act: "season_done", tmdbId: 1, title: "Dark", ts: "2026-03-20T20:00:00Z" }, // pas un épisode
    { type: "rate", act: "rate", tmdbId: 1, title: "Dark", rating: 5, ts: "2026-03-21T10:00:00Z" },
  ],
  reviews: [{ createdAt: "2026-04-01T10:00:00Z", likes: 3 }, { createdAt: "2025-04-01T10:00:00Z", likes: 9 }],
};

describe("Récap annuel", () => {
  const r = computeYearRecap(base);

  it("compte les épisodes cochés un par un + le reste des séries finies dans l'année", () => {
    // Dark : 2 cochés un par un + 2 de plus (4 au total, finie en 2026) ; Lost : 2 en 2026
    expect(r.episodes).toBe(6);
    expect(r.seriesCount).toBe(2);
  });

  it("ignore l'année précédente et les « saison finie »", () => {
    expect(r.perMonth[11]).toBe(0);
    expect(r.perMonth[2]).toBe(4); // mars : Dark
    expect(r.perMonth[6]).toBe(2); // juillet : Lost
  });

  it("durée : durée réelle quand elle est connue, sinon 42 min", () => {
    expect(r.minutes).toBe(60 + 60 + 2 * AVERAGE_EPISODE_MIN + 2 * AVERAGE_EPISODE_MIN);
  });

  it("séries terminées dans l'année seulement", () => {
    expect(r.finished.map(s => s.title)).toEqual(["Dark"]);
  });

  it("série de l'année = la plus regardée", () => {
    expect(r.seriesOfYear.title).toBe("Dark");
    expect(r.seriesOfYear.episodesThisYear).toBe(4);
  });

  it("mois le plus actif", () => expect(r.busiestMonth).toEqual({ index: 2, name: "mars", episodes: 4 }));

  it("genres pondérés par les épisodes", () => {
    expect(r.topGenres[0].genre).toBe("Sci-Fi");
    expect(r.topGenres.map(g => g.genre)).toContain("Mystère");
  });

  it("les parts des genres ne dépassent jamais 100 % au total", () => {
    expect(r.topGenres.reduce((n, g) => n + g.share, 0)).toBeLessThanOrEqual(100);
  });

  it("critiques et likes de l'année seulement, notes données", () => {
    expect(r.reviews).toBe(1);
    expect(r.likesReceived).toBe(3);
    expect(r.ratings).toBe(1);
  });

  it("année sans rien → pas de données, sans planter", () => {
    const vide = computeYearRecap({ year: 2020 });
    expect(vide.hasData).toBe(false);
    expect(vide.seriesOfYear).toBeNull();
    expect(vide.busiestMonth).toBeNull();
  });

  it("anciennes activités sans identifiant : série retrouvée par le titre", () => {
    const r2 = computeYearRecap({ ...base, activityLog: [{ type: "episode", label: "Tu as vu Lost S1E3 – x", ts: "2026-08-01T10:00:00Z" }], watchHistory: {} });
    expect(r2.seriesOfYear.title).toBe("Lost");
  });
});

describe("Période du récap", () => {
  it("dévoilé le 30 décembre ; avant, c'est le récap de l'année précédente", () => {
    expect(recapYearFor(new Date(2026, 11, 29))).toBe(2025);
    expect(recapYearFor(new Date(2026, 11, 30))).toBe(2026);
    expect(recapYearFor(new Date(2027, 0, 10))).toBe(2026);
    expect(recapYearFor(new Date(2027, 6, 1))).toBe(2026);
  });
  it("entrée du Profil : rien avant le premier récap (30 décembre 2026)", () => {
    expect(isRecapAvailable(new Date(2026, 10, 29))).toBe(false);
    expect(isRecapAvailable(new Date(2026, 11, 29))).toBe(false);
    expect(isRecapAvailable(new Date(2026, 11, 30))).toBe(true);
    expect(isRecapAvailable(new Date(2027, 5, 1))).toBe(true);
  });
  it("bannière du 30 décembre au 15 janvier", () => {
    expect(isRecapSeason(new Date(2026, 11, 1))).toBe(false);
    expect(isRecapSeason(new Date(2026, 11, 29))).toBe(false);
    expect(isRecapSeason(new Date(2026, 11, 30))).toBe(true);
    expect(isRecapSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isRecapSeason(new Date("2027-01-15"))).toBe(true);
    expect(isRecapSeason(new Date("2027-01-16"))).toBe(false);
    expect(isRecapSeason(new Date("2026-11-29"))).toBe(false);
  });
});
