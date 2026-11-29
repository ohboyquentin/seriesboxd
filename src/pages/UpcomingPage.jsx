import { useState, useEffect, useMemo } from "react";
import { ORANGE, ORANGE_DIM } from "../constants/theme.js";
import { scrollTopOnMount } from "../lib/dom.js";
import { fetchUpcoming, groupByDay, monthGrid, daysBetween } from "../lib/upcoming.js";
import { ListSkeleton } from "../components/Skeleton.jsx";

// ─── À VENIR : calendrier des sorties ─────────────────────────────────────────
// Vue « Jour par jour » (liste groupée) ou « Mois » (grille), prochain épisode de chaque série suivie.

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

function EpisodeRow({ item, onOpen }) {
  return (
    <div onClick={() => onOpen?.(item.series)} style={{ display: "flex", gap: 14, padding: "12px 0", borderBottom: "1px solid #111", alignItems: "center", cursor: onOpen ? "pointer" : "default" }}>
      <div style={{ width: 46, height: 69, borderRadius: 8, overflow: "hidden", background: "#1a1a1a", flexShrink: 0 }}>
        {item.poster && <img src={item.poster} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: "#fff", fontWeight: 600, fontSize: 14, fontFamily: "'Playfair Display',Georgia,serif", lineHeight: 1.3 }}>{item.title}</div>
        <div style={{ color: "#939393", fontSize: 12, marginTop: 4 }}>
          <span style={{ color: ORANGE, fontWeight: 600 }}>{item.episodeNumber}</span>
          {item.episodeName && <span> · {item.episodeName}</span>}
        </div>
      </div>
    </div>
  );
}

export function UpcomingPage({ library, watchedEpisodes = {}, onOpen }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("days");               // "days" | "month"
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchUpcoming(library, watchedEpisodes)
      .then(res => { if (!cancelled) setItems(res); })
      .catch(e => console.warn("À venir :", e.message))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // Volontaire : on n'interroge TMDB à nouveau que si le nombre de séries change (cache de 30 min en plus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library.length]);

  const groups = useMemo(() => groupByDay(items, today), [items, today]);
  const weeks = useMemo(() => monthGrid(cursor.y, cursor.m, items), [cursor, items]);
  const moveMonth = (delta) => { setSelectedDay(null); setCursor(c => { const d = new Date(c.y, c.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; }); };
  const selectedItems = selectedDay ? (weeks.flat().find(c => c.date.getTime() === selectedDay)?.items || []) : [];

  const tabBtn = (id, label) => (
    <button onClick={() => setView(id)} style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600,
      background: view === id ? "#1e1e1e" : "transparent", color: view === id ? "#fff" : "#939393" }}>{label}</button>
  );

  return (
    <div ref={scrollTopOnMount} style={{ position: "fixed", inset: 0, background: "#080808", zIndex: 900, overflowY: "auto", paddingBottom: 100, maxWidth: 440, margin: "0 auto" }}>
      <div style={{ padding: "52px 20px 16px" }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif" }}>À venir</div>
        <div style={{ fontSize: 12, color: "#939393", marginTop: 2 }}>Prochain épisode de chacune de tes séries</div>
        <div style={{ display: "flex", background: "#111", borderRadius: 12, padding: 4, marginTop: 16 }}>
          {tabBtn("days", "Jour par jour")}
          {tabBtn("month", "Mois")}
        </div>
      </div>

      {loading ? (
        <div>
          <div style={{ textAlign: "center", color: "#888888", fontSize: 12, margin: "4px 0 6px" }}>Recherche des prochains épisodes…</div>
          <ListSkeleton rows={5} />
        </div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: "center", padding: "70px 20px" }}>
          <div style={{ fontSize: 36, marginBottom: 16, opacity: .4 }}>📅</div>
          <div style={{ color: "#9e9e9e", fontSize: 14 }}>Aucun épisode à venir</div>
          <div style={{ color: "#888888", fontSize: 12, marginTop: 8 }}>Les séries que tu suis n'ont pas d'épisode prévu prochainement</div>
        </div>
      ) : view === "days" ? (
        <div style={{ padding: "0 20px" }}>
          {groups.map(g => (
            <div key={g.date.getTime()} style={{ marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "8px 0", borderBottom: "1px solid #1a1a1a" }}>
                <span style={{ color: daysBetween(today, g.date) <= 1 ? ORANGE : "#fff", fontWeight: 700, fontSize: 15 }}>{g.label}</span>
                <span style={{ color: "#888888", fontSize: 12 }}>{g.items.length} épisode{g.items.length > 1 ? "s" : ""}</span>
              </div>
              {g.items.map(it => <EpisodeRow key={it.tmdbId} item={it} onOpen={onOpen} />)}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ padding: "0 16px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <button onClick={() => moveMonth(-1)} aria-label="Mois précédent" style={{ background: "none", border: "none", color: "#ccc", fontSize: 22, cursor: "pointer", padding: "4px 10px" }}>‹</button>
            <div style={{ color: "#fff", fontWeight: 700, fontSize: 16 }}>{MONTHS[cursor.m]} {cursor.y}</div>
            <button onClick={() => moveMonth(1)} aria-label="Mois suivant" style={{ background: "none", border: "none", color: "#ccc", fontSize: 22, cursor: "pointer", padding: "4px 10px" }}>›</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 6 }}>
            {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <div key={i} style={{ textAlign: "center", color: "#888888", fontSize: 11 }}>{d}</div>)}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
              {week.map(cell => {
                const isToday = daysBetween(today, cell.date) === 0;
                const selected = selectedDay === cell.date.getTime();
                const has = cell.items.length > 0;
                return (
                  <div key={cell.date.getTime()} onClick={() => has && setSelectedDay(selected ? null : cell.date.getTime())}
                    style={{ aspectRatio: "1", borderRadius: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3,
                      cursor: has ? "pointer" : "default", opacity: cell.inMonth ? 1 : .35,
                      background: selected ? ORANGE_DIM : has ? "#141414" : "transparent",
                      border: `1px solid ${selected ? ORANGE : isToday ? "#808080" : "transparent"}` }}>
                    <span style={{ color: has ? "#fff" : "#888888", fontSize: 13, fontWeight: has || isToday ? 700 : 400 }}>{cell.date.getDate()}</span>
                    {has && <span style={{ minWidth: 16, height: 16, padding: "0 4px", borderRadius: 8, background: ORANGE, color: "#000", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{cell.items.length}</span>}
                  </div>
                );
              })}
            </div>
          ))}
          <div style={{ marginTop: 14 }}>
            {selectedDay
              ? selectedItems.map(it => <EpisodeRow key={it.tmdbId} item={it} onOpen={onOpen} />)
              : <div style={{ textAlign: "center", color: "#888888", fontSize: 12, padding: "8px 0" }}>Touche un jour marqué pour voir ses épisodes</div>}
          </div>
        </div>
      )}
    </div>
  );
}
