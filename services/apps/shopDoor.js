// The shop's door to the app store (platform plan 26.5): a shop's own server asks, for an admin signed in to its admin,
// which apps are installed, what the store offers, and to remove one (Settings › Apps). The shop proves who it is with
// its service key, like the email, domain and Google doors: `X-Shop-Id` + `Authorization: Bearer <service key>`, body
// { op, args }. The shop has already checked that the person is one of its admins.
//
//   apps.installed               { apps: [{ appId, name, tagline, category, permissions, installedAt, supportEmail, website }] }
//   apps.store  { category? }    { apps: [...store copy], categories: [{ id, name }] }
//   apps.remove { appId, by }    { removed: true }   the app's key stops working at once; `by` is the admin's email
//   apps.connections             { apps: { [our app]: { state, counts, count?, lastAt?, problem?, ... } } }  (services/connectors/states.js)
//   apps.connect { app, values, by }, apps.choose { app, choice, by }, apps.test { app }, apps.disconnect { app, by }
//                                the app's new state (services/connectors/connectors.js); the shop let only its owner ask
//   apps.again { app, key? }     the app's new state and { said: { sent, gone, waiting, failed } }: one order that didn't go, or all
//   apps.phrase { app }          { phrase }   what Another app checks our messages with
//   help.*                       Help pages written in the control room (control-room/helpPages.js `shopSide`), when `help` is passed in
//   shippo.*                     Connect Shippo (services/shippo/link.js), when `shippo` is passed in
//
// Our own apps carry `own` (their short name) in both lists, so the shop can match them to its own pages.
//
//   createAppShopDoor({ registry, installs, makers, connections?, connectors?, shippo?, help? })  ->  shopCall(request)
import { serviceKeyMatches } from "../email/http.js";
import { SignupError } from "../../signup/signup.js";
import { ownAppNameOf } from "./ownApps.js";

const header = (headers, name) => {
  const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
  return typeof found?.[1] === "string" ? found[1] : "";
};

export function createAppShopDoor({ registry, installs, makers, connections = null, connectors = null, shippo = null, help = null }) {
  const named = (app) => { const own = ownAppNameOf(app.appId); return own ? { ...app, own } : app; };
  const OPS = {
    ...(help ?? {}),
    "apps.installed": async (shopId) => ({ apps: (await installs.installedOn(shopId)).map(named) }),
    "apps.connections": async (shopId) => ({ apps: connections ? await connections.statesFor(shopId) : {} }),
    "apps.store": async (_shopId, args) => {
      const category = typeof args.category === "string" ? args.category : undefined;
      const { categories } = makers.permissions();
      const list = await makers.storeList({ category });
      return { ...list, apps: list.apps.map(named), categories };
    },
    "apps.remove": async (shopId, args) => {
      if (typeof args.appId !== "string" || !args.appId) throw new SignupError(400, "Pick an app.");
      return installs.removeForShop(shopId, args.appId, typeof args.by === "string" ? args.by : "");
    },
    ...(connectors ? {
      "apps.connect": async (shopId, args) => ({ connection: await connectors.connect(shopId, args.app, args.values, args.by) }),
      "apps.signIn": async (_shopId, args, row) => connectors.signIn(row, args.app, args.returnUrl),
      "apps.finish": async (shopId, args) => ({ connection: await connectors.finish(shopId, args.app, args.ticket, args.by) }),
      "apps.choose": async (shopId, args) => ({ connection: await connectors.choose(shopId, args.app, args.choice) }),
      "apps.test": async (shopId, args) => ({ connection: await connectors.test(shopId, args.app) }),
      "apps.disconnect": async (shopId, args) => ({ connection: await connectors.disconnect(shopId, args.app, args.by) }),
      "apps.again": async (shopId, args) => ({ connection: await connectors.again(shopId, args.app, typeof args.key === "string" ? args.key : undefined) }),
      "apps.phrase": async (shopId, args) => connectors.phrase(shopId, args.app),
    } : {}),
  };

  return {
    async shopCall(request = {}) {
      const shopId = header(request.headers, "x-shop-id");
      const row = shopId ? await registry.getShop(shopId) : null;
      // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
      if (!row || !serviceKeyMatches(header(request.headers, "authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) {
        throw new SignupError(401, "This shop can't reach the app store.");
      }
      if (row.status === "abandoned") throw new SignupError(403, "This shop is closed.");
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const args = body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {};
      if (shippo && typeof body.op === "string" && body.op.startsWith("shippo.")) return shippo.op(row, body.op, args);
      const op = Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
      if (!op) throw new SignupError(400, "Unknown call.");
      return op(shopId, args, row);
    },
  };
}
