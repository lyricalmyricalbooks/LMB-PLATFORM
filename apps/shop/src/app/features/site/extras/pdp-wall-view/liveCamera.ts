// Whether this phone can hang a picture on the wall through its camera, asked before anything heavy loads. iPhones and iPads
// open Apple's own viewer; Android phones do it in the page. Computers, and the browsers inside most apps, say no.
export async function hasLiveCamera(nav: any = navigator, doc: Document = document): Promise<boolean> {
  try { if (doc.createElement("a").relList?.supports?.("ar")) return true; } catch { /* asked the other way */ }
  try { return (await nav.xr?.isSessionSupported?.("immersive-ar")) === true; } catch { return false; }
}
