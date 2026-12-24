/**
 * The tiles along the top of Settings › Shipping › Pickup & local delivery, Returns and Carrier & labels: where each one
 * stands, with its switch, before the fields. Built from the shared board (riso/board.tsx) like settingsBoards.tsx.
 */
import type { ReactNode } from "react";
import { Bike, Check, MessageCircle, PackageCheck, RotateCcw, Store } from "lucide-react";
import type { LocalFulfillmentConfig } from "../features/site/types";
import { Toggle } from "./riso/components";
import { Board, BoardTile, TileList, TileRow } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { StIcon } from "./settingsBoards";

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

export function ReturnsBoard({ on, windowDays, disabled, onToggle }: { on: boolean; windowDays: number; disabled: boolean; onToggle: (on: boolean) => void }) {
  return (
    <Board label="Returns at a glance" wide>
      <BoardTile title="Returns" media={<TileArt name="returns" />} tone={on ? "mint" : "sky"}>
        <p className="rp-btile-big" data-size="words">{on ? (windowDays > 0 ? `Open for ${days(windowDays)}` : "Returns are on") : "Returns are off"}</p>
        <p className="rp-btile-line">{on ? "Shoppers ask from their order page. Nothing is refunded until you do it." : "Shoppers can only ask to cancel, before an order ships."}</p>
        <div className="rp-btile-foot"><Toggle label="Take returns" checked={on} onChange={onToggle} disabled={disabled} /></div>
      </BoardTile>
      <BoardTile title="How a return goes">
        <TileList label="How a return goes">
          <TileRow media={<StIcon tone="lilac"><MessageCircle size={15} /></StIcon>} name="They ask" note="In Orders, under Needs me" />
          <TileRow media={<StIcon tone="sky"><PackageCheck size={15} /></StIcon>} name="You approve" note="And check what came back" />
          <TileRow media={<StIcon tone="mint"><RotateCcw size={15} /></StIcon>} name="Refund or swap" note="When you're ready" />
        </TileList>
      </BoardTile>
    </Board>
  );
}

/** What shoppers nearby can pick today: only places and areas that are switched on, and only while the whole page is on. */
export function localChoices(config: LocalFulfillmentConfig) {
  const names = (list: Array<{ enabled?: boolean; name?: string }>, blank: string) => (config.enabled ? list.filter((r) => r.enabled).map((r) => r.name?.trim() || blank) : []);
  return { pickups: names(config.pickupLocations, "Pickup"), zones: names(config.deliveryZones, "Delivery") };
}

const listed = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(" and "));

export function LocalBoard({ config, pickupLabel, pickupHint, waiting = false, onPickup, onOffer }: {
  config: LocalFulfillmentConfig; pickupLabel: string; pickupHint: string; /** Switched on here but not saved yet, so not at checkout. */ waiting?: boolean; onPickup: (on: boolean) => void; onOffer: (on: boolean) => void;
}) {
  const { pickups, zones } = localChoices(config);
  const on = pickups.length > 0;
  return (
    <Board label="Pickup and local delivery at a glance" wide>
      <BoardTile title="Local pickup" media={<TileArt name="store" />} tone={on && !waiting ? "mint" : "sky"}>
        <p className="rp-btile-big" data-size="words">{on && waiting ? "Pickup is almost on" : on ? "Pickup is on" : "Pickup is off"}</p>
        <p className="rp-btile-line">{pickupHint}</p>
        <div className="rp-btile-foot"><Toggle label={pickupLabel} checked={on} onChange={onPickup} /></div>
      </BoardTile>
      <BoardTile title="At checkout" chart="lilac" phone>
        <TileList label="At checkout">
          <TileRow media={<StIcon tone={on ? "mint" : undefined}><Store size={15} /></StIcon>} name={on ? listed(pickups) : "No pickup"} note={on ? "Pickup" : undefined} />
          <TileRow media={<StIcon tone={zones.length ? "mint" : undefined}><Bike size={15} /></StIcon>} name={zones.length ? listed(zones) : "No local delivery"} note={zones.length ? "Local delivery" : undefined} />
        </TileList>
        <div className="rp-btile-foot"><Toggle label="Offer pickup and local delivery" checked={config.enabled} onChange={onOffer} /></div>
      </BoardTile>
    </Board>
  );
}

/** Live prices and labels through the shop's own Shippo account. `foot` holds the one button. */
export function CarrierBoard({ connected, soon, foot }: { connected: boolean; soon: boolean; foot?: ReactNode }) {
  return (
    <Board label="Carrier and labels at a glance" wide>
      <BoardTile title="Live rates and labels" media={<TileArt name="truck" />} tone={connected ? "mint" : "sky"}>
        <p className="rp-btile-big" data-size="words">{connected ? "Shippo is connected" : soon ? "Opens soon" : "Show carriers' real prices at checkout"}</p>
        <p className="rp-btile-line">{connected ? "Postage is paid to Shippo, at its carrier discounts." : soon ? "Until then, shoppers pay the prices in your profiles." : "Connect your own free Shippo account. Until then, shoppers pay the prices in your profiles."}</p>
        {foot ? <div className="rp-btile-foot">{foot}</div> : null}
      </BoardTile>
      <BoardTile title="What it adds">
        <TileList label="What it adds">
          {["Live prices at checkout", "Labels to print here", "Tracking numbers"].map((name) => <TileRow key={name} media={<StIcon tone={connected ? "mint" : undefined}><Check size={15} /></StIcon>} name={name} />)}
        </TileList>
      </BoardTile>
    </Board>
  );
}
