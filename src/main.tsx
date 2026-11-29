import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/page.css";
import "./styles/comparison.css";
import "./styles/site-map.css";
import "./styles/exercise.css";
import "./styles/timeline.css";
import "./styles/cover.css";
import "./styles/index-sheet.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
