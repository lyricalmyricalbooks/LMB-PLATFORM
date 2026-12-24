// Check someone in (Bookings plan phase 4, 17 November 2026). Each confirmed booking has a check-in code in its emails
// and, as a QR code, on the client's booking page. At the Fair till or Take a payment the shop types it, scans it with
// a hand scanner (which types into the box) or with the camera, and the server marks the booking as arrived (op
// checkIn). The answer says who it is, when they're booked and what is left to pay, so the desk can take it next.
import { useEffect, useMemo, useState } from "react";
import { CalendarCheck2 } from "lucide-react";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, TextField } from "./riso/components";
import { dayOf } from "../../shared/bookingTimes";
import { checkInBooking, followBookings, type Booking, type CheckInResult } from "./bookingsApi";
import { Initials } from "./riso/board";

import { moneyText, timeText } from "./bookingsView";
import { cleanCheckInCode } from "../../shared/bookingTimes";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { ScanBarcodeButton } from "./ScanBarcodeButton";
import "./bookings.css";

const ZONE = shopTimeZone();

/** The "Check in" button and its dialog. `code` opens it straight away with that code (scanned into the till's box). */
export function CheckInButton({ code = "", onCodeUsed, onTakePayment, primary }: { code?: string; onCodeUsed?: () => void; onTakePayment?: (id: string) => void; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (code) setOpen(true); }, [code]);
  return (
    <>
      {primary
        ? <PrimaryButton onClick={() => setOpen(true)}><CalendarCheck2 size={15} aria-hidden /> Check in</PrimaryButton>
        : <SecondaryButton onClick={() => setOpen(true)}><CalendarCheck2 size={15} aria-hidden /> Check in</SecondaryButton>}
      {open && <CheckInDialog first={code} onClose={() => { setOpen(false); onCodeUsed?.(); }} onTakePayment={onTakePayment} />}
    </>
  );
}

export function CheckInDialog({ first = "", onClose, onTakePayment }: { first?: string; onClose: () => void; onTakePayment?: (id: string) => void }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);

  // Who is still to come today, so most people need no code at all.
  const [rows, setRows] = useState<Booking[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => followBookings(new Date(Date.now() - 26 * 3_600_000).toISOString(), new Date(Date.now() + 26 * 3_600_000).toISOString(), setRows, () => setRows([])), []);
  const today = dayOf(Date.now(), ZONE);
  const expected = useMemo(() => rows.filter((b) => b.status === "confirmed" && !b.noShow && !b.checkedInAt && dayOf(Date.parse(b.start), ZONE) === today).sort((a, b) => a.start.localeCompare(b.start)), [rows, today]);
  const q = typed.trim().toLowerCase();
  const byName = q ? expected.filter((b) => b.customer.name.toLowerCase().includes(q)) : expected;
  const arrive = async (b: Booking) => { setBusy(true); const r = await checkInBooking({ id: b.id }); setBusy(false); setResult(r); setTyped(""); };

  const send = async (raw: string) => {
    const code = cleanCheckInCode(raw);
    if (!code) { setResult({ ok: false, error: "A check-in code is eight letters and numbers, like K7QM-2XPA.", code: "bad_code" }); return; }
    setBusy(true);
    const r = await checkInBooking({ code });
    setBusy(false);
    setResult(r);
    setTyped("");
    // Ready for the next person straight away.
    window.setTimeout(() => document.querySelector<HTMLInputElement>(".bkg-checkin-input")?.focus(), 0);
  };
  useEffect(() => { if (first) void send(first); }, []);

  const undo = async (id: string) => {
    setBusy(true);
    const r = await checkInBooking({ id, value: false });
    setBusy(false);
    setResult(r.ok ? null : r);
  };

  const who = result?.booking;
  return (
    <Dialog open onClose={onClose} title="Check someone in" description="Tap their name, or type or scan the code from their booking email."
      footer={<>
        <ScanBarcodeButton label="Scan their code" title="Scan their check-in code" description="Hold the QR code on their phone inside the picture. It checks them in by itself."
          qr={(raw) => cleanCheckInCode(raw)} onCode={(code) => void send(code)} />
        <PrimaryButton type="submit" form="bkg-checkin-form" busy={busy} disabled={busy || !typed.trim() || byName.length > 1}>Check in</PrimaryButton>
      </>}>
      <form id="bkg-checkin-form" className="bkg-checkin-form" onSubmit={(e) => { e.preventDefault(); if (q && byName.length === 1) void arrive(byName[0]); else if (!q || !byName.length) void send(typed); }}>
        <TextField label="Name or check-in code" placeholder="Ada or K7QM-2XPA" autoFocus autoComplete="off" autoCapitalize="words" spellCheck={false}
          className={cleanCheckInCode(typed) && !byName.length ? "bkg-checkin-input" : ""} value={typed} onChange={(e) => setTyped(e.target.value)} />
      </form>
      {result && (
        <div className="bkg-arrival" data-state={result.ok ? (result.already ? "already" : "in") : "refused"} role="status" aria-live="polite">
          {who && <p className="bkg-arrival-name">{who.name}</p>}
          {who && <p className="bkg-arrival-what">{who.serviceName} · {timeText(who.start, ZONE)} – {timeText(who.end, ZONE)}</p>}
          <p className="bkg-arrival-say">
            {result.ok
              ? result.already ? `Already checked in at ${timeText(result.booking.checkedInAt || result.booking.start, ZONE)}.` : "Checked in."
              : result.error}
          </p>
          {result.ok && who && who.dueMinor > 0 && (
            <p className="bkg-arrival-due">{moneyText(who.dueMinor, who.currency)} left to pay{onTakePayment ? "" : ". Take it in Take a payment."}</p>
          )}
          {result.ok && who?.note && <p className="bkg-arrival-note">“{who.note}”</p>}
          {result.ok && who && (
            <div className="bkg-arrival-actions">
              {who.dueMinor > 0 && onTakePayment && <SecondaryButton size="sm" onClick={() => { onClose(); onTakePayment(who.id); }}>Take {moneyText(who.dueMinor, who.currency)}</SecondaryButton>}
              <GhostButton size="sm" disabled={busy} onClick={() => void undo(who.id)}>Undo check-in</GhostButton>
            </div>
          )}
        </div>
      )}
      {byName.length > 0 && (
        <section className="bkg-expected" aria-labelledby="bkg-expected-title">
          <h3 id="bkg-expected-title">Still to come today <span>{expected.length}</span></h3>
          <ul>
            {(all || q ? byName : byName.slice(0, 6)).map((b) => (
              <li key={b.id}><Initials name={b.customer.name} size={40} /><div><strong>{b.customer.name}</strong><span>{timeText(b.start, ZONE)} · {b.serviceName}</span></div>
                <SecondaryButton size="sm" disabled={busy} aria-label={`Check in ${b.customer.name}, ${timeText(b.start, ZONE)}`} onClick={() => void arrive(b)}>Here</SecondaryButton></li>
            ))}
          </ul>
          {!all && !q && byName.length > 6 && <GhostButton size="sm" onClick={() => setAll(true)}>Show all {byName.length}</GhostButton>}
        </section>
      )}
    </Dialog>
  );
}
