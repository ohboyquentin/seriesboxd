// Récap annuel « Ton année en séries » : calcul pur à partir des données du compte.
//
// Limite connue : l'app ne garde pas la date de chaque épisode coché quand on coche une
// série ou une saison entière d'un coup. On compte donc, pour l'année :
//   - les épisodes cochés un par un (journal d'activité),
//   - les séries marquées « vues » cette année, avec tous leurs épisodes cochés.
import { activitySeries } from "./activity.js";

export const AVERAGE_EPISODE_MIN = 42;
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const inYear = (date, year) => date instanceof Date && !isNaN(date) && date.getFullYear() === year;
const countChecked = (eps = {}) => Object.values(eps || {}).filter(v => v === true).length;
const genresOf = (s) => (s?.genres?.length ? s.genres : (s?.genre && s.genre !== "Série" ? [s.genre] : []));

// Une activité « épisode » isolé (pas « fini la saison », qui ne correspond à aucun épisode précis)
function isSingleEpisode(a) {
  if (a.act) return a.act === "episode";
  return a.type === "episode" && !/^Tu as fini la saison/.test(a.label || "");
}

export function computeYearRecap({ year, library = [], watchedEpisodes = {}, activityLog = [], watchHistory = {}, reviews = [] }) {
  // ── Épisodes de l'année, par série et par mois ─────────────────────────────
  const perSeries = new Map();          // tmdbId -> { series, episodes, minutes, lastDate }
  const perMonth = Array(12).fill(0);
  const bump = (series, n, minutes, date) => {
    if (!series || n <= 0) return;
    const cur = perSeries.get(series.tmdbId) || { series, episodes: 0, minutes: 0, lastDate: null };
    cur.episodes += n;
    cur.minutes += minutes;
    if (!cur.lastDate || date > cur.lastDate) cur.lastDate = date;
    perSeries.set(series.tmdbId, cur);
    perMonth[date.getMonth()] += n;
  };

  // 1. Épisodes cochés un par un
  for (const a of activityLog) {
    if (!isSingleEpisode(a)) continue;
    const date = new Date(a.ts || 0);
    if (!inYear(date, year)) continue;
    bump(activitySeries(a, library), 1, a.durationMin || AVERAGE_EPISODE_MIN, date);
  }

  // 2. Séries marquées « vues » cette année : on complète avec leurs autres épisodes cochés
  const finished = [];
  for (const s of library) {
    if (!s.watched) continue;
    const date = new Date(watchHistory[s.tmdbId] || 0);
    if (!inYear(date, year)) continue;
    finished.push({ ...s, finishedOn: watchHistory[s.tmdbId] });
    const already = perSeries.get(s.tmdbId)?.episodes || 0;
    const extra = Math.max(0, countChecked(watchedEpisodes[s.tmdbId]) - already);
    bump(s, extra, extra * AVERAGE_EPISODE_MIN, date);
  }
  finished.sort((a, b) => String(a.finishedOn).localeCompare(String(b.finishedOn)));

  const seriesList = [...perSeries.values()];
  const episodes = seriesList.reduce((n, x) => n + x.episodes, 0);
  const minutes = seriesList.reduce((n, x) => n + x.minutes, 0);

  // ── Genres (pondérés par le nombre d'épisodes) ─────────────────────────────
  const genreCount = {};
  seriesList.forEach(x => genresOf(x.series).forEach(g => { genreCount[g] = (genreCount[g] || 0) + x.episodes; }));
  const genreTotal = Object.values(genreCount).reduce((a, b) => a + b, 0);
  const topGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([genre, count]) => ({ genre, episodes: count, share: genreTotal ? Math.round((count / genreTotal) * 100) : 0 }));

  // ── Série de l'année : la plus regardée, puis la mieux notée ───────────────
  const seriesOfYear = [...seriesList].sort((a, b) =>
    b.episodes - a.episodes || (b.series.userRating || 0) - (a.series.userRating || 0))[0] || null;

  // ── Mois le plus actif ────────────────────────────────────────────────────
  const maxMonth = Math.max(...perMonth);
  const busiestMonth = maxMonth > 0 ? { index: perMonth.indexOf(maxMonth), name: MONTHS[perMonth.indexOf(maxMonth)], episodes: maxMonth } : null;

  // ── Notes et critiques de l'année ─────────────────────────────────────────
  const ratings = activityLog.filter(a => (a.act === "rate" || a.type === "rate") && inYear(new Date(a.ts || 0), year)).length;
  const yearReviews = reviews.filter(r => inYear(new Date(r.createdAt || 0), year));
  const likesReceived = yearReviews.reduce((n, r) => n + (r.likes || 0), 0);
  const topRated = finished.filter(s => s.userRating).sort((a, b) => b.userRating - a.userRating).slice(0, 3);

  return {
    year,
    episodes,
    minutes,
    hours: Math.round(minutes / 60),
    days: Math.round((minutes / 60 / 24) * 10) / 10,
    seriesCount: seriesList.length,
    finished,
    topGenres,
    seriesOfYear: seriesOfYear ? { ...seriesOfYear.series, episodesThisYear: seriesOfYear.episodes } : null,
    perMonth,
    busiestMonth,
    ratings,
    reviews: yearReviews.length,
    likesReceived,
    topRated,
    hasData: episodes > 0 || finished.length > 0,
  };
}

// Le récap de l'année est dévoilé le 30 décembre
const REVEAL_DAY = 30;
export const FIRST_RECAP_YEAR = 2026;  // premier récap de SeriesBoxd
const isRevealed = (date) => date.getMonth() === 11 && date.getDate() >= REVEAL_DAY;

// Année du récap disponible : l'année en cours à partir du 30 décembre, sinon la précédente
export function recapYearFor(date = new Date()) {
  return isRevealed(date) ? date.getFullYear() : date.getFullYear() - 1;
}

// Un récap est-il disponible (entrée « Mon année en séries » du Profil) ?
export function isRecapAvailable(date = new Date()) {
  return recapYearFor(date) >= FIRST_RECAP_YEAR;
}

// Période où la bannière s'affiche sur l'Accueil : du 30 décembre au 15 janvier
export function isRecapSeason(date = new Date()) {
  return isRevealed(date) || (date.getMonth() === 0 && date.getDate() <= 15);
}
