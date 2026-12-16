import { drawIslet } from "./atlas-art";
import { PORTS } from "./atlas";
import { findCreatureKind } from "./creatures";
import { circle, drawCreature, drawGem, ellipse, roundRect, star } from "./draw";
import { drawMachine, drawTree } from "./iso-draw";
import { drawMudRoll } from "./meadow-art";

type Paint = string | CanvasGradient;
const ink = "#392452", cream = "#fff9de", gold = "#ffdf73";

// A 40-unit drawing leaves enough room for the outlines at small dock sizes.
function paint(c: CanvasRenderingContext2D, key: string) {
  c.scale(c.canvas.width / 40, c.canvas.height / 40);
  c.lineCap = c.lineJoin = "round";
  const gradient = (light: string, dark: string, y = 5, end = 35) => {
    const color = c.createLinearGradient(0, y, 0, end);
    color.addColorStop(0, light);
    color.addColorStop(1, dark);
    return color;
  };
  const finish = (color: Paint, edge = ink, weight = 1.7) => {
    c.fillStyle = color;
    c.fill();
    if (edge) {
      c.lineWidth = weight;
      c.strokeStyle = edge;
      c.stroke();
    }
  };
  const path = (d: string, color: Paint, edge = ink) => {
    const shape = new Path2D(d);
    c.fillStyle = color;
    c.fill(shape);
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 1.7;
      c.stroke(shape);
    }
  };
  const line = (d: string, color: string, width = 2) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(d));
  };
  const shine = (x: number, y: number, size = 4) => {
    star(c, x, y, size, 4, 0.36);
    finish(cream, "");
  };
  const sun = gradient("#fff9ab", "#ff9a37");
  const leaf = gradient("#e0ff7d", "#36c776", 4, 23);
  if (key === "home" || key.startsWith("island")) {
    const id = key === "home" ? PORTS.length : Number(key.slice(6));
    drawIslet(c, id, 20, 24, .19, 0, undefined, false);
    return;
  }
  switch (key) {
    case "mud":
      c.translate(20, 29);
      c.scale(1.38, 1.38);
      drawMudRoll(c, { x: 0, y: 0 }, .13);
      break;
    case "planet":
      circle(c, 20, 20, 17);
      finish(gradient("#8af5ff", "#3366d4"), "#befaff", 2);
      for (const [x, y, color, turn] of [
        [14, 10, "#90e562", -.35], [26, 10, "#ff798b", .65],
        [9, 21, "#ffbb55", .95], [21, 20, "#6de282", .3],
        [31, 23, "#bf8afb", -.9], [18, 30, "#ff8ed1", .3],
      ] as const) {
        c.save();
        c.translate(x, y);
        c.rotate(turn);
        path("M-4 1L-3-2L0-3L3-2L4 1L1 3L-3 2Z", color, "#ffedae");
        c.restore();
      }
      shine(32, 6);
      shine(6, 30, 3);
      break;
    case "atlas":
      circle(c, 20, 20, 15);
      finish(gradient("#97faff", "#3873d9"), "#befaff", 1.3);
      path("M6 15Q9 6 20 6L18 11L23 13L18 18L14 17L13 22L8 19Z M27 14L34 17L34 23L30 25L26 32L22 30L23 25L19 22Z", leaf, "");
      line("M7 20Q-2 31 10 30C24 29 46 11 33 11", "#9960b8", 4);
      line("M7 20Q-2 31 10 30C24 29 46 11 33 11", gold, 2.5);
      shine(29, 7);
      break;
    case "works":
      path("M3 16L26 18L36 13L36 24L25 36L15 36L4 25Z", gradient("#eee0ff", "#9c75df"), "#764996");
      drawGem(c, 0, 12, 15, 8, 1);
      drawGem(c, 4, 26, 12, 9, 1);
      path("M4 21L35 18L31 26L23 30L22 36L15 36L14 30L8 27Z", sun);
      line("M10 24L29 22", cream);
      break;
    case "shop":
      roundRect(c, 6, 13, 28, 22, 3);
      finish(sun);
      roundRect(c, 10, 16, 20, 12, 2);
      finish("#79446a");
      path("M3 15L8 5H32L37 15Q34 23 29 17Q25 22 20 17Q16 22 11 17Q5 22 3 15Z", gradient("#ffabc6", "#ff447b", 5, 19));
      path("M13 6H18L16 17Q13 20 11 16Z M22 6H27L29 16Q26 20 24 17Z", cream, "");
      drawGem(c, 3, 20, 26, 5, 0);
      line("M7 29H33", cream, 3);
      break;
    case "terraform":
      path("M4 17L20 11L36 17V29L20 37L4 29Z", gradient("#ffdc77", "#b75f3f", 18, 37));
      path("M20 36V23L35 17V28Z", "#944955", "");
      path("M3 16L20 9L37 16V20L20 27L3 20Z", leaf);
      line("M5 17L20 23L35 17", "#eaff95", 2.2);
      line("M20 17L20 12", "#347048", 3);
      path("M20 15Q8 15 9 6Q19 5 20 15Q20 3 32 3Q32 12 20 15Z", leaf, "#347048");
      break;
    case "forestry":
      c.scale(.58, .58);
      drawTree(c, { x: 46, y: 60 }, 0, 1, .82);
      drawTree(c, { x: 24, y: 55 }, 0, 0);
      c.scale(1 / .58, 1 / .58);
      path("M18 28L30 24Q38 25 36 33L22 37Z", "#c47740");
      circle(c, 20, 32, 5);
      finish("#ffdc8a", "#843d36");
      circle(c, 20, 32, 2);
      finish("#cf8054", "");
      break;
    case "games":
      path("M6 14Q8 7 16 10H24Q32 7 34 14L38 28Q37 36 31 33L25 27H15L9 33Q3 36 2 28Z", gradient("#fffaff", "#b192ff"), "#785da7");
      line("M9 19H17M13 15V23", "#483266", 3.3);
      circle(c, 29, 17, 2.7);
      finish("#ff669c", "#9c3870", 1);
      circle(c, 24, 22, 2.7);
      finish("#64efc4", "#3d7594", 1);
      break;
    case "farm":
      path("M20 36Q5 37 4 25Q16 23 20 34Q25 23 36 25Q35 37 20 36Z", leaf, "#217754");
      line("M20 34V19", "#7cda66", 3);
      c.translate(20, 16);
      for (let i = 0; i < 7; i++) {
        c.rotate(2 * Math.PI / 7);
        ellipse(c, 0, -9, 5.2, 6.3);
        finish("#ff91c2", "#b33975", 1.2);
      }
      drawGem(c, 2, 0, 0, 8, 0);
      break;
    case "build":
      roundRect(c, 2, 19, 36, 14, 7);
      finish("#524461", "#c1b4e2");
      for (const x of [9, 20, 31]) line(`M${x - 2} 23l4 3-4 3`, gold, 3);
      drawGem(c, 3, 12, 12, 7, 0);
      drawGem(c, 5, 27, 13, 6, 0);
      break;
    case "dig":
      line("M6 34L31 8", ink, 8);
      line("M6 34L31 8", "#ffb15b", 5);
      path("M7 6Q34 2 35 32L26 20L22 19L19 14Z", gradient(cream, "#81bdf2"));
      line("M12 7Q21 8 26 13", "#fff", 1.6);
      drawGem(c, 5, 24, 31, 6, 1);
      break;
    case "book":
      roundRect(c, 6, 5, 28, 31, 4);
      finish("#ac567f");
      roundRect(c, 8, 28, 25, 6, 3);
      finish(cream, "");
      path("M7 31V8Q7 4 12 4H33V28H12Q8 28 7 31Z", gradient("#ffb8dc", "#e35597"));
      line("M12 6V26", cream);
      path("M22 31H28V38L25 36L22 38Z", gold, "");
      star(c, 22, 16, 8);
      finish(gold, cream, 1);
      break;
    case "workshop":
      star(c, 17, 21, 16, 9, .78);
      finish(sun, "#bc7331");
      circle(c, 17, 21, 6.5);
      finish("#503063", "#fffa9a");
      path("M35 4Q24 2 26 14L13 29Q10 34 16 36L31 19Q40 19 38 9L33 13L30 10Z", gradient(cream, "#9ec8f3"));
      circle(c, 16, 32, 1.4);
      finish(ink, "");
      break;
    case "machines":
      drawMachine(c, "truck", { x: 20, y: 30 }, "se", 0, {
        working: false, selected: false, driver: null, cargo: 0, scale: 1, gems: [0, 4, 2],
      });
      break;
    case "friends":
      drawCreature(c, findCreatureKind("bunny"), 13, 34, 9.2, 0, { hop: 0, facing: 1, happy: true });
      drawCreature(c, findCreatureKind("froggy"), 28, 35, 8.1, 0, { hop: 0, facing: -1, happy: true });
      break;
    case "music":
      path("M10 25V9L34 3V27Q34 33 27 33C17 33 18 21 29 22V12L15 16V30Q14 36 8 36C-1 36 0 24 10 25Z", gradient("#ffbded", "#ae87ff"), "#fce8ff");
      shine(21, 20, 3.5);
      break;
    case "pool":
      path("M3 24L37 24Q35 37 20 37Q6 37 3 24Z", gradient("#deedff", "#8d72de", 24, 37));
      ellipse(c, 20, 24, 17, 7);
      finish("#33c8ef", "#c8fbff", 2);
      ellipse(c, 20, 24, 11, 4.5);
      finish("#5362c6", "#7feefa", 1.5);
      drawGem(c, 6, 20, 14, 10, 0);
      shine(6, 12, 3.5);
      shine(33, 8, 4);
      break;
    case "menu":
    default:
      for (const [x, y] of [[14, 9], [26, 20], [11, 31]] as const) {
        line(`M6 ${y}H34`, cream, 3);
        circle(c, x, y, 4.5);
        finish(y === 20 ? "#6af3cf" : gold, "#8c599b");
      }
  }
}

const icons = new Map<string, HTMLCanvasElement>();

export function dockIcon(key: string): HTMLCanvasElement {
  // Keep only detached originals so the cache cannot retain a game or its button handlers.
  let source = icons.get(key);
  if (!source) {
    const art = document.createElement("canvas");
    art.width = art.height = 102;
    paint(art.getContext("2d")!, key);
    source = document.createElement("canvas");
    source.width = source.height = art.width;
    const c = source.getContext("2d")!;
    c.shadowColor = "#22114099";
    c.shadowBlur = 3;
    c.shadowOffsetY = 2;
    c.drawImage(art, 0, 0);
    icons.set(key, source);
  }
  const icon = document.createElement("canvas");
  icon.width = icon.height = source.width;
  icon.style.width = icon.style.height = "var(--fgst-dock-size, 34px)";
  icon.setAttribute("aria-hidden", "true");
  icon.getContext("2d")!.drawImage(source, 0, 0);
  return icon;
}
