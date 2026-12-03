import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cleanComment, COMMENT_BODY_MAX, COMMENT_NAME_MAX } from "./comments";

describe("cleanComment", () => {
  it("tidies the name and keeps the reader's line breaks", () => {
    expect(cleanComment("  Ruth \n  Park ", "Lovely.\r\nThank you.  ")).toEqual({ authorName: "Ruth Park", body: "Lovely.\nThank you." });
  });
  it("asks for a name, then for words", () => {
    expect(cleanComment("   ", "Hi")).toEqual({ problem: "name" });
    expect(cleanComment("Ruth", " \n ")).toEqual({ problem: "body" });
  });
  it("refuses words the rules would refuse, and cuts a long name to the rules' length", () => {
    expect(cleanComment("Ruth", "x".repeat(COMMENT_BODY_MAX + 1))).toEqual({ problem: "long" });
    const ok = cleanComment("n".repeat(200), "Hi");
    expect("authorName" in ok && ok.authorName.length).toBe(COMMENT_NAME_MAX);
  });
  it("matches the lengths in firestore.rules", () => {
    const rules = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");
    const block = rules.slice(rules.indexOf("match /comments/{commentId}"));
    expect(block).toContain(`data.authorName.size() <= ${COMMENT_NAME_MAX}`);
    expect(block).toContain(`data.body.size() <= ${COMMENT_BODY_MAX}`);
  });
});
