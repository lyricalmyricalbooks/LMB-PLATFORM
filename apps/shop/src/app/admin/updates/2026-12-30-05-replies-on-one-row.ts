import type { AppUpdate } from "../appUpdates";

export default {
  id: "replies-on-one-row",
  date: "2026-12-30",
  title: "Ready-made replies fit on one row",
  summary: "Above an answer in Messages, the ready-made replies now stay on one row, so the box you write in sits higher. Those that don't fit are under All replies, which lists every reply, the link to their order and the ones you kept. Before, All replies only showed once you had kept one of your own.",
  links: [{ label: "Open Messages", tab: "messages" }],
} satisfies AppUpdate;
