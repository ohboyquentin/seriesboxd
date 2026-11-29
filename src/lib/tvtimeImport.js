// Import depuis TV Time : lecture de l'export (zip ou CSV), correspondance avec TMDB,
// puis fusion dans la bibliothèque (sans jamais rien supprimer).
//
// Le format exact de l'export TV Time n'est pas documenté publiquement : la lecture est
// volontairement tolérante (plusieurs noms de colonnes possibles, virgule ou point-virgule).
import { tmdbViaClaude, posterUrl, GENRE_MAP, tmdbStatus } from "./tmdb.js";

// ── CSV ──────────────────────────────────────────────────────────────────────
export function parseCSV(text) {
  let src = String(text || "");
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1); // retire l'éventuel marqueur BOM en début de fichier
  const firstLine = src.split(/\r?\n/, 1)[0] || "";
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(v => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(v => v !== "")) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}

// Noms de colonnes possibles pour chaque information
const COLS = {
  tvdbId:  ["tv_show_id", "tvdb_id", "tvdb_show_id", "show_tvdb_id", "series_id", "show_id", "tvshow_id"],
  name:    ["tv_show_name", "show_name", "series_name", "tvshow_name", "show", "series", "title", "name"],
  season:  ["episode_season_number", "season_number", "season", "episode_season"],
  episode: ["episode_number", "episode_num", "number", "episode"],
  date:    ["watched_at", "seen_at", "created_at", "updated_at", "date"],
};
const pick = (row, keys) => { for (const k of keys) if (row[k] !== undefined && row[k] !== "") return row[k]; return ""; };
const toInt = (v) => { const n = parseInt(String(v).replace(/[^\d-]/g, ""), 10); return Number.isFinite(n) ? n : null; };

// Regroupe toutes les lignes reconnues par série : { key, tvdbId, name, episodes:Set, lastDate, followedOnly }
export function collectShows(rowSets) {
  const shows = new Map();
  for (const rows of rowSets) {
    for (const row of rows) {
      const name = pick(row, COLS.name);
      const tvdbId = toInt(pick(row, COLS.tvdbId));
      if (!name && !tvdbId) continue;
      const key = tvdbId ? `tvdb:${tvdbId}` : `name:${name.toLowerCase()}`;
      const cur = shows.get(key) || { key, tvdbId, name, episodes: new Set(), lastDate: null };
      if (!cur.name && name) cur.name = name;
      if (!cur.tvdbId && tvdbId) cur.tvdbId = tvdbId;
      const season = toInt(pick(row, COLS.season));
      const episode = toInt(pick(row, COLS.episode));
      if (season !== null && episode !== null && season > 0 && episode > 0) cur.episodes.add(`S${season}E${episode}`);
      const date = pick(row, COLS.date);
      const d = date ? new Date(date.replace(" ", "T")) : null;
      if (d && !isNaN(d) && (!cur.lastDate || d > cur.lastDate)) cur.lastDate = d;
      shows.set(key, cur);
    }
  }
  // Fusionne une même série vue à la fois avec et sans numéro TVDB (même nom)
  const byName = new Map();
  for (const s of shows.values()) {
    const n = (s.name || "").toLowerCase();
    const other = n && byName.get(n);
    if (other && (!other.tvdbId || !s.tvdbId || other.tvdbId === s.tvdbId)) {
      s.episodes.forEach(e => other.episodes.add(e));
      other.tvdbId = other.tvdbId || s.tvdbId;
      if (s.lastDate && (!other.lastDate || s.lastDate > other.lastDate)) other.lastDate = s.lastDate;
    } else if (n) byName.set(n, s);
    else byName.set(s.key, s);
  }
  return [...byName.values()].map(s => ({ ...s, followedOnly: s.episodes.size === 0 }));
}

// Lit les fichiers choisis (zip ou CSV) → séries trouvées
export async function readTvTimeFiles(files) {
  const texts = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter(f => !f.dir && /\.csv$/i.test(f.name));
      for (const e of entries) texts.push(await e.async("string"));
    } else {
      texts.push(await file.text());
    }
  }
  return collectShows(texts.map(parseCSV));
}

// ── Correspondance TMDB ──────────────────────────────────────────────────────
const normalize = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

// Renvoie { hit, how }, null (introuvable) ou { failed: true } (TMDB injoignable)
async function findOnTmdb(show) {
  let failures = 0;
  const call = (path, params) => tmdbViaClaude(path, params).catch(() => { failures++; return null; });
  if (show.tvdbId) {
    const res = await call(`/find/${show.tvdbId}`, { external_source: "tvdb_id" });
    const hit = res?.tv_results?.[0];
    if (hit) return { hit, how: "tvdb" };
  }
  if (show.name) {
    const res = await call("/search/tv", { query: show.name });
    const results = res?.results || [];
    const exact = results.find(r => normalize(r.name) === normalize(show.name) || normalize(r.original_name) === normalize(show.name));
    const hit = exact || results[0];
    if (hit) return { hit, how: exact ? "titre" : "titre approché" };
  }
  return failures > 0 ? { failed: true } : null;
}

// Associe chaque série à TMDB (par groupes de 6) et décide de son statut une fois importée
export async function matchShows(shows, { onProgress } = {}) {
  const matched = [], unmatched = [];
  let failed = 0;
  const BATCH = 6;
  for (let i = 0; i < shows.length; i += BATCH) {
    const batch = shows.slice(i, i + BATCH);
    const found = await Promise.all(batch.map(findOnTmdb));
    const details = await Promise.all(found.map(f => (f?.hit ? tmdbViaClaude(`/tv/${f.hit.id}`).catch(() => null) : null)));
    batch.forEach((show, j) => {
      const f = found[j];
      if (!f || f.failed) { if (f) failed++; unmatched.push(show); return; }
      const d = details[j] || {};
      const total = (d.seasons || []).filter(s => s.season_number > 0).reduce((n, s) => n + (s.episode_count || 0), 0) || d.number_of_episodes || 0;
      const genres = (d.genres || []).map(g => GENRE_MAP[g.id] || g.name).filter(Boolean);
      matched.push({
        show,
        how: f.how,
        tmdbId: f.hit.id,
        title: d.name || f.hit.name,
        poster: posterUrl(d.poster_path || f.hit.poster_path),
        year: (d.first_air_date || f.hit.first_air_date || "").slice(0, 4) || "—",
        genres,
        genre: genres[0] || "Série",
        episodes: d.number_of_episodes || total || 0,
        seasons: d.number_of_seasons || 0,
        rawStatus: d.status || null,
        status: d.status ? tmdbStatus(d.status) : "—",
        seen: show.episodes.size,
        // Entièrement vue si tous les épisodes (hors spéciaux) sont dans l'export
        complete: total > 0 && show.episodes.size >= total,
      });
    });
    onProgress?.(Math.min(shows.length, i + BATCH), shows.length);
  }
  return { matched, unmatched, failed };
}

// ── Fusion (fonction pure) : ajoute sans jamais rien retirer ─────────────────
export function mergeImport({ library, watchedEpisodes, watchHistory }, matched) {
  const lib = [...library];
  const eps = { ...watchedEpisodes };
  const history = { ...watchHistory };
  let added = 0, updated = 0, episodesAdded = 0;
  for (const m of matched) {
    const idx = lib.findIndex(s => s.tmdbId === m.tmdbId);
    const before = { ...(eps[m.tmdbId] || {}) };
    const merged = { ...before };
    m.show.episodes.forEach(k => { if (!merged[k]) { merged[k] = true; episodesAdded++; } });
    if (Object.keys(merged).length) eps[m.tmdbId] = merged;
    const flags = {
      ...(m.complete ? { watched: true } : {}),
      ...(m.show.followedOnly ? { inWatchlist: true } : {}),
    };
    if (idx === -1) {
      lib.push({ tmdbId: m.tmdbId, title: m.title, poster: m.poster, year: m.year, genre: m.genre, genres: m.genres,
        episodes: m.episodes, seasons: m.seasons, status: m.status, rawStatus: m.rawStatus, ...flags });
      added++;
    } else {
      const cur = lib[idx];
      // On n'enlève rien : une série déjà vue reste vue, une note reste, etc.
      lib[idx] = { ...cur, watched: cur.watched || !!flags.watched, inWatchlist: cur.inWatchlist || (!cur.watched && !!flags.inWatchlist) };
      updated++;
    }
    if (m.complete && !history[m.tmdbId]) {
      history[m.tmdbId] = (m.show.lastDate || new Date()).toISOString().slice(0, 10);
    }
  }
  return { library: lib, watchedEpisodes: eps, watchHistory: history, stats: { added, updated, episodesAdded } };
}
