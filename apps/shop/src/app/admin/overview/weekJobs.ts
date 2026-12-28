// The first week after a shop opens (27 December 2026): four small jobs, one at a time, each done or skipped with a press
// or by itself when the shop can tell. After them, or after two weeks, Home is the everyday page. Pure.
import { googleConnected, shopIsOpen, type FirstWeekDoc, type FirstWeekFacts } from "../firstWeek";
import type { TileArtName } from "../riso/tileArt";
import { bookable, servicesOnly } from "../servicesSetup";
import { ownProducts } from "./setupCards";

export type WeekJobId = "tell" | "bio" | "google" | "more";
export type WeekJob = { id: WeekJobId; title: string; why: string; press: string; art: TileArtName; state: "todo" | "done" | "skipped" };

/** How long Home leads with it, from the day the shop opened. */
export const WEEK_DAYS = 14;
export const weekKey = (id: WeekJobId) => (id === "tell" ? "tell" : `week-${id}`);
export const weekSkipKey = (id: WeekJobId) => `skip-week-${id}`;

export function weekJobs(doc: FirstWeekDoc, facts: Pick<FirstWeekFacts, "books" | "settings" | "bookings">, linkPage: string): WeekJob[] {
  const services = servicesOnly(doc);
  const more = services ? bookable(facts.bookings).length >= 3 : ownProducts(facts.books).filter((b) => (b.status || "published") === "published").length >= 4;
  const job = (id: WeekJobId, words: Omit<WeekJob, "id" | "state">, itself = false): WeekJob =>
    ({ id, ...words, state: itself || doc.done?.[weekKey(id)] ? "done" : doc.done?.[weekSkipKey(id)] ? "skipped" : "todo" });
  return [
    job("tell", { title: "Send your link to five people you know", why: "A first visitor who knows you will tell you what's missing.", press: "I've sent it", art: "chat" }),
    job("bio", { title: "Put your link where people follow you", why: `Your link page has one address for everything: ${linkPage}.`, press: "It's in my profile", art: "link" }),
    job("google", { title: "Show up on Google", why: "One sign-in, and people can find you when they search.", press: "Connect Google", art: "globe" }, googleConnected(facts.settings)),
    job("more", { title: services ? "Add two more services" : "Add three more products", why: "Shops with a few more things to look at sell more.", press: services ? "Add a service" : "Add a product", art: "star" }, more),
  ];
}

/** Home leads with it: the shop opened from its setup less than two weeks ago and something is left. */
export function weekShows(doc: FirstWeekDoc | null, settings: any, jobs: WeekJob[], now = Date.now()): boolean {
  const opened = Date.parse(doc?.finalCheck?.opened ? doc.finalCheck.at : "");
  return Number.isFinite(opened) && now - opened < WEEK_DAYS * 86_400_000 && shopIsOpen(settings) && jobs.some((j) => j.state === "todo");
}

/** The message to send, ready to paste. */
export const weekMessage = (name: string, address: string) => `${name || "My shop"} is open! Have a look and tell me what you think: ${address}`;
