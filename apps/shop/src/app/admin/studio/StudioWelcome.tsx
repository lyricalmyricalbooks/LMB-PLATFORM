// The one-time welcome (30 December 2026): the first time a new shop's website opens in the designer, what the samples on
// it are, what shoppers see instead, and the first thing to do. Remembered with the rest of the screen (studioUiState.ts).
import { useId, useRef } from "react";
import { useFocusTrap } from "../riso/components";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";

const PICTURE = `${(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/")}starters/wrapped/welcome.svg`;

export function StudioWelcome({ shop, service, words, narrow, onAdd, onClose }: {
  shop: string; /** A shop of services has prices, not shelves. */ service: boolean; words: (text: string) => string; narrow: boolean;
  onAdd: () => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null), id = useId();
  useFocusTrap(box, true, onClose);
  return <div className="studio-welcome-back" data-sheet={narrow || undefined}>
    <div ref={box} className="studio-welcome" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-b`} tabIndex={-1} data-studio-welcome>
      <img src={PICTURE} alt="" width={520} height={210} />
      <div className="studio-welcome-body">
        <h2 id={`${id}-t`}>{shop && shop !== DEFAULT_SHOP_NAME ? `Welcome to ${shop}` : "Welcome to your website"}</h2>
        <p id={`${id}-b`}>{service
          ? "We filled the price list with samples so you can see it full. Shoppers only see what you add yourself."
          : "We filled the shelves with samples so you can see it full. Shoppers only see wrapped things until you add your own."}</p>
        <button type="button" className="studio-welcome-add" data-autofocus="" onClick={onAdd}>{service ? "Add your first service" : words("Add your first book")}</button>
        <button type="button" className="studio-welcome-look" onClick={onClose}>Look around first</button>
      </div>
    </div>
  </div>;
}
