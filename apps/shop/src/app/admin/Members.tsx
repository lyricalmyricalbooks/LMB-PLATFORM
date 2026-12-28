// Admin › Members (beta, 18 November 2026; LMB-PLATFORM tasks/todo/2026-11-18-memberships-m1.md). The owner's
// membership plans and the people on them, in the Colophon bento look (bookings.css tiles + members.css, tokens only).
// Shown only when Memberships is on for the shop (both switches, Dashboard.tsx). Plans and memberships are server-only
// records, so every read and change goes through the server (membersApi.ts).
import { useEffect, useState } from "react";
import { BadgeCheck, Check, Copy, ExternalLink, Package, Pencil, Plus, RefreshCw, Send, X } from "lucide-react";
import toast from "react-hot-toast";
import { EmptyState, ErrorState, GhostButton, LoadingState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm, PageBadge, ActionMenu } from "./riso/components";
import { BigFigure, Board, BoardTile, Initials, InitialsStack, ListCard, TileList, TileRow } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { Palette } from "lucide-react";
import { openInDesigner } from "./studioBridge";
import { WebsiteVisibilityBar } from "./WebsiteVisibilityBar";
import { membersAdmin, type AdminMember, type MembersList } from "./membersApi";
import { addressText, blankPlanForm, copyPlan, everyText, ordinal, nextText, planFormOf, planGets, stateBadge, type PlanForm } from "./membersView";
import { PlanWindow } from "./PlanWindow";
import { StartWindow } from "./riso/makeWindow";
import { TileArt } from "./riso/tileArt";
import { useWriteOn } from "./featuresApi";
import { MemberStory, WriteMember } from "./MemberStory";
import { MemberPosts } from "./MemberPosts";
import { moneyText } from "./eventsView";
import { dayText } from "./givingView";
import { MAX_PLANS } from "../../shared/membershipRules";
import { SHOP_CURRENCY } from "./moneySign";
import "./bookings.css";
import "./members.css";

/** Each plan is a card of its own colour, in the order they were made. */
const PLAN_TONES = ["lilac", "sky", "mint", "apricot"] as const;

const monthText = (month: string) => {
  const [y, mo] = month.split("-").map(Number);
  return y && mo ? new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" }) : month;
};
const problemOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export function Members({ settings }: { settings?: any } = {}) {
  const [data, setData] = useState<MembersList | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ id: string; form: PlanForm } | null>(null);
  const [starting, setStarting] = useState(false);
  const [showEnded, setShowEnded] = useState(false);
  const [open, setOpen] = useState<AdminMember | null>(null);
  const canWrite = useWriteOn();
  const [writing, setWriting] = useState<AdminMember | null>(null);

  const reload = () => membersAdmin<MembersList>("list")
    .then((answer) => { setData(answer); setError(""); })
    .catch((err) => setError(problemOf(err, "Your members didn't load.")));
  useEffect(() => { void reload(); }, []);

  if (error && !data) return <ErrorState title="Your members didn't load" description={error} onRetry={() => { void reload(); }} />;
  if (!data) return <LoadingState label="Opening your members…" />;

  const currency = data.currency || SHOP_CURRENCY;
  const money = (minor: number) => moneyText(minor, currency);
  const { totals } = data;
  const current = data.members.filter((m) => m.state !== "ended");
  const dueAt = (m: AdminMember) => (m.state === "trial" ? m.trialEnd : m.periodEnd);
  const soon = current.filter((m) => (m.state === "active" || m.state === "trial") && !m.gift && dueAt(m)).sort((a, b) => dueAt(a).localeCompare(dueAt(b))).slice(0, 3);
  const failed = current.filter((m) => m.state === "pastDue");
  const ended = data.members.filter((m) => m.state === "ended");
  const shown = showEnded ? data.members : current;
  // The first plan has nothing to copy, so it opens straight on the empty form.
  const startNew = () => (data.plans.length ? setStarting(true) : setEditing({ id: "", form: blankPlanForm() }));
  const changed = (next: AdminMember) => setData((d) => d && { ...d, members: d.members.map((m) => (m.id === next.id ? next : m)) });

  return (
    <div className="bkg-page mbr-page">
      <PageActions>
        <MoreMenu actions={[
          { label: "View Membership page", icon: <ExternalLink size={16} aria-hidden />, onSelect: () => { window.open("/membership", "_blank", "noopener"); } },
          { label: "Design this page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "membershipPage", leftTab: "sections" }) },
        ]} />
        <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew} disabled={data.plans.length >= MAX_PLANS}>New plan</PrimaryButton>
      </PageActions>

      <PageBadge beta />

      {!data.ready && (
        <div role="status" className="rp-alert" data-tone="warning">
          <span className="rp-alert-glyph" aria-hidden="true">!</span>
          <div className="rp-alert-text">
            <strong className="rp-alert-title">Your card payments can't take memberships yet.</strong>
            <span className="rp-alert-detail">Memberships work with card payments through Stripe. Nobody can join until it's connected.</span>
          </div>
        </div>
      )}

      {data.ready && data.square && (
        <div role="note" className="rp-alert" data-tone="info">
          <span className="rp-alert-glyph" aria-hidden="true">i</span>
          <div className="rp-alert-text">
            <strong className="rp-alert-title">Square memberships need the monthly plan.</strong>
            <span className="rp-alert-detail">On pay as you sell, Square can't take repeating payments, so nobody can join. Switch to the monthly plan in Settings, Billing, or take payments with Stripe. Members change their card with you, not on your website.</span>
          </div>
        </div>
      )}

      {(data.boxWarnings || []).map((w) => (
        <div key={w.planId} className="rp-alert" data-tone="warning" role="status">
          <span className="rp-alert-glyph" aria-hidden="true">!</span>
          <div className="rp-alert-text">
            <strong className="rp-alert-title">Not enough stock for this month's {w.planName} boxes.</strong>
            <span className="rp-alert-detail">
              {w.members} {w.members === 1 ? "box goes" : "boxes go"} out on the {ordinal(w.cutoffDay)}. Short: {w.short.map((s) => `${s.title} (need ${s.need}, have ${s.have})`).join(", ")}.
            </span>
          </div>
        </div>
      ))}

      <Board label="At a glance">
        <BoardTile title="Comes in each month" tone="mint" aside="Yearly plans counted as a twelfth">
          <BigFigure text={money(totals.monthlyMinor)} />
          {soon.length > 0 ? <TileList label="Next payments">{soon.map((m) => <TileRow key={m.id} media={<Initials name={m.name || m.email} plain />} name={m.name || m.email} note={nextText(m)} />)}</TileList>
            : <p className="rp-btile-note">The next payments show here once people join.</p>}
        </BoardTile>
        <BoardTile title="Members" tone="lilac">
          <p className="rp-btile-big">{totals.members}</p>
          <p className="rp-btile-note">{totals.members === 1 ? "person with a membership" : "people with a membership"}</p>
          {totals.members > 0 && <div className="rp-btile-foot"><InitialsStack names={data.members.filter((m) => m.state !== "ended" && m.state !== "pending").map((m) => m.name || m.email)} /></div>}
        </BoardTile>
        {totals.pastDue ? (
          <BoardTile title="Payment failed" art={failed.length === 1 ? "card" : undefined} tone="apricot" phone>
            <p className="rp-btile-big" data-size={failed.length === 1 ? "name" : undefined}>{failed.length === 1 ? failed[0].name || failed[0].email : totals.pastDue}</p>
            {failed.length === 1 ? <><p className="rp-btile-note">The card is tried again, and they're asked for a new one.</p>
              {canWrite && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setWriting(failed[0])}>Write to them</SecondaryButton></div>}</>
              : <TileList label="Payments that failed">{failed.slice(0, 2).map((m) => <TileRow key={m.id} media={<Initials name={m.name || m.email} plain />} name={m.name || m.email} note={m.plan?.name} onOpen={() => (canWrite ? setWriting(m) : setOpen(m))} />)}</TileList>}
          </BoardTile>
        ) : (
          <BoardTile title="Payments" chart="lilac" art="card">
            <p className="rp-btile-big" data-size="words">{totals.members ? "Every payment went through" : "None yet"}</p>
          </BoardTile>
        )}
      </Board>

      <div className="mbr-head">
        <h2 className="mbr-title">Plans</h2>
        <p className="mbr-meta">{data.plans.length} of {MAX_PLANS}</p>
      </div>
      {data.plans.length === 0 ? (
        <div className="bkg-tile">
          <EmptyState sketch="cards" icon={<BadgeCheck size={24} aria-hidden />} title="No plans yet"
            description="Make a plan with a price, how often it's paid and what members get. It shows on your Membership page."
            action={<PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew}>New plan</PrimaryButton>} />
        </div>
      ) : (
        <ul className="mbr-plans" aria-label="Plans">
          {data.plans.map((p, i) => (
            <li key={p.id} className="mbr-plan" data-hidden={p.hidden || undefined} data-tone={PLAN_TONES[i % PLAN_TONES.length]}>
              <div className="mbr-face">
                <div className="mbr-plan-top">
                  <h3>{p.name}</h3>
                  {p.hidden && <StatusBadge tone="neutral" glyph={false}>Hidden</StatusBadge>}
                </div>
                <p className="mbr-price"><span>{money(p.priceMinor)}</span> {everyText(p.interval)}</p>
                <p className="mbr-count">{p.members === 1 ? "1 member" : `${p.members} members`}</p>
              </div>
              <ul className="mbr-perks" aria-label={`What ${p.name} members get`}>
                {planGets(p, money).map((line) => <li key={line}><Check size={15} strokeWidth={2.6} aria-hidden />{line}</li>)}
              </ul>
              <div className="mbr-plan-foot">
                <SecondaryButton size="sm" icon={<Pencil size={15} aria-hidden />} onClick={() => setEditing({ id: p.id, form: planFormOf(p) })}>Edit</SecondaryButton>
                {data.plans.length < MAX_PLANS && <GhostButton size="sm" icon={<Copy size={15} aria-hidden />} onClick={() => setEditing({ id: "", form: copyPlan(p) })} aria-label={`Copy ${p.name}`}>Copy</GhostButton>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {data.plans.length > 0 && <MemberPosts plans={data.plans} />}

      <div className="mbr-head">
        <h2 className="mbr-title">People</h2>
        {ended.length > 0 && <GhostButton onClick={() => setShowEnded((v) => !v)}>{showEnded ? "Hide ended" : `Show ended (${ended.length})`}</GhostButton>}
      </div>
      {shown.length === 0 ? (
        <div className="bkg-tile">
          <EmptyState icon={<BadgeCheck size={24} aria-hidden />} title={data.members.length ? "No current members" : "No members yet"}
            description="When someone joins from your Membership page, they show here with their plan and next payment." />
        </div>
      ) : (
        <ListCard label="Members"><ul className="rp-people" aria-label="Members">
          {shown.map((m) => <MemberRow key={m.id} member={m} money={money} onChanged={changed} onOpen={() => setOpen(m)} onWrite={canWrite ? () => setWriting(m) : undefined} />)}
        </ul></ListCard>
      )}

      <WebsiteVisibilityBar feature="memberships" settings={settings} />

      {open && <MemberStory member={data.members.find((m) => m.id === open.id) || open} money={money} onWrite={canWrite ? () => { setWriting(open); setOpen(null); } : undefined} onClose={() => setOpen(null)} />}
      {writing && <WriteMember member={writing} onClose={() => setWriting(null)} />}
      {starting && <StartWindow title="New plan" description="Start from one you already have, or from an empty page." fresh="An empty plan"
        cards={data.plans.map((p) => ({ id: p.id, title: p.name, art: <TileArt name="card" />, note: `${money(p.priceMinor)} ${everyText(p.interval)} · ${p.members === 1 ? "1 member" : `${p.members} members`}` }))}
        onFresh={() => { setStarting(false); setEditing({ id: "", form: blankPlanForm() }); }} onPick={(id) => { const p = data.plans.find((x) => x.id === id); setStarting(false); if (p) setEditing({ id: "", form: copyPlan(p) }); }} onClose={() => setStarting(false)} />}
      {editing && <PlanWindow key={editing.id || editing.form.name || "new"} id={editing.id} start={editing.form} money={money} onClose={() => setEditing(null)}
        onCopy={() => { const p = data.plans.find((x) => x.id === editing.id); if (p) setEditing({ id: "", form: copyPlan(p) }); }} onSaved={() => { setEditing(null); void reload(); }} />}
    </div>
  );
}

function MemberRow({ member: m, money, onChanged, onOpen, onWrite }: { member: AdminMember; money: (minor: number) => string; onChanged: (m: AdminMember) => void; onOpen: () => void; onWrite?: () => void }) {
  const [busy, setBusy] = useState<"" | "end" | "check">("");
  const [ask, confirmNode] = useConfirm();
  const badge = stateBadge(m.state);
  const live = m.state !== "ended" && m.state !== "pending";

  const endNow = async () => {
    if (!(await ask({ title: "End this membership now?", message: `${m.name || m.email} loses their membership today and no more payments are taken. Nothing already paid is refunded. This can't be undone.`, confirmLabel: "End now" }))) return;
    setBusy("end");
    try { const answer = await membersAdmin<{ member: AdminMember }>("endNow", { id: m.id }); onChanged(answer.member); toast.success("Ended."); }
    catch (err) { toast.error(problemOf(err, "That didn't go through. Try again.")); }
    finally { setBusy(""); }
  };
  const check = async () => {
    setBusy("check");
    try { const answer = await membersAdmin<{ member: AdminMember }>("refresh", { id: m.id }); onChanged(answer.member); toast.success("Up to date."); }
    catch (err) { toast.error(problemOf(err, "That didn't load. Try again.")); }
    finally { setBusy(""); }
  };

  return (
    <li className="rp-person mbr-row" data-state={m.state}>
      <Initials name={m.name || m.email} />
      <div className="mbr-main">
        <div className="mbr-who">
          <strong><button type="button" className="rp-openname" onClick={onOpen}>{m.name || m.email}</button></strong>
          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
          {m.test && <StatusBadge tone="info" glyph={false}>Test</StatusBadge>}
          {m.gift && <StatusBadge tone="neutral" glyph={false}>Gift</StatusBadge>}
        </div>
        <p className="mbr-meta">{[m.name ? m.email : "", m.startedAt ? `Member since ${dayText(m.startedAt)}` : ""].filter(Boolean).join(" · ")}</p>
        <p className="mbr-next">{nextText(m)}</p>
        {m.card && <p className="mbr-meta">Card ending {m.card.last4}{m.cardPending ? " · a new card is being added" : ""}</p>}
        {m.box && <p className="mbr-meta mbr-ship"><Package size={14} aria-hidden /> {m.address ? addressText(m.address) : "No address yet: they're asked for one in their account"}</p>}
        {m.box && m.skipMonth && m.state === "active" && <p className="mbr-meta">Skipping the {monthText(m.skipMonth)} box{m.plan?.interval === "month" ? ", and that month's payment" : ""}</p>}
        {m.box && m.lastBoxOrder && <p className="mbr-meta">Last box: {monthText(m.lastBoxMonth || "")}, <a href={`#orders/${encodeURIComponent(m.lastBoxOrder)}`}>order {m.lastBoxOrder}</a></p>}
        {m.box && m.boxProblem && m.boxProblem.month !== m.lastBoxMonth && <p className="mbr-problem">This month's box couldn't be made yet: {m.boxProblem.text} It's tried again every hour.</p>}
      </div>
      <div className="mbr-side">
        {m.plan && (m.gift ? <p className="mbr-amount">{m.gift.months}-month gift<small>{m.plan.name}{m.gift.from ? `, from ${m.gift.from}` : ""}</small></p> : <p className="mbr-amount">{money(m.plan.priceMinor)}<small>{m.plan.name}, {everyText(m.plan.interval)}</small></p>)}
        <ActionMenu size="sm" label={`More for ${m.name || m.email}`} actions={[
          ...(onWrite && m.email && m.state !== "pending" ? [{ label: "Write to them", icon: <Send size={16} aria-hidden />, onSelect: onWrite }] : []),
          { label: "Check again", icon: <RefreshCw size={16} aria-hidden />, onSelect: () => { if (!busy) void check(); } },
          ...(live ? [{ label: "End now", tone: "danger" as const, icon: <X size={16} aria-hidden />, onSelect: () => { if (!busy) void endNow(); } }] : []),
        ]} />
      </div>
      {confirmNode}
    </li>
  );
}
