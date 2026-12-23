import type { ReactNode } from "react";
import {
  AtSign, BadgeCheck, Calculator, CalendarClock, ClipboardCheck, Coins, CreditCard, Database, Download, Eye, FileText, Globe, HandCoins, Handshake,
  History, KeyRound, Landmark, MapPin, MapPinned, MessageCircle, Package, PackageCheck, Percent, Receipt, Scale, ScanSearch, Search, ShieldCheck,
  ShoppingBag, Shapes, SlidersHorizontal, Store, Timer, Truck, Undo2, Users, Wallet, Wrench, type LucideIcon,
} from "lucide-react";
import type { DialogMark } from "./dialogMark";

type Tone = Exclude<DialogMark["tone"], "alert">;

/** The picture before a card's title in Settings and the longer forms (admin redesign, 23 December 2026): the same colours
 *  as the pages, so a long form can be scanned by picture. A card whose title isn't listed stays as it is. */
const MARKS: Record<string, [LucideIcon, Tone]> = {
  "Your shop": [Store, "mint"], "Social media": [AtSign, "lilac"], Address: [MapPin, "sky"], "Country & currency": [Coins, "mint"],
  "Web address": [Globe, "sky"], "Your web address": [Globe, "sky"], "What you offer": [Shapes, "mint"], "Ways to sell": [HandCoins, "apricot"],
  "Store policies": [FileText, "lilac"], "Store status": [Store, "mint"], "Checkout stock holds": [Timer, "apricot"], "Digital downloads": [Download, "sky"],
  "Test sale walkthrough": [ClipboardCheck, "mint"], "Manual payment methods": [Landmark, "mint"], "Check big orders": [ScanSearch, "apricot"],
  "Footer payment icons": [CreditCard, "sky"], Currency: [Coins, "mint"], "Payment methods": [Wallet, "mint"], "Card payments": [CreditCard, "mint"],
  "Live rates and labels": [Truck, "sky"], "Address finder at checkout": [MapPinned, "lilac"], "Pickup spots": [Store, "mint"],
  "Local delivery": [Truck, "apricot"], "Try a postal code": [Search, "lilac"], "Try a ZIP code": [Search, "lilac"], Returns: [Undo2, "apricot"], "Your rules": [Undo2, "apricot"],
  "Duties on parcels abroad": [Globe, "lilac"], "Tax rates": [Percent, "apricot"], "Sales tax": [Percent, "apricot"], "Add your own rate": [Percent, "mint"],
  "Your own visits": [Eye, "lilac"], "Ad tracking": [ScanSearch, "apricot"], "Waiting for you": [Users, "apricot"], "Look someone up": [Search, "sky"],
  "Shop errors": [Wrench, "apricot"], "Backups & export": [Database, "sky"], "Download your shop": [Download, "sky"], "Bring it over": [PackageCheck, "mint"],
  "Your move so far": [History, "sky"], People: [Users, "lilac"], Team: [Users, "lilac"], "Backup codes": [KeyRound, "lilac"],
  "Your plan": [BadgeCheck, "mint"], Billing: [Receipt, "mint"], Bills: [Receipt, "mint"], "Billing details": [CreditCard, "sky"], "Paid add-ons": [Package, "lilac"],
  "Blog comments": [MessageCircle, "lilac"], "URL redirects": [Undo2, "sky"], "Send from your own Gmail": [AtSign, "sky"], "AI writing assistant": [SlidersHorizontal, "lilac"],
  "Shop helper": [SlidersHorizontal, "lilac"], "Trade accounts": [Handshake, "lilac"], "Resale certificate": [ShieldCheck, "mint"], "Match taxes": [Scale, "apricot"],
  "Set it up": [SlidersHorizontal, "mint"], "Year-end stock value": [Calculator, "sky"], "Standing costs": [CalendarClock, "apricot"], "Website orders": [ShoppingBag, "apricot"],
};

export function CardMark({ title }: { title?: string }): ReactNode {
  const mark = title ? MARKS[title] : undefined;
  if (!mark) return null;
  const [Icon, tone] = mark;
  return <span className="rp-card-mark" data-tone={tone} aria-hidden="true"><Icon size={20} strokeWidth={1.9} /></span>;
}
