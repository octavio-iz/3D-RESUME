import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// handwritten face for the "about Octavio" title (Ocee, Dec 22); Latin only
import "@fontsource/gochi-hand/latin-400.css";
// everything else (Ocee, Dec 22): DM Sans, all weights in one file
import "@fontsource-variable/dm-sans/wght.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
