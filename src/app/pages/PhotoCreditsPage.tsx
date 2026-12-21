import { COPY } from "../copy";
import { cityName } from "../data/airports";
import { PHOTOS } from "../data/photos";
import { useLocale } from "../lib/useLocale";

export function PhotoCreditsPage() {
  const locale = useLocale();
  const copy = COPY[locale].photos;
  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 sm:px-8">
      <h1>{copy.title}</h1>
      <p className="mt-3 text-body">{copy.lead}</p>
      <ul className="mt-6 divide-y divide-line">
        {Object.entries(PHOTOS).map(([code, photo]) => (
          <li key={code} className="py-3 text-sm">
            <span className="font-semibold">{cityName(code, locale)}</span>: {copy.by} {photo.author},{" "}
            <a href={photo.source} className="underline" rel="noopener noreferrer" target="_blank">Wikimedia Commons</a>,{" "}
            {photo.licenseUrl ? <a href={photo.licenseUrl} className="underline" rel="noopener noreferrer" target="_blank">{photo.license}</a> : photo.license}
          </li>
        ))}
      </ul>
    </main>
  );
}
