// Marketing › SEO, "Can Google find you?" (plan approved 29 December 2026): three tiles, and a window for each with one
// button a line. What they say is worked out in searchFinding.ts; the control room's `searchfind` switch takes them away.
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./api";
import { googleAnalyticsApi, type FindingAnswer } from "./googleAnalytics";
import type { Redirect } from "../features/site/redirects";
import type { CheckItem } from "../../shared/searchCheck";
import { BoardTile, Photo } from "./riso/board";
import { Dialog, InkButton, PrimaryButton, SecondaryButton } from "./riso/components";
import { KindIcon } from "./SearchFigures";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import { OTHER_PLACE, SendTo, sentTo, type Sent } from "./SendTo";
import { plainError } from "./plainError";
import { brokenLinks, footerTakes, hardToReach, onGoogle, placesToSend, sendOn, typedProblem, type BrokenLink, type LeftOut } from "./searchFinding";
import { dayWords, type DeskRow } from "./searchOrder";
import type { Notice } from "./SearchPage";

type Shop = { books: any[]; pages: any[]; places: any };
const MOST_DOTS = 48;
const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : many}`;

/** One square a page, the ones left out drawn empty. A long catalog shows its share instead. */
function Dots({ on, out }: { on: number; out: number }) {
  const all = on + out, short = all <= MOST_DOTS;
  const empty = short ? out : out ? Math.max(1, Math.round((out / all) * MOST_DOTS)) : 0, full = (short ? all : MOST_DOTS) - empty;
  return <div className="sf-dots" aria-hidden="true">{Array.from({ length: full }, (_, i) => <i key={i} />)}{Array.from({ length: empty }, (_, i) => <i key={`o${i}`} data-out="" />)}</div>;
}

const askedText = (l: BrokenLink) => {
  const times = l.times ? `Asked for ${l.times === 1 ? "once" : `at least ${l.times.toLocaleString("en-CA")} times`}` : "";
  const where = l.from === "own" ? "a link in your own shop leads here" : l.from ? `last from ${l.from}` : "";
  return [times, where].filter(Boolean).join(", ").replace(/^a /, "A ") + ".";
};

export function CanGoogleFind({ rows, data, settings, services, photoOf, google, busy, onShow, onWrite, onOpen, onMenus, onChanged, onNotice }: {
  rows: DeskRow[]; data: Shop; settings: any; /** Each service's own page. */ services: { slug: string; name: string }[];
  photoOf: (p: { id: string; title: string }) => string | undefined; /** Google answers this shop at all. */ google: boolean; busy: string | null;
  onShow: (item: CheckItem) => void; onWrite: (row: DeskRow) => void; onOpen: (item: CheckItem) => void; onMenus: () => void;
  /** Products, pages or collections were changed here. */ onChanged: () => void; onNotice: (n: Notice) => void;
}) {
  const [answer, setAnswer] = useState<FindingAnswer | null>(null);
  const [sent, setSent] = useState<Redirect[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<"out" | "broken" | "hard" | null>(null);
  const [picks, setPicks] = useState<Record<string, Sent>>({});
  const [adding, setAdding] = useState<string | null>(null);
  const [saving, setSaving] = useState("");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let live = true;
    void Promise.all([googleAnalyticsApi.searchFinding(), adminApi.getRedirects()]).then(([a, list]) => { if (live) { setAnswer(a); setSent(list); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  const listed = useMemo(() => onGoogle(rows, answer?.pages || [], data), [rows, answer, data]);
  const broken = useMemo(() => (sent && !failed ? brokenLinks(answer?.missed || [], sent, data, settings) : []), [answer, sent, failed, data, settings]);
  const hard = useMemo(() => hardToReach(rows, data, settings), [rows, data, settings]);
  const places = useMemo(() => placesToSend(data, settings, services), [data, settings, services]);
  const names = useMemo(() => new Map(places.flatMap((g) => g.places.map((p) => [p.to, p.name] as const))), [places]);
  if (answer?.off || !rows.length) return null;

  const pickOf = (l: BrokenLink): Sent => picks[l.path] || { pick: l.to && names.has(l.to) ? l.to : "", own: "" };
  const ready = broken.filter((l) => sentTo(pickOf(l))).map((l) => ({ from: l.path, to: sentTo(pickOf(l)) }));
  const close = () => { setOpen(null); setProblem(""); };
  const send = async () => {
    setProblem("");
    const typed = broken.map(pickOf).filter((s) => s.pick === OTHER_PLACE && s.own.trim()).map((s) => typedProblem(s.own.trim(), data, settings, sent || [])).find(Boolean);
    if (typed) { setProblem(typed); return; }
    setSaving("send");
    try {
      const { list, problem: wrong } = sendOn(await adminApi.getRedirects(), ready);
      if (wrong) { setProblem(wrong); return; }
      setSent(await adminApi.saveRedirects(list));
      close();
      onNotice({ tone: "success", text: ready.length === 1 ? "Saved. That old link leads to the right page within a few minutes." : `Saved. ${ready.length} old links lead to the right pages within a few minutes.` });
    } catch (err) { setProblem(plainError(err, "Couldn't save that. Try again")); } finally { setSaving(""); }
  };
  const footer = async (item: CheckItem) => {
    setSaving(item.id); setProblem("");
    try {
      await adminApi.updatePage(item.id, { showInFooter: true, title: item.title });
      onNotice({ tone: "success", text: `${item.title} is in your website's footer now.` });
      close(); onChanged();
    } catch (err) { setProblem(plainError(err, "Couldn't change that. Try again")); } finally { setSaving(""); }
  };
  /** Gives a page a link: a product goes in a collection, a page in the footer (or the menus, when the footer is the owner's own list). */
  const link = ({ item }: DeskRow) => (item.kind === "product" ? { label: "Add to a collection", does: () => setAdding(item.id) }
    : item.kind === "page" && footerTakes(item.slug || "", data.pages, settings) ? { label: "Show in the footer", does: () => void footer(item) }
    : item.kind === "page" ? { label: "Open the menus", does: onMenus } : { label: "Open", does: () => { close(); onOpen(item); } });
  const writes = (item: CheckItem) => item.kind === "product" || item.kind === "page" || item.kind === "post";
  const needsLink = new Set(hard.map((r) => r.key));
  const fix = ({ row, fix: what }: LeftOut) => (what === "show" && row.item.kind === "product" ? { label: "Show it", does: () => { close(); onShow(row.item); } }
    : what === "words" && writes(row.item) ? { label: "Write it", does: () => { close(); onWrite(row); } }
    : what === "link" && (needsLink.has(row.key) || row.item.kind === "product") ? link(row)
    : { label: "Open", does: () => { close(); onOpen(row.item); } });
  const line = (row: DeskRow, why: string, does: { label: string; does: () => void }) => (
    <li key={row.key}>
      {row.item.kind === "product" ? <Photo src={photoOf({ id: row.item.id, title: row.item.title })} name={row.item.title} size={44} /> : <KindIcon kind={row.item.kind} />}
      <span><b>{row.item.title}</b><small>{why}</small></span>
      <SecondaryButton size="sm" onClick={does.does} disabled={!!busy || !!saving} busy={saving === row.item.id} aria-label={`${does.label}: ${row.item.title}`}>{does.label}</SecondaryButton>
    </li>
  );

  const all = listed.on + listed.out.length, waiting = !answer && !failed, asked = !!answer?.pages?.length;
  const paths = (list: { key: string; name: string; note?: string }[]) => <ul className="sf-paths">{list.slice(0, 2).map((p) => <li key={p.key}><span>{p.name}</span>{p.note && <small>{p.note}</small>}</li>)}</ul>;
  const wrong = problem && <p className="rp-hint" role="alert">{problem}</p>;

  return (
    <section className="sf-part" aria-labelledby="sf-find">
      <div className="sf-part-head"><h2 id="sf-find">Can Google find you?</h2>{asked && answer?.checkedAt && <span>Checked {dayWords(answer.checkedAt.slice(0, 10))}</span>}</div>
      <div className="sf-three an-tiles">
        <BoardTile title="On Google" chart="mint">
          {waiting ? <p className="rp-btile-line" role="status">Asking Google about your pages…</p>
          : !asked ? <><p className="rp-btile-big" data-size="words">{failed ? "Couldn’t be read" : google ? "Google hasn’t said yet" : "Waits for Google"}</p><p className="rp-btile-line">{failed ? "Come back in a minute and it should be here." : google ? "Your pages are checked each night. A new shop can take a few days." : "Connect Google above to see which of your pages it lists."}</p></>
          : <>
            <p className="rp-btile-big" data-size="words">{listed.out.length ? `${listed.on} of ${count(all, "page", "pages")}` : all === 1 ? "Your page is there" : `All ${all} pages`}</p>
            <Dots on={listed.on} out={listed.out.length} />
            <p className="rp-btile-line">{listed.out.length ? `${listed.out.length === 1 ? "One is" : `${listed.out.length} are`} left out. ${listed.out.length === 1 ? "It says" : "Each says"} why.` : "Google lists every page it was asked about."}{listed.waiting ? ` ${count(listed.waiting, "more page is", "more pages are")} checked in the coming nights.` : ""}</p>
          </>}
          {listed.out.length > 0 && !waiting && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setOpen("out")}>{!asked ? `See ${count(listed.out.length, "hidden page", "hidden pages")}` : listed.out.length === 1 ? "See which one" : `See all ${listed.out.length}`}</SecondaryButton></div>}
        </BoardTile>
        <BoardTile title="Broken links" tone={broken.length ? "apricot" : undefined} chart="mint">
          {waiting ? <p className="rp-btile-line">Looking for links that lead nowhere…</p> : failed ? <><p className="rp-btile-big" data-size="words">Couldn’t be read</p><p className="rp-btile-line">Come back in a minute and it should be here.</p></>
          : broken.length ? <>
            <p className="rp-btile-big" data-size="words">{broken.length === 1 ? "One leads nowhere" : `${broken.length} lead nowhere`}</p>
            {paths(broken.map((l) => ({ key: l.path, name: l.path, note: l.times ? `${l.times.toLocaleString("en-CA")}+ times` : "In your shop" })))}
            <p className="rp-btile-line">Send {broken.length === 1 ? "it" : "each one"} to a page that works.</p>
            <div className="rp-btile-foot"><InkButton size="sm" onClick={() => setOpen("broken")}>{broken.length === 1 ? "Fix it" : "Fix them"}</InkButton></div>
          </> : <><p className="rp-btile-big" data-size="words">None right now</p><p className="rp-btile-line">When people ask for a page that isn’t there, it shows here.</p></>}
        </BoardTile>
        <BoardTile title="Hard to reach" tone={hard.length ? "sky" : undefined} chart="sky">
          {hard.length ? <>
            <p className="rp-btile-big" data-size="words">{hard.length === 1 ? "One page needs a link" : `${hard.length} pages need a link`}</p>
            {paths(hard.map((r) => ({ key: r.key, name: r.item.title })))}
            <p className="rp-btile-line">Google finds pages by following links to them.</p>
            <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setOpen("hard")}>{hard.length === 1 ? "Add a link" : "Add links"}</SecondaryButton></div>
          </> : <><p className="rp-btile-big" data-size="words">Every page has a link</p><p className="rp-btile-line">People and Google can get to all of them from your shop.</p></>}
        </BoardTile>
      </div>

      {open === "out" && <Dialog open onClose={close} title="Pages Google left out" mark={null} size="lg" description={asked ? `${listed.out.length} of your ${all} pages` : "Pages you hid"} footerStart={<span className="sf-foot-note">Google decides what it lists, and can take a week or two after a change.</span>} footer={<PrimaryButton onClick={close}>Done</PrimaryButton>}>
        <ul className="sf-lines">{listed.out.map((o) => line(o.row, o.why, fix(o)))}</ul>{wrong}
      </Dialog>}
      {open === "hard" && <Dialog open onClose={close} title="Hard to reach" mark={null} size="lg" description="A link from a menu, a collection or another page helps people and Google get there." footer={<PrimaryButton onClick={close}>Done</PrimaryButton>}>
        <ul className="sf-lines">{hard.map((row) => line(row, row.item.kind === "product" ? "Only your full list of products leads to it." : "No menu, footer or page links to it.", link(row)))}</ul>{wrong}
      </Dialog>}
      {open === "broken" && <Dialog open onClose={close} title="Broken links" mark={null} size="lg" unsaved={Object.keys(picks).length > 0} description="Addresses people asked for in the last 28 days, and links in your own shop"
        footer={<><SecondaryButton onClick={close}>Close</SecondaryButton><PrimaryButton onClick={() => void send()} disabled={!ready.length || !!saving} busy={saving === "send"}>{ready.length > 1 ? (ready.length === broken.length ? `Send all ${ready.length}` : `Send these ${ready.length}`) : "Send it there"}</PrimaryButton></>}>
        <ul className="sf-lines sf-lines-send">{broken.map((l) => (
          <li key={l.path}><span><b>{l.path}</b><small>{askedText(l)}</small></span><SendTo label={`Send ${l.path} to`} hideLabel groups={places} value={pickOf(l)} onChange={(v) => { setProblem(""); setPicks((p) => ({ ...p, [l.path]: v })); }} /></li>
        ))}</ul>{wrong}
      </Dialog>}
      {adding && <AddToCollectionDialog books={data.books.filter((b) => String(b.id) === adding)} onClose={() => { setAdding(null); close(); onChanged(); }} />}
    </section>
  );
}
