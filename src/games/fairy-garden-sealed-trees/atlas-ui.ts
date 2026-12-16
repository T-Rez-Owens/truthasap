import {
  PORTS, PROJECTS, projectHint, DRIVES, KITS, EMBER, LAST_ISLAND, ISLAND_TRIPS, buildSite, capacity, hasPrice,
  hasExtraSite, islandComplete, openRoute, outputRate, routeCost, routeReady,
  scale, sendShip, spaceUnlocked, total, tune, upgradeDrive, type Price, type Site,
} from "./atlas";
import { chartHit, chartRoute, drawChart } from "./atlas-art";
import { drawPort, portHit } from "./port-art";
import { MAX_CHUTE } from "./chute";
import { mountCircuits } from "./circuits-ui";
import { mountExpansion } from "./expansion-ui";
import { mountSoil } from "./soil-ui";
import { BLUE_STARTER, soilSource, soilUnlocked } from "./soil";
import { PEACH_GOAL, peachRate } from "./meadow";
import { GEM_LADDER } from "./palette";
import type { SaveData } from "./save";
import type { World } from "./world";
import "./atlas.css";

const VIEWS = {
  islands: "Islands", space: "Space", circuits: "Splitters & circuits", soil: "Gem soil", land: "Auto expansion",
};
export type AtlasView = keyof typeof VIEWS;
export interface AtlasPanel { frame(time: number): void; close(): void }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, value = "") {
  const node = document.createElement(tag);
  node.className = "atlas-" + name;
  node.textContent = value;
  return node;
}
function btn(name: string, label: string, action: () => void) {
  const node = el("button", name, label);
  node.type = "button";
  node.onclick = action;
  return node;
}
function price(cost: Price) {
  return Object.entries(cost).filter(([, n]) => n).map(([k, n]) => n + " " + k).join(" · ");
}
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const fmt = (n: number) => number.format(n);

export function openAtlas(root: HTMLElement, save: SaveData, world: World, view: AtlasView, room: () => number,
  change: () => void, close: (visit?: number) => void, initialIndex?: number): AtlasPanel {
  const atlas = save.atlas;
  const panel = el("dialog", "dialog");
  panel.classList.add("fgst-works");
  panel.setAttribute("aria-label", "World atlas and gem works");
  const header = el("header", "header");
  const title = el("h2", "title");
  const bag = el("span", "bag");
  const done = btn("done", "Back to garden", () => panel.close());
  header.append(title, bag, done);
  const nav = el("nav", "nav");
  nav.setAttribute("aria-label", "Travel and production");
  const body = el("div", "body");
  const tabs = (Object.keys(VIEWS) as AtlasView[]).map(key => {
    const b = btn("nav-tab", VIEWS[key], () => show(key));
    nav.append(b);
    return { key, b };
  });
  panel.append(header, nav, body);
  root.append(panel);
  let destination: number | undefined;
  let selected = 0, visiting = false, site = 4;
  let render = (_time: number) => {};
  let refresh = () => {};
  let last = -1;
  let lastDraw = -1;
  let time = 0;

  const waitingForBlue = () => !!world.meadow && !world.meadow.blue;
  let early = waitingForBlue();
  function show(key: AtlasView, requested?: number): void {
    early = waitingForBlue();
    if (key === "space" && !spaceUnlocked(atlas)) return show("islands", LAST_ISLAND);
    if (key !== "islands" && key !== "space" && key !== "land" && waitingForBlue()) return show("islands", 0);
    view = key;
    const map = key === "islands" || key === "space";
    title.textContent = map ? "World atlas" : early ? "Mud play" : "Gem works";
    panel.dataset.view = key;
    for (const tab of tabs) tab.b.setAttribute("aria-pressed", String(tab.key === key));
    body.replaceChildren();
    body.scrollTop = 0;
    render = () => {};
    visiting = false;
    if (map) {
      const start = key === "space" ? EMBER : 0;
      const region = atlas.routes.slice(start, start ? PORTS.length : EMBER);
      selected = requested !== undefined && region[requested - start]
        ? requested : start + Math.max(0, region.map(r => r.unlocked).lastIndexOf(true));
      mountTravel();
    } else if (key === "circuits") {
      refresh = mountCircuits(body, save.circuits, save.gemsToPlace, change, room,
        level => soilUnlocked(save, level), level => soilSource(save, level).name);
    } else if (key === "soil") {
      refresh = mountSoil(body, save, world, change);
    } else {
      refresh = mountExpansion(body, save.expansion, save.circuits, world, change, () => show("circuits"), save);
    }
    update();
  }

  function mountTravel() {
    const grid = el("div", "grid");
    const image = el("div", "image");
    const canvas = el("canvas", "chart");
    const ctx = canvas.getContext("2d")!;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(800 * ratio);
    canvas.height = Math.round(540 * ratio);
    ctx.scale(canvas.width / 800, canvas.height / 540);
    const chartTabs = el("div", "places");
    const side = el("section", "side");
    const ledger = el("div", "ledger");
    const options = el("div", "options");
    const feedback = el("div", "message");
    feedback.setAttribute("role", "status");
    const pace = el("span", "stat");
    const overview = el("div", "overview");
    overview.append(el("span", "stat", view === "space" ? "Garden planet" : "One world · 6 islands"), pace);
    image.append(chartTabs, canvas, overview);
    side.append(ledger, options, feedback);
    grid.append(image, side);
    body.append(grid);

    function select(index: number, visit = false) {
      if (index === PORTS.length) { destination = -1; return panel.close(); }
      if (visit && index < EMBER && (atlas.routes[index]?.trips || atlas.routes[index]?.suitReady)) {
        destination = index;
        return panel.close();
      }
      if (index < EMBER) visit = false;
      selected = index;
      visiting = visit;
      site = 4;
      feedback.textContent = "";
      controls();
    }
    canvas.onclick = e => {
      const box = canvas.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width * 800;
      const y = (e.clientY - box.top) / box.height * 540;
      if (visiting) {
        const target = portHit(x, y);
        if (target !== null) { site = target; controls(); }
      } else {
        const target = chartHit(x, y, selected);
        if (target !== null) select(target, target === selected && atlas.routes[target]?.unlocked);
      }
    };
    render = t => {
      const here = atlas.routes[selected]!;
      if (visiting) {
        const sites: string[] = [...here.sites];
        for (const kit of [...here.queue, ...here.kits]) sites[kit.site] = "pending";
        drawPort(ctx, selected, sites, site, t, here.color);
      } else {
        drawChart(ctx, atlas.routes.map((_, i) => chartRoute(atlas, i)), selected, t);
      }
    };

    let sync = () => {};
    function controls() {
      const port = PORTS[selected]!;
      const route = atlas.routes[selected]!;
      const gem = GEM_LADDER[route.specialty]!;
      const region = PORTS.map((_, i) => i).filter(i => (i >= EMBER) === (view === "space"));
      const pine = selected === 0 && world.meadow;
      chartTabs.replaceChildren();
      if (visiting) {
        chartTabs.append(btn("place", "‹ Route map", () => select(selected)), el("strong", "current", port.name));
      } else {
        for (const i of region) {
          const place = PORTS[i]!;
          const tab = btn("place", place.name, () => select(i));
          tab.setAttribute("aria-pressed", String(i === selected));
          chartTabs.append(tab);
        }
      }
      canvas.setAttribute("aria-label", visiting ? port.name + " settlement. Choose a site below." : "Select a destination or return to Garden Isle");
      const heading = el("div", "heading");
      heading.append(el("span", "eyebrow", port.vehicle + "  /  " + (selected < EMBER ? "Island " + (selected + 2) + " of 6" : "Planet " + (selected - LAST_ISLAND))),
        el("h3", "name", port.name));
      const status = el("strong", "status");
      const progress = el("progress", "progress");
      progress.setAttribute("aria-label", "Trip progress");
      progress.max = 1;
      const detail = el("div", "detail");
      ledger.replaceChildren(heading, status, progress, detail);
      options.replaceChildren();
      const checks: (() => void)[] = [];
      const button = (label: string, cost: Price, enabled: () => boolean, run: () => boolean, message: string) => {
        const b = btn("buy", label, () => {
          if (!run()) return update();
          change();
          feedback.textContent = message;
          controls();
        });
        b.append(el("span", "price", price(cost) || "Free"));
        checks.push(() => { b.disabled = !enabled() || !hasPrice(world, save, cost); });
        options.append(b);
      };
      const note = (text: string) => options.append(el("p", "note", text));
      const stage = () => route.suitReady ? "suit" : route.unlocked ? "open" : route.build ? "building" : "locked";
      const showing = stage();
      if (selected === LAST_ISLAND) {
        const goal = el("p", "need");
        options.append(goal);
        checks.push(() => {
          const built = route.farmed || hasExtraSite(route);
          goal.textContent = spaceUnlocked(atlas) ? "Space unlocked! Open Space to travel to Ember."
            : `Unlock space at Sparkle Land · ${Math.min(route.trips, ISLAND_TRIPS)}/${ISLAND_TRIPS} trips · ${built ? "✓ Harvested" : "Harvest grass here."}`;
        });
      }
      if (route.suitReady) {
        progress.hidden = true;
        status.textContent = "Bunny suit ready";
        note("Wear your new ears and hop into the portal at the Gem pool.");
        options.append(btn("primary", "Go to the Gem pool", () => select(selected, true)));
      } else if (route.build) {
        progress.hidden = false;
        note("Back in the garden you can watch your dwarf reach the work site and build.");
        options.append(btn("primary", "Watch construction", () => { destination = selected; panel.close(); }));
        checks.push(() => {
          const job = route.build!;
          status.textContent = !job.worker ? "Waiting for a free dwarf" : job.progress ? "Building · " + Math.floor(job.progress * 100) + "%" : "Dwarf on the way";
          progress.value = job.progress;
          detail.textContent = "Materials reserved · " + port.vehicle;
        });
      } else if (!route.unlocked) {
        const cost = routeCost(selected, world);
        progress.hidden = true;
        status.textContent = gem.name + (selected < EMBER ? " soil · " : " gems · ") + port.material;
        if (pine) note(`Harvest ${PEACH_GOAL} grass in one minute at home. The first boat back unlocks machines and Gem works with ${BLUE_STARTER} free Blue soil for bigger harvests.`);
        else if (selected < EMBER) note("The first return lets dwarfs mine " + gem.name + " gems. Grind them into soil to grow more grass.");
        else note("Ship " + gem.name + " gems and " + port.material + " back to the garden.");
        const hint = el("p", "need");
        options.append(hint);
        button(PROJECTS[selected] ?? "Build rocket route", cost,
          () => routeReady(atlas, selected, world), () => openRoute(atlas, selected, world, save),
          selected < EMBER ? "Your dwarf has the materials." : "Rocket launched!");
        checks.push(() => {
          hint.textContent = pine && !pine.peachReady ? `${peachRate(pine)} / ${PEACH_GOAL} grass in the last minute.`
            : projectHint(atlas, selected, world) || (hasPrice(world, save, cost) ? "Ready to build." : "Gather the materials below to start.");
          detail.textContent = "Round trip " + (2 * port.seconds) + "s · " + port.load + " gems per load";
        });
      } else if (visiting) {
        const kit = [...route.queue, ...route.kits].find(k => k.site === site);
        const current = route.sites[site]!;
        const names = { works: port.industry, windmill: "Windmill", depot: "Depot", empty: "Open ground" };
        const siteSelect = el("select", "select");
        siteSelect.setAttribute("aria-label", "Building site");
        route.sites.forEach((kind, i) => {
          const pending = [...route.kits, ...route.queue].find(k => k.site === i);
          siteSelect.append(new Option("Site " + (i + 1) + " · " + (pending ? "In transit" : names[kind]), String(i)));
        });
        siteSelect.value = String(site);
        siteSelect.onchange = () => { site = Number(siteSelect.value); controls(); };
        options.append(siteSelect);
        if (kit) note("The " + names[kit.kind] + " kit will be installed on arrival. Keep the route running.");
        else if (current === "empty") {
          const labels = { works: port.industry + " · +1 producer", windmill: "Windmill · boost neighbors", depot: "Depot · +" + fmt(port.load * scale(route)) + " cargo" };
          for (const kind of Object.keys(KITS) as Site[]) {
            button(labels[kind], KITS[kind], () => true, () => buildSite(route, site, kind, world, save),
              names[kind] + " kit booked for the next departure.");
          }
          note("Windmills add one producer for each factory touching a side. Choose the site carefully. Buildings are permanent.");
        } else {
          note("Tap a + to build. Each factory makes your export color. Add depots to carry more and windmills beside factories for faster production.");
        }
        options.append(btn("secondary", "Return to route", () => select(selected)));
      } else {
        const actions = el("div", "actions");
        const auto = btn("secondary", route.auto ? "Pause after trip" : "Run on Auto", () => {
          route.auto = !route.auto;
          if (route.auto) sendShip(route);
          change();
          controls();
        });
        progress.hidden = false;
        const visit = btn("primary", "Visit " + port.name, () => select(selected, true));
        checks.push(() => { visit.disabled = selected < EMBER && !route.trips; });
        actions.append(visit, auto);
        if (selected < EMBER) {
          const tip = el("p", "note");
          options.append(tip);
          checks.push(() => {
            tip.textContent = !route.trips ? "The first return opens the crossing." : route.farmed ?
              "Native harvest bonus active. Your island is linked to the garden." :
              "Visit the island and harvest grass. Plan fields, roads and belts here just like at home.";
          });
        }
        if (!route.auto) {
          const one = btn("secondary", "Send once", () => { if (sendShip(route)) { change(); controls(); } });
          checks.push(() => { one.disabled = route.phase !== "home" || !!total(route.hold); });
          actions.append(one);
        }
        const colors = el("label", "export", "Export color");
        const color = el("select", "select");
        for (const i of route.colors) {
          color.append(new Option(GEM_LADDER[i]!.name + (i === route.specialty ? " · native ×2" : ""), String(i)));
        }
        color.value = String(route.color);
        color.onchange = () => {
          if (tune(route, Number(color.value))) {
            change();
            feedback.textContent = "New production changed. Stored gems keep their color.";
            update();
          }
        };
        colors.append(color);
        const first = el("div", "need");
        options.append(actions, colors, first);
        checks.push(() => {
          const doses = pine && pine.blue ? BLUE_STARTER - save.soilSpent[4]! : 0;
          let message = doses > 0 ? `Blue unlocked! Use ${doses} free Blue soil to grow more grass. ` : "";
          if (route.phase === "home" && total(route.hold)) {
            message += "Tray full. Run the chute or send " + GEM_LADDER[route.hold.findIndex(n => n > 0)]!.name + " to the grinder.";
          } else if (!message) {
            message = soilUnlocked(save, route.specialty) ? gem.name + " soil unlocked. Grind gems and paint your fields to grow more grass."
              : "First return unlocks " + gem.name + " soil.";
          }
          first.textContent = message;
        });
        const shortcuts = el("div", "actions");
        shortcuts.append(btn("link", "Grind gems", () => show("circuits")), btn("link", "Paint soil", () => show("soil")));
        options.append(shortcuts);
        checks.push(() => { shortcuts.hidden = waitingForBlue(); });
        const drive = DRIVES[route.drive];
        if (drive) {
          button("Star drive ×" + fmt(scale(route) * 8), drive, () => !!atlas.routes[EMBER]?.trips && save.chuteRank === MAX_CHUTE,
            () => upgradeDrive(atlas, selected, world, save), "Star drive online. Overflow merges into wish stars.");
          const why = el("p", "note");
          options.append(why);
          checks.push(() => {
            why.textContent = (!atlas.routes[EMBER]?.trips || save.chuteRank !== MAX_CHUTE)
              ? "Requires one Ember return and a fully upgraded chute."
              : "Multiplies output and cargo. Automatically merges excess gems when the tray is full.";
          });
        } else note("Star drive ×512 · Overflow merges into wish stars.");
      }
      const original = route.sites.join();
      sync = () => {
        if (stage() !== showing) return controls();
        if (visiting && original !== route.sites.join()) return controls();
        if (route.unlocked) {
          const hold = total(route.hold);
          const eta = Math.ceil(port.seconds - route.elapsed);
          status.textContent = route.phase === "home" ? hold ? fmt(hold) + " waiting to unload" : "Docked at Garden Isle"
            : route.phase === "out" ? "Outbound · " + route.kits.length + " kits · " + eta + "s"
            : "Returning · " + fmt(hold) + " gems + " + port.yield + " " + port.material + " · " + eta + "s";
          progress.value = route.phase === "home" ? 1 : (route.phase === "back" ? 0.5 : 0) + route.elapsed / (2 * port.seconds);
          const cap = capacity(route, port);
          const rate = outputRate(route);
          detail.textContent = fmt(route.trips) + " trips · " + fmt(route.delivered) + " gems delivered\n" +
            fmt(rate) + "/s produced · " + fmt(cap) + " per load · " + fmt(total(route.stock)) + " stored" +
            (islandComplete(atlas, selected) ? "\n✓ Island complete" : "");
        }
        for (const check of checks) check();
      };
      render(time);
      sync();
    }
    refresh = () => {
      let rate = 0;
      for (const [i, r] of atlas.routes.entries()) {
        if (!r.auto || !r.unlocked || (r.phase === "home" && total(r.hold))) continue;
        const p = PORTS[i]!;
        rate += Math.min(outputRate(r), capacity(r, p) / (2 * p.seconds));
      }
      pace.textContent = "Auto capacity " + fmt(rate) + (rate === 1 ? " gem/s" : " gems/s");
      sync();
    };
    controls();
  }

  function update() {
    if (view === "land" && early !== waitingForBlue()) return show("land");
    for (const { key, b } of tabs) {
      b.hidden = key !== "islands" && key !== "space" && key !== "land" && waitingForBlue();
      if (key === "space") b.textContent = spaceUnlocked(atlas) ? "Space" : "Space · Finish Island 6";
    }
    bag.textContent = fmt(save.metal) + " metal · " + fmt(world.wood) + " wood · " + fmt(world.plans) + " plans";
    refresh();
  }
  panel.addEventListener("close", () => { panel.remove(); close(destination); }, { once: true });
  show(view, initialIndex);
  panel.showModal();
  return {
    close: () => panel.close(),
    frame(t) {
      time = t;
      if (t - lastDraw >= 1 / 30) { render(t); lastDraw = t; }
      if (t - last >= .2) { update(); last = t; }
    },
  };
}
