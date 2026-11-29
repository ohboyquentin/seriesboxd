import { describe, it, expect } from "vitest";
import { previousUncheckedKeys, epKey } from "./episodes.js";

const seasons = [
  { n: 0, episodes: [{ ep: 1 }] },                      // épisode spécial : ignoré
  { n: 1, episodes: [{ ep: 1 }, { ep: 2 }, { ep: 3 }] },
  { n: 2, episodes: [{ ep: 1 }, { ep: 2 }, { ep: 3 }] },
];

describe("« J'ai vu jusqu'ici »", () => {
  it("rien de coché : propose tous les épisodes précédents, dans l'ordre", () => {
    expect(previousUncheckedKeys(seasons, {}, 2, 2)).toEqual(["S1E1", "S1E2", "S1E3", "S2E1"]);
  });
  it("ignore ceux déjà cochés", () => {
    expect(previousUncheckedKeys(seasons, { S1E1: true, S1E3: true }, 2, 2)).toEqual(["S1E2", "S2E1"]);
  });
  it("premier épisode de la série : rien à proposer", () => {
    expect(previousUncheckedKeys(seasons, {}, 1, 1)).toEqual([]);
  });
  it("ignore les épisodes spéciaux (saison 0) et ceux d'après", () => {
    const keys = previousUncheckedKeys(seasons, {}, 1, 3);
    expect(keys).toEqual(["S1E1", "S1E2"]);
    expect(keys).not.toContain("S0E1");
  });
  it("saisons dans le désordre : résultat quand même dans l'ordre", () => {
    expect(previousUncheckedKeys([seasons[2], seasons[1]], {}, 2, 1)).toEqual(["S1E1", "S1E2", "S1E3"]);
  });
  it("format des clés", () => expect(epKey(3, 12)).toBe("S3E12"));
});
