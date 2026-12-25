import type { AppUpdate } from "../appUpdates";

export default {
  id: "web-address-round-two",
  date: "2026-12-25",
  title: "Connecting your own web address is easier to get right",
  summary: "The lines to copy are now drawn like the form at GoDaddy, Namecheap, Cloudflare, Porkbun and IONOS, with the words to press in order. We tell you when nobody owns the address you typed, and when a line went in with a small mistake. You can swap a mistyped address for the right one, and copy the instructions into any chat. Tried with practice addresses, not yet with a real one.",
  links: [{ label: "Open web address", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
