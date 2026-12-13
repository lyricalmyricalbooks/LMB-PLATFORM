import { useEffect, useState } from "react";
import { ADMIN_SHORTCUTS, matchShortcut, SHORTCUT_TABS } from "./globalShortcuts";
import { Dialog, SecondaryButton } from "./riso/components";

type Props = {
  pages: string[];
  onNavigate: (tab: string) => void;
  appearance: "light" | "dark";
};

export function AdminShortcuts({ pages, onNavigate, appearance }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let pending: string | null = null;
    let until = 0;
    const reset = () => { pending = null; };
    function handle(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat || open || document.querySelector('[aria-modal="true"], [role="menu"]')) {
        reset();
        return;
      }
      const now = performance.now();
      const match = matchShortcut({
        key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, altKey: event.altKey,
        shiftKey: event.shiftKey, target: event.target instanceof HTMLElement ? event.target : null,
        pendingChord: now < until ? pending : null,
      });
      pending = match.nextChord;
      until = now + 1200;
      if (!match.action || match.action === "open_search") return;
      const tab = SHORTCUT_TABS[match.action];
      if (tab && !pages.includes(tab)) return;
      event.preventDefault();
      if (tab) onNavigate(tab);
      else setOpen(true);
    }
    window.addEventListener("keydown", handle);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", handle);
      window.removeEventListener("blur", reset);
    };
  }, [open, pages, onNavigate]);

  return <Dialog open={open} title="Keyboard shortcuts" appearance={appearance} onClose={() => setOpen(false)}
    footer={<SecondaryButton onClick={() => setOpen(false)}>Close</SecondaryButton>}>
    <p>Press the letter keys one after the other.</p>
    <dl>{ADMIN_SHORTCUTS.map(({ action, keys, label }) => {
      const tab = SHORTCUT_TABS[action];
      if (tab && !pages.includes(tab)) return null;
      return <div key={action} style={{ display: "flex", justifyContent: "space-between", gap: 16, paddingBlock: 6 }}>
        <dt>{label}</dt><dd><kbd>{keys}</kbd></dd>
      </div>;
    })}</dl>
  </Dialog>;
}
