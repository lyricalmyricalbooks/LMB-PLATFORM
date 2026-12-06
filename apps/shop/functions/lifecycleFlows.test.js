import { describe, it, expect, vi } from "vitest";
const { advanceEnrollment } = require("./lifecycleFlows");

function makeDb(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    collection: (name) => ({
      doc: (id) => ({
        _key: `${name}/${id}`,
        async get() {
          const val = store.get(`${name}/${id}`);
          return { exists: val !== undefined, data: () => val };
        },
        async set(val) {
          store.set(`${name}/${id}`, val);
        },
      }),
    }),
    async runTransaction(fn) {
      return fn({
        get: (ref) => ref.get(),
        set: (ref, val) => ref.set(val),
      });
    },
  };
}

describe("lifecycleFlows", () => {
  it("sends each email step at most once and respects marketing opt-out", async () => {
    const db = makeDb({
      "flow-enrollments/enr1": { flowId: "welcome", email: "reader@example.com", stepIndex: 0, sentStepIds: [] },
    });
    const sendEmail = vi.fn().mockResolvedValue(undefined);
    const flow = {
      id: "welcome",
      name: "Welcome",
      trigger: "first_order",
      enabled: true,
      steps: [{ id: "s1", kind: "send_email", templateKey: "welcome_story" }],
    };

    const res = await advanceEnrollment(db, {
      flow,
      enrollmentId: "enr1",
      enrollment: db.store.get("flow-enrollments/enr1"),
      sendEmail,
      isOptedOut: async () => false,
    });
    expect(res).toEqual({ status: "sent", templateKey: "welcome_story" });
    expect(sendEmail).toHaveBeenCalledTimes(1);

    // Duplicate re-run on same stepIndex does not re-send
    const dup = await advanceEnrollment(db, {
      flow,
      enrollmentId: "enr1",
      enrollment: { flowId: "welcome", email: "reader@example.com", stepIndex: 0, sentStepIds: [] },
      sendEmail,
      isOptedOut: async () => false,
    });
    expect(dup).toEqual({ status: "duplicate_skipped" });
    expect(sendEmail).toHaveBeenCalledTimes(1);

    // Opted-out recipient stops immediately
    const opted = await advanceEnrollment(db, {
      flow,
      enrollmentId: "enr2",
      enrollment: { flowId: "welcome", email: "no@example.com", stepIndex: 0 },
      sendEmail,
      isOptedOut: async () => true,
    });
    expect(opted).toEqual({ status: "opted_out" });
  });
});
