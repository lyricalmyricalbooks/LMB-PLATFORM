import {loadApp,serve} from './run.mjs';import {openTab,goto} from './finder.mjs';
const one=await loadApp('shop-admin');const live=await serve(one);
const {page}=await openTab(live.browser,live.app,{width:1440,height:1100});
for(const s of [{page:'bookings'},{page:'orders/o1',only:true}]){await goto(page,live.app,s);const c=await page.evaluate(([a,b])=>window.__probe.controls(a,b),[live.app.kit,live.app.skip]);console.log(s.page,c.length,c.map(x=>x.words.slice(0,25)).join(' | ').slice(0,1500));await page.screenshot({path:`/tmp/e-${s.page.replace('/','_')}.png`})}
await live.close();process.exit()
