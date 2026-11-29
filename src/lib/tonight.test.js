import { describe, it, expect, vi } from "vitest";

// TMDB simulé
vi.mock("./tmdb.js", () => ({
  GENRE_MAP: { 35: "Comédie", 18: "Drame", 80: "Crime" },
  adaptShow: (t) => ({ tmdbId: t.id, title: t.name, genres: [] }),
  tmdbViaClaude: async (path) => {
    const show = (id, runtime, seasons, last, extra = {}) => ({ id, episode_run_time: [runtime], seasons, last_episode_to_air: last, vote_average: 8, number_of_seasons: seasons.length, ...extra });
    if (path === "/tv/1") return show(1, 45, [{ season_number: 1, episode_count: 10 }, { season_number: 2, episode_count: 10 }], { season_number: 2, episode_number: 10 });
    if (path === "/tv/2") return show(2, 25, [{ season_number: 1, episode_count: 5 }], { season_number: 1, episode_number: 5 });
    if (path === "/tv/3") return show(3, 60, [{ season_number: 1, episode_count: 8 }], null);
    if (path === "/discover/tv") return { results: [{ id: 3, name: "Déjà là" }, { id: 9, name: "Découverte" }] };
    if (path === "/tv/9") return show(9, 30, [{ season_number: 1, episode_count: 8 }], null, { name: "Découverte" });
    return null;
  },
}));

const { nextEpisode, runtimeOf, resumeSuggestion, matchesMood, favoriteGenres, suggestTonight } = await import("./tonight.js");

const det = (seasons, last) => ({ seasons, last_episode_to_air: last });

describe("Prochain épisode", () => {
  it("suit le dernier épisode coché, ignore les spéciaux", () => {
    const d = det([{ season_number: 0, episode_count: 3 }, { season_number: 1, episode_count: 3 }, { season_number: 2, episode_count: 4 }]);
    expect(nextEpisode(d, { S1E1: true, S1E3: true })).toEqual({ season: 2, episode: 1, left: 4, leftInSeason: 4 });
  });
  it("ne propose pas d'épisode pas encore diffusé", () => {
    const d = det([{ season_number: 1, episode_count: 10 }], { season_number: 1, episode_number: 4 });
    expect(nextEpisode(d, { S1E1: true, S1E2: true })).toMatchObject({ season: 1, episode: 3, left: 2 });
    expect(nextEpisode(d, { S1E4: true })).toBeNull();
  });
  it("durée d'épisode", () => {
    expect(runtimeOf({ episode_run_time: [42] })).toBe(42);
    expect(runtimeOf({ episode_run_time: [], last_episode_to_air: { runtime: 50 } })).toBe(50);
    expect(runtimeOf({})).toBeNull();
  });
});

describe("Propositions", () => {
  const d = { episode_run_time: [45], seasons: [{ season_number: 1, episode_count: 10 }] };
  it("série presque finie → message dédié et priorité", () => {
    const s = resumeSuggestion({ tmdbId: 1 }, d, { S1E8: true }, { timeId: "soir" });
    expect(s.reason).toBe("Plus que 2 épisodes pour finir la série !");
    expect(s.score).toBeGreaterThanOrEqual(140);
  });
  it("épisodes trop longs pour 30 min → écartée", () => {
    expect(resumeSuggestion({ tmdbId: 1 }, d, { S1E1: true }, { timeId: "30" })).toBeNull();
    expect(resumeSuggestion({ tmdbId: 1 }, d, { S1E1: true }, { timeId: "60" }).reason).toBe("Tu reprends à S1E2 · 1 épisode de 45 min ce soir");
  });
  it("humeur et genres préférés", () => {
    expect(matchesMood({ genres: ["Crime"] }, "frissons")).toBe(true);
    expect(matchesMood({ genres: ["Crime"] }, "rire")).toBe(false);
    expect(matchesMood({ genres: ["Crime"] }, undefined)).toBe(true);
    expect(favoriteGenres([{ watched: true, genres: ["Drame", "Crime"] }, { watched: true, genres: ["Drame"] }, { genres: ["Comédie"] }])).toEqual(["Drame", "Crime"]);
  });
  it("ensemble : en cours, watchlist puis découverte ; jamais une série abandonnée ou déjà dans la bibliothèque", async () => {
    const library = [
      { tmdbId: 1, title: "En cours", genres: ["Drame"] },
      { tmdbId: 2, title: "Abandonnée", genres: ["Comédie"], dropped: true },
      { tmdbId: 3, title: "Watchlist", genres: ["Crime"], inWatchlist: true },
    ];
    const watchedEpisodes = { 1: { S1E1: true }, 2: { S1E1: true } };
    const all = await suggestTonight({ library, watchedEpisodes, random: () => 0 });
    expect(all.map(r => r.series.title)).toEqual(["En cours", "Watchlist", "Découverte"]);
    const short = await suggestTonight({ library, watchedEpisodes, timeId: "30", kindId: "new", random: () => 0 });
    expect(short.map(r => r.series.title)).toEqual(["Découverte"]);
  });
});
