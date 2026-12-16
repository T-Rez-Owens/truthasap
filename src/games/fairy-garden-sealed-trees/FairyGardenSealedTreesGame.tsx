import { useEffect, useRef } from "react";

import { mountFairyGarden } from "./app";
import crabbyOriginUrl from "./assets/crabby-origin-eli.gif";
import "./fairy-garden-sealed-trees.css";

// The game draws itself on a canvas; React only gives it a place to live
// and cleans it up when you leave the page.
export function FairyGardenSealedTreesGame() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const game = mountFairyGarden(host, { crabbyOrigin: crabbyOriginUrl });
    return () => game.destroy();
  }, []);

  return <div className="fairy-garden-sealed-trees-host" ref={hostRef} />;
}
