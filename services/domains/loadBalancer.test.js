import { test } from "node:test";
import assert from "node:assert/strict";
import { createLoadBalancerDomainBackend, safeCertEntryId } from "./loadBalancer.js";

test("loadBalancer domain backend attaches, checks, and detaches Certificate Map entries", async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : null });
    return { ok: true, status: 200, json: async () => ({ name: url, state: "ACTIVE" }) };
  };
  const lb = createLoadBalancerDomainBackend({ projectId: "lmb-test-shop", fetch, token: async () => "tok" });
  assert.equal(safeCertEntryId("Shop.Example.COM"), "shop-shop-example-com");

  await lb.attachDomain("shop.example.com", "projects/lmb-test-shop/locations/global/certificates/c1");
  await lb.status("shop.example.com");
  await lb.detachDomain("shop.example.com");

  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].body.hostname, "shop.example.com");
  assert.equal(calls[1].method, "GET");
  assert.equal(calls[2].method, "DELETE");
});
