// External HTTPS Load Balancer + Certificate Manager domain routing adapter for >40 custom-domain shops.
const CERT_MANAGER = "https://certificatemanager.googleapis.com/v1";

export function safeCertEntryId(domain) {
  return `shop-${String(domain ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 55)}`;
}

export function createLoadBalancerDomainBackend({ projectId, location = "global", certMap = "shops-cert-map", fetch = globalThis.fetch, token }) {
  if (!projectId || typeof fetch !== "function" || typeof token !== "function") {
    throw new Error("Load balancer domain backend needs projectId, fetch, and token");
  }
  const mapBase = `${CERT_MANAGER}/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(location)}/certificateMaps/${encodeURIComponent(certMap)}`;

  async function call(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) throw new Error(`Certificate Manager answered ${res.status}`);
    return res.json().catch(() => ({}));
  }

  return {
    backend: "load-balancer",
    async attachDomain(domain, certificateName) {
      const id = safeCertEntryId(domain);
      return call("POST", `${mapBase}/certificateMapEntries?certificateMapEntryId=${encodeURIComponent(id)}`, {
        hostname: domain,
        certificates: [certificateName],
      });
    },
    async detachDomain(domain) {
      const id = safeCertEntryId(domain);
      return call("DELETE", `${mapBase}/certificateMapEntries/${encodeURIComponent(id)}`);
    },
    async status(domain) {
      const id = safeCertEntryId(domain);
      return call("GET", `${mapBase}/certificateMapEntries/${encodeURIComponent(id)}`);
    },
  };
}
