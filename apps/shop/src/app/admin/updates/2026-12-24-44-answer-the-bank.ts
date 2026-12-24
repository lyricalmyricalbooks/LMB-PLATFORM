import type { AppUpdate } from "../appUpdates";

export default {
  id: "answer-the-bank",
  date: "2026-12-24",
  title: "Answer a customer's bank from the order",
  summary: "When a customer asks their bank for the money back, the order now shows how much, the day to answer by and the proof you already have: the delivery, the receipt, their messages. Add a photo or file, say your side and send it once. If answering costs a fee, you see it before you decide. We email you when the bank asks and when it decides.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
