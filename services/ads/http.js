// The ads service's web door, hosted on the platform's server at /api/ads (hosted.js).
//   POST /shop   a shop's call: `X-Shop-Id` + `Authorization: Bearer <shop service key>`, JSON body { op, args } (ads.js)
export async function handleAds(request, { service }) {
  if (request?.method !== "POST") return { status: 405, body: { error: "Send a POST." } };
  if (String(request.path ?? "").replace(/\/+$/, "") !== "/shop") return { status: 404, body: { error: "No such door." } };
  return service.shopCall({ headers: request.headers, body: request.body });
}
