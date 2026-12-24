/** The long lists of single elements, in bands: [the band's name, the first element in it] (regions keep their own order). */
export const REGION_BANDS: Record<string, [string, string][]> = {
  catalogElements: [["Finding products", "Catalog search field"], ["Category banner", "Category banner"], ["Messages", "No books match message"], ["Recently viewed", "Recently viewed row"], ["Newsletter", "Newsletter box"], ["Footer", "Footer layout"]],
  productContent: [["About the product", "Book description"], ["Under the price", "Sale end date (under the price)"], ["Extras", "Extras (signed copy, inscription, gift wrap)"], ["Under the buy buttons", "Payment icons (under the buy buttons)"], ["Tabs", "Artist bio tab"], ["Other ways to buy", "Gift card recipient form"], ["You might also like", "Recommended books row"]],
  accountLayout: [["Signing in", "Sign-in panel"], ["The page", "Account menu"], ["Orders and addresses", "Your deliveries"], ["Bookings and memberships", "Your bookings card"], ["Downloads", "Your library"], ["In an order", "Shipment information"]],
  trackingLayout: [["Finding the order", "Tracking navigation"], ["The order", "Order summary"], ["Downloads and items", "Licence codes"], ["Help and notes", "Shipping method & estimate"]],
  bookingsLayout: [["The page", "Booking page navigation"], ["Picking a time", "Service list"], ["Codes and details", "Discount code box"], ["Longer and repeated visits", "Standing appointment: how often and its dates"], ["Packs", "Buy a pack of visits"], ["After booking", "Your booking: details"], ["Closed and top strip", "Bookings closed message"]],
  eventsLayout: [["The page", "Events page navigation"], ["One event", "Event: when and where"], ["Tickets", "Your tickets: details"], ["Closed and top strip", "No events and sold out messages"]],
  supportLayout: [["The page", "Support page navigation"], ["Giving", "Amount buttons and other amount"], ["After giving", "Thank-you after giving"], ["Closed and top strip", "Closed and not-found messages"]],
  checkoutLayout: [["Top of the page", "Checkout header"], ["Order summary", "Order slip heading & date"], ["Paying", "Phone Pay bar (pinned to the bottom)"], ["Codes and tips", "Discount code box"], ["Notes", "Your own questions (Settings › Checkout questions)"], ["After paying", "Order confirmation"], ["Empty bag", "Empty cart"]],
  searchLayout: [["The panel", "Search panel"], ["Before typing", "Search label"], ["Results", "No search results"], ["More to browse", "Matching artists"]],
  overlayLayout: [["Loading screen", "Loading artwork"], ["Cookie banner", "Cookie panel"], ["Coming-soon page", "Construction background"]],
};
/** The band that starts at this element, if one does. */
export const bandAt = (group: string, label: string) => REGION_BANDS[group]?.find(([, first]) => first === label)?.[0];
