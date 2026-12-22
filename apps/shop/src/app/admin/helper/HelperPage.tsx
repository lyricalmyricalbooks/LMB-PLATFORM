import { useState } from "react";
import { PastChanges } from "../overview/AskHelper";
import { HelperChat, SKILLS } from "./HelperChat";
import { say } from "./chat";

/** The Helper tab: the chat, with the things it can do beside it. */
export function HelperPage() {
  const [past, setPast] = useState(false);
  return (
    <div className="hp-page">
      <section className="hp-panel" aria-label="Chat with the helper"><HelperChat /></section>
      <aside className="hp-side" aria-label="Things the helper can do">
        <h2>Things I can do</h2>
        <ul className="hp-skills">
          {SKILLS.map((s) => <li key={s.label}><button type="button" onClick={() => void say(s.ask)}><span><s.icon size={18} aria-hidden /></span>{s.label}</button></li>)}
        </ul>
        <button type="button" className="rp-home-link hp-past" onClick={() => setPast(true)}>Past changes</button>
        <div className="hp-limit">
          <strong>CA$1.42 of CA$5.00</strong>
          <span>used this month</span>
          <progress value={142} max={500} aria-label="Helper use this month" />
        </div>
      </aside>
      <PastChanges open={past} onClose={() => setPast(false)} />
    </div>
  );
}
