import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import type { PricePoint } from "../data/deals";

interface PriceLineChartProps {
  data: PricePoint[];
  referencePrice: number;
  formatPrice: (value: number) => string;
  height?: number;
}

const MARGIN = { top: 12, right: 12, bottom: 24, left: 48 };
const DAY_MS = 86_400_000;

const dayLabel = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** Price over time on a true date axis, so days without a scan show as gaps in spacing. */
export function PriceLineChart({ data, referencePrice, formatPrice, height = 200 }: PriceLineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gradientId = useId();
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (data.length === 0) return null;

  const hasReference = Number.isFinite(referencePrice) && referencePrice > 0;
  const prices = data.map((point) => point.price);
  const low = Math.min(...prices, ...(hasReference ? [referencePrice] : []));
  const high = Math.max(...prices, ...(hasReference ? [referencePrice] : []));
  const padding = (high - low || high) * 0.1;
  const minY = Math.max(0, low - padding);
  const maxY = high + padding;
  const times = data.map((point) => Date.parse(point.date));
  const start = times[0];
  const span = Math.max(DAY_MS, times[times.length - 1] - start);
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const innerHeight = height - MARGIN.top - MARGIN.bottom;

  const x = (index: number) =>
    MARGIN.left + (data.length === 1 ? innerWidth / 2 : ((times[index] - start) / span) * innerWidth);
  const y = (price: number) => MARGIN.top + (1 - (price - minY) / (maxY - minY)) * innerHeight;

  const line = data.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(point.price).toFixed(1)}`).join("");
  const area = `${line}L${x(data.length - 1).toFixed(1)},${height - MARGIN.bottom}L${x(0).toFixed(1)},${height - MARGIN.bottom}Z`;
  const yTicks = [0, 1, 2, 3].map((step) => minY + ((maxY - minY) * step) / 3);
  const labelled = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])];
  const selected = active !== null && active < data.length ? active : null;

  const selectNearest = (event: PointerEvent<SVGSVGElement>) => {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    for (let index = 1; index < data.length; index++) {
      if (Math.abs(x(index) - pointerX) < Math.abs(x(nearest) - pointerX)) nearest = index;
    }
    setActive(nearest);
  };

  return (
    <div ref={containerRef} className="relative" style={{ height }}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Giá thấp nhất theo ngày từ ${dayLabel(data[0].date)} đến ${dayLabel(data[data.length - 1].date)}: thấp nhất ${formatPrice(Math.min(...prices))}₫, cao nhất ${formatPrice(Math.max(...prices))}₫`}
        onPointerMove={selectNearest}
        onPointerDown={selectNearest}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
        </defs>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="#e2e8f0" strokeDasharray="3 3" />
            <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="#64748b">{formatPrice(tick)}</text>
          </g>
        ))}
        {labelled.map((index) => (
          <text
            key={index}
            x={x(index)}
            y={height - 6}
            textAnchor={data.length === 1 ? "middle" : index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"}
            fontSize={11}
            fill="#64748b"
          >
            {dayLabel(data[index].date)}
          </text>
        ))}
        {hasReference && (
          <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(referencePrice)} y2={y(referencePrice)} stroke="#dc2626" strokeDasharray="4 4" strokeOpacity={0.7} />
        )}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#2563eb" strokeWidth={2} strokeLinejoin="round" />
        {data.length <= 31 && data.map((point, index) => (
          <circle key={point.date} cx={x(index)} cy={y(point.price)} r={3} fill="#2563eb" />
        ))}
        {selected !== null && (
          <circle cx={x(selected)} cy={y(data[selected].price)} r={5} fill="#2563eb" stroke="#fff" strokeWidth={2} />
        )}
      </svg>
      {selected !== null && (
        <div
          className="pointer-events-none absolute top-0 rounded-lg border border-stone-200 bg-white px-3 py-2 shadow-lg"
          style={{ left: Math.min(Math.max(x(selected) - 48, 0), width - 96) }}
        >
          <p className="text-xs text-stone-500">{dayLabel(data[selected].date)}</p>
          <p className="text-sm font-bold tabular-nums text-stone-900">{formatPrice(data[selected].price)}₫</p>
        </div>
      )}
    </div>
  );
}
