// Marketing › Newsletter › write one › Send to: the mailing list, past buyers, both, or a group saved on the Customers
// page, each with how many people that is now. Who is in a group is the server's answer (functions/newsletterGroups.js).
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Users } from "lucide-react";
import { adminApi } from "./api";
import { groupWords, type CustomerGroup } from "./customerGroups";
import { customerGroupsStore } from "./customerGroupsStore";
import { peopleText, type Audiences, type NewsletterGroup, type NewsletterTo } from "./newsletterIssues";
import { InitialsStack } from "./riso/board";

export type Reach = { audience: number; leftOut: number; names: string[]; /** Why they couldn't be counted. */ problem?: string };

const WHOLE = [
  { id: "list", name: "Your mailing list", words: "Asked for your news" },
  { id: "buyers", name: "Past buyers", words: "Bought in the last two years" },
  { id: "everyone", name: "Mailing list and past buyers", words: "Each person once" },
] as const;

export function NewsletterAudience({ to, group, reach, onPick }: {
  to: NewsletterTo; group?: NewsletterGroup | null; /** The people it would reach now; null while they are counted. */ reach: Reach | null;
  onPick: (to: NewsletterTo, group?: NewsletterGroup) => void;
}) {
  // Opened from a launch: its people stay on offer while this newsletter is written.
  const [launch] = useState(to === "launch" ? group : null);
  const [missed] = useState(to === "unopened" ? group : null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<CustomerGroup[] | null>(null);
  const [counts, setCounts] = useState<Audiences | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Counting reads the shop's orders, so it waits until someone opens the list.
  useEffect(() => {
    if (!open) return;
    let live = true;
    if (!saved) customerGroupsStore.load().then((g) => { if (live) setSaved(g); }).catch(() => { if (live) setSaved([]); });
    if (!counts) adminApi.newsletterAdmin("audiences").then((r) => { if (live && r.counts) setCounts(r as Audiences); }).catch(() => { /* the names stay, without a number */ });
    wrap.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => { live = false; document.removeEventListener("mousedown", away); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- read once per page

  const close = () => { setOpen(false); button.current?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const all = [...(wrap.current?.querySelectorAll<HTMLElement>('[role="option"]') || [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
  };
  const option = (key: string, name: string, words: string, n: number | undefined, picked: boolean, pick: () => void) => (
    <button key={key} type="button" role="option" aria-selected={picked} tabIndex={picked ? 0 : -1} onClick={() => { pick(); close(); }}>
      <span><b>{name}</b><em>{words}</em></span><strong>{n === undefined ? "" : n.toLocaleString("en-CA")}</strong>{picked ? <Check size={17} aria-hidden /> : <i aria-hidden="true" />}
    </button>
  );
  const name = to === "unopened" ? `Didn't open “${group?.name || "it"}”` : to === "launch" ? `Still waiting for ${group?.name || "it"}` : to === "group" ? group?.name || "Choose a group" : WHOLE.find((x) => x.id === to)!.name;

  return (
    <div className="nl-to" ref={wrap}>
      <span className="rp-label" id="nl-to">Send to</span>
      <button ref={button} type="button" className="nl-to-btn" aria-haspopup="listbox" aria-expanded={open} aria-labelledby="nl-to nl-to-now" onClick={() => setOpen(!open)}>
        <Users size={18} aria-hidden /><b id="nl-to-now">{name}</b><span>{reach === null ? "Counting…" : reach.problem ? "" : peopleText(reach.audience)}</span><ChevronDown size={18} aria-hidden />
      </button>
      {open ? (
        <div className="nl-to-list" onKeyDown={onKey}>
          <div role="listbox" aria-labelledby="nl-to">
            {launch && option("launch", `Still waiting for ${launch.name}`, "Joined its list and haven't bought", to === "launch" ? reach?.audience : undefined, to === "launch", () => onPick("launch", launch))}
            {missed && option("missed", `Didn't open “${missed.name}”`, "Got it and haven't opened it", to === "unopened" ? reach?.audience : undefined, to === "unopened", () => onPick("unopened", missed))}
            {WHOLE.map((x) => option(x.id, x.name, x.words, counts?.counts[x.id], to === x.id, () => onPick(x.id)))}
            {!!saved?.length && <div role="group" aria-labelledby="nl-to-groups">
              <p id="nl-to-groups">Your groups</p>
              {saved.map((g) => option(g.id, g.name, groupWords(g), counts?.groups.find((x) => x.id === g.id)?.audience, to === "group" && group?.id === g.id, () => onPick("group", { id: g.id, name: g.name })))}
            </div>}
          </div>
          {saved && !saved.length && <p className="nl-to-none">Save a group on the Customers page, like your best customers, and it shows here.</p>}
        </div>
      ) : reach?.problem ? <p className="nl-to-note" role="alert">{reach.problem}</p>
        : to === "group" ? reach && (reach.audience + reach.leftOut > 0) && (
          <div className="nl-to-who">{reach.names.length > 0 && <InitialsStack names={reach.names} size={32} />}
            <p className="nl-to-note">{reach.leftOut ? `${reach.leftOut.toLocaleString("en-CA")} more in this group ${reach.leftOut === 1 ? "hasn't" : "haven't"} said yes to email, so ${reach.leftOut === 1 ? "that person is" : "they're"} left out.` : "Everyone in this group is on your mailing list."}</p></div>
        ) : to === "launch" ? <p className="nl-to-note">They asked to hear about it and haven't bought. Anyone who unsubscribed is left out.</p>
        : to === "unopened" ? <p className="nl-to-note">Anyone who opens the first one before this goes is left out too.</p>
        : to !== "list" && <p className="nl-to-note">Buyers from the last two years. Anyone who unsubscribed is left out.</p>}
    </div>
  );
}
