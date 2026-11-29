import { describe, it, expect, vi } from "vitest";
import { useRef } from "react";
import { renderHook, act } from "@testing-library/react";
import { usePullToRefresh, PULL_THRESHOLD } from "./usePullToRefresh.js";

// Simule un geste du doigt sur l'élément qui défile
const touch = (el, type, y) => {
  const e = new Event(type, { bubbles: true });
  e.touches = type === "touchend" ? [] : [{ clientY: y }];
  el.dispatchEvent(e);
};

function setup({ scrollTop = 0, enabled = true } = {}) {
  const el = document.createElement("div");
  Object.defineProperty(el, "scrollTop", { value: scrollTop, writable: true });
  document.body.appendChild(el);
  const onRefresh = vi.fn(() => Promise.resolve());
  const hook = renderHook(() => {
    const ref = useRef(el);
    return usePullToRefresh(ref, onRefresh, enabled);
  });
  return { el, onRefresh, hook };
}

describe("Tirer pour actualiser", () => {
  it("tirer assez loin puis relâcher → actualise", async () => {
    const { el, onRefresh } = setup();
    await act(async () => {
      touch(el, "touchstart", 100);
      touch(el, "touchmove", 100 + PULL_THRESHOLD * 2 + 20);
      touch(el, "touchend");
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("tirer trop peu → n'actualise pas", async () => {
    const { el, onRefresh } = setup();
    await act(async () => {
      touch(el, "touchstart", 100);
      touch(el, "touchmove", 130);
      touch(el, "touchend");
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("page pas tout en haut → simple défilement, pas d'actualisation", async () => {
    const { el, onRefresh } = setup({ scrollTop: 250 });
    await act(async () => {
      touch(el, "touchstart", 100);
      touch(el, "touchmove", 400);
      touch(el, "touchend");
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("désactivé (autre onglet) → rien", async () => {
    const { el, onRefresh } = setup({ enabled: false });
    await act(async () => {
      touch(el, "touchstart", 100);
      touch(el, "touchmove", 400);
      touch(el, "touchend");
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("l'indicateur suit le doigt (avec résistance)", async () => {
    const { el, hook } = setup();
    await act(async () => { touch(el, "touchstart", 100); touch(el, "touchmove", 160); });
    expect(hook.result.current.pull).toBe(30);
  });
});
