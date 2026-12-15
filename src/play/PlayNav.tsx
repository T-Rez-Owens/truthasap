/** The thin bar across the top of the game pages. */
export function PlayNav() {
  return (
    <nav className="play-nav" aria-label="Site">
      <a className="landing-brand" href="/">
        <span aria-hidden="true" className="landing-brand__mark">
          ⚓
        </span>
        Truth ASAP
      </a>
      <a className="play-nav__link" href="/games/">
        All games
      </a>
    </nav>
  );
}
