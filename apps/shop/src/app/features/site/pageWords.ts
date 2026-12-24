/** True for a section that draws the page's own title and words, so the page doesn't draw them again at the end. */
export const showsPageWords = (s: any): boolean => s?.type === "PageContentSection"
  || (s?.type === "ContactFormSection" && s.settings?.layout === "photo" && s.settings?.pageTop !== false);
