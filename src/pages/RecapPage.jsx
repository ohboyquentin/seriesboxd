import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ORANGE } from "../constants/theme.js";
import { computeYearRecap } from "../lib/recap.js";
import { drawRecapCard, shareRecapCard } from "../lib/recapCard.js";

// ─── RÉCAP ANNUEL « Ton année en séries » ──────────────────────────────────────
// Écrans plein écran façon stories : toucher à droite = suivant, à gauche = précédent.

const fmt = (n) => new Intl.NumberFormat("fr-FR").format(n);
const BG = [
  "linear-gradient(160deg, #3b0d4a 0%, #0c0610 70%)",
  "linear-gradient(160deg, #0d2a4a 0%, #070b10 70%)",
  "linear-gradient(160deg, #4a2a0d 0%, #100b07 70%)",
  "linear-gradient(160deg, #0d4a35 0%, #07100c 70%)",
  "linear-gradient(160deg, #4a0d24 0%, #10070a 70%)",
  "linear-gradient(160deg, #2a2a4a 0%, #08080f 70%)",
];

const Big = ({ children, style }) => <div style={{ fontSize: 56, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif", lineHeight: 1.05, ...style }}>{children}</div>;
const Label = ({ children }) => <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: ORANGE, marginBottom: 14 }}>{children}</div>;
const Text = ({ children, style }) => <div style={{ fontSize: 18, color: "#d6d6d6", lineHeight: 1.5, ...style }}>{children}</div>;
const Poster = ({ s, w = 90 }) => (
  <div style={{ width: w, aspectRatio: "2/3", borderRadius: 10, overflow: "hidden", background: "#1c1c1c", flexShrink: 0, boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
    {s?.poster && <img src={s.poster} alt={s.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
  </div>
);

function buildSlides(r, userName) {
  if (!r.hasData) {
    return [{ key: "vide", content: (
      <>
        <Label>Ton année {r.year}</Label>
        <Big>Pas encore assez de séries cette année</Big>
        <Text style={{ marginTop: 20 }}>Coche tes épisodes et termine quelques séries : ton récap {r.year} se remplira tout seul.</Text>
      </>
    ) }];
  }
  const slides = [];
  slides.push({ key: "intro", content: (
    <>
      <Label>SeriesBoxd</Label>
      <Big>{userName ? `${userName}, voici` : "Voici"} ton année {r.year} en séries</Big>
      <Text style={{ marginTop: 24, fontSize: 14, color: "#9e9e9e" }}>
        Calculé à partir des épisodes cochés un par un et des séries terminées cette année.
      </Text>
    </>
  ) });
  slides.push({ key: "temps", content: (
    <>
      <Label>Ton temps devant l'écran</Label>
      <Big>{fmt(r.episodes)} épisodes</Big>
      <Text style={{ marginTop: 16 }}>soit environ <b style={{ color: "#fff" }}>{fmt(r.hours)} heures</b>{r.days >= 1 ? <> — {String(r.days).replace(".", ",")} jours entiers</> : null}, sur {fmt(r.seriesCount)} série{r.seriesCount > 1 ? "s" : ""}.</Text>
    </>
  ) });
  if (r.finished.length) slides.push({ key: "finies", content: (
    <>
      <Label>Séries terminées</Label>
      <Big>{r.finished.length} série{r.finished.length > 1 ? "s" : ""} terminée{r.finished.length > 1 ? "s" : ""}</Big>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24 }}>
        {r.finished.slice(-9).reverse().map(s => <Poster key={s.tmdbId} s={s} w={86} />)}
      </div>
      {r.finished.length > 9 && <Text style={{ marginTop: 14, fontSize: 15 }}>… et {r.finished.length - 9} autre{r.finished.length - 9 > 1 ? "s" : ""}</Text>}
    </>
  ) });
  if (r.topGenres.length) slides.push({ key: "genres", content: (
    <>
      <Label>Ton genre préféré</Label>
      <Big>{r.topGenres[0].genre}</Big>
      <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 14 }}>
        {r.topGenres.map((g, i) => (
          <div key={g.genre}>
            <div style={{ display: "flex", justifyContent: "space-between", color: "#e5e5e5", fontSize: 15, marginBottom: 6 }}>
              <span>{i + 1}. {g.genre}</span><span>{g.share} %</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,.1)" }}>
              <div style={{ width: `${g.share}%`, height: "100%", borderRadius: 4, background: ORANGE }} />
            </div>
          </div>
        ))}
      </div>
    </>
  ) });
  if (r.seriesOfYear) slides.push({ key: "serie", content: (
    <>
      <Label>Ta série de l'année</Label>
      <div style={{ display: "flex", gap: 18, alignItems: "flex-end" }}>
        <Poster s={r.seriesOfYear} w={140} />
        <div>
          <div style={{ fontSize: 30, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif", lineHeight: 1.15 }}>{r.seriesOfYear.title}</div>
          <Text style={{ marginTop: 8, fontSize: 15 }}>{fmt(r.seriesOfYear.episodesThisYear)} épisodes cette année</Text>
          {r.seriesOfYear.userRating ? <div style={{ color: ORANGE, fontSize: 20, marginTop: 6 }}>{"★".repeat(Math.round(r.seriesOfYear.userRating))}</div> : null}
        </div>
      </div>
    </>
  ) });
  if (r.busiestMonth) {
    const max = Math.max(...r.perMonth, 1);
    slides.push({ key: "mois", content: (
      <>
        <Label>Ton mois le plus actif</Label>
        <Big>{r.busiestMonth.name.charAt(0).toUpperCase() + r.busiestMonth.name.slice(1)}</Big>
        <Text style={{ marginTop: 10 }}>{fmt(r.busiestMonth.episodes)} épisodes ce mois-là.</Text>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 140, marginTop: 28 }}>
          {r.perMonth.map((n, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{ width: "100%", height: Math.max(3, (n / max) * 110), borderRadius: 4, background: i === r.busiestMonth.index ? ORANGE : "rgba(255,255,255,.18)" }} />
              <div style={{ fontSize: 10, color: "#9e9e9e" }}>{"JFMAMJJASOND"[i]}</div>
            </div>
          ))}
        </div>
      </>
    ) });
  }
  if (r.ratings || r.reviews || r.topRated.length) slides.push({ key: "avis", content: (
    <>
      <Label>Ton avis compte</Label>
      <Big>{fmt(r.ratings)} note{r.ratings > 1 ? "s" : ""}</Big>
      <Text style={{ marginTop: 12 }}>
        {r.reviews ? <>{fmt(r.reviews)} critique{r.reviews > 1 ? "s" : ""} publiée{r.reviews > 1 ? "s" : ""}{r.likesReceived ? <>, {fmt(r.likesReceived)} « j'aime » reçu{r.likesReceived > 1 ? "s" : ""}</> : null}.</> : "Pas encore de critique cette année."}
      </Text>
      {r.topRated.length > 0 && (
        <>
          <Text style={{ marginTop: 24, fontSize: 14, color: "#9e9e9e" }}>Tes mieux notées :</Text>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>{r.topRated.map(s => <Poster key={s.tmdbId} s={s} w={86} />)}</div>
        </>
      )}
    </>
  ) });
  slides.push({ key: "partage", share: true, content: (
    <>
      <Label>Ton année {r.year}</Label>
      <Big>Partage ton récap</Big>
      <Text style={{ marginTop: 16 }}>Une image avec tes chiffres, ta série de l'année et tes séries terminées.</Text>
    </>
  ) });
  return slides;
}

export function RecapPage({ year, library, watchedEpisodes, activityLog, watchHistory, reviews, userName, onClose }) {
  const recap = useMemo(
    () => computeYearRecap({ year, library, watchedEpisodes, activityLog, watchHistory, reviews }),
    [year, library, watchedEpisodes, activityLog, watchHistory, reviews]
  );
  const slides = useMemo(() => buildSlides(recap, userName), [recap, userName]);
  const [index, setIndex] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const slide = slides[Math.min(index, slides.length - 1)];

  const next = () => setIndex(i => Math.min(slides.length - 1, i + 1));
  const prev = () => setIndex(i => Math.max(0, i - 1));

  // Flèches du clavier (ordinateur)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") setIndex(i => Math.min(slides.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex(i => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  const share = async () => {
    setSharing(true); setShareMsg("");
    try {
      const blob = await drawRecapCard(recap, userName);
      const result = await shareRecapCard(blob, recap.year);
      if (result === "downloaded") setShareMsg("Image enregistrée ✓");
    } catch (e) {
      console.error("Récap :", e);
      setShareMsg("Impossible de créer l'image");
    }
    setSharing(false);
  };

  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 100004, background: "#080808", display: "flex", justifyContent: "center", fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 440, height: "100%", background: BG[index % BG.length], transition: "background .4s", overflow: "hidden" }}>
        {/* Barres de progression */}
        <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", gap: 4, zIndex: 3 }}>
          {slides.map((s, i) => (
            <div key={s.key} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= index ? "#fff" : "rgba(255,255,255,.25)" }} />
          ))}
        </div>
        <button onClick={onClose} aria-label="Fermer le récap" style={{ position: "absolute", top: 28, right: 12, zIndex: 3, background: "none", border: "none", color: "#fff", fontSize: 26, cursor: "pointer", padding: 8, lineHeight: 1 }}>×</button>

        {/* Zones tactiles : gauche = précédent, droite = suivant */}
        <div onClick={prev} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "30%", zIndex: 1 }} />
        <div onClick={next} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "70%", zIndex: 1 }} />

        {/* Contenu */}
        <div key={slide.key} style={{ position: "absolute", left: 28, right: 28, top: "18%", zIndex: 2, pointerEvents: slide.share ? "auto" : "none", animation: "sbx-recap-in .35s ease" }}>
          <style>{"@keyframes sbx-recap-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}"}</style>
          {slide.content}
          {slide.share && (
            <div style={{ marginTop: 32 }}>
              <button onClick={share} disabled={sharing}
                style={{ width: "100%", padding: "16px", borderRadius: 14, border: "none", background: ORANGE, color: "#000", fontSize: 16, fontWeight: 700, cursor: sharing ? "default" : "pointer" }}>
                {sharing ? "Création de l'image…" : "Partager mon récap"}
              </button>
              {shareMsg && <div style={{ textAlign: "center", color: "#d6d6d6", fontSize: 13, marginTop: 10 }}>{shareMsg}</div>}
              <button onClick={onClose} style={{ width: "100%", marginTop: 10, padding: "14px", borderRadius: 14, border: "1px solid rgba(255,255,255,.2)", background: "transparent", color: "#fff", fontSize: 15, cursor: "pointer" }}>
                Fermer
              </button>
            </div>
          )}
        </div>

        {index === 0 && slides.length > 1 && (
          <div style={{ position: "absolute", bottom: 40, left: 0, right: 0, textAlign: "center", color: "#bdbdbd", fontSize: 13, zIndex: 0 }}>Touche l'écran pour continuer →</div>
        )}
      </div>
    </div>,
    document.body
  );
}
