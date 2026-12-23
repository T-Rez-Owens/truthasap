/**
 * Power tips for the car-select screen: when and how to use each car's power,
 * with a short looping cartoon drawn on a canvas (seen from above, or from the
 * side for jumps), so a new driver sees the right moment before they race.
 */
import type { CarDef, CarId } from "./cars";

export interface Tip {
  when: string;
  how: string;
}

export const TIPS: Record<CarId, Tip> = {
  flea: {
    when: "An animal, a peel or slime is right in front of you, a big leaper is coming down, you've just been squashed, or you're sliding off the edge.",
    how: "Press Power and steer the way you want to go. While you hop nothing can bump or squash you, and you land with a little speed boost.",
  },
  ladybug: {
    when: "You're in the air off a big jump or a drop.",
    how: "Hold Power after you take off. Your wings open and you float much farther, so you clear gaps and reach far landings.",
  },
  banana: {
    when: "A rival is right behind you, best just before a corner.",
    how: "Press Power to drop a peel behind you. Whoever drives over it spins out. You can have two out at once.",
  },
  slug: {
    when: "Rivals are close behind you on a narrow road.",
    how: "Press Power to leave slime for a few seconds. It slows the cars behind you, but never you.",
  },
  hippo: {
    when: "A rival is just ahead of you, about a car length away.",
    how: "Press Power to chomp and pull it back behind you. Hippos also swim, and water on the road doesn't slow them.",
  },
  fairy: {
    when: "An animal or a peel is ahead, or there's a high road you could reach.",
    how: "Press Jump. The fairy jumps much higher than anyone else, so you sail right over trouble.",
  },
  monster: {
    when: "There's sand, rough ground, slime or peels on the way.",
    how: "Just drive straight through. Big wheels roll over all of it without slowing down, so take the rough shortcuts.",
  },
  trex: {
    when: "You're catching a rival from behind, or one is coming at you head on.",
    how: "Drive into it nose first. T-Rex squashes it flat.",
  },
  dragon: {
    when: "A rival is ahead of you just before a corner.",
    how: "Press Power to breathe fire. Cars you hit are forced to boost, so they shoot wide in the turn.",
  },
};

const ROAD = "#3c3f46";
const LINE = "#f5e6a0";
const GRASS = "#6dbb4a";

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, "0")}`;
}

function carTop(g: CanvasRenderingContext2D, x: number, y: number, color: string, scale = 1, flat = 1, spin = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(spin);
  g.scale(scale, scale * flat);
  g.fillStyle = "rgba(0,0,0,.25)";
  g.fillRect(-9, -13, 18, 28);
  g.fillStyle = color;
  g.fillRect(-9, -15, 18, 28);
  g.fillStyle = "#222";
  for (const [wx, wy] of [[-11, -11], [7, -11], [-11, 5], [7, 5]] as const) g.fillRect(wx, wy, 4, 7);
  g.fillStyle = "#fff";
  g.fillRect(-5, -13, 3, 3);
  g.fillRect(2, -13, 3, 3);
  g.restore();
}

function animalTop(g: CanvasRenderingContext2D, x: number, y: number, r = 9, color = "#7a9a3a"): void {
  g.fillStyle = "rgba(0,0,0,.2)";
  g.beginPath();
  g.ellipse(x + 2, y + 3, r, r * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.fillRect(x - 4, y - r * 0.8 - 2, 3, 3);
  g.fillRect(x + 1, y - r * 0.8 - 2, 3, 3);
}

function label(g: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  g.font = "bold 15px system-ui, sans-serif";
  g.textAlign = "center";
  g.lineWidth = 4;
  g.strokeStyle = "#000";
  g.strokeText(text, x, y);
  g.fillStyle = "#ffe14a";
  g.fillText(text, x, y);
}

function roadTop(g: CanvasRenderingContext2D, w: number, h: number, scroll: number): void {
  g.fillStyle = GRASS;
  g.fillRect(0, 0, w, h);
  g.fillStyle = ROAD;
  g.fillRect(w * 0.25, 0, w * 0.5, h);
  g.fillStyle = LINE;
  for (let y = (scroll % 30) - 30; y < h; y += 30) g.fillRect(w / 2 - 2, y, 4, 15);
}

function sideView(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = "#9fd6ff";
  g.fillRect(0, 0, w, h);
  g.fillStyle = GRASS;
  g.fillRect(0, h - 22, w, 22);
}

function carSide(g: CanvasRenderingContext2D, x: number, y: number, color: string, wings = 0): void {
  if (wings > 0) {
    g.fillStyle = "rgba(255,80,60,.85)";
    g.beginPath();
    g.moveTo(x - 4, y - 10);
    g.lineTo(x - 22 * wings, y - 22 * wings);
    g.lineTo(x + 6, y - 12);
    g.fill();
  }
  g.fillStyle = color;
  g.fillRect(x - 14, y - 14, 28, 10);
  g.fillStyle = "#222";
  g.beginPath();
  g.arc(x - 8, y - 3, 4, 0, Math.PI * 2);
  g.arc(x + 8, y - 3, 4, 0, Math.PI * 2);
  g.fill();
}

/** Draws one frame of a car's tip cartoon; t is seconds, it loops every 3.2 s. */
export function drawTip(g: CanvasRenderingContext2D, car: CarDef, time: number, w = 280, h = 160): void {
  const T = 3.2;
  const t = (time % T) / T; // 0..1
  const me = hex(car.colors.body);
  const cx = w / 2;
  g.clearRect(0, 0, w, h);
  switch (car.id) {
    case "flea": {
      roadTop(g, w, h, time * 120);
      const ay = -20 + t * (h + 40) * 0.85;
      animalTop(g, cx, ay);
      const hop = t > 0.68 && t < 0.96 ? Math.sin(((t - 0.68) / 0.28) * Math.PI) : 0;
      carTop(g, cx + hop * 14, h - 40, me, 1 + hop * 0.6);
      if (t > 0.56 && t < 0.72) label(g, "Hop now!", cx, 22);
      break;
    }
    case "ladybug": {
      sideView(g, w, h);
      g.fillStyle = "#3c3f46";
      g.beginPath();
      g.moveTo(0, h - 22);
      g.lineTo(70, h - 50);
      g.lineTo(70, h - 22);
      g.fill();
      g.fillRect(w - 50, h - 50, 50, 28);
      g.fillStyle = "#3f8fd8";
      g.fillRect(70, h - 22, w - 120, 22);
      const x = 20 + t * (w - 40);
      const air = x > 70 && x < w - 50;
      const k = air ? (x - 70) / (w - 120) : 0;
      const y = x <= 70 ? h - 22 - (x / 70) * 28 : air ? h - 50 - Math.sin(k * Math.PI) * 30 + k * 6 : h - 50;
      g.setLineDash([4, 5]);
      g.strokeStyle = "rgba(0,0,0,.35)";
      g.beginPath();
      g.moveTo(70, h - 50);
      g.quadraticCurveTo(120, h - 80, 160, h - 22);
      g.stroke();
      g.setLineDash([]);
      carSide(g, x, y, me, air ? 1 : 0);
      if (air && k < 0.3) label(g, "Hold Power!", cx, 22);
      break;
    }
    case "banana": {
      roadTop(g, w, h, time * 120);
      carTop(g, cx, 50, me);
      const dropped = t > 0.3;
      if (dropped) {
        const py = 78 + (t - 0.3) * 60;
        g.fillStyle = "#f6d743";
        g.beginPath();
        g.ellipse(cx, py, 7, 4, 0.4, 0, Math.PI * 2);
        g.fill();
      }
      const spin = t > 0.65 ? (t - 0.65) * 30 : 0;
      carTop(g, cx + (t > 0.65 ? Math.sin(spin) * 6 : 0), h - 35 + (t > 0.65 ? (t - 0.65) * 40 : 0), "#4da6ff", 1, 1, spin);
      if (t > 0.22 && t < 0.4) label(g, "Drop it!", cx, 22);
      break;
    }
    case "slug": {
      roadTop(g, w, h, time * 120);
      g.fillStyle = "rgba(155,224,90,.8)";
      const len = Math.min(1, t * 2) * (h - 60);
      g.fillRect(cx - 8, 60, 16, len);
      carTop(g, cx, 45, me);
      const slow = Math.max(0, t - 0.4);
      carTop(g, cx + 2, h - 50 + slow * 80, "#4da6ff");
      if (t < 0.25) label(g, "Slime now!", cx, 22);
      break;
    }
    case "hippo": {
      roadTop(g, w, h, time * 120);
      const pull = t > 0.45 ? Math.min(1, (t - 0.45) * 3) : 0;
      carTop(g, cx, 55 + pull * 70, "#4da6ff");
      carTop(g, cx, 100 - pull * 45, me);
      if (t > 0.38 && t < 0.55) {
        g.fillStyle = "#fff";
        for (let k = 0; k < 4; k++) g.fillRect(cx - 9 + k * 5, 78, 3, 6);
        label(g, "Chomp!", cx, 22);
      }
      break;
    }
    case "fairy": {
      sideView(g, w, h);
      const ax = w * 0.55;
      g.fillStyle = "#7a9a3a";
      g.beginPath();
      g.ellipse(ax, h - 30, 16, 10, 0, 0, Math.PI * 2);
      g.fill();
      const x = 20 + t * (w - 40);
      const jump = x > ax - 60 && x < ax + 50 ? Math.sin(((x - (ax - 60)) / 110) * Math.PI) : 0;
      carSide(g, x, h - 22 - jump * 60, me);
      if (x > ax - 75 && x < ax - 50) label(g, "Jump!", cx, 22);
      break;
    }
    case "monster": {
      roadTop(g, w, h, time * 120);
      g.fillStyle = "#c29a5e";
      g.fillRect(w * 0.25, ((time * 120) % (h + 60)) - 60, w * 0.5, 40);
      g.fillStyle = "rgba(155,224,90,.8)";
      g.fillRect(cx - 8, ((time * 120 + 90) % (h + 60)) - 60, 16, 40);
      carTop(g, cx, h - 45, me, 1.15);
      label(g, "Straight through!", cx, 22);
      break;
    }
    case "trex": {
      roadTop(g, w, h, time * 120);
      const flat = t > 0.55 ? 0.25 : 1;
      carTop(g, cx, 55, "#4da6ff", 1, flat);
      const y = h - 30 - Math.min(t, 0.55) * 120;
      carTop(g, cx, t > 0.55 ? 80 + (t - 0.55) * 30 : y, me);
      if (t > 0.5 && t < 0.7) label(g, "Squash!", cx, 22);
      break;
    }
    case "dragon": {
      g.fillStyle = GRASS;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = ROAD;
      g.lineWidth = 60;
      g.beginPath();
      g.moveTo(cx, h);
      g.lineTo(cx, 60);
      g.quadraticCurveTo(cx, 20, w - 20, 20);
      g.stroke();
      const hit = t > 0.35;
      const rx = hit ? cx + (t - 0.35) * 160 : cx;
      const ry = hit ? Math.max(20, 70 - (t - 0.35) * 260) : 70;
      carTop(g, rx, ry, "#4da6ff");
      carTop(g, cx, h - 30, me);
      if (t > 0.25 && t < 0.45) {
        g.fillStyle = "rgba(255,120,30,.85)";
        g.beginPath();
        g.moveTo(cx - 6, h - 48);
        g.lineTo(cx - 20, 90);
        g.lineTo(cx + 20, 90);
        g.lineTo(cx + 6, h - 48);
        g.fill();
        label(g, "Fire!", cx, h / 2);
      }
      break;
    }
  }
}
