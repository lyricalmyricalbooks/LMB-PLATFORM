// Photos in reviews: the photo row, one photo opened, and the write-a-review form that takes photos. Tokens only, so it
// follows the shop's own look. The row measures its own space (a container), as reviews can also sit in a narrow column.
export const REVIEW_PHOTOS_CSS = `
.fm-rph{container-type:inline-size;margin-bottom:clamp(40px,6vw,72px);text-align:left}
.fm-rph-stars{display:inline-flex;gap:4px;color:var(--accent)}.fm-rph-stars svg{display:block}.fm-rph-stars [data-off]{color:rgba(var(--fg-rgb),.26)}
.fm-rph-top{display:flex;flex-wrap:wrap;align-items:center;gap:16px 32px;margin-bottom:clamp(20px,3vw,36px)}
.fm-rph-top h2{margin:0;font-size:clamp(30px,5.4cqi,56px);line-height:1.05;letter-spacing:-.02em;text-wrap:balance}
.fm-rph-top p{margin:6px 0 0;font-size:15px;line-height:1.4;color:var(--muted,currentColor)}
.fm-rph-write{min-height:48px;margin-left:auto;padding:0 24px;border:1.5px solid currentColor;border-radius:var(--tpl-btn-radius,var(--btn-radius,999px));background:transparent;color:inherit;font:inherit;font-size:15px;font-weight:650;cursor:pointer}
.fm-rph-row{display:grid;gap:clamp(18px,2.4cqi,32px);margin:0;padding:0;list-style:none}
.fm-rph-row[data-n="2"]{grid-template-columns:3fr 2fr}.fm-rph-row[data-n="3"]{grid-template-columns:3fr 2fr 2fr}
.fm-rph-row li{min-width:0}
.fm-rph-photo{position:relative;display:block;width:100%;height:clamp(260px,36cqi,480px);padding:0;border:0;border-radius:var(--rp-card-radius,16px);overflow:hidden;background:rgba(var(--fg-rgb),.07);cursor:zoom-in}
.fm-rph-photo img{display:block;width:100%;height:100%;object-fit:cover}
.fm-rph-photo span{position:absolute;right:12px;bottom:12px;padding:5px 11px;border-radius:999px;background:var(--bg-color);color:rgb(var(--fg-rgb));font-size:14px;font-weight:650}
.fm-rph-row .fm-rph-stars{margin-top:20px}
.fm-rph-row blockquote{display:-webkit-box;margin:12px 0 0;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:5;font-family:var(--heading-font,inherit);font-size:clamp(18px,1.9cqi,22px);line-height:1.4;overflow-wrap:anywhere}
.fm-rph-by{margin:12px 0 0;font-size:15px;line-height:1.4;color:var(--muted,currentColor)}.fm-rph-by strong{color:rgb(var(--fg-rgb));font-weight:650}
@container (max-width:640px){
.fm-rph-row,.fm-rph-row[data-n]{display:flex;gap:16px;padding-bottom:8px;overflow-x:auto;scroll-snap-type:x mandatory}
.fm-rph-row li{flex:0 0 100%;scroll-snap-align:start}.fm-rph-row[data-n="2"] li,.fm-rph-row[data-n="3"] li{flex-basis:86%}
.fm-rph-photo{height:min(84cqi,420px)}
.fm-rph-write{margin-left:0;width:100%}}
.fm-rph-list{display:flex;flex-wrap:wrap;gap:10px;margin:4px 0 16px}
.fm-rph-list button{width:104px;height:104px;padding:0;border:0;border-radius:var(--rp-card-radius,12px);overflow:hidden;background:rgba(var(--fg-rgb),.07);cursor:zoom-in}
.fm-rph-list img{display:block;width:100%;height:100%;object-fit:cover}
.fm-rph-open{width:min(1080px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);margin:auto;padding:0;border:0;border-radius:var(--rp-card-radius,16px);overflow:auto;background:var(--bg-color);color:rgb(var(--fg-rgb));text-align:left}
.fm-rph-open::backdrop{background:rgba(var(--overlay-rgb,0,0,0),.72)}
.fm-rph-open>div{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(260px,1fr)}
.fm-rph-shots{display:grid;gap:8px;background:rgba(var(--fg-rgb),.06)}
.fm-rph-shots img{display:block;width:100%;height:auto;max-height:84dvh;object-fit:contain}
.fm-rph-words{position:sticky;top:0;align-self:start;display:flex;flex-direction:column;gap:16px;padding:clamp(22px,3vw,36px)}
.fm-rph-words p{margin:0;overflow-wrap:anywhere;white-space:pre-line}
.fm-rph-words>p:first-of-type{font-size:18px;line-height:1.5}
.fm-rph-words .fm-rph-write{align-self:flex-start;margin:8px 0 0}
@media (max-width:767px){.fm-rph-open>div{grid-template-columns:minmax(0,1fr)}.fm-rph-words{position:static}.fm-rph-shots img{max-height:62dvh}}
.fm-rpf{max-width:640px;scroll-margin-top:150px;text-align:left}
.fm-rpf-top{display:flex;align-items:center;gap:20px;margin-bottom:28px}
.fm-rpf-top img{flex:none;width:76px;max-height:108px;object-fit:contain;border-radius:3px}
.fm-rpf-top h3{margin:0;font-size:clamp(26px,4vw,38px);line-height:1.12;letter-spacing:-.015em;overflow-wrap:anywhere;text-wrap:balance}
.fm-rpf form{display:grid;gap:24px}
.fm-rpf fieldset{min-width:0;margin:0;padding:0;border:0}
.fm-rpf label,.fm-rpf legend{display:block;margin:0 0 10px;padding:0;font-size:16px;font-weight:650;line-height:1.35}
.fm-rpf input:not([type=file]):not([type=radio]),.fm-rpf textarea{box-sizing:border-box;display:block;width:100%;min-height:50px;padding:12px 16px;border:1px solid rgba(var(--fg-rgb),.32);border-radius:var(--rp-card-radius,12px);background:transparent;color:inherit;font:inherit;font-size:16px;line-height:1.5}
.fm-rpf textarea{min-height:120px;resize:vertical}
.fm-rpf-two{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.fm-rpf-stars{display:flex;gap:2px;margin-left:-6px}
.fm-rpf-stars label{position:relative;display:grid;place-items:center;width:48px;height:48px;margin:0;cursor:pointer;color:rgba(var(--fg-rgb),.26)}.fm-rpf-stars label[data-on]{color:var(--accent)}
.fm-rpf-stars input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.fm-rpf-stars label:focus-within,.fm-rpf-add:focus-within{outline:2px solid var(--rp-focus,currentColor);outline-offset:2px;border-radius:12px}
.fm-rpf-photos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.fm-rpf-shot,.fm-rpf-photos .fm-rpf-add{position:relative;height:128px;margin:0;border-radius:var(--rp-card-radius,16px);overflow:hidden}
.fm-rpf-shot img{display:block;width:100%;height:100%;object-fit:cover}
.fm-rpf-shot button{position:absolute;top:0;right:0;display:grid;place-items:center;width:48px;height:48px;padding:0;border:0;background:transparent;cursor:pointer}
.fm-rpf-shot button span{display:grid;place-items:center;width:30px;height:30px;border-radius:999px;background:var(--bg-color);color:rgb(var(--fg-rgb))}
.fm-rpf-photos .fm-rpf-add{display:grid;place-items:center;padding:8px;border:2px dashed rgba(var(--fg-rgb),.42);text-align:center;cursor:pointer}
.fm-rpf-add input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}
.fm-rpf-note{margin:14px 0 0;font-size:15px;line-height:1.5;color:var(--muted,currentColor)}
.fm-rpf-bad{margin:0;font-size:15px;line-height:1.45;color:var(--danger)}
.fm-rpf-send{justify-self:start;min-width:220px;min-height:54px;padding:0 28px;border:0;border-radius:var(--tpl-btn-radius,var(--btn-radius,999px));background:var(--accent);color:var(--on-accent,var(--bg-color));font:inherit;font-size:16px;font-weight:700;cursor:pointer}
.fm-rpf-send:disabled{opacity:.6;cursor:progress}
.fm-rpf-done{display:flex;align-items:center;gap:12px;margin:0;font-size:18px;line-height:1.45}
.fm-rph button:focus-visible,.fm-rph-list button:focus-visible,.fm-rph-open button:focus-visible,.fm-rpf-send:focus-visible,.fm-rpf-shot button:focus-visible{outline:2px solid var(--rp-focus,currentColor);outline-offset:3px}
@media (max-width:600px){.fm-rpf-two{grid-template-columns:1fr;gap:24px}.fm-rpf-photos{grid-template-columns:1fr 1fr}.fm-rpf-send{justify-self:stretch}}
`;
