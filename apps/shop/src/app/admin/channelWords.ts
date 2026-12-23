/** The stockroom's channel names, in the words the rest of the admin uses. */
export const CHANNEL_WORDS: Record<string, string> = {
  Website: "Website", "Book Fair": "Fairs and markets", Fair: "Fairs and markets", Event: "Fairs and markets", "In Person": "In person", Consignment: "Stockists", Store: "Stockists", POS: "In person",
  Direct: "In person", Retail: "Shops", Other: "Other",
};
export const channelWords = (chan: string) => CHANNEL_WORDS[chan] || chan;
