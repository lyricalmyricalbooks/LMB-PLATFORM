// Customers › Points (24 December 2026): what buying earns, the reward it turns into, who is close to one, and the
// birthday treat. Rules and codes are the server's (functions/pointsDesk.js, bookings.js sweepLoyalty, birthdayTreatJobs.js).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cake, Palette, ShoppingBag, Star, Ticket } from "lucide-react";
import toast from "react-hot-toast";
import { birthdayChoice, type BirthdayChoice } from "../../../shared/birthdayTreat";
import type { LoyaltySettings } from "../../../shared/loyalty";
import { adminApi } from "../api";
import { openInDesigner } from "../studioBridge";
import { MONEY_SIGN } from "../moneySign";
import { plainError } from "../plainError";
import { BoardTile, Initials } from "../riso/board";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { pointsApi, type PointsLook, type PointsPerson } from "./pointsApi";
import { BirthdayWindow, BonusWindow, RewardWindow } from "./PointsWindows";
import { boughtWords, earnLine, headline, howLong, matches, money, nextBonus, pts, toGo } from "./pointsView";
import "./points.css";

const PAGE = 20;

export function PointsPage({ settings, bookings, onOpenCustomer }: { settings: any; bookings: boolean; onOpenCustomer: (email: string) => void }) {
  const [look, setLook] = useState<PointsLook | null>(null);
  const [saved, setSaved] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<"" | "reward" | "bonus" | "birthday">("");
  const [flipping, setFlipping] = useState(false);
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<PointsPerson[]>([]);
  const [shown, setShown] = useState(PAGE);
  const alive = useRef(true);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([pointsApi.look(), adminApi.getNotificationSettings()]).then(([l, n]) => { if (alive.current) { setLook(l); setSaved(n || {}); } }, () => { if (alive.current) setFailed(true); });
  }, []);
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load]);
  // The list holds the people with the most points; anyone further down is looked up by their email.
  useEffect(() => {
    setFound([]); setShown(PAGE);
    if (search.trim().length < 3) return undefined;
    let live = true;
    const wait = setTimeout(() => { pointsApi.find(search).then((p) => { if (live) setFound(p); }, () => { /* the list's own matches stay */ }); }, 300);
    return () => { live = false; clearTimeout(wait); };
  }, [search]);
  const people = useMemo(() => {
    const mine = (look?.people || []).filter((p) => matches(p, search));
    return [...mine, ...found.filter((p) => p.points > 0 && !mine.some((m) => m.email === p.email))];
  }, [look, search, found]);

  if (failed) return <ErrorState title="Your points couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} />;
  if (!look || !saved) return <LoadingState label="Loading…" />;

  const s = look.settings, treat = birthdayChoice(saved.birthday_treat);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: shopTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const bonus = nextBonus(s, today);
  const hasAddress = ["street", "city", "state", "zip", "country"].some((k) => String(settings?.location?.[k] || "").trim());
  const saveRules = async (next: LoyaltySettings) => {
    const kept = await pointsApi.save(next);
    if (!alive.current) return;
    setLook((now) => now && { ...now, settings: kept });
    setOpen(""); toast.success("Saved");
  };
  const saveTreat = async (next: BirthdayChoice) => {
    await adminApi.setBirthdayTreat(next);
    if (alive.current) setSaved((now: any) => ({ ...now, birthday_treat: { ...now?.birthday_treat, ...next } }));
  };
  const flip = async () => {
    setFlipping(true);
    try { await saveTreat({ ...treat, enabled: !treat.enabled }); toast.success(treat.enabled ? "The birthday treat is off" : "The birthday treat is on"); } catch (err) { toast.error(plainError(err, "That didn't save")); } finally { if (alive.current) setFlipping(false); }
  };
  const give = `${MONEY_SIGN}${treat.value}`;
  return (
    <div className="pp-page">
      <PageActions>
        <SecondaryButton size="sm" icon={<Palette size={15} aria-hidden />} onClick={() => openInDesigner({ templateId: "accountPage", leftTab: "sections" })}>Design account page</SecondaryButton>
      </PageActions>
      <section className="pp-path" aria-labelledby="pp-head">
        <header><h2 id="pp-head">{headline(s)}</h2><SecondaryButton onClick={() => setOpen("reward")}>Change</SecondaryButton></header>
        <ol>
          <li><i aria-hidden="true"><ShoppingBag size={28} strokeWidth={1.8} /></i><strong>They buy</strong><span>{earnLine(s)}</span></li>
          <li><i aria-hidden="true"><Star size={28} strokeWidth={1.8} /></i><strong>They reach {s.rewardPoints.toLocaleString("en-CA")}</strong><span>We email them their reward</span></li>
          <li><i aria-hidden="true"><Ticket size={28} strokeWidth={1.8} /></i><strong>They get {money(s.rewardMinor)} off</strong><span>A one-time code, good for {howLong(s.rewardDays)}</span></li>
        </ol>
      </section>
      <section className="pp-bday" aria-labelledby="pp-bday">
        <span className="pp-cake" aria-hidden="true"><Cake size={40} strokeWidth={1.7} /></span>
        <div>
          <h2 id="pp-bday">A birthday treat</h2>
          <p>{!hasAddress && treat.enabled ? "Waiting for your postal address. The email has to show it." : treat.enabled
            ? `${give} off, ${treat.send === "day" ? "on their birthday" : "the week of their birthday"}. ${look.birthdays ? `${look.birthdays} ${look.birthdays === 1 ? "customer" : "customers"} told you theirs.` : "Customers can add theirs in their account."}`
            : "A little money off, once a year, for customers who tell you their day."}</p>
        </div>
        <footer>
          <button type="button" role="switch" aria-checked={treat.enabled} aria-labelledby="pp-bday" disabled={flipping} className="rp-fk-switch" onClick={() => { void flip(); }} />
          {!hasAddress && treat.enabled ? <PrimaryButton onClick={() => { window.location.hash = "settings/general/address"; }}>Add it</PrimaryButton>
            : <SecondaryButton onClick={() => setOpen("birthday")} aria-label="Change the birthday treat">Change</SecondaryButton>}
        </footer>
      </section>
      <BoardTile title="Customers with points" chart="lilac" phone>
        <p className="rp-btile-big">{look.withPoints.toLocaleString("en-CA")}</p>
        <p className="rp-btile-note">{look.near ? `${look.near} ${look.near === 1 ? "is" : "are"} nearly at a reward` : look.withPoints ? "Nobody is close to a reward yet" : "They show here after their first order"}</p>
      </BoardTile>
      <BoardTile title="Rewards used" chart="mint" phone>
        <p className="rp-btile-big">{look.rewards.sent ? `${look.rewards.used} of ${look.rewards.sent}` : "None yet"}</p>
        <p className="rp-btile-note">{look.rewards.used ? `They spent ${money(Math.round(look.rewards.spentMinor / 100) * 100)} with them` : look.rewards.sent ? "Nobody has used one yet" : "What they bring in shows here"}</p>
      </BoardTile>
      <BoardTile title={bonus?.times === 3 ? "Triple points" : "Double points"} tone="apricot" phone>
        <p className="rp-btile-big">{bonus ? bonus.dates : "Not planned"}</p>
        <p className="rp-btile-note">{bonus?.on ? "On right now" : bonus ? "Coming up" : "Make a quiet week busier"}</p>
        <div className="rp-btile-foot"><SecondaryButton onClick={() => setOpen("bonus")} aria-label={bonus ? "Change bonus weeks" : "Pick a bonus week"}>{bonus ? "Change" : "Pick a week"}</SecondaryButton></div>
      </BoardTile>
      <section className="pp-list" aria-labelledby="pp-list">
        <header><h2 id="pp-list">Closest to a reward</h2>{look.withPoints > 5 && <SearchField label="Find a customer" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} />}</header>
        {people.length ? (
          <ul>{people.slice(0, shown).map((p) => {
            const go = toGo(s, p);
            return (
              <li key={p.email}><button type="button" onClick={() => onOpenCustomer(p.email)}>
                <Initials name={p.name || p.email} size={46} />
                <span className="pp-who"><strong>{p.name || p.email}</strong><span>{boughtWords(p.buys) || (p.name ? p.email : "")}</span></span>
                <span className="pp-track" aria-hidden="true"><u style={{ width: `${go.share}%` }} /><i><Ticket size={15} /></i></span>
                <b>{pts(p.points)}</b><span className="pp-go">{go.left}</span>
              </button></li>
            );
          })}</ul>
        ) : <EmptyState inline title={search.trim() ? "Nobody matches that" : "Nobody has points yet"} description={search.trim() ? "Try the start of their email." : "Points land about an hour after an order is paid, and right away at the till."} />}
        {people.length > shown && <div className="pp-end"><SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton></div>}
      </section>
      {open === "reward" && <RewardWindow settings={s} bookings={bookings || s.perVisit > 0 || !s.onOrders} onSave={saveRules} onClose={() => setOpen("")} />}
      {open === "bonus" && <BonusWindow settings={s} today={today} onSave={saveRules} onClose={() => setOpen("")} />}
      {open === "birthday" && <BirthdayWindow choice={treat} saved={saved} settings={settings} onClose={() => setOpen("")} onSave={async (next) => { await saveTreat(next); setOpen(""); toast.success("Saved"); }} />}
    </div>
  );
}
