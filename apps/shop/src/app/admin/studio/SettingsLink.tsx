import { createContext, useContext } from "react";

/** Opens a page of the shop's Settings from the designer, once the draft is saved. Null before the shop exists (setup). */
export const OpenSettingsContext = createContext<((page: string) => void) | null>(null);

/** One button for what lives in Settings (accounts, email, policies), instead of a sentence telling the owner where to go. */
export function SettingsLink({ to, children }: { to: string; children: string }) {
  const open = useContext(OpenSettingsContext);
  return open ? <button type="button" className="studio-settings-link" data-settings-link={to} onClick={() => open(to)}>{children}</button> : null;
}
