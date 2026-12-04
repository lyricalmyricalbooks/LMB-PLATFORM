import { Sparkles } from "lucide-react";
import { Dialog, SecondaryButton } from "../riso/components";
import type { StoreHealthItem } from "./storeHealth";

/**
 * Store health, as Home's "Tidy up" to-do (calmer admin plan, 4 December 2026): the To do tile counts the small things
 * worth fixing and its Review button opens this window with a one-click fix for each. It replaced a separate card far
 * below Today. Nothing to tidy: the tile simply isn't there, like every other to-do.
 */
export function StoreHealthDialog({ open, items, onClose, onOpen }: {
  open: boolean;
  items: StoreHealthItem[];
  onClose: () => void;
  onOpen: (tab: string) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Tidy up"
      description={items.length === 1 ? "1 small thing worth fixing before shoppers notice." : `${items.length} small things worth fixing before shoppers notice.`}>
      <ul className="rp-health-list" data-store-health="list">
        {items.map((item) => (
          <li key={item.id} className="rp-health-row">
            <div className="rp-health-copy">
              <strong className="rp-health-label"><Sparkles size={13} aria-hidden /> {item.label}</strong>
              <span className="rp-health-detail">{item.detail}</span>
            </div>
            <SecondaryButton size="sm" onClick={() => { onClose(); onOpen(item.targetTab); }}>{item.actionLabel}</SecondaryButton>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
