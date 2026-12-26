// The kinds of cost in Colophon's books (books.js on the server, ui/booksPage.js in the browser): [words, picture, tint].
// `auto` ones are read, not typed.
export const COST_KINDS = Object.freeze({
  hosting: { words: "Running the platform", mark: "globe", tint: "sky" }, tools: { words: "Tools and AI", mark: "tool", tint: "lilac" }, people: { words: "People", mark: "people", tint: "apricot" },
  ads: { words: "Marketing", mark: "flag", tint: "apricot" }, papers: { words: "Fees and insurance", mark: "shield", tint: "paper" }, other: { words: "Other", mark: "card", tint: "paper" },
  fees: { words: "Stripe’s card fees", mark: "card", tint: "paper", auto: true },
});
