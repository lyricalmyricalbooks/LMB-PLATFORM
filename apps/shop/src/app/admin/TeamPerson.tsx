// One person on the Team: when they were last here, what their role opens and what stays closed to them, and what the
// owner can do about it. The role's limits are the server's (functions/roles.js, firestore.rules); these are its words.
import { Check, Copy, Mail, X } from "lucide-react";
import { hasStockroom } from "../../lib/shopProfile";
import type { TeamRole } from "./adminAccess";
import { daysSince, lastSeenWords } from "./accessPeople";
import type { TeamMember } from "./teamApi";
import { Drawer, GhostButton, PrimaryButton, SecondaryButton, SelectField } from "./riso/components";
import { Heads, NextSteps } from "./riso/popup";
import { Facts, StoryPart } from "./riso/story";

/** What each role opens, and what it never does. */
export const ROLE_CAN: Record<TeamRole, { can: string[]; cannot: string[] }> = {
  staff: { can: ["Orders and customers", "Books and stock", "The website"], cannot: ["The Team", "Payments", "Google, web addresses and apps"] },
  owner: { can: ["Everything you can do", "Invite, change and remove people", "Payment and email connections"], cannot: ["Remove the account holder"] },
  author: { can: ["The stockroom, for books that name them as the author"], cannot: ["This admin", "Anyone else's books"] },
  fairHelper: { can: ["Ring up sales on the Fair till", "See the sales they made"], cannot: ["Your money", "Settings", "Customers"] },
  frontDesk: { can: ["Every calendar", "Book and cancel for anyone", "Check people in"], cannot: ["Your money and reports", "Settings"] },
  provider: { can: ["Their own day and clients", "Check their clients in"], cannot: ["Other people's calendars", "Your money and settings"] },
  bookkeeper: { can: ["Read and download sales and tax", ...(hasStockroom() ? ["Expenses, receipts, profit and loss"] : []), "See payouts"], cannot: ["Change anything"] },
};

const day = (iso?: string) => { const d = iso ? new Date(iso) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : ""; };

export function TeamPerson({ member: m, me, role, choices, busy, w, onRole, onResend, onLink, onRemove, onClose }: {
  member: TeamMember; me: boolean; role: string; choices: { id: TeamRole; label: string }[]; busy: boolean; w: (text: string) => string;
  onRole: (role: TeamRole) => void; onResend: () => void; onLink: () => void; onRemove: () => void; onClose: () => void;
}) {
  const waiting = !m.joinedAt;
  const quiet = !waiting && (daysSince(m.lastSignInAt || m.joinedAt) ?? 0) >= 90;
  const { can, cannot } = ROLE_CAN[m.role];
  return (
    <Drawer open onClose={onClose} title={m.name || m.email} description={m.name ? m.email : "On your Team"}
      footerStart={<GhostButton disabled={busy} onClick={onRemove}>{me ? "Leave the Team" : "Remove from the Team"}</GhostButton>}
      footer={waiting ? <PrimaryButton busy={busy} onClick={onResend}>Send the invite again</PrimaryButton> : <SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      <div className="rp-story">
        {quiet && <Heads title="They haven't been here for a while">If they no longer help you, take them off the Team.</Heads>}
        <Facts facts={[
          { label: "Role", value: role, note: m.until ? `Until ${day(m.until)}` : undefined },
          { label: waiting ? "Invite" : "Last here", value: waiting ? "Not used yet" : lastSeenWords(m), note: m.addedAt ? `${waiting ? "Sent" : "Added"} ${day(m.addedAt)}` : undefined },
        ]} />
        <StoryPart title="What they can do">
          <ul className="tm-can">
            {can.map((t) => <li key={t} data-yes=""><Check size={16} strokeWidth={2.5} aria-hidden /><span>{w(t)}</span></li>)}
            {cannot.map((t) => <li key={t}><X size={16} strokeWidth={2.5} aria-hidden /><span><span className="rp-sr-only">Not </span>{w(t)}</span></li>)}
          </ul>
        </StoryPart>
        <SelectField label="Change their role" value={m.role} disabled={busy} onChange={(e) => onRole(e.target.value as TeamRole)}>
          {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </SelectField>
        <NextSteps steps={[
          { key: "link", icon: <Copy size={20} aria-hidden />, title: "Copy sign-in link", note: "To send it yourself", onClick: onLink },
          { key: "write", icon: <Mail size={20} aria-hidden />, title: "Write to them", note: "Opens your email", onClick: () => { window.location.href = `mailto:${encodeURIComponent(m.email)}`; } },
        ]} />
      </div>
    </Drawer>
  );
}
