// Bring back products, customers or orders from one day's nightly backup, by the owner (legal protection plan part 6:
// shops restore their own data). Two steps: check what would come back, then bring it back. The server never deletes
// anything added since, keeps today's stock counts, never changes an order that still exists, and saves the copies it
// replaces first (functions/backupRestore.js).
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Dialog, GhostButton, PrimaryButton } from "./riso/components";
import { nightlyBackupApi, type RestoreCounts, type RestoreMode, type RestorePart } from "./BackupsExportCard";
import { friendlyError } from "./settingsLayout";
import { useShopWords } from "./shopWords";

const PARTS: { id: RestorePart; label: string; hint: string }[] = [
  { id: "products", label: "Products", hint: "With their prices, photos and details. Stock counts stay as they are now." },
  { id: "customers", label: "Customers", hint: "Customer records and your notes about them." },
  { id: "orders", label: "Orders", hint: "Only orders that are gone come back. Orders you still have are never changed." },
];
const MODES: { id: RestoreMode; label: string; hint: string }[] = [
  { id: "missing", label: "Only ones that are gone", hint: "Anything you still have stays exactly as it is." },
  { id: "replace", label: "Also put changed ones back", hint: "Ones you changed since go back to how they were that day. Their copies from today are saved first." },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const nouns: Record<RestorePart, [string, string]> = { products: ["product", "products"], customers: ["customer", "customers"], orders: ["order", "orders"] };

/** The preview in one or two plain sentences. */
export function restoreSummary(part: RestorePart, c: RestoreCounts): string {
  const [one, many] = nouns[part];
  if (!c.inBackup) return `That backup has no ${many}.`;
  if (!c.back && !c.replace) return `Nothing to bring back: all ${plural(c.inBackup, one, many)} in that backup match what you have now.`;
  const parts = [c.back ? `${plural(c.back, one, many)} ${c.back === 1 ? "comes" : "come"} back` : "", c.replace ? `${plural(c.replace, one, many)} ${c.replace === 1 ? "goes" : "go"} back to how ${c.replace === 1 ? "it was" : "they were"}` : ""].filter(Boolean);
  return `${parts.join(", and ")}. ${c.same ? `${plural(c.same, "other stays", "others stay")} as ${c.same === 1 ? "it is" : "they are"}.` : ""}`.trim();
}

export function RestoreDialog({ day, onClose, api = nightlyBackupApi }: { day: string; onClose: () => void; api?: Pick<typeof nightlyBackupApi, "restore"> }) {
  const w = useShopWords();
  const [part, setPart] = useState<RestorePart>("products");
  const [mode, setMode] = useState<RestoreMode>("missing");
  const [preview, setPreview] = useState<RestoreCounts | null>(null);
  const [busy, setBusy] = useState<"" | "check" | "apply">("");
  const [error, setError] = useState("");
  useEffect(() => { setPart("products"); setMode("missing"); setPreview(null); setError(""); }, [day]);
  useEffect(() => { setPreview(null); setError(""); }, [part, mode]);
  const effectiveMode: RestoreMode = part === "orders" ? "missing" : mode;
  const when = day ? new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : "";

  const check = async () => {
    setBusy("check"); setError("");
    try { setPreview((await api.restore({ day, part, mode: effectiveMode, apply: false })).preview ?? null); }
    catch (err) { setError(friendlyError(err, "read that backup")); }
    finally { setBusy(""); }
  };
  const apply = async () => {
    setBusy("apply"); setError("");
    try {
      const done = (await api.restore({ day, part, mode: effectiveMode, apply: true })).restored;
      toast.success(done ? `Done. ${restoreSummary(part, done)}` : "Done.");
      onClose();
    } catch (err) { setError(friendlyError(err, "bring them back")); }
    finally { setBusy(""); }
  };
  const nothing = preview && !preview.back && !preview.replace;

  return (
    <Dialog open={!!day} onClose={onClose} size="md" title={`Bring back from ${when}`}
      description="Pick what to bring back from that night's backup. Nothing you added since is removed."
      footer={<>
        <GhostButton onClick={onClose}>Cancel</GhostButton>
        {preview && !nothing
          ? <PrimaryButton busy={busy === "apply"} disabled={!!busy} onClick={() => void apply()}>{busy === "apply" ? "Bringing back…" : "Bring them back"}</PrimaryButton>
          : <PrimaryButton busy={busy === "check"} disabled={!!busy || !!nothing} onClick={() => void check()}>{busy === "check" ? "Checking…" : "Check what comes back"}</PrimaryButton>}
      </>}>
      <div style={{ display: "grid", gap: 20 }}>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="rp-label" style={{ marginBottom: 8 }}>What to bring back</legend>
          <div className="rp-choices">
            {PARTS.map((o) => (
              <label key={o.id} className="rp-choice">
                <input type="radio" name="restore-part" value={o.id} checked={part === o.id} onChange={() => setPart(o.id)} />
                <span><span className="rp-choice-label">{w(o.label)}</span><span className="rp-hint" style={{ display: "block" }}>{w(o.hint)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {part !== "orders" && (
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className="rp-label" style={{ marginBottom: 8 }}>Which ones</legend>
            <div className="rp-choices">
              {MODES.map((o) => (
                <label key={o.id} className="rp-choice">
                  <input type="radio" name="restore-mode" value={o.id} checked={mode === o.id} onChange={() => setMode(o.id)} />
                  <span><span className="rp-choice-label">{o.label}</span><span className="rp-hint" style={{ display: "block" }}>{o.hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {preview && <p role="status" style={{ margin: 0, fontWeight: 600 }}>{restoreSummary(part, preview)}</p>}
        {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger-text, currentColor)" }}>{error}</p>}
      </div>
    </Dialog>
  );
}
