// "Not sure which?" on an app's page before it's connected: the apps that do the same job, each with who it suits.
import { StatusBadge } from "../riso/components";
import { sameJob, type AppEntry } from "./catalog";
import { isConnected, type AppStates } from "./states";
import { AppLogo, StateBadge } from "./AppBits";

export function WhichOne({ entry, states, onOpen }: { entry: AppEntry; states: AppStates; onOpen: (id: string) => void }) {
  const others = sameJob(entry).filter((a) => states[a.id] && states[a.id]!.status !== "soon");
  if (!others.length || !entry.best) return null;
  return (
    <section className="ap-tile-card ap-which" aria-label="Not sure which?">
      <h2>Not sure which?</h2>
      <ul>
        <li><div className="ap-which-row"><AppLogo look={entry.look} size={36} /><span><b>{entry.name}</b><span className="ap-line">{entry.best}</span></span><StatusBadge tone="neutral" glyph={false}>This one</StatusBadge></div></li>
        {others.map((a) => (
          <li key={a.id}>
            <button type="button" className="ap-which-row" onClick={() => onOpen(a.id)}>
              <AppLogo look={a.look} size={36} /><span><b>{a.name}</b><span className="ap-line">{a.best}</span></span>
              {isConnected(states[a.id]) && <StateBadge state={states[a.id]} />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
