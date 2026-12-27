// The new way to start a shop (Julian's approved design "Starting a shop", 27 December 2026), as this shop has it: the
// control room's switches (control-room/features.js, "Starting a shop") all start off, and a shop without them keeps the
// setup it has today. SetupStart reads them once; the pages it opens read them here.
import { createContext, useContext } from "react";
import type { NewFeatureId } from "../../../shared/featureSwitches";

export type StartWay = {
  /** The new Home and the short pages. */
  on: boolean;
  /** A website that fits goes on by itself. */
  site: boolean;
  /** A drawing can stand in for a first product's photo. */
  drawings: boolean;
  /** Home leads with the first week once the shop is open. */
  week: boolean;
  /** Colophon emails the owner when their cards start working. */
  mail: boolean;
};

export const TODAY: StartWay = Object.freeze({ on: false, site: false, drawings: false, week: false, mail: false });

/** Null while the switches are being read. */
export function startWay(ids: readonly NewFeatureId[] | null): StartWay | null {
  if (!ids) return null;
  const has = (id: NewFeatureId) => ids.includes("newstart") && ids.includes(id);
  return { on: has("newstart"), site: has("startsite"), drawings: has("drawings"), week: has("firstweek"), mail: has("cardsmail") };
}

export const StartWayContext = createContext<StartWay>(TODAY);
export const useStartWay = () => useContext(StartWayContext);
