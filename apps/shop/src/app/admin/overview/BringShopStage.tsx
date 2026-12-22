import { useState } from "react";
import { BookImportDialog } from "../BookImportDialog";
import { BRING_ANSWERS, bringHelp, bringMarker, type BringAnswer, type BringMarker } from "../bringShop";
import { friendlyError } from "../studio/friendlyError";
import { LoadingState, PrimaryButton, SecondaryButton, SectionCard } from "../riso/components";
import { useShopWords } from "../shopWords";
import { keptFileLine, type KeptFile } from "../setupHandover";
import { useKeptFile } from "./KeptFileCard";
import { QuickFirstProduct } from "./QuickFirstProduct";
import { LATER_LABEL, WizardActions } from "./WizardActions";

/**
 * Get started, step 2 (plan 17.3): Add your first product directly, bring products from another shop or file,
 * or skip for now. `books` is null while the catalog loads, so an import can't mistake a book for a new one.
 * `kept` is the product file the press kept while setting up (code plan 18.9): offered first, it opens in the same importer.
 */
export function BringShopStage({
  books,
  onDone,
  kept = null,
  sells = null,
  onBookCreated,
}: {
  books: any[] | null;
  onDone: (bring: BringMarker) => Promise<void>;
  kept?: KeptFile | null;
  sells?: string | null;
  onBookCreated?: (book: any) => void;
}) {
  const w = useShopWords();
  const [mode, setMode] = useState<"quick" | "import">(kept ? "import" : "quick");
  const [answer, setAnswer] = useState<BringAnswer | "">("");
  const [importing, setImporting] = useState(false);
  const keptFile = useKeptFile(kept);
  const [imported, setImported] = useState<number | null>(null);
  const [createdBook, setCreatedBook] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const finish = async (skipped: boolean, chosenAnswer: BringAnswer | "" = answer) => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await onDone(bringMarker(new Date().toISOString(), chosenAnswer, skipped));
    } catch (e) {
      setError(friendlyError(e, "your shop"));
      setBusy(false);
    }
  };

  const later = { label: LATER_LABEL, disabled: busy, onClick: () => void finish(true, mode === "quick" ? "" : answer) };
  const opening = keptFile.opening;
  const closeImport = () => { setImporting(false); keptFile.close(); };

  if (books === null) {
    return (
      <SectionCard title={w("Your books")} collapsible={false}>
        <LoadingState label="Opening your shop…" />
      </SectionCard>
    );
  }

  return (
    <>
      <SectionCard
        title={w("Your books")}
        description={w("Add your first book now so your shop is ready to open, or bring your catalog from a file.")}
        collapsible={false}
      >
        <div className="rp-bring-modes" role="tablist" aria-label="How to add products">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "quick"}
            className={`rp-bring-mode${mode === "quick" ? " is-active" : ""}`}
            onClick={() => setMode("quick")}
          >
            {w("Add your first book")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "import"}
            className={`rp-bring-mode${mode === "import" ? " is-active" : ""}`}
            onClick={() => setMode("import")}
          >
            From a file or shop
          </button>
        </div>

        {mode === "quick" ? (
          createdBook ? (
            <div className="rp-quick-done" role="status">
              <p className="rp-quick-done-title">{createdBook.title} is published and ready to sell.</p>
              <p className="rp-hint" style={{ margin: 0 }}>{w("You can add more books anytime from Books.")}</p>
              <div style={{ marginTop: 14 }}>
                <SecondaryButton disabled={busy} onClick={() => setCreatedBook(null)}>
                  {w("Add another book")}
                </SecondaryButton>
              </div>
            </div>
          ) : (
            <QuickFirstProduct
              sells={sells}
              later={later}
              onCreated={(book) => {
                setCreatedBook(book);
                onBookCreated?.(book);
              }}
            />
          )
        ) : (
          <>
            {kept && imported === null && (
              <div data-kept-file style={{ display: "grid", gap: 10, padding: 16, marginBottom: 20, background: "var(--rp-primary-tint)", border: "var(--rp-hair, 1px) solid var(--rp-primary)" }}>
                <strong>Your file from setup is here</strong>
                <p className="rp-hint" style={{ margin: 0 }}>
                  <span className="rp-mono" style={{ overflowWrap: "anywhere" }}>{keptFileLine(kept, w)}</span>. {w("Bring it in to see every book before anything is saved.")}
                </p>
                <div><PrimaryButton busy={opening} disabled={busy || opening} onClick={() => void keptFile.open()}>Bring in my file</PrimaryButton></div>
              </div>
            )}
            <fieldset style={{ border: 0, margin: 0, padding: 0, display: "grid", gap: 8 }}>
              <legend style={{ fontWeight: 600, marginBottom: 8 }}>Where do you sell now?</legend>
              {BRING_ANSWERS.map(a => (
                <label key={a.id} style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 44 }}>
                  <input type="radio" name="bring-from" value={a.id} checked={answer === a.id} onChange={() => setAnswer(a.id)} />
                  <span>{a.label}</span>
                </label>
              ))}
            </fieldset>

            {answer && (
              <ol className="rp-hint" aria-label="How to bring your products" style={{ margin: "14px 0 0", paddingLeft: 20, display: "grid", gap: 6 }}>
                {bringHelp(answer).map(step => <li key={step}>{step}</li>)}
              </ol>
            )}

            {imported !== null && (
              <p role="status" className="rp-hint" style={{ margin: "14px 0 0" }}>
                {w(imported === 0 ? "No new books were added to your shop." : imported === 1 ? "1 new book came over as a draft." : `${imported} new books came over as drafts.`)} Choose Continue when you're happy with them.
              </p>
            )}

            {imported === null && kept && (
              <div style={{ marginTop: 16 }}>
                <SecondaryButton disabled={busy || opening} onClick={() => setImporting(true)}>Choose a different file</SecondaryButton>
              </div>
            )}
          </>
        )}

        {/* One action bar (calmer opener): the next thing to do, then Continue once something came in; Do this later always.
            While the quick form is up, it draws the bar itself with its own save button. */}
        {(mode === "import" || createdBook) && (
          <WizardActions
            primary={(mode === "quick" ? createdBook : imported !== null) ? { label: "Continue", busy, onClick: () => void finish(false, mode === "quick" ? "" : answer) }
              : kept ? null : { label: "Choose my product file", disabled: busy, onClick: () => setImporting(true) }}
            later={later}
          />
        )}
        {(error || keptFile.error) && <p role="alert" className="rp-hint" style={{ margin: "12px 0 0", color: "var(--rp-danger)" }}>{error || keptFile.error}</p>}
      </SectionCard>

      {(importing || keptFile.file) && (
        <BookImportDialog
          books={books}
          initialFile={keptFile.file ?? undefined}
          onClose={closeImport}
          onDone={(createdIds) => setImported(createdIds.length)}
        />
      )}
    </>
  );
}
