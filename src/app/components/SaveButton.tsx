import { useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { COPY } from "../copy";
import type { Deal } from "../data/deals";
import { trackProductEvent } from "../lib/analytics";
import { createOpportunitySnapshot, isBookmarkedDeal, mutateBookmarkOptimistic } from "../lib/bookmarks";
import { useLocale } from "../lib/useLocale";

export function SaveButton({ fare, className = "" }: { fare: Deal; className?: string }) {
  const copy = COPY[useLocale()].common;
  const id = fare.opportunityId || fare.id;
  const [saved, setSaved] = useState(() => isBookmarkedDeal(id, typeof window === "undefined" ? undefined : window.localStorage));

  const toggle = async () => {
    const next = !saved;
    setSaved(next);
    const result = await mutateBookmarkOptimistic(id, next, createOpportunitySnapshot(fare));
    setSaved(result.bookmarked);
    if (!result.success) toast.error(copy.saveFailed);
    void trackProductEvent({ eventType: "bookmark", entityId: fare.id, metadata: { bookmarked: result.bookmarked } });
  };

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={saved}
      aria-label={`${saved ? copy.saved : copy.save}: ${fare.fromCode} – ${fare.toCode}`}
      className={`flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-forest hover:bg-white ${className}`}
    >
      <Heart className={`h-5 w-5 ${saved ? "fill-forest" : ""}`} aria-hidden="true" />
    </button>
  );
}
