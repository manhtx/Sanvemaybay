import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { AlertActionPage, type AlertActionPageProps } from "./AlertActionPage";
import { NotFoundPage, type NotFoundPageProps } from "./NotFoundPage";

function renderWithRouter(
  element: ReturnType<typeof createElement>,
  initialEntry: string,
): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function stubBrowserStorage(locale: Locale) {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  persistLocale(locale, storage);
  vi.stubGlobal("window", { localStorage: storage });
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AlertActionPage and NotFoundPage bilingual vi/en rendering", () => {
  it("renders AlertActionPage in Vietnamese and English from stored locale and controlled locale", () => {
    const viHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, { action: "confirm" }),
      "/alerts/confirm?token=abc",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.alertAction.loadingTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.alertAction.loadingMessage);

    stubBrowserStorage("en");
    const enStoredHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, { action: "unsubscribe" }),
      "/alerts/unsubscribe?id=1&signature=sig",
    );
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingTitle);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingMessage);

    const enControlledHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, {
        action: "confirm",
        locale: "en",
      }),
      "/alerts/confirm?token=abc",
    );
    expect(enControlledHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingTitle);
  });

  it("renders NotFoundPage in Vietnamese and English from stored locale and controlled locale", () => {
    const viHtml = renderWithRouter(
      createElement<NotFoundPageProps>(NotFoundPage, {}),
      "/does-not-exist",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.code);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.description);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.backHomeCta);

    stubBrowserStorage("en");
    const enStoredHtml = renderWithRouter(
      createElement<NotFoundPageProps>(NotFoundPage, {}),
      "/does-not-exist",
    );
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.code);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.title);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.description);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.backHomeCta);
  });
});
