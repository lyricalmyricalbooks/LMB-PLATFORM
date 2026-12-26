// What somebody can report a shop for, on the public form (site/pages/report.js), and what the control room's desk calls
// it (control-room/ui/reportsPage.js). `first` ones are looked at before the rest.
export const OTHER = "other";
export const REPORT_KINDS = Object.freeze([
  { id: "order", en: "My order never came, or isn’t what I paid for", fr: "Ma commande n’est pas arrivée ou n’est pas ce que j’ai payé", desk: "An order went wrong" },
  { id: "copied", en: "It copied my work", fr: "Elle a copié mon travail", desk: "Copied someone’s work" },
  { id: "not-allowed", en: "It sells something that isn’t allowed", fr: "Elle vend quelque chose d’interdit", desk: "Sells something not allowed", first: true },
  { id: "pretends", en: "It pretends to be someone else", fr: "Elle se fait passer pour quelqu’un d’autre", desk: "Pretends to be someone else", first: true },
  { id: "harm", en: "It’s hateful or could hurt someone", fr: "Son contenu est haineux ou pourrait blesser quelqu’un", desk: "Hateful or could hurt someone", first: true },
  { id: OTHER, en: "Something else", fr: "Autre chose", desk: "Something else" },
]);
