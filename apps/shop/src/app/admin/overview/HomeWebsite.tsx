// Home's Your website tile: the real storefront drawn small (ShopPicture), with its link. It fills a row on a quiet day, so
// it loads on its own and costs a busy Home nothing.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { ShopPicture } from "../ShopPicture";
import { buildPreviewState } from "../studio/studioWorkflow";
import { normalizeDesign } from "../studio/studioModel";
import { SecondaryButton } from "../riso/components";
import { publicAddress } from "./publicAddress";
import { Tile } from "./HomeTiles";

export default function HomeWebsite({ settings, books }: { settings: any; books: any[] }) {
  const [pages, setPages] = useState<any[] | null>(null);
  useEffect(() => {
    let live = true;
    adminApi.getPages().then((list) => { if (live) setPages(list as any[]); }).catch(() => { if (live) setPages([]); });
    return () => { live = false; };
  }, []);
  const state = useMemo(() => (pages ? buildPreviewState(settings, { ...normalizeDesign(settings?.design || {}, adminApi.getDefaultSettings().design), showUnderConstruction: false }, pages, books.filter((b) => b.status !== "draft" && b.status !== "archived")) : null), [pages, settings, books]);
  const address = publicAddress(settings);
  const copy = async () => {
    try { await navigator.clipboard.writeText(address); toast.success("Link copied"); } catch { toast(`Your shop's address: ${address}`); }
  };
  return (
    <Tile title="Your website" className="rp-hsite" aside={<a className="rp-home-link" href={address} target="_blank" rel="noopener noreferrer">Visit</a>}
      foot={<><SecondaryButton onClick={() => void copy()}>Copy link</SecondaryButton><a className="rp-home-link" href="#design">Edit</a></>}>
      <ShopPicture
        state={state}
        name="Your website"
        address={address.replace(/^https?:\/\//, "")}
        className="rp-hsite-pic"
        width={1280}
        compact
        showDeviceSwitch={false}
        containScroll={false}
      />
    </Tile>
  );
}
