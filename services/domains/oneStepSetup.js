// Writes what one-step connecting needs, for a person to look at before anything is made public (docs/run-book.md):
// the template file, and the lines that publish the public key. It sends nothing anywhere.
//
//   DOMAIN_CONNECT_PROVIDER_ID=colophon.example DOMAIN_CONNECT_PRIVATE_KEY=... DOMAIN_CONNECT_REDIRECT_URL=https://... \
//     node services/domains/oneStepSetup.js [logo address] > colophon.example.shop.json
import { pathToFileURL } from "node:url";
import { readDomainConnectConfig } from "./config.js";
import { colophonTemplate, publicKeyLines } from "./domainConnect.js";

/** `{ file, template, key: { host, lines } }` from the platform's settings. */
export function oneStepSetup(env, { logoUrl } = {}) {
  const config = readDomainConnectConfig(env);
  if (!config) throw new Error("Set DOMAIN_CONNECT_PROVIDER_ID, DOMAIN_CONNECT_PRIVATE_KEY and DOMAIN_CONNECT_REDIRECT_URL first");
  return {
    file: `${config.providerId}.${config.serviceId}.json`,
    template: colophonTemplate({ providerId: config.providerId, serviceId: config.serviceId, syncRedirectDomain: new URL(config.redirectUrl).hostname, logoUrl }),
    key: { host: `${config.keyHost}.${config.providerId}`, lines: publicKeyLines(config.privateKey) },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { file, template, key } = oneStepSetup(process.env, { logoUrl: process.argv[2] });
  console.log(JSON.stringify(template, null, 4));
  console.error(`\nSave the template as ${file}.\nPublish these text lines at ${key.host}:\n${key.lines.join("\n")}`);
}
