import type { GameEntry } from "../games/catalog";
import { gameHref } from "../games/catalog";

/** A brass plaque below deck for one game you can play in the browser. */
export function GamePlaque({ game }: { game: GameEntry }) {
  return (
    <article className={`plaque plaque--game plaque--${game.id}`}>
      <p className="eyebrow eyebrow--brass">{game.label}</p>
      <h3>{game.name}</h3>
      <p>{game.description}</p>
      {game.note ? <p className="plaque__note">{game.note}</p> : null}
      <p className="plaque__version">Version {game.version}</p>
      <a className="brass-button" href={gameHref(game.id)}>
        Play in your browser
      </a>
    </article>
  );
}
