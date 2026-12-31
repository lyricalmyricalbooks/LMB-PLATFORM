// The copy of what Colophon holds about one person, which the terms let anybody ask for (privacyDesk.js): as a page to read
// first, and as the end of the email that answers them. In English or French. What they typed stays as they typed it.
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const COPY = Object.freeze({
  en: {
    roles: { owner: "Owner", staff: "Staff", author: "Author", bookkeeper: "Bookkeeper", helper: "Helper" }, lost: "This part couldn’t be read just now. Ask us for it.", closed: " (closed)",
    account: "Your account", since: (d) => `An account, since ${d}`, name: "Your name", email: "Your email address", blocked: (who, d) => `We don’t open a shop for ${who}, since ${d}`, all: (domain) => `anybody at ${domain}`, you: "this address",
    line: "The waiting list", lineSince: (d) => `On it since ${d}`, shops: "Shops you are part of", none: "None.", told: "What you told us when you signed up", unnamed: "A shop with no name yet",
    terms: "When you agreed to our terms", agreed: (d, v, from) => `${d}, the version of ${v}${from ? `, from the network address ${from}` : ""}`, signed: "Where you signed in", device: (b, f, l) => `${b}, first on ${f}, last on ${l}`,
    asked: "What you asked us, and what we wrote back", us: "we wrote", they: "you wrote", reports: "Shops you told us about", moves: "Accounts asked to be moved", move: (d, a, b) => `${d}: from ${a} to ${b}`,
    bills: "Your plan", card: "Card", role: "You help run Colophon", apps: "Apps you made", stories: "What you said about your shop for our website", shown: "on our website",  asks: "Invites we sent you", team: (shop, d) => `To ${shop}’s team, ${d}`, invited: (d) => `To start a shop, ${d}`, before: "Privacy requests you made", request: (d) => `On ${d}`,
    mail: "Emails we sent you", failed: " (it couldn’t be delivered)", notes: "Notes we keep about you",
    last: "Your card number is with our payment company. We see only its brand, its last four numbers and when it runs out. Your bills are on your account page. What your shop holds (its products, orders and customers) is yours: download it from your shop’s Settings.",
    title: (platform) => `What ${platform} holds about you`, made: (d) => `Made on ${d}.`,
    questions: {},
  },
  fr: {
    roles: { owner: "Propriétaire", staff: "Équipe", author: "Auteur", bookkeeper: "Comptable", helper: "Aide" }, lost: "Cette partie n’a pas pu être lue. Demandez-la-nous.", closed: " (fermée)",
    account: "Votre compte", since: (d) => `Un compte, depuis le ${d}`, name: "Votre nom", email: "Votre adresse courriel", blocked: (who, d) => `Nous n’ouvrons pas de boutique pour ${who}, depuis le ${d}`, all: (domain) => `les adresses de ${domain}`, you: "cette adresse",
    line: "La liste d’attente", lineSince: (d) => `Vous y êtes depuis le ${d}`, shops: "Vos boutiques", none: "Rien.", told: "Ce que vous nous avez dit à l’inscription", unnamed: "Une boutique sans nom",
    terms: "Quand vous avez accepté nos conditions", agreed: (d, v, from) => `${d}, la version du ${v}${from ? `, depuis l’adresse réseau ${from}` : ""}`, signed: "Vos connexions", device: (b, f, l) => `${b}, la première le ${f}, la dernière le ${l}`,
    asked: "Vos questions et nos réponses", us: "nous avons écrit", they: "vous avez écrit", reports: "Les boutiques que vous nous avez signalées", moves: "Les comptes à déplacer", move: (d, a, b) => `${d} : de ${a} à ${b}`,
    bills: "Votre forfait", card: "Carte", role: "Vous aidez à gérer Colophon", apps: "Vos applications", stories: "Ce que vous avez dit de votre boutique pour notre site", shown: "sur notre site",  asks: "Nos invitations", team: (shop, d) => `À l’équipe de ${shop}, le ${d}`, invited: (d) => `À ouvrir une boutique, le ${d}`, before: "Vos demandes sur vos renseignements", request: (d) => `Le ${d}`,
    mail: "Les courriels que nous vous avons envoyés", failed: " (non livré)", notes: "Nos notes à votre sujet",
    last: "Votre numéro de carte est chez notre société de paiement. Nous ne voyons que sa marque, ses quatre derniers chiffres et sa date d’expiration. Vos factures sont sur la page de votre compte. Ce que contient votre boutique (produits, commandes, clients) vous appartient : téléchargez-le depuis ses réglages.",
    title: (platform) => `Ce que ${platform} conserve à votre sujet`, made: (d) => `Fait le ${d}.`,
    questions: { "Your name": "Votre nom", "Your business": "Votre entreprise", "What you do today": "Ce que vous faites aujourd’hui", Country: "Pays", "What you sell": "Ce que vous vendez", "Where you sold before": "Où vous vendiez avant", "The plan you looked at": "Le forfait qui vous intéressait", "Where you heard of us": "Comment vous nous avez connus", "A website you designed": "Un site que vous avez dessiné" },
  },
});

/** Everything held about one person, part by part, in their language. `person` is peopleDesk.everything's answer. */
export function copyParts(person, { french = false } = {}) {
  const w = COPY[french ? "fr" : "en"];
  const day = (iso) => (iso ? String(iso).slice(0, 10) : "?");
  const answers = (said) => said.map(([question, answer]) => `${w.questions[question] ?? question}: ${answer}`);
  const part = (title, items, { always = false } = {}) => (items === null ? { title, items: [w.lost] } : items.length ? { title, items } : always ? { title, items: [w.none] } : null);
  return [
    part(w.account, [person.hasAccount ? w.since(day(person.joinedAt)) : null, person.name ? `${w.name}: ${person.name}` : null, `${w.email}: ${person.email}`,
      person.block ? w.blocked(person.block.what === "domain" ? w.all(person.block.value) : w.you, day(person.block.at)) : null, person.role ? w.role : null, person.block === null || person.role === null ? w.lost : null].filter(Boolean)),
    part(w.line, person.waitingList === null ? null : person.waitingList ? [w.lineSince(day(person.waitingList.at)), ...answers(person.waitingList.said)] : []),
    part(w.shops, person.shops?.map((shop) => `${shop.name}: ${w.roles[shop.role] ?? shop.role}${shop.open ? "" : w.closed}`) ?? null, { always: true }),
    part(w.bills, person.plans?.map((one) => [`${one.name}: ${one.plan || "?"}, ${one.status || "?"}`, one.email ? `${w.email}: ${one.email}` : null, one.card ? `${w.card}: ${one.card}` : null].filter(Boolean).join("\n")) ?? null),
    part(w.told, person.setups?.map((one) => [`${one.name || w.unnamed}, ${day(one.at)}`, ...answers(one.said)].join("\n")) ?? null),
    part(w.terms, person.agreements?.map((a) => w.agreed(day(a.at), a.version, a.from)) ?? null, { always: true }),
    part(w.signed, person.devices?.map((d) => w.device(d.browser, day(d.firstSeenAt), day(d.lastSeenAt))) ?? null, { always: true }),
    part(w.asked, person.talks?.flatMap((talk) => talk.messages.map((m) => `${talk.subject}, ${day(m.at)}, ${m.from === "support" ? w.us : w.they}:\n${m.body}`)) ?? null, { always: true }),
    part(w.reports, person.reports?.map((r) => `${day(r.at)}: ${r.shop}\n${r.words}`) ?? null),
    part(w.moves, person.recoveries?.map((r) => w.move(day(r.at), r.from, r.to)) ?? null),
    part(w.apps, person.apps ?? null),
    part(w.stories, person.stories?.map((s) => `${day(s.at)}, ${s.shop}${s.shown ? `, ${w.shown}` : ""}${s.words ? `\n${s.words}` : ""}${s.person || s.place ? `\n${[s.person, s.place].filter(Boolean).join(", ")}` : ""}`) ?? null),
    part(w.asks, person.invites?.map((one) => (one.shop ? w.team(one.shop, day(one.at)) : w.invited(day(one.at)))) ?? null),
    part(w.before, person.requests?.map((one) => w.request(day(one.askedOn))) ?? null),
    part(w.mail, person.mail?.map((m) => `${day(m.at)}: ${m.subject || m.words}${m.sent ? "" : w.failed}`) ?? null, { always: true }),
    part(w.notes, person.notes?.map((note) => `${day(note.at)}: ${note.words}`) ?? null, { always: true }),
  ].filter(Boolean);
}

/** The same, as one plain page anybody can open. */
export function copyPage({ person, name, madeOn, platform, french = false }) {
  const w = COPY[french ? "fr" : "en"];
  return `<!doctype html><html lang="${french ? "fr" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(w.title(platform))}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}h2{margin-top:2rem}li{margin:.4rem 0;overflow-wrap:anywhere;white-space:pre-wrap}</style>
<h1>${escape(w.title(platform))}</h1><p>${escape(name || person.name || person.email)}, ${escape(person.email)}. ${escape(w.made(madeOn))}</p>
${copyParts(person, { french }).map((part) => `<h2>${escape(part.title)}</h2><ul>${part.items.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>`).join("\n")}
<p>${escape(w.last)}</p></html>`;
}

/** The same, as lines at the end of the email that answers them. */
export const copyLines = (person, { platform, french = false }) => {
  const w = COPY[french ? "fr" : "en"];
  return [`${w.title(platform)}:`, ...copyParts(person, { french }).flatMap((part) => [part.title, ...part.items.map((item) => `• ${item}`)]), w.last];
};
