import { drawCreature } from "./draw";
import { findCreatureKind } from "./creatures";
import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import {
  roster,
  judge,
  brief,
  singers,
  specs,
  runner,
  tap,
  step,
  record,
  gates,
  type Derby,
  type Runner,
} from "./derby";
import { Gate, Racer, Valley, paints } from "./derby-art";
import { DerbySong } from "./derby-audio";
import "./derby.css";

type Props = {
  autoplay: boolean;
  initial: Derby;
  found: string[];
  save: (d: Derby) => boolean;
  audio: () => AudioContext | null;
  volume: number;
  close: () => void;
};
const shapes = ["Round", "Gothic", "Scallop"],
  gems = ["Sapphire", "Amber", "Sunstone", "Amethyst"];
const timing = (s: number) => s.toFixed(3) + " s";
const speed = (v: number) => (v * 3.6).toFixed(1) + " km/h";
const pages = ["Arch", "Car", "Race", "Band"];
function Portrait({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, 100, 90);
      drawCreature(ctx, findCreatureKind(id), 50, 56, 33, 0, { facing: 1, hop: 0, happy: true });
    }
  }, [id]);
  return (
    <canvas
      ref={ref}
      width="100"
      height="90"
      aria-hidden="true"
      style={{ width: 40, height: 36, verticalAlign: "middle", margin: "-7px 5px -7px -6px" }}
    />
  );
}
function Picks({
  title,
  items,
  value,
  choose,
}: {
  title: string;
  items: string[];
  value: number;
  choose: (n: number) => void;
}) {
  return (
    <div className="pw-pick">
      <b>{title}</b>
      <div>
        {items.map((label, i) => (
          <button key={label} aria-pressed={value === i} onClick={() => choose(i)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
function fresh(d: Derby, index: number) {
  return { you: runner(d.car), ai: runner(roster[index]!), clock: -3, feedback: "", until: 0, done: false };
}
function Festival({ autoplay, initial, found, save, audio, volume, close }: Props) {
  const [d, set] = useState(initial),
    [page, show] = useState(0),
    [index, pick] = useState(
      Math.max(
        0,
        roster.findIndex((r) => !initial.wins.includes(r.id)),
      ),
    );
  const [warn, warning] = useState(false),
    [running, run] = useState(false),
    [result, finish] = useState(false);
  const [, refresh] = useState(0);
  const [songState, status] = useState("Play song");
  const song = useRef<DerbySong | null>(null);
  const race = useRef(fresh(d, index));
  const friend = roster[index]!,
    a = d.arch,
    c = d.car,
    b = brief(d.year),
    check = judge(a, d.year);
  const group = singers(d, found);
  const { you, ai, clock, feedback, until } = race.current;
  const complete = d.wins.length === roster.length;
  const update = (next: Derby) => {
    set(next);
    warning(!save(next));
  };
  const sync = (next: Derby, cue?: number) => {
    const player = song.current;
    if (!player) return;
    status("Loading…");
    player
      .sync(next, found, cue)
      .then(() => {
        if (song.current === player) status("Stop song");
      })
      .catch(() => {
        if (song.current === player) {
          player.stop();
          song.current = null;
          status("Retry song");
        }
      });
  };
  function preview(cue: number) {
    if (!song.current) {
      const ctx = audio();
      if (!ctx) {
        status("Audio unavailable");
        return;
      }
      song.current = new DerbySong(ctx, volume || 0.6);
    }
    sync(d, cue);
  }
  function music() {
    if (song.current) {
      song.current.stop();
      song.current = null;
      status("Play song");
      return;
    }
    const ctx = audio();
    if (!ctx) {
      status("Audio unavailable");
      return;
    }
    song.current = new DerbySong(ctx, volume || 0.6);
    sync(d);
  }
  useEffect(() => {
    if (autoplay) preview(0);
    return () => song.current?.stop();
  }, []);
  function go(n: number, i = index) {
    if (running) return;
    pick(i);
    show(n);
    finish(false);
    race.current = fresh(d, i);
  }
  function start() {
    race.current = fresh(d, index);
    finish(false);
    run(true);
  }
  function hit() {
    const r = race.current;
    if (r.done) return;
    const i = r.you.marks.length;
    tap(r.you, r.clock);
    if (r.you.marks.length === i) return;
    const q = r.you.marks[i]!;
    r.feedback = q > 0.83 ? "Perfect!" : q > 0.43 ? "Great!" : "Early tap";
    r.until = r.clock + 0.68;
  }
  useEffect(() => {
    if (!running) return;
    const r = race.current;
    document.querySelector(".pw-dialog")?.scrollTo(0, 0);
    let last = performance.now(),
      lag = 0,
      frame = 0;
    const key = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) hit();
      }
    };
    const tick = (now: number) => {
      lag += document.hidden ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      while (lag >= 1 / 120) {
        lag -= 1 / 120;
        r.clock += 1 / 120;
        if (r.clock >= 0) {
          step(r.you, 1 / 120);
          step(r.ai, 1 / 120, friend.skill);
        }
      }
      refresh((n) => n + 1);
      if (r.you.finish && r.ai.finish) {
        if (r.done) return;
        r.done = true;
        const next = record(d, friend.id, r.you, r.ai);
        if (check.won && d.lastArchWin !== d.year) {
          next.medals++;
          next.lastArchWin = d.year;
        }
        update(next);
        finish(true);
        run(false);
        sync(next);
      } else frame = requestAnimationFrame(tick);
    };
    window.addEventListener("keydown", key, true);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key, true);
    };
  }, [running]);
  const choices = (title: string, items: string[], value: number, choose: (n: number) => void) => (
    <Picks {...{ title, items, value, choose }} />
  );
  const arch = (edits: Partial<typeof a>) => update({ ...d, arch: { ...a, ...edits } });
  const tune = (edits: Partial<typeof c>) => update({ ...d, car: { ...c, ...edits } });
  const active = page === 2 && (running || result);
  const gate = page === 0 || check.won ? a : b;
  const road = Math.min(160, Math.max(you.x, ai.x));
  const camera = Math.max(0, road * 16 - 395);
  const next = gates[you.marks.length],
    delta = next === 0 ? clock : ((you.x - (next ?? 200)) / you.spec.window) * 0.58;
  const green = next !== undefined && Math.abs(delta) < 0.3;
  const messages = [
    "Shape a stone arch. Win four seals to put it over both lanes.",
    "Carve petrified wood, fit your wheels and set the ballast.",
    "Finish a race to make a friend. Beat all five for the cup.",
    "Each new friend adds a voice to the same recording.",
  ];
  function split(r: Runner) {
    return r.split.map((v, i) => (
      <span key={i}>
        {[48, 108, 160][i]} m · {speed(v)}
      </span>
    ));
  }
  return (
    <div className="pw">
      <header>
        <div>
          <small>METAL MOUNTAIN　 /　 YEAR {d.year}</small>
          <h1>Petrified Wood Derby</h1>
        </div>
        <div>
          <button onClick={music}>
            {songState} · {group.length}/5
          </button>
          <button aria-label="Leave Derby" onClick={close}>
            ✕
          </button>
        </div>
      </header>
      {warn && <p role="alert">Progress is in memory only. Check browser storage before leaving.</p>}
      {songState === "Retry song" && <p role="alert">Couldn’t load the music. You can still race.</p>}
      <nav>
        {pages.map((label, i) => (
          <button key={label} disabled={running} aria-pressed={i === page} onClick={() => go(i)}>
            {i + 1}　{label}
          </button>
        ))}
      </nav>
      <div className={"pw-layout" + (active ? " pw-live" : "")}>
        <section>
          <svg
            className="pw-scene"
            viewBox="0 0 900 400"
            role="img"
            aria-label={
              active
                ? "Your car in the lower lane against " + friend.name
                : "Preview of the Derby arch and car"
            }
          >
            <Valley offset={camera * 0.23} />
            {active ? (
              <g>
                {[224, 339].map((y, i) => (
                  <g key={y}>
                    <rect y={y - 4} width="900" height="39" fill="#552b35" />
                    <rect y={y - 4} width="900" height="19" fill="#fc742e" />
                    <path d={"M0 " + y + "H900"} stroke="#ffcf5e" strokeWidth="5" />
                    <path
                      d={"M0 " + (y + 24) + "H900"}
                      strokeDasharray="32 23"
                      strokeDashoffset={camera}
                      stroke="#ba5742"
                      strokeWidth="5"
                    />
                    {[48, 108, 160].map((m) => (
                      <g key={m} transform={"translate(" + (m * 16 - camera + 172) + " " + y + ")"}>
                        <rect
                          x="-9"
                          y="-100"
                          width="18"
                          height="115"
                          fill={m === 160 ? "white" : "#4bf8cb"}
                          opacity=".7"
                        />
                        <rect x="-45" y="-106" width="90" height="26" rx="6" fill="#162537" />
                        <text textAnchor="middle" y="-87" fill="#fff1b9" fontSize="17">
                          {m === 160 ? "FINISH" : m + " m"}
                        </text>
                      </g>
                    ))}
                    <g
                      transform={
                        "translate(" +
                        (102 + Math.min(160, i ? you.x : ai.x) * 16 - camera) +
                        " " +
                        y +
                        ") scale(.76)"
                      }
                    >
                      <Racer c={i ? c : friend} spin={(i ? you.x : ai.x) * 61} />
                    </g>
                  </g>
                ))}
                <g transform={"translate(" + (138 - camera) + " 112) scale(.58)"}>
                  <Gate a={gate} />
                </g>
                <text
                  x="450"
                  y="80"
                  textAnchor="middle"
                  fontWeight="900"
                  stroke="#1e1c38"
                  strokeWidth="8"
                  paintOrder="stroke"
                  fontSize="57"
                  fill="#fff3bf"
                >
                  {result
                    ? you.finish < ai.finish
                      ? "You win!"
                      : friend.name + " wins"
                    : clock < -0.01
                      ? Math.ceil(-clock)
                      : clock < until
                        ? feedback
                        : clock < 0.6
                          ? "GO!"
                          : green
                            ? "NOW!"
                            : ""}
                </text>
              </g>
            ) : (
              <>
                <path d="M395 260H505L836 400H64Z" fill="#703933" />
                <path d="M395 260H445L409 400H78ZM455 260H505L822 400H491Z" fill="#fd7f35" />
                <path d="M395 260L78 400M505 260L822 400" stroke="#ffdb8a" strokeWidth="6" />
                <g
                  transform={page === 0 ? "translate(450 196) scale(1.08)" : "translate(450 164) scale(.84)"}
                >
                  <Gate
                    a={gate}
                    paint={
                      page === 0
                        ? (i) => arch({ inlay: a.inlay.map((v, k) => (k === i ? (v + 1) % 4 : v)) })
                        : undefined
                    }
                  />
                </g>
                <g
                  transform={page === 1 ? "translate(450 375) scale(3.06)" : "translate(322 371) scale(1.38)"}
                >
                  <Racer c={c} />
                </g>
                {page !== 1 && (
                  <g transform="translate(590 371) scale(1.38)">
                    <Racer c={friend} />
                  </g>
                )}
              </>
            )}
          </svg>
          {active ? (
            <>
              <div className="pw-board">
                <strong>YOU　{speed(you.v)}</strong>
                <span>{Math.min(160, Math.floor(you.x))} / 160 m</span>
                <strong>
                  {friend.name}　{speed(ai.v)}
                </strong>
              </div>
              {running && (
                <>
                  <div className="pw-meter" style={{ width: "calc(100% - 8px)" }}>
                    <i style={{ left: Math.min(99, Math.max(1, 50 + delta * 44)) + "%" }} />
                  </div>
                  <button
                    className={"pw-boost " + (green ? "hot" : "")}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      hit();
                    }}
                    onClick={(e) => {
                      if (!e.detail) hit();
                    }}
                  >
                    {next === undefined
                      ? "Coast to the finish"
                      : next === 0
                        ? "Launch on GO"
                        : "Boost at " + next + " m"}
                    　·　Tap or Space
                  </button>
                  <p>Lower lane · Hit the center of the green band. One tap per gate.</p>
                </>
              )}
              {result && (
                <>
                  <p>
                    <b>Radar · Your lane</b>
                  </p>
                  <div className="pw-board">{split(you)}</div>
                  <p>{friend.name}’s lane</p>
                  <div className="pw-board">{split(ai)}</div>
                </>
              )}
            </>
          ) : (
            <>
              <p>{messages[page]}</p>
              <div className="pw-board">
                <span>
                  🏆 {d.wins.length}/5 wins · {d.medals} arch {d.medals === 1 ? "medal" : "medals"}
                </span>
                <span>{d.best ? timing(d.best / 1000) : "No time yet"}</span>
                <span>{d.peak ? (d.peak / 10).toFixed(1) + " km/h" : "Radar ready"}</span>
              </div>
            </>
          )}
        </section>
        <aside>
          {page === 0 && (
            <>
              <h2>Arch contest · {check.score}/100</h2>
              <p>
                Lantern’s brief ·{" "}
                {check.won ? "Your arch leads the race!" : "Score 80 or Lantern’s arch starts the race."}
              </p>
              <div className="pw-tags">
                {[
                  shapes[b.shape],
                  "Span " + (b.span + 1) + "+",
                  "Rise " + (b.rise + 1) + "+",
                  gems[b.gem],
                  "Mirrored inlays",
                ].map((t, i) => (
                  <span key={i} className={check.marks[i] ? "earned" : ""}>
                    {check.marks[i] ? "✓ " : "○ "}
                    {t}
                  </span>
                ))}
              </div>
              {choices("Profile", shapes, a.shape, (shape) => arch({ shape }))}
              {choices("Stone", ["Slate", "Copper", "Jade"], a.stone, (stone) => arch({ stone }))}
              {choices("Crown", gems, a.gem, (gem) => arch({ gem }))}
              <div className="pw-range">
                {(["span", "rise"] as const).map((k) => (
                  <label key={k}>
                    {k} · {a[k] + 1}
                    <input
                      aria-label={k}
                      type="range"
                      min="0"
                      max="4"
                      value={a[k]}
                      onChange={(e) => arch({ [k]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <p>
                Tap stones to change inlays. Mirror two or more colors. Finish a heat with a winning arch for
                a medal.
              </p>
              <button className="primary" onClick={() => go(1)}>
                Build my car →
              </button>
            </>
          )}
          {page === 1 && (
            <>
              <h2>Petrified wood garage</h2>
              {choices("Body", ["Wedge", "Streamliner", "Pickup"], c.body, (body) => tune({ body }))}
              <p>
                {
                  [
                    "Quickest off the line.",
                    "Low drag on the straight.",
                    "Forgiving boost timing and low friction.",
                  ][c.body]
                }
              </p>
              {choices("Wheels", ["Sprint", "Grip", "Cruise"], c.wheels, (wheels) => tune({ wheels }))}
              {choices("Ballast", ["Front", "Center", "Rear"], c.weight, (weight) => tune({ weight }))}
              <div className="pw-swatches">
                {paints.map((color, i) => (
                  <button
                    key={i}
                    aria-label={["Red", "Blue", "Orange", "Gold", "Purple", "Teal"][i]}
                    aria-pressed={c.paint === i}
                    style={{ background: color }}
                    onClick={() => tune({ paint: i })}
                  />
                ))}
              </div>
              {(
                [
                  ["Launch", specs(c).launch / 7.3],
                  ["Coast", 1 - (specs(c).drag - 0.003) * 210 - specs(c).roll * 0.15],
                  ["Timing", specs(c).window / 9],
                ] as const
              ).map(([name, value]) => (
                <label key={name}>
                  {name}
                  <progress max="1" value={value} />
                </label>
              ))}
              <button className="primary" onClick={() => go(2)}>
                Choose a rival →
              </button>
            </>
          )}
          {page === 2 && !active && (
            <>
              <h2>Challenge a dwarf</h2>
              <p>{check.won ? "Your arch" : "Lantern’s arch"} · 160 m downhill. Lower lane is yours.</p>
              <div className="pw-rivals">
                {roster.map((r, i) => (
                  <button key={r.id} aria-pressed={index === i} onClick={() => pick(i)}>
                    <Portrait id={r.id} /> {r.name}　
                    {d.wins.includes(r.id) ? "🏆" : group.includes(r) ? "♪" : ""}
                    <small>{["Rookie", "Club", "Pro", "Expert", "Ace"][i]}</small>
                  </button>
                ))}
              </div>
              <p>“{friend.line}”</p>
              <p>Tap at GO, then at 48 and 108 m. Aim for the middle of the green band.</p>
              <button className="primary" onClick={start}>
                Race {friend.name} →
              </button>
            </>
          )}
          {running && (
            <>
              <h2>Radar gates</h2>
              {["Start", "48 m", "108 m"].map((label, i) => (
                <p key={label}>
                  {label}　
                  {you.marks[i] === undefined
                    ? "Waiting"
                    : you.marks[i] === 0
                      ? "Missed"
                      : Math.round(you.marks[i]! * 100) + "%"}
                </p>
              ))}
              <p>Peak · {speed(you.peak)}</p>
              <button
                onClick={() => {
                  run(false);
                  finish(false);
                }}
              >
                Restart setup
              </button>
            </>
          )}
          {result && (
            <>
              <h2>{complete ? "Mountain champion!" : "Finish line"}</h2>
              <p>
                You · {timing(you.finish)}　{friend.name} · {timing(ai.finish)}
              </p>
              <p>
                {you.finish < ai.finish ? "You took the heat" : "Try again"} ·{" "}
                {timing(Math.abs(you.finish - ai.finish))} apart.
              </p>
              <p>
                {friend.name} is your friend and sings {friend.part.toLowerCase()}. {group.length}/5 voices.
              </p>
              <p>
                {check.won
                  ? "Your winning arch framed this race."
                  : "Try the judges’ brief to win the arch contest."}
              </p>
              <button className="primary" onClick={start}>
                Rematch
              </button>
              <button onClick={() => go(3)}>Hear the band · {group.length}/5</button>
              {!complete && (
                <button
                  onClick={() =>
                    go(
                      2,
                      roster.findIndex((r) => !d.wins.includes(r.id)),
                    )
                  }
                >
                  Next rival
                </button>
              )}
            </>
          )}
          {page === 3 && (
            <>
              <h2>Mountain choir · {group.length}/5</h2>
              <p>
                Tap a friend to hear their part. Choose a missing dwarf to race and earn their voice, win or
                lose.
              </p>
              {roster.map((r, i) => (
                <button
                  className="pw-part"
                  key={r.id}
                  onClick={() => (group.includes(r) ? preview([8, 61, 44, 26, 12][i]!) : go(2, i))}
                >
                  <Portrait id={r.id} />
                  <b>
                    {group.includes(r) ? "♪" : "○"} {r.name}
                  </b>{" "}
                  {r.part}
                </button>
              ))}
              <p>Guitar & bass · 1:53 loop. The full choir sings together at 1:29.</p>
              <p>
                {group.length === 5 ? "All five dwarfs are singing!" : "Garden friends join automatically."}
              </p>
              <button className="primary" onClick={() => preview(88)}>
                Hear the final chorus →
              </button>
            </>
          )}
          {complete && !running && (
            <button
              className="primary"
              onClick={() => {
                update({ ...d, year: d.year + 1, wins: [] });
                go(0, 0);
              }}
            >
              Enter year {d.year + 1} · Reset cup wins
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
export function openDerby(host: HTMLElement, props: Props) {
  const modal = document.createElement("dialog");
  modal.className = "pw-dialog";
  modal.setAttribute("aria-label", "Petrified Wood Derby");
  host.append(modal);
  const root = createRoot(modal);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    root.unmount();
    modal.close();
    modal.remove();
    props.close();
  }
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  root.render(<Festival {...props} close={close} />);
  modal.showModal();
  return close;
}
