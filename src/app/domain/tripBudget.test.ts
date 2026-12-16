import { describe, expect, it } from 'vitest';
import {
  calculateTripBudget,
  DESTINATION_COST_REFERENCES,
  getDestinationCostReference,
  inferTripNights,
  type TripBudgetInput,
} from './tripBudget';

describe('tripBudget domain module', () => {
  it('computes itemized N-night budget for a known destination with distinct epistemic states', () => {
    const result = calculateTripBudget({
      flightFareVnd: 3_200_000,
      destinationCode: 'NRT',
      nights: 4,
      travelers: 1,
    });

    const ref = DESTINATION_COST_REFERENCES.NRT;
    const expectedLodging = (ref.accommodationPerNightVnd ?? 0) * 4;
    const expectedDailyLiving = (ref.dailyMealsAndTransportVnd ?? 0) * 5; // 4 nights = 5 days
    const expectedVisa = ref.visaOrEntryFeeVnd ?? 0;
    const expectedInsurance = ref.travelInsurancePerTripVnd ?? 0;
    const expectedDestSubtotal =
      expectedLodging + expectedDailyLiving + expectedVisa + expectedInsurance;
    const expectedContingency = Math.round(expectedDestSubtotal * 0.1);
    const expectedDestTotal = expectedDestSubtotal + expectedContingency;

    expect(result.nights).toBe(4);
    expect(result.days).toBe(5);
    expect(result.travelers).toBe(1);
    expect(result.observedFlightTotalVnd).toBe(3_200_000);
    expect(result.lodgingTotalVnd).toBe(expectedLodging);
    expect(result.dailyLivingTotalVnd).toBe(expectedDailyLiving);
    expect(result.visaEntryTotalVnd).toBe(expectedVisa);
    expect(result.insuranceTotalVnd).toBe(expectedInsurance);
    expect(result.contingencyBufferVnd).toBe(expectedContingency);
    expect(result.estimatedDestinationTotalVnd).toBe(expectedDestTotal);
    expect(result.estimatedTotalTripBudgetVnd).toBe(3_200_000 + expectedDestTotal);
    expect(result.hasUnknownFlightFare).toBe(false);
    expect(result.hasUnknownAssumptions).toBe(false);
    expect(result.isPartialEstimate).toBe(false);

    const flightItem = result.items.find((item) => item.category === 'flight');
    const lodgingItem = result.items.find((item) => item.category === 'lodging');
    expect(flightItem?.epistemic).toBe('OBSERVED_FLIGHT');
    expect(flightItem?.isFlightFact).toBe(true);
    expect(lodgingItem?.epistemic).toBe('ASSUMED_REFERENCE');
    expect(lodgingItem?.isFlightFact).toBe(false);
  });

  it('marks user-adjusted assumptions as USER_ADJUSTED without mutating flight facts or inputs', () => {
    const input: TripBudgetInput = {
      flightFareVnd: 2_500_000,
      destinationCode: 'BKK',
      nights: 3,
      travelers: 2,
      assumptions: {
        accommodationPerNightVnd: 1_500_000,
        dailyMealsAndTransportVnd: 800_000,
        visaOrEntryFeeVnd: 0,
        travelInsurancePerTripVnd: 200_000,
        contingencyPercent: 15,
      },
    };
    const snapshot = JSON.stringify(input);

    const result = calculateTripBudget(input);

    // Input never mutated
    expect(JSON.stringify(input)).toBe(snapshot);

    // Flight scales by travelers, never fabricated
    expect(result.observedFlightTotalVnd).toBe(5_000_000);
    // Lodging is 3 nights * 1,500,000
    expect(result.lodgingTotalVnd).toBe(4_500_000);
    // Daily living is 4 days * 2 travelers * 800,000
    expect(result.dailyLivingTotalVnd).toBe(6_400_000);
    expect(result.visaEntryTotalVnd).toBe(0);
    // Insurance is 2 travelers * 200,000
    expect(result.insuranceTotalVnd).toBe(400_000);

    const destSubtotal = 4_500_000 + 6_400_000 + 0 + 400_000;
    expect(result.destinationKnownSubtotalVnd).toBe(destSubtotal);
    expect(result.contingencyBufferVnd).toBe(Math.round(destSubtotal * 0.15));
    expect(result.estimatedTotalTripBudgetVnd).toBe(
      5_000_000 + destSubtotal + Math.round(destSubtotal * 0.15),
    );

    const lodgingItem = result.items.find((i) => i.category === 'lodging');
    const contingencyItem = result.items.find((i) => i.category === 'contingency');
    expect(lodgingItem?.epistemic).toBe('USER_ADJUSTED');
    expect(contingencyItem?.epistemic).toBe('USER_ADJUSTED');
  });

  it('never fabricates missing or invalid flight fares and returns null total', () => {
    for (const invalidFare of [null, undefined, 0, -500_000, Number.NaN]) {
      const result = calculateTripBudget({
        flightFareVnd: invalidFare,
        destinationCode: 'BKK',
        nights: 3,
      });

      expect(result.observedFlightTotalVnd).toBeNull();
      expect(result.hasUnknownFlightFare).toBe(true);
      expect(result.estimatedTotalTripBudgetVnd).toBeNull();
      expect(result.unknownCategories).toContain('flight');
      expect(result.isPartialEstimate).toBe(true);

      const flightItem = result.items.find((i) => i.category === 'flight');
      expect(flightItem?.amountVnd).toBeNull();
      expect(flightItem?.epistemic).toBe('UNKNOWN');
    }
  });

  it('preserves explicit UNKNOWN for unmapped international visa/entry fee instead of treating as zero', () => {
    const ref = getDestinationCostReference('XYZ', false);
    expect(ref.isFallbackReference).toBe(true);
    expect(ref.visaOrEntryFeeVnd).toBeNull();

    const result = calculateTripBudget({
      flightFareVnd: 12_000_000,
      destinationCode: 'XYZ',
      isDomestic: false,
      nights: 5,
    });

    expect(result.visaEntryTotalVnd).toBeNull();
    expect(result.hasUnknownAssumptions).toBe(true);
    expect(result.unknownCategories).toEqual(['visa_entry']);
    expect(result.isPartialEstimate).toBe(true);

    const visaItem = result.items.find((i) => i.category === 'visa_entry');
    expect(visaItem?.amountVnd).toBeNull();
    expect(visaItem?.epistemic).toBe('UNKNOWN');
  });

  it('treats explicit null assumption overrides as UNKNOWN and handles all-unknown destination gracefully', () => {
    const result = calculateTripBudget({
      flightFareVnd: 2_000_000,
      destinationCode: 'DAD',
      isDomestic: true,
      nights: 2,
      assumptions: {
        accommodationPerNightVnd: null,
        dailyMealsAndTransportVnd: null,
        visaOrEntryFeeVnd: null,
        travelInsurancePerTripVnd: null,
      },
    });

    expect(result.observedFlightTotalVnd).toBe(2_000_000);
    expect(result.destinationKnownSubtotalVnd).toBeNull();
    expect(result.contingencyBufferVnd).toBeNull();
    expect(result.estimatedDestinationTotalVnd).toBeNull();
    expect(result.estimatedTotalTripBudgetVnd).toBeNull();
    expect(result.hasUnknownAssumptions).toBe(true);
    expect(result.unknownCategories).toEqual([
      'lodging',
      'daily_living',
      'visa_entry',
      'insurance',
    ]);
  });

  it('infers trip nights deterministically from departDate and returnDate', () => {
    expect(inferTripNights('2026-12-20', '2026-12-24')).toBe(4);
    expect(inferTripNights('2026-12-20', '2026-12-20')).toBe(3); // fallback when same day
    expect(inferTripNights('2026-12-20', undefined)).toBe(3);
    expect(inferTripNights('invalid', '2026-12-25', 5)).toBe(5);
    expect(inferTripNights('2026-12-01', '2027-02-15')).toBe(30); // clamped to 30
  });
});
