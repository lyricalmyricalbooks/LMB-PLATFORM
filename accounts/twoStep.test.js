import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerTwoStepProblem, teamTwoStepProblem } from "./twoStep.js";

test("teamTwoStepProblem enforces 2FA for owner, staff, and bookkeeper when enabled on shop", () => {
  const without2fa = { firebase: {} };
  const with2fa = { firebase: { sign_in_second_factor: "totp" } };
  const offShop = { billing: { status: "active" } };
  const onShop = { billing: { status: "active" }, security: { teamTwoStepRequired: true } };

  assert.equal(teamTwoStepProblem(without2fa, offShop, "staff"), null);
  assert.equal(teamTwoStepProblem(without2fa, onShop, "staff")?.status, 403);
  assert.equal(teamTwoStepProblem(without2fa, onShop, "bookkeeper")?.status, 403);
  assert.equal(teamTwoStepProblem(with2fa, onShop, "staff"), null);
  assert.equal(ownerTwoStepProblem(without2fa, onShop)?.status, 403);
});
