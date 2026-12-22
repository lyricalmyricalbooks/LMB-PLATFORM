import type { AppUpdate } from "../appUpdates";

export default {
  id: "helper-writes",
  date: "2026-12-22",
  title: "Writing help now happens in the helper chat",
  summary:
    "Where the helper is on, the writing buttons on a product open the chat, so you read the words before using them. The chat also lets you pick the product for a packing slip line it didn't know, choose which message to answer, and keeps the conversation if you reload. You can also turn the helper on or off, set its monthly limit and see what it cost from the Helper tab.",
  links: [{ label: "Open the helper", tab: "helper" }],
} satisfies AppUpdate;
