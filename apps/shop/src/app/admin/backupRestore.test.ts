import { describe, expect, it } from "vitest";
import { restoreSummary } from "./BackupRestoreDialog";

describe("restoreSummary", () => {
  it("says what comes back in plain words", () => {
    expect(restoreSummary("products", { inBackup: 12, back: 2, replace: 1, same: 9 })).toBe("2 products come back, and 1 product goes back to how it was. 9 others stay as they are.");
    expect(restoreSummary("orders", { inBackup: 5, back: 1, replace: 0, same: 4 })).toBe("1 order comes back. 4 others stay as they are.");
    expect(restoreSummary("customers", { inBackup: 3, back: 0, replace: 0, same: 3 })).toBe("Nothing to bring back: all 3 customers in that backup match what you have now.");
    expect(restoreSummary("customers", { inBackup: 0, back: 0, replace: 0, same: 0 })).toBe("That backup has no customers.");
    expect(restoreSummary("products", { inBackup: 2, back: 1, replace: 0, same: 1 })).toBe("1 product comes back. 1 other stays as it is.");
  });
});
