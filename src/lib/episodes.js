// Outils sur les épisodes cochés. Clé d'un épisode : "S{saison}E{épisode}"
export const epKey = (seasonN, epN) => `S${seasonN}E${epN}`;

// Épisodes AVANT (seasonN, epN) qui ne sont pas encore cochés, dans l'ordre de diffusion.
// Les épisodes spéciaux (saison 0) sont ignorés.
// seasons : [{ n, episodes: [{ ep }] }] ; watched : { "S1E1": true, … }
export function previousUncheckedKeys(seasons, watched, seasonN, epN) {
  const keys = [];
  [...seasons]
    .filter(s => s.n > 0 && s.n <= seasonN)
    .sort((a, b) => a.n - b.n)
    .forEach(s => {
      (s.episodes || []).forEach(e => {
        const before = s.n < seasonN || e.ep < epN;
        if (before && !watched[epKey(s.n, e.ep)]) keys.push(epKey(s.n, e.ep));
      });
    });
  return keys;
}
