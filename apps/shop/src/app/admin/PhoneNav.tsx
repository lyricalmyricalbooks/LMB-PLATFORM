import { CircleHelp, LayoutGrid, Moon, Newspaper, Sun, Tent, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { pageLook, type AreaTone } from "./riso/areas";

// Phones (v3 mockups, 11 Nov 2026): a bottom menu with the side's first four items and, when the side has more than
// five, a More pill that opens a page listing the rest, then fair mode, What's new, help and the night look (the top bar's
// fair mode, bell and help are hidden on phones).
export interface PhoneNavItem { id: string; label: string; children?: { id: string }[]; badge?: number }

export function phoneNavSplit<T>(items: T[]): { shown: T[]; more: T[] } {
  return items.length > 5 ? { shown: items.slice(0, 4), more: items.slice(4) } : { shown: items, more: [] };
}

/** A row on the More page: its picture, its name and a line about it. */
function MoreCard({ icon: Icon, tone, label, sub, onClick, ...rest }: {
  icon?: LucideIcon; tone: AreaTone; label: ReactNode; sub: string; onClick: () => void; "aria-current"?: "page"; "aria-pressed"?: boolean;
}) {
  return (
    <li><button type="button" className="rp-more-card" onClick={onClick} {...rest}>
      <span className="rp-more-pic" data-tone={tone} aria-hidden>{Icon && <Icon />}</span>
      <span className="rp-more-label">{label}</span><span className="rp-more-sub">{sub}</span>
    </button></li>
  );
}

/** A menu item's picture is its own page's, or its first page's when it only gathers others. */
const lookOf = (n: PhoneNavItem) => { const own = pageLook(n.id, n.label); return own.icon || !n.children?.length ? own : pageLook(n.children[0].id, n.label); };

/** A name too long for a fifth of a phone runs into its neighbour. */
const SHORT: Record<string, string> = { "Tax & Bookkeeping": "Bookkeeping" };

export function PhoneNav({ items, activeId, onPick, fairMode, onFair, onHelp, night, onNight, onNews }: {
  items: PhoneNavItem[]; activeId: string | null; onPick: (id: string) => void;
  fairMode?: boolean; onFair?: () => void; onHelp: () => void; night: boolean; onNight: () => void; onNews?: () => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { shown, more } = phoneNavSplit(items);
  const moreActive = more.some((n) => n.id === activeId);
  useEffect(() => { setMoreOpen(false); }, [activeId]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMoreOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);
  const pick = (id: string) => { setMoreOpen(false); onPick(id); };
  return (
    <>
      {moreOpen && (
        <section className="rp-more-page" aria-label="More">
          <h2 className="rp-more-title">More</h2>
          <ul className="rp-more-list">
            {more.map((n) => {
              const look = lookOf(n);
              return <MoreCard key={n.id} icon={look.icon} tone={look.tone} label={n.label} aria-current={n.id === activeId ? "page" : undefined}
                sub={(n.children?.length || 1) === 1 ? "1 page" : `${n.children!.length} pages`} onClick={() => pick(n.id)} />;
            })}
            {onFair && <MoreCard icon={Tent} tone="mint" label={fairMode ? "End fair mode" : "Start fair mode"}
              sub={fairMode ? "Back to the whole stockroom" : "Till, QR codes and stock check only"} onClick={() => { setMoreOpen(false); onFair(); }} />}
            {onNews && <MoreCard icon={Newspaper} tone="lilac" label="What's new" sub="The latest changes to your admin" onClick={() => { setMoreOpen(false); onNews(); }} />}
            <MoreCard icon={CircleHelp} tone="sky" label="Help" sub="Answers, a tour and a person to ask" onClick={() => { setMoreOpen(false); onHelp(); }} />
            <MoreCard icon={night ? Sun : Moon} tone="apricot" label={night ? "Day look" : "Night look"} sub="Change how the admin looks" aria-pressed={night} onClick={onNight} />
          </ul>
        </section>
      )}
      <nav className="rp-bottom-nav" aria-label="Main menu">
        {shown.map((n) => {
          const { icon: Icon, tone } = lookOf(n);
          return (
            <button key={n.id} type="button" className="rp-bottom-pill" data-nav={n.id} data-tone={tone} aria-current={!moreOpen && n.id === activeId ? "page" : undefined} onClick={() => pick(n.id)}>
              <span className="rp-bottom-pic" aria-hidden>{Icon && <Icon />}</span>
              {SHORT[n.label] || n.label}{n.badge ? <span className="rp-bottom-badge" aria-label={`${n.badge} waiting`}>{n.badge}</span> : null}
            </button>
          );
        })}
        {more.length > 0 && (
          <button type="button" className="rp-bottom-pill" data-nav="more" data-tone="sky" aria-expanded={moreOpen} aria-current={moreOpen || moreActive ? "page" : undefined}
            onClick={() => setMoreOpen((v) => !v)}><span className="rp-bottom-pic" aria-hidden><LayoutGrid /></span>More</button>
        )}
      </nav>
    </>
  );
}
