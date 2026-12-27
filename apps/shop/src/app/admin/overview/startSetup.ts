// What a new shop gets without being asked (27 December 2026): a website that fits, and the delivery prices, policies and
// return days Colophon starts every shop with, put on the first time its Home opens. Until then "Open your shop?" filled
// the last three in at the end; doing it here makes "Already set up for you" true from the first day. Nothing the owner
// has written or chosen is ever changed, and a shop is private while this happens.
import { providerName, shopProfile } from "../../../lib/shopProfile";
import { adminApi } from "../api";
import type { FirstWeekDoc, WelcomeDone } from "../firstWeek";
import type { StarterChoice } from "../lookGallery";
import { pressDetailsFrom, policiesToFill } from "../pressDetails";
import { currentSells } from "../sells";
import { leadSideOf, servicesOnly, shopKindOf } from "../servicesSetup";
import { chosenDesign, chosenLook, type SetupHandover } from "../setupHandover";
import { shippingStarterFor, starterProfile } from "../shippingStage";
import { starterFacts, starterPolicy, withStarter } from "../starterPolicies";
import type { PolicyKey } from "../../features/site/policyPages";
import { shopGroups, sellsGroups } from "../../../shared/productTypes";
import { coloursOf, startersForKind, starterTheme } from "../websiteChoice";
import { starterForOffer } from "./stageStarters";

export const RETURN_DAYS = 30, FREE_OVER = 75;
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** The website to put on: the one saved at sign-up, else the starter made for what they sell; null when none is offered (pure). */
export function fittingWebsite(doc: FirstWeekDoc, handover: SetupHandover | null, starters?: StarterChoice): { theme: string; style?: string } | null {
  const kind = shopKindOf(doc), lead = leadSideOf(doc as any), sells = currentSells(doc) || "";
  const offered = startersForKind(kind, starters), saved = chosenLook(handover);
  const id = saved && starterTheme(saved.theme, null) ? saved.theme
    : starterForOffer({ kind, lead, does: kind === "products" ? "" : sells, books: sells === "books", groups: doc.productGroups?.length ? shopGroups(doc.productGroups) : sellsGroups(sells) } as any, starters).id ?? offered[0];
  if (!id) return null;
  const colours = coloursOf(id, starters), style = colours.find((c) => c.id === (saved?.theme === id ? saved?.style : null))?.id ?? colours[0]?.id;
  return style ? { theme: id, style } : { theme: id };
}

/**
 * Whether the shop's design is still as it was made, so a website can go on by itself. "put": nothing has been saved to its
 * draft. "publish": the draft holds this website from a try that stopped before it went live, with nothing saved since, so it
 * only has to be published. Null once anything else has been saved: that draft is somebody's work.
 */
export async function designState(settings: any, theme: string): Promise<"put" | "publish" | null> {
  const { draft, rev } = await (await import("../themeStore")).openWorkspace(settings), on = draft?.themeBase?.id;
  return !on && rev <= 1 ? "put" : on === theme && rev <= 2 ? "publish" : null;
}

/** Puts it on: into Studio's draft, then live. Answers what to record. */
export async function putWebsiteOn(want: { theme: string; style?: string }, doc: FirstWeekDoc, settings: any, drafted = false): Promise<WelcomeDone & { firstRun: true }> {
  const kind = shopKindOf(doc), theme = starterTheme(want.theme, want.style ?? null);
  const look = await import("../chooseLook");
  if (!drafted) await look.applyChosenLook(theme, settings, doc.publishes, { kind, lead: kind === "both" ? leadSideOf(doc as any) : undefined });
  await look.followEmailTheme(want.theme);
  await (await import("./publishWebsite")).publishWebsite(settings);
  return { ...want, at: new Date().toISOString(), firstRun: true };
}

/** Return days, the policies' wording and delivery prices, each only where the shop has none. */
export async function fillInTheRest(doc: FirstWeekDoc, settings: any, shippingProfiles: any[] | null | undefined, email?: string | null): Promise<void> {
  const services = servicesOnly(doc), sells = currentSells(doc);
  const known = pressDetailsFrom(settings, { name: shopProfile.name, country: doc.country, email });
  const empty = policiesToFill(services).filter((k) => !String(settings?.policies?.[k] || "").trim());
  if (empty.length) {
    const days = Math.floor(Number(settings?.design?.copy?.seoReturnDays)) || 0, setDays = empty.includes("returns") && !days;
    const facts = factsFor(setDays ? withReturnDays(settings) : settings, known, sells), policies = { ...(settings?.policies || {}) };
    for (const k of empty) policies[k] = withStarter(policies[k], k, facts);
    await adminApi.updateSettings({ policies });
    if (setDays) await adminApi.setReturnDays(RETURN_DAYS);
  }
  if (!services && !shippingProfiles?.length && !((await adminApi.getShippingProfiles()) || []).length) {
    const profile = starterProfile(shippingStarterFor(known.country), newId, sells, { freeOver: FREE_OVER });
    if (profile) await adminApi.createShippingProfile(profile);
  }
}

const withReturnDays = (settings: any) => ({ ...settings, design: { ...(settings?.design || {}), copy: { ...(settings?.design?.copy || {}), seoReturnDays: String(RETURN_DAYS) } } });
const factsFor = (settings: any, known: ReturnType<typeof pressDetailsFrom>, sells: string | null | undefined) =>
  starterFacts({ ...settings, info: { ...(settings?.info || {}), name: known.name, email: known.email }, location: { ...(settings?.location || {}), country: known.country } }, sells, providerName());

/**
 * The policies that still say word for word what `fillInTheRest` wrote, before the shop had an address (pure). Opening the
 * shop writes those again with the address in them, wherever it was typed (the window, or Settings before it). One the
 * owner changed, or that already has the address, is never in the list.
 */
export function untouchedPolicies(settings: any, doc: FirstWeekDoc, known: { name?: string | null; email?: string | null }): PolicyKey[] {
  const sells = currentSells(doc), before = { ...settings, location: {} };
  const facts = factsFor(before, pressDetailsFrom(before, { ...known, country: doc.country || settings?.location?.country }), sells);
  return policiesToFill(servicesOnly(doc)).filter((k) => { const says = String(settings?.policies?.[k] || "").trim(); return !!says && says === starterPolicy(k, facts).trim(); });
}

/** Whether a design made before the shop existed waits to be put on: that one goes on its own page, never over the top. */
export const designWaits = (handover: SetupHandover | null) => !!chosenDesign(handover);
