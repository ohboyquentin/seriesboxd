// Calendrier des sorties : prochain épisode de chaque série suivie (TMDB « next_episode_to_air »).
import { tmdbViaClaude } from "./tmdb.js";
import { isInProgress } from "./seriesState.js";

export const MAX_SERIES = 100;  // nombre de séries interrogées au maximum
const BATCH = 6;                // requêtes TMDB en parallèle
const CACHE_MS = 30 * 60 * 1000;

const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

// « 2026-12-03 » → date locale à minuit (évite le décalage d'un jour selon le fuseau horaire)
export function parseAirDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / 86400000);

// Séries à surveiller : vues, en cours (au moins un épisode coché) ou en watchlist — jamais les abandonnées.
// Les séries connues comme terminées ou annulées sont écartées (plus jamais d'épisode),
// et celles encore diffusées passent en premier.
const ENDED = new Set(["Ended", "Canceled"]);
const AIRING = new Set(["Returning Series", "In Production", "Planned"]);
export function upcomingCandidates(library = [], watchedEpisodes = {}) {
  return library
    .filter(s => !s.dropped && (s.watched || isInProgress(s, watchedEpisodes) || s.inWatchlist) && !ENDED.has(s.rawStatus))
    .sort((a, b) => Number(AIRING.has(b.rawStatus)) - Number(AIRING.has(a.rawStatus)))
    .slice(0, MAX_SERIES);
}

// Libellé d'un jour : Aujourd'hui, Demain, puis « Mercredi 3 déc. »
export function dayLabel(date, today = new Date()) {
  const diff = daysBetween(today, date);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  const year = date.getFullYear() !== today.getFullYear() ? ` ${date.getFullYear()}` : "";
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}${year}`;
}

// Regroupe les sorties par jour, dans l'ordre chronologique
export function groupByDay(items, today = new Date()) {
  const groups = new Map();
  [...items].sort((a, b) => a.airDate - b.airDate || a.title.localeCompare(b.title)).forEach(it => {
    const k = dayKey(it.airDate);
    if (!groups.has(k)) groups.set(k, { date: startOfDay(it.airDate), label: dayLabel(it.airDate, today), items: [] });
    groups.get(k).items.push(it);
  });
  return [...groups.values()];
}

// Grille d'un mois (semaines du lundi au dimanche) ; chaque case : { date, inMonth, items }
export function monthGrid(year, month, items = []) {
  const byDay = new Map();
  items.forEach(it => {
    const k = dayKey(it.airDate);
    byDay.set(k, [...(byDay.get(k) || []), it]);
  });
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;            // lundi = 0
  const start = new Date(year, month, 1 - offset);
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      week.push({ date, inMonth: date.getMonth() === month, items: byDay.get(dayKey(date)) || [] });
    }
    if (w >= 4 && week.every(c => !c.inMonth)) break;  // pas de semaine vide en fin de mois
    weeks.push(week);
  }
  return weeks;
}

// Nombre d'épisodes qui sortent dans les 7 prochains jours (aujourd'hui compris)
export function countThisWeek(items, today = new Date()) {
  return items.filter(it => { const d = daysBetween(today, it.airDate); return d >= 0 && d < 7; }).length;
}

// ── Chargement (en parallèle, par groupes de 6, avec cache de 30 min) ──────────
let _cache = { key: "", at: 0, items: null, pending: null };

export async function fetchUpcoming(library, watchedEpisodes, { force = false } = {}) {
  const candidates = upcomingCandidates(library, watchedEpisodes);
  const key = candidates.map(s => s.tmdbId).join(",");
  if (!force && _cache.key === key) {
    if (_cache.items && Date.now() - _cache.at < CACHE_MS) return _cache.items;
    if (_cache.pending) return _cache.pending;
  }
  const today = startOfDay(new Date());
  const load = async () => {
    const results = [];
    for (let i = 0; i < candidates.length; i += BATCH) {
      const batch = candidates.slice(i, i + BATCH);
      const details = await Promise.all(batch.map(s => tmdbViaClaude(`/tv/${s.tmdbId}`).catch(() => null)));
      details.forEach((detail, j) => {
        const next = detail?.next_episode_to_air;
        const airDate = parseAirDate(next?.air_date);
        if (!airDate || airDate < today) return;
        const s = batch[j];
        results.push({
          tmdbId: s.tmdbId,
          title: s.title,
          poster: s.poster,
          series: s,
          season: next.season_number,
          episode: next.episode_number,
          episodeNumber: `S${String(next.season_number).padStart(2, "0")}E${String(next.episode_number).padStart(2, "0")}`,
          episodeName: next.name || "",
          airDate,
          daysLeft: daysBetween(today, airDate),
        });
      });
    }
    results.sort((a, b) => a.airDate - b.airDate);
    return results;
  };
  const pending = load();
  _cache = { key, at: 0, items: null, pending };
  const items = await pending;
  _cache = { key, at: Date.now(), items, pending: null };
  return items;
}
