import { createContext, useContext } from "react";
import type { Connection } from "../connections";
import { useShopWords } from "../shopWords";
import type { PickedField } from "./elementCatalog";
import { settingPage } from "./settingTopics";

/** Opens a page of the shop's Settings from the designer, once the draft is saved. Null before the shop exists (setup). */
export const OpenSettingsContext = createContext<((page: string) => void) | null>(null);

/** One button for what lives in Settings (accounts, email, policies), instead of a sentence telling the owner where to go. */
export function SettingsLink({ to, children }: { to: string; children: string }) {
  const open = useContext(OpenSettingsContext);
  return open ? <button type="button" className="studio-settings-link" data-settings-link={to} onClick={() => open(to)}>{children}</button> : null;
}

/** What the shop keeps outside the designer for these settings, and how to go there. Null before the shop exists. */
export const KeptInAdmin = createContext<{ find: (topics: (string | undefined)[]) => Connection | null; open: (place: string) => void } | null>(null);

/** At the foot of a page of settings: where the thing itself is kept ("Prices and delivery places are set in Shipping."). */
export function AdminLink({ fields }: { fields: PickedField[] }) {
  const kept = useContext(KeptInAdmin), w = useShopWords();
  const to = kept?.find(fields.map(x => settingPage(x.group.id, x.field.key)));
  return kept && to ? <div className="studio-kept-in" data-kept-in={to.place}>
    <p>{w(to.says)}</p>
    <button type="button" className="studio-settings-link" onClick={() => kept.open(to.place)}>{w(to.button)}</button>
  </div> : null;
}
