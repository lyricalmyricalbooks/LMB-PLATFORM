import { test } from "node:test";
import assert from "node:assert/strict";
import { emailFrom, feedsFrom, isoMinutes, logoFrom, readOldDetails, servicesFrom, socialFrom } from "./oldDetails.js";

const FRONT = `<html><head><title>Moth Press</title><meta property="og:site_name" content="Moth &amp; Co"><meta name="description" content="Small books, made slowly.">
<link rel="alternate" type="application/atom+xml" title="News" href="/blogs/news.atom"><link rel="alternate" type="application/rss+xml" href="/comments/feed/">
<script type="application/ld+json">{"@type":"Organization","name":"Moth & Co","logo":"//cdn.example/logo.png","sameAs":["https://www.instagram.com/mothpress/"]}</script></head>
<body><header><a href="/"><img class="site-logo" src="/img/header-logo.png"></a></header>
<a href="https://www.facebook.com/sharer/sharer.php?u=x">Share</a><a href="https://facebook.com/mothpress?ref=x">Facebook</a><a href="https://instagram.com/other">Other</a>
<a href="/pages/contact">Contact</a><a href="/services">Services</a></body></html>`;

test("reads the shop's name, words, logo, accounts and feeds from its front page, and the email from its contact page", async () => {
  const asked = [];
  const out = await readOldDetails("moth.example/shop", { getPage: async (url) => { asked.push(url); return url.endsWith("/pages/contact") ? '<a href="mailto:Hello@moth.example?subject=Hi">Write</a><a href="tel:+1%20416%20555%200100">Call</a>' : url === "https://moth.example/" ? FRONT : null; } });
  assert.deepEqual(asked, ["https://moth.example/", "https://moth.example/pages/contact", "https://moth.example/services"]);
  assert.deepEqual(out, {
    ok: true, host: "moth.example", name: "Moth & Co", about: "Small books, made slowly.", logo: "https://cdn.example/logo.png", email: "hello@moth.example", phone: "+1 416 555 0100",
    social: { instagram: "https://www.instagram.com/mothpress", facebook: "https://facebook.com/mothpress" }, feeds: ["https://moth.example/blogs/news.atom"], services: [],
  });
});

test("a page that says nothing leaves everything empty but the name from its address", async () => {
  const out = await readOldDetails("hollow-pine.example", { getPage: async () => "<p>Hello</p>" });
  assert.equal(out.name, "Hollow Pine");
  for (const k of ["about", "logo", "email", "phone"]) assert.equal(out[k], "");
  assert.deepEqual([out.social, out.feeds, out.services], [{}, [], []]);
});

test("a refused address, a marketplace and a shop that can't be reached answer in words", async () => {
  assert.equal((await readOldDetails("nope")).ok, false);
  assert.match((await readOldDetails("etsy.com/shop/moth")).message, /marketplaces/);
  assert.match((await readOldDetails("moth.example", { getPage: async () => { throw new Error("x"); } })).message, /couldn't reach/);
});

test("no logo is guessed from an icon or a photo, and script addresses are never used", () => {
  assert.equal(logoFrom('<link rel="icon" href="/favicon.png"><header><img src="/team.jpg" alt="Team"></header>', "https://a.example/"), "");
  assert.equal(logoFrom('<header><img alt="Shop logo" data-src="//a.example/l.svg"></header>', "https://a.example/"), "https://a.example/l.svg");
  assert.equal(logoFrom('<header><img class="logo" src="javascript:alert(1)"></header>', "https://a.example/"), "");
  assert.equal(emailFrom('<a href="mailto:not an email">x</a><a href="mailto:noreply@a.example">y</a>'), "");
  assert.deepEqual(socialFrom('<a href="https://instagram.com/">x</a><a href="https://instagram.com/p/abc">y</a><a href="https://evil.example/instagram.com/z">z</a>'), {});
  assert.deepEqual(feedsFrom('<link rel="alternate" type="application/rss+xml" href="https://elsewhere.example/feed">', "https://a.example/"), []);
});

test("services come with their length and price when the page gives them", () => {
  const page = `<script type="application/ld+json">{"@type":"HairSalon","hasOfferCatalog":{"@type":"OfferCatalog","itemListElement":[
    {"@type":"OfferCatalog","name":"Cuts","itemListElement":[{"@type":"Offer","price":"45.00","itemOffered":{"@type":"Service","name":"Haircut","duration":"PT45M","description":"Wash &amp; cut"}}]},
    {"@type":"Offer","priceSpecification":{"price":95},"itemOffered":{"@type":"Service","name":"Colour"}},
    {"@type":"Offer","price":"12","itemOffered":{"@type":"Product","name":"Shampoo"}}]}}</script>
    <script type="application/ld+json">{"@type":"Service","name":"haircut","offers":{"price":"1"}}</script>`;
  assert.deepEqual(servicesFrom(page), [
    { name: "Haircut", minutes: 45, price: "45.00", description: "Wash & cut", group: "Cuts" },
    { name: "Colour", minutes: 0, price: "95", description: "", group: "" },
  ]);
  assert.equal(isoMinutes("PT1H30M"), 90);
  assert.equal(isoMinutes("soon"), 0);
});
