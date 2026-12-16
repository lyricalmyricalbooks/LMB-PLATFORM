import { useEffect, useRef, useState } from "react";
import { publicApi } from "../../lib/publicApi";
import { getCopy } from "./storeCopy";

export function OrderRefresh({ orderKey, access, design, onFresh }: {
  orderKey: string;
  access: { key?: string; email?: string };
  design: any;
  onFresh: (order: any) => void;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);
  async function refresh() {
    const ticket = ++request.current;
    setState("loading");
    try {
      const fresh = await publicApi.getPublicOrder(orderKey, access);
      if (ticket !== request.current) return;
      if (!fresh || (fresh.id || fresh.orderId) !== orderKey) {
        setState("error");
        return;
      }
      onFresh(fresh);
      setState("done");
    } catch {
      if (ticket === request.current) setState("error");
    }
  }
  return <div className="flex flex-wrap items-center gap-3">
    <button type="button" disabled={state === "loading"} onClick={refresh} className="fm-track-btn fm-track-btn-ghost min-h-[44px]">
      {getCopy(design, state === "loading" ? "trackRefreshing" : "trackRefresh")}
    </button>
    <span role="status" className="fm-track-mono">
      {state === "error" ? getCopy(design, "trackRefreshFailed") : state === "done" ? getCopy(design, "trackRefreshed") : ""}
    </span>
  </div>;
}
