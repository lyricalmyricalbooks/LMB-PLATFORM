import { createLucideIcon } from "lucide-react";

/** The helper's face as a line icon, for the menus: the same bubble as HelperLogo. */
export const HelperIcon = createLucideIcon("helper", [
  ["path", { d: "M8 3h8a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5H9l-4.5 3 .6-4A5 5 0 0 1 3 13V8a5 5 0 0 1 5-5z", key: "bubble" }],
  ["path", { d: "M9 8.5v1.5M15 8.5v1.5", key: "eyes" }],
  ["path", { d: "M10 13.2q2 1.6 4 0", key: "smile" }],
]);
