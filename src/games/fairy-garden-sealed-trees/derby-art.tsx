import type { Arch, Car } from "./derby";
export const paints = ["#f65c46", "#3f99ff", "#ffa82c", "#ffde58", "#b892ff", "#20d5b1"];
const blocks = [
  ["#677e98", "#354861"],
  ["#dc925e", "#995345"],
  ["#93bdae", "#406c72"],
];
export function Gate({ a, paint }: { a: Arch; paint?: (n: number) => void }) {
  const w = 103 + a.span * 14,
    h = 70 + a.rise * 12;
  const [light, dark] = blocks[a.stone]!;
  function point(i: number, extra: number) {
    const t = (Math.PI * i) / 9,
      x = -Math.cos(t),
      y = Math.sin(t);
    return [
      x * (w + extra),
      -y *
        (h + extra) *
        (a.shape === 0 ? 1 : a.shape === 1 ? 1 - 0.48 * Math.abs(x) : 0.77 + 0.4 * Math.abs(x)),
    ].join(",");
  }
  return (
    <g stroke="#28263e" strokeWidth="2.8" strokeLinejoin="round">
      {[-1, 1].map((sign) => (
        <g key={sign} transform={"translate(" + sign * (w + 17) + " 0)"}>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x="-18" y={i * 27} width="36" height="27" rx="4" fill={i % 2 ? light : dark} />
              <path d={"M-13 " + (i * 27 + 5) + "h22"} stroke="#fff4ce" opacity=".42" />
            </g>
          ))}
          {[-4, 92].map((y) => (
            <rect key={y} x="-25" y={y} width="50" height="16" rx="4" fill={light} />
          ))}
          <path d="M0 -8V-69" strokeWidth="5" />
          <path d="M0 -69h39l-12 12 12 11H0Z" fill="#ff7742" />
          <path d="M0 20l10 19L0 58l-10-19z" fill={paints[a.gem + 1]} />
        </g>
      ))}
      {a.inlay.map((color, i) => {
        const mid = point(i + 0.5, 17);
        return (
          <g key={i} onClick={() => paint?.(i)} style={{ cursor: paint ? "pointer" : "inherit" }}>
            <polygon
              points={[
                point(i, 0),
                point(i, 34),
                point(i + 0.5, 36),
                point(i + 1, 34),
                point(i + 1, 0),
                point(i + 0.5, 0),
              ].join(" ")}
              fill={i % 2 ? dark : light}
            />
            <path
              d={"M" + point(i, 30) + " L" + point(i + 0.5, 32) + " " + point(i + 1, 30)}
              stroke="#fff0ba"
              opacity=".52"
            />
            <g transform={"translate(" + mid + ")"}>
              <path d="M0-10L9 0 0 10 -9 0Z" fill={["#353958", "#ffdc8a", "#66e6dc", "#ff8976"][color]} />
            </g>
          </g>
        );
      })}
      <g transform={"translate(0 " + (-h - 35) + ")"}>
        <path d="M-25 3l9-23h32L25 3 0 28Z" fill="#ffda83" />
        <path d="M-16 2l6-15h20L16 2 0 18Z" fill={paints[a.gem + 1]} />
        <path d="M-10 0l5-8h6" stroke="white" fill="none" />
      </g>
      <path d="M-78 3Q0 28 78 3v28Q0 55-78 31Z" fill="#28334a" />
      <text
        x="0"
        y="34"
        stroke="none"
        fill="#ffe3a1"
        textAnchor="middle"
        fontSize="17"
        fontWeight="900"
        letterSpacing="4"
      >
        START
      </text>
    </g>
  );
}
export function Racer({ c, spin = 0 }: { c: Car; spin?: number }) {
  const color = paints[c.paint],
    radius = 13 + c.wheels * 2;
  return (
    <g stroke="#201e32" strokeWidth="3" strokeLinejoin="round">
      <ellipse cx="0" cy="0" rx="94" ry="6" fill="#251f37" opacity=".44" stroke="none" />
      <g transform={"translate(0 " + (14 - radius) + ")"}>
        <path
          d={
            [
              "M-85-39H-52L-33-57H2L28-36 84-28 91-13H-83Z",
              "M-89-38Q-12-77 36-39L89-26 94-13H-85Z",
              "M-86-45H-45V-67H15L36-45H80L89-13H-85Z",
            ][c.body]
          }
          fill={color}
        />
        <path d="M-43-38l16-14H0L19-37Z" fill="#254461" />
        <path d="M-27-49h14l-8 8h-14Z" fill="#b2edee" stroke="none" />
        <path d="M-84-29L68-25 0-19H-81Z" fill="#fff1cb" stroke="none" />
        <rect x={-4 - c.weight * 17} y="-32" width="21" height="14" rx="3" fill="#d5874c" />
        <path d="M-78-40v-12h-14v-5h35v5h-12v12" fill="#362e44" />
        <path d="M79-26h10v8H79Z" fill="#fff4ad" strokeWidth="1" />
      </g>
      {[-56, 58].map((x) => (
        <g key={x} transform={"translate(" + x + " " + -radius + ") rotate(" + spin + ")"}>
          <circle r={radius} fill="#22253a" />
          <circle r={radius - 5} fill="#a3c2ce" stroke="#58566c" />
          <path d="M0-8V8M-8 0H8" stroke="#40475c" />
          <circle r="4" fill="#f7bf58" strokeWidth="1" />
        </g>
      ))}
    </g>
  );
}
export function Valley({ offset = 0 }: { offset?: number }) {
  return (
    <>
      <defs>
        <linearGradient id="pwSky" x2="0" y2="1">
          <stop stopColor="#435589" />
          <stop offset=".57" stopColor="#ee9381" />
          <stop offset="1" stopColor="#ffdb91" />
        </linearGradient>
        <pattern id="pwPines" width="133" height="170" patternUnits="userSpaceOnUse">
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              transform={"translate(" + i * 35 + " " + (26 + ((i * 39) % 65)) + ")"}
              d="M0 0L-13 35H-7L-23 67H-12L-30 107H30L12 67H23L7 35H13Z"
              fill={i % 2 ? "#193948" : "#25505a"}
            />
          ))}
        </pattern>
      </defs>
      <rect width="900" height="400" fill="url(#pwSky)" />
      <circle cx="693" cy="125" r="77" fill="#ffdda0" />
      <path fill="#a06672" d="M0 188L98 57 167 134 237 94 397 252 542 151 592 174 775 46 900 141V380H0Z" />
      <path
        fill="#ffc7a2"
        d="M50 121L98 57 153 118 108 99 91 124 85 100ZM693 103L775 46 837 93 775 72 756 97 750 81Z"
      />
      <path fill="#574f70" d="M0 100L210 220 290 187 451 271 560 221 675 243 900 97V400H0Z" />
      <g transform={"translate(" + (-offset % 133) + " 170)"}>
        <rect x="0" width="1100" height="170" fill="url(#pwPines)" />
      </g>
      <path fill="#203345" d="M0 296Q330 249 550 298T900 251V400H0Z" />
      {Array.from({ length: 25 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 397) % 898}
          cy={((i * 61) % 142) + 5}
          r={i % 3 === 0 ? 2 : 1}
          fill="#ffefc1"
        />
      ))}
    </>
  );
}
