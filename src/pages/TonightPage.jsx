import { useState } from "react";
import { ORANGE, ORANGE_DIM, ORANGE_BORDER } from "../constants/theme.js";
import { scrollTopOnMount } from "../lib/dom.js";
import { TIMES, KINDS, MOODS, suggestTonight } from "../lib/tonight.js";

// ─── QUE REGARDER CE SOIR ? ──────────────────────────────────────────────────
// 3 questions facultatives → une proposition à la fois (« Une autre idée » pour passer à la suivante)

function Chips({ options, value, onChange }) {
  const all = [...options, { id: null, label: "Peu importe" }];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {all.map(o => {
        const on = value === o.id;
        return (
          <button key={o.id ?? "any"} onClick={() => onChange(o.id)} aria-pressed={on}
            style={{ padding: "9px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", fontWeight: on ? 700 : 500,
              background: on ? ORANGE_DIM : "#111", border: `1px solid ${on ? ORANGE_BORDER : "#222"}`, color: on ? ORANGE : "#c8c8c8" }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const Question = ({ title, children }) => (
  <div style={{ marginBottom: 22 }}>
    <div style={{ color: "#fff", fontWeight: 700, fontSize: 15, marginBottom: 10 }}>{title}</div>
    {children}
  </div>
);

export function TonightPage({ library, watchedEpisodes, activityLog, onOpen, onClose }) {
  const [timeId, setTimeId] = useState(null);
  const [kindId, setKindId] = useState(null);
  const [moodId, setMoodId] = useState(null);
  const [step, setStep] = useState("ask");        // ask | loading | result
  const [list, setList] = useState([]);
  const [idx, setIdx] = useState(0);

  const run = async () => {
    setStep("loading");
    try {
      setList(await suggestTonight({ library, watchedEpisodes, activityLog, timeId, kindId, moodId }));
    } catch (e) {
      console.warn("Ce soir :", e.message);
      setList([]);
    }
    setIdx(0);
    setStep("result");
  };

  const current = list[idx];
  const s = current?.series;

  return (
    <div ref={scrollTopOnMount} style={{ position: "fixed", inset: 0, background: "#080808", zIndex: 900, overflowY: "auto", paddingBottom: 100, maxWidth: 440, margin: "0 auto" }}>
      <div style={{ padding: "52px 20px 18px", display: "flex", alignItems: "center", gap: 14 }}>
        <button onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", color: "#888", fontSize: 22, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
        <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", fontFamily: "'Playfair Display',Georgia,serif" }}>Que regarder ce soir ?</div>
      </div>

      <div style={{ padding: "0 20px" }}>
        {step === "ask" && (
          <>
            <Question title="⏱ Combien de temps ?"><Chips options={TIMES} value={timeId} onChange={setTimeId} /></Question>
            <Question title="📺 Plutôt…"><Chips options={KINDS} value={kindId} onChange={setKindId} /></Question>
            <Question title="✨ Envie de…"><Chips options={MOODS} value={moodId} onChange={setMoodId} /></Question>
            <button onClick={run} style={{ width: "100%", marginTop: 6, padding: 16, borderRadius: 14, border: "none", background: ORANGE, color: "#000", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
              🎲 Propose-moi quelque chose
            </button>
          </>
        )}

        {step === "loading" && (
          <div style={{ textAlign: "center", padding: "70px 20px" }}>
            <div style={{ fontSize: 34, marginBottom: 14 }}>🎲</div>
            <div style={{ color: "#c8c8c8", fontSize: 14 }}>Je cherche ce qui te ferait plaisir…</div>
          </div>
        )}

        {step === "result" && s && (
          <div>
            <div onClick={() => onOpen(s)} style={{ cursor: "pointer", borderRadius: 18, overflow: "hidden", background: "#111", border: "1px solid #1e1e1e" }}>
              <div style={{ aspectRatio: "2 / 3", maxHeight: 420, width: "100%", background: "#1a1a1a", display: "flex", justifyContent: "center" }}>
                {s.poster && <img src={s.poster} alt="" style={{ height: "100%", maxWidth: "100%", objectFit: "cover" }} />}
              </div>
              <div style={{ padding: "16px 18px" }}>
                <div style={{ color: ORANGE, fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase" }}>
                  {current.kind === "resume" ? "À reprendre" : "À découvrir"}
                </div>
                <div style={{ color: "#fff", fontSize: 20, fontWeight: 700, fontFamily: "'Playfair Display',Georgia,serif", marginTop: 4 }}>{s.title}</div>
                <div style={{ color: "#c8c8c8", fontSize: 14, marginTop: 8, lineHeight: 1.5 }}>{current.reason}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button onClick={() => setIdx(i => i + 1)} style={{ flex: 1, padding: 14, borderRadius: 14, background: "#111", border: "1px solid #222", color: "#ddd", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>🔄 Une autre idée</button>
              <button onClick={() => onOpen(s)} style={{ flex: 1, padding: 14, borderRadius: 14, border: "none", background: ORANGE, color: "#000", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Ouvrir la fiche</button>
            </div>
            <button onClick={() => setStep("ask")} style={{ display: "block", margin: "16px auto 0", background: "none", border: "none", color: "#939393", fontSize: 13, cursor: "pointer" }}>Changer mes réponses</button>
          </div>
        )}

        {step === "result" && !s && (
          <div style={{ textAlign: "center", padding: "50px 10px" }}>
            <div style={{ fontSize: 34, marginBottom: 14, opacity: .6 }}>🤷</div>
            <div style={{ color: "#c8c8c8", fontSize: 14, lineHeight: 1.6 }}>
              {list.length === 0 ? "Rien ne correspond à tes réponses. Essaie avec « Peu importe » sur une ou deux questions." : "C'est tout ce que j'avais en stock !"}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 20 }}>
              {list.length > 0 && <button onClick={() => setIdx(0)} style={{ padding: "12px 18px", borderRadius: 12, background: "#111", border: "1px solid #222", color: "#ddd", cursor: "pointer" }}>Revoir depuis le début</button>}
              <button onClick={() => setStep("ask")} style={{ padding: "12px 18px", borderRadius: 12, border: "none", background: ORANGE, color: "#000", fontWeight: 700, cursor: "pointer" }}>Changer mes réponses</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
