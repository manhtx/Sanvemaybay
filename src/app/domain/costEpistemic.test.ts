import { describe, expect, it } from "vitest";
import {
  CARRIER_20KG_BAGGAGE_TARIFFS,
  compareTrueCostWithVietnamAirlines,
  evaluateTrueCost,
  getCarrier20kgBaggageTariff,
} from "./costEpistemic";

describe("evaluateTrueCost - Negative Controls & Epistemic Correctness", () => {
  it("Negative Control: missing baggage data becomes UNKNOWN and NEVER 'included'", () => {
    // Carrier "XX" is unknown (neither budget nor recognized legacy)
    const result = evaluateTrueCost({
      basePrice: 1500000,
      airlineCode: "XX",
      region: "asia",
    });

    expect(result.isBaggageIncluded).toBe(false);
    expect(result.baggageState).toBe("UNKNOWN");

    const baggageComponent = result.components.find((c) => c.category === "checked_baggage");
    expect(baggageComponent?.state).toBe("UNKNOWN");
    expect(baggageComponent?.amount).toBeNull(); // UNKNOWN != ZERO
  });

  it("marks budget airlines as ESTIMATED baggage extra", () => {
    const result = evaluateTrueCost({
      basePrice: 1200000,
      airlineCode: "VJ",
      region: "domestic",
    });

    expect(result.isBaggageIncluded).toBe(false);
    expect(result.baggageState).toBe("ESTIMATED");
    expect(result.estimatedAdditional).toBe(280000);
    expect(result.estimatedTotal).toBe(1480000);
    expect(result.totalLabel).toBe("Tổng ước tính"); // Never "Tổng thực tế phải trả"
  });

  it("uses 'Tổng ước tính' when unknown payment or baggage exists", () => {
    const result = evaluateTrueCost({
      basePrice: 2000000,
      airlineCode: "VN",
      isBaggageExplicitlyIncluded: true,
    });

    expect(result.isBaggageIncluded).toBe(true);
    // Payment fee is still UNKNOWN
    expect(result.hasUnknownMandatory).toBe(true);
    expect(result.totalLabel).toBe("Tổng ước tính");
  });

  it("Negative Control: carrier identity alone (e.g. VN/SQ) does NOT mark baggage as KNOWN", () => {
    const result = evaluateTrueCost({
      basePrice: 2000000,
      airlineCode: "VN",
    });

    expect(result.isBaggageIncluded).toBe(false);
    expect(result.baggageState).toBe("UNKNOWN");
    const baggageComponent = result.components.find((c) => c.category === "checked_baggage");
    expect(baggageComponent?.state).toBe("UNKNOWN");
    expect(baggageComponent?.amount).toBeNull();
  });

  it("normalizes array-format providedHiddenCosts with Vietnamese labels", () => {
    const result = evaluateTrueCost({
      basePrice: 1800000,
      airlineCode: "VJ",
      providedHiddenCosts: [
        { label: "Phí hành lý ký gửi 20kg", amount: 320000 },
        { label: "Phụ phí thanh toán trực tuyến", amount: 55000 },
        { label: "Thuế và phí sân bay bắt buộc", amount: 210000 }
      ]
    });

    expect(result.baggageState).toBe("KNOWN");
    const baggageComp = result.components.find((c) => c.category === "checked_baggage");
    expect(baggageComp?.amount).toBe(320000);
    expect(baggageComp?.state).toBe("KNOWN");

    const paymentComp = result.components.find((c) => c.category === "payment_fee");
    expect(paymentComp?.amount).toBe(55000);
    expect(paymentComp?.state).toBe("KNOWN");

    const taxComp = result.components.find((c) => c.category === "taxes_fees");
    expect(taxComp?.amount).toBe(210000);
    expect(taxComp?.state).toBe("KNOWN");

    // All mandatory are known
    expect(result.hasUnknownMandatoryCost).toBe(false);
    expect(result.hasUnknownMandatory).toBe(false);
    expect(result.totalLabel).toBe("Tổng chi phí");
  });

  it("evaluates low-cost carrier codes with correct domestic vs international rates", () => {
    const lccCodes = ["AK", "FD", "TR", "5J", "SL", "VU"];
    for (const code of lccCodes) {
      // Domestic
      const domestic = evaluateTrueCost({
        basePrice: 900000,
        airlineCode: code,
        isInternational: false
      });
      expect(domestic.baggageState).toBe("ESTIMATED");
      expect(domestic.estimatedAdditional).toBe(280000);

      // International
      const intl = evaluateTrueCost({
        basePrice: 1500000,
        airlineCode: code,
        isInternational: true
      });
      expect(intl.baggageState).toBe("ESTIMATED");
      expect(intl.estimatedAdditional).toBe(450000);
    }
  });

  it("marks taxes KNOWN and 0 when providerVerifiedAllIn is true", () => {
    const result = evaluateTrueCost({
      basePrice: 1500000,
      airlineCode: "QH",
      providerVerifiedAllIn: true
    });

    const taxFee = result.itemizedFees.find((f) => f.id === "taxes_and_fees");
    expect(taxFee).toBeDefined();
    expect(taxFee?.status).toBe("KNOWN");
    expect(taxFee?.amount).toBe(0);
  });

  it("transitions totalLabel to 'Tổng chi phí' only when all mandatory costs are verified", () => {
    // Incomplete fees: missing payment fee
    const incomplete = evaluateTrueCost({
      basePrice: 2000000,
      airlineCode: "VN",
      providerVerifiedAllIn: true,
      isBaggageExplicitlyIncluded: true
      // paymentFee missing -> UNKNOWN
    });
    expect(incomplete.hasUnknownMandatory).toBe(true);
    expect(incomplete.totalLabel).toBe("Tổng ước tính");

    // Complete fees: providerVerifiedAllIn + paymentFee + explicit baggage
    const complete = evaluateTrueCost({
      basePrice: 2000000,
      airlineCode: "VN",
      providerVerifiedAllIn: true,
      isBaggageExplicitlyIncluded: true,
      providedHiddenCosts: { paymentFee: 0 }
    });
    expect(complete.hasUnknownMandatory).toBe(false);
    expect(complete.totalLabel).toBe("Tổng chi phí");
  });

  it("emits accurate pricing transparency disclaimer based on unknown mandatory costs", () => {
    const unknownMandatory = evaluateTrueCost({
      basePrice: 1000000,
      airlineCode: "VJ"
    });
    expect(unknownMandatory.pricingTransparencyDisclaimer).toContain("chưa bao gồm đầy đủ");

    const verifiedAllIn = evaluateTrueCost({
      basePrice: 1000000,
      airlineCode: "VJ",
      providerVerifiedAllIn: true,
      providedHiddenCosts: { paymentFee: 0 }
    });
    expect(verifiedAllIn.hasUnknownMandatoryCost).toBe(false);
    expect(verifiedAllIn.pricingTransparencyDisclaimer).toContain("đã xác nhận bao gồm thuế");
  });

  it("calculates minVerifiableTotal as basePrice + knownMandatoryTotal", () => {
    const result = evaluateTrueCost({
      basePrice: 2500000,
      providedHiddenCosts: { airportTaxes: 350000, paymentFee: 50000 }
    });

    // Taxes are mandatory: 350000
    expect(result.knownMandatoryTotal).toBe(350000);
    expect(result.minVerifiableTotal).toBe(2850000); // 2500000 + 350000
  });

  it("guarantees seat selection is always represented as OPTIONAL with null amount", () => {
    const result = evaluateTrueCost({
      basePrice: 1200000,
      airlineCode: "VJ"
    });

    const seat = result.components.find((c) => c.category === "seat_selection");
    expect(seat).toBeDefined();
    expect(seat?.state).toBe("OPTIONAL");
    expect(seat?.amount).toBeNull();
  });

  it("preserves immutability and never mutates input parameters", () => {
    const input = Object.freeze({
      basePrice: 1500000,
      airlineCode: "VJ",
      providedHiddenCosts: Object.freeze({ baggageFee: 300000 })
    });

    expect(() => evaluateTrueCost(input)).not.toThrow();
  });

  it("handles zero basePrice without crashing and computes estimated totals accurately", () => {
    const result = evaluateTrueCost({
      basePrice: 0,
      airlineCode: "VJ",
      region: "domestic",
    });

    expect(result.basePrice).toBe(0);
    expect(result.estimatedAdditional).toBe(280000);
    expect(result.estimatedTotal).toBe(280000);
  });

  it("evaluates known baggage with custom amount and verified status", () => {
    const result = evaluateTrueCost({
      basePrice: 2000000,
      airlineCode: "VJ",
      providedHiddenCosts: { baggageFee: 450000 }
    });

    expect(result.baggageState).toBe("KNOWN");
    const baggageComp = result.components.find((c) => c.category === "checked_baggage");
    expect(baggageComp?.amount).toBe(450000);
    expect(baggageComp?.state).toBe("KNOWN");
  });

  it("evaluates payment fee as fixed fee and categorizes as mandatory", () => {
    const result = evaluateTrueCost({
      basePrice: 1500000,
      providedHiddenCosts: { paymentFee: 65000 }
    });

    const paymentComp = result.components.find((c) => c.category === "payment_fee");
    expect(paymentComp?.amount).toBe(65000);
    expect(paymentComp?.state).toBe("KNOWN");
  });

  it("evaluates legacy carrier baggage state as UNKNOWN when not explicitly included", () => {
    const result = evaluateTrueCost({
      basePrice: 1800000,
      airlineCode: "VN",
    });

    const baggageFee = result.itemizedFees.find((f) => f.id === "baggage_fee");
    expect(baggageFee).toBeDefined();
    expect(baggageFee?.status).toBe("UNKNOWN");
    expect(baggageFee?.amount).toBeNull();
    expect(result.baggageState).toBe("UNKNOWN");
  });

  it("handles extreme high base prices up to 100M VND without numeric overflow", () => {
    const result = evaluateTrueCost({
      basePrice: 100000000,
      airlineCode: "VJ",
      isInternational: true,
    });

    expect(result.basePrice).toBe(100000000);
    expect(result.estimatedTotal).toBe(100450000);
  });

  it("evaluates providerVerifiedAllIn with explicit baggage included as fully known total", () => {
    const result = evaluateTrueCost({
      basePrice: 3500000,
      airlineCode: "VN",
      providerVerifiedAllIn: true,
      isBaggageExplicitlyIncluded: true,
      providedHiddenCosts: { paymentFee: 0 }
    });

    expect(result.hasUnknownMandatory).toBe(false);
    expect(result.hasUnknownMandatoryCost).toBe(false);
    expect(result.totalLabel).toBe("Tổng chi phí");
  });

  it("verifies components breakdown contains expected categories when verified with all fees", () => {
    const result = evaluateTrueCost({
      basePrice: 1200000,
      airlineCode: "VJ",
      providerVerifiedAllIn: true,
      providedHiddenCosts: { paymentFee: 55000 }
    });

    const categories = result.components.map((c) => c.category);
    expect(categories).toContain("fare");
    expect(categories).toContain("checked_baggage");
    expect(categories).toContain("payment_fee");
    expect(categories).toContain("taxes_fees");
    expect(categories).toContain("seat_selection");
  });

  it("evaluates 5,000 true cost evaluations in sub-50ms high-throughput benchmark", () => {
    const start = performance.now();
    for (let i = 0; i < 5000; i++) {
      evaluateTrueCost({
        basePrice: 1000000 + i * 1000,
        airlineCode: i % 2 === 0 ? "VJ" : "VN",
        region: i % 3 === 0 ? "domestic" : "asia",
      });
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(50);
  });

  it("Phase 4.4: static 20kg checked baggage tariff table documents source + updatedAt for Vietjet, AirAsia, Scoot, and Vietnam Airlines", () => {
    for (const code of ["VJ", "VZ", "AK", "FD", "TR", "VN"]) {
      const tariff = getCarrier20kgBaggageTariff(code);
      expect(tariff).not.toBeNull();
      expect(tariff!.sourceName.length).toBeGreaterThan(10);
      expect(tariff!.sourceUrl.startsWith("https://")).toBe(true);
      expect(tariff!.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    expect(CARRIER_20KG_BAGGAGE_TARIFFS.VJ.domestic20kgVnd).toBe(216_000);
    expect(CARRIER_20KG_BAGGAGE_TARIFFS.AK.international20kgVnd).toBe(490_000);
    expect(CARRIER_20KG_BAGGAGE_TARIFFS.TR.international20kgVnd).toBe(580_000);
    expect(CARRIER_20KG_BAGGAGE_TARIFFS.VN.domestic20kgVnd).toBe(0);
    expect(CARRIER_20KG_BAGGAGE_TARIFFS.VN.includedKgStandardEconomy).toBe(23);
  });

  it("Phase 4.4: compares Vietjet round-trip + 2x20kg fairly against Vietnam Airlines and handles Section 2.2 CXR-BKK 6,159,955 VND case", () => {
    // Domestic round-trip: Vietjet 1,950,000 + 2 * 216,000 = 2,382,000 vs Vietnam Airlines 2,250,000 -> VN is actually cheaper!
    const vjVsVn = compareTrueCostWithVietnamAirlines({
      basePrice: 1_950_000,
      airlineCode: "VJ",
      isInternational: false,
      tripLegs: 2,
      vietnamAirlinesReferenceFareVnd: 2_250_000,
    });
    expect(vjVsVn.candidateBaggage20kgVnd).toBe(432_000);
    expect(vjVsVn.candidateAllInWith20kgVnd).toBe(2_382_000);
    expect(vjVsVn.cheaperOption).toBe("vietnam_airlines");
    expect(vjVsVn.deltaVsVietnamAirlinesVnd).toBe(132_000);

    // Real Section 2.2 data: CXR -> BKK 2027-01-08 carrier 9G (unknown static carrier) price 6,159,955 VND
    const cxrBkk = compareTrueCostWithVietnamAirlines({
      basePrice: 6_159_955,
      airlineCode: "9G",
      isInternational: true,
      tripLegs: 2,
    });
    expect(getCarrier20kgBaggageTariff("9G")).toBeNull();
    expect(cxrBkk.candidateBaseFareVnd).toBe(6_159_955);
    expect(cxrBkk.vietnamAirlinesReferenceFareVnd).toBeNull();
    expect(cxrBkk.cheaperOption).toBeNull();
    expect(cxrBkk.tariffNote).toContain("cần kiểm tra kiện ký gửi");
  });
});
