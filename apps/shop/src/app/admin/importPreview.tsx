// The rows of an import preview: 150 rows at a time, problems first, with what will happen to it. Shared by Books ›
// Import (BookImportDialog) and setup mode's Books page (code plan 18.7), which previews a file before the shop exists.
// No database here, so setup mode can show it.
import { useState } from "react";
import type { ImportPlan, ImportRow } from "./catalogImport";
import { StatusBadge, type BadgeTone } from "./riso/components";
import { useShopWords } from "./shopWords";

/**
 * A note about a row in this shop's words ("the book editor" is "the product editor" in a shop that sells other
 * things). What the file itself said, in “quotes” or (brackets), keeps its spelling: a title is never reworded.
 */
export const noteWords = (text: string, w: (t: string) => string): string =>
  text.split(/(“[^”]*”|\([^)]*\))/).map((part, i) => (i % 2 ? part : w(part))).join("");

/** The largest product file the importer reads (and setup mode keeps): a few thousand products. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SHOWN_ROWS = 150;

const ACTION: Record<ImportRow["action"], { tone: BadgeTone; text: string }> = {
  create: { tone: "info", text: "New book (draft)" },
  update: { tone: "primary", text: "Update" },
  unchanged: { tone: "neutral", text: "No change" },
  error: { tone: "danger", text: "Won't import" },
};

const order = (row: ImportRow) => ({ error: 0, create: 1, update: 2, unchanged: 3 })[row.action];
const clip = (value: string) => (value.length > 80 ? `${value.slice(0, 77)}…` : value);

type Filter = ImportRow["action"] | "all" | "warnings" | "conflicts";
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function reviewRows(rows: ImportRow[], filter: Filter, query: string) {
  const term = fold(query.trim());
  return rows.filter(row => {
    if (filter === "warnings" ? !row.warnings.length : filter === "conflicts" ? !row.identityConflict :
      filter !== "all" && row.action !== filter) return false;
    return !term || String(row.line) === term ||
      fold([row.title, row.bookId, ...row.errors, ...row.warnings, ...row.changes.map(c => c.to)].join(" ")).includes(term);
  }).sort((a, b) => order(a) - order(b));
}

export function ImportPreviewRows({ plan }: { plan: ImportPlan }) {
  const w = useShopWords();
  const fr = typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const matches = reviewRows(plan.rows, filter, query);
  const last = Math.max(0, Math.ceil(matches.length / SHOWN_ROWS) - 1);
  const current = Math.min(page, last);
  const start = current * SHOWN_ROWS;
  const shown = matches.slice(start, start + SHOWN_ROWS);
  const actions = { create: "Nouvel article (brouillon)", update: "Modifier", unchanged: "Aucun changement", error: "Importation impossible" };
  return (
    <>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <input type="search" aria-label={fr ? "Rechercher dans le fichier" : "Search file"}
        placeholder={fr ? "Titre ou numéro de ligne" : "Title or line number"} value={query}
        onChange={e => { setQuery(e.target.value); setPage(0); }} />
      <select aria-label={fr ? "Filtrer les lignes" : "Filter rows"} value={filter}
        onChange={e => { setFilter(e.target.value as Filter); setPage(0); }}>
        <option value="all">{fr ? "Toutes les lignes" : "All rows"}</option>
        <option value="conflicts">{fr ? "Doublons et conflits" : "Duplicates and conflicts"}</option>
        <option value="warnings">{fr ? "Avertissements" : "Warnings"}</option>
        {(["error", "create", "update", "unchanged"] as const).map(action =>
          <option value={action} key={action}>{fr ? actions[action] : w(ACTION[action].text)}</option>)}
      </select>
      {(query || filter !== "all") && <button type="button" onClick={() => { setQuery(""); setFilter("all"); setPage(0); }}>{fr ? "Réinitialiser" : "Reset filters"}</button>}
    </div>
    <p className="rp-hint" role="status">
      {matches.length ? (start + 1) + "–" + (start + shown.length) + (fr ? " sur " : " of ") + matches.length : fr ? "Aucune ligne trouvée" : "No matching rows"}
      {" · "}{fr ? "Les filtres ne modifient pas les lignes à importer." : "Filters only change the preview. They do not change which rows will import."}
    </p>
    {last > 0 && <div style={{ display: "flex", gap: 8 }}>
      <button type="button" disabled={!current} onClick={() => setPage(current - 1)}>{fr ? "Précédent" : "Previous"}</button>
      <button type="button" disabled={current === last} onClick={() => setPage(current + 1)}>{fr ? "Suivant" : "Next"}</button>
    </div>}
    <ol key={JSON.stringify([current, filter, query])} aria-label={fr ? "Aperçu de l’importation" : "Import preview"} style={{ margin: 0, padding: 0, listStyle: "none", maxHeight: 380, overflow: "auto", borderTop: "1px solid var(--rp-border)" }}>
      {shown.map(row => (
        <li key={row.line} style={{ padding: "10px 0", borderBottom: "1px solid var(--rp-border)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span className="rp-mono rp-hint">{fr ? "Ligne" : "Line"} {row.line}</span>
            <strong style={{ overflowWrap: "anywhere" }}>{row.title}</strong>
            <StatusBadge tone={ACTION[row.action].tone}>{fr ? actions[row.action] : w(ACTION[row.action].text)}</StatusBadge>
          </div>
          {(row.errors.length > 0 || row.warnings.length > 0 || (row.action === "update" && row.changes.length > 0)) && (
            <ul className="rp-hint" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {row.errors.map(e => <li key={e} style={{ color: "var(--rp-danger)" }}>{noteWords(e, w)}</li>)}
              {row.action === "update" && row.changes.map(c => (
                <li key={c.field}>{c.label}: <span style={{ textDecoration: "line-through" }}>{clip(c.from) || "blank"}</span> → <strong>{clip(c.to)}</strong></li>
              ))}
              {row.warnings.map(text => <li key={text}>{noteWords(text, w)}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ol>
    </>
  );
}
