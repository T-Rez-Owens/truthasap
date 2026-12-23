import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Every page of the site. The games each get their own folder so that
// truthasap.com/games/<id>/ works on GitHub Pages without a router.
// Paths are relative to the repository root, where the build runs.
export default defineConfig({
  plugins: [
    react(),
    {
      name: "truthasap-page-entry",
      // Only Vite can serve a TSX entry. A branch accidentally published
      // as plain HTML still has readable navigation and never requests TSX.
      transformIndexHtml: {
        order: "pre",
        handler(html, ctx) {
          const entry = ctx.path.startsWith("/games/") ? "/src/play/main.tsx" : "/src/main.tsx";
          return html.replace("<!-- truthasap-entry -->", `<script type="module" src="${entry}"></script>`);
        },
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        games: "games/index.html",
        "flow-sync": "games/flow-sync/index.html",
        "pitch-wreck": "games/pitch-wreck/index.html",
        "fairy-garden": "games/fairy-garden/index.html",
        "fairy-garden-automation": "games/fairy-garden-automation/index.html",
        engines: "games/engines/index.html",
      },
    },
  },
});
