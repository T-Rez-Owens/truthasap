import { DEFAULT_LEVEL, EFFECT_IDS, EFFECTS, GROUPS, type EffectGroup, type EffectId } from "./effects";
import type { SaveData } from "./save";
import "./mixer.css";

interface MixerActions {
  preview: (id: EffectId) => boolean;
  music: (volume: number) => void;
  toggle: () => void;
  close: () => void;
  change: () => void;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text = "") {
  const node = document.createElement(tag);
  node.className = "fgst-mixer__" + name;
  node.textContent = text;
  return node;
}

function button(name: string, text: string, click: () => void) {
  const node = element("button", name, text);
  node.type = "button";
  node.addEventListener("click", click);
  return node;
}

function slider(label: string, name: string, value: number, max: number, change: (n: number) => void) {
  const pitch = label === "Pitch";
  const control = element("label", "control", label);
  const readout = element("span", "value");
  const input = element("input", "slider");
  input.type = "range";
  input.min = pitch ? "-12" : "0";
  input.max = String(max);
  input.setAttribute("aria-label", name);
  function set(n: number) {
    input.value = String(n);
    const signed = n > 0 ? "+" + n : String(n);
    readout.textContent = pitch ? signed + " st" : n + "%";
    input.setAttribute("aria-valuetext", pitch ? signed + (Math.abs(n) === 1 ? " semitone" : " semitones") : n + "%");
  }
  set(value);
  input.addEventListener("input", () => {
    const n = input.valueAsNumber;
    set(n);
    change(n);
  });
  control.append(readout, input);
  return { control, input, set };
}

export function openMixer(root: HTMLElement, save: SaveData, group: EffectGroup, actions: MixerActions): HTMLDialogElement {
  const mix = save.effectMix;
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-mixer";
  dialog.setAttribute("aria-label", "Sound mixer");
  dialog.addEventListener("close", () => {
    dialog.remove();
    actions.close();
  }, { once: true });
  // Arrow keys should adjust a slider without also moving the miner.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("keyup", (event) => event.stopPropagation());

  const status = element("p", "status");
  status.setAttribute("role", "status");
  function hint(message = "Tap a play button or release a slider to listen. Pitch uses semitones (st).") {
    status.textContent = !save.sound ? "Sound is off. Turn it on to hear previews."
      : !mix.volume ? "Effects are muted. Raise All effects to hear previews."
      : message;
  }

  const header = element("div", "header");
  const toggle = button("sound", "", () => {
    actions.toggle();
    actions.change();
    refreshSound();
  });
  function refreshSound() {
    toggle.textContent = save.sound ? "Sound on" : "Sound off";
    toggle.setAttribute("aria-pressed", String(save.sound));
    hint();
  }
  refreshSound();
  const done = button("done", "Done", () => dialog.close());
  done.autofocus = true;
  header.append(element("h2", "title", "Sound mixer"), toggle, done);

  const masters = element("div", "masters");
  const music = slider("Music", "Music volume", Math.round(save.musicVolume * 100), 100, (n) => {
    actions.music(n / 100);
    actions.change();
  });
  const effects = slider("All effects", "All effects volume", Math.round(mix.volume * 100), 100, (n) => {
    mix.volume = n / 100;
    actions.change();
    hint();
  });
  masters.append(music.control, effects.control);

  function row(id: EffectId) {
    const item = element("div", "row");
    const name = EFFECTS[id].name;
    const level = mix.levels[id] ?? DEFAULT_LEVEL;
    function preview() {
      if (actions.preview(id)) hint();
      else if (mix.levels[id]?.volume === 0) hint(name + " is muted. Raise its volume to listen.");
      else hint("Audio unavailable. Check your browser’s sound settings.");
    }
    const play = button("preview", name, preview);
    play.setAttribute("aria-label", "Preview " + name);
    play.title = "Preview " + name;
    const reset = button("reset", "Reset", () => {
      volume.set(100);
      pitch.set(0);
      apply();
      hint(name + " is back to its original volume and pitch.");
    });
    reset.setAttribute("aria-label", "Reset " + name);
    reset.disabled = !mix.levels[id];

    // Change only this row, preserving the user's scroll, focus and drag.
    function apply() {
      const v = volume.input.valueAsNumber / 100;
      const p = pitch.input.valueAsNumber;
      if (v === DEFAULT_LEVEL.volume && p === DEFAULT_LEVEL.pitch) delete mix.levels[id];
      else mix.levels[id] = { volume: v, pitch: p };
      reset.disabled = !mix.levels[id];
      actions.change();
    }
    const volume = slider("Volume", name + " volume", Math.round(level.volume * 100), 200, apply);
    const pitch = slider("Pitch", name + " pitch", level.pitch, 12, apply);
    volume.input.addEventListener("change", preview);
    pitch.input.addEventListener("change", preview);
    item.append(play, volume.control, pitch.control, reset);
    return item;
  }

  const tabs = element("div", "tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Sound effects");
  const list = element("div", "list");
  list.id = "fgst-mixer-effects";
  list.setAttribute("role", "tabpanel");
  const buttons = GROUPS.map((category, i) => {
    const tab = button("tab", category, () => select(category));
    tab.id = "fgst-mixer-tab-" + category;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", list.id);
    tab.addEventListener("keydown", (event) => {
      const index = event.key === "ArrowRight" ? (i + 1) % GROUPS.length
        : event.key === "ArrowLeft" ? (i + GROUPS.length - 1) % GROUPS.length
        : event.key === "Home" ? 0 : event.key === "End" ? GROUPS.length - 1 : -1;
      if (index < 0) return;
      event.preventDefault();
      select(GROUPS[index]!);
      buttons[index]!.focus();
    });
    return tab;
  });
  function select(category: EffectGroup) {
    buttons.forEach((tab, i) => {
      const selected = GROUPS[i] === category;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute("aria-selected", String(selected));
      if (selected) list.setAttribute("aria-labelledby", tab.id);
    });
    list.replaceChildren(...EFFECT_IDS.filter((id) => EFFECTS[id].group === category).map(row));
    list.scrollTop = 0;
    hint();
  }
  tabs.append(...buttons);
  select(group);
  dialog.append(header, masters, tabs, status, list);
  root.append(dialog);
  dialog.showModal();
  return dialog;
}
