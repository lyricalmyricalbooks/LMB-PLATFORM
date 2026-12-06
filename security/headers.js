// The safety headers every page of the platform and of every shop sends (plan 13.2). One list, so the hosting files and
// their test agree. Firebase Hosting files are JSON and cannot import this, so `security/headers.test.js` reads each one
// and checks it against this list.
//
// The policy is deliberately the part that cannot break a page: no plug-ins, no foreign <base> tag, no framing by another
// site. A full script allow-list (Stripe, Google sign-in, fonts, Studio embeds) is tried first as Report-Only, and only
// enforced after a quiet watch period, because one wrong entry would stop checkout.
export const CONTENT_POLICY = "object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
export const STRICT_TRANSPORT = "max-age=31536000; includeSubDomains";
export const STRICT_TRANSPORT_PRELOAD = "max-age=31536000; includeSubDomains; preload";
export const PLATFORM_STRICT_CSP = [
  "default-src 'self'",
  "script-src 'self' https://apis.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://securetoken.googleapis.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");
export const STOREFRONT_CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.stripe.com https://*.squarecdn.com https://www.paypal.com https://apis.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://api.stripe.com https://connect.squareup.com https://www.paypal.com",
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://www.paypal.com",
  "object-src 'none'",
  "base-uri 'self'",
  "report-uri /api/internal/csp-report",
].join("; ");

/** The headers every page gets, by who owns the page. `framing` is the old X-Frame-Options value. */
export function safetyHeaders({ camera = false, framing = "SAMEORIGIN", policy = true } = {}) {
  const headers = [
    { key: "Strict-Transport-Security", value: STRICT_TRANSPORT },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: framing },
    { key: "Content-Security-Policy", value: framing === "DENY" ? CONTENT_POLICY.replace("frame-ancestors 'self'", "frame-ancestors 'none'") : CONTENT_POLICY },
    // Payments stay allowed everywhere (Apple Pay and Google Pay need them); the rest a page never uses is switched off.
    { key: "Permissions-Policy", value: `camera=(${camera ? "self" : ""}), microphone=(), geolocation=(), usb=()` },
  ];
  // The shop sends no content policy at all, on purpose (apps/shop/scripts/hostingConfig.test.ts): Studio's custom code,
  // embeds and Stripe would break. Its framing rule is the header above.
  return policy ? headers : headers.filter((h) => h.key !== "Content-Security-Policy");
}
