/** True for a section that draws the page's own title and words, so the page doesn't draw them again at the end. */
export const showsPageWords = (s: any): boolean => s?.type === "PageContentSection"
  || (s?.type === "ContactFormSection" && s.settings?.layout === "photo" && s.settings?.pageTop !== false);
/** …and in the look Studio › Custom pages gives every page: "half", "story" and a part with its own style don't follow it. */
export const followsPageLook = (s: any): boolean => s?.type === "PageContentSection"
  && s.settings?.ownStyle !== true && s.settings?.design !== "half" && s.settings?.design !== "story";
