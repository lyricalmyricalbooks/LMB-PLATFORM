// Puts the Google link together from its clients. The hosted function (not yet) builds the real ones; tests pass the
// pretend ones from fakes.js.
//
//   const link = createGoogleLink({ config: readGoogleConfig(env), google: createGoogleApi({ fetch, app, redirectUrl }),
//     connections, states, registry, auditLog, shopFirebase, domainsCall: domainsBridge(domainService) });
//   link.service      the doors (http.js handleGoogle)
//   link.teardown     teardownOnClose / teardownBeforeDelete for the closing sweep's hooks
//   link.status       googleStatus / runAgain for the control room
//   link.gmailSend    for the email service (services/email/index.js `gmailSend`)
import { createGoogleConnect } from "./connect.js";
import { createGoogleTeardown } from "./teardown.js";
import { createGoogleStatus } from "./status.js";
import { createGoogleService } from "./service.js";
import { createTokens } from "./tokens.js";
import { createGmailSend } from "./gmail.js";

export function createGoogleLink({ config, google, connections, people: peopleStore = null, states, registry, auditLog, shopFirebase, domainsCall, beforeAdsStop = null, now = () => Date.now() }) {
  const tokens = createTokens({ google, connections, config, now });
  // A services shop's team members' own grants (their busy times only), sealed the same way, kept apart from the shop's.
  const people = peopleStore ? createTokens({ google, connections: peopleStore, config, now }) : null;
  const connect = createGoogleConnect({ google, tokens, shopFirebase, domainsCall, registry, auditLog, config, now });
  const teardown = createGoogleTeardown({ google, tokens, people, shopFirebase, domainsCall, registry, auditLog, now });
  const status = createGoogleStatus({ registry, connect, teardown, tokens, now });
  const service = createGoogleService({ config, google, tokens, people, states, registry, connect, teardown, beforeAdsStop, now });
  const gmailSend = createGmailSend({ google, tokens, registry, config, now });
  return { tokens, people, connect, teardown, status, service, gmailSend };
}
