// Rank the enabled catalogue without changing the operator's ordering inside each group.
const groups = {
  books: ["juniper-catalogue", "aurel-editorial", "starter-gallery"],
  products: ["juniper-slow-season", "starter-warehouse", "starter-larder"],
  services: ["starter-salon", "starter-workshop", "starter-commission"],
};
const descriptions = {
  "juniper-catalogue": ["Browse titles by collection", "Explorer les titres par collection"],
  "aurel-editorial": ["Feature an author or a release", "Présenter un auteur ou une nouveauté"],
  "starter-gallery": ["Showcase covers and artwork", "Mettre en valeur les couvertures et les œuvres"],
  "juniper-slow-season": ["Tell your brand’s story", "Raconter l’histoire de votre marque"],
  "starter-warehouse": ["Browse a large range of products", "Explorer une vaste gamme de produits"],
  "starter-larder": ["Highlight seasonal favourites", "Présenter les coups de cœur de saison"],
  "starter-salon": ["Show services and appointment times", "Présenter les services et les rendez-vous"],
  "starter-workshop": ["Introduce classes and workshops", "Présenter les cours et les ateliers"],
  "starter-commission": ["Feature your portfolio", "Présenter vos réalisations"],
};
export function suggested(starters, type, catalogue) {
  const books = ["books", "zines", "comics", "mixed"].includes(catalogue);
  const ids = groups[type === "products" ? (books ? "books" : "products") : "services"];
  return [...starters].sort((a,b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id)));
}

export function previewPath(pick, type, catalogue, activity, country) {
  const query = new URLSearchParams({ starter: pick.look, style: pick.lookStyle });
  if (country === "US" || country === "CA") query.set("country", country);
  if (type) {
    const products = ["books", "zines", "comics", "mixed"].includes(catalogue) ? "books"
      : ["clothing", "shoes"].includes(catalogue) ? "clothing" : "home";
    query.set("kind", type);
    query.set("sells", type === "products" ? products : activity === "hair" ? "beauty" : "studio");
  }
  return "/demo/?" + query;
}

export function starterGallery(root, french, choose) {
  const t = (en, fr) => french ? fr : en;
  const make = (tag, text = "") => Object.assign(document.createElement(tag), { textContent: text });
  const box = make("details"), heading = make("summary"), grid = make("div");
  const description = make("p", t("Optional. These are sample shops. You can change your design in Studio later.",
    "Facultatif. Ces boutiques sont fictives. Vous pourrez modifier votre modèle dans Studio."));
  const buttons = make("div");
  const button = text => Object.assign(make("button", text), { type: "button" });
  // Render one real sample storefront on demand. No account fields or merchant content enter its URL.
  function preview(entry, select, view, apply) {
    const modal = make("dialog");
    modal.className = "sg-preview";
    const title = make("strong", entry.name + " · " + t("Sample shop", "Boutique fictive"));
    title.id = "sg-preview-title";
    modal.setAttribute("aria-labelledby", title.id);
    const close = button(t("Close", "Fermer"));
    const use = button(t("Choose this design", "Choisir ce modèle"));
    const phone = button(t("Phone", "Téléphone"));
    const wide = button(t("Desktop", "Ordinateur"));
    const style = select.cloneNode(true);
    style.value = select.value;
    style.removeAttribute("name");
    const outside = make("a", t("Open in new tab ↗", "Nouvel onglet ↗"));
    outside.target = "_blank";
    outside.rel = "noopener noreferrer";
    const language = make("select");
    language.setAttribute("aria-label", t("Preview language", "Langue de l’aperçu"));
    language.add(new Option("English", "en"));
    language.add(new Option("Français", "fr"));
    language.value = french ? "fr" : "en";
    const currency = make("select");
    currency.setAttribute("aria-label", t("Sample currency", "Devise de l’aperçu"));
    currency.add(new Option("CAD", "CA"));
    currency.add(new Option("USD", "US"));
    currency.value = context.country === "US" ? "US" : "CA";
    const viewport = make("div");
    viewport.className = "sg-viewport";
    const frame = make("iframe");
    frame.title = title.textContent;
    frame.referrerPolicy = "no-referrer";
    const loading = make("span");
    loading.setAttribute("role", "status");
    function show() {
      const url = new URL(view.href);
      url.searchParams.set("style", style.value);
      url.searchParams.set("lang", language.value);
      url.searchParams.set("country", currency.value);
      frame.title = title.textContent + " · " + language.selectedOptions[0].textContent;
      outside.href = url.href;
      url.searchParams.set("embed", "1");
      loading.textContent = t("Loading preview…", "Chargement de l’aperçu…");
      frame.onload = () => { loading.textContent = ""; };
      frame.src = url.href;
    }
    const header = make("div"), footer = make("div");
    header.append(title, close);
    footer.append(phone, wide, style, language, currency, outside, use);
    viewport.append(frame);
    modal.append(header, footer, loading, viewport);
    document.body.append(modal);
    let mobile = window.innerWidth < 700;
    function resize() {
      const width = mobile ? 390 : 1280;
      const scale = Math.min(1, viewport.clientWidth / width);
      if (!scale) return;
      frame.style.width = width + "px";
      frame.style.height = Math.floor(viewport.clientHeight / scale) + "px";
      frame.style.transform = "scale(" + scale + ")";
      frame.style.left = Math.max(0, (viewport.clientWidth - width * scale) / 2) + "px";
      phone.setAttribute("aria-pressed", String(mobile));
      wide.setAttribute("aria-pressed", String(!mobile));
    }
    const observer = new ResizeObserver(resize);
    phone.onclick = () => { mobile = true; resize(); };
    wide.onclick = () => { mobile = false; resize(); };
    currency.onchange = language.onchange = style.onchange = show;
    use.onclick = () => {
      if (select.isConnected) {
        select.value = style.value;
        apply();
      }
      modal.close();
    };
    close.onclick = () => modal.close();
    modal.onclose = () => { observer.disconnect(); modal.remove(); };
    modal.showModal();
    observer.observe(viewport);
    resize();
    show();
  }
  const more = button(""), clear = button(t("Choose later", "Choisir plus tard"));
  const status = make("p");
  status.setAttribute("role", "status");
  grid.className = "sg-grid";
  buttons.className = "sg-controls";
  buttons.append(more, clear);
  box.append(heading, description, grid, buttons, status);
  root.append(box);
  let all = false, context;
  const styles = new Map();
  function paint(pick) {
    const { starters, type, catalogue, activity, designed } = context;
    root.hidden = !type || designed || !starters.length;
    if (root.hidden) return;
    const ordered = suggested(starters, type, catalogue);
    const active = ordered.find(s => s.id === pick?.look);
    const visible = all ? ordered : ordered.slice(0,3);
    if (active && !visible.includes(active)) visible.push(active);
    more.hidden = ordered.length <= 3;
    more.textContent = all ? t("Show suggestions", "Voir les suggestions") : t("See all designs", "Voir tous les modèles") + " (" + ordered.length + ")";
    more.setAttribute("aria-expanded", String(all));
    grid.replaceChildren();
    for (const entry of visible) {
      const card = make("div");
      card.className = "sg-card";
      card.dataset.id = entry.id;
      const title = make("strong", entry.name);
      const select = make("select");
      select.name = "style-" + entry.id;
      select.setAttribute("aria-label", entry.name + " · " + t("Colour style", "Palette de couleurs"));
      for (const style of entry.styles) select.add(new Option(style.name, style.id));
      const wanted = entry === active ? pick.lookStyle : styles.get(entry.id);
      if (entry.styles.some(style => style.id === wanted)) select.value = wanted;
      const view = make("a", t("Preview ↗", "Aperçu ↗"));
      view.target = "_blank";
      view.rel = "noopener noreferrer";
      view.setAttribute("aria-label", t("Preview ", "Aperçu de ") + entry.name);
      view.onclick = event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !window.HTMLDialogElement || !window.ResizeObserver) return;
        event.preventDefault();
        preview(entry, select, view, () => { update(); choose(choice()); });
      };
      const use = button("");
      const choice = () => ({ look: entry.id, lookStyle: select.value, name: entry.name });
      const update = () => {
        view.href = previewPath(choice(), type, catalogue, activity, context.country) + (french ? "&lang=fr" : "");
        title.dataset.style = select.value;
        styles.set(entry.id, select.value);
      };
      update();
      use.onclick = () => choose(choice());
      select.onchange = () => {
        update();
        if (use.getAttribute("aria-pressed") === "true") choose(choice());
      };
      card.append(title, make("small", descriptions[entry.id]?.[french ? 1 : 0] || entry.name), select);
      if (root.dataset.demo === "true") card.append(view);
      card.append(use);
      grid.append(card);
    }
    mark(pick);
  }
  function mark(pick) {
    const item = context.starters.find(s => s.id === pick?.look);
    const style = item?.styles.find(s => s.id === pick.lookStyle);
    const chosen = item && (!pick.lookStyle || style);
    const name = chosen ? item.name + (style ? " · " + style.name : "") : "";
    heading.textContent = name || t("Choose a starter design", "Choisir un modèle de départ");
    clear.hidden = !pick?.look;
    status.textContent = name ? t("Selected · ", "Modèle choisi · ") + name : pick?.look
      ? t("Your previous choice isn’t listed. Choose another design or decide later.",
          "Votre choix précédent ne figure pas dans la liste. Choisissez un autre modèle ou décidez plus tard.") : "";
    for (const card of grid.children) {
      const selected = Boolean(chosen && card.dataset.id === pick.look);
      const use = card.querySelector("button");
      use.setAttribute("aria-pressed", String(selected));
      use.textContent = selected ? t("Selected", "Choisi") : t("Choose", "Choisir");
      use.setAttribute("aria-label", use.textContent + " · " + card.querySelector("strong").textContent);
    }
  }
  clear.onclick = () => { choose({ look: "", lookStyle: "" }); heading.focus(); };
  more.onclick = () => { all = !all; paint(context.pick); };
  return {
    render(next) {
      if (context?.pressId !== next.pressId) { styles.clear(); all = false; box.open = false; }
      context = next;
      paint(next.pick);
    },
    select(pick) { context.pick = pick; mark(pick); },
  };
}
