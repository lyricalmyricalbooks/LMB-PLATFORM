// Whose words a shop story is (marketing.js "Shop stories"). An owner gives a sentence, their name and their town for
// Colophon's website, so it is about them and not about the shop: it shows only while the shop is still theirs, it is in the
// copy of what is held about them (everythingAbout.js), and it goes when they are deleted (forgetPerson.js, accounts/deleteAccount.js).
// `askedTo` is the address the question was sent to. A story from before it was kept counts as the shop's owner's.
const normal = (value) => String(value ?? "").trim().toLowerCase();

export const storyIsTheirs = (story, row) => !story.askedTo || normal(story.askedTo) === normal(row?.ownerEmail);

/** The stories one person gave. `ownerOf(shopId)` is the shop's owner today. */
export const storiesOf = (stories, address, ownerOf) => stories.filter((story) => normal(story.askedTo ?? ownerOf(story.id)) === normal(address));

/** Takes them off the website and out of the records. Safe to run again. */
export async function forgetStories({ stories, registry }, address) {
  const all = await stories.list();
  const owners = new Map((await registry.listShops()).map((row) => [row.shopId, row.ownerEmail]));
  const mine = storiesOf(all, address, (shopId) => owners.get(shopId));
  for (const story of mine) await stories.remove(story.id);
  return mine.length;
}
