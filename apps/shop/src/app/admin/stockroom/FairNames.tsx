// Under "Where you're selling": the last few places, to tap instead of type.
import { useMemo } from "react";
import { Chips } from "../riso/popup";
import { recentFairs } from "./recentFairs";

export function FairNames({ value, onPick }: { value: string; onPick: (name: string) => void }) {
  const names = useMemo(recentFairs, []);
  if (!names.length) return null;
  return <div style={{ marginTop: 16 }}><Chips label="Lately" options={names.map((n) => ({ value: n, label: n }))} value={names.includes(value) ? value : null} onChange={onPick} /></div>;
}
