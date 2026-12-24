import { useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { friendlyError } from "./settingsLayout";
import { ActionMenu, DestructiveButton, ErrorState, SecondaryButton, SectionCard, SelectField, StatusBadge, TextField, useConfirm } from "./riso/components";
import { Board, BoardTile, Initials, InitialsStack } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import "./settingsBoards.css";

/**
 * Settings › General › Privacy requests. Shoppers ask from the order-tracking page
 * ("copy of my data" / "delete my data"); anyone can ask, so the owner confirms the
 * person owns the address (reply from it) before exporting or erasing. A request made from the shopper's signed-in
 * account is already confirmed (`verified`): approve it with one tap. Erasing keeps
 * paid orders, which are tax and accounting records; orders that were never paid lose the
 * customer's details too, and gift cards lose names, emails and messages.
 */
export function PrivacyRequestsCard({ beside }: { /** The tile beside the requests (Backups). */ beside?: ReactNode } = {}) {
  const [requests, setRequests] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState("");
  // What happens to the person's published review text when their data is deleted.
  const [reviewAction, setReviewAction] = useState<"anonymize" | "unpublish" | "remove-text">("anonymize");
  const [ask, confirmNode] = useConfirm();

  const load = async () => {
    setFailed(false);
    try { setRequests(await adminApi.listPrivacyRequests()); } catch { setFailed(true); }
  };
  useEffect(() => { load(); }, []);

  const exportData = async (address: string, requestId?: string) => {
    setBusy(`export:${address}`);
    try {
      const data = await adminApi.privacyAction("privacyExport", address, requestId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `personal-data-${address.replace(/[^a-z0-9]+/gi, "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Data file downloaded. Send it to the customer from your email.");
      await load();
    } catch (err: any) {
      toast.error(friendlyError(err, "download their data"));
    } finally { setBusy(""); }
  };

  const eraseData = async (address: string, requestId?: string) => {
    const ok = await ask({
      title: `Delete ${address}'s data?`,
      message: `This deletes their newsletter signup, back-in-stock alerts, saved carts, contact messages, email delivery log, review email and customer account, and removes their name from reviews${reviewAction === "unpublish" ? " (and unpublishes the reviews)" : reviewAction === "remove-text" ? " (and blanks the review title and text)" : " (the review text stays as it is)"}. Gift cards they bought or received lose their names, emails and messages but keep their balance. Orders that were never paid lose the customer's details; paid orders are kept as tax records with private notes blanked. Bookings work the same way: ones paid by card are kept without the note, answers and phone number, the rest lose the customer's details (the time stays on your calendar), and they come off any waiting list. This can't be undone.`,
      confirmLabel: "Delete their data",
    });
    if (!ok) return;
    setBusy(`erase:${address}`);
    try {
      const result = await adminApi.privacyAction("privacyErase", address, requestId, { reviewAction });
      const kept = result.keptOrders?.length || 0;
      const cleared = result.redactedUnpaidOrders?.length || 0;
      const bookingsTouched = (result.redactedBookings?.length || 0) + (result.keptBookings?.length || 0);
      toast.success(`Deleted. ${kept ? `${kept} paid order${kept === 1 ? "" : "s"} kept for tax records.` : "No paid orders on file."}${cleared ? ` ${cleared} unpaid order${cleared === 1 ? "" : "s"} cleared of customer details.` : ""}${bookingsTouched ? ` ${bookingsTouched} booking${bookingsTouched === 1 ? "" : "s"} cleared.` : ""}${result.incompleteScan?.length ? ` Some old records may remain in: ${result.incompleteScan.join(", ")}; run it again.` : ""}`);
      await load();
    } catch (err: any) {
      toast.error(friendlyError(err, "delete their data"));
    } finally { setBusy(""); }
  };

  const closeRequest = async (r: any) => {
    const ok = await ask({
      title: "Close this request without acting?",
      message: `${r.email}'s request will move to handled requests. Nothing is exported or deleted. Only do this if you've answered them another way (for example, the address wasn't theirs).`,
      confirmLabel: "Close request",
    });
    if (!ok) return;
    setBusy(`close:${r.id}`);
    try {
      await adminApi.closePrivacyRequest(r.id);
      toast.success("Request closed.");
      await load();
    } catch (err: any) {
      toast.error(`${friendlyError(err, "close the request")} Nothing was changed.`);
    } finally { setBusy(""); }
  };

  const open = (requests || []).filter((r) => r.status === "open");
  const done = (requests || []).filter((r) => r.status !== "open").slice(0, 10);
  const row = (r: any) => (
    <li key={r.id} className="st-row">
      <Initials name={r.email} size={40} />
      <div className="st-row-words">
        <strong>{r.email}</strong>
        <span className="st-row-tags"><StatusBadge tone={r.status === "open" ? "warning" : "success"}>{r.status === "open" ? (r.type === "delete" ? "Wants data deleted" : "Wants a copy") : r.status}</StatusBadge>{r.verified === true && <StatusBadge tone="info">Signed in: address confirmed</StatusBadge>}</span>
        <small>{new Date(r.createdAt).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" })}{r.message ? ` · “${r.message}”` : ""}</small>
      </div>
      {r.status === "open" && (
        <div className="st-row-side">
          <SecondaryButton size="sm" disabled={!!busy} onClick={() => exportData(r.email, r.id)}>Download their data</SecondaryButton>
          {r.type === "delete" && <DestructiveButton size="sm" disabled={!!busy} onClick={() => eraseData(r.email, r.id)}>{r.verified === true ? "Approve and delete" : "Delete their data"}</DestructiveButton>}
          <ActionMenu size="sm" text="More" label={`More for ${r.email}`} actions={[{ label: "Close without action", onSelect: () => void closeRequest(r) }]} />
        </div>
      )}
    </li>
  );

  return (
    <div className="rp-stack">
      <Board label="Your data at a glance" wide>
        <BoardTile title="Privacy requests" media={<TileArt name="shield" />} tone={open.length ? "apricot" : "lilac"}>
          <p className="rp-btile-big" data-size="words">{failed ? "Not loaded" : requests === null ? "Loading…" : open.length === 0 ? "No open requests" : open.length === 1 ? "1 person is waiting" : `${open.length} people are waiting`}</p>
          <p className="rp-btile-line">{open.length ? "Confirm by email first, then send or delete their data." : "Shoppers can ask for a copy of their data, or to have it deleted. New requests also arrive by email."}</p>
          {open.length > 0 && <div className="rp-btile-foot"><InitialsStack names={open.map((r) => r.email)} /></div>}
        </BoardTile>
        {beside}
      </Board>
      {failed && <ErrorState title="Couldn't load privacy requests" onRetry={load} />}
      {open.length > 0 && <SectionCard title="Waiting for you" collapsible={false}><ul className="st-rows">{open.map(row)}</ul></SectionCard>}
      <SectionCard title="Look someone up" description="Copy or erase a customer's data. Confirm by email first.">
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap", marginTop: 16 }}>
        <div style={{ flex: "1 1 240px" }}>
          <TextField label="Look up an email address" type="email" value={email} placeholder="customer@example.com" onChange={(e) => setEmail(e.target.value)} />
        </div>
        <SecondaryButton disabled={!email.trim() || !!busy} onClick={() => exportData(email.trim())}>Download data</SecondaryButton>
        <DestructiveButton disabled={!email.trim() || !!busy} onClick={() => eraseData(email.trim())}>Delete data</DestructiveButton>
      </div>
      {!email.trim() && (
        <p className="rp-hint" style={{ margin: "6px 0 0" }}>
          Enter an email address above to download or delete their data.
        </p>
      )}
      <div style={{ marginTop: 12, maxWidth: 360 }}>
        <SelectField label="When deleting, their reviews" hint="Their name is always replaced with “Anonymous”." value={reviewAction} onChange={(e) => setReviewAction(e.target.value as any)}>
          <option value="anonymize">Keep the review text</option>
          <option value="unpublish">Unpublish the reviews</option>
          <option value="remove-text">Blank the title and text</option>
        </SelectField>
      </div>
      {done.length > 0 && (
        <details className="rp-howto" style={{ marginTop: 12 }}>
          <summary>Recent handled requests</summary>
          <ul className="st-rows">{done.map(row)}</ul>
        </details>
      )}
      </SectionCard>
      {confirmNode}
    </div>
  );
}
