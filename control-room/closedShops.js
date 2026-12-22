// Shops past their date, in the control room (the Shops page): each closed shop whose 90 days are up and whose two
// warnings went, what it still holds, and Delete for good. The closing sweep decides when a shop is due
// (services/billing/closing.js deletionAllowed) and does the deleting; this only lists, counts and asks it to.
//
// Clients:  registry listShops / getShop / recordEvent;  closing deleteNow(shopId);  eraser holds(row), or null while
// deleting isn't switched on (no shared project for real shops).
import { adminOf, ControlError } from "./controlRoom.js";
import { deletionAllowed, DeletionRefused } from "../services/billing/closing.js";

export function createClosedShops({ admins, registry, closing, eraser = null, now = () => new Date() }) {
  const due = (row) => row.shared === true && !row.testShop && row.billing?.access !== "open" && deletionAllowed(row.closing, now().getTime());

  async function dueShop(shopId) {
    const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
    if (!row) throw new ControlError(404, "No shop has that name.");
    if (!eraser) throw new ControlError(503, "Deleting shops isn't switched on here.");
    if (!due(row)) throw new ControlError(409, "That shop isn't due to be deleted.");
    return row;
  }

  return {
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      const shops = (await registry.listShops()).filter(due)
        .sort((a, b) => String(a.closing.deleteAfter).localeCompare(String(b.closing.deleteAfter)))
        .map((row) => ({
          shopId: row.shopId,
          pressName: row.pressName || row.shopId,
          ownerEmail: row.ownerEmail ?? null,
          closedAt: row.closing.closedAt ?? null,
          deleteAfter: row.closing.deleteAfter,
          // The last thing that went wrong, if a delete was tried; the waiting note isn't a problem.
          problem: String(row.closing.problem ?? "").startsWith("deleting: ") ? row.closing.problem.slice("deleting: ".length) : null,
        }));
      return { available: Boolean(eraser), shops };
    },

    async holds(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      return { shopId, holds: await countHeld(await dueShop(shopId)) };
    },

    async remove(claims, { shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await dueShop(shopId);
      const at = now().toISOString();
      await registry.recordEvent(shopId, { id: `closing-${at}-delete-pressed`, source: "control-room", at, what: "delete-pressed", by });
      try {
        await closing.deleteNow(shopId);
      } catch (error) {
        if (error instanceof DeletionRefused) throw new ControlError(409, error.message);
        throw new ControlError(502, `${row.pressName ?? shopId} wasn't fully deleted: ${error.message} Press Delete for good again to finish.`);
      }
      return { shopId, deleted: true };
    },
  };

  async function countHeld(row) {
    try {
      return await eraser.holds(row);
    } catch (error) {
      throw new ControlError(502, `Couldn't count what it holds: ${error.message}`);
    }
  }
}

//   GET  /api/control/closed-shops            shops past their date
//   POST /api/control/closed-shops/holds      { shopId }: what one still holds
//   POST /api/control/closed-shops/delete     { shopId }: delete it for good
export function closedShopsRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/closed-shops": (claims) => desk.list(claims),
    "POST /api/control/closed-shops/holds": (claims, request) => desk.holds(claims, body(request)),
    "POST /api/control/closed-shops/delete": (claims, request) => desk.remove(claims, body(request)),
  };
}
