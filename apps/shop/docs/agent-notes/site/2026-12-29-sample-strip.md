# The sample shop's strip, and parts that fill the screen (29 December 2026)

- `/demo/` shows its "Sample shop / Start with this website" bar as a strip above the shop at every width (`demoShop/main.ts`).
  It used to float in the corner on a computer, where it covered Mural's Add to bag. Never float it over a shop again.
- A part that fills the rest of the screen takes its height from where it really starts, not from the header alone:
  `trackStart` (`headerOffset.ts`) keeps that in `--starts-at`. `--fm-header-offset` is only the stuck header's edge, so an
  announcement bar or the strip pushed the Panels product page's button off the first screen.
