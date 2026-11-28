import type { ReactNode } from "react";

const WIDTH = 1600;
const CENTER = WIDTH / 2;

type RowSpec = { y: number; size: number; span: number; gap: number; fill: string; heads: number[] };

const ROWS: RowSpec[] = [
  { y: 74, size: 30, span: 600, gap: 9, fill: "#2a1520", heads: [] },
  { y: 124, size: 46, span: 820, gap: 13, fill: "#21101a", heads: [2, 7, 11] },
  { y: 194, size: 72, span: 1080, gap: 18, fill: "#170b11", heads: [3, 9] },
  { y: 286, size: 132, span: 1640, gap: 26, fill: "#0b0508", heads: [] },
];

const RIM = { fill: "var(--screen-light, rgb(255 196 120 / 0.4))" };

function Row({ y, size, span, gap, fill, heads }: RowSpec) {
  const step = size + gap;
  const count = Math.floor(span / step);
  const start = CENTER - ((count - 1) * step) / 2;
  return (
    <g>
      {Array.from({ length: count }, (_, index) => {
        const cx = start + index * step;
        const x = cx - size / 2;
        const head = heads.includes(index);
        const r = size * 0.24;
        return (
          <g key={index}>
            <rect x={x} y={y} width={size} height={size + 120} rx={size * 0.26} fill={fill} />
            <rect
              x={x + size * 0.16}
              y={y + 1.5}
              width={size * 0.68}
              height={Math.max(1.5, size * 0.03)}
              rx={1}
              style={RIM}
            />
            {head && (
              <>
                <circle cx={cx} cy={y - size * 0.34 - 1.5} r={r} style={RIM} />
                <circle cx={cx} cy={y - size * 0.34} r={r} fill="#080406" />
                <rect
                  x={cx - size * 0.4}
                  y={y - size * 0.16}
                  width={size * 0.8}
                  height={size * 0.5}
                  rx={size * 0.22}
                  fill="#080406"
                />
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function CinemaRows() {
  return (
    <svg
      className="cinema-rows"
      viewBox={`0 0 ${WIDTH} 400`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {ROWS.map((row) => (
        <Row key={row.y} {...row} />
      ))}
    </svg>
  );
}

export function CinemaHall({
  lights,
  screen,
  strip,
  ticket,
}: {
  lights: "dim" | "up";
  screen: ReactNode;
  strip: ReactNode;
  ticket: ReactNode;
}) {
  return (
    <section className="cinema" data-lights={lights} aria-label="Sala kinowa">
      <div className="cinema-wall" data-side="left" aria-hidden="true" />
      <div className="cinema-wall" data-side="right" aria-hidden="true" />
      <div className="cinema-beam" aria-hidden="true" />
      <div className="cinema-stage">
        <div className="cinema-valance" aria-hidden="true" />
        <div className="cinema-screen">{screen}</div>
      </div>
      <div className="cinema-strip">{strip}</div>
      <CinemaRows />
      <div className="cinema-lights" aria-hidden="true" />
      <div className="cinema-ticket">{ticket}</div>
    </section>
  );
}
