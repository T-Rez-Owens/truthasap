# Truth ASAP

The source for [truthasap.com](https://truthasap.com): a nautical landing page for Truth ASAP (Truth After Scripture And Prayer).

A lighthouse sweeps its beam over a night sea. The blog, the humor podcast and the YouTube channel are its points of light. Below deck, the games help bail out the water.

## Links

Every outbound link lives in `src/site/links.ts`. Each link's `deck` puts it with the points of light or below deck. A link set to `null` shows as "Coming soon" until its page exists, so fill in the itch.io URL there when the games page is up.

## Local development

Use Node 22 or newer.

```bash
npm install
npm run dev
```

## Validation

```bash
npm run typecheck
npm test
npm run build
```

## Publishing

- `public/CNAME` sets the custom domain to `truthasap.com`.
- `.github/workflows/deploy-pages.yml` builds and deploys every push to `main` to GitHub Pages. Pages must be turned on with "Source: GitHub Actions".
