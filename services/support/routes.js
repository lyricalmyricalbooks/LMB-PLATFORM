// The support inbox's calls on the platform's one web door (signup/api.js `routes`). Every call is signed in.
//
// For a press (accounts page):
//   POST /api/support/open      { subject, body, shopId?, requestId } -> { ticket }
//   GET  /api/support/mine      -> { tickets }
//   POST /api/support/add       { id, body, requestId? } -> { ticket }
// For platform admins (control room):
//   POST /api/control/support         { status } -> { tickets }
//   POST /api/control/support/answer  { id, body, requestId? } -> { ticket }
//   POST /api/control/support/write   { shopId, subject, body, requestId } -> { ticket, to }: a note to a shop's owner
//   GET  /api/control/support/speed   -> { speed: { minutes, answered } | null }
//   POST /api/control/support/close   { id } -> { ticket }

export function supportRoutes(inbox) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "POST /api/support/open": (claims, request) => inbox.open(claims, body(request)),
    "POST /api/support/mail": (claims, request) => inbox.myMail(claims, body(request)),
    "POST /api/control/support/retry-reply": (claims, request) => inbox.retryReply(claims, body(request)),
    "POST /api/control/support/mail": (claims, request) => inbox.teamMail(claims, body(request)),
    "GET /api/support/mine": (claims) => inbox.mine(claims),
    "POST /api/support/add": (claims, request) => inbox.addTo(claims, body(request)),
    "GET /api/control/support/speed": (claims) => inbox.speed(claims),
    "POST /api/control/support": (claims, request) => inbox.list(claims, body(request)),
    "POST /api/control/support/answer": (claims, request) => inbox.answer(claims, body(request)),
    "POST /api/control/support/write": (claims, request) => inbox.write(claims, body(request)),
    "POST /api/control/support/close": (claims, request) => inbox.close(claims, body(request)),
    "POST /api/control/support/note": (claims, request) => inbox.addInternalNote(claims, body(request)),
    "POST /api/control/support/assign": (claims, request) => inbox.assign(claims, body(request)),
  };
}
