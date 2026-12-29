// Studio › Look › Products in the shop grid › "A photo among the products" (24 December 2026): one picture two products wide
// and two rows tall, at the right of the second row; on phones it runs edge to edge after the sixth product.
// CSS `.fm-shop-photo` (styles/page-parts.css).
import type { CSSProperties } from "react";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { Link } from "react-router";

/** It sits after this many products, and needs two more so there is a row on both sides of it. */
export const SHOP_PHOTO_AFTER = 6;
export const shopGridPhotoOn = (d: any, shown: number): boolean => Boolean(String(d?.shopPhotoUrl || "").trim()) && shown >= SHOP_PHOTO_AFTER + 2;

/** `cell`: on the wall the photo is one of its cells, the size the wall gives it. */
export function ShopGridPhoto({ design, cell }: { design: any; cell?: CSSProperties }) {
  const picture = <ResponsiveImage src={design.shopPhotoUrl} alt={design.shopPhotoAlt || ""} loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw" />;
  const hook = { className: cell ? "fm-wall-picture" : "fm-shop-photo", style: cell, "data-studio-target": "style:products", "data-studio-label": "Photo among the products" };
  return String(design.shopPhotoLink || "").startsWith("/") ? <Link {...hook} to={design.shopPhotoLink}>{picture}</Link>
    : design.shopPhotoLink ? <a {...hook} href={design.shopPhotoLink}>{picture}</a> : <div {...hook}>{picture}</div>;
}
