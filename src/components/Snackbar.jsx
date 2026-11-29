import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ORANGE } from "../constants/theme.js";

// Bandeau temporaire en bas de l'écran, avec un bouton d'action (« Annuler », « Oui »…).
// snackbar : { id, message, actionLabel, onAction, duration } ou null
export function Snackbar({ snackbar, onClose }) {
  useEffect(() => {
    if (!snackbar) return;
    const timer = setTimeout(onClose, snackbar.duration || 8000);
    return () => clearTimeout(timer);
  }, [snackbar, onClose]);

  if (!snackbar) return null;
  return createPortal(
    <div role="status" aria-live="polite" style={{
      position: "fixed", left: "50%", bottom: 96, transform: "translateX(-50%)", zIndex: 100003,
      width: "calc(100% - 32px)", maxWidth: 408, boxSizing: "border-box",
      display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
      background: "#1c1c1c", border: "1px solid #2c2c2c", borderRadius: 14, boxShadow: "0 10px 30px rgba(0,0,0,.6)",
      fontFamily: "'DM Sans',system-ui,sans-serif", animation: "sbx-snack-in .2s ease",
    }}>
      <style>{"@keyframes sbx-snack-in{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}"}</style>
      <div style={{ flex: 1, color: "#e5e5e5", fontSize: 13, lineHeight: 1.4 }}>{snackbar.message}</div>
      {snackbar.onAction && (
        <button onClick={() => { snackbar.onAction(); onClose(); }}
          style={{ background: "none", border: "none", color: ORANGE, fontSize: 14, fontWeight: 700, cursor: "pointer", padding: "4px 6px", flexShrink: 0 }}>
          {snackbar.actionLabel || "Annuler"}
        </button>
      )}
    </div>,
    document.body
  );
}
