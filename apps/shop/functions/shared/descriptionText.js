// GENERATED from src/shared/descriptionText.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NUMBERED = exports.BULLET = void 0;
exports.safeHref = safeHref;
exports.descriptionParts = descriptionParts;
exports.inlineParts = inlineParts;
exports.descriptionBlocks = descriptionBlocks;
exports.hasFormatting = hasFormatting;
exports.descriptionPlainText = descriptionPlainText;
const LINK_RE = /\[([^\]\n]+)\]\(\s*([^)\s]+)\s*\)|(https?:\/\/[^\s<>()\[\]]+)/gi;
function safeHref(value) {
    const href = value.trim();
    if (/^\/(?!\/)/.test(href))
        return href;
    if (/^mailto:[^\s@]+@[^\s@]+$/i.test(href))
        return href;
    try {
        const url = new URL(href);
        return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    }
    catch {
        return "";
    }
}
function descriptionParts(text = "") {
    const parts = [];
    const push = (part) => {
        const last = parts[parts.length - 1];
        if (!part.href && last && !last.href)
            last.text += part.text;
        else if (part.text)
            parts.push(part);
    };
    let at = 0;
    for (const match of String(text).matchAll(LINK_RE)) {
        const start = match.index ?? 0;
        push({ text: text.slice(at, start) });
        if (match[1] !== undefined) {
            const href = safeHref(match[2]);
            push(href ? { text: match[1], href } : { text: match[0] });
            at = start + match[0].length;
        }
        else {
            // A sentence's closing punctuation is not part of a bare address.
            const raw = match[3];
            const trimmed = raw.replace(/[.,;:!?'"]+$/, "");
            const href = safeHref(trimmed);
            push(href ? { text: trimmed, href } : { text: trimmed });
            at = start + trimmed.length;
        }
    }
    push({ text: text.slice(at) });
    return parts;
}
const EMPHASIS_RE = /\*\*(?!\s)([^*\n]+?)(?<!\s)\*\*|(?<![\w*])\*(?![\s*])([^*\n]+?)(?<![\s*])\*(?![\w*])|(?<![\w_])_(?![\s_])([^_\n]+?)(?<![\s_])_(?![\w_])/g;
function emphasis(text) {
    const out = [];
    let at = 0;
    for (const m of text.matchAll(EMPHASIS_RE)) {
        const start = m.index ?? 0;
        if (start > at)
            out.push({ text: text.slice(at, start) });
        if (m[1] !== undefined)
            out.push({ text: m[1], bold: true });
        else
            out.push({ text: m[2] ?? m[3], italic: true });
        at = start + m[0].length;
    }
    if (at < text.length)
        out.push({ text: text.slice(at) });
    return out;
}
/** One line or paragraph's words: links first, then **bold** / *italic* in the text between them. */
function inlineParts(text = "") {
    return descriptionParts(text).flatMap((part) => part.href ? [{ ...part, text: part.text.replace(/\*\*|__/g, "") }] : emphasis(part.text));
}
exports.BULLET = /^\s*[-*•]\s+(.*)$/;
exports.NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
/** Splits a description into blocks. Plain lines (blank ones too) stay together as one text block. */
function descriptionBlocks(text = "") {
    const blocks = [];
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    let plainLines = [];
    const flushPlain = () => {
        // A single line break either side of a heading/list belongs to that block, not to the text.
        const t = plainLines.join("\n").replace(/^\n/, "").replace(/\n$/, "");
        if (t.trim())
            blocks.push({ type: "text", text: t });
        plainLines = [];
    };
    for (const line of lines) {
        const heading = /^\s*(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
        const bullet = exports.BULLET.exec(line);
        const numbered = exports.NUMBERED.exec(line);
        const last = blocks[blocks.length - 1];
        if (heading) {
            flushPlain();
            blocks.push({ type: heading[1].length === 3 ? "h4" : "h3", text: heading[2] });
        }
        else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
            flushPlain();
            blocks.push({ type: "hr" });
        }
        else if (bullet || numbered) {
            const type = bullet ? "ul" : "ol";
            const item = (bullet || numbered)[1];
            if (!plainLines.length && last && last.type === type)
                last.items.push(item);
            else {
                flushPlain();
                blocks.push({ type, items: [item] });
            }
        }
        else if (/^\s*>\s?/.test(line)) {
            const quoted = line.replace(/^\s*>\s?/, "");
            if (!plainLines.length && last && last.type === "quote")
                last.text += "\n" + quoted;
            else {
                flushPlain();
                blocks.push({ type: "quote", text: quoted });
            }
        }
        else
            plainLines.push(line);
    }
    flushPlain();
    return blocks;
}
/** True when the description uses any formatting, so a reader needs more than plain text. */
function hasFormatting(text = "") {
    const blocks = descriptionBlocks(text);
    return blocks.some((b) => b.type !== "text") || blocks.some((b) => b.type === "text" && inlineParts(b.text).some((p) => p.href || p.bold || p.italic));
}
/** The description as shoppers read it, without any formatting markup (search snippets, JSON-LD). */
function descriptionPlainText(text = "") {
    const words = (t) => inlineParts(t).map((part) => part.text).join("");
    return descriptionBlocks(text).map((b) => {
        if (b.type === "hr")
            return "";
        if (b.type === "ul" || b.type === "ol")
            return b.items.map(words).join("\n");
        return "text" in b ? words(b.text) : "";
    }).filter(Boolean).join("\n");
}
