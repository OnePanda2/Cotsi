import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { App } from "./App";
import { AuthProvider } from "./auth";
import "./styles.css";
import "./options.css";
import "@fontsource-variable/figtree";
import { applyTheme, getUi } from "./ui";

// Set the design and the saved light or dark theme before the first paint, so nothing flashes.
document.documentElement.dataset.ui = getUi() || "now";
applyTheme();

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </AuthProvider>
  </React.StrictMode>,
);
