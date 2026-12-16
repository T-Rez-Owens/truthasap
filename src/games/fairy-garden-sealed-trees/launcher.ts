import { findCreatureKind } from "./creatures";
import { drawCreature, drawFairy, drawGem, ellipse, star } from "./draw";
import type { Character, GardenLibrary, WorldSlot } from "./profiles";
import type { SaveData } from "./save";
import { VERSION } from "./version";
import "./launcher.css";

type Ctx = CanvasRenderingContext2D;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = "") {
  const node = document.createElement(tag);
  node.className = "fgst-start__" + name;
  node.textContent = text;
  return node;
}

function button(text: string, action: () => void, style = "button") {
  const b = element("button", style, text);
  b.type = "button";
  if (text) b.setAttribute("aria-label", text);
  b.onclick = action;
  return b;
}

function picture(width: number, height: number, name: string) {
  const canvas = element("canvas", name);
  canvas.width = width * 2;
  canvas.height = height * 2;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  return { canvas, ctx };
}

function oval(c: Ctx, x: number, y: number, w: number, h: number, paint: string, turn = 0) {
  ellipse(c, x, y, w, h, turn);
  c.fillStyle = paint;
  c.fill();
}

function pine(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  oval(c, 1, 0, 24, 7, "#41455243");
  c.fillStyle = "#925e59";
  c.fillRect(-6, -29, 12, 29);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-35, -15);
    c.lineTo(-23, -38);
    c.quadraticCurveTo(0, -102, 22, -41);
    c.lineTo(35, -15);
    c.quadraticCurveTo(0, -1, -35, -15);
    const fill = c.createLinearGradient(-17, -62, 12, -14);
    fill.addColorStop(0, "#d3fa86");
    fill.addColorStop(.5, "#77d082");
    fill.addColorStop(1, "#2b9d84");
    c.fillStyle = fill;
    c.fill();
    c.translate(0, -24);
    c.scale(.8, .8);
  }
  c.restore();
}

function island(c: Ctx) {
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 26;
    const d = Math.cos((i - 6) * .24);
    const h = (66 + 10 * Math.sin(i * 4)) * d;
    const color = i % 2 ? "#a36a68" : "#b5786b";
    c.fillStyle = color;
    c.fillRect(x - 16, 0, 32, h);
    oval(c, x, h, 16, 17, color);
  }
  oval(c, 0, 18, 181, 56, "#268969");
  oval(c, 0, 4, 182, 57, "#58bc65");
  oval(c, 0, -4, 182, 54, "#a4e270");
  oval(c, -6, -11, 167, 45, "#c4ef82");
  pine(c, -120, -14, .85);
  pine(c, -79, -31, .64);
  pine(c, 104, -21, 1.14);
  pine(c, 138, -8, .65);
}

function icon(item: Character | WorldSlot): HTMLCanvasElement {
  const { canvas, ctx } = picture(76, 76, "icon");
  if ("avatar" in item) {
    const kind = findCreatureKind(item.avatar);
    canvas.style.background = kind.accent + "33";
    drawCreature(ctx, kind, 36, 62, 18, .5, { facing: 1, hop: 0, happy: true });
  } else {
    canvas.style.background = "#bce9ff";
    ctx.translate(38, 40);
    ctx.scale(.184, .184);
    island(ctx);
    drawGem(ctx, item.machines % 6, 0, -50, 45, 0);
  }
  return canvas;
}

function scene(c: Ctx, avatar: string, t: number) {
  c.clearRect(0, 0, 520, 374);
  for (let i = 0; i < 18; i++) {
    const x = (i * 157 + 8) % 510, y = (i * 81 + 29) % 352;
    star(c, x, y, 5 + Math.sin(t * 2 + i * 137) * 3, 4, .36);
    c.fillStyle = i % 2 ? "#fffffb" : "#fff2a1";
    c.fill();
  }
  c.save();
  c.translate(260, 256 + Math.sin(t * 1.3) * 6);
  island(c);
  const actor = findCreatureKind(avatar);
  drawCreature(c, actor, -6, 7, actor.ears === "long" ? 56 : 63, t,
    { facing: 1, happy: true, hop: 0 });
  for (let i = 0; i < 28; i++) {
    const angle = i / 27 * Math.PI;
    const x = Math.cos(angle) * (150 + (i % 3) * 9), y = Math.sin(angle) * 38 + i % 2 * 5;
    oval(c, x, y, 6, 3, i % 3 === 0 ? "#faffd4" : "#7aca64", -.42);
  }
  for (const [x, y, level, scale] of [[-136,12,0,.8],[-95,29,2,1],[83,26,5,.7],[123,14,4,1]] as const) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    oval(c, 0, -12, 4, 17, "#308b63");
    oval(c, -9, -7, 6, 14, "#299969", -.95);
    oval(c, 9, -11, 7, 15, "#4cbd73", .95);
    c.translate(Math.sin(t * 1.4 + x / 54) * 1.8, -35);
    for (let k = 0; k < 8; k++) {
      c.rotate(Math.PI / 4);
      oval(c, 0, -15, 7, 10, "#fffce2");
    }
    drawGem(c, level, 0, 0, 15, t);
    c.restore();
  }
  c.restore();
  c.save();
  c.translate(375 + Math.sin(t * .85) * 13, 99 + Math.cos(t) * 5);
  c.scale(1.85, 1.85);
  drawFairy(c, 0, 0, t * .65, -1);
  c.restore();
}

function describe(item: Character | WorldSlot): string {
  if ("avatar" in item) {
    const species = findCreatureKind(item.avatar).name;
    return item.deepest ? species + " · Mine depth " + item.deepest : species;
  }
  return item.plots + (item.plots === 1 ? " plot" : " plots") + " · " +
    item.machines + (item.machines === 1 ? " machine" : " machines");
}

function slot(item: Character | WorldSlot, choose: () => void, recent: boolean) {
  const b = button("", choose, "slot");
  const info = element("span", "info");
  info.append(element("strong", "name", item.name), element("span", "stats", describe(item)));
  if (recent) info.append(element("span", "recent", "Last played"));
  else if ("savedAt" in item && item.savedAt > 0) {
    info.append(element("span", "recent", "Saved " + new Date(item.savedAt).toLocaleDateString()));
  }
  const arrow = element("span", "arrow", "›");
  arrow.setAttribute("aria-hidden", "true");
  b.append(icon(item), info, arrow);
  return b;
}

function downloadWorld(name: string, code: string) {
  const url = URL.createObjectURL(new Blob([code], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = (name.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 32) || "garden") + ".world.json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Pick a pair locally. Only Play commits that pairing to the library. */
export function mountLauncher(host: HTMLElement, library: GardenLibrary, start: (data: SaveData) => void): () => void {
  const root = document.createElement("div");
  root.className = "fgst-start";
  const hero = element("div", "hero");
  const brand = element("h2", "brand", "Fairy Garden");
  brand.append(element("span", "ribbon", "Sealed Trees"));
  const { canvas, ctx } = picture(520, 374, "scene");
  hero.append(brand, canvas);
  const menu = element("div", "menu");
  const pane = element("div", "pane");
  const status = element("p", "status");
  status.setAttribute("role", "status");
  const warning = element("p", "warning");
  warning.setAttribute("role", "alert");
  menu.append(pane, status, warning);
  root.append(hero, menu);
  host.append(root);
  let character = library.characters.find(item => item.id === library.selectedCharacter) ?? library.characters[0]!;
  let world = library.worlds.find(item => item.id === library.selectedWorld) ?? library.worlds[0]!;
  let avatar = character.avatar;
  let disposed = false, busy = false;
  let frame = 0, loadFrame = 0, timer = 0, lastFrame = -Infinity, page = 0;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const animate = (time: number) => {
    if (disposed) return;
    if (time - lastFrame >= 33) {
      scene(ctx, avatar, time / 1000);
      lastFrame = time;
    }
    if (!motion.matches) frame = requestAnimationFrame(animate);
  };
  animate(0);

  function clear(title?: string) {
    page++;
    pane.replaceChildren();
    warning.textContent = library.warning;
    status.textContent = "";
    pane.removeAttribute("aria-busy");
    if (title) {
      const back = button("Back", home, "back");
      pane.append(back, element("h3", "title", title));
      back.focus({ preventScroll: true });
    }
  }
  function error(reason: unknown) {
    status.textContent = reason instanceof Error ? reason.message : "Please try again.";
  }

  function home() {
    clear();
    avatar = character.avatar;
    scene(ctx, avatar, 0);
    const same = character.id === library.selectedCharacter && world.id === library.selectedWorld;
    const resume = same && world.savedAt > 0;
    const choose = (item: Character | WorldSlot, title: string, make: () => void, pick: () => void) => {
      const label = element("div", "row");
      label.append(element("h3", "label", title), button("New " + title.toLowerCase(), make, "link"));
      const card = slot(item, pick, "savedAt" in item && item.savedAt > 0 && item.id === library.selectedWorld);
      card.setAttribute("aria-label", "Choose " + title.toLowerCase());
      card.title = "Choose " + title.toLowerCase();
      pane.append(label, card);
    };
    choose(character, "Character", () => create(true), () => picker(true));
    choose(world, "World", () => create(false), () => picker(false));
    const launch = button(resume ? "Continue" : "Play", load, "play");
    const files = element("div", "actions");
    files.append(button("Import world", receive), button("Share world", share));
    pane.append(launch, files, element("small", "version", library.warning ? "v" + VERSION : "Saves on this device  ·  v" + VERSION));
    if (page > 1) launch.focus({ preventScroll: true });
  }

  function picker(people: boolean) {
    clear(people ? "Choose character" : "Choose world");
    const list = element("div", "list");
    const selected = people ? character.id : world.id;
    const entries = people ? library.characters : library.worlds;
    for (const item of entries) {
      const card = slot(item, () => {
        if ("avatar" in item) character = item;
        else world = item;
        home();
      }, "savedAt" in item && item.savedAt > 0 && item.id === library.selectedWorld);
      card.setAttribute("aria-pressed", String(item.id === selected));
      list.append(card);
    }
    pane.append(list, button(people ? "New character" : "New world", () => create(people)));
    if (!people) pane.append(button("Import world", receive, "link"));
  }

  function create(people: boolean) {
    clear(people ? "New character" : "New world");
    const form = element("form", "form");
    const label = element("label", "field", people ? "Character name" : "World name");
    const name = element("input", "input");
    name.required = true;
    name.maxLength = 32;
    name.autocomplete = "off";
    label.append(name);
    form.append(label);
    if (people) {
      const options = element("div", "animals");
      const animals = library.knownAnimals();
      const selected = element("strong", "label");
      const select = (id: string) => {
        avatar = id;
        selected.textContent = findCreatureKind(id).name;
        for (const b of options.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.avatar === id));
        scene(ctx, avatar, 0);
      };
      for (const id of animals) {
        const b = button("", () => select(id), "animal");
        b.setAttribute("aria-label", findCreatureKind(id).name);
        b.dataset.avatar = id;
        b.append(icon({ ...character, avatar: id }));
        options.append(b);
      }
      select(animals.includes(avatar) ? avatar : animals[0] ?? "bunny");
      form.append(selected, options);
    }
    const done = element("button", "play", people ? "Create character" : "Create world");
    form.append(done);
    form.onsubmit = event => {
      event.preventDefault();
      try {
        if (people) character = library.createCharacter(name.value.trim(), avatar);
        else world = library.createWorld(name.value.trim());
        home();
      } catch (reason) { error(reason); }
    };
    pane.append(form);
    name.focus({ preventScroll: true });
  }

  function receive() {
    clear("Import world");
    const current = page;
    const file = element("input", "file");
    const text = element("textarea", "input");
    text.placeholder = "Paste a world code here";
    text.setAttribute("aria-label", "World code");
    text.spellcheck = false;
    file.type = "file";
    file.accept = ".json,.txt,application/json,text/plain";
    file.setAttribute("aria-label", "World file");
    const loadCopy = button("Import copy", () => {
      try {
        world = library.importWorld(text.value.trim());
        home();
        status.textContent = "Imported " + world.name + " as a separate world.";
      } catch (reason) { error(reason); }
    }, "play");
    file.onchange = async () => {
      const source = file.files?.[0];
      if (!source) return;
      loadCopy.disabled = true;
      text.disabled = true;
      file.disabled = true;
      text.value = "";
      try {
        text.value = await source.text();
        if (page === current) status.textContent = "Ready to import " + source.name + ".";
      } catch {
        if (page === current) status.textContent = "Could not read this file. Try the world code instead.";
      } finally {
        loadCopy.disabled = false;
        text.disabled = false;
        file.disabled = false;
        file.value = "";
      }
    };
    pane.append(element("p", "note", "Choose a file or paste a code. Your other worlds stay as they are."), file, text, loadCopy);
  }

  function share() {
    let code: string;
    try { code = library.shareWorld(world.id); }
    catch (reason) { error(reason); return; }
    clear("Share world");
    const current = page;
    const text = element("textarea", "input");
    text.readOnly = true;
    text.value = code;
    text.setAttribute("aria-label", "World code");
    text.spellcheck = false;
    const copy = button("Copy code", async () => {
      text.focus();
      text.select();
      try {
        await navigator.clipboard.writeText(code);
        if (page === current) status.textContent = "World code copied.";
      } catch {
        if (page === current) status.textContent = "Use Copy on the selected world code.";
      }
    });
    const download = button("Download world", () => {
      try { downloadWorld(world.name, code); }
      catch { status.textContent = "Download unavailable. Copy the code instead."; }
    }, "play");
    pane.append(element("strong", "name", world.name),
      element("p", "note", "Send a friend this file or code. They can use Import world to play their own copy and send it back. Your character stays here."),
      download, text, copy);
  }

  function load() {
    if (busy) return;
    busy = true;
    clear();
    const since = performance.now();
    pane.setAttribute("aria-busy", "true");
    pane.append(element("h3", "title", "Loading " + world.name + "…"), element("div", "track"),
      element("p", "note", "Getting the garden ready for " + character.name + "."));
    loadFrame = requestAnimationFrame(() => {
      if (disposed) return;
      timer = window.setTimeout(() => {
        if (disposed) return;
        try {
          const data = library.open(character.id, world.id);
          start(data);
        } catch (reason) {
          busy = false;
          home();
          error(reason);
        }
      }, motion.matches ? 0 : Math.max(0, 380 - (performance.now() - since)));
    });
  }

  root.onkeydown = event => {
    if (event.key === "Escape" && !busy && pane.querySelector(".fgst-start__back")) home();
  };
  home();
  return () => {
    disposed = true;
    page++;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(loadFrame);
    clearTimeout(timer);
    root.remove();
  };
}
