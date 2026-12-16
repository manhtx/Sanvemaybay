import { describe, expect, it } from 'vitest';
import {
  evaluateVisaRequirements,
  inferDealConnectionType,
  type VisaRequirementInput,
} from './visaRequirements';

describe('visaRequirements', () => {
  it('returns DOMESTIC and NOT_REQUIRED for Vietnamese domestic destinations', () => {
    const result = evaluateVisaRequirements({
      destinationCode: 'DAD',
      country: 'Việt Nam',
      isDomestic: true,
      stops: 0,
      observedFareVnd: 1_250_000,
    });

    expect(result.entryStatus).toBe('DOMESTIC');
    expect(result.referenceFeeVnd).toBe(0);
    expect(result.feeEpistemic).toBe('NOT_REQUIRED');
    expect(result.isUnknownFee).toBe(false);
    expect(result.observedFareVnd).toBe(1_250_000);
    expect(result.transit.hasTransitWarning).toBe(false);
    expect(result.transit.riskLevel).toBe('none');
  });

  it('returns VISA_EXEMPT with EXEMPT_ZERO for visa-exempt ASEAN destinations', () => {
    for (const code of ['BKK', 'SIN', 'KUL', 'DPS', 'MNL']) {
      const result = evaluateVisaRequirements({
        destinationCode: code,
        stops: 0,
      });
      expect(result.entryStatus).toBe('VISA_EXEMPT');
      expect(result.referenceFeeVnd).toBe(0);
      expect(result.feeEpistemic).toBe('EXEMPT_ZERO');
      expect(result.isUnknownFee).toBe(false);
      expect(result.passportValidityMonths).toBe(6);
    }
  });

  it('returns EVISA_OR_CONDITIONAL and REFERENCE fee for e-visa destinations', () => {
    const tpe = evaluateVisaRequirements({ destinationCode: 'TPE' });
    expect(tpe.entryStatus).toBe('EVISA_OR_CONDITIONAL');
    expect(tpe.referenceFeeVnd).toBe(1_300_000);
    expect(tpe.feeEpistemic).toBe('REFERENCE');
    expect(tpe.isUnknownFee).toBe(false);

    const hkg = evaluateVisaRequirements({ destinationCode: 'HKG' });
    expect(hkg.entryStatus).toBe('EVISA_OR_CONDITIONAL');
    expect(hkg.referenceFeeVnd).toBe(750_000);
    expect(hkg.feeEpistemic).toBe('REFERENCE');
  });

  it('returns VISA_REQUIRED and REFERENCE fee for visa-required destinations', () => {
    const icn = evaluateVisaRequirements({ destinationCode: 'icn' });
    expect(icn.destinationCode).toBe('ICN');
    expect(icn.entryStatus).toBe('VISA_REQUIRED');
    expect(icn.referenceFeeVnd).toBe(1_100_000);
    expect(icn.feeEpistemic).toBe('REFERENCE');

    const cdg = evaluateVisaRequirements({ destinationCode: 'CDG' });
    expect(cdg.entryStatus).toBe('VISA_REQUIRED');
    expect(cdg.referenceFeeVnd).toBe(2_600_000);
    expect(cdg.feeEpistemic).toBe('REFERENCE');
  });

  it('falls back to country name when airport code is not mapped', () => {
    const result = evaluateVisaRequirements({
      destinationCode: 'OKA',
      country: 'Nhật Bản',
      stops: 0,
    });

    expect(result.entryStatus).toBe('VISA_REQUIRED');
    expect(result.countryNameVi).toBe('Nhật Bản');
    expect(result.referenceFeeVnd).toBe(650_000);
    expect(result.feeEpistemic).toBe('REFERENCE');
  });

  it('preserves explicit UNKNOWN state for unmapped destinations instead of treating fee as zero', () => {
    const result = evaluateVisaRequirements({
      destinationCode: 'GRU',
      country: 'Brazil',
      stops: 1,
      stopCity: 'Doha',
      transitAirportCode: 'DOH',
    });

    expect(result.entryStatus).toBe('UNKNOWN');
    expect(result.referenceFeeVnd).toBeNull();
    expect(result.feeEpistemic).toBe('UNKNOWN');
    expect(result.isUnknownFee).toBe(true);
    expect(result.transit.hasTransitWarning).toBe(true);
  });

  it('is pure, deterministic, and never mutates input or observed fares', () => {
    const input: VisaRequirementInput = Object.freeze({
      destinationCode: 'NRT',
      country: 'Nhật Bản',
      stops: 1,
      stopCity: 'Đài Bắc',
      transitAirportCode: 'TPE',
      connectionType: 'SELF_TRANSFER',
      observedFareVnd: 6_890_000,
    });

    const first = evaluateVisaRequirements(input);
    const second = evaluateVisaRequirements(input);

    expect(first).toEqual(second);
    expect(first.observedFareVnd).toBe(6_890_000);
    expect(input.observedFareVnd).toBe(6_890_000);
  });

  it('emits high-risk transit-visa warnings for self-transfer and separate-ticket layovers', () => {
    const selfTransfer = evaluateVisaRequirements({
      destinationCode: 'NRT',
      stops: 1,
      stopCity: 'Seoul',
      transitAirportCode: 'ICN',
      isSelfTransfer: true,
    });

    expect(selfTransfer.transit.connectionType).toBe('SELF_TRANSFER');
    expect(selfTransfer.transit.isSelfTransferOrSeparateTicket).toBe(true);
    expect(selfTransfer.transit.hasTransitWarning).toBe(true);
    expect(selfTransfer.transit.riskLevel).toBe('high');
    expect(selfTransfer.transit.transitHubEntryStatus).toBe('VISA_REQUIRED');
    expect(selfTransfer.transit.warningsVi.some((w) => w.includes('Tự nối chuyến / Tách vé'))).toBe(true);
    expect(selfTransfer.transit.checklistVi.length).toBeGreaterThanOrEqual(2);

    const separateTicket = evaluateVisaRequirements({
      destinationCode: 'CDG',
      stops: 1,
      stopCity: 'London',
      transitAirportCode: 'LHR',
      isSeparateTicket: true,
      airportChange: true,
    });

    expect(separateTicket.transit.connectionType).toBe('SEPARATE_TICKET');
    expect(separateTicket.transit.isSelfTransferOrSeparateTicket).toBe(true);
    expect(separateTicket.transit.riskLevel).toBe('high');
    expect(separateTicket.transit.warningsVi.some((w) => w.includes('đổi sân bay'))).toBe(true);
  });

  it('escalates protected layover risk when transiting through strict transit hubs (UK/US/AU)', () => {
    const normalLayover = evaluateVisaRequirements({
      destinationCode: 'CDG',
      stops: 1,
      stopCity: 'Doha',
      transitAirportCode: 'DOH',
      connectionType: 'PROTECTED_LAYOVER',
    });
    expect(normalLayover.transit.hasTransitWarning).toBe(true);
    expect(normalLayover.transit.isSelfTransferOrSeparateTicket).toBe(false);
    expect(normalLayover.transit.riskLevel).toBe('medium');

    const ukLayover = evaluateVisaRequirements({
      destinationCode: 'CDG',
      stops: 1,
      stopCity: 'London',
      transitAirportCode: 'LHR',
      connectionType: 'PROTECTED_LAYOVER',
    });
    expect(ukLayover.transit.riskLevel).toBe('high');
  });

  it('infers deal connection type from stops, tags, and riskDetails', () => {
    expect(inferDealConnectionType({ stops: 0 })).toBe('DIRECT');
    expect(inferDealConnectionType({ stops: 1 })).toBe('PROTECTED_LAYOVER');
    expect(
      inferDealConnectionType({
        stops: 1,
        tags: ['Self-transfer'],
      }),
    ).toBe('SELF_TRANSFER');
    expect(
      inferDealConnectionType({
        stops: 1,
        riskDetails: 'Chuyến bay tách vé cần lấy lại hành lý',
      }),
    ).toBe('SEPARATE_TICKET');
  });
});
