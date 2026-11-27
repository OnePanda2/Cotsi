import { useEffect, useState } from "react";
import { getItem, setItem } from "./storage";

// The site design. "c" is the new design (Option C's layout with Option A's colours), shown
// everywhere. The clickable preview can flip back to the old design ("") to compare.

export type Ui = "" | "c";

export const UI_OPTIONS: { id: Ui; name: string }[] = [
  { id: "", name: "Before" },
  { id: "c", name: "After" },
];

const KEY = "cotsi:ui";
const EVENT = "cotsi:ui";
export const UI_PREVIEW = import.meta.env.VITE_DEMO === "1";

export function getUi(): Ui {
  if (!UI_PREVIEW) return "c";
  return getItem("local", KEY) === "now" ? "" : "c";
}

export function setUi(ui: Ui) {
  setItem("local", KEY, ui || "now");
  document.documentElement.dataset.ui = ui || "now";
  window.dispatchEvent(new Event(EVENT));
}

export function useUi(): Ui {
  const [ui, set] = useState<Ui>(getUi);
  useEffect(() => {
    document.documentElement.dataset.ui = ui || "now";
    const on = () => set(getUi());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [ui]);
  return ui;
}

// ---- light and dark themes: one tap in Settings, remembered on this device.

export type Theme = "dark" | "light";
const THEME_KEY = "cotsi:theme";
const THEME_EVENT = "cotsi:theme";

export function getTheme(): Theme {
  return getItem("local", THEME_KEY) === "light" ? "light" : "dark";
}

/** Sets the theme on the page; call once before the first paint, and on every change. */
export function applyTheme(theme: Theme = getTheme()) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f7f6fc" : "#07060b");
}

export function setTheme(theme: Theme) {
  setItem("local", THEME_KEY, theme);
  applyTheme(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useTheme(): Theme {
  const [theme, set] = useState<Theme>(getTheme);
  useEffect(() => {
    const on = () => set(getTheme());
    window.addEventListener(THEME_EVENT, on);
    return () => window.removeEventListener(THEME_EVENT, on);
  }, []);
  return theme;
}
