// Sign in with a six-digit code (Customer accounts plan, stage 2). A customer types their email on the shop's website,
// gets a code by email and types it back. It works on any device: the code belongs to the page that asked for it, never
// to a link that has to be opened in the right browser.
//
//   signInCodeSend   { email, lang }     -> { ok, id }            always the same answer, whoever's address it is
//   signInCodeCheck  { id, email, code } -> { ok, link }          the page finishes with signInWithEmailLink(email, link)
//
// The right code buys Firebase's own one-time sign-in link for that address (Admin SDK), so the account, its uid and its
// "verified email" are exactly what they were with an emailed link, and no custom sign-in tokens are ever made here.
//
// Guessing: a code lives ten minutes and takes five tries, then it is dead. The tries hang on the request's own id, which
// only the page that asked knows, so nobody can spend someone else's tries. Sends are limited per connection, per address
// and per shop a day (all shops share one mailbox). Only a keyed hash of the code is kept (`sign-in-codes`, server only).
// The owner's and the team's addresses never get a code: a six-digit code is a smaller lock than the admin should have,
// so their email says to use Google, and the page looks the same to whoever is asking.
const crypto = require("crypto");

const normEmail = value => String(value ?? "").trim().toLowerCase();
const PUBLIC_SIGN_IN_ACTIONS = Object.freeze(["signInCodeSend", "signInCodeCheck"]);
const MINUTE = 60_000;
const CODE_MS = 10 * MINUTE;
const MAX_TRIES = 5;
const SENDS = {
  connection: { max: 12, windowMs: 10 * MINUTE },
  address: { max: 5, windowMs: 30 * MINUTE },
  addressDay: { max: 12, windowMs: 24 * 60 * MINUTE },
  shopDay: { max: 400, windowMs: 24 * 60 * MINUTE },
};
const CHECKS = { max: 40, windowMs: 10 * MINUTE };
const EMAIL = /^[^\s@/<>,;"]+@[^\s@/<>,;"]+\.[^\s@/<>,;"]{2,}$/;
const ID = /^[a-f0-9]{48}$/;

/** What is kept in place of the code: useless without the id, the address and the salt together. */
const codeHash = ({ id, email, code, salt }) => crypto.createHmac("sha256", String(salt)).update(`${id}|${normEmail(email)}|${code}`).digest("hex");
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

const WORDS = {
  en: {
    subject: shop => `Your code for ${shop}`, title: "Your sign-in code",
    lead: shop => `Type this code on ${shop}'s website to sign in.`, note: "It works for 10 minutes. If you didn't ask for it, ignore this email and nothing happens.",
    teamSubject: shop => `Signing in to ${shop}`, teamTitle: "Use Google to sign in",
    team: shop => `Someone, probably you, asked for a sign-in code for ${shop}. This address helps run the shop, so it signs in with Google instead: choose Continue with Google on the sign-in page.`,
  },
  fr: {
    shop: "la boutique",
    subject: shop => `Votre code pour ${shop}`, title: "Votre code de connexion",
    lead: shop => `Tapez ce code sur le site de ${shop} pour vous connecter.`, note: "Il est valable 10 minutes. Si vous n'avez rien demandé, ignorez ce courriel et il ne se passera rien.",
    teamSubject: shop => `Connexion à ${shop}`, teamTitle: "Connectez-vous avec Google",
    team: shop => `Quelqu'un, sans doute vous, a demandé un code de connexion pour ${shop}. Cette adresse aide à gérer la boutique et se connecte donc avec Google : choisissez Continuer avec Google sur la page de connexion.`,
  },
  es: {
    shop: "la tienda",
    subject: shop => `Tu código para ${shop}`, title: "Tu código de acceso",
    lead: shop => `Escribe este código en la web de ${shop} para iniciar sesión.`, note: "Vale durante 10 minutos. Si no lo has pedido, ignora este correo y no pasará nada.",
    teamSubject: shop => `Acceso a ${shop}`, teamTitle: "Entra con Google",
    team: shop => `Alguien, seguramente tú, ha pedido un código de acceso para ${shop}. Esta dirección ayuda a llevar la tienda, así que entra con Google: elige Continuar con Google en la página de acceso.`,
  },
  de: {
    shop: "den Shop",
    subject: shop => `Dein Code für ${shop}`, title: "Dein Anmeldecode",
    lead: shop => `Gib diesen Code auf der Website von ${shop} ein, um dich anzumelden.`, note: "Er gilt 10 Minuten. Wenn du ihn nicht angefordert hast, ignoriere diese E-Mail einfach.",
    teamSubject: shop => `Anmeldung bei ${shop}`, teamTitle: "Melde dich mit Google an",
    team: shop => `Jemand, vermutlich du, hat einen Anmeldecode für ${shop} angefordert. Diese Adresse hilft, den Shop zu führen, und meldet sich deshalb mit Google an: Wähle auf der Anmeldeseite Weiter mit Google.`,
  },
};

/** The email with the code, or the one that points the shop's own people to Google. */
function codeEmail({ code = "", lang = "en", look, escapeHtml, risoLayout }) {
  const w = WORDS[lang] || WORDS.en;
  const shop = String(look.shopName || "").trim() || (w.shop || "the shop");
  const safe = escapeHtml(shop);
  const inner = code
    ? `<h1>${w.title}</h1><p>${w.lead(safe)}</p><p style="margin:22px 0;font-size:38px;line-height:1.1;font-weight:700;letter-spacing:0.18em;white-space:nowrap;">${code}</p><p>${w.note}</p>`
    : `<h1>${w.teamTitle}</h1><p>${w.team(safe)}</p>`;
  return { subject: code ? w.subject(shop) : w.teamSubject(shop), html: risoLayout(inner, look) };
}

function signInCodeActions({ db, auth, hitLimit, sendEmail, secret, brand, siteLink, isTeamAddress, accountsOn, escapeHtml, risoLayout, now = () => Date.now(), makeCode = newCode }) {
  const codes = () => db.collection("sign-in-codes");
  const fail = (res, status, code) => res.status(status).json({ error: code, code });

  async function send(req, res) {
    const email = normEmail(req.body?.email);
    if (email.length > 254 || !EMAIL.test(email)) return fail(res, 400, "bad_email");
    if (!(await accountsOn())) return fail(res, 409, "accounts_off");
    if (!(await hitLimit(db, "signInCode", req, SENDS.connection))) return fail(res, 429, "too_many");
    if (!(await hitLimit(db, "signInCodeTo", req, SENDS.address, { key: email }))) return fail(res, 429, "too_many");
    if (!(await hitLimit(db, "signInCodeToDay", req, SENDS.addressDay, { key: email }))) return fail(res, 429, "too_many");
    if (!(await hitLimit(db, "signInCodeShop", req, SENDS.shopDay, { key: "shop" }))) return fail(res, 429, "busy");
    const id = crypto.randomBytes(24).toString("hex");
    const team = await isTeamAddress(email);
    const code = team ? "" : makeCode();
    const at = now();
    // A team address gets a record too, with a code nobody has, so the page behaves the same.
    const salt = crypto.randomBytes(16).toString("hex");
    await codes().doc(id).set({
      salt, hash: codeHash({ id, email, code: code || crypto.randomBytes(16).toString("hex"), salt }), tries: 0,
      until: at + CODE_MS, expiresAt: new Date(at + CODE_MS + 60 * MINUTE),
    });
    const mail = codeEmail({ code, lang: Object.hasOwn(WORDS, String(req.body?.lang)) ? req.body.lang : "en", look: await brand(), escapeHtml, risoLayout });
    // Never parked in the retry queue: a code that arrives an hour late only confuses.
    const sent = await sendEmail({ to: email, ...mail, secret: secret(), kind: "signInCode" });
    if (sent === false) return fail(res, 502, "not_sent");
    return res.status(200).json({ ok: true, id });
  }

  async function check(req, res) {
    const id = String(req.body?.id || "");
    const email = normEmail(req.body?.email);
    const code = String(req.body?.code || "").replace(/\D/g, "");
    if (!ID.test(id) || !EMAIL.test(email) || code.length !== 6) return fail(res, 400, "wrong_code");
    if (!(await hitLimit(db, "signInCodeCheck", req, CHECKS))) return fail(res, 429, "too_many");
    const ref = codes().doc(id);
    // One transaction per try: two guesses sent together can't both be counted as one, and a code is used once.
    const outcome = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const kept = snap.exists ? snap.data() : null;
      if (!kept || kept.used || !(Number(kept.until) > now())) return "expired";
      if (Number(kept.tries) >= MAX_TRIES) return "expired";
      if (!same(kept.hash, codeHash({ id, email, code, salt: kept.salt }))) {
        tx.update(ref, { tries: Number(kept.tries) + 1 });
        return Number(kept.tries) + 1 >= MAX_TRIES ? "expired" : "wrong";
      }
      tx.update(ref, { used: true });
      return "ok";
    });
    if (outcome === "wrong") return fail(res, 400, "wrong_code");
    if (outcome !== "ok") return fail(res, 410, "expired");
    // Asked again here, in case the address joined the team after the code went out.
    if (await isTeamAddress(email)) return fail(res, 410, "expired");
    const link = await auth().generateSignInWithEmailLink(email, { url: siteLink("/account"), handleCodeInApp: true });
    return res.status(200).json({ ok: true, link });
  }

  async function handlePublic(req, res) {
    res.set?.("Cache-Control", "private, no-store");
    try {
      return await (req.body?.action === "signInCodeCheck" ? check : send)(req, res);
    } catch (err) {
      console.error("Sign-in code failed:", err?.message || err);
      return fail(res, 502, req.body?.action === "signInCodeCheck" ? "failed" : "not_sent");
    }
  }
  return { handlePublic };
}

module.exports = { signInCodeActions, codeEmail, PUBLIC_SIGN_IN_ACTIONS, MAX_TRIES, CODE_MS };
