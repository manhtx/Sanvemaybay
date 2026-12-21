import { Fragment, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router";
import { Minus, Plus } from "lucide-react";
import { COPY } from "../copy";
import { AIRPORTS, cityName } from "../data/airports";
import { MAP_HEIGHT, MAP_WIDTH, project } from "../domain/asiaMap";
import { provenSaving, type Destination } from "../domain/fareFilters";
import { placeLabels } from "../domain/mapLabels";
import { formatPrice, formatPriceShort } from "../lib/format";
import { farePath, routePath } from "../lib/routes";
import { useLocale } from "../lib/useLocale";

interface FareMapProps {
  origin: string;
  destinations: Destination[];
  /** Destinations on the tracked list that have no fare right now; shown as plain dots. */
  planned?: { code: string; name: string }[];
  active: string | null;
  onHover: (code: string | null) => void;
}

const ZOOM_MIN = 1;
const ZOOM_DEFAULT = 1;
const ZOOM_MAX = 3.5;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Our own map, drawn from public-domain outlines, so names and islands are under
 * our control: Biển Đông, Hoàng Sa and Trường Sa are always labelled.
 */
export function FareMap({ origin, destinations, planned = [], active, onHover }: FareMapProps) {
  const locale = useLocale();
  const copy = COPY[locale].explore;
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [center, setCenter] = useState({ x: 500, y: 300 });

  // Open on the departure airport, zoomed in, so the nearby pins sit inside the frame.
  useEffect(() => {
    const airport = AIRPORTS[origin];
    if (!airport) return;
    const point = project(airport.lon, airport.lat);
    if (point) setCenter(point);
    setZoom(ZOOM_DEFAULT);
  }, [origin]);
  const [size, setSize] = useState({ width: 700, height: 640 });

  useEffect(() => {
    if (!frame.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const { pins, far } = useMemo(() => {
    const placed = destinations.map((item) => {
      const airport = AIRPORTS[item.code];
      return { ...item, at: airport ? project(airport.lon, airport.lat) : null };
    });
    return { pins: placed.filter((item) => item.at), far: placed.filter((item) => !item.at) };
  }, [destinations]);

  const start = AIRPORTS[origin] ? project(AIRPORTS[origin].lon, AIRPORTS[origin].lat) : null;
  const plannedPins = planned.flatMap((item) => {
    const airport = AIRPORTS[item.code];
    const at = airport && !destinations.some((d) => d.code === item.code) ? project(airport.lon, airport.lat) : null;
    return at ? [{ ...item, at }] : [];
  });
  // The map always covers the frame; zoom multiplies that.
  const scale = Math.max(size.width / MAP_WIDTH, size.height / MAP_HEIGHT) * zoom;
  const cx = clamp(center.x, size.width / scale / 2, MAP_WIDTH - size.width / scale / 2);
  const cy = clamp(center.y, size.height / scale / 2, MAP_HEIGHT - size.height / scale / 2);
  const place = (point: { x: number; y: number }) => ({
    left: (point.x - cx) * scale + size.width / 2,
    top: (point.y - cy) * scale + size.height / 2,
  });

  const move = (event: ReactPointerEvent) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    if (!dragged.current && Math.hypot(dx, dy) < 5) return;
    dragged.current = true;
    drag.current = { x: event.clientX, y: event.clientY };
    setCenter({ x: cx - dx / scale, y: cy - dy / scale });
  };

  // A native listener is needed: React's onWheel is passive, so it cannot stop the page from scrolling.
  // Scrolling over the map zooms it and never scrolls the page behind it.
  const wheelHandler = useRef<(event: WheelEvent) => void>(() => {});
  wheelHandler.current = (event: WheelEvent) => {
    event.preventDefault();
    if (event.deltaY === 0 || !frame.current) return;
    const rect = frame.current.getBoundingClientRect();
    zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
  };
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const listener = (event: WheelEvent) => wheelHandler.current(event);
    element.addEventListener("wheel", listener, { passive: false });
    return () => element.removeEventListener("wheel", listener);
  }, []);

  const small = size.width < 520;
  const labels = pins.map((item) => `${small && zoom < 1.05 ? item.code : cityName(item.code, locale, item.fare.to)} ${formatPriceShort(item.fare.price, locale)}`);
  const sea = small ? { x: 790, y: 430 } : { x: 790, y: 395 };
  const island = (x: number, y: number) => ({ ...place({ x, y }), width: 130, height: 30 });
  const plannedLabels = plannedPins.map((item) => cityName(item.code, locale, item.name));
  const boxes = placeLabels(
    [
      ...pins.map((item, index) => {
        const { left, top } = place(item.at!);
        return { x: left, y: top, width: labels[index].length * 6.7 + 22 };
      }),
      ...plannedPins.map((item, index) => {
        const { left, top } = place(item.at);
        return { x: left, y: top, width: plannedLabels[index].length * 6.2 + 20 };
      }),
    ],
    26,
    [...(start ? [{ left: place(start).left - 9, top: place(start).top - 9, width: 18, height: 18 }] : []), ...(small ? [] : [island(806, 321), island(811, 340)])],
    size,
  );

  // Zoom by a factor around a point on the frame (in pixels), so the place under the pointer stays put.
  const zoomAt = (factor: number, px: number, py: number) => {
    const next = clamp(zoom * factor, ZOOM_MIN, ZOOM_MAX);
    if (next === zoom) return;
    const nextScale = Math.max(size.width / MAP_WIDTH, size.height / MAP_HEIGHT) * next;
    const anchorX = cx + (px - size.width / 2) / scale;
    const anchorY = cy + (py - size.height / 2) / scale;
    setCenter({ x: anchorX - (px - size.width / 2) / nextScale, y: anchorY - (py - size.height / 2) / nextScale });
    setZoom(next);
  };

  return (
    <section aria-label={copy.map} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-[#d3e5e1]">
      <div
        ref={frame}
        className={`relative h-[min(70dvh,560px)] w-full cursor-grab overflow-hidden active:cursor-grabbing lg:h-[min(calc(100dvh-12rem),760px)] ${zoom > 1.01 ? "touch-none" : "touch-pan-y"}`}
        onPointerDown={(event) => {
          dragged.current = false;
          drag.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        <img
          src="/map-world.svg"
          alt=""
          draggable={false}
          className="absolute max-w-none select-none"
          style={{ width: MAP_WIDTH * scale, height: MAP_HEIGHT * scale, ...place({ x: 0, y: 0 }) }}
        />
        <p className="pointer-events-none absolute -translate-x-1/2 text-center text-xs font-semibold tracking-[0.2em] text-[#3d6b66]" style={place(sea)}>
          {copy.eastSea}
        </p>
        {[
          { label: copy.hoangSa, x: 806, y: 321 },
          { label: copy.truongSa, x: 811, y: 340 },
        ].map(({ label, x, y }) => (
          <p key={label} className="pointer-events-none absolute flex w-32 items-start gap-1 text-[0.6875rem] leading-tight text-[#2f5a55]" style={place({ x, y })}>
            <svg width="10" height="10" viewBox="0 0 10 10" className="mt-0.5 shrink-0 -translate-x-1/2" aria-hidden="true">
              <circle cx="2" cy="3" r="1.3" fill="#7a9a5e" />
              <circle cx="6" cy="2" r="1.1" fill="#7a9a5e" />
              <circle cx="7" cy="6" r="1.4" fill="#7a9a5e" />
              <circle cx="3" cy="7.5" r="1" fill="#7a9a5e" />
            </svg>
            {label}
          </p>
        ))}

        {start && (
          <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2" style={place(start)}>
            <span className="block h-4 w-4 rounded-full border-4 border-forest bg-lime" />
          </div>
        )}
        {plannedPins.map((item) => (
          <span key={`planned-${item.code}`} title={`${item.name}: chưa có giá`} aria-hidden="true" className="pointer-events-none absolute z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted/60 ring-1 ring-white" style={place(item.at)} />
        ))}
        {pins.map((item, index) => {
          const on = active === item.code;
          const dot = place(item.at!);
          const box = boxes[index];
          return (
            <Fragment key={item.code}>
              <span aria-hidden="true" className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${on ? "z-30 bg-forest" : "z-20 bg-ink"}`} style={dot} />
              <Link
                to={farePath(item.fare)}
                draggable={false}
                onClick={(event) => dragged.current && event.preventDefault()}
                onPointerEnter={() => onHover(item.code)}
                onPointerLeave={() => onHover(null)}
                onFocus={() => onHover(item.code)}
                onBlur={() => onHover(null)}
                aria-label={`${cityName(item.code, locale, item.fare.to)}, ${formatPrice(item.fare.price)}`}
                className={`absolute flex items-center justify-center whitespace-nowrap rounded-full text-xs font-bold tabular-nums shadow-sm ${
                  on ? "z-30 bg-forest text-white" : provenSaving(item.fare) ? "z-20 bg-lime text-forest" : "z-20 bg-white text-ink"
                }`}
                style={box}
              >
                {labels[index]}
              </Link>
            </Fragment>
          );
        })}

        {plannedPins.map((item, index) => (
          <Link
            key={`planned-label-${item.code}`}
            to={routePath(origin, item.code)}
            draggable={false}
            onClick={(event) => dragged.current && event.preventDefault()}
            aria-label={`${plannedLabels[index]}: ${locale === "vi" ? "chưa có giá" : "no fare yet"}`}
            className="absolute z-10 flex items-center justify-center whitespace-nowrap rounded-full bg-white/85 px-2.5 text-xs text-muted shadow-sm hover:text-ink"
            style={boxes[pins.length + index]}
          >
            {plannedLabels[index]}
          </Link>
        ))}
        <p className="pointer-events-none absolute bottom-3 left-3 z-30 rounded-full bg-white/85 px-3 py-1 text-xs text-muted">{locale === "vi" ? "Cuộn chuột để phóng to, kéo để di chuyển" : "Scroll to zoom, drag to move"}</p>
        <div className="absolute right-3 top-3 z-30 flex flex-col overflow-hidden rounded-full border border-line bg-white">
          <button type="button" className="flex h-11 w-11 items-center justify-center text-forest disabled:opacity-35" aria-label="+" disabled={zoom >= ZOOM_MAX} onClick={() => zoomAt(1.4, size.width / 2, size.height / 2)}>
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" className="flex h-11 w-11 items-center justify-center text-forest disabled:opacity-35" aria-label="-" disabled={zoom <= ZOOM_MIN} onClick={() => zoomAt(1 / 1.4, size.width / 2, size.height / 2)}>
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {far.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 bg-white p-3">
          <span className="mr-1 text-sm font-medium text-muted">{copy.far}</span>
          {far.map((item) => (
            <Link
              key={item.code}
              to={farePath(item.fare)}
              onPointerEnter={() => onHover(item.code)}
              onPointerLeave={() => onHover(null)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold tabular-nums ${active === item.code ? "border-forest bg-forest text-white" : "border-line hover:border-forest"}`}
            >
              {cityName(item.code, locale, item.fare.to)} {formatPriceShort(item.fare.price, locale)}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
