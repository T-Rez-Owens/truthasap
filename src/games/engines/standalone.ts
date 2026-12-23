/** Entry for the single-file test page: the game fills the window. */
import { mountEngines } from "./app";

function start(): void {
  document.body.style.margin = "0";
  document.body.style.background = "#0b1426";
  mountEngines(document.body, { fullWindow: true });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
