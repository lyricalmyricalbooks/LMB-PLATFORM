// A marketplace saying no. `code` is one of ours (marketplaces.js words it for the owner); `said` is the company's own words.
export class MarketError extends Error {
  constructor(status, code = null, said = "", { lost = false } = {}) {
    super(said || code || "the marketplace refused");
    this.name = "MarketError";
    Object.assign(this, { status, code, said, lost });
  }
}
