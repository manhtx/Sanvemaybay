import { describe, expect, it } from "vitest";
import { getRouteMetadata } from "./routeMetadata";

describe("getRouteMetadata (/calendar, /deal/:id, and vi/en locale support)", () => {
  it("returns indexable Vietnamese metadata for /calendar when no locale is passed", () => {
    const meta = getRouteMetadata("/calendar");
    expect(meta.indexable).toBe(true);
    expect(meta.title).not.toContain("Không tìm thấy trang");
    expect(meta.title).toBe("Lịch săn vé theo tháng & dịp lễ Việt Nam | Farely");
    expect(meta.description).toContain("giá vé máy bay");
    expect(meta).toEqual(getRouteMetadata("/calendar", "vi"));
  });

  it("returns indexable English metadata for /calendar when locale is en", () => {
    const meta = getRouteMetadata("/calendar", "en");
    expect(meta.indexable).toBe(true);
    expect(meta.title).not.toContain("Page Not Found");
    expect(meta.title).toBe("Monthly & Vietnam Holiday Fare Calendar | Farely");
    expect(meta.description).toContain("Vietnam holiday");
  });

  it("returns indexable Vietnamese metadata for /deal/:id without exposing the id", () => {
    const meta = getRouteMetadata("/deal/sample-id");
    expect(meta.indexable).toBe(true);
    expect(meta.title).not.toContain("Không tìm thấy trang");
    expect(meta.title).toBe("Chi tiết deal vé máy bay | Farely");
    expect(meta.title).not.toContain("sample-id");
    expect(meta.description).not.toContain("sample-id");
    expect(meta).toEqual(getRouteMetadata("/deals/sample-id"));
  });

  it("returns indexable English metadata for /deal/:id when locale is en", () => {
    const meta = getRouteMetadata("/deal/sample-id", "en");
    expect(meta.indexable).toBe(true);
    expect(meta.title).toBe("Flight Deal Details | Farely");
    expect(meta.title).not.toContain("sample-id");
    expect(meta.description).toContain("observation history");
    expect(meta).toEqual(getRouteMetadata("/deals/sample-id", "en"));
  });

  it("fails closed to 404 metadata for malformed /deal paths", () => {
    for (const invalidPath of ["/deal", "/deal/", "/deal/sub/nested"]) {
      const viMeta = getRouteMetadata(invalidPath);
      expect(viMeta.indexable).toBe(false);
      expect(viMeta.title).toBe("Không tìm thấy trang | Farely");

      const enMeta = getRouteMetadata(invalidPath, "en");
      expect(enMeta.indexable).toBe(false);
      expect(enMeta.title).toBe("Page Not Found | Farely");
    }
  });

  it("supports vi and en locales across static and non-indexable routes", () => {
    expect(getRouteMetadata("/").title).toBe("Farely — Nền tảng săn cơ hội vé máy bay");
    expect(getRouteMetadata("/", "en").title).toBe("Farely — Flight Deal Intelligence Platform");
    expect(getRouteMetadata("/saved", "en").indexable).toBe(false);
    expect(getRouteMetadata("/saved", "en").title).toBe("Saved Deals | Farely");
  });
});
