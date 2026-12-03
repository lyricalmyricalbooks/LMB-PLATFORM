import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";

// "Limit 2 per order" under the product page's price (Studio › Style › Book page › showPdpOrderLimit, on unless
// turned off) when the product or the chosen size has a limit per order. Display only: the bag stops at the limit and
// the server refuses an order over it. Words: Text & labels › Product page (`pdpOrderLimit*`).
export default function OrderLimitNote({ design, limit, reached }: { design: any; limit: number | null; reached: boolean }) {
  if (!limit) return null;
  const text = getCopy(design, reached ? "pdpOrderLimitReached" : "pdpOrderLimit", { count: String(limit) });
  if (!String(text).trim()) return null;
  return <p {...regionProps("productOrderLimit")} className="fm-pdp-order-limit fm-pdp-meta w-full basis-full">{text}</p>;
}
