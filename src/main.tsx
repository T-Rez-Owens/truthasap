import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { LandingPage } from "./LandingPage";
import "./styles.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Unable to start Truth ASAP: #root element was not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <LandingPage />
  </StrictMode>,
);
