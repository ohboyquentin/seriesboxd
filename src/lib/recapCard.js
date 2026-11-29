// Image à partager du récap annuel (1080 × 1920, format story) dessinée dans un canvas.
// Les affiches viennent de image.tmdb.org, qui autorise leur usage (CORS) ; si l'une ne
// charge pas, la carte est dessinée sans elle.

const W = 1080, H = 1920;
const PINK = "#eca6ee";

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.replace("/w185/", "/w342/");
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPoster(ctx, img, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 22);
  ctx.clip();
  if (img) ctx.drawImage(img, x, y, w, h);
  else { ctx.fillStyle = "#1c1c1c"; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}

const fmt = (n) => new Intl.NumberFormat("fr-FR").format(n);

export async function drawRecapCard(recap, userName = "") {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Fond
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#2a0a35"); bg.addColorStop(0.55, "#0c0610"); bg.addColorStop(1, "#080808");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  await document.fonts?.ready;
  const serif = "'Playfair Display', Georgia, serif";
  const sans = "'DM Sans', system-ui, sans-serif";

  // En-tête
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff"; ctx.font = `700 64px ${serif}`;
  ctx.fillText("Series", 90, 170);
  const w1 = ctx.measureText("Series").width;
  ctx.fillStyle = PINK; ctx.fillText("Boxd", 90 + w1, 170);
  ctx.fillStyle = "#bdbdbd"; ctx.font = `500 44px ${sans}`;
  ctx.fillText(`${userName ? userName + " · " : ""}Mon année ${recap.year} en séries`, 90, 245);

  // Chiffres clés
  const stat = (value, label, x, y) => {
    ctx.fillStyle = "#ffffff"; ctx.font = `700 120px ${serif}`; ctx.fillText(value, x, y);
    ctx.fillStyle = "#bdbdbd"; ctx.font = `500 40px ${sans}`; ctx.fillText(label, x, y + 60);
  };
  stat(fmt(recap.episodes), "épisodes", 90, 470);
  stat(fmt(recap.hours), "heures", 570, 470);
  stat(fmt(recap.finished.length), "séries terminées", 90, 720);
  if (recap.topGenres[0]) stat(recap.topGenres[0].genre, "genre préféré", 570, 720);

  // Série de l'année
  const soy = recap.seriesOfYear;
  ctx.fillStyle = PINK; ctx.font = `600 40px ${sans}`;
  ctx.fillText("MA SÉRIE DE L'ANNÉE", 90, 930);
  const soyImg = await loadImage(soy?.poster);
  drawPoster(ctx, soyImg, 90, 970, 360, 540);
  if (soy) {
    ctx.fillStyle = "#ffffff"; ctx.font = `700 64px ${serif}`;
    wrapText(ctx, soy.title, 500, 1060, 500, 74, 3);
    ctx.fillStyle = "#bdbdbd"; ctx.font = `500 40px ${sans}`;
    ctx.fillText(`${fmt(soy.episodesThisYear)} épisodes cette année`, 500, 1320);
    if (soy.userRating) { ctx.fillStyle = PINK; ctx.font = `500 48px ${sans}`; ctx.fillText("★".repeat(Math.round(soy.userRating)), 500, 1390); }
  }

  // Dernières séries terminées
  const recent = recap.finished.slice(-3).reverse();
  if (recent.length) {
    ctx.fillStyle = PINK; ctx.font = `600 40px ${sans}`;
    ctx.fillText("TERMINÉES CETTE ANNÉE", 90, 1610);
    const imgs = await Promise.all(recent.map(s => loadImage(s.poster)));
    imgs.forEach((img, i) => drawPoster(ctx, img, 90 + i * 190, 1640, 160, 240));
  }

  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(" ");
  let line = "", lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      if (lines === maxLines - 1) { ctx.fillText(line + "…", x, y); return; }
      ctx.fillText(line, x, y); line = words[i]; y += lineHeight; lines++;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

// Partage : menu de partage du téléphone si possible, sinon téléchargement de l'image
export async function shareRecapCard(blob, year) {
  const file = new File([blob], `seriesboxd-${year}.jpg`, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `Mon année ${year} en séries`, text: `Mon année ${year} en séries sur SeriesBoxd` });
      return "shared";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
