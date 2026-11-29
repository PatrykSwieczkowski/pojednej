"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};

export function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

function canShareNatively() {
  return typeof navigator.share === "function" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia?.("(min-width: 1024px)");
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
}

export function useWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia?.("(min-width: 1024px)").matches === true,
    () => false,
  );
}

export function useNativeShare() {
  return useSyncExternalStore(noop, canShareNatively, () => false);
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      root.style.setProperty("--kb", `${Math.round(inset)}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--kb");
    };
  }, []);
}
