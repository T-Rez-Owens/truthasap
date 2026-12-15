import { GamePlaque } from "./components/GamePlaque";
import { Lighthouse } from "./components/Lighthouse";
import { Sea } from "./components/Sea";
import { gameCatalog } from "./games/catalog";
import type { SiteLink } from "./site/links";
import { belowDeck, pointsOfLight, siteLinks } from "./site/links";

function LinkAction({ link }: { link: SiteLink }) {
  return link.url ? (
    <a
      className="brass-button"
      href={link.url}
      rel="noopener noreferrer"
      target="_blank"
    >
      {link.action}
    </a>
  ) : (
    <span className="brass-button brass-button--pending" aria-disabled="true">
      Coming soon
    </span>
  );
}

function LanternCard({ link }: { link: SiteLink }) {
  return (
    <article className={`lantern lantern--${link.id}`}>
      <span aria-hidden="true" className="lantern__flame" />
      <p className="eyebrow eyebrow--light">{link.label}</p>
      <h3>{link.title}</h3>
      <p>{link.description}</p>
      <LinkAction link={link} />
      {link.secondary ? (
        <a
          className="lantern__secondary"
          href={link.secondary.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          {link.secondary.action}
        </a>
      ) : null}
    </article>
  );
}

function PlaqueCard({ link }: { link: SiteLink }) {
  return (
    <article className={`plaque plaque--${link.id}`}>
      <p className="eyebrow eyebrow--brass">{link.label}</p>
      <h3>{link.title}</h3>
      <p>{link.description}</p>
      <LinkAction link={link} />
    </article>
  );
}

export function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="landing">
      <header className="landing-hero">
        <nav className="landing-nav" aria-label="Site">
          <span className="landing-brand">
            <span aria-hidden="true" className="landing-brand__mark">
              ⚓
            </span>
            Truth ASAP
          </span>
          <div className="landing-nav__links">
            {siteLinks.map((link) =>
              link.url ? (
                <a
                  href={link.url}
                  key={link.id}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {link.navLabel}
                </a>
              ) : null,
            )}
            <a href="/games/">Play the games</a>
            <a href="#below-deck">Below deck</a>
          </div>
        </nav>

        <div className="landing-hero__body">
          <div className="landing-hero__text">
            <p className="eyebrow eyebrow--light">Truth After Scripture And Prayer</p>
            <h1>Truth ASAP</h1>
            <p className="landing-hero__lead">
              Welcome aboard. Faith-based learning games, a blog, a humor
              podcast, and a weekly devlog.
            </p>
          </div>
          <Lighthouse />
        </div>

        <Sea />
      </header>

      <section className="lights" aria-labelledby="lights-title">
        <div className="section-inner">
          <p className="eyebrow eyebrow--light">On deck</p>
          <h2 id="lights-title">Points of light</h2>
          <div className="lantern-grid">
            {pointsOfLight.map((link) => (
              <LanternCard key={link.id} link={link} />
            ))}
          </div>
        </div>
      </section>

      <div className="rail" aria-hidden="true" />

      <main className="hold" id="below-deck">
        <div className="section-inner">
          <p className="eyebrow eyebrow--brass">Below deck</p>
          <h2>The games help bail out the water</h2>

          <div className="plaque-grid">
            {gameCatalog.map((game) => (
              <GamePlaque game={game} key={game.id} />
            ))}
            {belowDeck.map((link) => (
              <PlaqueCard key={link.id} link={link} />
            ))}
          </div>
        </div>

        <Sea variant="bilge" />
      </main>

      <footer className="landing-footer">
        <p>&copy; {year} Truth ASAP</p>
      </footer>
    </div>
  );
}
