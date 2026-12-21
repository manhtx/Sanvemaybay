import { useState } from "react";
import { cityName } from "../data/airports";
import { photoFor } from "../data/photos";
import { useLocale } from "../lib/useLocale";

interface DestinationPhotoProps {
  code: string;
  /** Rendered width hint for the browser. */
  sizes?: string;
  eager?: boolean;
  className?: string;
}

/** A real photo of the destination, or a plain airport-code tile when we have none. */
export function DestinationPhoto({ code, sizes = "(min-width: 1024px) 33vw, 100vw", eager = false, className = "" }: DestinationPhotoProps) {
  const locale = useLocale();
  const [failed, setFailed] = useState(false);
  const photo = photoFor(code);

  if (!photo || failed) {
    return (
      <div className={`flex items-center justify-center bg-forest ${className}`} aria-hidden="true">
        <span className="font-display text-6xl text-white/25">{code}</span>
      </div>
    );
  }
  return (
    <img
      src={`/photos/${photo.file}-1200.webp`}
      srcSet={`/photos/${photo.file}-600.webp 600w, /photos/${photo.file}-1200.webp 1200w`}
      sizes={sizes}
      width={1200}
      height={800}
      alt={cityName(code, locale)}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
