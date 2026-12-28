import "./fulfillment.css";
import { BANK_TRANSFER } from "./moneySign";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { chargedOf, parseMoneyToMinor, refundableMinor, refundedMinor, returnStepsDone, returnedValueMinor } from "./orderLines";
import { inspectedSummary, returnLines, returnRevision, type InspectionRow } from "../../shared/returnReview";
import { REASON_WORDS, WANT_WORDS } from "../../shared/orderChanges";
import { ReturnLabelRow } from "./ReturnLabelRow";
import { returnLabelFiles } from "./returnLabel";
import { ReturnExchange, type ExchangeLine } from "./ReturnExchange";
import { requestedItems } from "../../shared/returnRequests";
import { ReturnDifferences, ReturnInspection, InspectionSummary } from "./ReturnInspection";
import { SectionCard, TextArea, TextField, PrimaryButton, SecondaryButton, GhostButton, Dialog } from "./riso/components";

type Action = "approved" | "received" | "inspected" | "rejected" | "close" | "closed" | "refund";
type Review = { action: Action; revision: string; rows?: InspectionRow[]; amount?: number; instructions: string };

export function ReturnWorkbench({ order, onUpdated }: { order: any; onUpdated: () => Promise<void> }) {
  const fr = /^fr(-|$)/i.test(document.documentElement.lang);
  const t = (en: string, french: string) => fr ? french : en;
  const saved = order.operations?.returnCase;
  const state: string = order.returnProgress?.state || "requested";
  const [instructions, setInstructions] = useState<string>(saved?.instructions || "");
  const [review, setReview] = useState<Review | null>(null);
  const [labelFile, setLabelFile] = useState<File | null>(null);
  const [manualPaid, setManualPaid] = useState(false);
  const manual = !order.marketplace?.place && !order.stripePaymentIntentId && !order.paypalCaptureId &&
    !/stripe|square|card|paypal|apple|google/i.test(String(order.paymentMethod || ""));
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState("");
  const [refreshNeeded, setRefreshNeeded] = useState(false);
  const lock = useRef(false);
  const lines = returnLines(order);
  const requestRows = requestedItems(order, order.customerRequest?.items);
  const requested = requestRows ? new Map(requestRows.map(row => [row.index, row.quantity])) : null;
  const [checkedParcel, setCheckedParcel] = useState(false);
  const discrepancy = review?.action === "inspected" && requested &&
    review.rows?.some(row => row.quantity !== (requested.get(row.index) || 0));
  const inspected: InspectionRow[] = Array.isArray(saved?.inspection) ? saved.inspection : [];
  const summary = inspectedSummary(lines, inspected);
  const revision = returnRevision(order, saved);
  const suggested = returnedValueMinor(order, Object.fromEntries(inspected.map(row => [row.index, Number(row.quantity) || 0])));
  const { currency, minor: charged } = chargedOf(order);
  const money = (minor: number) => new Intl.NumberFormat(fr ? "fr-CA" : "en-CA", { style: "currency", currency, currencyDisplay: "code" }).format(minor / 100);
  const balance = refundableMinor(order);
  const [custom, setCustom] = useState<string | null>(null);
  const amount = custom ?? (suggested / 100).toFixed(2).replace(".", fr ? "," : ".");
  const amountMinor = summary?.missing === 0 ? balance : parseMoneyToMinor(amount);
  const amountError = amountMinor == null || amountMinor <= 0 ? t("Enter a positive amount like 12.50.", "Entrez un montant positif, par exemple 12,50.")
    : amountMinor > balance ? "Maximum " + money(balance) : "";
  const full = amountMinor === balance;
  const exchanged = state === "completed" && order.exchanges?.length > 0;
  const blocked = busy || refreshNeeded || !!order.refundRequest;
  const steps = returnStepsDone(state);
  const stepNames = fr ? ["Décision", "Réception", "Inspection", "Résolution"] : ["Decision", "Receipt", "Inspection", "Resolution"];
  const title: Record<Action, string> = {
    approved: t("Approve and publish instructions", "Approuver et publier les instructions"),
    received: t("Record parcel received", "Confirmer la réception du colis"),
    inspected: t("Save inspection", "Enregistrer l’inspection"),
    rejected: t("Decline with explanation", "Refuser avec explication"),
    close: t("Close request without a return", "Fermer la demande sans retour"),
    closed: t("Close return without a refund", "Fermer le retour sans remboursement"),
    refund: t("Confirm refund", "Confirmer le remboursement"),
  };
  const start = (action: Action, rows?: InspectionRow[]) => {
    setManualPaid(false);
    setCheckedParcel(false);
    if (!blocked) setReview({ action, rows, revision, instructions: instructions.trim(), amount: amountMinor ?? undefined });
  };
  // A label added, swapped or taken away after the yes. The new file goes up first, the old one goes once nothing points at it.
  const changeLabel = async (file: File | null) => {
    if (lock.current || blocked) return;
    lock.current = true;
    setIssue("");
    setBusy(true);
    let label: { path: string; type: string } | null = null;
    try {
      label = file ? await returnLabelFiles.upload(order.id, file) : null;
      await adminApi.manageReturn(order.id, "label", { label, returnRevision: revision });
      void returnLabelFiles.remove(saved?.label?.path);
      toast.success(file ? t("Label added. We emailed your customer.", "Étiquette ajoutée. Nous avons écrit à votre client.") : t("Label removed.", "Étiquette retirée."));
      setRefreshNeeded(true);
      await onUpdated();
      setRefreshNeeded(false);
    } catch (error: any) {
      setIssue(error?.message || t("The label couldn’t be saved.", "Impossible d’enregistrer l’étiquette."));
      setRefreshNeeded(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  const reload = async () => {
    setBusy(true);
    try { await onUpdated(); setRefreshNeeded(false); setIssue(""); }
    catch { setIssue(t("Could not reload this order.", "Impossible de recharger la commande.")); }
    finally { setBusy(false); }
  };
  const submit = async (input: Review | { action: "exchange"; swaps: ExchangeLine[]; revision: string }) => {
    if (lock.current || blocked || (discrepancy && !checkedParcel) || (input.action === "refund" && manual && !manualPaid)) return;
    if (input.revision !== revision || (input.action === "refund" && (!summary || amountError || input.amount !== amountMinor))) {
      setReview(null);
      setIssue(t("Details changed. Review the order again.", "Les détails ont changé. Vérifiez la commande de nouveau."));
      return;
    }
    lock.current = true;
    setReview(null);
    setIssue("");
    setBusy(true);
    try {
      if (input.action === "refund") {
        await adminApi.refundOrder(order.id, { returnRevision: revision, reason: full ? "Customer return" : "Customer return (partial)", restock: true, amountMinor: input.amount });
      } else if (input.action === "close") {
        await adminApi.manageReturn(order.id, "dismiss", { returnRevision: revision });
      } else {
        const label = input.action === "approved" && labelFile ? await returnLabelFiles.upload(order.id, labelFile) : undefined;
        const details = input.action === "exchange" ? { swaps: input.swaps } : { instructions: input.instructions, inspection: input.rows, ...(label ? { label } : {}) };
        await adminApi.manageReturn(order.id, input.action, { ...details, returnRevision: revision });
      }
      toast.success(input.action === "refund" ? t("Refund submitted. Check payment status.", "Remboursement soumis. Vérifiez le paiement.") : t("Return updated.", "Retour mis à jour."));
      setRefreshNeeded(true);
      await onUpdated();
    } catch (error: any) {
      setRefreshNeeded(true);
      setIssue(error?.message || t("Could not verify the update.", "Impossible de vérifier la mise à jour."));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  const reason = REASON_WORDS[order.customerRequest?.reason as keyof typeof REASON_WORDS];
  const wants = WANT_WORDS[order.customerRequest?.wants as keyof typeof WANT_WORDS];
  const labels: Record<string, string> = {
    requested: t("Review the request", "Examiner la demande"),
    approved: t("Waiting for the parcel", "En attente du colis"),
    received: t("Inspect received items", "Inspecter les articles reçus"),
    inspected: t("Choose a refund or exchange", "Choisir un remboursement ou un échange"),
    rejected: t("Return declined", "Retour refusé"),
    closed: t("Closed without a refund", "Fermé sans remboursement"),
    refund_pending: t("Refund processing", "Remboursement en cours"),
    completed: exchanged ? t("Exchange completed", "Échange effectué") : t("Refund completed", "Remboursement effectué"),
  };
  const declinedOrApproved = review?.action === "approved" || review?.action === "rejected";
  const stale = review && review.revision !== revision;
  const showInstructions = (text: string) => <p className="rt-message">{text}</p>;

  return <SectionCard title={t("Customer return", "Retour client")} description={labels[state]}>
    <div className="rp-stack rt-workbench">
      {steps >= 0 && <ol className="fw-return-steps" aria-label={t("Return progress", "Étapes du retour")}>
        {stepNames.map((name, i) => <li key={name} data-done={i < steps || undefined} aria-current={i === steps ? "step" : undefined}>
          <span className="fw-return-step-mark" aria-hidden>{i < steps ? "✓" : i + 1}</span>{name}
          <span className="rp-sr-only">{i < steps ? t(" (done)", " (terminé)") : i === steps ? t(" (current step)", " (étape actuelle)") : ""}</span>
        </li>)}
      </ol>}
      {(reason || wants) && <dl className="rt-metrics">
        {reason && <div><dt>{t("What went wrong", "Le problème")}</dt><dd>{reason[fr ? 1 : 0]}</dd></div>}
        {wants && <div><dt>{t("They would like", "Leur souhait")}</dt><dd>{wants[fr ? 1 : 0]}</dd></div>}
      </dl>}
      {order.refundRequest && state !== "refund_pending" && <p role="status">{t("Refund already requested. Check payment history before continuing.", "Remboursement déjà demandé. Vérifiez l’historique des paiements.")}</p>}
      {(Array.isArray(order.customerRequest?.items) || order.customerRequest?.message) && <div className="rt-line rt-asked">
        {Array.isArray(order.customerRequest?.items) && <div>
          <strong>{t("Requested items", "Articles visés par la demande")}</strong>
          {order.customerRequest.items.map(({ index, quantity }: { index: number; quantity: number }) => (
            <p key={index}>{quantity} × {[order.items[index]?.title, order.items[index]?.variantName].filter(Boolean).join(" · ")}</p>
          ))}
          <p className="rp-hint">{t("Inspect the actual parcel before recording quantities.", "Vérifiez le contenu du colis avant de saisir les quantités.")}</p>
        </div>}
        {order.customerRequest?.message && <div><strong>{t("Customer message", "Message du client")}</strong>{showInstructions(order.customerRequest.message)}</div>}
      </div>}
      {issue && <p role="alert" className="rt-message">{issue}</p>}
      {refreshNeeded && !busy && <div className="rt-line">
        <p>{t("Reload to verify the latest status before taking another action.", "Rechargez la commande pour vérifier son état avant de poursuivre.")}</p>
        <SecondaryButton onClick={reload}>{t("Reload order", "Recharger la commande")}</SecondaryButton>
      </div>}
      {state === "requested" && <>
        <TextArea label={t("Return instructions or reason for declining", "Instructions de retour ou motif du refus")}
          hint={t("Include the address, packing instructions, deadline and who pays postage. Your customer gets it by email and sees it on their order page.", "Indiquez l’adresse, les consignes d’emballage, la date limite et qui paie les frais de retour. Votre client le reçoit par courriel et le voit sur la page de sa commande.")}
          maxLength={3000} value={instructions} onChange={e => setInstructions(e.target.value)} />
        <p className="rp-hint">{instructions.length} / 3000</p>
        {lines.length > 0 && <ReturnLabelRow file={labelFile} busy={blocked} fr={fr} onPick={setLabelFile} onRemove={() => setLabelFile(null)} />}
        {!lines.length && <p>{t("No physical items to return. Use order actions for any refund, then close the request.", "Aucun article physique à retourner. Effectuez le remboursement dans les actions de la commande, puis fermez la demande.")}</p>}
        <div className="rt-actions">
          <PrimaryButton disabled={blocked || !instructions.trim() || !lines.length} onClick={() => start("approved")}>{title.approved}</PrimaryButton>
          <SecondaryButton disabled={blocked || !instructions.trim()} onClick={() => start("rejected")}>{title.rejected}</SecondaryButton>
          <GhostButton disabled={blocked} onClick={() => start("close")}>{title.close}</GhostButton>
        </div>
      </>}
      {saved?.instructions && state !== "requested" && showInstructions(saved.instructions)}
      {state === "approved" && !order.refundRequest && <ReturnLabelRow saved={saved?.label} busy={blocked} fr={fr} onPick={file => void changeLabel(file)} onRemove={() => void changeLabel(null)} />}
      {state === "approved" && <PrimaryButton disabled={blocked} onClick={() => start("received")}>{title.received}</PrimaryButton>}
      {state === "received" && <ReturnInspection requested={requested} lines={lines} busy={blocked} fr={fr} review={rows => start("inspected", rows)} />}
      {summary && <>
        <ReturnDifferences lines={lines} rows={inspected} requested={requested} fr={fr} />
        <InspectionSummary lines={lines} rows={inspected} fr={fr} />
        <details className="rt-line">
          <summary>{t("Inspection by item", "Inspection par article")}</summary>
          {inspected.map(row => <p key={row.index}>{[order.items[row.index]?.title, order.items[row.index]?.variantName].filter(Boolean).join(" · ")} · {row.quantity} / {order.items[row.index]?.quantity} {t("returned", "retournés")}</p>)}
        </details>
      </>}
      {state === "inspected" && (!summary ? <p role="alert">{t("The inspection does not match this order. Reload and verify the return.", "L’inspection ne correspond pas à la commande. Rechargez et vérifiez le retour.")}</p> : <>
        <dl className="rt-metrics">
          <div><dt>{t("Charged", "Montant facturé")}</dt><dd>{money(charged)}</dd></div>
          <div><dt>{t("Already refunded", "Déjà remboursé")}</dt><dd>{money(refundedMinor(order))}</dd></div>
          <div><dt>{t("Refundable", "Remboursable")}</dt><dd>{money(balance)}</dd></div>
        </dl>
        {balance > 0 && !order.refundRequest ? <>
          {summary.missing > 0 && <div className="rt-fields">
            <TextField label={t("Refund amount", "Montant à rembourser") + " (" + currency + ")"} asTyped inputMode="decimal" value={amount}
              onChange={e => setCustom(e.target.value)} error={amountError || undefined}
              hint={t("Based on returned item prices. Check discounts and taxes.", "Selon le prix des articles retournés. Vérifiez les rabais et les taxes.")} />
            <SecondaryButton onClick={() => setCustom(null)}>{t("Use suggested amount", "Utiliser la suggestion")} · {money(suggested)}</SecondaryButton>
          </div>}
          {!amountError && <p role="status">{full
            ? t("This refunds the entire remaining balance, including any shipping, taxes and digital items.", "Le solde complet sera remboursé, y compris la livraison, les taxes et les articles numériques.")
            : t("Refundable after this payment", "Solde remboursable après cette opération") + " · " + money(balance - (amountMinor || 0))}</p>}
          <PrimaryButton disabled={blocked || !!amountError} onClick={() => start("refund")}>{t("Review refund", "Vérifier le remboursement")} {!amountError && money(amountMinor!)}</PrimaryButton>
        </> : <p role="status">{t("Check the payment history before continuing.", "Vérifiez l’historique des paiements avant de continuer.")}</p>}
        {!order.refundRequest && <ReturnExchange key={revision} order={order} inspected={inspected} fr={fr} busy={blocked}
          onExchange={swaps => submit({ action: "exchange", revision, swaps })} />}
      </>)}
      {["approved", "received", "inspected"].includes(state) && <GhostButton disabled={blocked || !!order.refundRequest} onClick={() => start("closed")}>{title.closed}</GhostButton>}
      {state === "refund_pending" && <p role="status">{t("The provider is processing this refund. Do not submit it again.", "Le fournisseur traite le remboursement. Ne le soumettez pas de nouveau.")}</p>}
      {exchanged && <div className="rt-line">
        <strong>{t("Replacements to send", "Articles de remplacement à expédier")}</strong>
        {order.exchanges.at(-1)?.lines?.map((line: any) => <p key={line.index}>{line.quantity} × {order.items[line.index]?.title} → {line.toName || line.toVariantId}</p>)}
      </div>}
    </div>
    {review && <Dialog open title={title[review.action]} onClose={() => setReview(null)}
      footer={<><SecondaryButton data-autofocus onClick={() => setReview(null)}>{t("Go back", "Retour")}</SecondaryButton>
        <PrimaryButton disabled={blocked || !!stale || (!!discrepancy && !checkedParcel) || (review.action === "refund" && manual && !manualPaid)} onClick={() => submit(review)}>{title[review.action]}</PrimaryButton></>}>
      <div className="rp-stack">
        <strong>{t("Order", "Commande")} · {order.orderId || order.id}</strong>
        {stale && <p role="alert">{t("This order changed. Go back and review it again.", "La commande a changé. Revenez en arrière pour la vérifier.")}</p>}
        {declinedOrApproved && <>
          <p>{t("Your customer gets these words by email, and sees them on their order page.", "Votre client reçoit ce texte par courriel et le voit sur la page de sa commande.")}</p>
          {showInstructions(review.instructions)}
          {review.action === "approved" && labelFile && <p>{t("With the return label", "Avec l’étiquette de retour")} · {labelFile.name}</p>}
        </>}
        {review.action === "received" && <p>{t("Record receipt now and inspect the contents next. Inventory will stay unchanged.", "Confirmez la réception, puis inspectez le contenu. Le stock restera inchangé.")}</p>}
        {review.action === "inspected" && review.rows && <>
          <InspectionSummary lines={lines} rows={review.rows} fr={fr} />
          <ReturnDifferences lines={lines} rows={review.rows} requested={requested} fr={fr} />
          {discrepancy && <label className="rt-manual">
            <input type="checkbox" checked={checkedParcel} onChange={e => setCheckedParcel(e.target.checked)} />
            {t("I verified the differences against the parcel.", "J’ai vérifié les écarts avec le contenu du colis.")}
          </label>}
          {review.rows.map(row => <p key={row.index}>{[order.items[row.index]?.title, order.items[row.index]?.variantName].filter(Boolean).join(" · ")} · {row.quantity} {t("received", "reçus")} · {row.restockQuantity} {t("resellable", "revendables")}</p>)}
          <p>{t("Saving locks this inspection. Stock changes only when you resolve the return.", "Une fois enregistrée, cette inspection sera verrouillée. Le stock changera seulement au règlement du retour.")}</p>
        </>}
        {review.action === "refund" && <>
          <strong>{money(review.amount!)} · {full ? t("Entire balance", "Solde complet") : t("Partial refund", "Remboursement partiel")}</strong>
          <InspectionSummary lines={lines} rows={inspected} fr={fr} />
          <p>{t("Only resellable returns go back to stock. This closes the return.", "Seuls les articles revendables seront remis en stock. Le retour sera fermé.")}</p>
          {manual ? <div className="rt-line">
            <p>{t("For cash or " + BANK_TRANSFER + ", return the funds first. This records the manual refund.", "Pour un paiement en espèces ou par virement, remettez d’abord les fonds au client. Cette action consigne le remboursement manuel.")}</p>
            <label className="rt-manual"><input type="checkbox" checked={manualPaid} onChange={e => setManualPaid(e.target.checked)} />
              {t("I already returned this amount to the customer.", "J’ai déjà remis ce montant au client.")}</label>
          </div> : <p>{t("The payment provider will process the refund. Do not send a separate payment.", "Le fournisseur de paiement traitera le remboursement. N’envoyez pas un paiement distinct.")}</p>}
        </>}
        {["close", "closed", "rejected"].includes(review.action) && <p>{t("This closes the request without a refund or inventory changes.", "La demande sera fermée sans remboursement ni modification du stock.")}</p>}
      </div>
    </Dialog>}
  </SectionCard>;
}
