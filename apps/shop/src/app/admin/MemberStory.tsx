// One member, opened from their name: what they've paid, how long they've been one, every payment, and a way to write to
// them. Payments come from the server's own record (`payments`), joined by the membership.
import { useEffect, useState } from "react";
import { CreditCard, Send } from "lucide-react";
import { membersAdmin, type AdminMember, type MemberPayment } from "./membersApi";
import { everyText, memberPayments, memberSince, nextText, stateBadge } from "./membersView";
import { dayText } from "./givingView";
import { WritePeople } from "./WritePeople.tsx";
import { memberIdeas } from "./writePeople";
import { Drawer, ErrorState, LoadingState, PrimaryButton, SecondaryButton } from "./riso/components";
import { RowPic } from "./riso/board";
import { Heads } from "./riso/popup";
import { Facts, StoryPart, type Fact } from "./riso/story";

const SHOWN = 6;

export function WriteMember({ member: m, onClose }: { member: AdminMember; onClose: () => void }) {
  const who = m.name || m.email;
  const ideas = memberIdeas({ plan: m.plan?.name || "", state: m.state });
  return <WritePeople title={`Write to ${who}`} names={[who]} people={m.email ? 1 : 0} about={m.plan?.name || "Their membership"} ideas={ideas} start={m.state === "pastDue" ? ideas[0] : undefined}
    send={(body) => membersAdmin("writeMember", { id: m.id, ...body })} onClose={onClose} />;
}

export function MemberStory({ member: m, money, onWrite, onClose }: { member: AdminMember; money: (minor: number) => string; onWrite?: () => void; onClose: () => void }) {
  const [payments, setPayments] = useState<MemberPayment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const load = () => { setFailed(false); membersAdmin<{ payments: MemberPayment[] }>("payments").then((a) => setPayments(memberPayments(a.payments || [], m.id))).catch(() => setFailed(true)); };
  useEffect(load, [m.id]);
  const paid = (payments || []).reduce((n, p) => n + p.amountMinor, 0);
  const facts: Fact[] = [
    { label: "Paid so far", value: payments ? money(paid) : "…", note: payments ? `${payments.length} ${payments.length === 1 ? "payment" : "payments"}` : undefined },
    { label: "Member for", value: memberSince(m, Date.now()), note: m.startedAt ? `since ${dayText(m.startedAt)}` : undefined },
  ];
  return (
    <Drawer open onClose={onClose} title={m.name || m.email} mark={null} description={[m.plan ? `${m.plan.name}${m.gift ? "" : `, ${money(m.plan.priceMinor)} ${everyText(m.plan.interval)}`}` : "", stateBadge(m.state).label].filter(Boolean).join(". ")}
      footer={<><SecondaryButton onClick={onClose}>Close</SecondaryButton>{onWrite && <PrimaryButton icon={<Send size={16} aria-hidden />} disabled={!m.email} onClick={onWrite}>Write to them</PrimaryButton>}</>}>
      <div className="rp-story">
        {m.state === "pastDue" && <Heads title="The last payment failed">{nextText(m)}</Heads>}
        <Facts facts={facts} />
        {failed ? <ErrorState title="The payments didn't load" onRetry={load} /> : !payments ? <LoadingState label="Reading the payments…" /> : (
          <StoryPart title="Payments" aside={m.state === "pastDue" ? undefined : nextText(m)}>
            {payments.length === 0 ? <p className="rp-storynone">Nothing paid yet.</p> : <ul className="rp-storylines">{(all ? payments : payments.slice(0, SHOWN)).map((p) => (
              <li key={p.id}><RowPic icon={CreditCard} tone="mint" /><span className="rp-storyline-main"><strong>{dayText(p.paidAt)}</strong><small>{p.plan}</small></span><b>{money(p.amountMinor)}</b></li>
            ))}</ul>}
            {!all && payments.length > SHOWN && <SecondaryButton onClick={() => setAll(true)}>Show all {payments.length}</SecondaryButton>}
          </StoryPart>
        )}
      </div>
    </Drawer>
  );
}
