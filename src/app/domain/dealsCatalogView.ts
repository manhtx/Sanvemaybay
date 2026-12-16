import type { Deal } from "../data/deals";
import { defaultPreferences, type UserPreferences } from "../lib/preferences";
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

export interface DealsCatalogEntry {
  deal: Deal;
  matchedPromotions: CatalogPromotionDisclosure[];
  bestPromotion: CatalogPromotionDisclosure | null;
  bestEstimatedSaving: number;
}

export interface BuildDealsCatalogViewOptions {
  sort?: DealsCatalogSortMode;
  preferences?: UserPreferences;
  promotions?: Promotion[];
  now?: Date;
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

/**
 * Builds a pure catalog view for DealsPage by optionally applying transparent
 * preference-based ranking (`rankPersonalizedFeed`) and attaching active,
 * source-cited promotion disclosures (`matchPromotions`) without mutating input
 * deals or altering Deal Score / observed price facts.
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

  const baseDeals = [...deals];
  const orderedDeals =
    sort === "personalized" ? rankPersonalizedFeed(baseDeals, preferences) : baseDeals;

  return orderedDeals.map((deal) => {
    const matches = matchPromotions(deal, promotions, now);
    const matchedPromotions = matches.map(toCatalogPromotionDisclosure);
    const bestPromotion = matchedPromotions[0] ?? null;

    return {
      deal,
      matchedPromotions,
      bestPromotion,
      bestEstimatedSaving: bestPromotion ? bestPromotion.estimatedSaving : 0,
    };
  });
}
