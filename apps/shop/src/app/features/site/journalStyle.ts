// The blog (/journal: JournalPage.tsx) and one post (JournalPostPage.tsx). Token-driven only, so both follow the shop's
// colours, fonts and page edges. Layouts are the page's own keys (Studio › click the blog › The list, Each post):
//   pageJournalList   "" photo cards | "list" one line each | "lead" the newest one large, then cards
//   pageJournalPost   "" words, then the photo | "photo" the photo first, the full width | "beside" the photo beside the title
import { contentMaxWidth, isFullWidth } from "./headerNav";
import { pageGridOn } from "./pageGrid";

export type JournalList = "" | "list" | "lead";
export type JournalPostLook = "" | "photo" | "beside";
export const journalList = (design: any): JournalList => (["list", "lead"].includes(design?.pageJournalList) ? design.pageJournalList : "");
export const journalPostLook = (design: any): JournalPostLook => (["photo", "beside"].includes(design?.pageJournalPost) ? design.pageJournalPost : "");
/** The blog starts and ends where the rest of the page does. */
export const journalColumn = (design: any): number | string => (pageGridOn(design) || isFullWidth(design) ? "100%" : contentMaxWidth(design));

const J = "[data-fm-store] .fm-journal";
const HEAD = "font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);text-transform:var(--rp-heading-transform, none);";
const RULE = "1px solid rgba(var(--fg-rgb),.18)";
const UP = "@media (min-width:768px)";

export const JOURNAL_CSS = [
  `${J}{width:100%;margin-inline:auto;padding:36px var(--page-side, 24px) var(--page-space, 96px);color:var(--text-color, inherit);}${UP}{${J}{padding-top:64px;}}`,
  `${J} :is(h1,h2){${HEAD}margin:0;overflow-wrap:break-word;text-wrap:balance;}`,
  `${J} a{color:inherit;}${J} a:focus-visible,${J} button:focus-visible{outline:2px solid var(--rp-focus, var(--accent));outline-offset:4px;}`,
  // The top of the blog.
  `${J} .fm-journal-title{font-size:clamp(44px,6.4vw,92px);line-height:1;letter-spacing:-.02em;}`,
  `${J} .fm-journal-intro{margin:20px 0 0;max-width:38rem;font-size:19px;line-height:1.5;}`,
  `${J} .fm-journal-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 32px;margin:36px 0 0;padding:10px 0;border-block:${RULE};}`,
  `${J} .fm-journal-topics{display:flex;flex-wrap:wrap;gap:0 24px;}`,
  `${J} .fm-journal-topics a{display:inline-flex;align-items:center;min-height:44px;font-size:16px;text-decoration:none;opacity:.85;}${J} .fm-journal-topics a:is(:hover,[aria-current]){opacity:1;text-decoration:underline;text-underline-offset:6px;}`,
  `${J} .fm-journal-search{display:flex;align-items:center;gap:12px;flex:1 1 260px;max-width:360px;}`,
  `${J} .fm-journal-search input{flex:1;min-width:0;min-height:44px;padding:0 14px;border:1px solid rgba(var(--fg-rgb),.3);background:none;color:inherit;font:inherit;font-size:16px;}${J} .fm-journal-search input:focus{outline:none;border-color:currentColor;}${J} .fm-journal-search input::placeholder{color:inherit;opacity:.65;}`,
  `${J} .fm-journal-search button{min-height:44px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:15px;text-decoration:underline;text-underline-offset:4px;cursor:pointer;white-space:nowrap;}`,
  `${J} .fm-journal-note{margin:56px 0 0;font-size:18px;line-height:1.5;}`,
  // The posts.
  `${J} .fm-journal-list{display:grid;gap:var(--page-row, 56px) var(--page-gap, 24px);margin-top:36px;}@media (min-width:768px){${J} .fm-journal-list{grid-template-columns:repeat(2,minmax(0,1fr));}}@media (min-width:1024px){${J} .fm-journal-list{grid-template-columns:repeat(3,minmax(0,1fr));}}`,
  `${J} .fm-journal-post > a{display:block;text-decoration:none;}`,
  `${J} .fm-journal-photo{overflow:hidden;aspect-ratio:4/3;margin-bottom:18px;background:var(--surface, transparent);border-radius:var(--rp-card-radius, 0px);}${J} .fm-journal-photo img{display:block;width:100%;height:100%;object-fit:cover;}`,
  `${J} .fm-journal-meta{display:block;font-size:15px;line-height:1.4;opacity:.85;}`,
  `${J} .fm-journal-post h2{margin-top:8px;font-size:26px;line-height:1.15;letter-spacing:-.01em;}${J} .fm-journal-post > a:hover h2{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px;}`,
  `${J} .fm-journal-post p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;margin:12px 0 0;font-size:16px;line-height:1.55;opacity:.9;}`,
  // A post with no photo: a line keeps its place in the row.
  `${J} .fm-journal-list:not([data-look=list]) .fm-journal-post:not([data-photo]){border-top:${RULE};padding-top:18px;}`,
  // One line each.
  `${J} .fm-journal-list[data-look=list]{grid-template-columns:minmax(0,1fr);gap:0;margin-top:0;}`,
  `${J} .fm-journal-list[data-look=list] .fm-journal-post{border-bottom:${RULE};}${J} .fm-journal-list[data-look=list] .fm-journal-post > a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 20px;padding:28px 0;}`,
  `${J} .fm-journal-list[data-look=list] .fm-journal-photo{grid-column:2;grid-row:1 / span 2;width:96px;aspect-ratio:1;margin:0;}${J} .fm-journal-list[data-look=list] .fm-journal-words{grid-column:1;}`,
  `${UP}{${J} .fm-journal-list[data-look=list] .fm-journal-post > a{grid-template-columns:minmax(0,1fr) 220px;gap:0 40px;padding:36px 0;}${J} .fm-journal-list[data-look=list] .fm-journal-photo{width:220px;aspect-ratio:4/3;}${J} .fm-journal-list[data-look=list] .fm-journal-words{display:grid;grid-template-columns:200px minmax(0,1fr);gap:0 40px;align-content:start;}${J} .fm-journal-list[data-look=list] .fm-journal-meta{padding-top:9px;}${J} .fm-journal-list[data-look=list] h2{margin:0;font-size:clamp(28px,3vw,42px);line-height:1.08;}${J} .fm-journal-list[data-look=list] p{grid-column:2;max-width:38rem;}}`,
  // The newest one large.
  `${UP}{${J} .fm-journal-list[data-look=lead] .fm-journal-post:first-child{grid-column:1 / -1;}${J} .fm-journal-list[data-look=lead] .fm-journal-post[data-photo]:first-child > a{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:var(--page-gap, 24px);align-items:end;}${J} .fm-journal-list[data-look=lead] .fm-journal-post:first-child .fm-journal-photo{margin:0;aspect-ratio:3/2;}${J} .fm-journal-list[data-look=lead] .fm-journal-post:first-child h2{font-size:clamp(34px,4vw,60px);line-height:1.02;letter-spacing:-.02em;}${J} .fm-journal-list[data-look=lead] .fm-journal-post:first-child p{font-size:18px;-webkit-line-clamp:4;}}`,
  // One post.
  `${J} .fm-journal-back{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-bottom:20px;font-size:16px;text-decoration:none;}${J} .fm-journal-back:hover{text-decoration:underline;text-underline-offset:5px;}`,
  `${J} .fm-journal-head{max-width:60rem;}${J} .fm-journal-head h1{margin-top:12px;font-size:clamp(38px,5vw,72px);line-height:1.04;letter-spacing:-.02em;}${J} .fm-journal-head .fm-journal-intro{max-width:44rem;}`,
  `${J} .fm-journal-tags{display:flex;flex-wrap:wrap;gap:0 20px;margin-top:12px;}${J} .fm-journal-tags a{display:inline-flex;align-items:center;min-height:44px;font-size:15px;text-underline-offset:5px;}`,
  `${J} .fm-journal-cover{margin:36px 0 0;}${J} .fm-journal-cover img{display:block;width:100%;height:auto;max-height:86vh;object-fit:cover;border-radius:var(--rp-card-radius, 0px);}`,
  `${J} .fm-journal-body{max-width:42rem;margin:48px auto 0;font-size:18px;line-height:1.7;overflow-wrap:break-word;}${J} .fm-journal-body.is-plain{white-space:pre-wrap;}${J} .fm-journal-body > * + *{margin-top:1.1em;}${J} .fm-journal-body :is(h2,h3){${HEAD}font-size:1.5em;line-height:1.2;margin-top:1.8em;}${J} .fm-journal-body h3{font-size:1.2em;}${J} .fm-journal-body a{text-decoration:underline;text-underline-offset:4px;}${J} .fm-journal-body img{max-width:100%;height:auto;}${J} .fm-journal-body ul{list-style:disc;padding-left:1.3em;}${J} .fm-journal-body ol{list-style:decimal;padding-left:1.3em;}${J} .fm-journal-body blockquote{margin-inline:0;padding-left:20px;border-left:2px solid currentColor;}`,
  `${J} [data-look=photo] .fm-journal-cover{margin:0 0 36px;}${J} [data-look=photo] .fm-journal-cover img{height:min(68vh,44vw);min-height:260px;}`,
  `${UP}{${J} [data-look=beside][data-photo] .fm-journal-top{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--page-gap, 24px);align-items:end;}${J} [data-look=beside] .fm-journal-cover{margin:0;}${J} [data-look=beside] .fm-journal-cover img{height:min(76vh,760px);}${J} [data-look=beside] .fm-journal-head h1{font-size:clamp(36px,4.2vw,64px);}}`,
  `${J} .fm-journal-products{margin-top:var(--page-space, 96px);border-top:${RULE};padding-top:28px;}${J} .fm-journal-products h2{font-size:28px;line-height:1.15;}`,
  `${J} .fm-journal-products > div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--page-row, 36px) var(--page-gap, 16px);margin-top:24px;}${UP}{${J} .fm-journal-products > div{grid-template-columns:repeat(4,minmax(0,1fr));}}`,
  `${J} .fm-journal-products a{display:block;text-decoration:none;font-size:16px;line-height:1.4;}${J} .fm-journal-products a:hover span:first-of-type{text-decoration:underline;text-underline-offset:4px;}${J} .fm-journal-products img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;margin-bottom:12px;background:var(--surface, transparent);}${J} .fm-journal-products span{display:block;}`,
  `@media (prefers-reduced-motion:no-preference){${J} .fm-journal-photo img{transition:transform .5s cubic-bezier(.2,.7,.2,1);}${J} .fm-journal-post > a:hover .fm-journal-photo img{transform:scale(1.02);}}`,
].join("\n");
