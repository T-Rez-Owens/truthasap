import { StrictMode, lazy } from "react";
import { createRoot } from "react-dom/client";

import { findGameEntry } from "../games/catalog";
import { GameListPage } from "./GameListPage";
import { GamePage } from "./GamePage";
import { gameLoaders } from "./loaders";
import "../styles.css";
import "./play.css";

/**
 * Entry for everything under /games. Each game's HTML page names its game
 * with <body data-game="...">; the /games/ page names none and lists them.
 */
const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Unable to start the game: #root element was not found.");
}

const gameId = document.body.dataset.game;
const game = gameId ? findGameEntry(gameId) : undefined;

if (gameId && !game) {
  throw new Error(`Unknown game "${gameId}".`);
}

const page = game ? (
  <GamePage
    game={game}
    Game={lazy(() => gameLoaders[game.id]().then((component) => ({ default: component })))}
  />
) : (
  <GameListPage />
);

createRoot(rootElement).render(<StrictMode>{page}</StrictMode>);
