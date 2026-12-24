import type { ReactNode } from "react";
import {
  AlertTriangle, BadgeCheck, CalendarDays, Car, Check, CreditCard, Download, FileText, FolderOpen, Gift, Image, KeyRound, Lightbulb, LogOut, MapPin, Package, Pencil, Percent,
  QrCode, Send, Trash2, Truck, Undo2, Unplug, Users,
} from "lucide-react";

/** The round picture above a pop-up's title: what it is about, at a glance. */
export type DialogMark = { icon: ReactNode; tone: "mint" | "apricot" | "sky" | "lilac" | "alert" };

/** The picture above a question, read from its button: a bin for deleting, a plug for disconnecting, a plane for sending. */
export function confirmMark(label = "Delete", tone: "danger" | "plain" = "danger"): DialogMark {
  const l = label.trim().toLowerCase();
  const loses = /^(delete|remove|discard)/.test(l);
  const icon = loses ? <Trash2 size={20} />
    : /^(disconnect|unlink|turn (it )?off|disable|stop)/.test(l) ? <Unplug size={20} />
    : /^leave/.test(l) ? <LogOut size={20} />
    : /^(undo|take it back|switch back|reset|refund)/.test(l) ? <Undo2 size={20} />
    : /(send|email)/.test(l) ? <Send size={20} />
    : /(paid|payment|invoice|pay\b)/.test(l) ? <CreditCard size={20} />
    : /^(save|rename)/.test(l) ? <Pencil size={20} />
    : tone === "danger" ? <AlertTriangle size={20} /> : <Check size={20} />;
  return { icon, tone: tone === "danger" ? (loses ? "alert" : "apricot") : /(send|email|save|rename)/.test(l) ? "sky" : "mint" };
}

// First match wins, so the more particular words come first. Colours follow the pages: apricot needs care, mint money,
// sky stock and sending, lilac people and time.
const SUBJECTS: Array<[RegExp, DialogMark]> = [
  [/^(cancel|close|decline|void|pause)\b|on hold|blocked tries/, { icon: <AlertTriangle size={20} />, tone: "apricot" }],
  [/refund|take items off|exchange/, { icon: <Undo2 size={20} />, tone: "apricot" }],
  [/gift card|store credit|^(adjust balance|resend email|email it now|change expiry) ·/, { icon: <Gift size={20} />, tone: "lilac" }],
  [/\b(bring|brought|import|export|download|spreadsheets?|back up|backups)\b/, { icon: <Download size={20} />, tone: "sky" }],
  [/invoice|quote|letterhead|receipt|hang tags|tally sheet/, { icon: <FileText size={20} />, tone: "mint" }],
  [/label|shipped|shipping|deliver|part of this order|tracking|\brate ·/, { icon: <Truck size={20} />, tone: "sky" }],
  [/\bqr\b|new code|barcode/, { icon: <QrCode size={20} />, tone: "sky" }],
  [/discount|on sale|\btax\b|this rate/, { icon: <Percent size={20} />, tone: "mint" }],
  [/\b(pay|paid|payment|check out|cash|terminal|card reader|bill|fee|expense|expenses|log several|subscription|settlement|sale|end of day)\b/, { icon: <CreditCard size={20} />, tone: "mint" }],
  [/\b(send|text|post|update|reply|email|share|tell|reminders)\b/, { icon: <Send size={20} />, tone: "sky" }],
  [/at the door|who's coming|guest list|waitlist|waiting list/, { icon: <Users size={20} />, tone: "lilac" }],
  [/: units$/, { icon: <KeyRound size={20} />, tone: "apricot" }],
  [/\b(amounts|goal|fundraiser|donations?)\b/, { icon: <Gift size={20} />, tone: "mint" }],
  [/\b(invite|person|customers?|someone|group|team)\b/, { icon: <Users size={20} />, tone: "lilac" }],
  [/\b(rental|renting)\b/, { icon: <KeyRound size={20} />, tone: "apricot" }],
  [/\b(members?|membership|plan)\b/, { icon: <BadgeCheck size={20} />, tone: "mint" }],
  [/\b(booking|visit|calendar|time|class|service|event|schedule)\b/, { icon: <CalendarDays size={20} />, tone: "lilac" }],
  [/\b(photo|crop|media|designs?)\b/, { icon: <Image size={20} />, tone: "lilac" }],
  [/\bcar\b/, { icon: <Car size={20} />, tone: "sky" }],
  [/\b(drive|trip|mileage)\b/, { icon: <MapPin size={20} />, tone: "sky" }],
  [/^ask about|insights/, { icon: <Lightbulb size={20} />, tone: "mint" }],
  [/^(your shop|join the mailing list)$/, { icon: <QrCode size={20} />, tone: "sky" }],
  [/collection/, { icon: <FolderOpen size={20} />, tone: "sky" }],
  [/\b(copies|several|stock|stockroom|product|books?|items?|kinds?|dispose)\b/, { icon: <Package size={20} />, tone: "sky" }],
];

/** The picture for any other pop-up, from the job in its title. Titles that are someone's own words pass `mark={null}`. */
export function dialogMark(title: string): DialogMark | null {
  const t = title.toLowerCase();
  return SUBJECTS.find(([words]) => words.test(t))?.[1] ?? null;
}
