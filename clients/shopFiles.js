// A shop's own files in the shared buckets: everything under shops/<id>/ (pictures, downloads, built pages and the
// shop's backups). Used to show what a closed shop holds and to delete it (services/billing/eraser.js). The shop id is
// checked here and every name Google answers with is checked again, so nothing outside that one folder is ever touched.
import { googleHttp, isNotFound } from "./http.js";

const STORAGE = "https://storage.googleapis.com/storage/v1";
const SHOP_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function shopFiles({ fetch, token, buckets }) {
  const call = googleHttp({ fetch, token });
  const folderOf = (shopId) => {
    if (!SHOP_ID.test(String(shopId ?? ""))) throw new Error(`"${String(shopId).slice(0, 80)}" isn't a shop id`);
    return `shops/${shopId}/`;
  };
  return {
    /** Every file of the shop: [{ bucket, name, size, backup }]. */
    async list(shopId) {
      const folder = folderOf(shopId);
      const files = [];
      for (const bucket of buckets) {
        let pageToken = "";
        do {
          const query = { prefix: folder, fields: "items(name,size),nextPageToken", ...(pageToken ? { pageToken } : {}) };
          let page;
          try {
            page = await call("GET", `${STORAGE}/b/${encodeURIComponent(bucket)}/o`, { query });
          } catch (error) {
            if (isNotFound(error)) break; // this shared project has no such bucket
            throw error;
          }
          for (const item of page.items ?? []) {
            if (!item.name.startsWith(folder)) throw new Error(`${bucket} answered with ${item.name}, outside ${folder}`);
            files.push({ bucket, name: item.name, size: Number(item.size) || 0, backup: item.name.startsWith(`${folder}backups/`) });
          }
          pageToken = page.nextPageToken ?? "";
        } while (pageToken);
      }
      return files;
    },
    /** Deletes files `list` answered with. One already gone is done. */
    async remove(shopId, files) {
      const folder = folderOf(shopId);
      for (let at = 0; at < files.length; at += 20) {
        await Promise.all(files.slice(at, at + 20).map(async ({ bucket, name }) => {
          if (!buckets.includes(bucket) || !name.startsWith(folder)) throw new Error(`${bucket}/${name} isn't ${shopId}'s file`);
          try {
            await call("DELETE", `${STORAGE}/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(name)}`);
          } catch (error) {
            if (!isNotFound(error)) throw error;
          }
        }));
      }
    },
  };
}
