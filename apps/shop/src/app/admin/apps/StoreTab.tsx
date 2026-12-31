// The App store tab: one suggestion (and a tile for an app that needs the owner), a filter line, then every app as a card
// in its group. Tapping a card opens its page.
import { useMemo } from "react";
import { findPlaces, findPlacesLoosely } from "../searchEverywhere";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { EmptyState, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { Board } from "../riso/board";
import type { StoreApp } from "../appActivity";
import { CATALOG, GROUPS, SUGGEST_ORDER, appEntry, groupOfCategory, type AppEntry, type AppGroup, type AppLook } from "./catalog";
import { isConnected, needsOwner, type AppState, type AppStates } from "./states";
import { AppLogo, StateBadge, lookOf } from "./AppBits";

type Card = { id: string; name: string; line: string; group: AppGroup; look: AppLook; keywords: string[]; state?: AppState };

/** The one app to suggest: the first in our order this shop could connect and hasn't. */
export function suggestion(states: AppStates): AppEntry | null {
  const id = SUGGEST_ORDER.find((x) => states[x]?.status === "off");
  return (id && appEntry(id)) || null;
}

/** What the owner was looking at, kept while they open an app and come back. */
export type StoreView = { filter: AppGroup | "all"; find: string };
export const WHOLE_STORE: StoreView = { filter: "all", find: "" };

/** The apps that fit what was typed, by name or everyday words ("newsletter", "labels"), best first. */
export function findApps<T extends { name: string; keywords: readonly string[] }>(cards: readonly T[], typed: string): T[] {
  const places = cards.map((card) => ({ label: card.name, keywords: card.keywords, card }));
  const found = findPlaces(places, typed, places.length);
  return (found.length ? found : findPlacesLoosely(places, typed, places.length)).map((p) => p.card);
}
const keywordsOf = (...parts: string[]) => parts.flatMap((p) => [p, ...p.split(/[^\p{L}\p{N}]+/u)]).filter(Boolean);

export function StoreTab({ states, others, installedIds, photo, checking, view, onView, onOpen, onConnected }: {
  states: AppStates; others: StoreApp[]; installedIds: ReadonlySet<string>;
  /** A photo of one of the shop's own products, for the suggestion. */
  photo?: string;
  /** Still reading how the apps are doing: the top keeps its place. */
  checking: boolean; view: StoreView; onView: (view: StoreView) => void; onOpen: (id: string) => void; onConnected: () => void;
}) {
  const { filter, find } = view;
  const cards = useMemo<Card[]>(() => [
    ...CATALOG.filter((a) => states[a.id] && states[a.id]!.status !== "soon").map((a) => ({ id: a.id, name: a.name, line: a.line, group: a.group, look: a.look, keywords: [...a.words.split(" "), ...keywordsOf(a.line, a.kind)], state: states[a.id] })),
    ...others.map((a) => ({ id: a.appId, name: a.name, line: a.tagline, group: groupOfCategory(a.category), look: lookOf(a), keywords: keywordsOf(a.tagline, a.categoryName), state: installedIds.has(a.appId) ? { status: "working" as const } : undefined })),
  ], [states, others, installedIds]);
  const wanted = find.trim();
  // A search looks through every app, whichever kind was picked before.
  const shown = wanted ? findApps(cards, wanted) : cards.filter((c) => filter === "all" || c.group === filter);
  const later = CATALOG.filter((a) => states[a.id]?.status === "soon");
  const soon = wanted ? findApps(later.map((a) => ({ ...a, keywords: [...a.words.split(" "), ...keywordsOf(a.line, a.kind)] })), wanted) : later;
  const plain = filter === "all" && !wanted;

  const fix = CATALOG.filter((a) => needsOwner(states[a.id]));
  const working = CATALOG.filter((a) => states[a.id]?.status === "working");
  const pick = checking ? null : suggestion(states);

  const cardOf = (c: Card) => (
    <li key={c.id}>
      <button type="button" className="ap-card" data-app={c.id} onClick={() => onOpen(c.id)}>
        <AppLogo look={c.look} />
        <span className="ap-name">{c.name}</span>
        <span className="ap-line">{c.line}</span>
        {isConnected(c.state) && <span className="ap-card-state"><StateBadge state={c.state} /></span>}
      </button>
    </li>
  );

  return (
    <div className="ap-store">
      {plain && checking && !fix.length && <div className="ap-hero ap-hero-wait" aria-hidden="true" />}
      {plain && (pick || fix.length > 0) && (
        <Board label="At a glance">
          {pick && (
            <section className="ap-hero" aria-label="Suggested app">
              <div className="ap-hero-words">
                <h2>A good next app for you</h2>
                <p className="ap-hero-pitch">{pick.pitch}</p>
                <p className="ap-hero-more">{pick.line}.</p>
                <PrimaryButton onClick={() => onOpen(pick.id)}>See {pick.name}</PrimaryButton>
              </div>
              <div className="ap-hero-art" aria-hidden="true">
                {photo ? <img src={photo} alt="" loading="lazy" /> : <span className="ap-hero-blank"><ShoppingBag size={34} /></span>}
                <ArrowRight size={26} />
                <AppLogo look={pick.look} size={84} />
              </div>
            </section>
          )}
          {fix.length > 0 ? (
            <section className="ap-side" data-tone="fix" data-phone="" aria-label="Needs you">
              <h2>{fix.length === 1 ? "One app needs you" : `${fix.length} apps need you`}</h2>
              <AppLogo look={fix[0].look} />
              <div><p className="ap-name">{fix[0].name}</p><p className="ap-line">{states[fix[0].id]?.words}</p></div>
              <SecondaryButton onClick={() => (fix.length === 1 ? onOpen(fix[0].id) : onConnected())}>{fix.length === 1 ? (states[fix[0].id]?.status === "resend" ? "Send again" : "Fix it") : "See them"}</SecondaryButton>
            </section>
          ) : working.length > 0 && (
            <section className="ap-side" data-tone="ok" aria-label="Working for you">
              <h2>Working for you</h2>
              <div className="ap-stack">{working.slice(0, 5).map((a) => <AppLogo key={a.id} look={a.look} />)}</div>
              <p className="ap-line">{working.length === 1 ? `${working[0].name} is running fine.` : "All running fine."}</p>
              <SecondaryButton onClick={onConnected}>See connected</SecondaryButton>
            </section>
          )}
        </Board>
      )}

      <div className="ap-tools">
        <div className="ap-filters" role="group" aria-label="Show" data-on={(filter !== "all" && !wanted) || undefined}>
          {[{ id: "all" as const, filter: "All" }, ...GROUPS.filter((g) => cards.some((c) => c.group === g.id))].map((g) => (
            <button key={g.id} type="button" className="ap-filter" aria-pressed={wanted ? g.id === "all" : filter === g.id} onClick={() => onView({ filter: g.id, find: "" })}>{g.filter}</button>
          ))}
        </div>
        <SearchField label="Find an app" placeholder="Find an app" value={find} onChange={(e) => onView({ filter, find: e.target.value })} />
      </div>

      {shown.length === 0 && soon.length === 0 && (
        <EmptyState inline title={`No app for “${wanted}” yet`} description="If the app gives you a web address, your orders can still go there."
          action={states.anyapp ? <SecondaryButton onClick={() => onOpen("anyapp")}>Connect it by its address</SecondaryButton> : undefined} />
      )}
      {wanted && shown.length > 0 && (
        <section className="ap-group" aria-label="Found"><p className="rp-sr-only" role="status">{shown.length === 1 ? "1 app" : `${shown.length} apps`}</p><ul className="ap-grid">{shown.map(cardOf)}</ul></section>
      )}
      {!wanted && GROUPS.map((g) => {
        const mine = shown.filter((c) => c.group === g.id);
        return mine.length > 0 && (
          <section key={g.id} className="ap-group" aria-label={g.title}>
            <h2>{g.title}</h2>
            <ul className="ap-grid" data-four={mine.length === 4 || undefined}>{mine.map(cardOf)}</ul>
          </section>
        );
      })}

      {(filter === "all" || wanted) && soon.length > 0 && (
        <section className="ap-soon" aria-label="Opening soon">
          <div><h2>Opening soon</h2><p className="ap-line">Not ready to connect yet</p></div>
          <ul>{soon.map((a) => <li key={a.name}><AppLogo look={a.look} size={32} />{a.name}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
