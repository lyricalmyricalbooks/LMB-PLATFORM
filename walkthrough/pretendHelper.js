// The walkthrough's stand-in for the AI behind the control room's Ask panel and drafted answers. It reads the same facts
// the real one gets and answers a few common questions by simple rules, so the pages can be tried with nothing real
// behind them. It is never used by the hosted platform (server/world.js).
const jsonLines = (text) => text.split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
const count = (n) => ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"][n] ?? String(n);

function draft(system, asked) {
  const page = system.split(/\n\nPage 1: /)[1]?.split(/\n\nPage 2: /)[0]?.split("\n") ?? [];
  const where = page.find((line) => line.startsWith("Where: "))?.slice(7).split("; ")[0];
  const body = [...page.slice(1, 3).filter((line) => !line.startsWith("Where: ")), where ? `You’ll find it under ${where}.` : ""].filter(Boolean).join(" ");
  return asked && body ? { answered: true, body } : { answered: false, body: "" };
}

function ask(system, asked) {
  const shops = jsonLines(system.split("\n\nMore about the shops")[0]).filter((s) => s.name);
  const here = /looking at the page of (\S+) right now/.exec(system)?.[1];
  const one = shops.find((s) => asked.toLowerCase().includes(s.name.toLowerCase())) ?? (here ? shops.find((s) => s.id === here) : null);
  const write = (list, subject, body) => ({ do: "write", shopIds: list.map((s) => s.id), subject, body });
  if (one) {
    const need = one.needsJulian?.[0];
    return { words: `${one.name} had ${one.ordersLast28Days ?? 0} orders in the last four weeks, against ${one.orders28DaysBefore ?? 0} in the four before.`, shops: [], after: need ? need.replace(/^Asked: /, "They are waiting for an answer about: ") : "Nothing there needs you right now.",
      buttons: [...(need ? [{ do: "fix", shopIds: [one.id] }] : []), ...(here ? [] : [{ do: "open", shopIds: [one.id] }]), write([one], "How is the shop going?", "I had a look at your shop today. Is anything not working the way you hoped? Tell me and I’ll see what I can do.")] };
  }
  if (/sold|sale|sell|order|quiet/i.test(asked)) {
    const quiet = shops.filter((s) => s.state === "live" && (s.ordersLast28Days ?? 0) === 0);
    const first = quiet.find((s) => s.needsJulian);
    return { words: `${count(quiet.length)} of your ${shops.length} shops.`, shops: quiet.map((s) => ({ shopId: s.id, line: s.needsJulian?.[0] ?? (/^\d/.test(s.lastOrder ?? "") ? `Last order on ${s.lastOrder}.` : "No orders in the last 12 weeks.") })),
      after: first ? `I’d start with ${first.name}.` : "", buttons: [...(first ? [{ do: "fix", shopIds: [first.id] }] : []), ...(quiet.length ? [write(quiet, "How is the shop going?", "It has been quiet at your shop this month. Is anything not working the way you hoped? Tell me and I’ll see what I can do.")] : [])] };
  }
  const need = shops.filter((s) => s.needsJulian).slice(0, 4);
  return { words: need.length ? `${count(need.length)} of your ${shops.length} shops need something.` : "Nothing needs you right now.", shops: need.map((s) => ({ shopId: s.id, line: s.needsJulian[0] })), after: "", buttons: need[0] ? [{ do: "fix", shopIds: [need[0].id] }] : [] };
}

export async function pretendAnswer(request) {
  const system = request.systemInstruction.parts[0].text;
  const asked = request.contents.at(-1).parts[0].text;
  return { ok: true, text: JSON.stringify(system.startsWith("You draft an answer") ? draft(system, asked) : ask(system, asked)) };
}
