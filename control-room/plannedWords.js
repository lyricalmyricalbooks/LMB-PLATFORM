// The words planned work is told with (plannedWork.js on the server, ui/plannedWorkUi.js in the browser).
/** What shops will notice: [the choice in the control room, what is said in English, in French]. */
export const NOTICE_WORDS = Object.freeze({
  admin: ["The admin is slow or closed", "The shop admin may be slow or closed. Shops’ websites and checkout keep working.", "L’administration peut être lente ou fermée. Les sites et la caisse des boutiques continuent de fonctionner."],
  checkout: ["Shoppers can’t pay", "Shoppers may not be able to pay. Everything else keeps working.", "Les clients pourraient ne pas pouvoir payer. Tout le reste continue de fonctionner."],
  websites: ["Websites are slow or closed", "Shops’ websites may be slow or closed.", "Les sites des boutiques peuvent être lents ou fermés."],
  emails: ["Emails arrive late", "Emails may arrive late. None are lost.", "Les courriels peuvent arriver en retard. Aucun n’est perdu."],
  other: ["Something else", "", ""],
});
