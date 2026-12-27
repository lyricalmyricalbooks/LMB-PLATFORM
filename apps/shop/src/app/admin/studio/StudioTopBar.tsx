// The designer's one bar on a computer (page fills the screen, 23 December 2026): where you are on the left, what you can
// do in the middle, and everything about the draft on the right. On a phone (`compact`) what you can do sits at the bottom,
// under the thumb, and the rest that a computer has room for is under Studio actions.
import type { ReactNode } from "react";
import { ArrowLeft, Eye, LayoutList, Palette, Plus, Redo2, Search, Smartphone, Undo2 } from "lucide-react";
import { HelperLogo } from "../helper/HelperLogo";
import { ActionMenu, type MenuAction } from "../riso/components";

export function StudioTopBar(p: {
  compact?: boolean;
  exitLabel: string; onExit: () => void; picker: ReactNode;
  /** Which of the three is open now. */
  open: "parts" | "add" | "look" | null; onParts: () => void; onAdd: () => void; onLook: () => void;
  /** Finds any setting, word, page or tool by name. */
  onFind: () => void;
  status: ReactNode; undo?: string | null; redo?: string | null; onUndo: () => void; onRedo: () => void;
  onShopper: () => void; phone: boolean; onPhone: () => void;
  helper?: { open: boolean; onToggle: () => void } | null; actions: MenuAction[]; publish: ReactNode;
}) {
  const nav = [["parts", "Parts", LayoutList, p.onParts, "Everything on this page, top to bottom"], ["add", "Add", Plus, p.onAdd, "Put something new on this page"],
    ["look", "Look", Palette, p.onLook, "Colours, fonts and buttons on every page"]] as const;
  return <header className="studio-topbar studio-topbar-wide" data-compact={p.compact || undefined}>
    <div className="studio-topbar-side">
      <button type="button" className="studio-bar-button" onClick={p.onExit} aria-label={p.exitLabel}><ArrowLeft size={17} aria-hidden="true" /> <span>{p.exitLabel}</span></button>
      {p.picker}
    </div>
    <nav className="studio-topbar-nav" aria-label="Change this page" data-studio-nav>
      {nav.map(([id, label, Icon, onClick, hint]) => <button key={id} type="button" className="studio-bar-button" aria-label={label} aria-pressed={p.open === id} title={hint} onClick={onClick}>
        <Icon size={18} aria-hidden="true" /> <span>{label}</span>
      </button>)}
      <button type="button" className="studio-bar-button" data-studio-find aria-label="Find" title="Find any setting, word, page or tool (Ctrl+K)" onClick={p.onFind}><Search size={18} aria-hidden="true" /> <span>Find</span></button>
      {p.compact && p.helper && <button type="button" className="studio-bar-button" data-studio-ask-helper aria-pressed={p.helper.open} onClick={p.helper.onToggle} aria-label="Ask the Helper">
        <HelperLogo size={20} /> <span>Ask</span></button>}
    </nav>
    <div className="studio-topbar-side" data-end>
      {p.status}
      <button type="button" className="studio-bar-icon" disabled={!p.undo} onClick={p.onUndo} aria-label="Undo (Ctrl+Z)" title={p.undo ? `Undo: ${p.undo} (Ctrl+Z)` : "Nothing to undo"}><Undo2 size={18} aria-hidden="true" /></button>
      {!p.compact && <><button type="button" className="studio-bar-icon" disabled={!p.redo} onClick={p.onRedo} aria-label="Redo (Ctrl+Shift+Z)" title={p.redo ? `Redo: ${p.redo} (Ctrl+Shift+Z or Ctrl+Y)` : "Nothing to redo"}><Redo2 size={18} aria-hidden="true" /></button>
      <button type="button" className="studio-bar-icon" data-studio-mode-switch aria-label="See it as a shopper" title="See it as a shopper: links and buttons work" onClick={p.onShopper}><Eye size={18} aria-hidden="true" /></button>
      <button type="button" className="studio-bar-icon" aria-label="Phone preview" title={p.phone ? "Back to the computer size" : "See it on a phone"} aria-pressed={p.phone} onClick={p.onPhone}><Smartphone size={18} aria-hidden="true" /></button></>}
      {!p.compact && p.helper && <button type="button" className="studio-ask-helper" data-studio-ask-helper aria-pressed={p.helper.open} onClick={p.helper.onToggle}
        title="Say what you'd like to change and see it on the page"><HelperLogo size={20} /> <span>Ask the Helper</span></button>}
      <div className="studio-tools-menu"><ActionMenu label="Designer menu" actions={p.actions} /></div>
      {p.publish}
    </div>
  </header>;
}
