/**
 * Calmer admin plan, part 1 (approved 4 December 2026): the shared pieces that keep every page inside the page budget
 * (admin/CLAUDE.md › Look and components). One row of tiles that are the filters, one toolbar, one notes line and one
 * More menu. Products (#1205) was the first page built this way; these are its parts, made shared.
 */
import type { ReactNode } from "react";
import { ActionMenu, type MenuAction } from "./components";
import "./calm.css";

export type FilterTile<T extends string> = {
  id: T;
  label: string;
  /** The count. A tile is the only place a page shows it: no tab, pill or badge repeats it. */
  count: ReactNode;
  /** One short line under the count ("Hidden until approved", "Average 4.6"). */
  note?: string;
  /** A tile that needs the owner (waiting, running low) takes a Colophon tile colour; calm tiles stay plain. */
  tone?: "mint" | "apricot" | "sky" | "lilac" | "danger";
};

/**
 * Counting tiles that are the page's filters: tapping one shows those rows, the picked one has a dark ring. On a laptop
 * they share one row; on a phone they become one short row you swipe sideways, so the list starts on the first screen.
 */
export function FilterTiles<T extends string>({ label, tiles, value, onChange }: {
  label: string; tiles: Array<FilterTile<T>>; value: T; onChange: (id: T) => void;
}) {
  return (
    <div className="rp-ftiles" role="group" aria-label={label} style={{ ["--rp-ftiles" as string]: tiles.length }}>
      {tiles.map((t) => (
        <button key={t.id} type="button" className="rp-ftile" aria-pressed={value === t.id} data-tone={t.tone}
          onClick={() => onChange(t.id)}>
          <span className="rp-ftile-label">{t.label}</span>
          <strong className="rp-ftile-count">{t.count}</strong>
          {t.note && <small className="rp-ftile-note">{t.note}</small>}
        </button>
      ))}
    </div>
  );
}

/** The one line of tools above a list: search first, then one Filter menu, a sort or a view switch. */
export function Toolbar({ children, label = "Search and filter" }: { children: ReactNode; label?: string }) {
  return <div className="rp-toolbar" role="search" aria-label={label}>{children}</div>;
}

/**
 * The page's one notes line: every short notice above a list folded into a single quiet sentence ("Beta", "2 are
 * examples", "Numbers from your website only"), joined with a dot. Nothing to say draws nothing.
 */
export function NotesLine({ notes }: { notes: Array<ReactNode | false | null | undefined> }) {
  const shown = notes.filter((n): n is ReactNode => n !== false && n !== null && n !== undefined && n !== "");
  if (!shown.length) return null;
  return (
    <p className="rp-notes-line" role="note">
      {shown.map((n, i) => <span key={i}>{i > 0 && <span aria-hidden="true" className="rp-notes-dot"> · </span>}{n}</span>)}
    </p>
  );
}

/** The More menu beside a page's one main button: every rarer page action (export, import, print, settings) lives here. */
export function MoreMenu({ actions, label = "More actions" }: { actions: Array<MenuAction | false | null | undefined>; label?: string }) {
  const list = actions.filter(Boolean) as MenuAction[];
  if (!list.length) return null;
  return <ActionMenu label={label} text="More" actions={list} />;
}

/** A small "Beta" tag that replaces the "This is in beta, tell us what you think" sentence above a page. */
export function BetaTag() {
  return <span className="rp-beta-tag" title="New, and still being finished. Tell us what you think from Help.">Beta</span>;
}
