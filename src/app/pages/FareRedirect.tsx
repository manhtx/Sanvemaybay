import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import { COPY } from "../copy";
import { getDealById } from "../data/api";
import { farePath } from "../lib/routes";
import { useLocale } from "../lib/useLocale";

/** Old /deals/:id links (emails, shares) open the route page on that fare. */
export function FareRedirect() {
  const { id = "" } = useParams();
  const copy = COPY[useLocale()].common;
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    getDealById(id)
      .then((fare) => active && setTarget(fare ? farePath(fare) : "/explore"))
      .catch(() => active && setTarget("/explore"));
    return () => {
      active = false;
    };
  }, [id]);
  return target ? <Navigate to={target} replace /> : <main role="status" className="px-4 py-24 text-center text-muted">{copy.loading}</main>;
}
