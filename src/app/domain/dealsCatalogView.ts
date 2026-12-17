import type { Deal } from "../data/deals";
import { defaultPreferences, type UserPreferences } from "../lib/preferences";
import {
  compareTrueCostWithVietnamAirlines,
  getCarrier20kgBaggageTariff,
} from "./costEpistemic";
import { isSourceCitedPromotion, PROMOTION_CATALOG } from "./promotionCatalog";
import { matchPromotions, type MatchedPromotion, type Promotion } from "./promotionMatching";
import { rankPersonalizedFeed } from "./travelFeed";

export type DealsCatalogSortMode = "score" | "personalized" | "discount" | "price_asc" | "date_near";

export interface CatalogPromotionDisclosure {
  id: string;
  provider: string;
  code?: string;
  estimatedSaving: number;
  validFrom: string;
  validUntil: string;
  minimumFare: number | null;
  conditions: string[];
  sourceUrl?: string;
  sourceLabel?: string;
}

export interface CatalogBaggage20kgComparison {
  hasKnownTariff: boolean;
  feeVnd: number | null;
  effectiveTotalVnd: number;
  isInternational: boolean;
  tripLegs: 1 | 2;
  tariffSourceName: string;
  tariffSourceUrl: string;
  tariffUpdatedAt: string;
  tariffNote: string;
}

export interface DealsCatalogEntry {
  deal: Deal;
  matchedPromotions: CatalogPromotionDisclosure[];
  bestPromotion: CatalogPromotionDisclosure | null;
  bestEstimatedSaving: number;
  baggage20kg: CatalogBaggage20kgComparison | null;
}

export interface BuildDealsCatalogViewOptions {
  sort?: DealsCatalogSortMode;
  preferences?: UserPreferences;
  promotions?: Promotion[];
  now?: Date;
  include20kgBaggage?: boolean;
}

function toCatalogPromotionDisclosure(match: MatchedPromotion): CatalogPromotionDisclosure {
  const { promotion, estimatedSaving } = match;
  const cited = isSourceCitedPromotion(promotion);
  const minimumFare =
    typeof promotion.minimumFare === "number" && Number.isFinite(promotion.minimumFare)
      ? promotion.minimumFare
      : null;

  return {
    id: promotion.id,
    provider: promotion.provider,
    ...(promotion.code ? { code: promotion.code } : {}),
    estimatedSaving,
    validFrom: promotion.validFrom,
    validUntil: promotion.validUntil,
    minimumFare,
    conditions: [...promotion.conditions],
    ...(cited ? { sourceUrl: promotion.sourceUrl, sourceLabel: promotion.sourceLabel } : {}),
  };
}

function computeBaggage20kgComparison(deal: Deal): CatalogBaggage20kgComparison {
  const isInternational =
    deal.tripType === "international" ||
    (deal.region !== "domestic" &&
      deal.country !== "Việt Nam" &&
      deal.country !== "Vietnam");
  const tripLegs: 1 | 2 = deal.returnDate ? 2 : 1;
  const tariff = getCarrier20kgBaggageTariff(deal.airlineCode || deal.airline);
  const hasKnownTariff = tariff !== null;

  const comparison = compareTrueCostWithVietnamAirlines({
    basePrice: deal.price,
    airlineCode: deal.airlineCode,
    airline: deal.airline,
    isInternational,
    tripLegs,
  });

  // Never treat an unknown carrier's baggage fee as 0 VND.
  const feeVnd = hasKnownTariff
    ? comparison.candidateBaggage20kgVnd
    : comparison.candidateBaggage20kgVnd > 0
      ? comparison.candidateBaggage20kgVnd
      : null;

  const effectiveTotalVnd =
    feeVnd !== null ? deal.price + feeVnd : deal.price;

  return {
    hasKnownTariff,
    feeVnd,
    effectiveTotalVnd,
    isInternational,
    tripLegs,
    tariffSourceName: comparison.tariffSourceName,
    tariffSourceUrl: comparison.tariffSourceUrl,
    tariffUpdatedAt: comparison.tariffUpdatedAt,
    tariffNote: comparison.tariffNote,
  };
}

/**
 * Builds a pure catalog view for DealsPage by optionally applying transparent
 * preference-based ranking (`rankPersonalizedFeed`), optional 20kg checked-baggage
 * true-cost comparison (`compareTrueCostWithVietnamAirlines`) for fair `price_asc`
 * sorting, and attaching active, source-cited promotion disclosures (`matchPromotions`)
 * without mutating input deals or altering Deal Score / observed price facts.
 */
export function buildDealsCatalogView(
  deals: readonly Deal[],
  options: BuildDealsCatalogViewOptions = {},
): DealsCatalogEntry[] {
  if (!Array.isArray(deals) || deals.length === 0) {
    return [];
  }

  const sort = options.sort ?? "score";
  const preferences = options.preferences ?? defaultPreferences;
  const promotions = options.promotions ?? PROMOTION_CATALOG;
  const now = options.now ?? new Date();
  const include20kgBaggage = options.include20kgBaggage ?? false;

  const baseDeals = [...deals];
  const orderedDeals =
    sort === "personalized" ? rankPersonalizedFeed(baseDeals, preferences) : baseDeals;

  const entries: DealsCatalogEntry[] = orderedDeals.map((deal) => {
    const matches = matchPromotions(deal, promotions, now);
    const matchedPromotions = matches.map(toCatalogPromotionDisclosure);
    const bestPromotion = matchedPromotions[0] ?? null;
    const baggage20kg = include20kgBaggage ? computeBaggage20kgComparison(deal) : null;

    return {
      deal,
      matchedPromotions,
      bestPromotion,
      bestEstimatedSaving: bestPromotion ? bestPromotion.estimatedSaving : 0,
      baggage20kg,
    };
  });

  if (sort === "price_asc") {
    entries.sort((a, b) => {
      const aPrice = a.baggage20kg ? a.baggage20kg.effectiveTotalVnd : a.deal.price;
      const bPrice = b.baggage20kg ? b.baggage20kg.effectiveTotalVnd : b.deal.price;
      return aPrice - bPrice;
    });
  }

  return entries;
}
