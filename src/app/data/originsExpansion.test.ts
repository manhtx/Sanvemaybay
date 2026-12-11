import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORIGIN_HUBS,
  formatOriginLabel,
  mergeOriginOptions,
  type OriginOption,
} from "./origins";

describe("DEFAULT_ORIGIN_HUBS & mergeOriginOptions", () => {
  it("exports default Vietnam hubs including HAN, SGN, DAD, and HPH", () => {
    expect(DEFAULT_ORIGIN_HUBS.map((hub) => hub.code)).toEqual([
      "HAN",
      "SGN",
      "DAD",
      "HPH",
    ]);
    expect(DEFAULT_ORIGIN_HUBS).toEqual([
      { code: "HAN", name: "Hà Nội" },
      { code: "SGN", name: "TP. Hồ Chí Minh" },
      { code: "DAD", name: "Đà Nẵng" },
      { code: "HPH", name: "Hải Phòng" },
    ]);
  });

  it("returns default hubs when routes are empty, null, or undefined", () => {
    expect(mergeOriginOptions()).toEqual(DEFAULT_ORIGIN_HUBS);
    expect(mergeOriginOptions([])).toEqual(DEFAULT_ORIGIN_HUBS);
    expect(mergeOriginOptions(null)).toEqual(DEFAULT_ORIGIN_HUBS);
    expect(mergeOriginOptions(undefined)).toEqual(DEFAULT_ORIGIN_HUBS);
  });

  it("deduplicates overlapping tracked-route origins case-insensitively and preserves default hub order", () => {
    const routes = [
      { originCode: " hph ", originName: "Cát Bi" },
      { originCode: "han", originName: "Nội Bài" },
      { originCode: "CXR", originName: "Nha Trang" },
      { originCode: "sgn", originName: "Tân Sơn Nhất" },
      { originCode: "PQC", originName: "Phú Quốc" },
      { originCode: "cxr", originName: "Cam Ranh" },
    ];

    expect(mergeOriginOptions(routes)).toEqual([
      { code: "HAN", name: "Hà Nội" },
      { code: "SGN", name: "TP. Hồ Chí Minh" },
      { code: "DAD", name: "Đà Nẵng" },
      { code: "HPH", name: "Hải Phòng" },
      { code: "CXR", name: "Nha Trang" },
      { code: "PQC", name: "Phú Quốc" },
    ]);
  });

  it("preserves additional tracked-route origins in insertion order", () => {
    const routes = [
      { originCode: "VCA", originName: "Cần Thơ" },
      { originCode: "VII", originName: "Vinh" },
      { originCode: "UIH", originName: "Quy Nhơn" },
    ];

    const result = mergeOriginOptions(routes);
    expect(result.map((o) => o.code)).toEqual([
      "HAN",
      "SGN",
      "DAD",
      "HPH",
      "VCA",
      "VII",
      "UIH",
    ]);
  });

  it("supports custom default hubs and normalizes/deduplicates them", () => {
    const customDefaults: OriginOption[] = [
      { code: " dad ", name: "Đà Nẵng" },
      { code: "DAD", name: "Duplicate Đà Nẵng" },
      { code: "hph", name: "Hải Phòng" },
    ];
    const routes = [
      { originCode: "HPH", originName: "Hải Phòng Duplicate" },
      { originCode: "PQC", originName: "Phú Quốc" },
    ];

    expect(mergeOriginOptions(routes, customDefaults)).toEqual([
      { code: "DAD", name: "Đà Nẵng" },
      { code: "HPH", name: "Hải Phòng" },
      { code: "PQC", name: "Phú Quốc" },
    ]);
  });

  it("returns fresh copies without mutating DEFAULT_ORIGIN_HUBS", () => {
    const result = mergeOriginOptions([{ originCode: "CXR", originName: "Nha Trang" }]);
    result[0].name = "Modified";
    expect(DEFAULT_ORIGIN_HUBS[0].name).toBe("Hà Nội");
  });

  it("formats origin labels cleanly without duplicating airport code suffixes", () => {
    expect(formatOriginLabel({ code: "HPH", name: "Hải Phòng" })).toBe("Hải Phòng (HPH)");
    expect(formatOriginLabel({ code: "HAN", name: "Hà Nội (HAN)" })).toBe("Hà Nội (HAN)");
    expect(formatOriginLabel({ code: "PQC", name: "PQC" })).toBe("PQC");
    expect(formatOriginLabel({ code: " cxr ", name: "  " })).toBe("CXR");
  });
});
