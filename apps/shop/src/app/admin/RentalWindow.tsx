// Admin › Rentals: the window for one item (24 December 2026). The form, with the item's card on the website beside it
// and what a few usual rentals would cost. Saved through the server (rentalsApi.ts), which checks it all again.
import { useState } from "react";
import toast from "react-hot-toast";
import { PhotoField } from "./PhotoField";
import { priceMinorOf } from "./eventsView";
import { MONEY_SIGN } from "./moneySign";
import { rentalsAdmin } from "./rentalsApi";
import { clockText, itemToSave, samplePrices, type ItemForm } from "./rentalsView";
import { Dialog, GhostButton, PrimaryButton, TextArea, TextField, Toggle } from "./riso/components";
import { MakeCols, MakeFoot, PickOr, SeenCard, StillToAdd } from "./riso/makeWindow";
import { Chips, Pan, Stepper } from "./riso/popup";
import { TileArt } from "./riso/tileArt";
import { MAX_UNITS } from "../../shared/rentalRules";
import { dialogMark } from "./riso/dialogMark";

const problemOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export function ItemWindow({ start, money, onClose, onSaved }: { start: ItemForm; money: (minor: number) => string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(start);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ItemForm>(k: K, v: ItemForm[K]) => { setProblem(""); setForm((f) => ({ ...f, [k]: v })); };
  const hourly = form.basis === "hour";
  const unitWord = hourly ? "hours" : "days";
  const samples = samplePrices(form, money);
  const minor = (typed: string) => priceMinorOf(typed) || 0;
  const priceSeen = [hourly && minor(form.hour) && `${money(minor(form.hour))} an hour`, !hourly && minor(form.day) && `${money(minor(form.day))} a day`].find(Boolean) || "No price yet";
  const units = Math.floor(Number(form.units)) || 0;

  const save = async () => {
    const body = itemToSave(form);
    if ("problem" in body) { setProblem(String(body.problem)); return; }
    setBusy(true);
    setProblem("");
    try {
      await rentalsAdmin("saveItem", { item: body });
      toast.success(form.id ? "Saved." : form.status === "live" ? "Added. It's on your Rentals page now." : "Added, and hidden until you show it.");
      onSaved();
    } catch (err) {
      setProblem(problemOf(err, "That didn't save just now. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title={form.id ? `Edit ${start.name}` : "New rental item"} size="wide" mark={dialogMark("rental")}
      footerStart={<MakeFoot problem={problem} title={priceSeen}>{`${units === 1 ? "1 to rent" : `${units} to rent`}, ${form.status === "live" ? "shown on your Rentals page" : "hidden"}`}</MakeFoot>}
      footer={<><GhostButton onClick={onClose} disabled={busy}>Cancel</GhostButton><PrimaryButton onClick={() => { void save(); }} busy={busy}>Save</PrimaryButton></>}>
      <MakeCols side={<>
        <SeenCard photo={form.photo || undefined} art={<TileArt name="key" />} tag={form.status === "live" ? undefined : "Hidden"} title={form.name} blank="Your item's name"
          lines={[minor(form.deposit) ? `${money(minor(form.deposit))} deposit on their card` : "", form.opens && form.closes ? `Pick up from ${clockText(form.opens)}, back by ${clockText(form.closes)}` : ""]} about={form.description} price={priceSeen} button="Rent this">
          {samples.length > 1 && <div className="rp-pop-rows" role="group" aria-label="What it would cost">{samples.map((s) => <div key={s.length} className="rp-pop-row"><span>{s.length}</span><strong>{s.price}</strong></div>)}</div>}
        </SeenCard>
        <StillToAdd items={[
          { done: !!form.name.trim(), text: "Its name", field: "Name" },
          { done: hourly ? minor(form.hour) > 0 : minor(form.day) > 0, text: "What it costs", field: hourly ? `Price an hour (${MONEY_SIGN})` : `Price a day (${MONEY_SIGN})` },
          { done: !!form.description.trim(), text: "What's included", field: "Description" },
        ]} />
        <Pan title="Shown or hidden">
          <Toggle label="Show on your Rentals page" checked={form.status === "live"} onChange={(v) => set("status", v ? "live" : "draft")} />
          <Toggle label="Add sales tax" checked={form.chargeTax} onChange={(v) => set("chargeTax", v)} />
        </Pan>
      </>}>
        <Pan title="What it is">
          <TextField label="Name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={100} placeholder="Camera kit" />
          <TextArea label="Description" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} maxLength={4000} hint="What's included, and anything people should know before they pick it up." />
          <PhotoField photo={form.photo} onChange={(photo) => set("photo", photo)} folder="rentals" hint="Shown on its card. A wide picture works best." />
          <div className="rp-pop-row"><span>How many you have</span><Stepper of="to rent" value={form.units} min={1} max={MAX_UNITS} onChange={(v) => set("units", v)} /></div>
        </Pan>
        <Pan title="What it costs">
          <Chips label="Rented by the" value={form.basis} onChange={(basis) => { if (basis !== form.basis) setForm((f) => ({ ...f, basis, minLength: "1", maxLength: basis === "hour" ? "8" : "14" })); }}
            options={[{ value: "hour", label: "Hour" }, { value: "day", label: "Day" }]} />
          <div className="rnt-two">
            {hourly
              ? <TextField label={`Price an hour (${MONEY_SIGN})`} inputMode="decimal" value={form.hour} onChange={(e) => set("hour", e.target.value)} />
              : <TextField label={`Price a day (${MONEY_SIGN})`} inputMode="decimal" value={form.day} onChange={(e) => set("day", e.target.value)} />}
            {hourly
              ? <TextField label={`Most for one day (${MONEY_SIGN})`} inputMode="decimal" value={form.day} onChange={(e) => set("day", e.target.value)} hint="Optional. A long rental never costs more than this." />
              : <TextField label={`Price a week (${MONEY_SIGN})`} inputMode="decimal" value={form.week} onChange={(e) => set("week", e.target.value)} hint="Optional. Used when it's cheaper than daily." />}
          </div>
        </Pan>
        <Pan title="When it goes out">
          <div className="rnt-two">
            <TextField label={`Shortest, in ${unitWord}`} inputMode="numeric" value={form.minLength} onChange={(e) => set("minLength", e.target.value)} />
            <TextField label={`Longest, in ${unitWord}`} inputMode="numeric" value={form.maxLength} onChange={(e) => set("maxLength", e.target.value)} />
          </div>
          <div className="rnt-two">
            <TextField label="Pickup from" type="time" step={1800} value={form.opens} onChange={(e) => set("opens", e.target.value)} />
            <TextField label="Return by" type="time" step={1800} value={form.closes} onChange={(e) => set("closes", e.target.value)} />
          </div>
          <PickOr label="Time to clean and check it" value={form.cleanMinutes} onChange={(v) => set("cleanMinutes", v)} other="Minutes" hint="Kept free after each rental."
            options={[{ value: "0", label: "None" }, { value: "30", label: "30 minutes" }, { value: "60", label: "1 hour" }, { value: "120", label: "2 hours" }, { value: "1440", label: "A day" }]} />
          <PickOr label="How far ahead people can rent it" value={form.daysAhead} onChange={(v) => set("daysAhead", v)} other="Days"
            options={[{ value: "30", label: "1 month" }, { value: "90", label: "3 months" }, { value: "180", label: "6 months" }, { value: "365", label: "1 year" }]} />
        </Pan>
        <Pan title="If it comes back late or broken">
          <div className="rnt-two">
            <TextField label={`Deposit (${MONEY_SIGN})`} inputMode="decimal" value={form.deposit} onChange={(e) => set("deposit", e.target.value)} hint="Optional. Their card is kept for up to this much. Nothing is charged unless you do it." />
            <TextField label={`Late fee per ${hourly ? "hour" : "day"} (${MONEY_SIGN})`} inputMode="decimal" value={form.lateFee} onChange={(e) => set("lateFee", e.target.value)} hint="Optional. Suggested when it comes back late; needs a deposit." />
          </div>
        </Pan>
      </MakeCols>
    </Dialog>
  );
}
