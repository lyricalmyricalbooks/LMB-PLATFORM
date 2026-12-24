import { useRef, useState } from "react";
import { FileText } from "lucide-react";
import { GhostButton, SecondaryButton } from "./riso/components";
import { labelProblem, LABEL_KINDS, returnLabelFiles, type ReturnLabel } from "./returnLabel";

/**
 * The return label on a return: picked before saying yes (`file`, sent with it), or added, swapped and taken away while the
 * parcel is on its way (`saved`). The customer finds it on their order page.
 */
export function ReturnLabelRow({ saved, file, busy, fr, onPick, onRemove }: {
  saved?: ReturnLabel; file?: File | null; busy: boolean; fr: boolean; onPick: (file: File) => void; onRemove: () => void;
}) {
  const t = (en: string, french: string) => (fr ? french : en);
  const input = useRef<HTMLInputElement>(null);
  const [issue, setIssue] = useState("");
  const has = Boolean(saved || file);
  const pick = (chosen?: File) => {
    if (!chosen) return;
    const problem = labelProblem(chosen);
    setIssue(problem === "kind" ? t("Choose a PDF, PNG or JPEG.", "Choisissez un PDF, un PNG ou un JPEG.") : problem === "size" ? t("That file is over 10 MB.", "Ce fichier dépasse 10 Mo.") : "");
    if (!problem) onPick(chosen);
  };
  return <div className="rt-line rt-label">
    <FileText size={22} aria-hidden="true" />
    <div>
      <strong>{has ? t("Return label added", "Étiquette de retour ajoutée") : t("Return label (optional)", "Étiquette de retour (facultatif)")}</strong>
      <p className="rp-hint">{file ? file.name : has ? t("Your customer can print it from their order page.", "Votre client peut l’imprimer depuis la page de sa commande.")
        : t("Add the PDF from your carrier and your customer prints it themselves.", "Ajoutez le PDF de votre transporteur : votre client l’imprime lui-même.")}</p>
      {issue && <p role="alert">{issue}</p>}
    </div>
    <div className="rt-actions">
      {saved && <GhostButton disabled={busy} onClick={() => { returnLabelFiles.open(saved.path).catch(() => setIssue(t("The label couldn’t be opened.", "Impossible d’ouvrir l’étiquette."))); }}>{t("Open", "Ouvrir")}</GhostButton>}
      {has && <GhostButton disabled={busy} onClick={onRemove}>{t("Remove", "Retirer")}</GhostButton>}
      <SecondaryButton disabled={busy} onClick={() => input.current?.click()}>{has ? t("Replace", "Remplacer") : t("Add a label", "Ajouter une étiquette")}</SecondaryButton>
      <input ref={input} type="file" hidden accept={Object.keys(LABEL_KINDS).join(",")} aria-label={t("Return label file", "Fichier de l’étiquette de retour")}
        onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  </div>;
}
