import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildMigrationRedirects,
  detectMigrationShape,
  normalizeCustomersCsv,
  normalizeGiftCardsCsv,
  normalizeProductsCsv,
  parseCsvRows,
} from "./migrator.js";

describe("1-click storefront migrator (BB 13.1)", () => {
  it("parses quoted RFC-4180 CSV rows and detects all 5 product export shapes", () => {
    const parsed = parseCsvRows('Handle,Title,Variant Price\n"my-book","Poems, Vol. 1",22.50\n');
    assert.equal(parsed.length, 2);
    assert.equal(parsed[1][1], "Poems, Vol. 1");

    assert.equal(detectMigrationShape(["Handle", "Title", "Variant Price"]), "handle-rows");
    assert.equal(detectMigrationShape(["Product ID [Non Editable]", "Variant ID [Non Editable]", "Title", "Price"]), "product-id-rows");
    assert.equal(detectMigrationShape(["Type", "Parent", "Name", "Regular price"]), "parent-rows");
    assert.equal(detectMigrationShape(["handleId", "fieldType", "name", "price"]), "field-type-rows");
    assert.equal(detectMigrationShape(["TITLE", "PRICE", "QUANTITY", "IMAGE1"]), "listing-rows");
  });

  it("normalizes handle-rows, parent-rows, and listing-rows with variants and redirects", () => {
    const handleCsv = [
      "Handle,Title,Body (HTML),Type,Tags,Option1 Value,Variant SKU,Variant Inventory Qty,Variant Price,Image Src",
      "winter-zine,Winter Zine,<p>Risograph</p>,Zines,\"art, zine\",Paperback,WZ-PB,12,18.00,https://cdn.example.com/1.jpg",
      "winter-zine,,,,,Hardcover,WZ-HC,4,32.00,https://cdn.example.com/2.jpg",
    ].join("\n");

    const res = normalizeProductsCsv(handleCsv);
    assert.equal(res.shape, "handle-rows");
    assert.equal(res.products.length, 1);
    assert.equal(res.products[0].variants.length, 2);
    assert.equal(res.products[0].images.length, 2);

    const parentCsv = [
      "Type,Parent,SKU,Name,Regular price,Stock,Attribute 1 value(s),Images",
      "variable,,BK-1,Night Essays,25.00,5,,https://cdn.example.com/night.jpg",
      "variation,BK-1,BK-1-S,Night Essays Signed,35.00,2,Signed,",
    ].join("\n");
    const parentRes = normalizeProductsCsv(parentCsv);
    assert.equal(parentRes.shape, "parent-rows");
    assert.equal(parentRes.products[0].variants.length, 1);

    const redirects = buildMigrationRedirects([...res.products, ...parentRes.products]);
    assert.deepEqual(redirects, [
      { from: "/products/winter-zine", to: "/book/winter-zine", status: 301 },
      { from: "/product/night-essays", to: "/book/night-essays", status: 301 },
    ]);
  });

  it("normalizes customers and masks gift card codes cleanly", () => {
    const custCsv = [
      "Email,First Name,Last Name,Accepts Marketing,Tags",
      "ALEX@example.com,Alex,River,yes,\"vip, local\"",
      "not-an-email,Bad,Row,no,",
      "alex@example.com,Alex,River,yes,vip",
    ].join("\n");
    const cust = normalizeCustomersCsv(custCsv);
    assert.equal(cust.customers.length, 1);
    assert.equal(cust.customers[0].acceptsMarketing, true);
    assert.equal(cust.skipped, 1);

    const gcCsv = [
      "Code,Balance,Currency,Customer Email",
      "ABCD-1234-EFGH,45.50,CAD,alex@example.com",
      "ZERO-0000,0.00,CAD,",
    ].join("\n");
    const gc = normalizeGiftCardsCsv(gcCsv);
    assert.equal(gc.giftCards.length, 1);
    assert.equal(gc.giftCards[0].last4, "EFGH");
    assert.equal(gc.giftCards[0].balanceCents, 4550);
    assert.equal("code" in gc.giftCards[0], false);
    assert.equal(gc.skipped, 1);
  });

  it("normalizes all 6 additional platform catalog shapes (11 total)", () => {
    const posCsv = [
      "Token,Item Name,Variation Name,SKU,Price,Current Quantity Shop,Categories",
      "TOK-1,Risograph Tote,Natural,TOTE-N,28.00,15,Bags",
      "TOK-1,Risograph Tote,Black,TOTE-B,30.00,8,Bags",
    ].join("\n");
    const pos = normalizeProductsCsv(posCsv);
    assert.equal(pos.shape, "variation-name-rows");
    assert.equal(pos.products[0].variants.length, 2);

    const skuCsv = [
      "Item Type,Product Name,Product Code/SKU,Price,Current Stock Level,Category",
      "Product,Letterpress Card,LC-01,6.00,50,Stationery",
      "SKU,Letterpress Card Pack,LC-06,24.00,10,Stationery",
    ].join("\n");
    const sku = normalizeProductsCsv(skuCsv);
    assert.equal(sku.shape, "sku-rows");
    assert.equal(sku.products[0].variants.length, 1);

    const itemCsv = [
      "Item,Name,SKU,Options,Price,Quantity,Image URL",
      "item,Monograph Zine,MZ-1,First Printing;Signed,16.00,20,https://cdn.example.com/mz.jpg",
    ].join("\n");
    const item = normalizeProductsCsv(itemCsv);
    assert.equal(item.shape, "item-rows");
    assert.equal(item.products[0].variants.length, 2);

    const digitalCsv = [
      "Product Name,Permalink,Price,Thumbnail,Category",
      "Type Specimen PDF,type-specimen,14.00,https://cdn.example.com/spec.jpg,Zines",
    ].join("\n");
    const dig = normalizeProductsCsv(digitalCsv);
    assert.equal(dig.shape, "digital-product-rows");
    assert.equal(dig.products[0].digital, true);
    assert.equal(dig.products[0].stock, null);

    const bookCsv = [
      "ISBN-13,Title,Author,Binding,List Price,Page Count,Weight,Cover Image",
      "978-1-999999-01-2,Field Notes on Paper,Nadia Chen,Paperback,26.00,192,310g,https://cdn.example.com/fn.jpg",
    ].join("\n");
    const book = normalizeProductsCsv(bookCsv);
    assert.equal(book.shape, "book-press-rows");
    assert.equal(book.products[0].isbn, "9781999999012");
    assert.equal(book.products[0].author, "Nadia Chen");
    assert.equal(book.products[0].pageCount, 192);

    const wfCsv = [
      "Product Name,Product Handle,Variant Name,Variant SKU,Variant Price,Variant Inventory,Main Variant Image",
      "Studio Poster,studio-poster,A2 Print,SP-A2,40.00,10,https://cdn.example.com/sp.jpg",
    ].join("\n");
    const wf = normalizeProductsCsv(wfCsv);
    assert.equal(wf.shape, "webflow-rows");
    assert.equal(wf.products[0].variants.length, 1);
  });
});
