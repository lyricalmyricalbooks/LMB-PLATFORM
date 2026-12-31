import type { ReactNode } from "react";
import {
  AtSign, BadgeCheck, BookOpen, Calculator, CalendarClock, CalendarOff, ClipboardCheck, Clock, Coins, CreditCard, Database, DoorOpen, Download, Eye, FileText, Gift, Globe, HandCoins, Handshake, Heart,
  History, Image, KeyRound, Landmark, Link, Mail, MapPin, MapPinned, Megaphone, MessageCircle, Moon, Package, PackageCheck, Percent, Plug, Receipt, Ruler, Scale, ScanSearch, Search, Send, ShieldCheck,
  ShoppingBag, Shapes, SlidersHorizontal, Star, Store, Sun, Tag, Timer, Truck, Undo2, UserX, Users, Wallet, Warehouse, Wrench, type LucideIcon,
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
  // The longer forms that open as their own page: discounts, invoices, bills, expenses, stockists, zones, products.
  "The offer": [Percent, "mint"], "What's on the shelf": [Package, "sky"], Code: [Tag, "sky"], Offer: [Tag, "sky"], "What they get": [Gift, "mint"], "Who it’s for": [Users, "lilac"], "Who it's for": [Users, "lilac"], Items: [Package, "sky"],
  "Note and sending": [Send, "mint"], Note: [FileText, "lilac"], "What for": [FileText, "lilac"], "The cost": [Wallet, "mint"], Stockist: [Store, "lilac"], "Your share": [Percent, "mint"], "Settling up": [CalendarClock, "sky"],
  "Where it ships": [Globe, "sky"], Name: [Tag, "lilac"], "First price": [Coins, "mint"], "Amount and days": [CalendarClock, "apricot"], "The bill": [Receipt, "apricot"],
  Receipt: [Receipt, "apricot"], "Type and payment": [Wallet, "mint"], "What was sold": [ShoppingBag, "mint"], "This sale": [Receipt, "lilac"], "How they paid": [Wallet, "mint"], "Who bought it": [Users, "lilac"], "When and where": [CalendarClock, "sky"], "Where it sold": [MapPin, "sky"], "Who and what": [Users, "lilac"],
  "Your counter": [Store, "mint"], "Your shelf": [Package, "sky"], "Before it can show": [Clock, "apricot"],
  Details: [FileText, "sky"], "How products get in": [Shapes, "mint"], "On your website": [Globe, "mint"], "Search words": [Search, "lilac"], Description: [FileText, "lilac"], Price: [Coins, "mint"],
  Shipping: [Truck, "sky"], Stock: [Package, "sky"], Inventory: [Package, "sky"], "Product type": [Shapes, "lilac"], "Pre-order": [CalendarClock, "apricot"], "Coming soon": [CalendarClock, "apricot"],
  "Sale pricing": [Percent, "apricot"], "Repeat deliveries": [CalendarClock, "mint"], "See it on your wall": [Image, "mint"], "Goes well with": [Heart, "lilac"], "Search and sharing": [Search, "sky"], "Categories & tags": [Tag, "mint"], "Sizes, colours and other choices": [Shapes, "sky"],
  "More details": [SlidersHorizontal, "lilac"], 
  "Product images": [Image, "lilac"], "Book images": [Image, "lilac"], "Product details": [FileText, "sky"], "Book details": [FileText, "sky"], "Variants & pricing": [Coins, "lilac"], "Editions & pricing": [Coins, "lilac"],
  "Each variant in full": [Coins, "lilac"], "Each edition in full": [Coins, "lilac"], "Gift card amounts": [Gift, "lilac"], "About the maker": [Users, "mint"], "Publishing details": [BookOpen, "mint"], "Codes and measurements": [Ruler, "mint"],
  "International parcels (customs)": [Globe, "sky"], "Rows on the product page's Details tab": [FileText, "sky"], "Rows on the book page's Details tab": [FileText, "sky"], "Digital product (Beta)": [Download, "sky"],
  Visibility: [Eye, "mint"], "In the stockroom": [Warehouse, "sky"], "Box set": [Package, "lilac"], "Artist links": [Link, "lilac"], "Licence codes": [KeyRound, "apricot"], 
  Customer: [Users, "lilac"], "Payment summary": [Wallet, "mint"], "Payment link": [Link, "mint"], "How they found you": [Globe, "sky"], "Store credit": [Gift, "lilac"],
  // Bookings' setup pages and figures.
  "Opening hours": [Clock, "mint"], "Days off": [CalendarOff, "lilac"], "Holiday hours": [Sun, "apricot"], Rules: [SlidersHorizontal, "sky"],
  "Ask clients to confirm": [BadgeCheck, "mint"], "Away reply": [Moon, "lilac"], "Text reminders": [MessageCircle, "sky"], "Promo texts": [Megaphone, "apricot"],
  Tips: [HandCoins, "mint"], "After the visit": [Star, "lilac"], "Keep in touch": [Heart, "apricot"], "Loyalty points": [Gift, "lilac"], "Forms before a visit": [ClipboardCheck, "sky"],
  "Emails and texts to clients": [Mail, "sky"], "Pickup times": [PackageCheck, "apricot"], "Your calendar": [CalendarClock, "sky"], "Other calendars": [CalendarClock, "lilac"],
  "Link page": [Link, "mint"], "Send bookings to other apps": [Plug, "lilac"], Locations: [MapPin, "sky"], "Month by month": [CalendarClock, "mint"], "Busiest days": [Sun, "apricot"], "Most booked": [Star, "lilac"], "Rooms and equipment": [DoorOpen, "sky"],
  "Coming up": [CalendarClock, "mint"], "How your team did": [Users, "lilac"], "No-shows": [UserX, "apricot"], "Where bookings came from": [Globe, "sky"],
};

export function CardMark({ title }: { title?: string }): ReactNode {
  const mark = title ? MARKS[title] : undefined;
  if (!mark) return null;
  const [Icon, tone] = mark;
  return <span className="rp-card-mark" data-tone={tone} aria-hidden="true"><Icon size={20} strokeWidth={1.9} /></span>;
}
