import { createHash } from "node:crypto";

const MAX_ROWS = 5000;

/**
 * RFC-4180 compliant CSV parser supporting quoted commas, escaped quotes, and CRLF/LF.
 */
export function parseCsvRows(csvText) {
  const input = String(csvText ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === "\"") {
        if (input[i + 1] === "\"") {
          field += "\"";
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === "\"") {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (rows.length >= MAX_ROWS) break;
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (rows.length >= MAX_ROWS) break;
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ""));
}

const normKey = (v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function makeColumnReader(headers) {
  const index = new Map();
  headers.forEach((h, i) => {
    const k = normKey(h);
    if (k && !index.has(k)) index.set(k, i);
  });
  const has = (...names) => names.every((n) => index.has(normKey(n)));
  const get = (row, ...names) => {
    for (const n of names) {
      const i = index.get(normKey(n));
      if (i !== undefined && String(row[i] ?? "").trim() !== "") {
        return String(row[i]).trim();
      }
    }
    return "";
  };
  const headingMatching = (pattern) => headers.find((h) => pattern.test(normKey(h))) || "";
  return { has, get, headingMatching };
}

/**
 * Identifies the export layout purely from column headings without naming other shop systems.
 */
export function detectMigrationShape(headers) {
  const { has } = makeColumnReader(headers);
  if (has("Handle", "Title", "Variant Price") || has("URL handle", "Title", "Price")) return "handle-rows";
  if (has("Product ID [Non Editable]", "Variant ID [Non Editable]", "Title", "Price")) return "product-id-rows";
  if (has("Type", "Parent", "Name", "Regular price")) return "parent-rows";
  if (has("handleId", "fieldType", "name", "price")) return "field-type-rows";
  if (has("TITLE", "PRICE", "QUANTITY", "IMAGE1")) return "listing-rows";
  if (has("Token", "Item Name", "Variation Name", "Price")) return "variation-name-rows";
  if (has("Item Type", "Product Name", "Price")) return "sku-rows";
  if (has("Product Name", "Product Handle", "Variant Price")) return "webflow-rows";
  if (
    (has("Item", "Name", "SKU", "Options", "Price") || has("Product", "Name", "SKU", "Options", "Price")) ||
    (has("Name", "SKU", "Price", "Quantity", "Image URL"))
  ) return "item-rows";
  if (
    (has("ISBN", "Title", "List Price") || has("ISBN-13", "Title", "List Price") || has("ISBN", "Title", "Retail Price") || has("EAN", "Title", "Price"))
  ) return "book-press-rows";
  if (
    (has("Product Name", "Permalink", "Price") || has("Title", "Permalink", "Price") || has("Product Name", "URL", "Price", "Thumbnail") || has("Title", "URL", "Price", "Cover Image"))
  ) return "digital-product-rows";
  if (has("Email") && (has("First Name") || has("Name") || has("Accepts Marketing"))) return "customers";
  if (has("Code", "Balance") || has("Gift Card Code", "Remaining Balance")) return "gift-cards";
  return null;
}

const toCents = (raw) => {
  const cleaned = String(raw ?? "").replace(/[^0-9.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
};

const toStock = (raw) => {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
};

const toHandle = (raw) =>
  String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const safeImageUrl = (raw, origin) => {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(s.startsWith("//") ? `https:${s}` : s, origin || "https://example.com");
    return u.protocol === "https:" || u.protocol === "http:" ? `https://${u.host}${u.pathname}${u.search}` : "";
  } catch {
    return "";
  }
};

/**
 * Normalizes all 5 supported product export shapes into a unified product list.
 */
export function normalizeProductsCsv(csvText, { origin = "https://example.com" } = {}) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return { shape: null, products: [], warnings: ["The product file has no data rows."] };
  }
  const headers = rows[0];
  const shape = detectMigrationShape(headers);
  if (!shape || shape === "customers" || shape === "gift-cards") {
    return { shape, products: [], warnings: ["Could not match the product column headings in this file."] };
  }

  const { get, headingMatching } = makeColumnReader(headers);
  const warnings = [];
  const byKey = new Map();
  let lastKey = "";

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (shape === "handle-rows") {
      const handle = toHandle(get(r, "Handle", "URL handle")) || lastKey;
      if (!handle) continue;
      lastKey = handle;
      let prod = byKey.get(handle);
      const title = get(r, "Title");
      if (!prod) {
        prod = {
          handle,
          title: title || handle,
          descriptionHtml: get(r, "Body (HTML)", "Description"),
          type: get(r, "Type", "Product Type"),
          tags: get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean),
          priceCents: toCents(get(r, "Variant Price", "Price")),
          compareAtCents: toCents(get(r, "Variant Compare At Price")),
          stock: toStock(get(r, "Variant Inventory Qty", "Stock")),
          sku: get(r, "Variant SKU", "SKU"),
          variants: [],
          images: [],
          oldPaths: [`/products/${handle}`],
        };
        byKey.set(handle, prod);
      }
      const img = safeImageUrl(get(r, "Image Src", "Product image URL"), origin);
      if (img && !prod.images.includes(img)) prod.images.push(img);
      const opt1 = get(r, "Option1 Value");
      const vPrice = toCents(get(r, "Variant Price", "Price"));
      if (opt1 && opt1 !== "Default Title") {
        prod.variants.push({
          title: opt1,
          sku: get(r, "Variant SKU", "SKU"),
          priceCents: vPrice || prod.priceCents,
          stock: toStock(get(r, "Variant Inventory Qty", "Stock")),
        });
      }
    } else if (shape === "product-id-rows") {
      const pid = get(r, "Product ID [Non Editable]") || lastKey;
      const title = get(r, "Title");
      const handle = toHandle(get(r, "Product URL") || title || pid);
      const key = pid || handle;
      if (!key) continue;
      lastKey = key;
      let prod = byKey.get(key);
      if (!prod && title) {
        const oldUrl = get(r, "Product URL");
        prod = {
          handle,
          title,
          descriptionHtml: get(r, "Description"),
          type: get(r, "Categories"),
          tags: get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean),
          priceCents: toCents(get(r, "Price")),
          compareAtCents: toCents(get(r, "Sale Price")) ? toCents(get(r, "Price")) : 0,
          stock: toStock(get(r, "Stock")),
          sku: get(r, "SKU"),
          variants: [],
          images: [],
          oldPaths: oldUrl ? [oldUrl.startsWith("/") ? oldUrl : `/${oldUrl}`] : [`/shop/p/${handle}`],
        };
        byKey.set(key, prod);
      } else if (prod) {
        prod.variants.push({
          title: get(r, "Option Value 1") || get(r, "SKU") || "Variant",
          sku: get(r, "SKU"),
          priceCents: toCents(get(r, "Price")) || prod.priceCents,
          stock: toStock(get(r, "Stock")),
        });
      }
      if (prod) {
        for (const rawImg of get(r, "Hosted Image URLs").split(/\s+/)) {
          const img = safeImageUrl(rawImg, origin);
          if (img && !prod.images.includes(img)) prod.images.push(img);
        }
      }
    } else if (shape === "parent-rows") {
      const rowType = get(r, "Type").toLowerCase();
      const parentRef = get(r, "Parent");
      const sku = get(r, "SKU");
      const name = get(r, "Name");
      if (rowType === "variation" && parentRef) {
        const prod = byKey.get(parentRef);
        if (prod) {
          prod.variants.push({
            title: get(r, "Attribute 1 value(s)") || name || sku || "Option",
            sku,
            priceCents: toCents(get(r, "Sale price") || get(r, "Regular price")) || prod.priceCents,
            stock: toStock(get(r, "Stock")),
          });
        }
        continue;
      }
      const key = sku || toHandle(name);
      if (!key) continue;
      const handle = toHandle(name || sku);
      const imgs = get(r, "Images").split(",").map((u) => safeImageUrl(u, origin)).filter(Boolean);
      byKey.set(key, {
        handle,
        title: name || handle,
        descriptionHtml: get(r, "Description"),
        type: get(r, "Categories"),
        tags: get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean),
        priceCents: toCents(get(r, "Regular price")),
        compareAtCents: 0,
        stock: toStock(get(r, "Stock")),
        sku,
        variants: [],
        images: imgs,
        oldPaths: [`/product/${handle}`],
      });
    } else if (shape === "field-type-rows") {
      const handleId = get(r, "handleId");
      const fieldType = get(r, "fieldType").toLowerCase();
      if (!handleId) continue;
      if (fieldType === "product") {
        const name = get(r, "name");
        const handle = toHandle(name || handleId);
        byKey.set(handleId, {
          handle,
          title: name || handle,
          descriptionHtml: get(r, "description"),
          type: get(r, "collection"),
          tags: [],
          priceCents: toCents(get(r, "price")),
          compareAtCents: 0,
          stock: toStock(get(r, "inventory")),
          sku: get(r, "sku"),
          variants: [],
          images: get(r, "productImageUrl").split(";").map((u) => safeImageUrl(u, origin)).filter(Boolean),
          oldPaths: [`/product-page/${handle}`],
        });
      } else if (fieldType === "variant") {
        const prod = byKey.get(handleId);
        if (prod) {
          prod.variants.push({
            title: get(r, "productOptionDescription1") || get(r, "sku") || "Variant",
            sku: get(r, "sku"),
            priceCents: toCents(get(r, "price")) || prod.priceCents,
            stock: toStock(get(r, "inventory")),
          });
        }
      }
    } else if (shape === "listing-rows") {
      const title = get(r, "TITLE");
      if (!title) continue;
      const handle = toHandle(title);
      const imgs = ["IMAGE1", "IMAGE2", "IMAGE3", "IMAGE4"]
        .map((col) => safeImageUrl(get(r, col), origin))
        .filter(Boolean);
      byKey.set(`${handle}-${i}`, {
        handle,
        title,
        descriptionHtml: get(r, "DESCRIPTION"),
        type: get(r, "CATEGORY"),
        tags: get(r, "TAGS").split(",").map((t) => t.trim()).filter(Boolean),
        priceCents: toCents(get(r, "PRICE")),
        compareAtCents: 0,
        stock: toStock(get(r, "QUANTITY")),
        sku: get(r, "SKU"),
        variants: [],
        images: imgs,
        oldPaths: [`/listing/${handle}`],
      });
    } else if (shape === "variation-name-rows") {
      const itemName = get(r, "Item Name");
      const token = get(r, "Token") || toHandle(itemName);
      if (!token) continue;
      const handle = toHandle(itemName || token);
      const qtyCol = headingMatching(/^current quantity/);
      const stock = qtyCol ? toStock(get(r, qtyCol)) : toStock(get(r, "Quantity", "Stock"));
      const varName = get(r, "Variation Name");
      const priceCents = toCents(get(r, "Price"));
      const sku = get(r, "SKU");
      let prod = byKey.get(token);
      if (!prod) {
        prod = {
          handle,
          title: itemName || handle,
          descriptionHtml: get(r, "Description"),
          type: get(r, "Categories", "Category"),
          tags: [],
          priceCents,
          compareAtCents: 0,
          stock,
          sku,
          variants: [],
          images: [],
          oldPaths: [get(r, "Old Path") || `/item/${handle}`],
        };
        byKey.set(token, prod);
      }
      if (varName && varName.toLowerCase() !== "regular") {
        prod.variants.push({ title: varName, sku, priceCents: priceCents || prod.priceCents, stock });
      }
    } else if (shape === "sku-rows") {
      const itemType = get(r, "Item Type").toLowerCase();
      const name = get(r, "Product Name");
      const sku = get(r, "Product Code/SKU", "SKU");
      const priceCents = toCents(get(r, "Price"));
      const stock = toStock(get(r, "Current Stock Level", "Stock"));
      if (itemType === "sku" || itemType === "rule") {
        const prod = lastKey ? byKey.get(lastKey) : null;
        if (prod) {
          prod.variants.push({ title: name || sku || "Option", sku, priceCents: priceCents || prod.priceCents, stock });
        }
        continue;
      }
      const handle = toHandle(name || sku);
      if (!handle) continue;
      lastKey = handle;
      const img = safeImageUrl(get(r, "Product Image File - 1", "Image URL"), origin);
      const rawUrl = get(r, "Product URL");
      byKey.set(handle, {
        handle,
        title: name || handle,
        descriptionHtml: get(r, "Product Description", "Description"),
        type: get(r, "Category"),
        tags: [],
        priceCents,
        compareAtCents: 0,
        stock,
        sku,
        variants: [],
        images: img ? [img] : [],
        oldPaths: [rawUrl ? (rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`) : `/products/${handle}`],
      });
    } else if (shape === "item-rows") {
      const name = get(r, "Name", "Item Name");
      if (!name) continue;
      const handle = toHandle(name);
      const img = safeImageUrl(get(r, "Image URL", "Image"), origin);
      const rawOpts = get(r, "Options");
      const variants = rawOpts
        ? rawOpts.split(/[;|]/).map((opt) => opt.trim()).filter(Boolean).map((opt) => ({
            title: opt,
            sku: get(r, "SKU"),
            priceCents: toCents(get(r, "Price")),
            stock: toStock(get(r, "Quantity", "Stock")),
          }))
        : [];
      byKey.set(`${handle}-${i}`, {
        handle,
        title: name,
        descriptionHtml: get(r, "Description"),
        type: get(r, "Category", "Categories"),
        tags: [],
        priceCents: toCents(get(r, "Price")),
        compareAtCents: 0,
        stock: toStock(get(r, "Quantity", "Stock")),
        sku: get(r, "SKU"),
        variants,
        images: img ? [img] : [],
        oldPaths: [`/product/${handle}`],
      });
    } else if (shape === "digital-product-rows") {
      const title = get(r, "Product Name", "Title");
      if (!title) continue;
      const permalink = get(r, "Permalink", "URL");
      const handle = toHandle(permalink || title);
      const img = safeImageUrl(get(r, "Thumbnail", "Cover Image", "Image URL"), origin);
      let oldPath = `/l/${handle}`;
      if (permalink) {
        try {
          oldPath = permalink.startsWith("http") ? new URL(permalink).pathname : (permalink.startsWith("/") ? permalink : `/${permalink}`);
        } catch {
          oldPath = `/l/${handle}`;
        }
      }
      byKey.set(`${handle}-${i}`, {
        handle,
        title,
        descriptionHtml: get(r, "Description"),
        type: get(r, "Category", "Type") || "Digital",
        tags: get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean),
        priceCents: toCents(get(r, "Price")),
        compareAtCents: 0,
        stock: null,
        digital: true,
        sku: get(r, "SKU"),
        variants: [],
        images: img ? [img] : [],
        oldPaths: [oldPath],
      });
    } else if (shape === "book-press-rows") {
      const title = get(r, "Title");
      const isbn = get(r, "ISBN-13", "ISBN", "EAN").replace(/[^0-9X]/gi, "");
      if (!title && !isbn) continue;
      const handle = toHandle(title || isbn);
      const img = safeImageUrl(get(r, "Cover Image", "Image URL"), origin);
      const pageCount = toStock(get(r, "Page Count", "Pages"));
      byKey.set(`${isbn || handle}-${i}`, {
        handle,
        title: title || isbn,
        descriptionHtml: get(r, "Description", "Blurb"),
        type: get(r, "Binding", "Format") || "Books",
        tags: get(r, "Subject", "Tags").split(",").map((t) => t.trim()).filter(Boolean),
        priceCents: toCents(get(r, "List Price", "Retail Price", "Price")),
        compareAtCents: 0,
        stock: toStock(get(r, "Stock", "Quantity")),
        sku: isbn,
        isbn,
        author: get(r, "Author", "Contributor"),
        binding: get(r, "Binding", "Format"),
        pubDate: get(r, "Publication Date", "Pub Date"),
        pageCount,
        weight: get(r, "Weight"),
        variants: [],
        images: img ? [img] : [],
        oldPaths: [`/books/${handle}`],
      });
    } else if (shape === "webflow-rows") {
      const handle = toHandle(get(r, "Product Handle", "Product Name")) || lastKey;
      if (!handle) continue;
      lastKey = handle;
      let prod = byKey.get(handle);
      const varPrice = toCents(get(r, "Variant Price"));
      const vSku = get(r, "Variant SKU");
      const vStock = toStock(get(r, "Variant Inventory"));
      const imgs = [
        safeImageUrl(get(r, "Main Variant Image"), origin),
        ...get(r, "More Variant Images").split(/[;,]/).map((u) => safeImageUrl(u, origin)),
      ].filter(Boolean);
      if (!prod) {
        prod = {
          handle,
          title: get(r, "Product Name") || handle,
          descriptionHtml: get(r, "Product Description", "Description"),
          type: get(r, "Product Categories"),
          tags: [],
          priceCents: varPrice,
          compareAtCents: 0,
          stock: vStock,
          sku: vSku,
          variants: [],
          images: [],
          oldPaths: [`/product/${handle}`],
        };
        byKey.set(handle, prod);
      }
      for (const img of imgs) {
        if (!prod.images.includes(img)) prod.images.push(img);
      }
      const varName = get(r, "Variant Name");
      if (varName) {
        prod.variants.push({ title: varName, sku: vSku, priceCents: varPrice || prod.priceCents, stock: vStock });
      }
    }
  }

  return { shape, products: [...byKey.values()], warnings };
}

/**
 * Normalizes a customer export file, deduplicating by lowercased email.
 */
export function normalizeCustomersCsv(csvText) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return { customers: [], skipped: 0 };
  const headers = rows[0];
  const { get, headingMatching } = makeColumnReader(headers);
  const byEmail = new Map();
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const email = get(r, "Email", "Customer Email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skipped += 1;
      continue;
    }
    const first = get(r, "First Name");
    const last = get(r, "Last Name");
    const name = get(r, "Name", "Customer Name") || [first, last].filter(Boolean).join(" ") || email.split("@")[0];
    const mktRaw = get(r, "Accepts Marketing", "Accepts Email Marketing").toLowerCase();
    const acceptsMarketing = ["yes", "true", "1", "subscribed"].includes(mktRaw);
    const tags = get(r, "Tags").split(",").map((t) => t.trim()).filter(Boolean);
    byEmail.set(email, {
      email,
      name,
      tags,
      acceptsMarketing,
      note: get(r, "Note", "Notes"),
    });
  }

  return { customers: [...byEmail.values()], skipped };
}

/**
 * Normalizes gift card balances while masking raw codes (SHA-256 hash + last 4 only).
 */
export function normalizeGiftCardsCsv(csvText, { defaultCurrency = "CAD" } = {}) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return { giftCards: [], skipped: 0 };
  const headers = rows[0];
  const { get, headingMatching } = makeColumnReader(headers);
  const giftCards = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const rawCode = get(r, "Code", "Gift Card Code").replace(/\s+/g, "");
    const balanceCents = toCents(get(r, "Balance", "Remaining Balance"));
    if (!rawCode || balanceCents <= 0) {
      skipped += 1;
      continue;
    }
    const codeHash = createHash("sha256").update(rawCode.toUpperCase(), "utf8").digest("hex");
    giftCards.push({
      last4: rawCode.slice(-4).toUpperCase(),
      codeHash,
      balanceCents,
      currency: (get(r, "Currency") || defaultCurrency).toUpperCase(),
      customerEmail: get(r, "Customer Email", "Email").toLowerCase() || null,
      expiresAt: get(r, "Expires At", "Expiration Date") || null,
    });
  }

  return { giftCards, skipped };
}

/**
 * Builds deduplicated 301 redirect rules from migrated products so old search links keep working.
 */
export function buildMigrationRedirects(products, { targetPrefix = "/book" } = {}) {
  const prefix = `/${String(targetPrefix || "/book").replace(/^\/+|\/+$/g, "")}`;
  const seen = new Map();

  for (const p of products) {
    const handle = toHandle(p.handle || p.title);
    if (!handle) continue;
    const to = `${prefix}/${handle}`;
    for (const rawPath of p.oldPaths || []) {
      const from = `/${String(rawPath || "").replace(/^\/+|\/+$/g, "")}`;
      if (from === "/" || from === to) continue;
      if (!seen.has(from)) {
        seen.set(from, { from, to, status: 301 });
      }
    }
  }

  return [...seen.values()];
}
