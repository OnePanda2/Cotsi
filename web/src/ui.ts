import { useEffect, useState } from "react";
import { getItem, setItem } from "./storage";

// Design options being compared in the clickable preview. Live, the site always shows the
// current design ("") until one option is chosen and becomes the design.
//   a: Tidy   (today's dark look, reorganised)
//   b: Bright (light, colour by kind, tab bar on phones)
//   c: Focus  (dark, built around "pick up where you left off")

export type Ui = "" | "a" | "b" | "c";

export const UI_OPTIONS: { id: Ui; name: string }[] = [
  { id: "", name: "Now" },
  { id: "a", name: "A · Tidy" },
  { id: "b", name: "B · Bright" },
  { id: "c", name: "C · Focus" },
];

const KEY = "cotsi:ui";
const EVENT = "cotsi:ui";
export const UI_PREVIEW = import.meta.env.VITE_DEMO === "1";

export function getUi(): Ui {
  if (!UI_PREVIEW) return "";
  const v = getItem("local", KEY);
  return v === "a" || v === "b" || v === "c" ? v : "";
}

export function setUi(ui: Ui) {
  setItem("local", KEY, ui);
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

