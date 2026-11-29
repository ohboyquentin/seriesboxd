import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Lisibilité : aucun texte ne doit utiliser un gris trop sombre sur le fond noir de l'app.
// Seuil d'accessibilité visé : contraste >= 4,5:1 (gris #808080 minimum).
// Exception explicite : une ligne précédée d'un commentaire « contraste-ok ».

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = fs.readdirSync(SRC, { recursive: true })
  .filter(f => /\.jsx$/.test(f) && !/\.test\.jsx$/.test(f))
  .map(f => path.join(SRC, f));

const expand = (hex) => {
  const h = hex.replace("#", "");
  return h.length === 3 ? h.split("").map(c => c + c).join("") : h;
};
const luminance = (hex) => [0, 2, 4]
  .map(i => parseInt(expand(hex).slice(i, i + 2), 16) / 255)
  .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

describe("Lisibilité des textes", () => {
  it("le calcul de contraste est correct", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 0);
    expect(contrast("#808080", "#111111")).toBeGreaterThan(4.5);
  });

  it("aucune couleur de texte grise sous le seuil de 4,5:1 (sur fond #111)", () => {
    const problems = [];
    for (const file of files) {
      const src = fs.readFileSync(file, "utf8");
      const lines = src.split("\n");
      // Uniquement la propriété « color » elle-même (pas background, border, ni p.color dans un calcul)
      for (const m of src.matchAll(/(?<=[{,\s])color:\s*([^,}\n]+)/g)) {
        const lineNo = src.slice(0, m.index).split("\n").length;
        if ((lines[lineNo - 2] || "").includes("contraste-ok")) continue;
        for (const [, hex] of m[1].matchAll(/"(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})"/g)) {
          const full = expand(hex);
          const isGray = full.slice(0, 2) === full.slice(2, 4) && full.slice(2, 4) === full.slice(4, 6);
          // Le noir (#000 → #101010) sert au texte posé sur les boutons clairs : pas concerné
          const isNearBlack = parseInt(full.slice(0, 2), 16) <= 0x10;
          if (isGray && !isNearBlack && contrast(hex, "#111111") < 4.5) {
            problems.push(`${path.relative(SRC, file)}:${lineNo} → ${hex}`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });
});
