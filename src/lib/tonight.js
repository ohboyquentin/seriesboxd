// « Que regarder ce soir ? » : propose une série selon le temps dispo, l'envie et l'humeur.
// Rien n'est enregistré : c'est seulement une aide au choix.
import { tmdbViaClaude, adaptShow, GENRE_MAP } from "./tmdb.js";
import { isInProgress, hasCheckedEpisodes } from "./seriesState.js";

export const TIMES = [
  { id: "30", label: "≈ 30 min", minutes: 35 },
  { id: "60", label: "≈ 1 h", minutes: 65 },
  { id: "soir", label: "Toute la soirée", minutes: 180 },
];
export const KINDS = [
  { id: "resume", label: "Reprendre une série" },
  { id: "new", label: "Commencer une nouvelle" },
];
export const MOODS = [
  { id: "rire", label: "😂 Rire", genres: ["Comédie"] },
  { id: "frissons", label: "😱 Frissons", genres: ["Crime", "Thriller", "Mystère", "Horreur"] },
  { id: "evasion", label: "🚀 Évasion", genres: ["Sci-Fi", "Fantaisie", "Action"] },
  { id: "emotion", label: "💔 Émotion", genres: ["Drame", "Romance"] },
];

const genresOf = (s) => (s.genres?.length ? s.genres : [s.genre]).filter(Boolean);
export const matchesMood = (s, moodId) => {
  const mood = MOODS.find(m => m.id === moodId);
  return !mood || genresOf(s).some(g => mood.genres.includes(g));
};

// Durée d'un épisode d'après la fiche TMDB (null si inconnue)
export function runtimeOf(detail) {
  return detail?.episode_run_time?.[0] || detail?.last_episode_to_air?.runtime || detail?.next_episode_to_air?.runtime || null;
}

// Prochain épisode à voir : celui qui suit le dernier épisode coché (saisons spéciales ignorées).
// Ne compte que les épisodes déjà diffusés quand TMDB l'indique.
export function nextEpisode(detail, eps = {}) {
  const last = detail?.last_episode_to_air;
  const order = [];
  (detail?.seasons || [])
    .filter(s => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number)
    .forEach(s => {
      for (let e = 1; e <= (s.episode_count || 0); e++) {
        if (last && (s.season_number > last.season_number || (s.season_number === last.season_number && e > last.episode_number))) return;
        order.push({ season: s.season_number, episode: e });
      }
    });
  let lastSeen = -1;
  order.forEach((x, i) => { if (eps[`S${x.season}E${x.episode}`]) lastSeen = i; });
  const next = order[lastSeen + 1];
  if (!next) return null;
  const leftInSeason = order.slice(lastSeen + 1).filter(x => x.season === next.season).length;
  return { ...next, left: order.length - lastSeen - 1, leftInSeason };
}

const fitsTime = (runtime, timeId) => {
  const t = TIMES.find(x => x.id === timeId);
  return !t || !runtime || runtime <= t.minutes;
};
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;

// Combien d'épisodes tiennent dans le temps choisi
function episodesTonight(runtime, timeId) {
  if (!runtime) return null;
  const minutes = timeId === "30" ? 35 : timeId === "60" ? 65 : 150;
  return Math.max(1, Math.floor(minutes / runtime));
}

// Proposition pour une série en cours (null si rien à voir pour l'instant)
export function resumeSuggestion(s, detail, eps, { timeId, lastSeenAt, now = Date.now() } = {}) {
  const next = nextEpisode(detail, eps);
  if (!next) return null;
  const runtime = runtimeOf(detail);
  if (!fitsTime(runtime, timeId)) return null;
  const code = `S${next.season}E${next.episode}`;
  const n = Math.min(episodesTonight(runtime, timeId) || 1, next.left);
  let reason;
  if (next.left <= 3) reason = `Plus que ${plural(next.left, "épisode")} pour finir la série !`;
  else reason = `Tu reprends à ${code}` + (runtime ? ` · ${n > 1 ? `${n} épisodes` : "1 épisode"} de ${runtime} min ce soir` : "");
  const recent = lastSeenAt && now - lastSeenAt < 14 * 86400000;
  const score = 100 + (next.left <= 3 ? 40 : 0) + (recent ? 30 : 0) + (timeId === "soir" && next.left >= 3 ? 10 : 0);
  return { series: s, kind: "resume", reason, score, code };
}

// Proposition pour une nouvelle série (watchlist ou découverte)
export function newSuggestion(s, detail, { timeId, source }) {
  const runtime = runtimeOf(detail);
  if (!fitsTime(runtime, timeId)) return null;
  const note = detail?.vote_average ? detail.vote_average : 0;
  const parts = [source === "watchlist" ? "Dans ta watchlist" : `★ ${note.toFixed(1).replace(".", ",")}/10 sur TMDB, dans tes genres`];
  if (runtime) parts.push(`épisodes de ${runtime} min`);
  if (detail?.number_of_seasons) parts.push(plural(detail.number_of_seasons, "saison"));
  return { series: s, kind: "new", reason: parts.join(" · "), score: (source === "watchlist" ? 60 : 40) + note };
}

// Genres les plus présents dans tes séries vues (pour les découvertes)
export function favoriteGenres(library = [], n = 3) {
  const count = {};
  library.filter(s => s.watched).forEach(s => genresOf(s).forEach(g => { count[g] = (count[g] || 0) + 1; }));
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, n).map(([g]) => g);
}

// Date du dernier geste sur chaque série (fil d'activité)
const lastSeenMap = (activityLog = []) => {
  const map = {};
  activityLog.forEach(a => { const t = Date.parse(a.ts); if (a.tmdbId && t && !(map[a.tmdbId] > t)) map[a.tmdbId] = t; });
  return map;
};

async function details(list) {
  const out = [];
  for (let i = 0; i < list.length; i += 6) {
    const batch = list.slice(i, i + 6);
    out.push(...await Promise.all(batch.map(s => tmdbViaClaude(`/tv/${s.tmdbId}`).catch(() => null))));
  }
  return out;
}

const GENRE_IDS = Object.fromEntries(Object.entries(GENRE_MAP).map(([id, name]) => [name, id]));

// Toutes les propositions, de la meilleure à la moins bonne (avec un peu de hasard pour varier)
export async function suggestTonight({ library = [], watchedEpisodes = {}, activityLog = [], timeId, kindId, moodId, random = Math.random }) {
  const results = [];
  const jitter = () => random() * 15;
  const inLibrary = new Set(library.map(s => s.tmdbId));

  if (kindId !== "new") {
    const seen = lastSeenMap(activityLog);
    const resume = library.filter(s => isInProgress(s, watchedEpisodes) && matchesMood(s, moodId)).slice(0, 40);
    const det = await details(resume);
    resume.forEach((s, i) => {
      const sug = det[i] && resumeSuggestion(s, det[i], watchedEpisodes[s.tmdbId] || {}, { timeId, lastSeenAt: seen[s.tmdbId] });
      if (sug) results.push({ ...sug, score: sug.score + jitter() });
    });
  }

  if (kindId !== "resume") {
    const wl = library.filter(s => s.inWatchlist && !s.watched && !s.dropped && !hasCheckedEpisodes(s, watchedEpisodes) && matchesMood(s, moodId)).slice(0, 30);
    const det = await details(wl);
    wl.forEach((s, i) => {
      const sug = det[i] && newSuggestion(s, det[i], { timeId, source: "watchlist" });
      if (sug) results.push({ ...sug, score: sug.score + jitter() });
    });
    // Découvertes : séries bien notées dans l'humeur choisie, sinon dans tes genres préférés
    if (results.filter(r => r.kind === "new").length < 3) {
      const mood = MOODS.find(m => m.id === moodId);
      const names = mood ? mood.genres : favoriteGenres(library);
      const ids = names.map(g => GENRE_IDS[g]).filter(Boolean);
      const res = await tmdbViaClaude("/discover/tv", { with_genres: ids.join("|"), sort_by: "vote_average.desc", "vote_count.gte": 500, page: 1 }).catch(() => null);
      const fresh = (res?.results || []).filter(t => !inLibrary.has(t.id)).slice(0, 12);
      const det = await details(fresh.map(t => ({ tmdbId: t.id })));
      fresh.forEach((t, i) => {
        const sug = newSuggestion(adaptShow(det[i] || t), det[i] || t, { timeId, source: "discover" });
        if (sug) results.push({ ...sug, score: sug.score + jitter() });
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
