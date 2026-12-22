import type { AppUpdate } from "../appUpdates";

export default {
  id: "help-in-helper",
  date: "2026-12-22",
  title: "Ask how to do things in the helper chat",
  summary:
    "Where the helper is on, ask it how to do something and it answers from the help pages, with a button to the right place and a way to ask a person. These answers don't count toward your monthly limit. The Help page has a new Ask the helper button, and works as before if the helper is off.",
  links: [{ label: "Open the helper", tab: "helper" }],
} satisfies AppUpdate;
