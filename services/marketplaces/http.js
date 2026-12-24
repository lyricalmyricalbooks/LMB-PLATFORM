// The marketplaces service's web doors, hosted on the platform's server at /api/marketplaces (hosted.js).
//   POST     /shop                   a shop's call: `X-Shop-Id` + `Authorization: Bearer <shop service key>`, body { op, args }
//   GET|POST /ebay/closed-accounts   eBay itself, about members who closed their account (notices.js)
export async function handleMarketplaces(request, { service, notices }) {
  const path = String(request?.path ?? "").replace(/\/+$/, "");
  if (path === "/ebay/closed-accounts") return notices(request);
  if (request?.method !== "POST") return { status: 405, body: { error: "Send a POST." } };
  if (path !== "/shop") return { status: 404, body: { error: "No such door." } };
  return service.shopCall({ headers: request.headers, body: request.body });
}
