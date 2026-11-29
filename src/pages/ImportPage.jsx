import { useState } from "react";
import { ORANGE, ORANGE_DIM } from "../constants/theme.js";
import { scrollTopOnMount } from "../lib/dom.js";
import { readTvTimeFiles, matchShows } from "../lib/tvtimeImport.js";

// ─── IMPORT DEPUIS TV TIME ───────────────────────────────────────────────────
// 1. choisir l'export (zip ou CSV) → 2. analyse → 3. aperçu → 4. import (sans rien supprimer)

const fmt = (n) => new Intl.NumberFormat("fr-FR").format(n);
const card = { background: "#111", border: "1px solid #1e1e1e", borderRadius: 14, padding: 16 };

function Badge({ children, color = "#939393" }) {
  return <span style={{ fontSize: 10, fontWeight: 700, color, border: `1px solid ${color}55`, borderRadius: 6, padding: "2px 6px", whiteSpace: "nowrap" }}>{children}</span>;
}

export function ImportPage({ onImport, onClose }) {
  const [step, setStep] = useState("choose");     // choose | analyzing | preview | done
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState(null);     // { matched, unmatched }
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [showUnmatched, setShowUnmatched] = useState(false);

  const onFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    setError("");
    setStep("analyzing");
    try {
      const shows = await readTvTimeFiles(files);
      if (shows.length === 0) {
        setError("Aucune série trouvée dans ce fichier. Vérifie qu'il s'agit bien de l'export TV Time (fichier .zip ou .csv).");
        setStep("choose");
        return;
      }
      setProgress({ done: 0, total: shows.length });
      const res = await matchShows(shows, { onProgress: (done, total) => setProgress({ done, total }) });
      if (res.matched.length === 0 && res.failed > 0) {
        setError("Impossible de joindre la base de séries pour le moment. Vérifie ta connexion internet et réessaie.");
        setStep("choose");
        return;
      }
      setResult(res);
      setStep("preview");
    } catch (err) {
      console.error("Import TV Time :", err);
      setError("Impossible de lire ce fichier. Essaie avec le .zip d'origine ou avec les fichiers .csv qu'il contient.");
      setStep("choose");
    }
  };

  const doImport = () => {
    setStats(onImport(result.matched));
    setStep("done");
  };

  const matched = result?.matched || [];
  const complete = matched.filter(m => m.complete).length;
  const followed = matched.filter(m => m.show.followedOnly).length;
  const inProgress = matched.length - complete - followed;
  const totalEpisodes = matched.reduce((n, m) => n + m.seen, 0);

  return (
    <div ref={scrollTopOnMount} style={{ position: "fixed", inset: 0, zIndex: 1001, background: "#080808", overflowY: "auto", maxWidth: 440, margin: "0 auto", paddingBottom: 100, fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      <div style={{ position: "sticky", top: 0, background: "#080808", padding: "52px 20px 16px", display: "flex", alignItems: "center", gap: 14, borderBottom: "1px solid #111", zIndex: 1 }}>
        <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", color: "#888", fontSize: 22, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif" }}>Importer depuis TV Time</div>
      </div>

      <div style={{ padding: 20 }}>
        {step === "choose" && (
          <>
            <div style={{ ...card, color: "#c8c8c8", fontSize: 14, lineHeight: 1.6 }}>
              <div style={{ color: "#fff", fontWeight: 700, marginBottom: 8 }}>Comment faire ?</div>
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                <li>Demande à TV Time l'<b>export de tes données</b> (dans les réglages de confidentialité de TV Time, ou auprès de leur support).</li>
                <li>Tu reçois un fichier <b>.zip</b> : choisis-le ci-dessous (ou les fichiers <b>.csv</b> qu'il contient).</li>
                <li>Vérifie l'aperçu, puis importe.</li>
              </ol>
              <div style={{ marginTop: 10, fontSize: 12, color: "#939393" }}>
                L'import <b>ajoute</b> tes séries et épisodes vus : il ne supprime et ne modifie jamais ce que tu as déjà dans SeriesBoxd.
              </div>
            </div>
            {error && <div style={{ color: "#f87171", fontSize: 13, background: "rgba(248,113,113,.1)", padding: "10px 14px", borderRadius: 10, marginTop: 14 }}>{error}</div>}
            <label style={{ display: "block", marginTop: 18, padding: 16, borderRadius: 14, background: ORANGE, color: "#000", fontWeight: 700, fontSize: 15, textAlign: "center", cursor: "pointer" }}>
              📂 Choisir le fichier TV Time
              <input type="file" accept=".zip,.csv,text/csv,application/zip" multiple onChange={onFiles} style={{ display: "none" }} />
            </label>
          </>
        )}

        {step === "analyzing" && (
          <div style={{ ...card, textAlign: "center", padding: "36px 20px" }}>
            <div style={{ fontSize: 30, marginBottom: 12 }}>🔎</div>
            <div style={{ color: "#fff", fontWeight: 600 }}>Recherche de tes séries…</div>
            {progress.total > 0 && (
              <>
                <div style={{ color: "#939393", fontSize: 13, marginTop: 6 }}>{progress.done} / {progress.total}</div>
                <div style={{ height: 6, borderRadius: 3, background: "#1e1e1e", marginTop: 14, overflow: "hidden" }}>
                  <div style={{ width: `${(progress.done / progress.total) * 100}%`, height: "100%", background: ORANGE, transition: "width .3s" }} />
                </div>
              </>
            )}
          </div>
        )}

        {step === "preview" && result && (
          <>
            <div style={{ ...card }}>
              <div style={{ color: "#fff", fontSize: 18, fontWeight: 700 }}>{fmt(matched.length)} série{matched.length > 1 ? "s" : ""} trouvée{matched.length > 1 ? "s" : ""}</div>
              <div style={{ color: "#c8c8c8", fontSize: 13, marginTop: 6, lineHeight: 1.6 }}>
                {fmt(totalEpisodes)} épisodes vus · {complete} terminée{complete > 1 ? "s" : ""} · {inProgress} en cours · {followed} à voir (watchlist)
                {result.unmatched.length > 0 && <><br /><span style={{ color: "#e0a050" }}>{result.unmatched.length} série{result.unmatched.length > 1 ? "s" : ""} non reconnue{result.unmatched.length > 1 ? "s" : ""}</span></>}
              </div>
            </div>
            <button onClick={doImport} disabled={matched.length === 0}
              style={{ width: "100%", marginTop: 14, padding: 16, borderRadius: 14, border: "none", background: matched.length ? ORANGE : "#222", color: matched.length ? "#000" : "#808080", fontWeight: 700, fontSize: 15, cursor: matched.length ? "pointer" : "default" }}>
              Importer {fmt(matched.length)} série{matched.length > 1 ? "s" : ""}
            </button>

            <div style={{ marginTop: 20 }}>
              {matched.map(m => (
                <div key={m.tmdbId} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: "1px solid #111" }}>
                  <div style={{ width: 40, height: 60, borderRadius: 6, overflow: "hidden", background: "#1a1a1a", flexShrink: 0 }}>
                    {m.poster && <img src={m.poster} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{m.title}</div>
                    <div style={{ color: "#939393", fontSize: 12, marginTop: 3 }}>
                      {m.show.followedOnly ? "Suivie, aucun épisode vu" : `${fmt(m.seen)} épisode${m.seen > 1 ? "s" : ""} vu${m.seen > 1 ? "s" : ""}`}
                      {m.show.name && m.show.name !== m.title ? ` · « ${m.show.name} » dans TV Time` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                    {m.complete ? <Badge color={ORANGE}>Vue</Badge> : m.show.followedOnly ? <Badge>Watchlist</Badge> : <Badge color="#7fb3ff">En cours</Badge>}
                    {m.how === "titre approché" && <Badge color="#e0a050">À vérifier</Badge>}
                  </div>
                </div>
              ))}
            </div>

            {result.unmatched.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <button onClick={() => setShowUnmatched(v => !v)} style={{ background: "none", border: "none", color: "#e0a050", fontSize: 13, cursor: "pointer", padding: 0 }}>
                  {showUnmatched ? "▾" : "▸"} Séries non reconnues ({result.unmatched.length})
                </button>
                {showUnmatched && (
                  <div style={{ marginTop: 8, color: "#939393", fontSize: 13, lineHeight: 1.7 }}>
                    {result.unmatched.map(s => <div key={s.key}>{s.name || `TVDB ${s.tvdbId}`}</div>)}
                    <div style={{ fontSize: 12, marginTop: 6 }}>Tu pourras les ajouter à la main depuis la recherche.</div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {step === "done" && stats && (
          <div style={{ ...card, textAlign: "center", padding: "32px 20px", background: ORANGE_DIM, borderColor: "rgba(236,166,238,.35)" }}>
            <div style={{ fontSize: 34, marginBottom: 10 }}>🎉</div>
            <div style={{ color: "#fff", fontSize: 18, fontWeight: 700 }}>Import terminé</div>
            <div style={{ color: "#d6d6d6", fontSize: 14, marginTop: 10, lineHeight: 1.6 }}>
              {fmt(stats.added)} série{stats.added > 1 ? "s" : ""} ajoutée{stats.added > 1 ? "s" : ""}<br />
              {fmt(stats.updated)} déjà présente{stats.updated > 1 ? "s" : ""} (complétée{stats.updated > 1 ? "s" : ""})<br />
              {fmt(stats.episodesAdded)} épisode{stats.episodesAdded > 1 ? "s" : ""} coché{stats.episodesAdded > 1 ? "s" : ""}
            </div>
            <button onClick={onClose} style={{ marginTop: 20, padding: "12px 28px", borderRadius: 12, border: "none", background: ORANGE, color: "#000", fontWeight: 700, cursor: "pointer" }}>Terminé</button>
          </div>
        )}
      </div>
    </div>
  );
}
