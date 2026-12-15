/**
 * Layered, drifting waves along the bottom of the hero. Each path repeats
 * every 360 units across a 2880-unit-wide drawing, so sliding it left by
 * half its width loops without a seam.
 */
function wavePath(baseline: number, height: number): string {
  const period = 360;
  const width = 2880;
  let d = `M0 ${baseline}`;

  for (let x = 0; x < width; x += period) {
    d += ` Q${x + period / 4} ${baseline - height} ${x + period / 2} ${baseline}`;
    d += ` Q${x + (period * 3) / 4} ${baseline + height} ${x + period} ${baseline}`;
  }

  return `${d} L${width} 140 L0 140 Z`;
}

const layers = [
  { className: "sea__layer sea__layer--far", baseline: 52, height: 10 },
  { className: "sea__layer sea__layer--mid", baseline: 72, height: 14 },
  { className: "sea__layer sea__layer--near", baseline: 94, height: 12 },
] as const;

interface SeaProps {
  /** "open" is the night sea outside; "bilge" is water sloshing below deck. */
  variant?: "open" | "bilge";
}

export function Sea({ variant = "open" }: SeaProps) {
  return (
    <div aria-hidden="true" className={`sea sea--${variant}`}>
      {layers.map((layer) => (
        <svg
          className={layer.className}
          focusable="false"
          key={layer.className}
          preserveAspectRatio="none"
          viewBox="0 0 2880 140"
        >
          <path d={wavePath(layer.baseline, layer.height)} />
        </svg>
      ))}
    </div>
  );
}
