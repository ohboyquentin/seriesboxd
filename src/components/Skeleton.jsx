// Silhouettes de chargement : la forme de ce qui va s'afficher, avec un léger reflet animé.
// Remplacent les roues de chargement des listes de contenu.

const SHIMMER_CSS = `
@keyframes sbx-shimmer { 0% { background-position: -200px 0 } 100% { background-position: 200px 0 } }
.sbx-skel { background: #151515 linear-gradient(90deg, #151515 0px, #202020 80px, #151515 160px) no-repeat; background-size: 400px 100%; animation: sbx-shimmer 1.3s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .sbx-skel { animation: none; } }
`;

function ShimmerStyle() {
  return <style>{SHIMMER_CSS}</style>;
}

export function SkeletonBox({ style }) {
  return <div className="sbx-skel" aria-hidden="true" style={{ borderRadius: 8, ...style }} />;
}

// Rangée horizontale d'affiches (sections de l'Accueil)
export function PosterRowSkeleton({ count = 4, width = 100 }) {
  return (
    <div role="status" aria-label="Chargement" style={{ display: "flex", gap: 12, padding: "0 20px", overflow: "hidden" }}>
      <ShimmerStyle />
      {Array.from({ length: count }, (_, i) => (
        <SkeletonBox key={i} style={{ width, flexShrink: 0, aspectRatio: "2/3", borderRadius: 12 }} />
      ))}
    </div>
  );
}

// Grille d'affiches (« Tout voir », tendances de la recherche)
export function PosterGridSkeleton({ count = 12, columns = 4, withTitle = true, padding = "0 20px" }) {
  return (
    <div role="status" aria-label="Chargement" style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 12, padding }}>
      <ShimmerStyle />
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <SkeletonBox style={{ aspectRatio: "2/3", borderRadius: 12 }} />
          {withTitle && <SkeletonBox style={{ height: 9, width: "80%", marginTop: 7 }} />}
        </div>
      ))}
    </div>
  );
}

// Liste de lignes : vignette + deux lignes de texte (recherche, à venir, abonnés, notifications)
export function ListSkeleton({ rows = 5, thumb = "poster", padding = "0 20px" }) {
  const thumbStyle = thumb === "avatar"
    ? { width: 40, height: 40, borderRadius: "50%" }
    : { width: 52, height: 78, borderRadius: 8 };
  return (
    <div role="status" aria-label="Chargement" style={{ padding }}>
      <ShimmerStyle />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderBottom: "1px solid #111" }}>
          <SkeletonBox style={{ ...thumbStyle, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <SkeletonBox style={{ height: 12, width: `${60 + (i % 3) * 10}%` }} />
            <SkeletonBox style={{ height: 10, width: "40%", marginTop: 8 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Contenu de la fiche série pendant son chargement (onglet Info)
export function DetailSkeleton() {
  return (
    <div role="status" aria-label="Chargement" style={{ padding: "20px" }}>
      <ShimmerStyle />
      <SkeletonBox style={{ height: 10, width: 70, marginBottom: 12 }} />
      {[100, 96, 90, 70].map((w, i) => <SkeletonBox key={i} style={{ height: 12, width: `${w}%`, marginBottom: 8 }} />)}
      <SkeletonBox style={{ height: 10, width: 90, margin: "24px 0 12px" }} />
      <div style={{ display: "flex", gap: 12 }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{ width: 64 }}>
            <SkeletonBox style={{ width: 64, height: 64, borderRadius: "50%" }} />
            <SkeletonBox style={{ height: 8, width: 50, margin: "8px auto 0" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
