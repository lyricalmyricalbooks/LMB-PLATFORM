// Pictures of the shop's home page as a shopper sees it, taken while its pages are drawn (prerender-storefront.mjs). The
// platform keeps them for the control room (services/release-runner/sitePictures.js); they are never published with the
// shop's own files. No shopper is in them: the page is opened fresh, signed in as nobody.
//
//   homePictures(page) -> { home, phone, small, sign }: three JPEGs as data addresses, and the picture's own fingerprint,
//   a 16 by 10 grid of light and dark as hex, so a page that only gained a new product isn't kept as a new design.
//
// A home page that can't be photographed answers null: the shop's pages are published all the same.

/** The file the build leaves them in, read by setup/shopSite.js. Its name starts with a dot: never one of the shop's files. */
export const PICTURES_FILE = '.pictures.json';
const HOME = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 780 };

const settle = async (page) => {
  await page.evaluate(() => { scrollTo(0, 0); });
  await page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => {});
  await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]).then(() => undefined));
  await page.waitForTimeout(250);
};

/** Drawn smaller in the browser itself, so the build needs no picture tools. */
const shrink = (page, shot, sizes) => page.evaluate(async ({ source, sizes }) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const draw = (width, height, quality) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);
    return quality ? canvas.toDataURL('image/jpeg', quality) : [...context.getImageData(0, 0, width, height).data];
  };
  return sizes.map(([width, height, quality]) => draw(width, height, quality));
}, { source: `data:image/png;base64,${shot.toString('base64')}`, sizes });

/** One hex pair for each square of the grid: how light it is. */
export function signOf(pixels) {
  let sign = '';
  for (let i = 0; i < pixels.length; i += 4) sign += Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]).toString(16).padStart(2, '0');
  return sign;
}

export async function homePictures(page, { warn = console.warn } = {}) {
  try {
    await page.setViewportSize(HOME);
    await settle(page);
    const wide = await page.screenshot({ timeout: 15000 });
    await page.setViewportSize(PHONE);
    await settle(page);
    const tall = await page.screenshot({ timeout: 15000 });
    // Resized on an empty page: the shop's own page may refuse pictures from a data address.
    const tool = await page.context().browser().newPage();
    try {
      const [home, small, pixels] = await shrink(tool, wide, [[1120, 700, 0.74], [480, 300, 0.72], [16, 10, 0]]);
      const [phone] = await shrink(tool, tall, [[330, 660, 0.74]]);
      return { home, phone, small, sign: signOf(pixels) };
    } finally {
      await tool.close();
    }
  } catch (error) {
    warn(`::warning::No picture of the home page was taken: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
