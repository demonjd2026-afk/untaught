"use client";
import { useSyncExternalStore } from "react";

const listen = (fn: () => void) => {
  const o = new MutationObserver(fn);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => o.disconnect();
};
/** Dark unless the visitor chose light. */
export const useDark = () => useSyncExternalStore(listen, () => document.documentElement.dataset.theme !== "light", () => true);

export function flipTheme() {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {
    // Private browsing: the choice lasts until the page closes.
  }
}
