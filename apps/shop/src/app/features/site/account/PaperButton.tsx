import { useState } from "react";
import { getCopy } from "../storeCopy";
import { savePaper } from "./orderAsk";

const RECEIPTS = ["paid", "partially_refunded", "refunded", "refund_pending"];
/** Whether there is a receipt to download: only for money that arrived. */
export const hasReceipt = (order: any) => RECEIPTS.includes(String(order?.paymentStatus || ""));

/** The shop added a label and is waiting for the parcel. */
export const hasReturnLabel = (order: any) => order?.returnProgress?.state === "approved" && Boolean(order.returnProgress.label);

/** "Download receipt" or "Print your return label" on an order. */
export function PaperButton({ design, order, accessKey, paper, className = "fm-track-btn fm-track-btn-ghost" }: {
  design: any; order: any; accessKey?: string; paper: "orderReceipt" | "returnLabel"; className?: string;
}) {
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const save = async () => {
    if (state === "busy") return;
    setState("busy");
    setState(await savePaper(order, accessKey, paper) ? "" : "failed");
  };
  return <>
    <button type="button" className={className} aria-busy={state === "busy"} disabled={state === "busy"} onClick={save}>
      {paper === "orderReceipt" ? getCopy(design, "trackReqReceipt") : getCopy(design, "trackReqLabel")}
    </button>
    {state === "failed" && <p role="alert" style={{ flexBasis: "100%" }}>{getCopy(design, "trackReqPaperError")}</p>}
  </>;
}
