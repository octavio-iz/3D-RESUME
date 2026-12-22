import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// fonts (Ocee, Dec 22): Gochi Hand for the handwritten "about Octavio" title,
// DM Sans for everything else
import "@fontsource/gochi-hand/latin-400.css";
import "@fontsource-variable/dm-sans/wght.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
