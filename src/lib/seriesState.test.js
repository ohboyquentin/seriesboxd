import { describe, it, expect } from "vitest";
import { isInProgress, droppedSeries, checkedCount } from "./seriesState.js";
import { upcomingCandidates } from "./upcoming.js";

const eps = { 1: { S1E1: true }, 2: { S1E1: true }, 3: {} };

describe("Séries abandonnées", () => {
  it("une série abandonnée n'est plus « en cours »", () => {
    expect(isInProgress({ tmdbId: 1 }, eps)).toBe(true);
    expect(isInProgress({ tmdbId: 2, dropped: true }, eps)).toBe(false);
    expect(isInProgress({ tmdbId: 1, watched: true }, eps)).toBe(false);
    expect(isInProgress({ tmdbId: 3 }, eps)).toBe(false);
  });

  it("liste des abandonnées et nombre d'épisodes cochés", () => {
    expect(droppedSeries([{ tmdbId: 1 }, { tmdbId: 2, dropped: true }]).map(s => s.tmdbId)).toEqual([2]);
    expect(checkedCount({ S1E1: true, S1E2: false, S1E3: true })).toBe(2);
  });

  it("une série abandonnée sort du calendrier « À venir », même en watchlist", () => {
    const lib = [
      { tmdbId: 1, rawStatus: "Returning Series" },
      { tmdbId: 2, rawStatus: "Returning Series", dropped: true, inWatchlist: true },
    ];
    expect(upcomingCandidates(lib, eps).map(s => s.tmdbId)).toEqual([1]);
  });
});
