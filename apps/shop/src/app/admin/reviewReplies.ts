// Ready-made public replies to a review, by how many stars it has (Reviews › Reply). Pure.
export type ReviewReply = { name: string; body: string };
export function reviewReplies(review: { rating?: number; authorName?: string; body?: string }): ReviewReply[] {
  const first = String(review.authorName || "").trim().split(/\s+/)[0] || "";
  // "A. Reader", "Anonymous" and the like aren't names to greet someone by.
  const hi = first.length > 1 && !/[.@\d]/.test(first) && !/^(anonymous|guest|a|the)$/i.test(first) ? `, ${first}` : "";
  const stars = Number(review.rating) || 0;
  if (stars >= 4) return [
    { name: "Say thank you", body: `Thank you${hi}! It means a lot that you took the time to write this.` },
    { name: "See you again", body: `Thank you${hi}. We're so glad you like it, and we hope to see you again soon.` },
  ];
  return [
    { name: "Offer to help", body: `Thank you for telling us${hi}. We'd like to put this right: please write to us and we'll sort it out with you.` },
    { name: "Say sorry", body: `We're sorry this wasn't what you hoped for${hi}. We've read what you wrote and will use it to do better.` },
    ...(stars === 3 ? [{ name: "Ask what's missing", body: `Thank you for the honest words${hi}. If you have a moment, write and tell us what would have made it a five.` }] : []),
  ];
}
