import type { ReactNode } from "react";

// The helper's face: a soft lilac speech bubble with a mint tile at its corner (Julian picked it from three, 23 December
// 2026). A mark, so it keeps its own colours day and night. The mood says how things stand: it looks up while it works,
// laughs when something is done, and worries when something went wrong.
export type Mood = "hello" | "thinking" | "done" | "oops" | /** Switched off. */ "asleep";

const looking = (dx: number, dy: number) => [22.5, 42.5].map((x) => <g key={x}><ellipse className="hp-logo-ink" cx={x + dx} cy={26.5 + dy} rx={4.5} ry={6.5} /><circle className="hp-logo-glint" cx={x + dx + 1.4} cy={24.1 + dy} r={1.6} /></g>);
const EYES: Record<Mood, ReactNode> = {
  hello: looking(0, 0),
  thinking: looking(1.6, -1.8),
  done: <path className="hp-logo-line" d="M17 29q5.5-8 11 0M37 29q5.5-8 11 0" />,
  asleep: <path className="hp-logo-line" d="M17 26q5.5 6 11 0M37 26q5.5 6 11 0" />,
  oops: <><circle className="hp-logo-ink" cx={22.5} cy={26.5} r={3.2} /><circle className="hp-logo-ink" cx={42.5} cy={26.5} r={3.2} /><path className="hp-logo-line" d="M17.5 18.5l7-2.5M47.5 18.5l-7-2.5" /></>,
};
const MOUTH: Record<Mood, ReactNode> = {
  hello: <path className="hp-logo-line" d="M27 38q5.5 6.5 11 0" />,
  thinking: <circle className="hp-logo-ink" cx={35.5} cy={41} r={2.6} />,
  done: <><path className="hp-logo-ink" d="M25 37.5h15a7.5 7.5 0 01-15 0z" /><path className="hp-logo-blush" d="M28.5 43a4.6 3.4 0 018 0 7.5 7.5 0 01-8 0z" /></>,
  asleep: <path className="hp-logo-line" d="M30 39.5h5" />,
  oops: <path className="hp-logo-line" d="M27.5 42q2.5-4 5-1.5t5-1" />,
};

export function HelperLogo({ size = 40, mood = "hello" }: { size?: number; mood?: Mood }) {
  return (
    <svg className="hp-logo" data-mood={mood} width={size} height={size} viewBox="0 -2 66 66" aria-hidden="true" focusable="false">
      <path className="hp-logo-body" d="M20 5h25a17 17 0 0117 17v15a17 17 0 01-17 17H25L11.5 61.5c-2 1.1-3.9-.4-3.5-2.5l1.5-9.5A17 17 0 013 37V22A17 17 0 0120 5z" />
      <g className="hp-logo-blush"><ellipse cx="13.5" cy="37" rx="4" ry="2.9" /><ellipse cx="51.5" cy="37" rx="4" ry="2.9" /></g>
      <g className="hp-logo-eyes">{EYES[mood]}</g>
      {MOUTH[mood]}
      <rect className="hp-logo-tile" x="47" y="-2" width="18" height="18" rx="6.5" />
      <path className="hp-logo-line" d="M56 3v8M52 7h8" />
    </svg>
  );
}

/** The face as the picture beside the Helper page's title. */
export const HelperMark = () => <HelperLogo size={40} />;
