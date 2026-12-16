import { drawCreature, drawFairy, ellipse, star } from "./fairy-garden-sealed-trees/draw";
import { findCreatureKind } from "./fairy-garden-sealed-trees/creatures";
import { choices, holes, start, type Build } from "./skiff-story";
import "./skiff.css";

type Ctx = CanvasRenderingContext2D;
type Crew = {
  peka: boolean;
  drawPeka?: (ctx: Ctx, x: number, y: number, size: number, t: number, facing: 1 | -1) => void;
  onClose: (name: string | null) => void;
};
const dwarf = findCreatureKind("tinker");
function ease(x: number) {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
}

function paint(c: Ctx, b: Build, crew: Crew, t: number, age: number) {
  const launch = b.stage === "afloat" ? ease(age / 2.2) : 0;
  const lift = b.stage === "sail" ? ease(age * 1.6) : b.sail ? 1 : 0;
  const rig = b.stage === "trust" ? ease(age * 1.6) : b.sail ? 1 : 0;
  const red = b.sail === "Ember";
  const shade = red ? "#e85942" : "#275d99";
  function path(d: string, fill: string, ink = "", weight = 2) {
    const p = new Path2D(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (ink) { c.strokeStyle = ink; c.lineWidth = weight; c.stroke(p); }
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    ellipse(c, x, y, w, h); c.fillStyle = color; c.fill();
  }
  const sky = c.createLinearGradient(0, 0, 0, 340);
  ["#585994","#f5a482","#ffe8a7","#7bcecf","#23578a"].forEach((s, i) => sky.addColorStop(i / 4, s));
  c.fillStyle = sky;
  c.fillRect(0, 0, 760, 340);
  oval(536, 115, 56, 56, "#fff2be");
  for (let j = 0; j < 2; j++) {
    c.fillStyle = j ? "#475878" : "#83678b";
    c.beginPath(); c.moveTo(0, 185);
    for (let x = 0; x <= 760; x += 10) {
      const valley = Math.cos((x - 480) / 110);
      c.lineTo(x, 112 + 32*j + valley * 25 + 7*Math.sin(x*.044+j) + 3*Math.cos(x*.12));
    }
    c.lineTo(760,185); c.fill();
  }
  for (let i = 0; i < 54; i++) {
    const x = 14*i, h = 22 + 15*Math.sin(i*2.4) + .12*Math.abs(495-x);
    if (Math.abs(x - 485) > 106) path("M"+x+" 185l-16 0 16 -"+h+" 16 "+h+"Z", "#244960");
  }
  for (let i = 0; i < 62; i++) {
    const y = 187 + i*2.5;
    oval((i*217)%760 + Math.sin(t+i)*8, y, 18+9*Math.cos(i), 1, "#fffffa61");
    oval(529 + 39*Math.sin(i*13), y, 22 + 17*Math.sin(i*12+t), 1, "#ffe3a491");
  }
  // The split pier leaves a channel wide enough for the skiff.
  for (const right of [false, true]) {
    c.save();
    if (right) { c.translate(760, 0); c.scale(-1, 1); }
    c.fillStyle = "#673f48"; c.fillRect(0,207,225,80);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i%2 ? "#b86a4f" : "#c98058"; c.fillRect(0,202+i*18,223,16);
      oval(207,210+i*18,3,3,"#563c47");
    }
    c.fillStyle = "#724351"; c.fillRect(39,172,32,114);
    oval(55,172,16,6,"#ffcc83");
    c.restore();
  }
  if (crew.peka) crew.drawPeka?.(c, 670, 192, 24, t, -1);
  const dy = 49*launch + 2*Math.sin(3*t)*launch;
  const climb = ease(launch*2);
  const bob = Math.sin(climb*Math.PI);
  c.save(); c.translate(0,dy);
  oval(380,260,136,9,"#122f5566");
  if (lift) {
    c.save(); c.translate(380,211); c.rotate((lift-1)*1.27);
    path("M0 0V-179", "", "#613e46", 9);
    path("M-2 0V-179", "", "#eeae6b", 3);
    if (rig) {
      c.save(); c.scale(1,rig);
      path("M6 -162Q93 -99 104 -28Q58 -39 6 -25Z", "#fff3cd", shade, 4);
      path("M-7 -141L-97 -27L-7 -32Z", shade, "#ffe7b0", 3);
      path("M4 -177L55 -168L4 -156Z", shade);
      if (red) oval(39,-76,18,18,shade);
      else { star(c,39,-76,21,5,.48); c.fillStyle = shade; c.fill(); }
      c.restore();
    }
    c.restore();
  }
  c.restore();
  c.save();
  c.translate(161+157*climb, 161 - bob*107 + dy);
  c.scale(2.3,2.3); drawFairy(c,0,0,t,1); c.restore();
  drawCreature(c,dwarf,589-133*climb,211 - 114*bob + dy,36-10*climb,t,
    {facing:-1,hop:0,happy:b.stage !== "invite"});
  c.save(); c.translate(0,dy);
  path("M228 192Q380 225 532 182Q511 246 464 252H292Q248 246 228 192Z","#984e37","#512e39",5);
  path("M244 218Q381 249 517 211L503 230Q375 262 256 236Z","#d88747");
  path("M226 192Q380 225 534 182","","#ffca77",9);
  holes.forEach((x,i) => {
    const y = i === 2 ? 224 : 216;
    oval(x,y,8,8,"#572f36");
    if (i < b.rivets) { oval(x,y,7,7,"#eda338"); oval(x-2,y-2,3,3,"#fff3b5"); }
    if (i === b.rivets && b.stage === "fasten") {
      c.beginPath(); c.arc(x,y,18+3*Math.sin(t*5),0,2*Math.PI);
      c.strokeStyle="#fff582"; c.lineWidth=5; c.stroke();
    }
  });
  if (launch) {
    oval(380,254,124,4,"#c7ffffaa");
    c.font="bold 14px system-ui"; c.textAlign="center"; c.fillStyle="#fff6de"; c.fillText(b.sail!,380,245);
  }
  c.restore();
  if (b.rivets && (b.stage === "fasten" || b.stage === "mast") && age < .45) {
    const x = holes[b.rivets-1]!;
    for(let j=0;j<8;j++) {
      star(c,x+Math.cos(j*2)*age*113,219-age*(180+70*Math.sin(j))+240*age*age,7-15*age,4,.4);
      c.fillStyle="#fffbbc"; c.fill();
    }
  }
}

export function openSkiff(root: HTMLElement, crew: Crew) {
  if (root.querySelector(".fg-skiff")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "fg-skiff";
  dialog.setAttribute("aria-label", "A skiff for two");
  const header = document.createElement("header");
  const title = document.createElement("strong");
  title.textContent = "A skiff for two";
  const stage = document.createElement("div");
  const canvas = document.createElement("canvas");
  canvas.width = 1520;
  canvas.height = 680;
  canvas.setAttribute("role","img");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2,2);
  const text = document.createElement("section");
  text.setAttribute("aria-live","polite");
  const speaker = document.createElement("strong");
  const line = document.createElement("p");
  const footer = document.createElement("footer");
  const button = (label: string, click: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = click;
    return b;
  };
  let state = start, frame = 0, since = performance.now();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const back = button("Later", () => dialog.close());
  const marker = button("", () => footer.querySelector("button")?.click());
  marker.className = "fg-skiff-hole";
  marker.setAttribute("aria-label","Fasten highlighted rivet");
  stage.append(canvas,marker);
  header.append(title,back);
  text.append(speaker,line);
  dialog.append(header,stage,text,footer);
  root.append(dialog);
  function render(next: Build) {
    since = performance.now();
    state = next;
    const beat = choices(state,crew.peka);
    speaker.textContent = beat.who;
    line.textContent = beat.line;
    marker.hidden = state.stage !== "fasten";
    if (!marker.hidden) {
      marker.style.left = (holes[state.rivets]! / 760 * 100) + "%";
      marker.style.top = ((state.rivets === 2 ? 224 : 216) / 340 * 100) + "%";
    }
    canvas.setAttribute("aria-label", state.stage === "afloat"
      ? "The fairy and Tinker Dwarf sail " + state.sail + " together."
      : "The fairy and Tinker Dwarf build a wooden skiff. " + state.rivets + " rivets fitted."
        + (state.sail ? " Sail raised for " + state.sail + "." : ""));
    footer.replaceChildren(...beat.actions.map(({label,next})=> button(label,()=>render(next))));
    if (state.stage === "afloat") {
      back.textContent = "Done";
      footer.append(button("Return to the garden",()=>dialog.close()));
    }
    if (dialog.open) footer.querySelector("button")?.focus({preventScroll:true});
  }
  function draw(now: number) {
    if (!dialog.isConnected || !dialog.open) return;
    paint(ctx,state,crew,motion.matches ? 0 : now/1000,motion.matches ? 4 : (now-since)/1000);
    frame = requestAnimationFrame(draw);
  }
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  dialog.onclose = () => {
    cancelAnimationFrame(frame);
    dialog.remove();
    crew.onClose(state.stage === "afloat" ? state.sail! : null);
  };
  render(start);
  dialog.showModal();
  footer.querySelector("button")?.focus({preventScroll:true});
  draw(since);
}
