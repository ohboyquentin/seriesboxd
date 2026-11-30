// Préparation hors-ligne : quand on est en ligne, on charge (une fois par jour) les fiches et les
// listes d'épisodes des séries en cours. Le service worker garde ces réponses : on peut ensuite
// ouvrir la fiche et cocher l'épisode suivant sans réseau.
import { tmdbViaClaude } from "./tmdb.js";
import { isInProgress } from "./seriesState.js";

const MAX_SERIES = 25;
const BATCH = 3;
const dayKey = (uid) => `sbx_offline_prefetch_${uid}`;

// Saisons à garder pour une série : celle du dernier épisode coché et la suivante
export function seasonsToKeep(eps = {}) {
  const seasons = Object.keys(eps).filter(k => eps[k]).map(k => Number(/^S(\d+)E/.exec(k)?.[1])).filter(Boolean);
  const current = seasons.length ? Math.max(...seasons) : 1;
  return [current, current + 1];
}

// Requêtes TMDB à préparer (les mêmes que celles de la fiche série)
export function offlineRequests(library = [], watchedEpisodes = {}) {
  return library
    .filter(s => isInProgress(s, watchedEpisodes))
    .slice(0, MAX_SERIES)
    .flatMap(s => {
      const id = s.tmdbId;
      const seasons = seasonsToKeep(watchedEpisodes[id]).filter(n => !s.seasons || n <= s.seasons);
      return [`/tv/${id}`, `/tv/${id}/credits`, `/tv/${id}/watch/providers`, ...seasons.map(n => `/tv/${id}/season/${n}`)];
    });
}

export async function prefetchForOffline(library, watchedEpisodes, uid, { now = new Date() } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
  const today = now.toISOString().slice(0, 10);
  try { if (localStorage.getItem(dayKey(uid)) === today) return 0; } catch { /* stockage indisponible */ }
  const paths = offlineRequests(library, watchedEpisodes);
  if (paths.length === 0) return 0;   // rien à préparer (ou données pas encore chargées) : on réessaiera
  for (let i = 0; i < paths.length; i += BATCH) {
    await Promise.all(paths.slice(i, i + BATCH).map(p => tmdbViaClaude(p).catch(() => null)));
  }
  try { localStorage.setItem(dayKey(uid), today); } catch { /* stockage indisponible */ }
  return paths.length;
}
