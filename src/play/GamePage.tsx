import type { ComponentType } from "react";
import { Suspense } from "react";

import type { GameEntry } from "../games/catalog";
import { PlayNav } from "./PlayNav";
import { SiteFooter } from "../components/SiteFooter";

interface GamePageProps {
  game: GameEntry;
  Game: ComponentType;
}

/** One game's page, such as truthasap.com/games/flow-sync/. */
export function GamePage({ game, Game }: GamePageProps) {
  return (
    <div className="play">
      <header className="play-bar">
        <PlayNav />
      </header>
      <div className="content">
        <div className="play-intro">
          <p className="eyebrow eyebrow--brass">Test build</p>
          <h1>{game.name}</h1>
          <p>{game.description}</p>
          {game.note ? <p className="play-intro__note">{game.note}</p> : null}
          <p className="play-intro__version">Version {game.version}</p>
        </div>
        <section className="game-surface" aria-label={game.name}>
          <Suspense fallback={<p className="play-loading">Loading {game.name}…</p>}>
            <Game />
          </Suspense>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
