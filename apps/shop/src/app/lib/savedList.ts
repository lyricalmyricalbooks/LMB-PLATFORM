import { tellAsReader } from "./stillThinking";

/**
 * The saved list of a subscriber we can name, so the shop can tell them when something on it gets cheaper
 * (functions/priceDrop.js). Same rules as stillThinking.ts: everyone else sends nothing. Sent once per change and visit.
 */
const SENT_KEY = "lm:saved-sent";

export async function tellSaved(ids: string[]): Promise<void> {
  const list = JSON.stringify(ids);
  try { if (sessionStorage.getItem(SENT_KEY) === list) return; } catch { return; }
  if (await tellAsReader({ action: "noteSaved", ids }, "lm:saved-off")) {
    try { sessionStorage.setItem(SENT_KEY, list); } catch { /* storage blocked */ }
  }
}
