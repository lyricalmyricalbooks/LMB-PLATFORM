// A picture of a website that can never be wrong: the real storefront, handed a design the way Studio hands it a draft,
// rendered inside the unified scrollable and clickable Colophon browser window.
// Exports DESK, PHONE, storefrontFrame and useFit for WebsitePage.tsx and LinkPhone.tsx.
import { useEffect, useState, type RefObject } from "react";
import { WebsiteFrame, type PreviewDevice } from "./WebsiteFrame";

export const DESK = 1280, PHONE = 390;

/** The storefront's own address inside a frame, waiting for the design it is handed. */
export const storefrontFrame = () => `${window.location.origin}${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/?preview=true`;

/** How to draw a screen `fixed` wide inside a box of any size: its scale, and how tall it is at that scale. */
export function useFit(box: RefObject<HTMLElement | null>, fixed?: number) {
  const [size, setSize] = useState({ scale: 0, height: 0, width: fixed ?? DESK });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const width = fixed ?? (window.innerWidth < 768 ? PHONE : DESK);
      const scale = el.clientWidth / width;
      if (scale > 0) setSize({ scale, width, height: Math.ceil(el.clientHeight / scale) });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [box, fixed]);
  return size;
}

type Props = {
  /** What the storefront shows (`buildPreviewState`); null while it is being made. */
  state: any;
  name: string;
  className: string;
  /** Initial layout width: 390 starts on phone, 1280 starts on computer. */
  width?: number;
  /** Optional browser bar and interaction overrides. */
  address?: string;
  compact?: boolean;
  showDeviceSwitch?: boolean;
  allowExpand?: boolean;
  onExpand?: () => void;
  containScroll?: boolean;
  defaultDevice?: PreviewDevice;
  /** Called once the shop is drawn. */
  onDrawn?: () => void;
};

export function ShopPicture({
  state,
  name,
  className,
  width: fixed,
  address,
  compact,
  showDeviceSwitch,
  allowExpand,
  onExpand,
  containScroll,
  defaultDevice,
  onDrawn,
}: Props) {
  const initialDevice: PreviewDevice | undefined = defaultDevice ?? (fixed === PHONE ? "phone" : fixed === DESK ? "desktop" : undefined);
  return (
    <WebsiteFrame
      title={name}
      state={state}
      address={address || name}
      defaultDevice={initialDevice}
      compact={compact}
      showDeviceSwitch={showDeviceSwitch}
      allowExpand={allowExpand}
      onExpand={onExpand}
      containScroll={containScroll}
      onDrawn={onDrawn}
      className={className}
    />
  );
}
