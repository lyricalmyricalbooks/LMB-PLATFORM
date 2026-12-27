import { useEffect, useState } from "react";
import { copyText } from "../clipboard";
import { ownAiApi, shopActionsApi, type OwnAis } from "../shopHelper";
import "./activity.css";

// Helper settings › Use your own AI (services/helper/ownAi.js): the address to paste into Claude or ChatGPT, and what is
// connected now. The owner's choice, so nobody else sees it. What it prepares waits under Activity.

const day = (at: string) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const TOOL_WORDS: Record<string, string> = {
  "helper.context": "Looked at shop overview",
  "helper.propose": "Prepared a change",
  "helper.propose_job": "Prepared a multi-step job",
  "helper.propose_rule": "Prepared a rule",
  "helper.lookup": "Looked up figures",
  "helper.list_activity": "Checked activity",
  "helper.undo": "Prepared an undo",
};
const toolLabel = (name?: string) => (name ? TOOL_WORDS[name] || "Used shop helper" : "");

export function UseYourOwnAi() {
  const [own, setOwn] = useState<OwnAis | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState("");
  useEffect(() => {
    let current = true;
    // Only the owner is offered it; a failed read leaves the settings above standing on their own.
    shopActionsApi.call({ op: "approvals" }).then((r) => (r.owner ? ownAiApi.call({ op: "links" }) : null)).then((r) => { if (current && r?.address) setOwn(r); }, () => {});
    return () => { current = false; };
  }, []);
  if (!own) return null;
  const disconnect = async (id: string) => {
    setBusy(id); setError("");
    try { setOwn(await ownAiApi.call({ op: "unlink", id })); setAsking(""); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Try again in a minute."); }
    setBusy("");
  };
  const how = (
    <div className="ha-own-how">
      <div className="ha-own-address">
        <input className="rp-input" readOnly value={own.address} aria-label="Your shop's address for an AI" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="rp-btn rp-btn-secondary" onClick={() => void copyText(own.address, "Address")}>Copy</button>
      </div>
      <ol>
        <li>Copy the address.</li>
        <li>In Claude, open Connectors, choose Add, then Add custom connector. In ChatGPT, open Plugins, press the plus, then Add custom MCP server.</li>
        <li>Paste it, connect, and pick this shop.</li>
      </ol>
    </div>
  );
  return (
    <section className="ha-own" aria-labelledby="ha-own-title">
      <div>
        <h3 id="ha-own-title">Use your own AI</h3>
        <p className="rp-hint">Already use Claude or ChatGPT? Let it look at your products, stock and sales and prepare changes. You still say yes here, and it costs nothing extra.</p>
      </div>
      {own.links.length > 0 && (
        <ul className="ha-own-list" aria-label="Connected now">
          {own.links.map((link) => {
            const stats = [
              typeof link.callCount === "number" ? `${link.callCount} ${link.callCount === 1 ? "use" : "uses"}` : "",
              typeof link.errorCount === "number" && link.errorCount > 0 ? `${link.errorCount} ${link.errorCount === 1 ? "problem" : "problems"}` : "",
              toolLabel(link.lastTool),
            ].filter(Boolean).join(" · ");
            return (
              <li key={link.id}>
                <span>
                  <strong>{link.name}</strong>
                  <small>Connected {day(link.createdAt)}, last used {day(link.lastUsedAt)}</small>
                  {stats && <small>{stats}</small>}
                </span>
                {asking === link.id
                  ? <button type="button" className="rp-btn rp-btn-danger rp-btn-sm" disabled={!!busy} onClick={() => void disconnect(link.id)}>{busy === link.id ? "Disconnecting…" : "Yes, disconnect"}</button>
                  : <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} aria-label={`Disconnect ${link.name}`} onClick={() => setAsking(link.id)}>Disconnect</button>}
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="rp-ask-error" role="alert">{error}</p>}
      {own.links.length > 0 ? <details><summary>Connect another</summary>{how}</details> : how}
      <p className="rp-hint">It never sees customers, order details or messages.</p>
    </section>
  );
}
