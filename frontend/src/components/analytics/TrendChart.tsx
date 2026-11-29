import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatCount, parseDay } from "../../utils";

type Point = { date: string; clicks: number };

const PLOT_HEIGHT = 200;
const AXIS_BAND = 28;
const TOP = 18;
const LEFT = 44;
const RIGHT = 14;
const HEIGHT = TOP + PLOT_HEIGHT + AXIS_BAND;

const dayLabel = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const longDayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** Clean integer ticks: step from {1, 2, 5} × 10^k, at least 0–4 so a quiet chart isn't all axis. */
function yScale(max: number) {
  const raw = Math.max(max, 4) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const top = Math.ceil(Math.max(max, 4) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Single-series area chart of clicks per day, with crosshair + tooltip (pointer and keyboard). */
export function TrendChart({ data, days }: { data: Point[]; days: number }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const n = data.length;
  const innerWidth = width - LEFT - RIGHT;
  const max = data.reduce((m, p) => Math.max(m, p.clicks), 0);
  const { top, ticks } = yScale(max);
  const x = (i: number) => LEFT + (n <= 1 ? innerWidth / 2 : (i / (n - 1)) * innerWidth);
  const y = (v: number) => TOP + PLOT_HEIGHT - (v / top) * PLOT_HEIGHT;
  const baseline = TOP + PLOT_HEIGHT;

  const points = data.map((p, i) => `${x(i).toFixed(1)},${y(p.clicks).toFixed(1)}`);
  const line = n ? `M${points.join("L")}` : "";
  const area = n ? `${line}L${x(n - 1).toFixed(1)},${baseline}L${x(0).toFixed(1)},${baseline}Z` : "";

  // X labels: evenly spaced, anchored on today (the right edge).
  const labelEvery = Math.max(1, Math.ceil(n / (width < 520 ? 4 : 7)));
  const labelIdx = data.map((_, i) => i).filter((i) => (n - 1 - i) % labelEvery === 0);

  const peakIndex = max > 0 ? data.findIndex((p) => p.clicks === max) : -1;
  const total = data.reduce((s, p) => s + p.clicks, 0);

  function indexAt(clientX: number, el: Element) {
    const px = clientX - el.getBoundingClientRect().left;
    return Math.min(n - 1, Math.max(0, Math.round(((px - LEFT) / innerWidth) * (n - 1))));
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (n) setActive(indexAt(e.clientX, e.currentTarget));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!n) return;
    const current = active ?? n - 1;
    const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, next)));
  }

  const activePoint = active !== null ? data[active] : null;
  const tooltipLeft = active !== null ? Math.min(width - 70, Math.max(70, x(active))) : 0;

  return (
    <div
      ref={wrapRef}
      className="trend"
      tabIndex={0}
      role="img"
      aria-label={`Clicks per day over the last ${days} days: ${total} in total${
        peakIndex >= 0 ? `, peaking at ${max} on ${longDayLabel.format(parseDay(data[peakIndex].date))}` : ""
      }. Use the arrow keys to read each day.`}
      onKeyDown={onKeyDown}
      onFocus={() => setActive((a) => a ?? n - 1)}
      onBlur={() => setActive(null)}
    >
      <svg
        width={width}
        height={HEIGHT}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        aria-hidden="true"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className={t === 0 ? "axis-line" : "grid-line"} />
            <text x={LEFT - 10} y={y(t)} dy="0.32em" textAnchor="end" className="tick">
              {formatCount(t)}
            </text>
          </g>
        ))}
        {labelIdx.map((i) => (
          <text
            key={data[i].date}
            x={x(i)}
            y={baseline + 20}
            textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"}
            className="tick"
          >
            {dayLabel.format(parseDay(data[i].date))}
          </text>
        ))}

        <path d={area} className="series-area" />
        <path d={line} className="series-line" />

        {peakIndex >= 0 && active === null && (
          <g>
            <circle cx={x(peakIndex)} cy={y(max)} r={4} className="series-dot" />
            <text
              x={x(peakIndex)}
              y={y(max) - 10}
              textAnchor={peakIndex === 0 ? "start" : peakIndex === n - 1 ? "end" : "middle"}
              className="peak-label"
            >
              Peak {formatCount(max)}
            </text>
          </g>
        )}

        {activePoint && active !== null && (
          <g>
            <line x1={x(active)} x2={x(active)} y1={TOP} y2={baseline} className="crosshair" />
            <circle cx={x(active)} cy={y(activePoint.clicks)} r={4} className="series-dot" />
          </g>
        )}
      </svg>

      {activePoint && (
        <div className="chart-tooltip" style={{ left: tooltipLeft, top: Math.max(0, y(activePoint.clicks) - 14) }}>
          <span className="tooltip-key" aria-hidden="true" />
          <strong>
            {formatCount(activePoint.clicks)} {activePoint.clicks === 1 ? "click" : "clicks"}
          </strong>
          <span>{longDayLabel.format(parseDay(activePoint.date))}</span>
        </div>
      )}
    </div>
  );
}

/** The table twin of the trend chart (accessible equivalent). */
export function TrendTable({ data }: { data: Point[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col" className="num">Clicks</th>
          </tr>
        </thead>
        <tbody>
          {[...data].reverse().map((p) => (
            <tr key={p.date}>
              <td>{longDayLabel.format(parseDay(p.date))}</td>
              <td className="num">{p.clicks.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
