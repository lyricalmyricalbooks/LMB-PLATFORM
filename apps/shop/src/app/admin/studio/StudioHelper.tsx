// The Helper beside the page in Studio (23 December 2026): the owner says what to change, sees it on the page, and
// keeps it or not. Nothing said here is in the draft until "Keep it": the waiting edits live in the chat, Studio only
// draws them (`onPreview`), and keeping them is one step in Studio's own Undo. Notes: docs/agent-notes/studio/.
import { useEffect, useMemo, useRef } from "react";
import { X } from "lucide-react";
import { addPublish, beforeNow, patchPublish, patchSite, sayInStudio, siteWaiting, useChat, type FindHelp, type HelperMessage, type ProductCard } from "../helper/chat";
import { HelperChat, type StudioChat } from "../helper/HelperChat";
import { HelperLogo } from "../helper/HelperLogo";
import { Lead } from "../helper/tiles";
import type { HelperHelp } from "../helper/HelpAnswer";
import { shopActionsApi } from "../shopHelper";
import { applySite, mergeEdits, readSite, working, type SiteEdit } from "./helperEdits";
import { siteFacts, type SiteCtx } from "./siteFacts";

/** What the rest of the admin does for the chat, from the dashboard around Studio. */
export type HelperHost = { help?: HelperHelp; onOpenDraft: (card: ProductCard) => void; onOpenTab: (tab: string) => void };

type Props = {
  host: HelperHost;
  /** The design as it is now, and everything the chat may look up. */
  ctx: SiteCtx;
  /** Goes up when Publish at the top is pressed while something waits here. */
  publishAsked: number;
  onPreview: (design: any | null) => void;
  onPage: (surface: string) => void;
  onShow: (sectionId: string) => void;
  onKeep: (apply: (design: any) => any, label: string) => void;
  /** What shoppers would see differently if this design went live. */
  summary: (design: any) => { count: number; lines: string[] };
  /** Keeps what waits and puts the design live: "no" when it didn't go through (Studio says why), "look" when starter words need a look first. */
  onPublish: (keep: null | { apply: (design: any) => any; label: string }) => Promise<"done" | "no" | "look">;
  busy: boolean;
  onClose: () => void;
};

const NOTHING = "I couldn’t do that on this page. Try saying which part you mean, or what it should say.";
// Said in place of the AI's own words, which would claim all of it.
const PARTLY = "I could only do part of that. Here’s what changed.";
const listed = (edits: SiteEdit[]) => { const names = edits.map((e) => e.label); return names.length < 4 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`; };
const sectionOf = (e?: SiteEdit): string | undefined => (e?.act.a === "add" ? e.act.section.id : e && "id" in e.act && !e.act.a.startsWith("foot") ? e.act.id : undefined);

export function StudioHelper(p: Props) {
  const { messages } = useChat();
  const now = useRef(p); now.current = p;
  const waiting = siteWaiting(messages), edits = waiting?.site?.edits;
  const shown = useMemo(() => (edits ? applySite(p.ctx.design, edits, p.ctx) : null), [edits, p.ctx]);
  useEffect(() => { p.onPreview(shown); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => now.current.onPreview(null), []);
  // Ready to type straight away. Not on a phone, where the keyboard would cover the page.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (window.matchMedia?.("(min-width: 900px) and (pointer: fine)").matches) panel.current?.querySelector<HTMLInputElement>(".hp-input")?.focus({ preventScroll: true }); }, []);

  const ask = async (words: string, surface?: string): Promise<Omit<HelperMessage, "id" | "from">[] | null> => {
    const was = siteWaiting(), { ctx } = now.current;
    const page = surface && ctx.templates.find((t) => t.id === surface);
    const at: SiteCtx = { ...ctx, ...(page ? { surface: page.id, pageName: page.label, selectedId: null } : {}), design: was ? applySite(ctx.design, was.site!.edits, ctx) : ctx.design };
    const facts = siteFacts(at, words), before = beforeNow();
    const { site } = await shopActionsApi.call({ op: "website", words, facts: facts.text, ...(before.length ? { before } : {}) });
    if (!site || site.about === "other") return null;
    const other = site.page ? facts.refs.get(site.page) : undefined;
    if (other?.kind === "page" && !surface) { now.current.onPage(other.id); return ask(words, other.id); }
    const read = readSite(site, facts, at), out: Omit<HelperMessage, "id" | "from">[] = [];
    if (read.edits.length) {
      // The owner may have worked on while this was thought about: what waits is measured on the page as it is now.
      const latest = now.current.ctx, all = working(latest.design, mergeEdits(was?.site?.edits || [], read.edits), latest);
      if (was) patchSite(was.id, { ...was.site!, status: "replaced" });
      out.push({ asked: words, text: read.missed ? PARTLY : site.say, ...(all.length ? { site: { edits: all, status: "waiting" } } : {}) });
      const show = read.edits.map(sectionOf).find(Boolean);
      if (show) setTimeout(() => now.current.onShow(show), 450);
    } else if (!site.publish) out.push({ asked: words, text: read.missed ? NOTHING : site.say || NOTHING });
    if (site.publish) out.push(...(changesNow(read.edits.length ? out[0].site?.edits : undefined).count ? [{ publish: "asked" as const }] : [{ text: "There’s nothing new to publish. Shoppers already see this design." }]));
    return out;
  };
  const changesNow = (list = siteWaiting()?.site?.edits) => { const { ctx, summary } = now.current; return summary(list ? applySite(ctx.design, list, ctx) : ctx.design); };
  const say = (words: string, find?: FindHelp) => void sayInStudio(words, ask, find);

  const askedAt = useRef(p.publishAsked);
  useEffect(() => { if (p.publishAsked !== askedAt.current) { askedAt.current = p.publishAsked; addPublish(); } }, [p.publishAsked]);

  const undoOne = (m: HelperMessage, key: string) => {
    const left = working(p.ctx.design, m.site!.edits.filter((e) => e.key !== key), p.ctx);
    patchSite(m.id, left.length ? { ...m.site!, edits: left } : { ...m.site!, status: "back" });
  };
  const keepWaiting = (m: HelperMessage) => { const { edits: list } = m.site!; return { apply: (d: any) => applySite(d, list, now.current.ctx), label: `Helper: ${listed(list)}` }; };
  const keep = (m: HelperMessage) => { const { apply, label } = keepWaiting(m); p.onKeep(apply, label); patchSite(m.id, { ...m.site!, status: "kept" }); };
  const publish = async (m: HelperMessage) => {
    const waiting = siteWaiting();
    let result: "done" | "no" | "look" = "no";
    try { result = await p.onPublish(waiting ? keepWaiting(waiting) : null); } catch { result = "no"; }
    if (waiting && (result === "done" || result === "look")) patchSite(waiting.id, { ...waiting.site!, status: "kept" });
    patchPublish(m.id, result);
  };

  const card = (m: HelperMessage) => {
    if (m.publish) return <PublishCard state={m.publish} summary={m.publish === "asked" ? changesNow() : null} busy={p.busy} onYes={() => void publish(m)} onNo={() => patchPublish(m.id, "no")} />;
    const { edits: list, status } = m.site!;
    if (status === "replaced") return null;
    if (status === "kept") return <div className="hp-card" data-status="done" data-strip="done" data-helper-kept><Lead tone="mint" done title={`Kept in your draft: ${listed(list)}`} /></div>;
    if (status === "back") return <div className="hp-card"><Lead tone="plain" title="Put back as it was." /></div>;
    const wrote = list.some((e) => /words|^(card|label|add|link|foot|piece|announce|out)\b/.test(e.key));
    return (
      <div className="hp-card" data-helper-changes>
        <Lead tone="apricot" title={list.length > 1 ? `${list.length} changes on the page` : "Changed on the page"} />
        <ul className="sh-list hb-tile">
          {list.map((e) => (
            <li key={e.key} data-plain={!e.swatch && !e.photo || undefined}>
              {e.swatch ? <span className="sh-pic" aria-hidden><i style={{ background: e.swatch[0] }} /><i style={{ background: e.swatch[1] }} /></span> : e.photo ? <span className="sh-pic" aria-hidden><img src={e.photo} alt="" /></span> : null}
              <div><strong>{e.label}</strong>{e.where && <span>{e.where}</span>}</div>
              <button type="button" aria-label={`Undo: ${e.label}`} onClick={() => undoOne(m, e.key)}>Undo</button>
            </li>
          ))}
        </ul>
        {!wrote && <p className="sh-same">Your words and photos are as they were.</p>}
        <div className="hp-acts">
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => keep(m)}>Keep it</button>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => patchSite(m.id, { ...m.site!, status: "back" })}>{list.length > 1 ? "Put it all back" : "Put it back"}</button>
        </div>
      </div>
    );
  };

  const has = (key: string) => edits?.some((e) => e.key === key);
  const studio: StudioChat = {
    greeting: "Tell me what you’d like to change. You’ll see it on the page straight away.",
    pills: !edits ? [{ label: "Make it warmer", asks: "Make the colours warmer" }, { label: "Change the letters", asks: "Try different letters" }, { label: "Put … first", start: "Put " }, { label: "Rewrite the headline", asks: "Rewrite the headline at the top of this page" }]
      : [...(has("colours") ? [{ label: "A bit softer" }] : []), { label: "Try another", asks: "Try another version of that" }, ...(has("letters") ? [] : [{ label: "Change the letters too" }]), { label: "Publish it" }],
    placeholder: edits ? "Ask for another change" : "What would you like to change?",
    promise: "Shoppers see nothing until you publish.",
    say, card,
  };
  return (
    <section ref={panel} className="sh-panel" aria-label="Helper" data-studio-helper>
      <header>
        <HelperLogo size={34} />
        <div><strong>Helper</strong><span>Changing: {p.ctx.pageName}</span></div>
        <button type="button" className="hp-round" aria-label="Close the Helper" onClick={p.onClose}><X size={19} aria-hidden /></button>
      </header>
      <HelperChat compact studio={studio} help={p.host.help} onOpenDraft={p.host.onOpenDraft} onOpenTab={p.host.onOpenTab} />
    </section>
  );
}

function PublishCard({ state, summary, busy, onYes, onNo }: { state: NonNullable<HelperMessage["publish"]>; summary: { count: number; lines: string[] } | null; busy: boolean; onYes: () => void; onNo: () => void }) {
  if (state === "no") return <div className="hp-card"><Lead tone="plain" title="Not published." note="Shoppers see the version from before." /></div>;
  if (state === "look") return <div className="hp-card"><Lead tone="apricot" title="Some parts still have starter words or pictures." note="The list I opened shows them. Press Publish there when you’re happy." /></div>;
  if (state === "done") return <div className="hp-card" data-status="done" data-strip="done" data-helper-published><Lead tone="mint" done title="Published. Shoppers see it now." /></div>;
  const lines = summary?.lines.slice(0, 5) || [], more = (summary?.count || 0) - lines.length;
  return (
    <div className="hp-card" data-helper-publish>
      <Lead tone="apricot" title="Publish these changes?" />
      <dl className="sh-facts hb-tile">
        <div><dt>Shoppers will see</dt><dd>{lines.length ? <ul>{lines.map((l) => <li key={l}>{l}</li>)}{more > 0 && <li>and {more} more</li>}</ul> : "The design as it is now"}</dd></div>
        <div><dt>Changed your mind?</dt><dd>The version from before stays in Version history.</dd></div>
      </dl>
      <div className="hp-acts">
        <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={busy} onClick={onYes}>{busy ? "Publishing…" : "Yes, publish"}</button>
        <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} onClick={onNo}>Not yet</button>
      </div>
    </div>
  );
}
