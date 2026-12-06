import { useState } from "react";
import { Boxes, Receipt, Store } from "lucide-react";
import { GhostButton, SecondaryButton, SectionCard } from "../riso/components";
import { useShopWords } from "../shopWords";

export const STOCKROOM_WELCOME_KEY = "lm:stockroom-welcome-v1";

function isDismissed(storage?: Pick<Storage, "getItem"> | null): boolean {
  try {
    const s = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    return s?.getItem(STOCKROOM_WELCOME_KEY) === "1";
  } catch {
    return false;
  }
}

function saveDismissed(storage?: Pick<Storage, "setItem"> | null): void {
  try {
    const s = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    s?.setItem(STOCKROOM_WELCOME_KEY, "1");
  } catch {
    /* private window: nothing kept */
  }
}

/**
 * First-run orientation card for combined-plan owners visiting the Stockroom side
 * while their stockroom has no items yet. Every feature stays reachable; owners
 * can dismiss this card once they are oriented.
 */
export function StockroomWelcomeCard({
  onOpen,
  onCountStock,
  storage,
}: {
  onOpen?: (page: string) => void;
  onCountStock?: () => void;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
}) {
  const w = useShopWords();
  const [hidden, setHidden] = useState(() => isDismissed(storage));
  if (hidden) return null;

  const dismiss = () => {
    saveDismissed(storage);
    setHidden(true);
  };

  return (
    <SectionCard
      title="Welcome to your stockroom"
      description={w("Keep track of copies on hand, in-person sales and stores in one place.")}
      actions={
        <GhostButton size="sm" onClick={dismiss}>
          Hide guide
        </GhostButton>
      }
      collapsible={false}
    >
      <div className="rp-sr-welcome" data-stockroom-welcome="">
        <article className="rp-sr-welcome-tile">
          <div className="rp-sr-welcome-icon" aria-hidden="true">
            <Boxes size={18} />
          </div>
          <h3 className="rp-sr-welcome-title">{w("Count your stock")}</h3>
          <p className="rp-sr-welcome-copy">
            {w("Set how many copies you have on hand and when you want a low-stock alert.")}
          </p>
          {onCountStock && (
            <SecondaryButton size="sm" onClick={onCountStock}>
              {w("Count stock")}
            </SecondaryButton>
          )}
        </article>

        <article className="rp-sr-welcome-tile">
          <div className="rp-sr-welcome-icon" aria-hidden="true">
            <Receipt size={18} />
          </div>
          <h3 className="rp-sr-welcome-title">Record an in-person sale</h3>
          <p className="rp-sr-welcome-copy">
            {w("Log a sale from a fair, market or your desk so stock stays accurate.")}
          </p>
          {onOpen && (
            <SecondaryButton size="sm" onClick={() => onOpen("manual")}>
              Record a sale
            </SecondaryButton>
          )}
        </article>

        <article className="rp-sr-welcome-tile">
          <div className="rp-sr-welcome-icon" aria-hidden="true">
            <Store size={18} />
          </div>
          <h3 className="rp-sr-welcome-title">{w("Track stockists")}</h3>
          <p className="rp-sr-welcome-copy">
            {w("Note copies left with shops on consignment and see what they owe you.")}
          </p>
          {onOpen && (
            <SecondaryButton size="sm" onClick={() => onOpen("consignment")}>
              Open stockists
            </SecondaryButton>
          )}
        </article>
      </div>
    </SectionCard>
  );
}
