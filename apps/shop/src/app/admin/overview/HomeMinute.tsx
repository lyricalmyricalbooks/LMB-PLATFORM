// "When you have a minute" (Home redesign "The workbench", 24 December 2026): everything that can wait shares this one
// small tile, last on the page: moving in and Grow your shop (drawn into `slot` by SetupStart, which holds their lists),
// two-step sign-in, Google and Tidy up. A row opens what it names; nothing here is ever a card of its own on Home.
import { Globe, ListChecks, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useGoogleConnect } from "../googleConnect";
import { RowPic } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { useTwoStepDue } from "../TwoStepReminder";
import type { PlatformPlan } from "../platformPlan";
import { HomeRow, Tile } from "./HomeTiles";
import type { StoreHealthItem } from "./storeHealth";

/** The first two names, then how many more: "Enamel Pin, Sticker Pack and 3 more" (pure). */
export function namesLine(names: string[]): string {
  const shown = names.slice(0, 2).join(", ");
  return names.length > 2 ? `${shown} and ${names.length - 2} more` : shown;
}

/** The rows Home itself knows of. `google` false while something else comes first (a tour, a shop not open yet). */
export function useMinuteRows({ plan, google, tidy, onTidy }: {
  plan: PlatformPlan | null | undefined; google: boolean; tidy: StoreHealthItem[]; onTidy: () => void;
}): ReactNode[] {
  const two = useTwoStepDue({ plan });
  const link = useGoogleConnect(google);
  const status = google && link.mode === "platform" ? link.status : null;
  const rows: ReactNode[] = [];
  if (two.due) rows.push(<HomeRow key="two-step" data-two-step-reminder="" pic={<RowPic icon={ShieldCheck} tone="mint" />} title="Turn on two-step sign-in" note="Billing changes need it. Two minutes."
    onOpen={() => { window.location.hash = "#settings/security"; }} menu={{ label: "More for two-step sign-in", actions: [{ label: "Not now", onSelect: two.notNow }] }} />);
  // Google's own button and what it links are on Settings › Google; this only says it is there.
  if (status?.enabled && (!status.connected || status.needsReconnect)) rows.push(<HomeRow key="google" pic={<RowPic icon={Globe} tone="sky" />}
    title={status.needsReconnect ? "Sign in to Google again" : "Connect Google"} note={status.needsReconnect ? "Google stopped the link to your shop" : "Show up in search and see your visitors"}
    onOpen={() => { window.location.hash = "#settings/google"; }} />);
  if (tidy.length) rows.push(<HomeRow key="tidy" pic={<RowPic icon={ListChecks} tone="apricot" />} title={tidy.length === 1 ? tidy[0].label : `Tidy up ${tidy.length} small things`}
    note={tidy.length === 1 ? tidy[0].detail : namesLine(tidy.map((t) => t.label))} onOpen={onTidy} />);
  return rows;
}

export function MinuteTile({ slot, rows, art }: { slot: (el: HTMLElement | null) => void; rows: ReactNode[]; /** One row alone leaves room for a drawing. */ art?: boolean }) {
  return (
    <Tile title="When you have a minute" className="rp-hminute">
      <ul className="rp-hrows" ref={slot} aria-label="Setting up" />
      {rows.length > 0 && <ul className="rp-hrows" aria-label="Small things">{rows}</ul>}
      {art && <TileArt name="chair" />}
    </Tile>
  );
}
