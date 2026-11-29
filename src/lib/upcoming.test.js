import { describe, it, expect } from "vitest";
import { parseAirDate, dayLabel, groupByDay, monthGrid, countThisWeek, upcomingCandidates, daysBetween } from "./upcoming.js";

const today = new Date(2026, 10, 29);                       // dimanche 29 novembre 2026
const item = (title, y, m, d) => ({ title, airDate: new Date(y, m, d) });

describe("Calendrier des sorties", () => {
  it("lit une date TMDB en heure locale (pas de décalage d'un jour)", () => {
    const d = parseAirDate("2026-12-03");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 3, 0]);
    expect(parseAirDate("")).toBeNull();
    expect(parseAirDate(undefined)).toBeNull();
  });

  it("libellés des jours", () => {
    expect(dayLabel(new Date(2026, 10, 29), today)).toBe("Aujourd'hui");
    expect(dayLabel(new Date(2026, 10, 30), today)).toBe("Demain");
    expect(dayLabel(new Date(2026, 11, 2), today)).toBe("Mercredi 2 déc.");
    expect(dayLabel(new Date(2027, 0, 14), today)).toBe("Jeudi 14 janv. 2027");
  });

  it("regroupe par jour, dans l'ordre", () => {
    const groups = groupByDay([item("B", 2026, 11, 2), item("A", 2026, 10, 29), item("C", 2026, 11, 2)], today);
    expect(groups.map(g => g.label)).toEqual(["Aujourd'hui", "Mercredi 2 déc."]);
    expect(groups[1].items.map(i => i.title)).toEqual(["B", "C"]);
  });

  it("grille de décembre 2026 : commence le lundi 30 novembre, 5 semaines", () => {
    const weeks = monthGrid(2026, 11, [item("X", 2026, 11, 25)]);
    expect(weeks).toHaveLength(5);
    expect(weeks.every(w => w.length === 7)).toBe(true);
    expect(weeks[0][0].date.getDate()).toBe(30);
    expect(weeks[0][0].inMonth).toBe(false);
    const noel = weeks.flat().find(c => c.inMonth && c.date.getDate() === 25);
    expect(noel.items.map(i => i.title)).toEqual(["X"]);
  });

  it("février qui commence un lundi : 4 semaines", () => {
    expect(monthGrid(2027, 1)).toHaveLength(4);   // 1er février 2027 = lundi
  });

  it("« cette semaine » = aujourd'hui + 6 jours", () => {
    const items = [item("a", 2026, 10, 29), item("b", 2026, 11, 5), item("c", 2026, 11, 6)];
    expect(countThisWeek(items, today)).toBe(2);
  });

  it("séries surveillées : vues, en cours ou en watchlist", () => {
    const lib = [{ tmdbId: 1, watched: true }, { tmdbId: 2 }, { tmdbId: 3, inWatchlist: true }, { tmdbId: 4 }];
    expect(upcomingCandidates(lib, { 4: { S1E1: true } }).map(s => s.tmdbId)).toEqual([1, 3, 4]);
  });

  it("écarte les séries terminées ou annulées, et met en premier celles encore diffusées", () => {
    const lib = [
      { tmdbId: 1, watched: true, rawStatus: "Ended" },
      { tmdbId: 2, watched: true },
      { tmdbId: 3, watched: true, rawStatus: "Canceled" },
      { tmdbId: 4, watched: true, rawStatus: "Returning Series" },
    ];
    expect(upcomingCandidates(lib).map(s => s.tmdbId)).toEqual([4, 2]);
  });

  it("écart en jours, indépendant de l'heure", () => {
    expect(daysBetween(new Date(2026, 10, 29, 23, 0), new Date(2026, 10, 30, 1, 0))).toBe(1);
  });
});
