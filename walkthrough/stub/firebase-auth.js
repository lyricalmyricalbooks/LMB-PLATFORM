// The walkthrough's stand-in for Firebase's sign-in library: "Continue with Google" signs in at once as a made-up
// person, with no window and no Google account. The platform's pages call it exactly as they call the real one.
//
// Who signs in: `?as=person@example.com` on the page, else (outside the control room) whoever signed in last in this browser, else the page's usual
// person: a new press on the sign-up page (nobody has a shop yet, so the form shows), the platform owner in the control
// room (admin@example.com, signed in with Google just now, as the control room asks) and the owner of three made-up
// presses everywhere else.
const KEY = "walkthrough.user";
const PEOPLE = {
  "owner@example.com": { uid: "uid-owner", name: "Ada Owner" },
  "newcomer@example.com": { uid: "uid-newcomer", name: "Nell Newcomer" },
  "admin@example.com": { uid: "uid-admin", name: "Pat Platform", google: true },
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The control room's sign-in isn't remembered, so the other pages keep their own person.
const remember = (value) => { if (location.pathname.startsWith("/control")) return; try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch {} };
const recalled = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
const asked = () => { const as = new URLSearchParams(location.search).get("as"); return as && EMAIL.test(as) ? as.toLowerCase() : ""; };
const usual = () => (location.pathname.startsWith("/signup") ? "newcomer@example.com" : location.pathname.startsWith("/control") ? "admin@example.com" : "owner@example.com");
// The platform owner's pass says it was made with Google, just now (the control room asks for both,
// control-room/controlRoom.js `signInProblem`).
const claimsOf = (email) => ({
  uid: PEOPLE[email]?.uid ?? `uid-${email}`, email, email_verified: true, name: PEOPLE[email]?.name ?? email.split("@")[0],
  ...(PEOPLE[email]?.google ? { firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(Date.now() / 1000) } : {}),
});

const listeners = new Set();
const auth = { currentUser: null };
const userOf = (email) => ({ email, displayName: claimsOf(email).name, getIdToken: async () => JSON.stringify(claimsOf(email)) });
const set = (email) => {
  auth.currentUser = email ? userOf(email) : null;
  remember(email);
  for (const listener of listeners) listener(auth.currentUser);
};

// `?signin=ask` on the control room opens it signed out, to see its sign-in card.
const askSignIn = () => location.pathname.startsWith("/control") && new URLSearchParams(location.search).get("signin") === "ask";

// Someone who signed in before, or who is named in the address, is signed in when the page opens.
// The control room always opens as the platform owner unless the address names someone else.
const first = askSignIn() ? "" : asked() || (location.pathname.startsWith("/control") ? usual() : recalled());
if (first) {
  auth.currentUser = userOf(first);
  remember(first);
}

function says() {
  const text = `Walkthrough: pretend data on this computer. ${auth.currentUser ? `Signed in as ${auth.currentUser.email}.` : "Not signed in: Continue with Google signs in as a made-up person."} Add ?as=name@example.com to the address to be someone else.`;
  const show = () => {
    let note = document.getElementById("walkthrough-note");
    if (!note) {
      note = document.createElement("p");
      note.id = "walkthrough-note";
      note.style.cssText = "position:fixed;left:0;right:0;bottom:0;margin:0;padding:6px 12px;background:#222;color:#fff;font:13px system-ui,sans-serif;text-align:center;z-index:99999";
      document.body.append(note);
    }
    note.textContent = text;
  };
  if (document.body) show();
  else addEventListener("DOMContentLoaded", show);
}

export const getAuth = () => auth;
export class GoogleAuthProvider { setCustomParameters() { return this; } }
export const onAuthStateChanged = (_auth, listener) => {
  listeners.add(listener);
  queueMicrotask(() => { listener(auth.currentUser); says(); });
  return () => listeners.delete(listener);
};
export const signInWithPopup = async () => {
  set(asked() || usual());
  says();
  return { user: auth.currentUser };
};
export const signOut = async () => { set(null); says(); };
export const isSignInWithEmailLink = () => false;
// The two-step parts the account page reads. The walkthrough has no authenticator codes: only the platform owner's
// account shows an app as already on.
export const multiFactor = (user) => ({ enrolledFactors: PEOPLE[user?.email]?.google ? [{ factorId: "totp", displayName: "Authenticator app" }] : [] });
export const getMultiFactorResolver = () => { throw new Error("The walkthrough has no authenticator codes."); };
export const TotpMultiFactorGenerator = { FACTOR_ID: "totp", assertionForSignIn: (_uid, code) => ({ code }) };
// The front door (join/) signs in with the link its code check gives back: here that signs in as the address at once.
export const signInWithEmailLink = async (_auth, email, link) => {
  if (!EMAIL.test(email ?? "") || !String(link ?? "").includes("oobCode=")) throw new Error("That sign-in link isn't one the walkthrough made.");
  set(email.toLowerCase());
  says();
  return { user: auth.currentUser };
};
