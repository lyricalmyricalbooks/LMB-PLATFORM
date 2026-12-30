// Marketing › SEO, "Also worth a look": four small doors to pages that help with Google too, each with its answer on it.
// The words are worked out in worthALook.ts; the control room's `searchtable` switch takes them away.
import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { SearchRow } from "../../shared/searchedPages";
import { adminApi } from "./api";
import { googleConnectApi, type ShoppingProblems } from "./googleConnect";
import { addDays } from "./overview/overviewInsights";
import { askedLook, ideasLook, shoppingLook, speedLook, type Look } from "./worthALook";

const DAYS = 28;
const PLACE: Record<"speed" | "shopping" | "asked", string> = { speed: "#analytics/traffic", shopping: "#settings/google", asked: "#analytics/traffic" };

export function AlsoLook({ queries, shop, shopping, onIdeas }: {
  queries: SearchRow[] | null; shop: { books: any[]; pages: any[]; settings: any };
  /** This shop sends its products to Google Shopping. */ shopping: boolean; onIdeas: () => void;
}) {
  const [days, setDays] = useState<any[] | "failed" | null>(null);
  const [turned, setTurned] = useState<ShoppingProblems | null>(null);
  useEffect(() => {
    let live = true;
    const today = new Date().toISOString().slice(0, 10); // the shop's counter keeps UTC days
    adminApi.getDailyAnalyticsBetween(addDays(today, -(DAYS - 1)), today).then((list: any[]) => { if (live) setDays(list); }, () => { if (live) setDays("failed"); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!shopping) return;
    let live = true;
    googleConnectApi.shoppingProblems().then((p) => { if (live) setTurned(p); }, () => {});
    return () => { live = false; };
  }, [shopping]);
  const looks = useMemo(() => {
    const counted = Array.isArray(days) ? days : null;
    return [counted && speedLook(counted), shoppingLook(turned), ideasLook(queries, shop), counted && askedLook(counted)].filter((l): l is Look => !!l);
  }, [days, turned, queries, shop]);
  if (!looks.length) return null;
  const inside = (l: Look) => <><span><b>{l.title}</b><small>{l.text}</small></span><ChevronRight size={18} aria-hidden="true" /></>;
  return (
    <section className="sf-also" aria-labelledby="sf-also">
      <div className="sf-part-head"><h2 id="sf-also">Also worth a look</h2></div>
      <ul>{looks.map((l) => <li key={l.id} data-needs={l.needs || undefined}>{l.id === "ideas" ? <button type="button" onClick={onIdeas}>{inside(l)}</button> : <a href={PLACE[l.id]}>{inside(l)}</a>}</li>)}</ul>
    </section>
  );
}
