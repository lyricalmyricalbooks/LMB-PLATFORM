import { preorderActive, releaseDateOf } from "./preorder";
import { sellsBooks } from "./shopSells";

function escapeXml(value: unknown): string {
  return String(value ?? "").replace(/[<>&"']/g, (ch) => {
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === "&") return "&amp;";
    if (ch === '"') return "&quot;";
    return "&apos;";
  });
}

function cleanIsbn13(value: unknown): string {
  const digits = String(value ?? "").replace(/[^0-9Xx]/g, "");
  return digits.length === 13 ? digits : "";
}

function productFormFor(book: any): string {
  const fmt = String(book?.format || "").toLowerCase();
  if (book?.isDigital || /ebook|e-book|epub|pdf|audiobook|digital/.test(fmt)) return "EA";
  if (/hardcover|hardback|cloth/.test(fmt)) return "BB";
  return "BC";
}

/** ONIX 3.0 feed is strictly gated to bookshops (`sellsBooks`). */
export function onixFeedEnabled(sells: unknown): boolean {
  return sellsBooks(sells as any);
}

/**
 * Generates an ONIX for Books 3.0 Reference XML feed for live books.
 * Returns empty string if `sells` indicates a non-bookshop merchant.
 */
export function generateOnix3Feed(
  books: any[],
  pressInfo: { name: string; currency?: string; sells?: unknown; email?: string },
  now: Date = new Date(),
): string {
  if (!onixFeedEnabled(pressInfo?.sells)) return "";
  const currency = String(pressInfo?.currency || "CAD").toUpperCase();
  const sentDate = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const senderName = escapeXml(pressInfo?.name || "Independent Press");

  const products = (books || [])
    .filter((b) => b && (b.status === "published" || !b.status))
    .map((book) => {
      const isbn = cleanIsbn13(book.isbn13 || book.isbn);
      const recordRef = escapeXml(book.id || isbn || "book");
      const title = escapeXml(book.title || "Untitled");
      const author = escapeXml(book.subtitle || book.authorName || "");
      const pubDate = releaseDateOf(book).replace(/-/g, "");
      const isPreorder = preorderActive(book, now);
      const pubStatus = isPreorder ? "02" : "04";
      const price = Math.max(0, Number(book.price || book.retailPrice || 0)).toFixed(2);
      const form = productFormFor(book);
      const availCode = isPreorder ? "10" : Number(book.stock) === 0 ? "40" : "20";

      return [
        "  <Product>",
        `    <RecordReference>${recordRef}</RecordReference>`,
        "    <NotificationType>03</NotificationType>",
        isbn
          ? [
              "    <ProductIdentifier>",
              "      <ProductIDType>15</ProductIDType>",
              `      <IDValue>${isbn}</IDValue>`,
              "    </ProductIdentifier>",
            ].join("\n")
          : [
              "    <ProductIdentifier>",
              "      <ProductIDType>01</ProductIDType>",
              `      <IDValue>${recordRef}</IDValue>`,
              "    </ProductIdentifier>",
            ].join("\n"),
        "    <DescriptiveDetail>",
        "      <ProductComposition>00</ProductComposition>",
        `      <ProductForm>${form}</ProductForm>`,
        "      <TitleDetail>",
        "        <TitleType>01</TitleType>",
        "        <TitleElement>",
        "          <TitleElementLevel>01</TitleElementLevel>",
        `          <TitleText>${title}</TitleText>`,
        "        </TitleElement>",
        "      </TitleDetail>",
        ...(author
          ? [
              "      <Contributor>",
              "        <SequenceNumber>1</SequenceNumber>",
              "        <ContributorRole>A01</ContributorRole>",
              `        <PersonName>${author}</PersonName>`,
              "      </Contributor>",
            ]
          : []),
        "    </DescriptiveDetail>",
        "    <PublishingDetail>",
        "      <Publisher>",
        "        <PublishingRole>01</PublishingRole>",
        `        <PublisherName>${senderName}</PublisherName>`,
        "      </Publisher>",
        `      <PublishingStatus>${pubStatus}</PublishingStatus>`,
        ...(pubDate
          ? [
              "      <PublishingDate>",
              "        <PublishingDateRole>01</PublishingDateRole>",
              `        <Date>${pubDate}</Date>`,
              "      </PublishingDate>",
            ]
          : []),
        "    </PublishingDetail>",
        "    <ProductSupply>",
        "      <SupplyDetail>",
        `        <ProductAvailability>${availCode}</ProductAvailability>`,
        "        <Price>",
        "          <PriceType>01</PriceType>",
        `          <PriceAmount>${price}</PriceAmount>`,
        `          <CurrencyCode>${escapeXml(currency)}</CurrencyCode>`,
        "        </Price>",
        "      </SupplyDetail>",
        "    </ProductSupply>",
        "  </Product>",
      ].join("\n");
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<ONIXMessage release="3.0" xmlns="http://ns.editeur.org/onix/3.0/reference">',
    "  <Header>",
    "    <Sender>",
    `      <SenderName>${senderName}</SenderName>`,
    "    </Sender>",
    `    <SentDateTime>${sentDate}</SentDateTime>`,
    "  </Header>",
    ...products,
    "</ONIXMessage>",
  ].join("\n");
}
