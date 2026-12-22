// Settings › Emails › Shop alerts: one plain row per alert (name, one line about it, a switch), grouped by what it's about.
import type { ReactNode } from "react";

export function AlertGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="es-alert-group" aria-label={title}>
      <h3 className="es-kicker">{title}</h3>
      <ul className="es-alert-rows">{children}</ul>
    </section>
  );
}

export function AlertRow({ name, about, checked, onChange, children }: {
  name: string; about: string; checked: boolean; onChange: (on: boolean) => void; children?: ReactNode;
}) {
  return (
    <li className="es-alert-row">
      <div className="es-alert-words">
        <p className="es-alert-name">{name}</p>
        <p className="es-hint">{about}</p>
        {children}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={name} className="es-switch" onClick={() => onChange(!checked)} />
    </li>
  );
}
