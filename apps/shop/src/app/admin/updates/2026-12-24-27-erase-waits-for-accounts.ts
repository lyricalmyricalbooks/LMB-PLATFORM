import type { AppUpdate } from "../appUpdates";

export default {
  id: "erase-waits-for-accounts",
  date: "2026-12-24",
  title: "Erasing a customer never skips their account",
  summary: "When you erased a customer's details and their sign-in account couldn't be looked up at that moment, the erase went on and said it was done, with the account still there. It now stops and asks you to try again, so nothing is left behind.",
  links: [{ label: "Open Settings", tab: "settings" }],
} satisfies AppUpdate;
