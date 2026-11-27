import { Moon, Sun } from "lucide-react";
import { setTheme, useTheme } from "../ui";

/** One tap between the dark and light themes. Remembered on this device. */
export function ThemeToggle() {
  const theme = useTheme();
  const light = theme === "light";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      aria-label="Light theme"
      title={light ? "Switch to dark theme" : "Switch to light theme"}
      className={`theme-toggle${light ? " light" : ""}`}
      onClick={() => setTheme(light ? "dark" : "light")}
    >
      <span className="tt-icon tt-moon" aria-hidden="true">
        <Moon size={15} />
      </span>
      <span className="tt-icon tt-sun" aria-hidden="true">
        <Sun size={15} />
      </span>
      <span className="tt-knob" aria-hidden="true" />
    </button>
  );
}
