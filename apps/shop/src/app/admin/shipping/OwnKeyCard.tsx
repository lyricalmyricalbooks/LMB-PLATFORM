// Settings › Shipping › Carrier & labels on a shop with its own accounts (never a Colophon shop): paste a Shippo key.
import { useState } from "react";
import { adminApi } from "../api";
import { PrimaryButton, SecondaryButton, SectionCard, StatusBadge, TextField } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import "./carrierSettings.css";

/** A shop on its own accounts pastes a Shippo key (never a Colophon shop). */
export function OwnKeyCard({ config, loading, onSaved, children }: { config: any; loading: boolean; onSaved: (config: any) => void; children: React.ReactNode }) {
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const connected = !!config?.configured;
  const test = connected && config?.mode === "test";
  const save = async () => {
    if (saving) return;
    const apiKey = key.trim();
    if (!apiKey) { setMessage({ type: "error", text: "Enter your Shippo API key before saving." }); return; } // Own-account shops only: Shippo is hidden on Colophon shops
    setSaving(true);
    setMessage(null);
    try {
      const saved = await adminApi.saveShippoConfig(apiKey);
      onSaved(saved);
      setKey("");
      setShow(false);
      setMessage({ type: "success", text: `Shippo accepted the key. Saved as a ${saved?.mode === "test" ? "TEST" : "LIVE"} key.` }); // Own-account shops only: Shippo is hidden on Colophon shops
    } catch (err: any) {
      setMessage({ type: "error", text: friendlyError(err, "save the Shippo API key") }); // Own-account shops only: Shippo is hidden on Colophon shops
    } finally {
      setSaving(false);
    }
  };
  return (
    <SectionCard title="Live rates and labels" description="Address checks, live rates, labels."
      actions={!loading && <StatusBadge tone={!connected || test ? "warning" : "success"}>{!connected ? "Not connected" : test ? "Connected · TEST key" : config?.mode === "live" ? "✓ Connected · LIVE" : "✓ Connected to Shippo"}</StatusBadge>}>
      {!loading && !connected && <p className="car-note">Until Shippo is connected, shoppers pay the prices in your profiles and addresses aren't checked.</p>}
      {test && (
        <p role="alert" className="car-note warn">
          This is a Shippo TEST key. Sandbox labels have no real postage and their tracking numbers never track, so labels bought now are marked TEST and can't be used on a real parcel. Save your live key (it starts with shippo_live_) before shipping real orders.
        </p>
      )}
      {connected && (
        <div className="rp-stack" style={{ gap: 12, marginBottom: 16 }}>
          <p className="rp-hint" style={{ margin: 0 }}>Active {config.mode ? `${config.mode} ` : ""}key ending in <span className="rp-mono">••••{config.lastFour}</span>{config.source === "environment" && " (Firebase secret)"}{config.verifiedAt ? ` · checked with Shippo ${new Date(config.verifiedAt).toLocaleDateString()}` : ""}</p>
          {children}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 280px" }}>
          <TextField label="Shippo API key" type={show ? "text" : "password"} value={key} autoComplete="new-password" spellCheck={false}
            placeholder={connected ? "Paste a new key to replace the current one" : "Paste your Shippo API key"}
            hint="Stored privately. Never shown again."
            onChange={(e) => { setKey(e.target.value); if (message) setMessage(null); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !saving) void save(); }} />
        </div>
        <SecondaryButton onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? "Hide key" : "Show key"}</SecondaryButton>
        <PrimaryButton onClick={save} disabled={saving || !key.trim()}>{saving ? "Saving…" : "Save & sync"}</PrimaryButton>
      </div>
      {message && (
        <p role="status" style={{ margin: "12px 0 0", color: message.type === "success" ? "var(--rp-success)" : "var(--rp-danger)", fontWeight: 600 }}>
          {message.type === "success" ? "✓ " : "✕ "}{message.text}
        </p>
      )}
    </SectionCard>
  );
}
