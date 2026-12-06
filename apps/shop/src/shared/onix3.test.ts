import { describe, it, expect } from "vitest";
import { generateOnix3Feed, onixFeedEnabled } from "./onix3";

describe("onix3 bookshop feed", () => {
  it("gates ONIX 3.0 generation strictly to bookshops", () => {
    expect(onixFeedEnabled("books")).toBe(true);
    expect(onixFeedEnabled("clothing")).toBe(false);
    expect(generateOnix3Feed([{ id: "b1", title: "Tee" }], { name: "Studio", sells: "clothing" })).toBe("");
  });

  it("emits valid XML-escaped ONIX 3.0 records with ISBN-13, format, and forthcoming status", () => {
    const xml = generateOnix3Feed(
      [
        {
          id: "b1",
          title: "Ink & Paper",
          subtitle: "A. Author",
          isbn13: "978-1-23456-789-7",
          format: "Hardcover",
          price: 34,
          preorder: true,
          publishDate: "2027-03-15",
        },
      ],
      { name: "Moth & Press", currency: "CAD", sells: "books" },
      new Date("2026-12-06T12:00:00Z"),
    );

    expect(xml).toContain('<ONIXMessage release="3.0"');
    expect(xml).toContain("<SenderName>Moth &amp; Press</SenderName>");
    expect(xml).toContain("<IDValue>9781234567897</IDValue>");
    expect(xml).toContain("<ProductForm>BB</ProductForm>");
    expect(xml).toContain("<TitleText>Ink &amp; Paper</TitleText>");
    expect(xml).toContain("<PublishingStatus>02</PublishingStatus>");
    expect(xml).toContain("<Date>20270315</Date>");
    expect(xml).toContain("<CurrencyCode>CAD</CurrencyCode>");
  });
});
