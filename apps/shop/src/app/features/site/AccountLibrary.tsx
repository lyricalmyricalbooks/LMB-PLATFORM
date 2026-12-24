import { Download, Headphones, Play } from "lucide-react";
import { libraryEntries, type DigitalEntry } from "./digitalLine";
import { regionProps } from "./storefrontRegions";
import { getCopy } from "./storeCopy";

/**
 * The account's Library (Digital D1b): every download from every paid order in one list, each file once (through the
 * newest order that holds it). Nothing shows until the shopper owns a download. Words: Text & labels › Customer account ›
 * Downloads & library; region `accountLibrary`.
 */
export function AccountLibrary({ design, orders, entriesByOrder, onDownload, onPlay }: {
  design: any;
  orders: any[];
  entriesByOrder: Record<string, DigitalEntry[]>;
  onDownload: (order: any, itemId: string, variantId: string, file: number) => void;
  /** Digital D3 (Beta): open the in-page player for an audiobook or video. Without it only Download shows. */
  onPlay?: (item: DigitalEntry & { order: any }) => void;
}) {
  const library = libraryEntries(orders, entriesByOrder);
  if (library.length === 0) return null;
  const download = getCopy(design, "accountDownload");
  return (
    <section {...regionProps("accountLibrary")} aria-labelledby="fm-account-library" className="fm-acct-sec fm-acct-part">
      <h2 id="fm-account-library" className="fm-acct-h2">{getCopy(design, "accountLibraryTitle")}</h2>
      <p className="fm-acct-soft">{getCopy(design, "accountLibraryText")}</p>
      <ul className="fm-acct-lines">
        {library.map((item) => (
          <li key={`${item.itemId}|${item.variantId}|${item.file}`} className="fm-acct-plain">
            <div>
              <strong>{item.title}</strong>
              <p className="fm-acct-soft">{getCopy(design, "accountLibraryFrom", { order: item.order.orderId || item.order.id })}</p>
            </div>
            <div className="fm-acct-acts">
              {onPlay && item.media && (
                <button type="button" onClick={() => onPlay(item)} className="fm-track-btn" aria-label={`${getCopy(design, item.media === "video" ? "accountWatch" : "accountListen")}: ${item.title}`}>
                  {item.media === "video" ? <Play size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />}
                  {getCopy(design, item.media === "video" ? "accountWatch" : "accountListen")}
                </button>
              )}
              <button type="button" onClick={() => onDownload(item.order, item.itemId, item.variantId, item.file)} className="fm-track-btn fm-track-btn-ghost" aria-label={`${download}: ${item.title}`}>
                <Download size={16} aria-hidden="true" /> {download}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
