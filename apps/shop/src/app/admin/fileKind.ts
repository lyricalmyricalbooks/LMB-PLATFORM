// What a spreadsheet holds, told from its column headings, so a file dropped anywhere goes to the window that reads it
// (the Helper's chat and Settings › Move your shop). Pure. It only picks the window: that window still shows every line
// before anything is saved, so a wrong guess costs a click. "unknown" means ask, never guess.
import { parseCsv } from "./catalogImport";
import { recognizeExport } from "./shopMove";

/** `money`: dates with amounts, from a bank, a card or a list of costs. */
export type SheetKind = "products" | "customers" | "orders" | "discounts" | "giftcards" | "services" | "posts" | "money" | "unknown";

const key = (h: string) => String(h ?? "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
const A_DATE = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2} [A-Z][a-z]{2,8}\.? \d{4}|[A-Z][a-z]{2,8}\.? \d{1,2},? \d{4})$/;
const AN_AMOUNT = /^\(?-?\s*[$€£]?\s*\d[\d,]*(\.\d{1,2})?\)?$/;

/** A bank's file with no headings: every line is a day, some words and one or more amounts. */
export const isBareMoney = (first: string[]) => A_DATE.test(String(first[0] ?? "").trim()) && first.slice(1).some((c) => AN_AMOUNT.test(String(c ?? "").trim()) && String(c).trim() !== "");

export function sheetKind(text: string): SheetKind {
  const table = parseCsv(text);
  if (!table.length) return "unknown";
  // The nine shop exports the product reader knows by their layout come first.
  if (recognizeExport(table[0])) return "products";
  const heads = table[0].map(key).filter(Boolean);
  const any = (...names: string[]) => names.some((n) => heads.includes(n));
  const like = (pattern: RegExp) => heads.some((h) => pattern.test(h));

  // An order file has emails and prices too, so an order's own columns decide before either.
  const orderNumber = any("order", "order id", "order number", "order no", "order name");
  if (any("lineitem name", "line item name", "financial status")
    || (orderNumber && (like(/\btotal\b|^subtotal$|^net sales$|^item name$/) || (any("item", "product", "qty", "quantity") && any("price"))))
    || (any("number") && like(/^buyer /) && like(/^total /))
    || (any("transaction id") && any("total collected", "gross sales", "net sales"))) return "orders";

  if (like(/gift card/) && like(/balance|value|amount/) || (any("balance", "current balance", "remaining balance", "initial value", "initial balance") && any("code", "last characters", "last 4", "card number", "gan"))) return "giftcards";

  const code = any("code", "discount code", "coupon code", "coupon", "promo code", "promotion code");
  if (code && (any("value", "value type", "discount type", "discount value", "discount amount", "coupon amount", "percent off", "percentage", "% off", "times used", "usage limit") || (any("amount") && !any("date")) || (any("type") && any("usage count", "ends", "expires", "status")))) return "discounts";

  if (like(/^(e mail|email)( address| 1)?$|^(customer|buyer|contact|client) email$/) && !any("price", "sku")) return "customers";

  if (any("service", "service name", "treatment", "appointment", "appointment type") || (any("duration", "minutes", "length", "duration minutes", "mins", "how long", "service duration") && any("name", "title", "class", "item") && !any("sku", "isbn", "pages", "stock", "quantity", "weight", "width"))) return "services";

  if (any("date", "transaction date", "posted date", "posting date", "date posted") && !any("sku", "isbn", "quantity", "stock")
    && (any("debit", "credit", "withdrawal", "withdrawals", "deposit", "deposits", "money out", "money in", "paid out", "paid in", "cad", "usd", "cad$", "amount", "total", "cost") || like(/^amount /))) return "money";

  if (any("title", "post title") && any("body", "body html", "content", "post content", "html", "article") && !any("price", "sku", "variant price")) return "posts";

  if (any("title", "name", "product", "product name", "item", "item name", "book title") && any("price", "retail price", "price cad", "price usd", "sale price", "sku", "item code", "isbn", "isbn13", "isbn 13", "barcode", "upc", "gtin", "ean", "stock", "quantity", "qty", "inventory", "stock level", "rrp", "cost")) return "products";
  return isBareMoney(table[0]) ? "money" : "unknown";
}
