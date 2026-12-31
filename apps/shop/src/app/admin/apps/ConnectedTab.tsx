// The Connected tab: every app that's on, the ones that need the owner first, each with what it did last.
import { Blocks } from "lucide-react";
import { EmptyState, LoadingState, PrimaryButton, SecondaryButton, StatusBadge } from "../riso/components";
import type { InstalledApp } from "../appActivity";
import { CATALOG } from "./catalog";
import { isConnected, needsOwner, type AppStates } from "./states";
import { AppLogo, StateBadge, lookOf } from "./AppBits";

export function ConnectedTab({ states, others, checking, onOpen, onStore }: {
  states: AppStates; others: InstalledApp[]; checking: boolean; onOpen: (id: string) => void; onStore: () => void;
}) {
  const mine = CATALOG.filter((a) => isConnected(states[a.id])).sort((a, b) => Number(needsOwner(states[b.id])) - Number(needsOwner(states[a.id])));
  if (!mine.length && !others.length) {
    return checking ? <LoadingState label="Checking your apps…" /> : (
      <div className="ap-empty">
        <EmptyState icon={<Blocks size={22} aria-hidden />} title="No apps yet" description="Apps add email, postage and more to your shop."
          action={<PrimaryButton onClick={onStore}>Browse the app store</PrimaryButton>} />
      </div>
    );
  }
  const fix = mine.filter((a) => needsOwner(states[a.id]));
  const looks = [...mine.map((a) => ({ id: a.id, look: a.look })), ...others.map((a) => ({ id: a.appId, look: lookOf(a) }))];
  const total = looks.length;
  return (<>
    <section className="ap-now" data-tone={fix.length ? "fix" : "ok"} aria-label="How your apps are doing">
      <div>
        <p className="ap-now-big">{fix.length ? (fix.length === 1 ? `${fix[0].name} needs you` : `${fix.length} apps need you`) : total === 1 ? "Your app is working" : `All ${total} apps are working`}</p>
        <p className="ap-line">{fix.length ? (total > fix.length ? `The other ${total - fix.length === 1 ? "one is" : `${total - fix.length} are`} working.` : "See what to do below.") : "Nothing for you to do."}</p>
      </div>
      <div className="ap-stack">{looks.slice(0, 5).map((a) => <AppLogo key={a.id} look={a.look} />)}</div>
    </section>
    <ul className="ap-list">
      {mine.map((a) => {
        const state = states[a.id]!;
        const fix = needsOwner(state);
        const Button = fix ? PrimaryButton : SecondaryButton;
        return (
          <li key={a.id} data-app={a.id}>
            <AppLogo look={a.look} />
            <div className="ap-row-main"><p className="ap-name">{a.name}</p><p className="ap-line">{state.words || a.line}</p></div>
            <StateBadge state={state} working="Working" />
            <Button size="sm" aria-label={`${fix ? "Fix" : "Manage"} ${a.name}`} onClick={() => onOpen(a.id)}>{fix ? (state.status === "resend" ? "See them" : "Fix it") : "Manage"}</Button>
          </li>
        );
      })}
      {others.map((a) => (
        <li key={a.appId} data-app={a.appId}>
          <AppLogo look={lookOf(a)} />
          <div className="ap-row-main"><p className="ap-name">{a.name}</p><p className="ap-line">{a.tagline}</p></div>
          {a.testing ? <StatusBadge tone="info" glyph={false}>Testing</StatusBadge> : <StatusBadge tone="success" glyph={false}>Working</StatusBadge>}
          <SecondaryButton size="sm" aria-label={`Manage ${a.name}`} onClick={() => onOpen(a.appId)}>Manage</SecondaryButton>
        </li>
      ))}
    </ul>
  </>);
}
