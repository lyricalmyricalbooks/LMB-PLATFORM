// Settings › Emails › To you: one plain row per alert (name, one line about it, a switch), grouped by what it's about.
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { RowPic, type BoardTone } from "./riso/board";

export function AlertGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="es-alert-group" aria-label={title}>
      <h3 className="es-kicker">{title}</h3>
      <ul className="es-alert-rows">{children}</ul>
    </section>
  );
}

export function AlertRow({ name, about, icon, tone, checked, onChange, children }: {
  /** A picture for what the alert is about, in its group's colour. */
  icon: LucideIcon; tone: BoardTone;
  name: string; about: string; checked: boolean; onChange: (on: boolean) => void; children?: ReactNode;
}) {
  return (
    <li className="es-alert-row" data-off={!checked || undefined}>
      <RowPic icon={icon} tone={tone} />
      <div className="es-alert-words">
        <p className="es-alert-name">{name}</p>
        <p className="es-hint">{about}</p>
        {children}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={name} className="es-switch" onClick={() => onChange(!checked)} />
    </li>
  );
}
