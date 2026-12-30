// The names of the keys no service of its own holds, shared by the deploy (server/deploy.js) and the control room's
// Connections page (control-room/connections.js). Names only, never a value.

/**
 * Connect Shippo (services/shippo/link.js): Colophon's Shippo partner registration. Optional: until both are there,
 * every shop's Live rates and labels card says it opens soon. SHIPPO_UTM_SOURCE (Shippo's tracking word) is plain settings.
 */
export const SHIPPO_SECRETS = Object.freeze([
  { env: "SHIPPO_CLIENT_ID", secret: "shippo-client-id", api: true, jobs: false },
  { env: "SHIPPO_CLIENT_SECRET", secret: "shippo-client-secret", api: true, jobs: false },
]);

/**
 * Colophon's own registrations with Klaviyo, Mailchimp, Discord and Slack, for "Continue with Klaviyo" and the like
 * (services/connectors/signIn.js). Optional: until they're there, those apps are connected by pasting. The nightly and
 * ten-minute jobs renew Klaviyo's pass, so they need its two as well.
 */
export const SIGN_IN_SECRETS = Object.freeze([
  { env: "KLAVIYO_CLIENT_ID", secret: "klaviyo-client-id", api: true, jobs: true },
  { env: "KLAVIYO_CLIENT_SECRET", secret: "klaviyo-client-secret", api: true, jobs: true },
  { env: "MAILCHIMP_CLIENT_ID", secret: "mailchimp-client-id", api: true, jobs: false },
  { env: "MAILCHIMP_CLIENT_SECRET", secret: "mailchimp-client-secret", api: true, jobs: false },
  { env: "SLACK_CLIENT_ID", secret: "slack-client-id", api: true, jobs: false },
  { env: "SLACK_CLIENT_SECRET", secret: "slack-client-secret", api: true, jobs: false },
  { env: "DISCORD_CLIENT_ID", secret: "discord-client-id", api: true, jobs: false },
]);
