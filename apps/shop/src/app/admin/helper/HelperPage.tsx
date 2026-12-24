import { useEffect, useState } from "react";
import { useShopWords } from "../shopWords";
import { noteShopHelper, shopActionsApi, shopHelperApi, type ShopHelperStatus } from "../shopHelper";
import { HelperChat, useFreshChat, useSkills, type Skill } from "./HelperChat";
import type { ProductCard } from "./chat";
import type { HelperHelp } from "./HelpAnswer";
import { Activity } from "./activity";
import { WhoCanSayYes } from "./approvals";
import { UseYourOwnAi } from "./ownAi";
import { Dialog, PageActions, Toggle } from "../riso/components";
import { ShopHelperCard } from "../ShopHelperCard";
import { Remembered } from "./rules";
import { WhileAway } from "./routines";
import { HelperOff } from "./HelperOff";

const amount = (cents: number, currency: string) => new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);

/** The Helper tab: the chat, with what it can do, activity and this month's cost beside it. */
export function HelperPage({ help, onOpenDraft, onOpenTab }: { help?: HelperHelp; onOpenDraft: (card: ProductCard) => void; onOpenTab: (tab: string) => void }) {
  const w = useShopWords();
  const all = useSkills();
  // The empty chat shows the big four itself, so the list beside it holds the rest.
  const fresh = useFreshChat();
  const skills = fresh ? all.filter((s) => !s.lead) : all;
  const [activity, setActivity] = useState(false);
  const [settings, setSettings] = useState(false);
  const [remembered, setRemembered] = useState(false);
  const [away, setAway] = useState(false);
  const [start, setStart] = useState<{ skill: Skill; at: number }>();
  const [status, setStatus] = useState<ShopHelperStatus | null>(null);
  // Read when the tab opens, and again after the settings are closed. The cost box is left out if this can't be read.
  useEffect(() => {
    if (settings) return;
    let current = true;
    shopHelperApi.call().then((s) => { if (current) { setStatus(s); noteShopHelper(s); } }, () => {});
    return () => { current = false; };
  }, [settings]);
  // How many changes wait for a yes: read when the tab opens and again after Activity is closed.
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (activity) return;
    let current = true;
    shopActionsApi.call({ op: "waiting" }).then((r) => { if (current) setWaiting(r.waiting || 0); }, () => {});
    return () => { current = false; };
  }, [activity]);
  const count = waiting > 0 && <span className="ha-count">{waiting}<span className="rp-sr-only"> waiting for a yes</span></span>;
  // The owner's switch, on the page itself. The server keeps it (services/helper): off, no question reaches an AI.
  const [switching, setSwitching] = useState(false);
  const [problem, setProblem] = useState("");
  const turn = async (on: boolean) => {
    setSwitching(true); setProblem("");
    try {
      const next = await shopHelperApi.call({ op: "set", on });
      setStatus((was) => ({ ...next, history: next.history ?? was?.history })); noteShopHelper(next);
    } catch (failure) { setProblem(failure instanceof Error ? failure.message : "That didn't save. Try again in a minute."); }
    finally { setSwitching(false); }
  };
  const said = problem && <p role="alert" className="hp-error hp-switch-error">{problem}</p>;
  if (status?.offForAll || (status?.available && !status.on)) return (
    <>
      <HelperOff status={status} busy={switching} onTurnOn={() => void turn(true)} onActivity={() => setActivity(true)}>{said}</HelperOff>
      <Activity open={activity} onClose={() => setActivity(false)} />
    </>
  );
  // Waiting on a bill or a paused shop: the card says which.
  if (status?.available && status.stopped) return <div className="hp-off"><ShopHelperCard onChange={setStatus} /></div>;
  return (
    <>
    {status?.available && <PageActions><Toggle label="Helper on" checked disabled={switching} onChange={(on) => void turn(on)} /></PageActions>}
    {said}
    <div className="hp-page">
      <div className="hp-phone-links">
        <button type="button" className="rp-link" onClick={() => setActivity(true)}>Activity{count}</button>
        <button type="button" className="rp-link" onClick={() => setRemembered(true)}>Memory</button>
        <button type="button" className="rp-link" onClick={() => setAway(true)}>While away</button>
        <button type="button" className="rp-link" onClick={() => setSettings(true)}>Settings</button>
      </div>
      <section className="hp-panel" aria-label="Chat with the helper"><HelperChat start={start} help={help} onOpenDraft={onOpenDraft} onOpenTab={onOpenTab} /></section>
      <aside className="hp-side" aria-label="Things the helper can do">
        <h2>{fresh ? "More I can do" : "Things I can do"}</h2>
        <ul className="hp-skills">
          {skills.map((s) => <li key={s.label}><button type="button" onClick={() => setStart({ skill: s, at: Date.now() })}><span data-tone={s.tone}><s.icon size={18} aria-hidden /></span>{w(s.label)}</button></li>)}
        </ul>
        <button type="button" className="rp-link hp-past" onClick={() => setActivity(true)}>Activity{count}</button>
        <button type="button" className="rp-link hp-past" onClick={() => setRemembered(true)}>What I remember</button>
        <button type="button" className="rp-link hp-past" onClick={() => setAway(true)}>While you’re away</button>
        {status && status.limitCents > 0 && (
          <button type="button" className="hp-limit" onClick={() => setSettings(true)}>
            <strong>{amount(status.usedCents, status.currency)} of {amount(status.limitCents, status.currency)}</strong>
            <span>used this month</span>
            <progress value={status.usedCents} max={status.limitCents} aria-label="Helper use this month" />
            <em>Change the limit, see spending</em>
          </button>
        )}
      </aside>
      <Activity open={activity} onClose={() => setActivity(false)} />
      <Dialog open={settings} onClose={() => setSettings(false)} title="Helper settings"><div className="ha-card"><ShopHelperCard noSwitch /></div><WhoCanSayYes /><UseYourOwnAi /></Dialog>
      <Remembered open={remembered} onClose={() => setRemembered(false)} />
      <WhileAway open={away} onClose={() => setAway(false)} />
    </div>
    </>
  );
}
