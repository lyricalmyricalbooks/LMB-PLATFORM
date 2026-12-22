// "This is a gift" as it arrives from checkout (src/app/features/site/gift.ts): a tick and an optional message.
"use strict";

function giftOf(source) {
  if (source?.gift !== true) return {};
  const message = typeof source.giftMessage === "string" ? source.giftMessage.trim().slice(0, 500) : "";
  return { gift: true, ...(message ? { giftMessage: message } : {}) };
}

module.exports = { giftOf };
