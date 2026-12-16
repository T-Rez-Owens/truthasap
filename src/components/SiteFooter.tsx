import { siteBuild } from "../site/build";

/** The footer on every page, with the year and which site build is live. */
export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="landing-footer">
      <p>&copy; {year} Truth ASAP</p>
      <p className="landing-footer__build">Site build {siteBuild}</p>
    </footer>
  );
}
