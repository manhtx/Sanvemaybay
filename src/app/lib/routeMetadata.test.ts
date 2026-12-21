import { describe, expect, it } from "vitest";
import { getRouteMetadata } from "./routeMetadata";

describe("getRouteMetadata", () => {
  it("names the cities on route pages in both languages", () => {
    expect(getRouteMetadata("/route/HAN-ICN").title).toContain("Hà Nội – Seoul");
    expect(getRouteMetadata("/route/han-icn", "en").title).toContain("Hanoi to Seoul");
    expect(getRouteMetadata("/route/HAN-ICN").indexable).toBe(true);
  });
  it.each(["/", "/explore", "/tet-2027", "/privacy", "/terms"])("indexes %s", (path) => {
    expect(getRouteMetadata(path).indexable).toBe(true);
    expect(getRouteMetadata(path, "en").title).not.toBe(getRouteMetadata(path).title);
  });
  it.each(["/watch", "/auth", "/metrics", "/alerts/confirm", "/route/XXX-YYY", "/route/HAN-HAN", "/nope", "", "constructor"])("keeps %s out of search", (path) => {
    expect(getRouteMetadata(path).indexable).toBe(false);
  });
});
