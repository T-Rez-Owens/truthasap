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
.eng-podium{display:flex;align-items:flex-end;justify-content:center;gap:.5rem;margin:.4rem 0 .6rem}
.eng-step{display:flex;flex-direction:column;align-items:center;width:6.5rem}
.eng-stepname{font-weight:800;font-size:.85rem;text-shadow:0 2px 0 rgba(0,0,0,.6);margin-bottom:.2rem;text-align:center}
.eng-stepcar{width:3.4rem;height:1.6rem;border-radius:6px 6px 3px 3px;border:2px solid #111;box-shadow:inset 0 -5px 0 rgba(0,0,0,.25)}
.eng-stepblock{width:100%;background:#e8e2d0;color:#222;font-weight:900;text-align:center;border:2px solid #111;border-radius:4px 4px 0 0;padding-top:.3rem}
.eng-step1 .eng-stepblock{height:4.2rem;background:#ffd23d}
.eng-step2 .eng-stepblock{height:3rem;background:#d8dde6}
.eng-step3 .eng-stepblock{height:2.2rem;background:#e0a060}
.eng-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5}
.eng-confetti i{position:absolute;top:-1rem;width:.5rem;height:.8rem;border-radius:2px;animation:eng-fall 2.6s linear infinite}
@keyframes eng-fall{to{transform:translateY(110vh) rotate(720deg)}}
.eng-hints{position:absolute;left:50%;top:calc(4% + clamp(1.3rem,3.6vmin,2rem));transform:translateX(-50%);max-width:56%;font-size:.72rem;font-weight:700;color:#fff;background:rgba(10,14,24,.62);border-radius:10px;padding:.22rem .7rem;text-align:center;white-space:normal;pointer-events:none}
.eng-ctlgrid{display:flex;flex-wrap:wrap;gap:.7rem;justify-content:center;margin:.4rem 0}
.eng-ctlpanel{background:rgba(10,14,24,.78);border:2px solid var(--pc,#fff);border-radius:12px;padding:.5rem .8rem;min-width:13rem}
.eng-ctlpanel h3{margin:.1rem 0 .3rem}
.eng-ctlrow{display:flex;justify-content:space-between;align-items:center;gap:.6rem;margin:.18rem 0;font-size:.85rem}
.eng-keybtn{font:inherit;font-size:.8rem;font-weight:800;min-width:5.5rem;background:#f2ead6;color:#222;border:2px solid #111;border-radius:6px;padding:.15rem .5rem;cursor:pointer}
.eng-keybtn.eng-waiting{background:#ffe14a;animation:eng-blink .8s infinite}
@keyframes eng-blink{50%{opacity:.55}}
.eng-auto{font-size:.82rem;margin:.2rem 0 .35rem}
.eng-scroll{overflow-y:auto;justify-content:flex-start}
.eng-tipbtn{font:inherit;font-size:.78rem;font-weight:700;background:#ffe14a;color:#222;border:0;border-radius:999px;padding:.25rem .7rem;margin:.1rem 0 .4rem;cursor:pointer}
.eng-tip{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);padding:1rem}
.eng-tipcard{background:#1d2230;color:#fff;border:3px solid #ffe14a;border-radius:14px;padding:1rem 1.2rem;max-width:22rem;text-align:center;box-shadow:0 8px 0 rgba(0,0,0,.35)}
.eng-tipcard h3{margin:.1rem 0 .6rem}
.eng-tipcard p{font-size:.88rem;text-align:left;margin:.45rem 0}
.eng-tipcanvas{width:280px;max-width:100%;height:auto;border-radius:8px;background:#000;display:block;margin:0 auto .4rem}
.eng-locked{color:#ff9a8a;font-weight:700;font-size:.8rem}
.eng-ready{display:block;width:100%;margin-top:.4rem}
.eng-hint{font-size:.7rem;opacity:.7;margin-top:.3rem}
.eng-view{position:absolute;pointer-events:none;container-type:inline-size}
.eng-place{position:absolute;left:3%;top:4%;font-weight:900;font-size:clamp(1.4rem,5vmin,3.4rem);text-shadow:0 3px 0 rgba(0,0,0,.5)}
.eng-place small{font-size:.45em;opacity:.8}
.eng-lap{position:absolute;left:3%;top:calc(4% + clamp(1.75rem,6.25vmin,4.25rem));font-weight:800;font-size:clamp(.9rem,2.6vmin,1.6rem);text-shadow:0 2px 0 rgba(0,0,0,.5);text-align:right}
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
.eng-cups{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.6rem;width:min(100%,62rem)}
.eng-cup{font:inherit;text-align:left;display:flex;flex-direction:column;gap:.2rem;padding:.6rem .8rem;border-radius:.8em;border:2px solid #ffcf3a;
  background:rgba(8,14,28,.85);color:#fff;cursor:pointer}
.eng-cup strong{color:#ffcf3a}.eng-cup span{font-size:.75rem;opacity:.85}.eng-cup em{font-size:.75rem;color:#9fe39f;font-style:normal}
.eng-cup:hover,.eng-cup:focus-visible{background:rgba(40,52,80,.95);outline:3px solid #fff}
.eng-cup.locked{border-color:rgba(255,255,255,.25);opacity:.55;cursor:default}
.eng-tracks{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:center;max-width:62rem}
.eng-trackbtn{font-size:.8rem;padding:.4em .8em}
.eng-banner{position:absolute;left:50%;bottom:1.5%;transform:translateX(-50%);font-size:clamp(.6rem,1.5vmin,.85rem);font-weight:700;
  background:rgba(0,0,0,.45);padding:.15em .8em;border-radius:99px;white-space:nowrap}
.eng-logo--small{font-size:clamp(1.6rem,5vw,3rem)}
.eng-news{font-weight:800;color:#9fe39f;margin:0;font-size:1.05rem}
.eng-root,.eng-touch,.eng-touch *{touch-action:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.eng-touch{position:absolute;inset:0;pointer-events:none;z-index:4}
.eng-tb{position:absolute;pointer-events:auto;border:3px solid rgba(255,255,255,.75);border-radius:50%;background:rgba(10,18,36,.38);
  color:#fff;font:inherit;font-weight:900;display:flex;align-items:center;justify-content:center;text-shadow:0 2px 0 rgba(0,0,0,.6);padding:0}
.eng-tb.on{background:rgba(255,207,58,.55);border-color:#ffcf3a}
.eng-tb.steer{width:clamp(4.2rem,17vmin,7.5rem);height:clamp(4.2rem,17vmin,7.5rem);bottom:5%;font-size:clamp(1.6rem,7vmin,3rem)}
.eng-tb.left{left:3%}.eng-tb.right{left:calc(6% + clamp(4.2rem,17vmin,7.5rem))}
.eng-tb.brake{left:3%;bottom:calc(9% + clamp(4.2rem,17vmin,7.5rem));width:clamp(3rem,11vmin,4.8rem);height:clamp(3rem,11vmin,4.8rem);font-size:clamp(.6rem,2.4vmin,.95rem);border-radius:1em}
.eng-tb.jump{right:3%;bottom:5%;width:clamp(4.6rem,19vmin,8rem);height:clamp(4.6rem,19vmin,8rem);font-size:clamp(.8rem,3.4vmin,1.3rem)}
.eng-tb.boost{right:calc(6% + clamp(4.6rem,19vmin,8rem));bottom:5%;width:clamp(3.6rem,14vmin,6rem);height:clamp(3.6rem,14vmin,6rem);font-size:clamp(.7rem,2.8vmin,1.1rem)}
.eng-tb.power{right:3%;bottom:calc(9% + clamp(4.6rem,19vmin,8rem));width:clamp(3.2rem,12vmin,5rem);height:clamp(3.2rem,12vmin,5rem);font-size:clamp(.6rem,2.4vmin,.95rem)}
.eng-tb.pause{left:50%;top:2%;transform:translateX(-50%);width:auto;height:auto;padding:.3em .9em;border-radius:99px;font-size:.85rem}
/* Keep the race labels clear of the global sound controls in small split views. */
@container (max-width: 720px){
  .eng-tag{left:3%;top:calc(4% + clamp(1.75rem,6.25vmin,4.25rem) + 1.3rem);transform:none}
  .eng-hints{left:59%;width:68%;max-width:68%;top:2.5rem;font-size:clamp(.59rem,2.35cqw,.72rem)}
}
.eng-hud:has(.eng-view:nth-child(3)) :is(.eng-boost,.eng-pow){bottom:calc(4% + 1.2rem)}
.eng-touchmode .eng-view:first-child .eng-tag{top:2.85rem;left:50%;transform:translateX(-50%)}
.eng-touchmode .eng-boost{bottom:auto;top:calc(5% + clamp(1.75rem,6.25vmin,4.25rem) + 1.4rem)}
.eng-touchmode .eng-pow{bottom:auto;top:2.85rem}
.eng-touchmode .eng-mapbox.eng-corner-map{display:none}
.eng-touchmode .eng-keys-wrap{display:none}
.eng-turn{display:none}
.eng-touch-note{display:none}.eng-touchmode .eng-touch-note{display:block}
@media (orientation:portrait){.eng-touchmode .eng-turn{display:flex;position:absolute;left:0;right:0;top:0;padding:.5rem;justify-content:center;
  background:rgba(216,50,43,.9);font-weight:800;font-size:.9rem;z-index:6;pointer-events:none}}
`;
