// Home's fundraiser tile (Donations & tips beta, G2): while a fundraiser runs, how far along it is, so the owner sees the
// goal fill without opening Donations. Only read when Donations & tips is on; nothing shows when none runs or the read fails.
import { useEffect, useState } from "react";
import { givingAdmin, type AdminFundraiser, type GivingList } from "../givingApi";
import { fundraiserLines } from "../givingView";
import { goalProgress } from "../../../shared/fundraiserRules";
import { useWaysOn } from "../waysApi";
import { moneyText } from "../eventsView";
import { Gift } from "lucide-react";
import { RowPic } from "../riso/board";
import { HomeRow, Tile, TileLink, type SmallTile } from "./HomeTiles";
import "../giving.css";

type Running = { f: AdminFundraiser; currency: string; today?: string };

/** The fundraiser running now, or null. */
export function useHomeFundraiser(): Running | null {
  const on = useWaysOn().includes("giving");
  const [found, setFound] = useState<Running | null>(null);
  useEffect(() => {
    if (!on) { setFound(null); return; }
    let live = true;
    givingAdmin<GivingList>("list").then((list) => {
      const f = (list.fundraisers || []).find((x) => x.state === "live");
      if (live) setFound(f ? { f, currency: list.currency, today: list.today } : null);
    }).catch(() => { if (live) setFound(null); });
    return () => { live = false; };
  }, [on]);
  return found;
}

export function fundraiserTile({ f, currency, today }: Running, onOpen: () => void): SmallTile {
  const money = (minor: number) => moneyText(minor, currency);
  const { bar } = goalProgress(f.raisedMinor, f.goalMinor);
  const lines = fundraiserLines(f, money, today);
  const raised = `${money(f.raisedMinor)} raised of ${money(f.goalMinor)}`;
  return {
    id: "fund",
    node: (
      <Tile tone="lilac" className="rp-hfund" title="Fundraiser" aside={<TileLink onClick={onOpen}>Open donations</TileLink>}>
        <strong className="rp-hfund-title">{f.title}</strong>
        <p className="rp-hline"><b>{money(f.raisedMinor)}</b> raised of {money(f.goalMinor)}</p>
        <div className="gvg-bar" role="progressbar" aria-label="Toward the goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={bar}><span style={{ width: `${bar}%` }} /></div>
        <p className="rp-hline">{[lines.percent, f.supporters === 1 ? "1 supporter" : `${f.supporters} supporters`, lines.when].filter(Boolean).join(", ")}</p>
      </Tile>
    ),
    lines: [<HomeRow key="fund" pic={<RowPic icon={Gift} tone="lilac" />} title={f.title} note={raised} onOpen={onOpen} />],
  };
}
