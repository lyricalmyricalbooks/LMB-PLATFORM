import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { PrimaryButton, SecondaryButton, StatusBadge, useConfirm } from "./riso/components";
import { friendlyError } from "./settingsLayout";
import { describeKeyReport, webhookState, type Check } from "./stripeChecks";
import { dateFormat } from "../../shared/dateFormats";

type Report = Awaited<ReturnType<typeof adminApi.stripeWebhookHealth>>;

const when = (iso: string | null | undefined) => (iso ? dateFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "never");

// Settings › Payments › Stripe: "Test connection" (do the keys work, right mode,
// right account) and "Webhook health" (does Stripe tell the shop about payments,
// refunds and disputes) — each with one-click repair where Stripe allows it.
export function StripeWebhookHealth({ unsaved = false }: { unsaved?: boolean }) {
  const [askConfirm, confirmNode] = useConfirm();
  const [report, setReport] = useState<Report | null>(null);
  const [keys, setKeys] = useState<Check[] | null>(null);
  const [busy, setBusy] = useState<null | "keys" | "check" | "fix" | "recreate">(null);

  const testKeys = async () => {
    setBusy("keys");
    try {
      setKeys(describeKeyReport(await adminApi.verifyStripeKeys()));
    } catch (err: any) {
      setKeys([{ tone: "danger", text: friendlyError(err, "test the Stripe connection") }]);
    } finally {
      setBusy(null);
    }
  };

  const run = async (kind: "check" | "fix" | "recreate") => {
    const account = report?.mode === "test" ? "test/sandbox" : report?.mode === "live" ? "LIVE" : null;
    if (kind === "recreate" && !(await askConfirm({
      title: account ? `Set up ${account} Stripe messages again?` : "Set up Stripe messages again?",
      message: `${account ? `This affects your ${account} Stripe account. ` : ""}This removes the current webhook in Stripe and makes a new one the shop can check. Stripe stops resending messages meant for the old one, so afterwards open recent unpaid orders (or use Sync with Stripe) to catch up.`,
      confirmLabel: "Set up again",
    }))) return;
    setBusy(kind);
    try {
      const r = await adminApi.stripeWebhookHealth({ fix: kind === "fix", recreate: kind === "recreate" });
      setReport(r);
      if (r.actions.length) toast.success(r.actions.join(" "));
      else if (kind !== "check") toast.success("Nothing needed fixing.");
    } catch (err: any) {
      setReport(null); // never leave an old "OK" on screen after a failed check
      toast.error(friendlyError(err, kind === "check" ? "check Stripe's messages" : kind === "fix" ? "fix Stripe's messages" : "reset message security"));
    } finally {
      setBusy(null);
    }
  };

  // Check once when the card opens, so the owner sees the current state without a click.
  useEffect(() => { run("check"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Check again once the owner saves (unsaved goes true → false), so the result reflects the saved keys.
  const wasUnsaved = useRef(unsaved);
  useEffect(() => {
    if (wasUnsaved.current && !unsaved && !busy) run("check");
    wasUnsaved.current = unsaved;
  }, [unsaved]); // eslint-disable-line react-hooks/exhaustive-deps

  const state = report ? webhookState(report) : null;
  // Fix Stripe messages can only create/enable/re-point the endpoint and add events; a signing problem needs Reset.
  const fixable = !!report && (!report.found || !report.enabled || !!report.wrongUrl || report.missingEvents.length > 0);

  return (
    <div className="rp-card" style={{ padding: 16, boxShadow: "none", background: "var(--rp-surface-sunken)" }}>
      {confirmNode}
      <div className="rp-sect">Connection and messages from Stripe</div>
      <p className="rp-hint" style={{ margin: "0 0 12px" }}>
        Checks the <strong>saved</strong> settings{unsaved ? " — save your changes first so the check uses them" : ""}.
        Stripe sends the shop a message about each payment, refund and dispute (Stripe calls this a webhook). The shop also asks Stripe directly
        every 15 minutes and whenever you open an order.
      </p>

      {keys && (
        <ul className="rp-list" aria-label="Stripe key checks" style={{ margin: "0 0 12px", border: "1px solid var(--rp-border)" }}>
          {keys.map((c, i) => (
            <li key={i} style={{ padding: 10 }}>
              <StatusBadge tone={c.tone}>{c.tone === "success" ? "OK" : c.tone === "danger" ? "Problem" : c.tone === "warning" ? "Check" : "Info"}</StatusBadge> {c.text}
            </li>
          ))}
        </ul>
      )}

      {report && state && (
        <ul className="rp-list" aria-label="Stripe message checks" style={{ margin: "0 0 12px", border: "1px solid var(--rp-border)" }}>
          <li style={{ padding: 10 }}>
            <StatusBadge tone={report.found && report.enabled && !report.wrongUrl ? "success" : "danger"}>{report.found ? (report.enabled ? (report.wrongUrl ? "Wrong address" : "On") : "Disabled") : "Missing"}</StatusBadge>{" "}
            Where Stripe sends them ({report.mode === "test" ? "test" : "live"} account)
            <span className="rp-hint" style={{ display: "block", marginTop: 4 }}>Your shop's address, saved in Stripe.</span>
          </li>
          <li style={{ padding: 10 }}>
            <StatusBadge tone={report.missingEvents.length ? "danger" : "success"}>{report.missingEvents.length ? `${report.missingEvents.length} missing` : "All sent"}</StatusBadge>{" "}
            Kinds of message{report.missingEvents.length ? `: ${report.missingEvents.join(", ")}` : ""}
          </li>
          <li style={{ padding: 10 }}>
            <StatusBadge tone={state.noSecret ? "danger" : "success"}>{state.noSecret ? "Missing" : "Set"}</StatusBadge>{" "}
            Signing secret{state.noSecret ? "" : report.savedSecret ? " (saved by the shop)" : " (set up on the server)"}
            <span className="rp-hint" style={{ display: "block", marginTop: 4 }}>Proves each message is really Stripe.</span>
            {state.noSecret && <span className="rp-hint" style={{ display: "block", marginTop: 4 }}>The shop can't check Stripe's messages. Use Reset message security.</span>}
          </li>
          <li style={{ padding: 10 }}>
            <StatusBadge tone={state.signatureFailing ? "danger" : report.lastReceivedAt ? "success" : "neutral"}>{state.signatureFailing ? "Failing" : report.lastReceivedAt ? "Working" : "Waiting for the first one"}</StatusBadge>{" "}
            Last message from this account: {when(report.lastReceivedAt)}
            {state.signatureFailing && <span className="rp-hint" style={{ display: "block", marginTop: 4 }}>{report.lastFailure} — {when(report.lastFailureAt)}</span>}
            {!report.lastReceivedAt && !state.signatureFailing && <span className="rp-hint" style={{ display: "block", marginTop: 4 }}>Ready. Place a test order to confirm.</span>}
          </li>
          {state.processingFailing && (
            <li style={{ padding: 10 }}>
              <StatusBadge tone="danger">Error</StatusBadge> The last delivery reached the shop but failed while updating the order — Stripe will retry. {report.lastProcessingFailure} ({when(report.lastProcessingFailureAt)})
            </li>
          )}
        </ul>
      )}
      {state?.state === "healthy" && !state.processingFailing && <p role="status" className="rp-hint" style={{ margin: "0 0 12px" }}>✓ Stripe's messages are arriving.</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <SecondaryButton size="sm" disabled={!!busy} onClick={testKeys}>{busy === "keys" ? "Testing…" : "Test connection"}</SecondaryButton>
        <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("check")}>{busy === "check" ? "Checking…" : "Check Stripe messages"}</SecondaryButton>
        {state && fixable && (
          <PrimaryButton size="sm" disabled={!!busy} onClick={() => run("fix")}>{busy === "fix" ? "Fixing…" : "Fix Stripe messages"}</PrimaryButton>
        )}
        {state && (state.signatureFailing || state.noSecret) && (
          <><span className="rp-hint" style={{ flexBasis: "100%" }}>Reset sets the messages up again when checks keep failing.</span>
          <SecondaryButton size="sm" disabled={!!busy} onClick={() => run("recreate")}>{busy === "recreate" ? "Replacing…" : "Reset message security"}</SecondaryButton></>
        )}
      </div>
    </div>
  );
}
