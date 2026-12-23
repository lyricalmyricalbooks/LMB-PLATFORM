/** Flips the page between how it was and how it would be, while a change waits. */
export function BeforeAfter({ side, onSide }: { side: "before" | "after"; onSide: (side: "before" | "after") => void }) {
  return (
    <div className="sh-switch" role="group" aria-label="Compare the page" data-studio-before-after>
      <button type="button" aria-pressed={side === "before"} onClick={() => onSide("before")}>Before</button>
      <button type="button" aria-pressed={side === "after"} onClick={() => onSide("after")}>After</button>
    </div>
  );
}
