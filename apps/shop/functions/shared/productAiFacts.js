// GENERATED from src/shared/productAiFacts.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productAiFacts = productAiFacts;
// What the AI is told about a product before it writes for it (functions/aiWriter.js): only the shop's own facts. The admin's
// writing buttons and the Helper's weekly look on the server send the same. `details` are its labelled rows, which only
// the admin can name.
const productOptions_1 = require("./productOptions");
const productTypes_1 = require("./productTypes");
const searchWords_1 = require("./searchWords");
function productAiFacts(book, details = []) {
    const list = (v) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
    if (!(0, productOptions_1.isBookKind)((0, productOptions_1.productKind)(book)))
        return {
            kind: "product",
            title: (0, searchWords_1.searchText)(book.title || ""),
            type: (0, productTypes_1.typeOfProduct)(book)?.name || "",
            choices: (0, productOptions_1.productOptions)(book).map((option) => ({ label: option.name, values: option.values })),
            details,
            categories: list(book.categories),
            tags: list(book.tags),
            description: String(book.description || ""),
            preorder: book.preorder === true,
            comingSoon: book.comingSoon === true,
        };
    return {
        title: (0, searchWords_1.searchText)(book.title || ""),
        author: (0, searchWords_1.searchText)(book.authorName || "") || (0, searchWords_1.bookCreators)(book).join(", "),
        format: (0, searchWords_1.searchText)(book.edition || "") || (0, searchWords_1.searchText)(book.format || ""),
        editions: list((book.variants || []).map((v) => v?.name)),
        categories: list(book.categories),
        tags: list(book.tags),
        publisher: (0, searchWords_1.searchText)(book.publisher || ""),
        publishDate: String(book.publishDate || ""),
        pageCount: Number(book.pageCount) || 0,
        language: (0, searchWords_1.searchText)(book.language || ""),
        description: String(book.description || ""),
        preorder: book.preorder === true,
        comingSoon: book.comingSoon === true,
    };
}
