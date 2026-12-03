import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { ReadinessItem } from "../launchReadiness";
import { buildStoreHealth } from "./storeHealth";

/**
 * Collapsible "Store health" card on Home: quietly reassures owners when everything
 * looks good, or unfolds concrete 1-click fixes when something needs polish.
 */
export function StoreHealthCard({
  books,
  readiness,
  services = false,
  onOpen,
}: {
  books: any[] | null;
  readiness: ReadinessItem[] | null;
  services?: boolean;
  onOpen: (tab: string) => void;
}) {
  const w = useShopWords();
  const [open, setOpen] = useState(false);
  const items = buildStoreHealth({ books, readiness, services, w });

  if (items.length === 0) {
    return (
      <div className="rp-health-ok" role="status" data-store-health="ok">
        <CheckCircle2 size={16} aria-hidden />
        <span>Store health: everything looks ready for shoppers.</span>
      </div>
    );
  }

  return (
    <SectionCard
      title="Store health"
      description={items.length === 1 ? "1 quick thing worth tidying up." : `${items.length} quick things worth tidying up.`}
      actions={
        <div className="rp-health-head-actions">
          <StatusBadge tone="warning" glyph={false}>
            {items.length} {items.length === 1 ? "item" : "items"}
          </StatusBadge>
          <SecondaryButton
            size="sm"
            aria-expanded={open}
            icon={open ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Hide" : "Review"}
          </SecondaryButton>
        </div>
      }
      collapsible={false}
    >
      {open && (
        <ul className="rp-health-list" data-store-health="list">
          {items.map((item) => (
            <li key={item.id} className="rp-health-row">
              <div className="rp-health-copy">
                <strong className="rp-health-label">
                  <Sparkles size={13} aria-hidden /> {item.label}
                </strong>
                <span className="rp-health-detail">{item.detail}</span>
              </div>
              <SecondaryButton size="sm" onClick={() => onOpen(item.targetTab)}>
                {item.actionLabel}
              </SecondaryButton>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
