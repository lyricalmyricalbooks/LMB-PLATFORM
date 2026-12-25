// Activity logs (the account menu): the latest 100 changes, a day at a time, each with the part of the shop it touched.
import { useEffect, useMemo, useState } from "react";
import { BadgePercent, Boxes, ChevronRight, History, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Truck, Users, type LucideIcon } from "lucide-react";
import { adminApi } from "./api";
import { activityDays, activityPart, activityWords, PART_NAMES, PART_PAGE, type ActivityPart } from "./activityLog";
import { RowPic, type BoardTone } from "./riso/board";
import { Dialog, EmptyState, ErrorState, LoadingState, SearchField, SecondaryButton } from "./riso/components";
import { Chips } from "./riso/popup";
import { StoryPart } from "./riso/story";
import { useShopWords } from "./shopWords";

const PIC: Record<ActivityPart, { icon: LucideIcon; tone: BoardTone }> = {
  products: { icon: ShoppingBag, tone: "sky" }, orders: { icon: ShoppingCart, tone: "mint" }, customers: { icon: Users, tone: "lilac" }, discounts: { icon: BadgePercent, tone: "apricot" },
  shipping: { icon: Truck, tone: "sky" }, stock: { icon: Boxes, tone: "sky" }, settings: { icon: SlidersHorizontal, tone: "mint" }, safety: { icon: ShieldCheck, tone: "lilac" }, other: { icon: History, tone: "lilac" },
};

export function ActivityLogDialog({ open, onClose, appearance }: { open: boolean; onClose: () => void; appearance: "light" | "dark" }) {
  const w = useShopWords();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [part, setPart] = useState<ActivityPart | "">("");
  const [term, setTerm] = useState("");
  const load = async () => {
    setLoading(true); setError(false);
    try { setLogs(await adminApi.getAuditLog(100) || []); } catch { setError(true); } finally { setLoading(false); }
  };
  useEffect(() => { if (open) void load(); }, [open]);

  // Only the parts something happened in: a chip is never a dead end.
  const parts = useMemo(() => { const here = new Set(logs.map(activityPart)); return (Object.keys(PART_NAMES) as ActivityPart[]).filter((p) => here.has(p)); }, [logs]);
  const typed = term.trim().toLowerCase();
  const days = activityDays(logs.filter((l) => (!part || activityPart(l) === part) && (!typed || `${w(activityWords(l))} ${PART_NAMES[activityPart(l)]} ${l.actor || l.by || ""}`.toLowerCase().includes(typed))));

  return (
    <Dialog open={open} onClose={onClose} size="lg" appearance={appearance} title="Activity logs" description="The latest 100 changes, newest first. Press one to open that part of your shop."
      footer={<SecondaryButton onClick={load} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</SecondaryButton>}>
      <div className="rp-story rp-pop">
        <SearchField label="Search activity" placeholder="Search activity…" value={term} onChange={(e) => setTerm(e.target.value)} />
        {parts.length > 1 && <Chips<ActivityPart | ""> label="Show" hideLabel value={part} onChange={setPart} options={[{ value: "", label: "Everything" }, ...parts.map((p) => ({ value: p, label: PART_NAMES[p] }))]} />}
        {loading && !logs.length ? <LoadingState label="Loading activity…" />
          : error ? <ErrorState title="Couldn't load the activity log" description="Check your connection, then try again." onRetry={load} />
          : !logs.length ? <EmptyState title="Nothing recorded yet" description={w("Changes to books, shipping, discounts, settings and stock appear here as you make them.")} />
          : !days.length ? <EmptyState title="No matching activity" description="Try another part of your shop or another word." />
          : days.map((d) => (
            <StoryPart key={d.day} title={d.day} aside={`${d.lines.length} ${d.lines.length === 1 ? "change" : "changes"}`}>
              <ul className="rp-storylines">
                {d.lines.map((l) => {
                  const inside = <>
                    <RowPic icon={PIC[l.part].icon} tone={PIC[l.part].tone} />
                    <span className="rp-storyline-main"><strong>{w(l.words)}</strong><small>{[w(PART_NAMES[l.part]), l.at?.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }), l.by && `by ${l.by}`].filter(Boolean).join(", ")}</small></span>
                  </>;
                  const page = PART_PAGE[l.part];
                  return <li key={l.id}>{page ? <a className="rp-storygo" href={`#${page}`} onClick={onClose}>{inside}<ChevronRight size={18} aria-hidden /></a> : inside}</li>;
                })}
              </ul>
            </StoryPart>
          ))}
      </div>
    </Dialog>
  );
}
