// Shared by the account home and the standalone billing page.
export function accountNavigation(user, logout, shopId = null) {
  const nav = document.querySelector("#nav-in");
  nav.replaceChildren();
  nav.hidden = !user;
  if (!user) return;
  const link = (textContent, href) => Object.assign(document.createElement("a"), { textContent, href });
  const home = shopId !== null ? "/account/" : "";
  const help = shopId !== null ? `/account/?shop=${encodeURIComponent(shopId)}#get-help` : "#get-help";
  const menu = document.createElement("details");
  menu.className = "cp-more profile-menu";
  const avatar = document.createElement("summary");
  avatar.className = "cp-avatar";
  avatar.textContent = user.email?.[0] || "?";
  avatar.setAttribute("aria-label", `Account menu for ${user.email}`);
  const options = document.createElement("div");
  options.className = "cp-more-list";
  const exit = Object.assign(document.createElement("button"), { type: "button", textContent: "Sign out" });
  exit.addEventListener("click", logout);
  options.append(link("Account settings", home + "#account"), exit);
  menu.append(avatar, options);
  nav.append(link("Your shops", shopId ? "/account/?shop=" + encodeURIComponent(shopId) : "/account/"), link("Account", home + "#account"), link("Help", help), menu);
}

export function markCurrent(view) {
  const index = ["account", "twostep", "recovery", "delete"].includes(view) ? 1 : view === "help" ? 2 : 0;
  document.querySelectorAll("#nav-in > a").forEach((link, i) => {
    if (index === i) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

document.addEventListener("click", (event) => {
  const menu = document.querySelector(".profile-menu[open]");
  if (menu && !menu.querySelector("summary").contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  const menu = document.querySelector(".profile-menu[open]");
  if (menu && event.key === "Escape") {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

export function addIcons() {
  const paths = {
    lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3",
    shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6z M8 12l3 3 5-6",
    exit: "M10 3H4v18h6 M9 12h13m-5-5 5 5-5 5",
    book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
    chat: "M6 18q-4-3-4-7a10 8 0 1 1 10 8h-2l-6 3z",
    mail: "M2 5h20v14H2z M2 5l10 8L22 5",
  };
  const ns = "http://www.w3.org/2000/svg";
  for (const row of document.querySelectorAll("[data-icon]")) {
    if (row.querySelector("svg")) continue;
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[row.dataset.icon]);
    svg.append(path);
    row.prepend(svg);
  }
}
