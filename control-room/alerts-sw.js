// Shows an alert on the owner's phone (services/ownerAlerts) and opens its page when it's tapped. It keeps no copy of
// anything and never answers a page's own requests.
self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* an empty alert still shows */ }
  event.waitUntil(self.registration.showNotification(data.title || "Something needs you", {
    body: data.body || "", tag: data.tag || undefined, renotify: Boolean(data.tag), data: { url: data.url || "" }, icon: new URL("app-icon-192.png", self.location.href).href,
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const home = new URL("./", self.location.href);
  let url = home;
  try {
    const asked = new URL(event.notification.data.url, home);
    if (asked.origin === home.origin && asked.pathname.startsWith(home.pathname)) url = asked;
  } catch { /* Today */ }
  event.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => new URL(c.url).pathname.startsWith(home.pathname));
    if (!open) return self.clients.openWindow(url.href);
    await open.focus();
    // Only the # changes, so the room stays open and signed in.
    return open.navigate ? open.navigate(url.href).catch(() => self.clients.openWindow(url.href)) : null;
  })());
});
