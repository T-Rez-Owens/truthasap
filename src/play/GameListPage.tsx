import { GamePlaque } from "../components/GamePlaque";
import { Sea } from "../components/Sea";
import { gameCatalog } from "../games/catalog";
import { PlayNav } from "./PlayNav";
import { SiteFooter } from "../components/SiteFooter";

/** truthasap.com/games: every game that runs in the browser. */
export function GameListPage() {
  return (
    <div className="landing">
      <header className="play-bar play-bar--list">
        <PlayNav />
      </header>
      <main className="hold">
        <div className="section-inner">
          <p className="eyebrow eyebrow--brass">Below deck</p>
          <h1 className="hold__title">Games to test</h1>
          <p className="hold__lead">
            These are early test builds. Things may change or break, and
            that is what testing is for.
          </p>
          <div className="plaque-grid">
            {gameCatalog.map((game) => (
              <GamePlaque game={game} key={game.id} />
            ))}
          </div>
        </div>
        <Sea variant="bilge" />
      </main>
      <SiteFooter />
    </div>
  );
}
