import { gardenTip, suggestedTopic, TOPICS, type AdviceState, type Destination, type Topic } from "./friend-advice";

type Chat = {
  id: string;
  name: string;
  portrait: (ctx: CanvasRenderingContext2D) => void;
  go: (target: Destination, island?: number) => void;
  chapter?: { label: string; play: () => void };
  hello: string;
};

export function openAdvice(root: HTMLElement, state: AdviceState, friend: Chat) {
  const dialog = document.createElement("dialog");
  dialog.className = "fgst-journal advice";
  dialog.setAttribute("aria-label", "Advice from " + friend.name);
  dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
  function button(label: string, click: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = click;
    return b;
  }
  function close() {
    dialog.close();
    dialog.remove();
  }
  const header = document.createElement("header");
  const canvas = document.createElement("canvas");
  canvas.width = 180;
  canvas.height = 168;
  friend.portrait(canvas.getContext("2d")!);
  const intro = document.createElement("div");
  const who = document.createElement("h2");
  who.textContent = friend.name;
  const hello = document.createElement("p");
  hello.textContent = friend.hello;
  intro.append(who,hello);
  header.append(canvas,intro);
  const topics = document.createElement("div");
  topics.className = "topics";
  const answer = document.createElement("div");
  answer.setAttribute("aria-live","polite");
  const stat = document.createElement("strong");
  const line = document.createElement("p");
  answer.append(stat,line);
  const go = button("", () => {});
  go.className = "explore";
  function ask(topic: Topic) {
    state.save.journey.lastTip[friend.id] = topic;
    const tip = gardenTip(state, topic, friend.id);
    for (const b of topics.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.textContent === topic));
    stat.textContent = tip.stat;
    line.textContent = "“" + tip.line + "”";
    go.textContent = tip.label;
    go.onclick = () => { close(); friend.go(tip.target, tip.island); };
  }
  for (const topic of TOPICS) topics.append(button(topic, () => ask(topic)));
  const footer = document.createElement("footer");
  if (friend.chapter) footer.append(button(friend.chapter.label, () => { close(); friend.chapter?.play(); }));
  footer.append(button("Back", close));
  dialog.append(header,topics,answer,go,footer);
  dialog.onclose = () => dialog.remove();
  root.append(dialog);
  ask(suggestedTopic(friend.id,state));
  dialog.showModal();
}
