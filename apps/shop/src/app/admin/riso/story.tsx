// The parts of a "how is it doing" drawer, opened by pressing a thing in a list (a discount, an event, a member): one
// offer at the top, the figures in tiles, then its people or orders.
import type { ReactNode } from "react";
import "./story.css";

export type Fact = { label: string; value: ReactNode; note?: ReactNode };
/** The figures, the first one in colour. */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="rp-facts">
      {facts.map((f, i) => <div key={f.label} data-lead={i === 0 ? "" : undefined}><dt>{f.label}</dt><dd>{f.value}{f.note ? <small>{f.note}</small> : null}</dd></div>)}
    </dl>
  );
}

/** A titled part of the drawer. */
export function StoryPart({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return <section className="rp-storypart"><header><h3>{title}</h3>{aside ? <span>{aside}</span> : null}</header>{children}</section>;
}
