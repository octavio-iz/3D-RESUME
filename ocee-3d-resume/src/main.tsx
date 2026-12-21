import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// handwritten face for the "about Octavio" title (Ocee, Dec 21); Latin only
import "@fontsource/caveat/latin-700.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
