import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Every page of the site. The games each get their own folder so that
// truthasap.com/games/<id>/ works on GitHub Pages without a router.
// Paths are relative to the repository root, where the build runs.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        games: "games/index.html",
        "flow-sync": "games/flow-sync/index.html",
        "pitch-wreck": "games/pitch-wreck/index.html",
        "fairy-garden": "games/fairy-garden/index.html",
        "fairy-garden-automation": "games/fairy-garden-automation/index.html",
      },
    },
  },
});
