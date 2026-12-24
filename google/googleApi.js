// The Google client for the Google link: the press's sign-in and every Google service the connect and teardown jobs
// touch, over an injected `fetch` (tests use the pretend Google in fakes.js, which has the same calls). Every address is
// in endpoints.js. Each call takes the press's access token first; the service refreshes it (google/service.js).
import {
  ADS, ANALYTICS_ADMIN, ANALYTICS_ADMIN_ALPHA, AUTHORIZE_URL, BUSINESS_ACCOUNTS, CALENDAR, DRIVE, GMAIL, MERCHANT, MERCHANT_ACCOUNTS,
  MERCHANT_DATASOURCES, REVOKE_URL, SEARCH_CONSOLE, SHEETS, SITE_VERIFICATION, TOKEN_URL, USERINFO_URL, YOUTUBE,
} from "./endpoints.js";

export class GoogleError extends Error {
  constructor(status, message, { reason = null, grant = null } = {}) {
    super(message);
    this.name = "GoogleError";
    this.status = status;
    this.reason = reason;
    this.grant = grant;
    // The other service's answer, never words for a press (signup/api.js isOurError).
    this.fromProvider = "google";
  }
}

const FOLDER = "application/vnd.google-apps.folder";
const enc = encodeURIComponent;

export function createGoogleApi({ fetch = globalThis.fetch, app, redirectUrl, now = () => Date.now(), timeoutMs = 30000 }) {
  async function call(method, url, token, { body, query, headers = {} } = {}) {
    const address = new URL(url);
    for (const [key, value] of Object.entries(query ?? {})) if (value !== undefined && value !== null) address.searchParams.set(key, String(value));
    const response = await fetch(address.toString(), {
      method,
      headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const answer = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = answer?.error ?? {};
      // Google Ads keeps its real reason one level down.
      const inner = error.details?.find?.((d) => Array.isArray(d?.errors))?.errors?.[0]?.message;
      throw new GoogleError(response.status, inner || error.message || `Google answered ${response.status}`, { reason: error.status ?? error.errors?.[0]?.reason ?? null });
    }
    return answer;
  }

  async function tokenCall(params) {
    if (!app) throw new GoogleError(503, "The Google link has no sign-in keys");
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, ...params }).toString(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const answer = await response.json().catch(() => ({}));
    if (!response.ok) throw new GoogleError(response.status, answer.error_description || "Google refused the sign-in", { grant: answer.error ?? null });
    return {
      accessToken: answer.access_token,
      refreshToken: answer.refresh_token ?? null,
      accessExpiresAt: new Date(now() + Number(answer.expires_in ?? 3600) * 1000).toISOString(),
      scopes: String(answer.scope ?? "").split(/\s+/).filter(Boolean),
    };
  }

  return {
    // ---- Sign-in ----

    /** Google's Allow page. `access_type=offline` + `prompt=consent` gives a refresh token; earlier grants are kept. */
    authorizeUrl({ state, scopes, loginHint }) {
      const url = new URL(AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_id: app?.clientId ?? "", redirect_uri: redirectUrl ?? "", response_type: "code", scope: scopes.join(" "),
        access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
        ...(loginHint ? { login_hint: loginHint } : {}),
      }).toString();
      return url.toString();
    },
    exchangeCode: (code) => tokenCall({ code, grant_type: "authorization_code", redirect_uri: redirectUrl ?? "" }),
    refresh: (refreshToken) => tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" }),
    async revoke(token) {
      const response = await fetch(REVOKE_URL, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }).toString(), signal: AbortSignal.timeout(timeoutMs),
      });
      // 400 "invalid_token": already revoked or expired, which is what we wanted.
      if (!response.ok && response.status !== 400) throw new GoogleError(response.status, "Google didn't take the access back");
    },
    whoami: async (token) => ({ email: String((await call("GET", USERINFO_URL, token)).email ?? "").toLowerCase() }),

    // ---- Analytics ----
    accountSummaries: async (token) => (await call("GET", `${ANALYTICS_ADMIN}/accountSummaries`, token, { query: { pageSize: 200 } })).accountSummaries ?? [],
    createProperty: (token, { account, displayName, timeZone, currencyCode }) =>
      call("POST", `${ANALYTICS_ADMIN}/properties`, token, { body: { parent: account, displayName, timeZone, currencyCode, industryCategory: "BOOKS_AND_LITERATURE" } }),
    getProperty: (token, property) => call("GET", `${ANALYTICS_ADMIN}/${property}`, token),
    listStreams: async (token, property) => (await call("GET", `${ANALYTICS_ADMIN}/${property}/dataStreams`, token)).dataStreams ?? [],
    createWebStream: (token, property, { displayName, defaultUri }) =>
      call("POST", `${ANALYTICS_ADMIN}/${property}/dataStreams`, token, { body: { type: "WEB_DATA_STREAM", displayName, webStreamData: { defaultUri } } }),
    listAccessBindings: async (token, property) => (await call("GET", `${ANALYTICS_ADMIN_ALPHA}/${property}/accessBindings`, token)).accessBindings ?? [],
    createAccessBinding: (token, property, { user, roles }) => call("POST", `${ANALYTICS_ADMIN_ALPHA}/${property}/accessBindings`, token, { body: { user, roles } }),
    deleteAccessBinding: (token, binding) => call("DELETE", `${ANALYTICS_ADMIN_ALPHA}/${binding}`, token),

    // ---- Site verification and Search Console ----
    verificationToken: async (token, { type, identifier, method }) =>
      call("POST", `${SITE_VERIFICATION}/token`, token, { body: { site: { type, identifier }, verificationMethod: method } }),
    verifySite: (token, { type, identifier, method }) =>
      call("POST", `${SITE_VERIFICATION}/webResource`, token, { query: { verificationMethod: method }, body: { site: { type, identifier } } }),
    getWebResource: (token, id) => call("GET", `${SITE_VERIFICATION}/webResource/${enc(id)}`, token),
    setOwners: (token, id, resource) => call("PUT", `${SITE_VERIFICATION}/webResource/${enc(id)}`, token, { body: resource }),
    addSite: (token, siteUrl) => call("PUT", `${SEARCH_CONSOLE}/sites/${enc(siteUrl)}`, token),
    submitSitemap: (token, siteUrl, sitemapUrl) => call("PUT", `${SEARCH_CONSOLE}/sites/${enc(siteUrl)}/sitemaps/${enc(sitemapUrl)}`, token),

    // ---- Merchant Center ----
    listMerchantAccounts: async (token) => (await call("GET", `${MERCHANT_ACCOUNTS}/accounts`, token)).accounts ?? [],
    // An account made through the API is linked to its provider, which is Colophon's own Merchant Center account
    // (code plan 15.14). Google's reference page for this call was not readable when this was written, so the
    // `service` shape follows the service-provider guide; the first real run (15.7) confirms it.
    createMerchantAccount: (token, { accountName, ownerEmail, timeZone, languageCode, providerId }) =>
      call("POST", `${MERCHANT_ACCOUNTS}/accounts:createAndConfigure`, token, {
        body: {
          account: { accountName, timeZone: { id: timeZone }, languageCode },
          users: [{ userId: ownerEmail, user: { accessRights: ["ADMIN"] } }],
          service: [{ provider: `accounts/${providerId}`, accountManagement: {} }],
        },
      }),
    // One-time developer registration (code plan 15.4, F13): links Colophon's Google project to its own Merchant Center
    // account so the Merchant API can be called. Run once by hand with the platform's own token. The path and body follow
    // Google's registration guide and are to be confirmed by the first real run (15.7).
    registerMerchantDeveloper: (token, { account, developerEmail }) =>
      call("POST", `${MERCHANT_ACCOUNTS}/${account}/developerRegistration:registerGcp`, token, { body: { developerEmail } }),
    listDataSources: async (token, account) => (await call("GET", `${MERCHANT_DATASOURCES}/${account}/dataSources`, token)).dataSources ?? [],
    createDataSource: (token, account, { displayName, fileUri, feedLabel, contentLanguage, countries, timeZone }) =>
      call("POST", `${MERCHANT_DATASOURCES}/${account}/dataSources`, token, {
        body: {
          displayName,
          primaryProductDataSource: { channel: "ONLINE_PRODUCTS", feedLabel, contentLanguage, countries },
          fileInput: { fetchSettings: { enabled: true, fileUri, frequency: "FREQUENCY_DAILY", timeZone: timeZone || "America/Toronto" }, fileName: "books.xml" },
        },
      }),
    // The shelf file ("In stock near you", shelf.js): what is in the shop itself, read once a day like the product file.
    createShelfSource: (token, account, { displayName, fileUri, feedLabel, contentLanguage, timeZone }) =>
      call("POST", `${MERCHANT_DATASOURCES}/${account}/dataSources`, token, {
        body: {
          displayName,
          localInventoryDataSource: { feedLabel, contentLanguage },
          fileInput: { fetchSettings: { enabled: true, fileUri, frequency: "FREQUENCY_DAILY", timeZone: timeZone || "America/Toronto" }, fileName: "shelf.xml" },
        },
      }),
    listMapsProfiles: async (token, account) => (await call("GET", `${MERCHANT_ACCOUNTS}/${account}/gbpAccounts`, token)).gbpAccounts ?? [],
    /** Google emails this address to allow the link; unanswered after 7 days, the request is gone. */
    askForMapsProfile: (token, account, gbpEmail) => call("POST", `${MERCHANT_ACCOUNTS}/${account}/gbpAccounts:linkGbpAccount`, token, { body: { gbpEmail } }),
    useMapsProfile: (token, account, externalAccountId) =>
      call("POST", `${MERCHANT_ACCOUNTS}/${account}/services:propose`, token, {
        body: { provider: "providers/GOOGLE_BUSINESS_PROFILE", accountService: { externalAccountId, localListingManagement: {} } },
      }),
    listShelfSettings: async (token, account) => (await call("GET", `${MERCHANT_ACCOUNTS}/${account}/omnichannelSettings`, token)).omnichannelSettings ?? [],
    /** GHLSF: Google shows its own page for the shop, so the shop's product pages need nothing added. */
    createShelfSetting: (token, account, { regionCode, contact, contactEmail }) =>
      call("POST", `${MERCHANT_ACCOUNTS}/${account}/omnichannelSettings`, token, {
        body: { regionCode, lsfType: "GHLSF", inStock: {}, inventoryVerification: { contact, contactEmail } },
      }),
    askForShelfCheck: (token, name) => call("POST", `${MERCHANT_ACCOUNTS}/${name}:requestInventoryVerification`, token, { body: {} }),
    deleteDataSource: (token, name) => call("DELETE", `${MERCHANT_DATASOURCES}/${name}`, token),
    /** Products Google turned down or warned about, from Merchant API v1 (`productStatus.itemLevelIssues`). */
    async listProductProblems(token, account) {
      const found = [];
      let pageToken;
      do {
        const page = await call("GET", `${MERCHANT}/products/v1/${account}/products`, token, { query: { pageSize: 250, pageToken } });
        for (const product of page.products ?? []) {
          const issues = (product.productStatus?.itemLevelIssues ?? []).filter((i) => i.severity === "DISAPPROVED" || i.severity === "DEMOTED" || i.severity === "ERROR");
          if (issues.length) found.push({ offerId: product.offerId ?? "", title: product.productAttributes?.title ?? "", issues: issues.map((i) => ({ severity: i.severity, description: i.description ?? i.title ?? "", resolution: i.detail ?? "" })) });
        }
        pageToken = page.nextPageToken;
      } while (pageToken && found.length < 500);
      return found;
    },
    enableFreeListings: (token, account) => call("POST", `${MERCHANT_ACCOUNTS}/${account}/programs/free-listings:enable`, token, { body: {} }),

    // ---- Gmail (only once Julian switches sending on) ----
    sendGmail: (token, raw) => call("POST", `${GMAIL}/users/me/messages/send`, token, { body: { raw } }),

    // ---- Optional extras ----
    async findFolder(token, name) {
      const q = `mimeType='${FOLDER}' and name='${name.replace(/'/g, "\\'")}' and trashed=false`;
      return (await call("GET", `${DRIVE}/files`, token, { query: { q, fields: "files(id,name)" } })).files?.[0] ?? null;
    },
    createFolder: (token, name) => call("POST", `${DRIVE}/files`, token, { body: { name, mimeType: FOLDER }, query: { fields: "id,name" } }),
    /** A new spreadsheet in the press's own Drive with one tab, \"Stock\". Allowed by `drive.file` because this app makes it. */
    createSpreadsheet: (token, title, tabs = ["Stock"]) =>
      call("POST", SHEETS, token, { body: { properties: { title }, sheets: tabs.map((t) => ({ properties: { title: t } })) }, query: { fields: "spreadsheetId,spreadsheetUrl" } }),
    /** The titles of a spreadsheet's tabs. */
    sheetTabs: async (token, spreadsheetId) =>
      ((await call("GET", `${SHEETS}/${enc(spreadsheetId)}`, token, { query: { fields: "sheets.properties.title" } })).sheets ?? []).map((s) => s.properties?.title),
    /** Adds tabs a sheet made before them doesn't have yet. */
    addSheetTabs: (token, spreadsheetId, tabs) =>
      call("POST", `${SHEETS}/${enc(spreadsheetId)}:batchUpdate`, token, { body: { requests: tabs.map((t) => ({ addSheet: { properties: { title: t } } })) } }),
    /** Replaces one tab's cells with `values`. RAW, so nothing typed into a title is ever read as a formula. */
    async writeSheetTab(token, spreadsheetId, tab, values) {
      await call("POST", `${SHEETS}/${enc(spreadsheetId)}/values/${enc(tab)}:clear`, token, { body: {} });
      return call("PUT", `${SHEETS}/${enc(spreadsheetId)}/values/${enc(`${tab}!A1`)}`, token, { query: { valueInputOption: "RAW" }, body: { range: `${tab}!A1`, majorDimension: "ROWS", values } });
    },
    /** A sheet's title and its tabs (plan 23.42). */
    async readSheetInfo(token, spreadsheetId) {
      const answer = await call("GET", `${SHEETS}/${enc(spreadsheetId)}`, token, { query: { fields: "properties.title,sheets.properties(sheetId,title,hidden)" } });
      return {
        title: String(answer.properties?.title ?? ""),
        tabs: (answer.sheets ?? []).map((s) => ({ id: s.properties?.sheetId ?? 0, title: String(s.properties?.title ?? ""), hidden: s.properties?.hidden === true })),
      };
    },
    /** One tab's cells as the press sees them (formatted text: a date stays a date, a price keeps its look). */
    async readSheetValues(token, spreadsheetId, tab) {
      const range = `'${tab.replace(/'/g, "''")}'`;
      const answer = await call("GET", `${SHEETS}/${enc(spreadsheetId)}/values/${enc(range)}`, token, { query: { majorDimension: "ROWS", valueRenderOption: "FORMATTED_VALUE" } });
      return answer.values ?? [];
    },
    myChannel: async (token) => (await call("GET", `${YOUTUBE}/channels`, token, { query: { part: "snippet", mine: "true" } })).items?.[0] ?? null,
    channelVideos: async (token, channelId) =>
      (await call("GET", `${YOUTUBE}/search`, token, { query: { part: "snippet", channelId, type: "video", order: "date", maxResults: 50 } })).items ?? [],
    getCalendar: (token, id) => call("GET", `${CALENDAR}/calendars/${enc(id)}`, token),
    createCalendar: (token, { summary, timeZone }) => call("POST", `${CALENDAR}/calendars`, token, { body: { summary, timeZone } }),
    /**
     * One event in a calendar Colophon made, under our own id: replaced when it is there, made when it isn't. With
     * `meet`, Google adds a video call (the same request id answers the same call, so a move keeps the link).
     */
    async putEvent(token, calendarId, eventId, event, { meet = false } = {}) {
      const body = { ...event, id: eventId, ...(meet ? { conferenceData: { createRequest: { requestId: eventId, conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}) };
      const query = { conferenceDataVersion: 1, sendUpdates: "none" };
      try {
        return await call("PUT", `${CALENDAR}/calendars/${enc(calendarId)}/events/${enc(eventId)}`, token, { body, query });
      } catch (err) {
        if (!(err instanceof GoogleError) || err.status !== 404) throw err;
        return call("POST", `${CALENDAR}/calendars/${enc(calendarId)}/events`, token, { body, query });
      }
    },
    /** When the signed-in person is busy between two times (their main calendar): `[{ start, end }]` as ISO times. */
    async freeBusy(token, timeMin, timeMax) {
      const answer = await call("POST", `${CALENDAR}/freeBusy`, token, { body: { timeMin, timeMax, items: [{ id: "primary" }] } });
      const cal = answer?.calendars?.primary;
      if (cal?.errors?.length) throw new GoogleError(502, `Google couldn't read the calendar: ${cal.errors[0]?.reason || "unknown"}`);
      return (cal?.busy ?? []).map((b) => ({ start: b.start, end: b.end }));
    },
    deleteEvent: (token, calendarId, eventId) => call("DELETE", `${CALENDAR}/calendars/${enc(calendarId)}/events/${enc(eventId)}`, token, { query: { sendUpdates: "none" } }),
    listBusinessAccounts: async (token) => (await call("GET", `${BUSINESS_ACCOUNTS}/accounts`, token)).accounts ?? [],
    async listAdsCustomers(token) {
      const answer = await call("GET", `${ADS}/customers:listAccessibleCustomers`, token);
      return (answer.resourceNames ?? []).map((name) => name.replace(/^customers\//, ""));
    },
    createProductLink: (token, customerId, merchantId) =>
      call("POST", `${ADS}/customers/${enc(customerId)}/productLinks:create`, token, {
        body: { productLink: { merchantCenter: { merchantCenterId: merchantId } } },
      }),
    removeProductLink: (token, customerId, resourceName) =>
      call("POST", `${ADS}/customers/${enc(customerId)}/productLinks:remove`, token, { body: { resourceName } }),
    /** Rows of a Google Ads query (services/ads/google.js). */
    async adsSearch(token, customerId, query) {
      const answer = await call("POST", `${ADS}/customers/${enc(customerId)}/googleAds:search`, token, { body: { query } });
      return answer.results ?? [];
    },
    /** Several changes in one go, all or none; answers the names of what was made, in the same order. */
    async adsMutate(token, customerId, mutateOperations) {
      const answer = await call("POST", `${ADS}/customers/${enc(customerId)}/googleAds:mutate`, token, { body: { mutateOperations } });
      return (answer.mutateOperationResponses ?? []).map((r) => Object.values(r)[0]?.resourceName ?? null);
    },
  };
}
