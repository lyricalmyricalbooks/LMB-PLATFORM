// The page a mistyped address gets, instead of the hosting company's own.
import { layout } from "./layout.js";

export function missingPage(tools) {
  return layout(tools, {
    title: "Page not found · Colophon", listed: false, end: false,
    body: `<section class="t ink missing"><h1>We can't find that page.</h1><p class="lead">The address may be mistyped, or the page has moved.</p><p><a class="btn green" href="/">Go to the front page</a> <a class="btn light" href="/account/">Your shops</a></p></section>`,
  });
}
