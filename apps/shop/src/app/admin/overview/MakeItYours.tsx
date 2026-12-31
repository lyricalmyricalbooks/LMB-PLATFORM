import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ImagePlus } from "lucide-react";
import { LoadingState, PrimaryButton, SecondaryButton, TextField, useConfirm, useFocusTrap } from "../riso/components";
import { friendlyError } from "../studio/friendlyError";
import { applyColours, colourChoices, currentColour, hasHeadline, openingHeadline, withHeadline } from "../studio/makeItYours";
import { uploadStudioImage } from "../studio/mediaUpload";
import { openWorkspace } from "../themeStore";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { LiveShop } from "./LiveShop";
import { useOpenerShop } from "./openerShop";
import { publishWebsite } from "./publishWebsite";
import "./makeItYours.css";

type Device = "phone" | "desktop";

/**
 * Make it yours (new path to creating a shop, 23 December 2026): the website just chosen, full screen, with the three
 * things an owner changes first beside it: their logo, the colours and fonts, and the words it opens with. Saving
 * publishes them (the shop is still private). Everything else is in Studio, one link away.
 */
export default function MakeItYours({ settings, first, website, onAnother, onLeave, onSaved, onStudio }: {
  /** The new way to start: the website they have on, by name, and the way to try another. */
  website?: string;
  onAnother?: () => void;
  settings: any;
  /** Straight after the website was chosen, so the button carries on. */
  first: boolean;
  onLeave: () => void;
  /** Saved: the colour version the website wears now. */
  onSaved: (style: string | null) => Promise<void> | void;
  onStudio: () => void;
}) {
  const shop = useOpenerShop()!;
  const [draft, setDraft] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [colour, setColour] = useState<string | null>(null);
  // null keeps the logo there is; "" is the shop's name in words; a file is on its way up when saved.
  const [logo, setLogo] = useState<{ file: File; url: string } | "" | null>(null);
  const [words, setWords] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 768px)").matches);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, confirmNode] = useConfirm();
  const panel = useRef<HTMLDivElement>(null);

  const load = () => { setFailed(false); openWorkspace(settings).then((ws) => setDraft(ws.draft || {})).catch(() => setFailed(true)); };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = window.matchMedia?.("(max-width: 768px)");
    if (!m) return;
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo.url); }, [logo]);

  const choices = useMemo(() => (draft ? colourChoices(draft) : []), [draft]);
  const wearing = useMemo(() => (draft ? currentColour(draft, choices) : ""), [draft, choices]);
  const opens = useMemo(() => (draft ? openingHeadline(draft) : ""), [draft]);
  const picked = colour ?? wearing;
  const [more, setMore] = useState(false);
  const every = more || !!choices.find((c) => c.id === picked)?.shared;
  const headline = words ?? opens;
  const change = (design: any, logoUrl: string | null) => {
    const choice = choices.find((c) => c.id === picked);
    let next = choice && picked !== wearing ? applyColours(design, choice, getSectionMeta) : design;
    if (logoUrl !== null) next = { ...next, logoUrl };
    return words !== null && words.trim() && words.trim() !== opens ? withHeadline(next, words) : next;
  };
  const shown = useMemo(() => (draft ? change(draft, logo === null ? null : logo === "" ? "" : logo.url) : null), [draft, picked, logo, words]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = (colour !== null && colour !== wearing) || logo !== null || (words !== null && words.trim() !== opens);
  const hasLogo = logo === null ? !!draft?.logoUrl : logo !== "";
  const logoUrl = logo ? logo.url : logo === null ? draft?.logoUrl : "";

  const leave = async (then: () => void) => {
    if (busy) return;
    if (dirty && !(await confirm({ title: "Leave without saving?", message: "What you changed here won't be kept.", confirmLabel: "Leave" }))) return;
    then();
  };
  const save = async () => {
    if (busy || !draft) return;
    setBusy(true); setError("");
    try {
      const url = logo === null ? null : logo === "" ? "" : await uploadStudioImage(logo.file);
      if (dirty) await publishWebsite(settings, (d) => change(d, url));
      await onSaved(choices.find((c) => c.id === picked)?.style ?? null);
    } catch (e) {
      setError(friendlyError(e, "save your website"));
      setBusy(false);
    }
  };
  useFocusTrap(panel, true, () => { void leave(onLeave); });
  const as: Device = phone ? "phone" : device;

  return (
    <div ref={panel} className="rp-yours" role="dialog" aria-modal="true" aria-label="Make it yours" tabIndex={-1}>
      <header className="rp-yours-top">
        <button type="button" className="rp-setup-back" disabled={busy} onClick={() => void leave(onLeave)}><ArrowLeft size={18} aria-hidden /> Leave</button>
        <strong>{shop.name}</strong>
        <div className="rp-yours-as" role="group" aria-label="Show as">
          {(["desktop", "phone"] as const).map((d) => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d === "phone" ? "Phone" : "Computer"}</button>)}
        </div>
        <PrimaryButton busy={busy} disabled={busy || !draft} onClick={() => void save()}>{busy ? "Saving…" : first ? "Save and carry on" : "Save"}</PrimaryButton>
      </header>
      <div className="rp-yours-body">
        <div className="rp-yours-panel">
          <h1>Make it yours</h1>
          {website && onAnother && (
            <p className="rp-yours-on"><span><strong>{website}</strong><small>The website you have on</small></span>
              <button type="button" className="rp-setup-pill" data-quiet="" disabled={busy} onClick={() => void leave(onAnother)}>Try another</button></p>
          )}
          {error && <p role="alert" className="rp-stage-error">{error}</p>}
          {failed ? <><p role="alert" className="rp-stage-error">Your website couldn't be read. Check your connection.</p><SecondaryButton onClick={load}>Try again</SecondaryButton></>
            : !draft ? <LoadingState label="Opening your website…" /> : <>
              <fieldset disabled={busy}>
                <legend>Logo</legend>
                <div className="rp-yours-logo">
                  <button type="button" aria-pressed={!hasLogo} onClick={() => setLogo(draft.logoUrl || logo ? "" : null)}><span>{shop.name}</span>Your name</button>
                  <label data-on={hasLogo || undefined}>
                    <span>{hasLogo && logoUrl ? <img src={logoUrl} alt="" /> : <ImagePlus size={24} strokeWidth={1.6} aria-hidden />}</span>{hasLogo ? "Change picture" : "Add a picture"}
                    <input type="file" accept="image/*" className="rp-sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setLogo({ file: f, url: URL.createObjectURL(f) }); }} />
                  </label>
                </div>
              </fieldset>
              {choices.length > 1 && (
                <fieldset disabled={busy}>
                  <legend>Colours and fonts</legend>
                  <div className="rp-yours-colours">
                    {choices.filter((c) => !c.shared || every).map((c) => (
                      <button key={c.id} type="button" aria-pressed={c.id === picked} onClick={() => setColour(c.id)}>
                        <span style={{ background: c.swatches[0] }} aria-hidden="true"><i style={{ background: c.swatches[1] }} /><i style={{ background: c.swatches[2] }} /></span>{c.name}
                      </button>
                    ))}
                  </div>
                  {!every && choices.some((c) => c.shared) && <button type="button" className="rp-link-btn" onClick={() => setMore(true)}>{choices.filter((c) => c.shared).length} more colours</button>}
                </fieldset>
              )}
              {hasHeadline(draft) && <TextField label="Opening words" value={headline} maxLength={60} disabled={busy} onChange={(e) => setWords(e.target.value)} />}
              <button type="button" className="rp-link-btn" disabled={busy} onClick={() => void leave(onStudio)}>Change photos, pages and everything else</button>
            </>}
        </div>
        <div className="rp-yours-view" data-device={as}>
          {shown && (
            <LiveShop
              shop={shop}
              starter={shop.look?.theme ?? null}
              style={shop.look?.style ?? null}
              path="/"
              design={shown}
              device={as}
              showDeviceSwitch={false}
              allowExpand={false}
              containScroll
              address={shop.address || shop.name}
              className="rp-yours-frame"
            />
          )}
        </div>
      </div>
      {confirmNode}
    </div>
  );
}
