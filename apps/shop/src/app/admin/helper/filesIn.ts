import { askAi } from "../aiWriter";
import { sheetKind, type SheetKind } from "../fileKind";
import { shopActionsApi } from "../shopHelper";
import { readProblem, readSpreadsheet } from "../spreadsheetFile";
import { parseCsv } from "../catalogImport";
import type { HelperMessage } from "./chat";
import { helperData } from "./data";
import { fileCosts } from "./fileCosts";
import { heldFile, holdFile } from "./heldFiles";
import { fileData, PRODUCT_TYPES_FOR_AI, photoStart, smallImage, type PhotoRead } from "./photos";
import { priceListCsv } from "./reports";
import { matchLines, stockChoices } from "./slip";

// Any file dropped in the chat goes to the right place (step 10 of "the Helper does everything", 23 December 2026). A
// spreadsheet is told by its headings, in the browser; a picture or PDF by one look (aiWriter.js paperRead). Nothing is
// saved here: a receipt or bill becomes the card a spoken cost gives, a list opens the window that already reads it,
// and what can't be told is asked. No name, email or line of a list goes to the AI.

/** `bank`: a statement as a picture. `other`: nothing here takes it. */
export type PaperKind = "receipt" | "bill" | "delivery" | "price_list" | "product" | "bank";
export type FileKind = Exclude<SheetKind, "unknown"> | PaperKind | "other";
/** A file in the chat. `kind` is empty until the owner says what it is; `waits` while its window hasn't been opened. */
export type FileCard = { held: string; name: string; sheet: boolean; kind: FileKind | ""; lines?: number; waits?: boolean; status?: "in" | "dismissed" };
export type Reply = Omit<HelperMessage, "id" | "from">;

export const SHEET_KINDS: [FileKind, string][] = [["products", "Products"], ["customers", "Customers"], ["orders", "Past orders"], ["money", "Costs or a bank file"], ["discounts", "Discount codes"], ["giftcards", "Gift cards"], ["services", "Services"], ["posts", "Blog posts"], ["other", "Other"]];
export const PAPER_KINDS: [FileKind, string][] = [["receipt", "A receipt"], ["bill", "A bill to pay"], ["delivery", "A packing slip"], ["price_list", "A supplier’s price list"], ["product", "A photo of a product"], ["other", "Other"]];
/** The kinds that open a window to check line by line. */
export const WINDOWS: readonly FileKind[] = ["products", "customers", "orders", "discounts", "giftcards", "services"];

const SHEET = /\.(csv|tsv|txt|xlsx|xlsm|xls|ods|numbers)$/i;
const FEED = /\.(json|xml|rss|atom)$/i;
export const isPaper = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf";
export const isSheet = (f: File) => !isPaper(f) && (SHEET.test(f.name) || /csv|spreadsheet|excel/.test(f.type));
const localToday = () => new Date().toLocaleDateString("en-CA");
const count = (n: number, one: string) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
const NO_BOOKS = "Costs and receipts are kept in your stockroom’s books, which this shop doesn’t have switched on.";
const NOWHERE = "I don’t have a place for that one. I can take receipts, bills, packing slips, price lists, photos of products, bank files, and lists of products, customers, orders, codes, gift cards or services.";

/** The card a spoken request gives, with the file it came from kept for the owner's yes. */
const cardFor = async (request: Record<string, unknown>) => (await shopActionsApi.call({ op: "open", request })).open;

type Facts = { vendor: string; what: string; date: string; due: string; total: string; tax: string; currency: string; number: string };

export async function slipAnswer(file: File): Promise<Reply> {
  const read = (await askAi("slipRead", await fileData(file))) as Record<string, any>;
  if (!read.lines?.length) return { text: "I couldn't find any items on that. Try a straight, well lit photo of the whole page." };
  const products = await helperData.products();
  const lines = matchLines(read.lines, products);
  return { text: "I read the slip. Check the numbers against the box.", stock: { supplier: read.supplier || "", number: read.number || "", date: read.date || "", total: read.total || "", currency: read.currency || "", lines, status: "proposed" as const, problems: [], choices: lines.some((l) => !l.bookId) ? stockChoices(products) : undefined } };
}

/** A new product from one to four photos. The photos are kept in the shop only when a draft comes of them. */
export async function photosAnswer(chosen: File[]): Promise<Reply> {
  const photos = await Promise.all(chosen.map(smallImage));
  const read = (await askAi("productFromPhotos", { kind: "product", photos, types: PRODUCT_TYPES_FOR_AI() })) as unknown as PhotoRead;
  if (!read.title) return { text: "I couldn't tell what this is. A brighter photo with only the product in it usually works." };
  const urls: string[] = [];
  for (const file of chosen) urls.push(await helperData.upload(file));
  return { text: "I filled in a draft from your photos. It isn't saved or in your shop until you say so.", product: photoStart(read, urls) };
}

/** A supplier's price list as a picture or PDF: the products on it, as a file for the Bring in products window. */
export async function priceListAnswer(file: File): Promise<{ text: string; csv?: File }> {
  const read = (await askAi("priceListRead", await fileData(file))) as unknown as { prices: "retail" | "cost" | "unclear"; lines: { name: string; sku: string; price: string; description: string }[] };
  if (!read.lines?.length) return { text: "I couldn't find any products on that. Try a straight, well lit photo of the page, or the supplier's spreadsheet." };
  return {
    csv: new File([priceListCsv(read.lines)], `${file.name.replace(/\.[^.]+$/, "")}.csv`, { type: "text/csv" }),
    text: [
      `I found ${read.lines.length} product${read.lines.length === 1 ? "" : "s"}. They're saved as drafts, so nothing shows in your shop yet.`,
      read.lines.length >= 80 ? "I read the first 80. Send the other pages on their own." : "",
      read.prices === "cost" ? "The list shows what you pay, so I left your prices empty for you to set." : read.prices === "unclear" ? "The list doesn't say if its prices are what you pay or what you charge, so check those first." : "",
    ].filter(Boolean).join(" "),
  };
}

async function receiptAnswer(held: string, facts: Facts, kind: "receipt" | "bill"): Promise<Reply> {
  if (!helperData.keepsBills()) return { text: NO_BOOKS };
  const amount = Number(facts.total), what = [facts.vendor, facts.what].filter(Boolean).join(": ");
  if (!(amount > 0)) return { text: "I can’t read the amount on it. Tell me the cost in words, like “tape, 8 dollars, today”, and once it’s written down add the picture again. I’ll put it on that cost." };
  const money = { amount, ...(facts.currency ? { currency: facts.currency } : {}), file: held };
  if (kind === "bill") {
    const due = facts.due || facts.date || localToday();
    return {
      ...(facts.due ? {} : { text: "It doesn’t say when to pay it by, so I put the day of the bill. You can change that after." }),
      open: await cardFor({ action: "bill.add", supplier: facts.vendor || "Supplier", due, what: facts.what, number: facts.number, ...(facts.date && facts.date <= localToday() ? { bill_day: facts.date } : {}), ...money }),
    };
  }
  // Already written down, and waiting for its receipt: the picture goes on that one, never a second cost.
  const waiting = await helperData.costWaiting(amount, facts.date);
  if (waiting) return { text: "You wrote this one down already, so the receipt goes with it.", open: await cardFor({ action: "expense.receipt", ...waiting, file: held }) };
  const tax = Number(facts.tax), day = facts.date && facts.date <= localToday() ? facts.date : "";
  return {
    ...(day ? {} : { text: "I can’t read the day on it, so I put today." }),
    open: await cardFor({ action: "expense.log", what: what || "Receipt", ...(day ? { day } : {}), ...(tax > 0 && tax < amount ? { tax_paid: tax } : {}), ...money }),
  };
}

/** How many costs go on one card: few enough that the card shows every one. */
const PER_CARD = 12, MOST_CARDS = 5;
async function costsAnswer(name: string, text: string): Promise<Reply[]> {
  if (!helperData.keepsBills()) return [{ text: NO_BOOKS }];
  const read = fileCosts(text, localToday()), fresh = await helperData.newCosts(read.lines);
  const known = read.lines.length - fresh.length, now = fresh.slice(0, PER_CARD * MOST_CARDS);
  const left = [
    known && `${count(known, "cost")} you already have`, read.cameIn && `${count(read.cameIn, "line")} of money coming in`, read.moved && `${count(read.moved, "transfer or card payment")}`,
    read.later && `${count(read.later, "line")} dated after today`, read.unread && `${count(read.unread, "line")} I couldn’t read`,
  ].filter(Boolean).join(", ");
  if (!fresh.length) return [{ text: `There’s no new cost to write down from ${name}.${left ? ` I left out ${left}.` : ""}` }];
  const said = [
    `I found ${count(fresh.length, "new cost")} in ${name}. Nothing is written down until you say yes.`, left && `I left out ${left}.`,
    read.monthFirst && "I read its dates as month, then day.", fresh.length > now.length && `These are the first ${now.length}. Say yes to them, then add the file again for the rest.`,
  ].filter(Boolean).join(" ");
  const cards: Reply[] = [];
  for (let i = 0; i < now.length; i += PER_CARD) cards.push({ ...(i ? {} : { text: said }), open: await cardFor({ action: "expense.log_several", lines: now.slice(i, i + PER_CARD) }) });
  return cards;
}

async function sheetAnswer(file: File, held: string, as?: FileKind): Promise<Reply[]> {
  let text: string;
  try { ({ text } = await readSpreadsheet(file)); } catch (error) { return [{ text: readProblem(error) }]; }
  const found = as || sheetKind(text), kind = found === "unknown" ? "" : found;
  if (kind === "other") return [{ text: NOWHERE }];
  if (kind === "money") return costsAnswer(file.name, text);
  const lines = Math.max(0, parseCsv(text).filter((r) => r.some((c) => String(c ?? "").trim())).length - 1);
  return [{ file: { held, name: file.name, sheet: true, kind, lines, waits: true } }];
}

/** What to say for one file. `as`: the owner said what it is. `gather`: takes a product photo that came with others. */
export async function fileAnswer(file: File, as?: FileKind, held = holdFile(file), gather?: () => void): Promise<Reply[]> {
  if (isSheet(file)) return sheetAnswer(file, held, as);
  if (FEED.test(file.name)) return [{ file: { held, name: file.name, sheet: true, kind: "posts", waits: true } }];
  if (!isPaper(file)) return [{ text: `I can’t open ${file.name}. ${NOWHERE}` }];
  let kind: FileKind | "" = as || "", facts: Facts | null = null;
  if (!kind || kind === "receipt" || kind === "bill") {
    const read = (await askAi("paperRead", await fileData(file))) as unknown as Facts & { kind: string };
    facts = read;
    kind ||= ({ statement: "bank", unsure: "", other: "" } as Record<string, FileKind | "">)[read.kind] ?? (read.kind as FileKind);
  }
  const note: FileCard = { held, name: file.name, sheet: false, kind };
  if (kind === "receipt" || kind === "bill") return [{ ...(await receiptAnswer(held, facts!, kind)), file: note }];
  if (kind === "delivery") return [{ ...(await slipAnswer(file)), file: note }];
  if (kind === "product" && gather && file.type.startsWith("image/")) { gather(); return []; }
  if (kind === "product") return file.type.startsWith("image/") ? [{ ...(await photosAnswer([file])), file: note }] : [{ text: "Add a photo of the product, not a PDF." }];
  if (kind === "price_list") {
    const { text, csv } = await priceListAnswer(file);
    return csv ? [{ text, file: { held: holdFile(csv), name: csv.name, sheet: true, kind: "products", waits: true, lines: undefined } }] : [{ text, file: note }];
  }
  if (kind === "bank") return [{ text: "That’s a bank statement. Download it from your bank as a spreadsheet (CSV) and drop that here, and I’ll write down the costs on it." }];
  if (kind === "other") return [{ text: NOWHERE }];
  return [{ file: note }];
}

export const stillHeld = (card: FileCard) => !!heldFile(card.held);
