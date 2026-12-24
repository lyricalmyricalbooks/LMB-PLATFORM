// The small picture of each kind of question: Colophon shapes in the tile colours, never a photo.
import type { ReactNode } from "react";
import type { QuestionKind } from "../../../shared/checkoutQuestions";

const ink = "var(--rp-on-tile)";
export const KIND_ART: Record<QuestionKind, ReactNode> = {
  date: <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill={ink} /><rect x="5" y="11" width="22" height="16" rx="3" fill="var(--rp-tile-mint)" /><circle cx="20" cy="20" r="4" fill={ink} /></svg>,
  text: <svg viewBox="0 0 32 32" aria-hidden="true"><rect y="4" width="32" height="24" rx="7" fill="var(--rp-tile-lilac)" /><rect x="6" y="14" width="13" height="4" rx="2" fill={ink} /><rect x="22" y="9" width="3" height="14" rx="1.5" fill={ink} /></svg>,
  pick: <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="9" rx="4.5" fill="var(--rp-tile-apricot)" /><rect y="11.5" width="32" height="9" rx="4.5" fill={ink} /><rect y="23" width="32" height="9" rx="4.5" fill="var(--rp-tile-apricot)" /><circle cx="5" cy="16" r="2.2" fill="var(--rp-tile-apricot)" /></svg>,
  yes: <svg viewBox="0 0 32 32" aria-hidden="true"><rect y="7" width="32" height="18" rx="9" fill={ink} /><circle cx="23" cy="16" r="6" fill="var(--rp-tile-mint)" /></svg>,
  long: <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--rp-tile-sky)" /><rect x="6" y="8" width="20" height="4" rx="2" fill={ink} /><rect x="6" y="15" width="16" height="4" rx="2" fill={ink} /><rect x="6" y="22" width="9" height="4" rx="2" fill={ink} /></svg>,
  other: <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--rp-tile-apricot)" /><circle cx="8" cy="16" r="3" fill={ink} /><circle cx="16" cy="16" r="3" fill={ink} /><circle cx="24" cy="16" r="3" fill={ink} /></svg>,
};
