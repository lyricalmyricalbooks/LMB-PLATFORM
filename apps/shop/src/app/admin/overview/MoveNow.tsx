import { lazy, Suspense, useEffect, useState } from "react";
import { SecondaryButton, SectionCard } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { MoveRecord } from "../move/moveTypes";
import { moveUnderWay } from "../move/resume";

/** Home's line on an old shop still coming over (move/runMove.ts). The move's own code loads only when one is under way. */
const Line = lazy(async () => {
  const { useMove, openMove } = await import("../move/runMove");
  return { default: function MoveLine({ onOpen }: { onOpen: () => void }) {
    const move = useMove();
    useEffect(() => { void openMove(); }, []);
    return move ? <MoveNowCard move={move} onOpen={onOpen} /> : null;
  } };
});

export function MoveNow({ onOpen }: { onOpen: () => void }) {
  // Once shown it stays for this visit, so the owner sees it finish.
  const [on] = useState(moveUnderWay);
  return on ? <Suspense fallback={null}><Line onOpen={onOpen} /></Suspense> : null;
}

export function MoveNowCard({ move, onOpen }: { move: MoveRecord; onOpen: () => void }) {
  const w = useShopWords();
  const { done = 0, of = 0 } = move.parts.products ?? {};
  const words = move.stage === "undoing" ? ["Taking it all back", "Your shop is being put back as it was."]
    : move.stage === "running" ? ["Bringing your shop over", of && done < of ? w(`${done.toLocaleString("en")} of ${of.toLocaleString("en")} books are in. Carry on with something else if you like.`) : "Nearly there. Carry on with something else if you like."]
    : move.stage === "done" ? ["It's all here", "Your old shop has come over."] : null;
  if (!words) return null;
  return (
    <SectionCard title={words[0]} description={words[1]} collapsible={false} actions={<SecondaryButton size="sm" onClick={onOpen}>{move.stage === "done" ? "See how it went" : "See it"}</SecondaryButton>}>
      <span className="rp-sr-only" role="status">{words[0]}</span>
    </SectionCard>
  );
}
