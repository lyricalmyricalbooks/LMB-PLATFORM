// What a shop's own web address waits for, in words (services/domains/moving.js needsOf). Read by the Web addresses page
// and by the shop's page.
const lines = (n) => (n === 1 ? "one line" : `${n} lines`);
const WAITS = {
  lines: ({ left, seller }) => `The owner still has ${lines(left)} to add${seller ? ` at ${seller}` : ""}.`,
  allow: ({ seller }) => `The owner still has to say yes${seller ? ` at ${seller}` : ""}. It’s one press.`,
  choose: () => "The owner hasn’t said yet what happens to the website that’s there now.",
  switch: ({ seller }) => `Ready at our end. The owner switches it over${seller ? ` at ${seller}` : ""} when they like.`,
  old: ({ left, seller }) => `Something from the old website is in the way: ${lines(left)} to take out${seller ? ` at ${seller}` : ""}.`,
  cloud: () => "Cloudflare’s orange cloud is on, so the padlock can’t be made. The owner turns it grey.",
  locked: () => "It only takes padlocks from another company. The owner adds two lines to let ours in.",
  taken: () => "Another website still has this address. The owner takes it off there first.",
  us: () => "Nothing for the owner to do. The padlock is being made.",
  bought: () => "They went to buy this name and it has an owner now, but it isn’t connected.",
};
/** One sentence, or "" when nothing is known about it. */
export const waitsFor = (needs, seller = null) => (needs && Object.hasOwn(WAITS, needs.kind) ? WAITS[needs.kind]({ left: needs.left ?? 0, seller }) : "");
