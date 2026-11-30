import { useEffect, useState } from "react";
import { getSyncState, subscribeSync } from "../lib/storage.js";

// Bandeau discret : « Hors ligne » tant qu'il n'y a pas de réseau, puis « Synchronisé » quelques
// secondes quand tout ce qui avait été fait hors-ligne est bien envoyé.
export function SyncBanner() {
  const [online, setOnline] = useState(() => getSyncState().online);
  const [showSynced, setShowSynced] = useState(false);

  useEffect(() => {
    let wasOffline = !getSyncState().online;
    let timer = null;
    const unsubscribe = subscribeSync((st) => {
      setOnline(st.online);
      if (!st.online) { wasOffline = true; clearTimeout(timer); setShowSynced(false); return; }
      if (wasOffline && !st.pending) {
        wasOffline = false;
        setShowSynced(true);
        clearTimeout(timer);
        timer = setTimeout(() => setShowSynced(false), 3000);
      }
    });
    return () => { unsubscribe(); clearTimeout(timer); };
  }, []);

  if (online && !showSynced) return null;
  return (
    <div role="status" aria-live="polite" style={{
      position: "fixed", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 3000,
      width: "calc(100% - 32px)", maxWidth: 408, padding: "9px 14px", borderRadius: 12,
      background: online ? "#10251a" : "#1c1c1c", border: `1px solid ${online ? "#1f5a37" : "#333"}`,
      color: online ? "#7fdca4" : "#d6d6d6", fontSize: 12.5, lineHeight: 1.4, textAlign: "center",
      boxShadow: "0 6px 20px rgba(0,0,0,.45)", pointerEvents: "none",
    }}>
      {online ? "✓ Synchronisé" : "📴 Hors ligne : ce que tu fais est gardé sur ton téléphone et sera envoyé au retour du réseau"}
    </div>
  );
}
