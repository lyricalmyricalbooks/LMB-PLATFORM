// Analytics › Checkout: the way to a purchase as one shape, where most people stop, how far they get once they have
// started to pay, and what went wrong at the end.
import { BoardTile, RankBars } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import type { AnalyticsModel } from "./analyticsModel";
import { PathShape } from "./charts";
import { checkoutInside } from "./salesModel";
import { Tiles, fmt, pct, plural } from "./parts";

const STOP_WORDS: Record<string, string> = { add_to_cart: "Before adding to the bag", checkout_start: "Before starting checkout", purchase: "Before paying" };

export function CheckoutTab({ model, w, onHelp }: { model: AnalyticsModel; w: (text: string) => string; onHelp: () => void }) {
  const steps = model.funnel?.map((s) => ({ ...s, label: w(s.label) })) ?? null;
  if (!steps || steps.every((s) => s.count === 0)) return <EmptyState sketch="rows" title={steps ? "Nobody yet in this period" : "Not recorded yet"} description="How far people get on the way to paying shows here once your shop has visitors." />;
  const drops = steps.map((s, i) => ({ from: steps[i - 1], to: s, lost: i ? steps[i - 1].count - s.count : 0 })).filter((d) => d.from && d.lost > 0).sort((a, b) => b.lost / b.from.count - a.lost / a.from.count);
  const worst = drops[0], last = steps[steps.length - 1];
  const inside = checkoutInside(model.rows);
  const wrong = inside ? [
    { key: "fields", name: "Left a box empty", value: inside.fields }, { key: "declined", name: "Card turned down", value: inside.declined }, { key: "failed", name: "Something broke", value: inside.failed },
  ].filter((r) => r.value > 0).sort((a, b) => b.value - a.value) : [];
  return (
    <>
      <Tiles cut="12" label="Path to a purchase">
        <BoardTile title="Path to a purchase" tone="lilac" aside={<span className="an-aside">{pct((last.count / Math.max(1, steps[0].count)) * 100)} made it to the end</span>}>
          <PathShape steps={steps.map((s, i) => ({ key: s.key, label: s.label, count: s.count, text: fmt(s.count), of: s.ofPrevious === null ? null : `${pct(s.ofPrevious)} went on`, lost: i && steps[i - 1].count > s.count ? `${fmt(steps[i - 1].count - s.count)} stopped` : null }))} />
        </BoardTile>
      </Tiles>
      <Tiles cut="4-4-4" label="Inside checkout">
        <BoardTile title="Where most people stop" chart="apricot" art="list" phone>
          {worst ? <>
            <p className="rp-btile-big" data-size="words">{STOP_WORDS[worst.to.key] || `Before “${worst.to.label.toLowerCase()}”`}</p>
            <p className="rp-btile-note">{fmt(worst.lost)} of {plural(worst.from.count, "person", "people")} went no further.</p>
            <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={onHelp}>What to check</SecondaryButton></div>
          </> : <p className="rp-btile-empty">Nobody has dropped out on the way.</p>}
        </BoardTile>
        <BoardTile title="Once they start to pay" chart="lilac" art={inside ? undefined : "card"} phone>
          {inside ? <RankBars label="Steps inside checkout" rows={inside.steps.map((s) => ({ key: s.key, name: s.label, value: s.count, text: fmt(s.count), tone: "lilac" }))} />
            : <p className="rp-btile-empty">Each step of your checkout is counted here once people start to pay.</p>}
        </BoardTile>
        <BoardTile title="When paying went wrong" chart="apricot" art={wrong.length ? undefined : "shield"} phone>
          {wrong.length ? <><RankBars label="What went wrong" rows={wrong.map((r) => ({ ...r, text: plural(r.value, "time"), tone: "apricot" }))} />
            <p className="rp-btile-note rp-btile-foot">{wrong[0].key === "fields" ? "Fewer questions means fewer empty boxes." : wrong[0].key === "declined" ? "A second way to pay gives them another try." : "Try your own checkout to see what they saw."}</p></>
            : <p className="rp-btile-empty">{inside ? "Nothing went wrong for anyone in these days." : "Cards turned down and boxes left empty show here."}</p>}
        </BoardTile>
      </Tiles>
    </>
  );
}
