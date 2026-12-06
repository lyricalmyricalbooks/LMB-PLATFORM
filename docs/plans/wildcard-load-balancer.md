# Scaling Past 40 Custom Domains (External HTTPS Load Balancer + Certificate Manager)

Firebase Hosting caps custom domains per site (~40 shops). Once the shared project approaches this limit, switch `DOMAINS_BACKEND=lb` to route custom domains through Google Cloud External Application Load Balancer + Certificate Manager:

1. **Certificate Map (`shops-cert-map`)**: `services/domains/loadBalancer.js` registers each verified shop domain as a `CertificateMapEntry` with DNS-authorized Google-managed certificates.
2. **Backend Routing**: Requests hit the shared `frontDoor` Cloud Run / Hosting origin with the original `Host` header preserved, so `addresses/{host}` continues resolving each shop cleanly without per-domain Hosting limits.
3. **Cutover**: Migrate existing custom domains into the Certificate Map, verify `ACTIVE` TLS state via `lb.status(domain)`, and flip DNS A/AAAA records to the global anycast LB IP.
