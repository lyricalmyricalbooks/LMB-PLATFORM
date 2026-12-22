// The control room's sign-in in plain words: Google, and nothing after it (22 December 2026, Julian: "I don't want to use
// the authenticator app thing, just a google sign in is fine"). Each failure gets its own message, so a blocked window, a
// lost connection and a wrong account never read the same. Pure functions: app.js shows the words,
// control-room/signInSteps.test.js checks them.

/** What to say when the Google window doesn't finish (null: say nothing, the person closed it on purpose). */
export function googleProblem(code) {
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || code === "auth/user-cancelled") return null;
  if (code === "auth/popup-blocked") return "Chrome blocked the Google window. Allow pop-ups for this page, or press the button again.";
  if (code === "auth/network-request-failed") return "The internet connection dropped. Check it, then sign in again.";
  if (code === "auth/too-many-requests") return "Too many tries in a row. Wait a minute, then sign in again.";
  if (code === "auth/unauthorized-domain") return "This address isn't allowed to sign in. Open the control room from its usual address.";
  if (code === "auth/multi-factor-auth-required") return "This account still asks for an authenticator code. It is being taken off. Try again in a few minutes.";
  return "Google sign-in didn't finish. Try again.";
}

/**
 * What the sign-in card says when the room refused a signed-in person (the server's message from load()), or null when
 * the message isn't about signing in.
 */
export function roomRefusal(message) {
  const text = String(message ?? "");
  if (/Google sign-in only/i.test(text)) return "Sign in with Google to open the control room. An emailed link doesn't work here.";
  if (/hours old/i.test(text)) return "Your sign-in ran out after 12 hours, to keep the room safe. Sign in again.";
  if (/platform admins only/i.test(text)) return "That Google account isn't a control-room account. Sign in with the platform owner's account.";
  return null;
}
