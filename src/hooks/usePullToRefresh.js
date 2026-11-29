import { useEffect, useRef, useState } from "react";

// « Tirer pour actualiser » : quand la page est tout en haut, tirer vers le bas puis relâcher
// lance onRefresh. Ne fait rien à la souris (écrans tactiles uniquement).
//   ref       : l'élément qui défile
//   onRefresh : fonction (éventuellement async) appelée au relâchement
//   enabled   : actif ou non (ex. seulement sur l'Accueil et le Journal)
// Renvoie { pull, refreshing } pour afficher l'indicateur.
export const PULL_THRESHOLD = 64;
const MAX_PULL = 96;

export function usePullToRefresh(ref, onRefresh, enabled = true) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const pullRef = useRef(0);
  const refreshRef = useRef(onRefresh);

  useEffect(() => { refreshRef.current = onRefresh; });

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    const onStart = (e) => {
      startY.current = el.scrollTop <= 0 && !refreshing ? e.touches[0].clientY : null;
    };
    const onMove = (e) => {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0 || el.scrollTop > 0) { pullRef.current = 0; setPull(0); return; }
      const value = Math.min(MAX_PULL, dy * 0.5);  // résistance : la page suit moins vite que le doigt
      pullRef.current = value;
      setPull(value);
    };
    const onEnd = async () => {
      const reached = pullRef.current >= PULL_THRESHOLD;
      startY.current = null;
      pullRef.current = 0;
      setPull(0);
      if (!reached) return;
      setRefreshing(true);
      try { await refreshRef.current?.(); }
      finally { setRefreshing(false); }
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [ref, enabled, refreshing]);

  return { pull, refreshing };
}
