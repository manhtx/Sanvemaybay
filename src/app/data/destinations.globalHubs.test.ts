import { describe, expect, it } from "vitest";
import { getDestinationVisual } from "./destinations";
import { GLOBAL_HUBS } from "../domain/globalHubs";

describe("destinations AIRPORT_META global hub coverage", () => {
  it("resolves non-fallback city, country, flag, and accent metadata for LAX, SFO, JFK, AUH, and BNE", () => {
    const expected: Record<
      string,
      { city: string; country: string; flag: string }
    > = {
      LAX: { city: "Los Angeles", country: "Hoa Kỳ", flag: "🇺🇸" },
      SFO: { city: "San Francisco", country: "Hoa Kỳ", flag: "🇺🇸" },
      JFK: { city: "New York", country: "Hoa Kỳ", flag: "🇺🇸" },
      AUH: { city: "Abu Dhabi", country: "UAE", flag: "🇦🇪" },
      BNE: { city: "Brisbane", country: "Úc", flag: "🇦🇺" },
    };

    for (const [code, meta] of Object.entries(expected)) {
      const visual = getDestinationVisual(code);
      expect(visual.code).toBe(code);
      expect(visual.city).toBe(meta.city);
      expect(visual.country).toBe(meta.country);
      expect(visual.flag).toBe(meta.flag);
      expect(visual.flag).not.toBe("✈️");
      expect(visual.city).not.toBe(code);
      expect(visual.country.length).toBeGreaterThan(0);
      expect(
        visual.accentFrom !== "#0c4a6e" || visual.accentTo !== "#006ec4",
      ).toBe(true);
    }
  });

  it("resolves non-fallback visual metadata for every hub in GLOBAL_HUBS", () => {
    for (const hub of GLOBAL_HUBS) {
      const visual = getDestinationVisual(hub.code);
      expect(visual.code).toBe(hub.code);
      expect(visual.city).not.toBe(hub.code);
      expect(visual.city.length).toBeGreaterThan(0);
      expect(visual.country.length).toBeGreaterThan(0);
      expect(visual.flag).not.toBe("✈️");

      if (hub.code === "LAX" || hub.code === "SFO") {
        expect(visual.city).toBe(hub.name);
        expect(visual.country).toBe(hub.country);
      }
    }
  });

  it("normalizes lowercase and padded IATA codes for new global hubs", () => {
    const lax = getDestinationVisual(" lax ");
    expect(lax.code).toBe("LAX");
    expect(lax.city).toBe("Los Angeles");
    expect(lax.country).toBe("Hoa Kỳ");
    expect(lax.flag).toBe("🇺🇸");

    const bne = getDestinationVisual("bne");
    expect(bne.code).toBe("BNE");
    expect(bne.city).toBe("Brisbane");
    expect(bne.country).toBe("Úc");
    expect(bne.flag).toBe("🇦🇺");
  });
});
