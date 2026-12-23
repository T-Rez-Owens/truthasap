import { useEffect, useRef } from "react";

import { mountEngines } from "./app";

// The game draws itself with three.js; React only gives it a place to live
// and cleans it up when you leave the page.
export function EnginesGame() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const game = mountEngines(host);
    return () => game.destroy();
  }, []);

  return <div className="engines-host" ref={hostRef} />;
}
