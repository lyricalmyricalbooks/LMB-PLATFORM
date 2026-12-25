// A shop shown inside the admin (the designer, All pages, the pictures on Online store) asks for its first page's code
// before it draws anything. Drawn the usual way it shows a loading screen first, and React keeps one of those up for at
// least 300 ms; nobody sees it here, because the frame around it has its own.
export function firstPageCode(win: Window = window): Promise<unknown> | null {
  const { pathname, search } = win.location;
  if (win.parent === win || new URLSearchParams(search).get("preview") !== "true") return null;
  const code = /\/(books|products)\/[^/]+\/?$/.test(pathname) ? import("../features/site/BookDetail")
    : /\/page\/[^/]+\/?$/.test(pathname) ? import("../features/site/PageView")
    : pathname === import.meta.env.BASE_URL || /\/collections\/[^/]+\/?$/.test(pathname) ? import("../components/MainSite")
    : null;
  // A page whose code can't come is drawn as usual, which says so.
  return code && code.catch(() => null);
}
