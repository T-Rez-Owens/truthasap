/** The game's own styles, added once when it starts (works on the site and in a single-file page). */
export const ENGINES_CSS = `
.eng-root{position:relative;width:100%;aspect-ratio:16/9;max-height:86vh;background:#0b1426;overflow:hidden;
  font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;user-select:none;-webkit-user-select:none;outline:none;border-radius:12px}
.eng-root.eng-full{position:fixed;inset:0;width:100vw;height:100vh;max-height:none;aspect-ratio:auto;border-radius:0}
.eng-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.eng-hud,.eng-screen{position:absolute;inset:0}
.eng-hud{pointer-events:none}
.eng-screen{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:1.2rem;text-align:center;
  background:radial-gradient(ellipse at center,rgba(11,20,38,.35),rgba(11,20,38,.82));overflow:auto}
.eng-screen.eng-clear{background:transparent;pointer-events:none}
.eng-screen.eng-clear .eng-panelrow,.eng-screen.eng-clear button{pointer-events:auto}
.eng-logo{font-weight:900;font-size:clamp(2.6rem,9vw,6rem);letter-spacing:.06em;line-height:1;margin:0;
  color:#ffcf3a;text-shadow:0 .06em 0 #d8322b,0 .12em 0 #7a1c18,0 .2em .4em rgba(0,0,0,.6);transform:skew(-8deg)}
.eng-sub{margin:0;font-size:clamp(.9rem,2vw,1.15rem);opacity:.9}
.eng-row{display:flex;gap:.6rem;flex-wrap:wrap;justify-content:center}
.eng-btn{font:inherit;font-weight:800;font-size:clamp(.95rem,2vw,1.2rem);padding:.6em 1.1em;border-radius:.7em;border:0;cursor:pointer;
  background:#ffcf3a;color:#2a1a00;box-shadow:0 .25em 0 #b8860b}
.eng-btn:hover,.eng-btn:focus-visible{background:#ffe27a;outline:3px solid #fff}
.eng-btn.eng-ghost{background:rgba(255,255,255,.14);color:#fff;box-shadow:none}
.eng-small{font-size:.8rem;opacity:.8}
.eng-keys{border-collapse:collapse;font-size:clamp(.7rem,1.4vw,.9rem);background:rgba(0,0,0,.35);border-radius:.6em;overflow:hidden}
.eng-keys td,.eng-keys th{padding:.25em .7em;text-align:left;border-bottom:1px solid rgba(255,255,255,.1)}
.eng-check{display:flex;align-items:center;gap:.4em;font-size:.9rem;cursor:pointer}
.eng-panelrow{display:flex;gap:.7rem;flex-wrap:wrap;justify-content:center;align-items:stretch;margin-top:auto}
.eng-panel{background:rgba(8,14,28,.86);border:3px solid var(--pc);border-radius:1em;padding:.7rem .9rem;min-width:11rem;max-width:15rem;text-align:left}
.eng-panel h3{margin:0 0 .2rem;color:var(--pc);font-size:1rem}
.eng-pick{display:flex;align-items:center;justify-content:space-between;gap:.4rem}
.eng-pick strong{font-size:1.25rem}
.eng-arrow{font:inherit;font-size:1.2rem;font-weight:900;background:rgba(255,255,255,.15);color:#fff;border:0;border-radius:.4em;width:2rem;height:2rem;cursor:pointer}
.eng-stat{display:grid;grid-template-columns:5.2rem 1fr;align-items:center;font-size:.75rem;gap:.3rem;margin:.12rem 0}
.eng-bar{display:flex;gap:2px}.eng-bar i{flex:1;height:.5rem;background:rgba(255,255,255,.15);border-radius:2px}.eng-bar i.on{background:#ffcf3a}
.eng-power{font-size:.78rem;margin:.35rem 0;opacity:.95}
.eng-locked{color:#ff9a8a;font-weight:700;font-size:.8rem}
.eng-ready{display:block;width:100%;margin-top:.4rem}
.eng-hint{font-size:.7rem;opacity:.7;margin-top:.3rem}
.eng-view{position:absolute;pointer-events:none}
.eng-place{position:absolute;left:3%;top:4%;font-weight:900;font-size:clamp(1.4rem,5vmin,3.4rem);text-shadow:0 3px 0 rgba(0,0,0,.5)}
.eng-place small{font-size:.45em;opacity:.8}
.eng-lap{position:absolute;right:3%;top:4%;font-weight:800;font-size:clamp(.9rem,2.6vmin,1.6rem);text-shadow:0 2px 0 rgba(0,0,0,.5);text-align:right}
.eng-boost{position:absolute;left:3%;bottom:5%;width:30%;max-width:14rem}
.eng-boost b{font-size:clamp(.6rem,1.6vmin,.9rem);letter-spacing:.1em}
.eng-meter{height:clamp(.5rem,1.6vmin,.9rem);background:rgba(0,0,0,.5);border:2px solid #fff;border-radius:99px;overflow:hidden}
.eng-meter i{display:block;height:100%;background:linear-gradient(90deg,#ff7a1f,#ffe066);width:0}
.eng-pow{position:absolute;right:3%;bottom:5%;text-align:right;font-weight:800;font-size:clamp(.6rem,1.8vmin,1rem);text-shadow:0 2px 0 rgba(0,0,0,.6)}
.eng-pow.off{opacity:.45}
.eng-tag{position:absolute;left:50%;top:4%;transform:translateX(-50%);font-weight:800;font-size:clamp(.6rem,1.6vmin,.9rem);padding:.15em .6em;border-radius:99px;background:rgba(0,0,0,.45)}
.eng-msg{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(1.2rem,6vmin,3.6rem);color:#ffcf3a;
  text-shadow:0 4px 0 #7a1c18;white-space:nowrap}
.eng-count{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font-weight:900;font-size:clamp(3rem,16vmin,9rem);color:#fff;text-shadow:0 .08em 0 #d8322b}
.eng-mapbox{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0b1426;gap:.4rem}
.eng-mapbox canvas{max-width:90%;max-height:70%}
.eng-standings{font-size:clamp(.6rem,1.6vmin,.85rem);text-align:left}
.eng-results{border-collapse:collapse;background:rgba(0,0,0,.4);border-radius:.8em;overflow:hidden;font-size:clamp(.8rem,2vw,1.05rem)}
.eng-results td,.eng-results th{padding:.35em .9em;text-align:left}
.eng-results tr.me td{font-weight:800}
.eng-corner{position:absolute;right:.6rem;top:.6rem;display:flex;gap:.4rem;z-index:5}
.eng-corner button{font:inherit;font-size:.8rem;font-weight:700;background:rgba(0,0,0,.5);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:.5em;padding:.3em .6em;cursor:pointer}
.eng-error{max-width:30rem;line-height:1.5}
`;
