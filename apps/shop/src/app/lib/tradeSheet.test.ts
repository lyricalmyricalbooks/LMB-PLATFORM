import { beforeEach, describe, expect, test, vi } from "vitest";
const user = vi.hoisted(() => ({ current: null as any }));
const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("../../lib/authSession", () => ({ restoredUser: async () => user.current }));
vi.mock("./functionsBase", () => ({ functionFetch: fetchMock }));
import { tradePricesFor } from "./tradeSheet";

beforeEach(() => { user.current = null; fetchMock.mockReset(); });

describe("tradePricesFor", () => {
  test("only an approved shop gets prices; everyone else gets null and nothing is thrown", async () => {
    expect(await tradePricesFor(["a"])).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    user.current = { email: "shop@boutique.example", getIdToken: async () => "tok" };
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ state: "approved", minimum: 100 }) });
    expect(await tradePricesFor(["a"])).toEqual({ state: "approved", minimum: 100 });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ action: "tradeSheet", ids: ["a"] });
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ state: "asked", asks: true }) });
    expect(await tradePricesFor(["a"])).toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    expect(await tradePricesFor(["a"])).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await tradePricesFor(["a"])).toBeNull();
  });
});
