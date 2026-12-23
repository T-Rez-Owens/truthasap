import type { ComponentType } from "react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { findGameEntry, type GameEntry } from "../games/catalog";
import "../styles.css";
import "./itch.css";

interface ItchPageProps {
  game: GameEntry;
  Game: ComponentType;
}

/**
 * One game on its own, for an itch.io upload. There is no site menu: itch.io
 * shows the game in a frame on its own page, and links back to "/" would
 * point at itch.io instead of truthasap.com.
 */
export function ItchPage({ game, Game }: ItchPageProps) {
  return (
    <div className="itch-page">
      <section className="itch-game" aria-label={game.name}>
        <Game />
      </section>
      <footer className="itch-credit">
        {game.name} v{game.version} · Made by{" "}
        <a href="https://truthasap.com" target="_blank" rel="noopener">
          Truth ASAP
        </a>
      </footer>
    </div>
  );
}

/** Starts one game's itch.io page. Each game's entry file calls this once. */
export function mountItchPage(id: GameEntry["id"], Game: ComponentType): void {
  const game = findGameEntry(id);
  const rootElement = document.getElementById("root");
  if (!game || !rootElement) {
    throw new Error(`Unable to start "${id}" for itch.io.`);
  }
  createRoot(rootElement).render(
    <StrictMode>
      <ItchPage game={game} Game={Game} />
    </StrictMode>,
  );
}
