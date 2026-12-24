// The return label an owner adds to an agreed return (ReturnWorkbench): a PDF or picture from their carrier, kept in the
// order's own private folder (storage.rules return-labels). The customer gets it through the server, never a link.
import { shopFilePath } from "../../lib/shopFolder";

export const LABEL_KINDS: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };
export const MAX_LABEL_BYTES = 10 * 1024 * 1024;
export type ReturnLabel = { path: string; type: string };

/** What is wrong with the chosen file, or null. */
export function labelProblem(file: { type: string; size: number }): "kind" | "size" | null {
  if (!Object.hasOwn(LABEL_KINDS, file.type)) return "kind";
  return file.size > MAX_LABEL_BYTES ? "size" : null;
}

export const labelPath = (orderId: string, type: string, now = Date.now()) => `return-labels/${orderId}/label-${now.toString(36)}.${LABEL_KINDS[type]}`;

export const returnLabelFiles = {
  async upload(orderId: string, file: File): Promise<ReturnLabel> {
    const [{ getStorage, ref, uploadBytes }, { getApp }] = await Promise.all([import("firebase/storage"), import("firebase/app")]);
    const path = labelPath(orderId, file.type);
    await uploadBytes(ref(getStorage(getApp()), shopFilePath(path)), file, { contentType: file.type, cacheControl: "private, max-age=0" });
    return { path, type: file.type };
  },
  /** A replaced or unused label. Never throws: a left-over file only takes space. */
  async remove(path: string | undefined): Promise<void> {
    if (!path?.startsWith("return-labels/")) return;
    const [{ getStorage, ref, deleteObject }, { getApp }] = await Promise.all([import("firebase/storage"), import("firebase/app")]);
    await deleteObject(ref(getStorage(getApp()), shopFilePath(path))).catch(() => undefined);
  },
  async open(path: string): Promise<void> {
    // Opened before the wait, or the browser blocks the new tab.
    const tab = window.open("", "_blank");
    try {
      const [{ getStorage, ref, getBlob }, { getApp }] = await Promise.all([import("firebase/storage"), import("firebase/app")]);
      const url = URL.createObjectURL(await getBlob(ref(getStorage(getApp()), shopFilePath(path))));
      if (tab) tab.location.href = url; else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { tab?.close(); throw e; }
  },
};
