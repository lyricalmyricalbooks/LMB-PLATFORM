// A service's own page (/book/<slug>, search round 2; it grew out of the details view of the Booking menu plan, part 3):
// its photo, price, length and place, the next free times, then lengths, add-ons, who can be booked and other services.
// Display only: the times step and the server decide the rest. A service with no photo gets its words on the left and the
// times in a panel on the right. Words: Text & labels › Bookings page. Look: bookTimeStyle.ts `fm-svcp-…`.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getCopy } from "./storeCopy";
import { askBooking } from "./bookTimeAsk";
import { regionProps } from "./storefrontRegions";
import { courseDateLines, lengthText, moneyText, type BookingInfo, type BookingPerson, type BookingServiceView } from "./bookTimeRules";
import { firstFreeTimes, lengthsText, nextTimeText, otherServices, ownPrice, placeLine, priceLine, serviceNotes, workDaysText, type Copy } from "./serviceWords";

/** Its next few free times: from the coming week, else the first one after it. Null while asked; [] when none or unsure. */
function useNextTimes(service: BookingServiceView, today: string, staffId: string): string[] | null {
  const [times, setTimes] = useState<string[] | null>(null);
  const course = !!service.courseStarts?.length;
  useEffect(() => {
    if (course || !today) { setTimes([]); return; }
    let gone = false;
    setTimes(null);
    const who = staffId ? { staffId } : {};
    (async () => {
      const week = await askBooking("bookingTimes", { serviceId: service.id, from: today, days: 7, ...who });
      const soon = firstFreeTimes((week.days || {}) as Record<string, string[]>, (week.left || {}) as Record<string, number>);
      if (soon.length) return soon;
      const next = await askBooking("bookingNextAvailable", { serviceId: service.id, from: today, ...who });
      return typeof next.start === "string" ? [next.start] : [];
    })().then((list) => { if (!gone) setTimes(list); }, () => { if (!gone) setTimes([]); });
    return () => { gone = true; };
  }, [service.id, today, staffId, course]);
  return times;
}

export function ServicePage({ service: s, info, people, staffId = "", zone, currency, c, design, headingRef, allHref, hrefOf, onChoose }: {
  service: BookingServiceView; info: BookingInfo; /** Who a client can pick for it (none when the shop offers no choice). */ people: BookingPerson[];
  /** Someone picked already: only their times. */ staffId?: string; zone: string; currency: string; c: Copy; design: any;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  /** The list of every service, and another service's page. */ allHref: string; hrefOf: (s: BookingServiceView) => string;
  /** To the times, with one already chosen when it was picked here. */ onChoose: (start?: string) => void;
}) {
  const times = useNextTimes(s, info.today || "", staffId);
  const free = s.priceMinor <= 0;
  const lengths = (s.lengths?.length || 0) >= 2 ? s.lengths! : [];
  const terms = [...serviceNotes(s, currency, c), s.approval ? c("bookTimeRequestNote") : ""].filter(Boolean);
  const dates = s.courseStarts?.length ? courseDateLines(s.courseStarts, zone) : [];
  const others = otherServices(info, s);
  const facts = [priceLine(s, people, currency, c), lengthsText(s), (s.places || 1) > 1 ? c("bookTimeClassSize", { count: s.places! }) : "", placeLine(s, c)].filter(Boolean);
  const mark = getCopy(design, "pdpCrumbSeparator");
  return (
    <article {...regionProps("bookingsServices")} className="fm-svcp" data-photo={s.photo ? "true" : undefined}>
      <div className="fm-svcp-top">
        {s.photo && <img className="fm-svcp-photo" src={s.photo} alt={s.name} decoding="async" fetchPriority="high" />}
        <div className="fm-svcp-words">
          {(info.services?.length || 0) > 1 && (
            <nav className="fm-svcp-crumb" aria-label={getCopy(design, "pdpBreadcrumbAria")}>
              <Link to={allHref}>{c("bookTimeAllServices")}</Link>{mark && <span aria-hidden="true">{mark}</span>}<span aria-current="page">{s.name}</span>
            </nav>
          )}
          <h1 ref={headingRef} tabIndex={-1} className="fm-svcp-title outline-none">{s.name}</h1>
          <p className="fm-svcp-facts" translate="no">{facts.join(" · ")}</p>
          {s.description && <p className="fm-svcp-desc">{s.description}</p>}
        </div>
        <div className="fm-svcp-book">
          {/* The free times change by the minute, so the page drawn for search engines leaves them out (data-fm-live). */}
          {dates.length === 0 && (times === null || times.length > 0) && (
            <div data-fm-live className="fm-svcp-next" aria-busy={times === null}>
              <p id="svc-next" className="fm-svcp-label">{c("bookTimeNextFree")}</p>
              <div className="fm-svcp-times" role="group" aria-labelledby="svc-next">
                {times === null
                  ? [0, 1, 2].map((n) => <span key={n} className="fm-svcp-time" data-loading="true" aria-hidden="true" />)
                  : times.map((iso) => <button key={iso} type="button" className="fm-svcp-time" translate="no" onClick={() => onChoose(iso)}>{nextTimeText(iso, zone, info.today || "")}</button>)}
              </div>
            </div>
          )}
          <button type="button" className="fm-track-btn" onClick={() => onChoose()}>{c("bookTimeChooseTime")}</button>
          {typeof info.cancelHours === "number" && <p className="fm-svcp-rule">{c("bookTimeCancelRule", { hours: info.cancelHours })}</p>}
        </div>
      </div>
      {(dates.length > 0 || lengths.length > 0 || !!s.extras?.length || people.length > 0 || terms.length > 0) && (
        <div className="fm-svcp-parts">
          {dates.length > 0 && <Part title={c("bookTimeCourseDates", { count: dates.length })} rows={dates.map((d, i) => [d, "", s.courseStarts![i]])} />}
          {lengths.length > 0 && <Part title={c("bookTimeLengthsPrices")} rows={lengths.map((l) => [l.name || lengthText(l.minutes), [l.name ? lengthText(l.minutes) : "", free ? "" : moneyText(l.priceMinor, currency)].filter(Boolean).join(" · "), l.id])} />}
          {!!s.extras?.length && <Part title={c("bookTimeExtras")} rows={s.extras.map((x) => [x.name, [x.minutes ? `+${lengthText(x.minutes)}` : "", !free && x.priceMinor ? `+${moneyText(x.priceMinor, currency)}` : ""].filter(Boolean).join(" · "), x.id])} />}
          {people.length > 0 && <Part title={c("bookTimeWhoYouCanBook")} rows={people.map((p) => [p.name, [workDaysText(p.days, c), ownPrice(s, p, currency)].filter(Boolean).join(" · "), p.id])} />}
          {terms.length > 0 && <Part title={c("bookTimeGoodToKnow")} rows={terms.map((t) => [t, "", t])} />}
        </div>
      )}
      {others.length > 0 && (
        <section className="fm-svcp-more" aria-labelledby="svc-more">
          <h2 id="svc-more" className="fm-svcp-part-title">{c("bookTimeOtherServices")}</h2>
          <ul data-photos={others.every((o) => o.photo) ? "true" : undefined}>
            {others.map((o) => (
              <li key={o.id}><Link to={hrefOf(o)}>
                {others.every((x) => x.photo) && <img src={o.photo} alt="" loading="lazy" decoding="async" />}
                <strong>{o.name}</strong>
                <span translate="no">{[priceLine(o, [], currency, c), lengthsText(o)].join(" · ")}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function Part({ title, rows }: { title: string; rows: Array<[string, string, string]> }) {
  return (
    <section className="fm-svcp-part">
      <h2 className="fm-svcp-part-title">{title}</h2>
      <ul>{rows.map(([name, value, key]) => <li key={key} translate="no"><span>{name}</span>{value && <span>{value}</span>}</li>)}</ul>
    </section>
  );
}
