import { describe, it, expect, vi } from "vitest";

// TMDB simulé : Breaking Bad (TVDB 81189 → 1396, 62 épisodes), Dark trouvée par son titre
vi.mock("./tmdb.js", () => ({
  GENRE_MAP: { 18: "Drame" },
  posterUrl: (p) => (p ? `https://img${p}` : null),
  tmdbStatus: (s) => (s === "Ended" ? "Terminée" : "En cours"),
  tmdbViaClaude: async (path, params = {}) => {
    if (params.query === "Panne réseau" || path === "/find/1") throw new Error("réseau");
    if (path === "/find/81189") return { tv_results: [{ id: 1396, name: "Breaking Bad", poster_path: "/bb.jpg" }] };
    if (path.startsWith("/find/")) return { tv_results: [] };
    if (path === "/search/tv") return params.query === "Dark" ? { results: [{ id: 70523, name: "Dark", original_name: "Dark" }] } : { results: [] };
    if (path === "/tv/1396") return { name: "Breaking Bad", status: "Ended", number_of_episodes: 62, number_of_seasons: 5, genres: [{ id: 18 }], seasons: [{ season_number: 0, episode_count: 9 }, { season_number: 1, episode_count: 62 }] };
    if (path === "/tv/70523") return { name: "Dark", status: "Ended", number_of_episodes: 26, seasons: [{ season_number: 1, episode_count: 26 }] };
    return null;
  },
}));

const { parseCSV, collectShows, matchShows, mergeImport } = await import("./tvtimeImport.js");

describe("Lecture des fichiers TV Time", () => {
  it("CSV avec guillemets, virgules dans les champs et marqueur BOM", () => {
    const rows = parseCSV(String.fromCharCode(0xfeff) + 'tv_show_name,episode_season_number,episode_number\n"Love, Death & Robots",1,2\n');
    expect(rows).toEqual([{ tv_show_name: "Love, Death & Robots", episode_season_number: "1", episode_number: "2" }]);
  });

  it("CSV séparé par des points-virgules, fin de ligne Windows", () => {
    expect(parseCSV("show_name;season;episode\r\nDark;1;1\r\n")).toEqual([{ show_name: "Dark", season: "1", episode: "1" }]);
  });

  it("regroupe par série, accepte plusieurs noms de colonnes, ignore les épisodes spéciaux", () => {
    const a = parseCSV("tv_show_id,tv_show_name,episode_season_number,episode_number,created_at\n81189,Breaking Bad,1,1,2024-01-02 20:00:00\n81189,Breaking Bad,1,2,2024-03-05 21:00:00\n81189,Breaking Bad,0,1,2024-03-06 21:00:00\n");
    const b = parseCSV("series_name,season_number,episode_num\nDark,1,1\n");
    const shows = collectShows([a, b]);
    const bb = shows.find(s => s.tvdbId === 81189);
    expect([...bb.episodes]).toEqual(["S1E1", "S1E2"]);
    expect(bb.lastDate.getMonth()).toBe(2); // mars
    expect(shows.find(s => s.name === "Dark").episodes.size).toBe(1);
  });

  it("série suivie sans épisode vu → marquée « suivie seulement »", () => {
    const shows = collectShows([parseCSV("tv_show_id,tv_show_name\n999,Lost\n")]);
    expect(shows[0].followedOnly).toBe(true);
  });

  it("même série avec et sans numéro TVDB → fusionnée", () => {
    const shows = collectShows([
      parseCSV("tv_show_id,tv_show_name,season_number,episode_number\n81189,Breaking Bad,1,1\n"),
      parseCSV("show_name,season,episode\nBreaking Bad,1,2\n"),
    ]);
    expect(shows).toHaveLength(1);
    expect(shows[0].episodes.size).toBe(2);
  });
});

describe("Correspondance avec TMDB", () => {
  it("par numéro TVDB, sinon par titre ; série introuvable listée à part", async () => {
    const shows = collectShows([parseCSV("tv_show_id,tv_show_name,season_number,episode_number\n81189,Breaking Bad,1,1\n,Dark,1,1\n,Série inconnue xyz,1,1\n")]);
    const { matched, unmatched } = await matchShows(shows);
    expect(matched.map(m => [m.title, m.how])).toEqual([["Breaking Bad", "tvdb"], ["Dark", "titre"]]);
    expect(unmatched.map(s => s.name)).toEqual(["Série inconnue xyz"]);
    expect(matched[0].genres).toEqual(["Drame"]);
  });

  it("TMDB injoignable → compté à part (pas confondu avec « introuvable »)", async () => {
    const { matched, failed } = await matchShows([{ key: "x", tvdbId: 1, name: "Panne réseau", episodes: new Set(), lastDate: null }]);
    expect(matched).toHaveLength(0);
    expect(failed).toBe(1);
  });

  it("série entièrement vue (tous les épisodes hors spéciaux) → « complete »", async () => {
    const rows = Array.from({ length: 62 }, (_, i) => `81189,Breaking Bad,1,${i + 1}`).join("\n");
    const { matched } = await matchShows(collectShows([parseCSV("tv_show_id,tv_show_name,season_number,episode_number\n" + rows)]));
    expect(matched[0].complete).toBe(true);
  });
});

describe("Fusion dans la bibliothèque", () => {
  const m = (over) => ({ tmdbId: 1, title: "A", poster: null, year: "2020", genre: "Drame", genres: ["Drame"], episodes: 10, seasons: 1, status: "Terminée", rawStatus: "Ended", complete: false, show: { episodes: new Set(["S1E1", "S1E2"]), lastDate: new Date("2024-03-05"), followedOnly: false }, ...over });

  it("ajoute une nouvelle série et ses épisodes", () => {
    const r = mergeImport({ library: [], watchedEpisodes: {}, watchHistory: {} }, [m()]);
    expect(r.library).toHaveLength(1);
    expect(r.watchedEpisodes[1]).toEqual({ S1E1: true, S1E2: true });
    expect(r.stats).toEqual({ added: 1, updated: 0, episodesAdded: 2 });
  });

  it("ne supprime jamais rien : épisodes, note et statut « vue » existants conservés", () => {
    const state = { library: [{ tmdbId: 1, title: "A", watched: true, userRating: 5 }], watchedEpisodes: { 1: { S1E1: true, S1E9: true } }, watchHistory: { 1: "2023-01-01" } };
    const r = mergeImport(state, [m()]);
    expect(r.library[0]).toMatchObject({ watched: true, userRating: 5 });
    expect(r.watchedEpisodes[1]).toEqual({ S1E1: true, S1E9: true, S1E2: true });
    expect(r.watchHistory[1]).toBe("2023-01-01");
    expect(r.stats.episodesAdded).toBe(1);
  });

  it("série complète → vue, avec la date du dernier épisode", () => {
    const r = mergeImport({ library: [], watchedEpisodes: {}, watchHistory: {} }, [m({ complete: true })]);
    expect(r.library[0].watched).toBe(true);
    expect(r.watchHistory[1]).toBe("2024-03-05");
  });

  it("série suivie sans épisode → watchlist", () => {
    const r = mergeImport({ library: [], watchedEpisodes: {}, watchHistory: {} }, [m({ show: { episodes: new Set(), lastDate: null, followedOnly: true } })]);
    expect(r.library[0].inWatchlist).toBe(true);
    expect(r.watchedEpisodes[1]).toBeUndefined();
  });
});
