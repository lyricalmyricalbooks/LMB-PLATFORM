// Mobile Link-in-Bio shop hub (/links, Bookings Plan 6): zero-setup landing page for social bio taps
// with live next-available slot badges, quick links (Shop, Gift cards, Memberships, custom links), and hours.
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { CalendarPlus, ChevronRight, Clock, ExternalLink, MapPin, ShoppingBag, Sparkles } from "lucide-react";
import { useSEO } from "../../lib/seo";
import { StoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { useSiteData } from "./useSiteData";
import { getCopy } from "./storeCopy";
import { TRACKING_CSS } from "./trackingStyle";
import { BOOK_TIME_CSS } from "./bookTimeStyle";
import { askBooking } from "./bookTimeAsk";
import { bookingFrom } from "./bookEmbed";
import { isBookingPreview } from "./bookTimePreview";
import { bookingChannel } from "../../../shared/bookingTimes";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { longDayText, moneyText, slotText, type BookingInfo } from "./bookTimeRules";

type BatchSlot = { day: string; start: string };
type BatchResponse = { on: boolean; nextByService?: Record<string, BatchSlot>; openingsToday?: number };

export function hitBookingChannelOnce(fromParam: string, page: "links" | "book"): void {
  if (isBookingPreview()) return;
  const ch = bookingChannel(fromParam) || "website";
  const key = `colophon.booking.ch.${ch}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* private browsing */ }
  void askBooking("bookingChannelHit", { channel: ch, page }).catch(() => {});
}

export default function LinksHub() {
  const { settings } = useSiteData();
  const design = settings.design;
  const { search } = useLocation();
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const storeName = c("siteName");
  useSEO({ title: storeName ? `${storeName} · ${c("bookTimeLinksTitle")}` : c("bookTimeLinksTitle") });

  const cameFrom = bookingFrom(search, false);
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [batch, setBatch] = useState<BatchResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    hitBookingChannelOnce(cameFrom, "links");
  }, [cameFrom]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = (await askBooking("bookingInfo", {})) as BookingInfo;
        if (!live) return;
        setInfo(res);
        if (res.on && res.services?.length) {
          const featuredIds = res.links?.featuredServiceIds?.length
            ? res.links.featuredServiceIds
            : res.services.slice(0, 6).map((s) => s.id);
          const b = (await askBooking("bookingNextAvailableBatch", { serviceIds: featuredIds, days: 7 })) as BatchResponse;
          if (live) setBatch(b);
        }
      } catch { /* keep quiet, show fallback links */ }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, []);

  const services = info?.services || [];
  const linksCfg = info?.links || {};
  const featured = linksCfg.featuredServiceIds?.length
    ? linksCfg.featuredServiceIds.map((id) => services.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s)
    : services.slice(0, 6);
  const zone = info?.zone || shopTimeZone();
  const currency = info?.currency || "CAD";
  const today = info?.today || "";
  const fromQuery = cameFrom ? `from=${encodeURIComponent(cameFrom)}` : "";
  const bookHref = (extra = "") => `/book${extra || fromQuery ? `?${[extra, fromQuery].filter(Boolean).join("&")}` : ""}`;
  const bio = linksCfg.bio || "";

  const formatNext = (slot: BatchSlot) => {
    if (today && slot.day === today) {
      return c("bookTimeLinksTodayAt", { time: slotText(slot.start, zone, zone) });
    }
    return `${longDayText(slot.day)} · ${slotText(slot.start, zone, zone)}`;
  };

  return (
    <StoreChrome surface="bookingsPage">
      {/* The colours and card styles only reach what sits inside this wrapper, as on the booking page. */}
      <div data-fm-store className="fm-track min-h-screen fm-page text-white font-sans">
      <StorefrontThemeStyle design={design} />
      <style>{TRACKING_CSS + BOOK_TIME_CSS}</style>
      <main className="max-w-md mx-auto px-4 py-8 sm:py-12 space-y-6">
        <header className="text-center space-y-2">
          {design.logoUrl && (
            <img src={design.logoUrl} alt={storeName} className="h-14 w-auto mx-auto object-contain" />
          )}
          {storeName && <h1 className="fm-track-display text-3xl">{storeName}</h1>}
          {bio && <p className="text-sm fm-muted leading-relaxed">{bio}</p>}
          {!!batch?.openingsToday && batch.openingsToday > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs fm-track-mono border border-current/20">
              <Sparkles size={13} aria-hidden="true" />
              <span>{c("bookTimeLinksOpenToday")}</span>
            </div>
          )}
        </header>

        {info?.on && featured.length > 0 ? (
          <section className="space-y-3" aria-label={c("bookTimeLinksTitle")}>
            {featured.map((s) => {
              const next = batch?.nextByService?.[s.id];
              const target = bookHref(`service=${encodeURIComponent(s.id)}${next ? `&day=${encodeURIComponent(next.day)}` : ""}`);
              return (
                <Link key={s.id} to={target} className="fm-track-card p-4 flex items-center justify-between gap-3 no-underline hover:opacity-90 transition-opacity">
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-semibold text-base truncate">{s.name}</h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs fm-muted">
                      <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" />{s.minutes}m</span>
                      <span>{s.priceMinor > 0 ? moneyText(s.priceMinor, currency) : c("bookTimeFree")}</span>
                    </div>
                    {next && (
                      <p className="text-xs fm-track-mono pt-0.5">
                        {c("bookTimeLinksNextOpen", { when: formatNext(next) })}
                      </p>
                    )}
                  </div>
                  <ChevronRight size={18} className="shrink-0 fm-muted" aria-hidden="true" />
                </Link>
              );
            })}
            <Link to={bookHref()} className="fm-track-btn w-full justify-center">
              <CalendarPlus size={16} aria-hidden="true" />
              {c("bookTimeLinksSeeAllServices")}
            </Link>
          </section>
        ) : !loading && (
          <div className="fm-track-card p-5 text-center space-y-3">
            <p className="text-sm fm-muted">{c("bookTimeLinksEmpty")}</p>
            {info?.on && (
              <Link to={bookHref()} className="fm-track-btn w-full justify-center">{c("bookTimeLinksBookNow")}</Link>
            )}
          </div>
        )}

        <nav className="space-y-2" aria-label={c("bookTimeLinksTitle")}>
          {linksCfg.showShop !== false && (
            <Link to="/" className="fm-track-card p-3.5 flex items-center justify-between gap-3 no-underline">
              <span className="inline-flex items-center gap-2.5 text-sm font-medium">
                <ShoppingBag size={16} aria-hidden="true" />
                {c("bookTimeLinksQuickShop")}
              </span>
              <ChevronRight size={16} className="fm-muted" aria-hidden="true" />
            </Link>
          )}
          {linksCfg.showGiftCards !== false && info?.giftCards && (
            <Link to="/support" className="fm-track-card p-3.5 flex items-center justify-between gap-3 no-underline">
              <span className="text-sm font-medium">{c("bookTimeLinksQuickGifts")}</span>
              <ChevronRight size={16} className="fm-muted" aria-hidden="true" />
            </Link>
          )}
          {linksCfg.showMemberships !== false && (settings as any).membershipsLive && (
            <Link to="/membership" className="fm-track-card p-3.5 flex items-center justify-between gap-3 no-underline">
              <span className="text-sm font-medium">{c("bookTimeLinksQuickMemberships")}</span>
              <ChevronRight size={16} className="fm-muted" aria-hidden="true" />
            </Link>
          )}
          {(linksCfg.customLinks || []).map((cl, idx) => (
            cl.url.startsWith("/") ? (
              <Link key={idx} to={cl.url} className="fm-track-card p-3.5 flex items-center justify-between gap-3 no-underline">
                <span className="text-sm font-medium">{cl.label}</span>
                <ChevronRight size={16} className="fm-muted" aria-hidden="true" />
              </Link>
            ) : (
              <a key={idx} href={cl.url} target="_blank" rel="noopener noreferrer" className="fm-track-card p-3.5 flex items-center justify-between gap-3 no-underline">
                <span className="text-sm font-medium">{cl.label}</span>
                <ExternalLink size={15} className="fm-muted" aria-hidden="true" />
              </a>
            )
          ))}
        </nav>

        {linksCfg.showHours !== false && (info?.locations?.length || 0) > 0 && (
          <footer className="fm-track-card p-4 space-y-2 text-xs fm-muted">
            <p className="fm-track-mono uppercase tracking-wider">{c("bookTimeLinksHoursHeading")}</p>
            {info!.locations!.map((loc) => (
              <div key={loc.id} className="flex items-start gap-2">
                <MapPin size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block">{loc.name}</strong>
                  {loc.address && <span>{loc.address}</span>}
                </div>
              </div>
            ))}
          </footer>
        )}
      </main>
      </div>
    </StoreChrome>
  );
}
