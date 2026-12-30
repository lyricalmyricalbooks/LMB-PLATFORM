import { DEVICE_MEDIA, UP_TO } from "./breakpoints";
import { withFeatureRegions } from "./extras/featureKit";
import { STOREFRONT_FEATURES } from "./extras/registry";
// One public-region contract shared by Studio's controls and the live CSS layer.
// Defaults stay in the existing layouts; unset controls emit no overrides.
export type Region = { id: string; label: string; required?: boolean; grid?: boolean; image?: boolean; copy?: string };
export type RegionGroup = { id: string; title: string; copy: string; files: string[]; regions: Region[] };
export const REGION_GROUPS: RegionGroup[] = withFeatureRegions<RegionGroup>([
  { id: "catalogElements", title: "Catalog & shared content · layout", copy: "Search & filters", files: ["features/site/CatalogControls.tsx", "features/site/RecentlyViewedRow.tsx", "components/MainSite.tsx", "features/site/NewsletterBox.tsx", "features/site/WelcomeLine.tsx", "features/site/StoreFooter.tsx"], regions: [
    { id: "catalogSearch", label: "Catalog search field" }, { id: "catalogSort", label: "Catalog sort selector" },
    { id: "catalogStock", label: "In-stock filter" }, { id: "catalogSale", label: "On-sale filter" }, { id: "catalogResults", label: "Filter result count" },
    { id: "catalogFormat", label: "Format filter" }, { id: "catalogPrice", label: "Price filter" },
    { id: "catalogClear", label: "Clear filters button" },
    { id: "catalogShowMore", label: "Show more books button", copy: "Catalog & empty states" },
    { id: "categoryBanner", label: "Category banner" },
    { id: "categoryBannerImage", label: "Category banner picture", image: true },
    { id: "categoryBannerTitle", label: "Category banner name", copy: "Collection & wishlist pages" },
    { id: "categoryBannerText", label: "Category banner description", copy: "Collection & wishlist pages" },
    { id: "catalogEmptyMessage", label: "No books match message", copy: "Catalog & empty states" },
    { id: "catalogLoadNotice", label: "Catalog couldn't load notice", required: true, copy: "Header" },
    { id: "recentRow", label: "Recently viewed row", copy: "Collection & wishlist pages" },
    { id: "recentHeading", label: "Recently viewed heading & line", copy: "Collection & wishlist pages" },
    { id: "recentGrid", label: "Recently viewed grid", grid: true, copy: "Collection & wishlist pages" },
    { id: "recentPhoto", label: "Recently viewed book photo", image: true, copy: "Collection & wishlist pages" },
    { id: "newsletterPanel", label: "Newsletter box", copy: "Newsletter" },
    { id: "newsletterHeading", label: "Newsletter heading", copy: "Newsletter" }, { id: "newsletterOffer", label: "Newsletter welcome offer", copy: "Newsletter" }, { id: "newsletterText", label: "Newsletter description", copy: "Newsletter" },
    { id: "newsletterForm", label: "Newsletter form", copy: "Newsletter" }, { id: "newsletterButton", label: "Newsletter button", copy: "Newsletter", required: true },
    { id: "newsletterStatus", label: "Newsletter success & error", copy: "Newsletter" },
    { id: "footerPanel", label: "Footer layout", required: true, copy: "Footer" },
    { id: "footerBrand", label: "Footer brand (logo & blurb)", copy: "Footer" },
    { id: "footerLinks", label: "Footer link groups", copy: "Footer" },
    { id: "footerLegal", label: "Footer legal row", copy: "Footer" },
    { id: "footerBottom", label: "Footer bottom bar", copy: "Footer" },
    { id: "footerAdmin", label: "Footer admin link", copy: "Footer" },
  ] },
  { id: "productContent", title: "Product details · content layout", copy: "Product page", files: ["features/site/BookDetail.tsx", "features/site/ProductOptions.tsx", "features/site/PickupAvailability.tsx"], regions: [
    { id: "productDescription", label: "Book description" }, { id: "productSpecs", label: "Book specifications" },
    { id: "productReviews", label: "Book reviews" },
    { id: "productOldPrice", label: "Old price (crossed out during a sale)" },
    { id: "productSaveBadge", label: "Sale savings badge (Save …)" },
    { id: "productAddOns", label: "Extras (signed copy, inscription, gift wrap)" },
    { id: "productBoxSet", label: "Box set contents" },
    { id: "productPickup", label: "Pickup availability (under the buy buttons)" },
    { id: "productArtistBio", label: "Artist bio tab" },
    { id: "productSizeGuide", label: "Size guide tab" },
    { id: "productPolicies", label: "Shipping & returns tab" },
    { id: "productGiftCardForm", label: "Gift card recipient form" },
    { id: "relatedBooks", label: "Recommended books row" },
    { id: "relatedHeading", label: "Recommended books heading & line" },
    { id: "relatedGrid", label: "Recommended books grid", grid: true },
    { id: "relatedPhoto", label: "Recommended book photo", image: true },
  ] },
  { id: "wishlistLayout", title: "Wishlist · layout & elements", copy: "Collection & wishlist pages", files: ["features/site/Wishlist.tsx"], regions: [
    { id: "wishlistHeader", label: "Wishlist header" }, { id: "wishlistTitle", label: "Wishlist title" },
    { id: "wishlistCount", label: "Saved-book count" }, { id: "wishlistEmpty", label: "Empty wishlist" },
    { id: "wishlistGrid", label: "Saved-book grid", grid: true }, { id: "wishlistPhoto", label: "Saved-book photo", image: true },
    { id: "wishlistActions", label: "Saved-book actions" },
    { id: "wishlistShareBar", label: "Share wishlist / shared list bar" },
  ] },
  { id: "accountLayout", title: "Customer account · layout & elements", copy: "Customer account", files: ["features/site/Account.tsx", "features/site/YourDataCard.tsx", "features/site/AccountMembership.tsx", "features/site/AccountBookings.tsx", "features/site/AccountLibrary.tsx", "features/site/MediaPlayer.tsx", "features/site/FriendShare.tsx", "features/site/account/AccountMenu.tsx", "features/site/account/AccountOrders.tsx", "features/site/account/AccountRepeats.tsx", "features/site/account/AddressBook.tsx", "features/site/account/BirthdayForm.tsx", "features/site/account/GiftCards.tsx", "features/site/account/TradeOrder.tsx", "features/site/account/WaitingForYou.tsx", "features/site/account/OrderPanels.tsx", "features/site/account/PaperButton.tsx", "features/site/account/SavedItems.tsx", "features/site/account/ShopCard.tsx", "features/site/account/SignInBox.tsx"], regions: [
    { id: "accountLogin", label: "Sign-in panel", required: true }, { id: "accountIntro", label: "Sign-in heading & description" },
    { id: "accountHeader", label: "Account menu", required: true }, { id: "accountProfile", label: "Page heading (the greeting)", required: true },
    { id: "accountShopCard", label: "Shop card" }, { id: "accountSaved", label: "Saved items" }, { id: "accountWaiting", label: "Waiting for you" }, { id: "accountSuggest", label: "You might also like" },
    { id: "accountCards", label: "Gift cards", required: true }, { id: "accountPoints", label: "Points" }, { id: "accountTrade", label: "Trade account", required: true }, { id: "accountRepeats", label: "Your deliveries", required: true },
    { id: "accountOrders", label: "Latest order", required: true }, { id: "accountAddress", label: "Addresses heading", required: true }, { id: "accountNameForm", label: "Name and phone", required: true },
    { id: "accountAddressForm", label: "Saved addresses", required: true }, { id: "accountBirthday", label: "Your birthday" }, { id: "accountHistory", label: "Earlier orders", required: true }, { id: "accountBookings", label: "Your bookings card" }, { id: "accountMembership", label: "Membership card" }, { id: "accountYourData", label: "Your data" }, { id: "accountFriend", label: "Tell a friend" },
    { id: "accountLibrary", label: "Your library" }, { id: "accountPlayer", label: "Listen and watch player" }, { id: "accountDownloads", label: "Purchased downloads", required: true }, { id: "accountShipment", label: "Shipment information", required: true },
    { id: "accountTrackOrder", label: "Track order link" }, { id: "accountBuyAgain", label: "Buy again button" },
    { id: "accountRequests", label: "Return & cancel requests" }, { id: "accountChangeAddress", label: "Change address link on an order" },
    { id: "accountLineDetails", label: "Extras, gift cards & box sets under ordered books" },
  ] },
  { id: "trackingLayout", title: "Order tracking · layout & elements", copy: "Order tracking", files: ["features/site/OrderTracking.tsx", "features/site/OrderRequests.tsx", "features/site/AddToOrderBox.tsx"], regions: [
    { id: "trackingHeader", label: "Tracking navigation" }, { id: "trackingForm", label: "Order lookup form", required: true },
    { id: "trackingIntro", label: "Lookup heading & description" }, { id: "trackingSummary", label: "Order summary", required: true },
    { id: "trackingTimeline", label: "Fulfillment timeline" }, { id: "trackingFulfillment", label: "Pickup and delivery details", required: true, copy: "Order tracking" }, { id: "trackingShipment", label: "Carrier information", required: true }, { id: "trackingParts", label: "Parcels sent so far", required: true }, { id: "trackingKeys", label: "Licence codes", required: true }, { id: "trackingAddItems", label: "Add something to this order" },
    { id: "trackingDownloads", label: "Purchased downloads", required: true }, { id: "trackingItems", label: "Order items & totals", required: true },
    { id: "trackingStatusBanner", label: "Payment, cancelled & refunded notice", required: true }, { id: "trackingShipping", label: "Shipping method & estimate" },
    { id: "trackingHelp", label: "Help line" },
    { id: "trackingLineDetails", label: "Extras, gift cards & box sets under ordered books" },
    { id: "trackingPreorder", label: "Pre-order shipping note" },
    { id: "trackingRequests", label: "Cancel & return requests" }, { id: "trackingPrivacy", label: "Privacy request form (copy / delete my data)", required: true },
    { id: "trackingGlow", label: "Tracking background glow" },
  ] },
  { id: "bookingsLayout", title: "Book a time · layout & elements", copy: "Bookings page", files: ["features/site/BookTime.tsx"], regions: [
    { id: "bookingsHeader", label: "Booking page navigation" }, { id: "bookingsSteps", label: "Step markers (1, 2, 3)" },
    { id: "bookingsIntro", label: "Booking heading & description" },
    { id: "bookingsServices", label: "Service list", required: true }, { id: "bookingsService", label: "Service card", required: true }, { id: "bookingsGroup", label: "Service group heading" },
    { id: "bookingsTimes", label: "Day and time picker", required: true }, { id: "bookingsForm", label: "Your details form", required: true },
    { id: "bookingsSummary", label: "Booking summary (when, where, price)" },
    { id: "bookingsCode", label: "Discount code box" },
    { id: "bookingsGiftCard", label: "Gift card box" },
    { id: "bookingsTexts", label: "Text me reminders tick box" },
    { id: "bookingsBirthday", label: "Birthday (month and day)" },
    { id: "bookingsPackCode", label: "Pack code box" },
    { id: "bookingsRepeat", label: "Standing appointment: how often and its dates" },
    { id: "bookingsExtras", label: "Add-ons and options to tick" },
    { id: "bookingsVisit", label: "More services in the same visit" },
    { id: "bookingsLengths", label: "Lengths to choose from" },
    { id: "bookingsAddress", label: "Address for a visit at the client's place" },
    { id: "bookingsRun", label: "Your booking: every visit of a standing appointment" },
    { id: "bookingsPack", label: "Buy a pack of visits" },
    { id: "bookingsPass", label: "Your pack: visits left", required: true },
    { id: "bookingsConfirmation", label: "Your booking: details", required: true },
    { id: "bookingsActions", label: "Your booking: calendar, change and cancel", required: true },
    { id: "bookingsIntake", label: "Your booking: the form before the first visit", required: true },
    { id: "bookingsEarlier", label: "Your booking: tell me if an earlier time opens" },
    { id: "bookingsEarlierOffer", label: "An earlier time held for you", required: true },
    { id: "bookingsTip", label: "Your booking: tip choices", required: true },
    { id: "bookingsReview", label: "Your booking: review your visit", required: true },
    { id: "bookingsPoints", label: "Your booking: loyalty points" },
    { id: "bookingsNotice", label: "Bookings closed message", required: true },
    { id: "bookingsGlow", label: "Booking page top strip" },
  ] },
  { id: "eventsLayout", title: "Events · layout & elements", copy: "Events page", files: ["features/site/EventsPage.tsx"], regions: [
    { id: "eventsHeader", label: "Events page navigation" },
    { id: "eventsIntro", label: "Events heading & description" },
    { id: "eventsList", label: "List of coming events", required: true }, { id: "eventsCard", label: "Event card", required: true },
    { id: "eventsFacts", label: "Event: when and where" },
    { id: "eventsPhoto", label: "Event: picture" },
    { id: "eventsAbout", label: "Event: description" },
    { id: "eventsTickets", label: "Event: tickets and how many", required: true },
    { id: "eventsForm", label: "Event: your details and Pay button", required: true },
    { id: "eventsSummary", label: "Event: what you chose and the total" },
    { id: "eventsExtras", label: "Event: extras to add to an order" },
    { id: "eventsCode", label: "Event: discount code box" },
    { id: "eventsConfirmation", label: "Your tickets: details", required: true },
    { id: "eventsCodes", label: "Your tickets: codes for the door", required: true },
    { id: "eventsActions", label: "Your tickets: add to calendar" },
    { id: "eventsNotice", label: "No events and sold out messages", required: true },
    { id: "eventsGlow", label: "Events page top strip" },
  ] },
  { id: "classesLayout", title: "Classes · layout & elements", copy: "Classes page", files: ["features/site/ClassesPage.tsx"], regions: [
    { id: "classesHeader", label: "Classes page navigation" },
    { id: "classesIntro", label: "Classes heading & description" },
    { id: "classesWeek", label: "Week and its arrows", required: true },
    { id: "classesDay", label: "Day heading" },
    { id: "classesSession", label: "Class: time, places and Sign up", required: true },
    { id: "classesNotice", label: "No classes and closed messages", required: true },
    { id: "classesGlow", label: "Classes page top strip" },
  ] },
  { id: "supportLayout", title: "Support · layout & elements", copy: "Support page", files: ["features/site/SupportPage.tsx"], regions: [
    { id: "supportHeader", label: "Support page navigation" },
    { id: "supportIntro", label: "Support heading & description" },
    { id: "supportFundraiser", label: "Fundraiser: goal bar and story" },
    { id: "supportWall", label: "Fundraiser supporters wall" },
    { id: "supportRewards", label: "Fundraiser rewards picker" },
    { id: "supportAmounts", label: "Amount buttons and other amount", required: true },
    { id: "supportForm", label: "Your details and Give button", required: true },
    { id: "supportSummary", label: "What you give summary" },
    { id: "supportOften", label: "Once or every month choice" },
    { id: "supportPledge", label: "Monthly gift page" },
    { id: "supportReceipt", label: "Tax receipt tick box and address" },
    { id: "supportThanks", label: "Thank-you after giving" },
    { id: "supportReceiptCard", label: "Tax receipt after giving" },
    { id: "supportNotice", label: "Closed and not-found messages", required: true },
    { id: "supportGlow", label: "Support page top strip" },
  ] },
  { id: "membershipLayout", title: "Membership · layout & elements", copy: "Membership page", files: ["features/site/MembershipPage.tsx"], regions: [
    { id: "membershipHeader", label: "Membership page navigation" },
    { id: "membershipIntro", label: "Membership heading & description" },
    { id: "membershipPlans", label: "Plans with Join", required: true },
    { id: "membershipFinePrint", label: "Note under the plans" },
    { id: "membershipGiftForm", label: "Gift form (how long, their details, Pay)", required: true },
    { id: "membershipNotice", label: "Closed and not-ready messages", required: true },
    { id: "membershipGlow", label: "Membership page top strip" },
  ] },
  { id: "rentalsLayout", title: "Rentals · layout & elements", copy: "Rentals page", files: ["features/site/RentalsPage.tsx"], regions: [
    { id: "rentalsHeader", label: "Rentals page navigation" },
    { id: "rentalsIntro", label: "Rentals heading & description" },
    { id: "rentalsItems", label: "Things to rent", required: true },
    { id: "rentalsPicker", label: "Date picker, details and Pay", required: true },
    { id: "rentalsSummary", label: "Price summary" },
    { id: "rentalsDone", label: "Your rental after paying", required: true },
    { id: "rentalsNotice", label: "Closed and not-found messages", required: true },
    { id: "rentalsGlow", label: "Rentals page top strip" },
  ] },
  { id: "setsLayout", title: "Pick a set · layout & elements", copy: "Pick a set page", files: ["features/site/SetsPage.tsx"], regions: [
    { id: "setsTabs", label: "Offers to choose from", required: true },
    { id: "setsIntro", label: "Offer name & description" },
    { id: "setsShelf", label: "The shelf", required: true },
    { id: "setsBar", label: "Your set and its button", required: true },
    { id: "setsNotice", label: "No offer right now message", required: true },
  ] },
  { id: "journalLayout", title: "Blog · layout & elements", copy: "Blog page", files: ["features/site/JournalPage.tsx", "features/site/JournalPostPage.tsx"], regions: [
    { id: "journalIntro", label: "Blog heading & introduction", required: true },
    { id: "journalTopics", label: "Topics" },
    { id: "journalSearch", label: "Search box for posts" },
    { id: "journalList", label: "List of posts", required: true, grid: true },
    { id: "journalPhoto", label: "Photos in the list", image: true },
    { id: "journalBack", label: "Post: way back to the blog" },
    { id: "journalPostHead", label: "Post: title and date", required: true },
    { id: "journalPostPhoto", label: "Post: photo", image: true },
    { id: "journalPostBody", label: "Post: words", required: true },
    { id: "journalPostProducts", label: "Post: products it names" },
  ] },
  { id: "membersOnlyLayout", title: "Custom pages · members-only box", copy: "Custom pages & 404", files: ["features/site/membersPage.tsx"], regions: [
    { id: "membersOnlyBox", label: "Box on a members-only page", required: true },
  ] },
  { id: "passwordPageLayout", title: "Custom pages · password box", copy: "Custom pages & 404", files: ["features/site/passwordPage.tsx"], regions: [
    { id: "passwordPageBox", label: "Password box on a password page", required: true },
  ] },
  { id: "stripePaymentLayout", title: "Checkout · Stripe payment section", copy: "Checkout", files: ["features/site/StripePaymentSection.tsx"], regions: [
    { id: "stripePaymentPanel", label: "Stripe payment panel", required: true },
    { id: "stripePaymentHeader", label: "Stripe payment method selector", required: true },
    { id: "stripeBrands", label: "Accepted card badges" },
    { id: "stripePaymentRecovery", label: "Stripe payment recovery", required: true },
    { id: "squarePaymentNote", label: "Note when cards are paid on the card company's page" },
  ] },
  { id: "checkoutLayout", title: "Checkout · layout & elements", copy: "Checkout", files: ["Checkout.tsx", "features/site/CheckoutAddressStep.tsx", "features/site/CheckoutDeliveryStep.tsx", "features/site/CheckoutPaymentStep.tsx", "features/site/CheckoutOrderSummary.tsx", "features/site/ThanksOffer.tsx", "features/site/account/ShopCard.tsx", "features/site/FriendShare.tsx", "features/site/FulfillmentMethodPicker.tsx", "features/site/CheckoutTip.tsx", "features/site/CheckoutQuestions.tsx", "features/site/CheckoutTrade.tsx"], regions: [
    { id: "checkoutHeader", label: "Checkout header" }, { id: "checkoutProgress", label: "Checkout step labels (switch: Style › Checkout page › Header & sections)", required: true },
    { id: "checkoutPageTitle", label: "Checkout heading" },
    { id: "checkoutSlipHead", label: "Order slip heading & date" },
    { id: "checkoutSlipFooter", label: "Order slip footer strip" },
    { id: "checkoutPayBar", label: "Pay bar on phones", required: true },
    { id: "checkoutForm", label: "Checkout form", required: true }, { id: "checkoutSummary", label: "Order summary", required: true },
    { id: "checkoutFulfillment", label: "Shipping, pickup & local delivery choices", required: true, copy: "Checkout" },
    { id: "checkoutPreorder", label: "Pre-order shipping notice" },
    { id: "checkoutPerishable", label: "Fresh items can't be posted notice" },
    { id: "checkoutHoldWarning", label: "Large-order limit warning (above Pay)" },
    { id: "checkoutDiscount", label: "Discount code box" },
    { id: "checkoutGiftCard", label: "Gift card box" },
    { id: "checkoutTip", label: "Tip at checkout (Donations & tips)" },
    { id: "checkoutQuestions", label: "Your own questions (Settings › Checkout questions)" },
    { id: "checkoutTrade", label: "Trade account (shown to approved shops)" },
    { id: "checkoutReassurance", label: "Packed & tracked note (switch: Style › Checkout page › Order slip)", required: true },
    { id: "checkoutPromise", label: "Message under Pay button" }, { id: "checkoutSuccess", label: "Order confirmation", required: true }, { id: "checkoutAccountOffer", label: "Order confirmation: sign-in box", copy: "Checkout" },
    { id: "checkoutThanksOffer", label: "Order confirmation: one more thing", copy: "Checkout" }, { id: "checkoutShopCard", label: "Order confirmation: shop card", copy: "Customer account" }, { id: "checkoutFriend", label: "Order confirmation: tell a friend", copy: "Customer account" },
    { id: "checkoutSuccessSummary", label: "Order confirmation: order summary", copy: "Checkout" }, { id: "checkoutTrackOrder", label: "Order confirmation: track order button", required: true, copy: "Checkout" },
    { id: "checkoutSuccessHeader", label: "Order confirmation: thank-you card", required: true, copy: "Checkout" },
    { id: "checkoutSuccessHeading", label: "Order confirmation: Thank you heading", copy: "Checkout" },
    { id: "checkoutSuccessDelivery", label: "Order confirmation: delivery details (method, ship to, tracking note)", copy: "Checkout" },
    { id: "checkoutPaymentInstructions", label: "Order confirmation: payment instructions", required: true, copy: "Checkout" },
    { id: "checkoutContinue", label: "Order confirmation: continue shopping button", copy: "Checkout" },
    { id: "checkoutEmpty", label: "Empty cart", required: true },
  ] },
  { id: "searchLayout", title: "Search · layout & elements", copy: "Search & filters", files: ["features/site/SearchOverlay.tsx"], regions: [
    { id: "searchPanel", label: "Search panel", required: true },
    { id: "searchField", label: "Search input", required: true }, { id: "searchClose", label: "Close search button", required: true },
    { id: "searchResult", label: "Search result row", required: true }, { id: "searchPrompt", label: "Search label" }, { id: "searchSuggestions", label: "Popular searches" }, { id: "searchRecent", label: "Recent searches" },
    { id: "searchEmpty", label: "No search results" }, { id: "searchSeeAll", label: "See all results link" }, { id: "searchPhoto", label: "Result cover", image: true },
    { id: "searchAuthor", label: "Result author" }, { id: "searchStock", label: "Result stock word" },
    { id: "searchArtists", label: "Matching artists" }, { id: "searchCategories", label: "Matching categories" },
    { id: "searchNewIn", label: "New in the shop" }, { id: "searchBrowse", label: "Browse categories" },
    { id: "searchKeys", label: "Keyboard hints" }, { id: "searchTry", label: "No results: category suggestions" },
  ] },
  { id: "reviewsLayout", title: "Reviews · layout & elements", copy: "Reviews", files: ["features/site/ReviewsSection.tsx", "features/site/ReviewPhotos.tsx"], regions: [
    { id: "reviewsPhotos", label: "Photos from customers" },
    { id: "reviewsHeading", label: "Reviews heading" }, { id: "reviewsList", label: "Published reviews" }, { id: "reviewsMore", label: "Show more reviews button" },
    { id: "reviewsEmpty", label: "Reviews loading & empty state" }, { id: "reviewsTitle", label: "Review title" },
    { id: "reviewsBody", label: "Review body" }, { id: "reviewsAuthor", label: "Review author" }, { id: "reviewsDate", label: "Review date" },
    { id: "reviewsVerified", label: "Verified purchase badge" }, { id: "reviewsFeatured", label: "Featured review label" },
    { id: "reviewsForm", label: "Write a review" }, { id: "reviewsReply", label: "Publisher replies" },
    { id: "reviewsGuidance", label: "Review moderation note" },
  ] },
  { id: "recoveryLayout", title: "404 & error · layout & elements", copy: "Custom pages & 404", files: ["features/site/NotFoundPage.tsx", "components/ErrorBoundary.tsx"], regions: [
    { id: "notFoundPanel", label: "Not-found layout", required: true }, { id: "notFoundCode", label: "Not-found code" },
    { id: "notFoundHeading", label: "Not-found heading" }, { id: "errorPanel", label: "Error layout", required: true },
    { id: "errorHeading", label: "Error heading" },
  ] },
  { id: "overlayLayout", title: "Loading, cookies & construction · layout", copy: "Loading screen", files: ["components/BootSplash.tsx", "components/CookieConsent.tsx", "components/UnderConstructionWall.tsx"], regions: [
    { id: "loadingArtwork", label: "Loading artwork" }, { id: "loadingTag", label: "Loading tag" },
    { id: "loadingWordmark", label: "Loading wordmark" }, { id: "loadingSubtitle", label: "Loading subtitle" },
    { id: "loadingProgress", label: "Loading animation" }, { id: "loadingStatus", label: "Loading status" },
    { id: "cookiePanel", label: "Cookie panel", required: true, copy: "Cookie banner" }, { id: "cookieTag", label: "Cookie tag", copy: "Cookie banner" },
    { id: "cookieHeading", label: "Cookie heading", copy: "Cookie banner" }, { id: "cookieBody", label: "Cookie explanation", required: true, copy: "Cookie banner" },
    { id: "cookieChoices", label: "Cookie choices (necessary, analytics, marketing)", required: true, copy: "Cookie banner" },
    { id: "cookieActions", label: "Cookie buttons (accept, reject, customize)", required: true, copy: "Cookie banner" },
    { id: "constructionArtwork", label: "Construction background" }, { id: "constructionPanel", label: "Construction panel", required: true },
    { id: "constructionTag", label: "Construction tag" }, { id: "constructionHeading", label: "Construction heading" },
    { id: "constructionBody", label: "Construction explanation" }, { id: "constructionFootnote", label: "Construction footnote" },
    { id: "constructionDate", label: "Coming-soon opening date" }, { id: "constructionSignup", label: "Coming-soon email box" },
  ] },
], STOREFRONT_FEATURES);

export function regionProps(id: string) {
  const group = REGION_GROUPS.find(g => g.regions.some(r => r.id === id));
  const region = group?.regions.find(r => r.id === id);
  const copy = region?.copy || (id.startsWith("construction") ? "Under construction" : group?.copy);
  return { "data-store-region": id, "data-studio-target": `style:${group?.id}|copy:${copy}`,
    "data-studio-label": region?.label || id };
}

export function regionVisible(design: any, id: string): boolean {
  const region = REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === id);
  return Boolean(region?.required) || REGION_DEVICES.some(device => regionValue(design?.regions, id, "Visible", device) !== false);
}

export const REGION_DEVICES = ["desktop", "tablet", "mobile"] as const;
export type RegionDevice = typeof REGION_DEVICES[number];
export const REGION_DEVICE_LABELS = { desktop: "Desktop", tablet: "Tablet", mobile: "Phone" };
export const REGION_SUFFIXES = ["Visible", "Padding", "PaddingTop", "PaddingRight", "PaddingBottom", "PaddingLeft",
  "MarginTop", "MarginRight", "MarginBottom", "MarginLeft", "Gap", "Radius", "Width", "ElementWidth", "Height", "BorderWidth", "ImageFit", "ImagePositionX", "ImagePositionY",
  "Background", "Border", "Color", "Size", "LineHeight", "LetterSpacing", "Font", "Weight", "Case", "Align", "Columns"];

export function regionKey(id: string, suffix: string, device: RegionDevice = "desktop") {
  return id + (device === "desktop" ? "" : device === "tablet" ? "Tablet" : "Mobile") + suffix;
}

/** Phone inherits tablet, tablet inherits desktop; missing values preserve the existing layout. */
export function regionValue(values: any, id: string, suffix: string, device: RegionDevice = "desktop"): any {
  const chain: RegionDevice[] = device === "mobile" ? ["mobile", "tablet", "desktop"] : device === "tablet" ? ["tablet", "desktop"] : ["desktop"];
  for (const size of chain) {
    const value = values?.[regionKey(id, suffix, size)];
    if (value != null && value !== "") return value;
    if (/^Padding(Top|Right|Bottom|Left)$/.test(suffix)) {
      const shorthand = values?.[regionKey(id, "Padding", size)];
      if (shorthand != null && shorthand !== "") return shorthand;
    }
  }
  return undefined;
}

export function regionFieldDevice(key: string): RegionDevice {
  return /(?:Mobile)[A-Z]/.test(key) ? "mobile" : /(?:Tablet)[A-Z]/.test(key) ? "tablet" : "desktop";
}

const numeric = (value: unknown, max: number, min = 0) => value !== "" && value != null && Number.isFinite(Number(value))
  ? Math.max(min, Math.min(max, Number(value))) : undefined;
const safe = (value: unknown) => typeof value === "string" && !/[;{}<>]/.test(value) ? value : "";

/** CSS targets the same existing DOM elements in the iframe and published storefront. */
export function storefrontRegionCss(design: any): string {
  const values = design?.regions || {};
  // Every setting key starts with its element's id; elements with none produce no CSS. Skipping them
  // keeps this (run on every storefront render) from building thousands of keys on a phone.
  const keys = Object.keys(values);
  return REGION_GROUPS.flatMap(group => group.regions.map(region => {
    if (!keys.some(key => key.startsWith(region.id))) return "";
    const selector = '[data-fm-store] [data-store-region="' + region.id + '"], [data-fm-store][data-store-region="' + region.id + '"]';
    const textSelector = selector + ',[data-fm-store] [data-store-region="' + region.id + '"] :where(h1,h2,h3,h4,h5,h6,p,span,label,input,textarea,select,button,a,dt,dd,li,code)';
    let css = "";
    // Visibility uses disjoint media ranges so showing a phone element restores its original
    // flex/grid display, and never replaces that display with the browser's block default.
    if (!region.required) {
      const responsive = ["tablet", "mobile"].some(d => values[regionKey(region.id, "Visible", d as RegionDevice)] != null);
      if (!responsive && values[region.id + "Visible"] === false) css += selector + '{display:none !important;}';
      else if (responsive) {
        const ranges = [DEVICE_MEDIA.desktop, DEVICE_MEDIA.tablet, DEVICE_MEDIA.mobile];
        REGION_DEVICES.forEach((device, i) => {
          if (regionValue(values, region.id, "Visible", device) === false) css += '@media' + ranges[i] + '{' + selector + '{display:none !important;}}';
        });
      }
    }
    for (const device of REGION_DEVICES) {
      const value = (suffix: string) => values[regionKey(region.id, suffix, device)];
      const rules: string[] = [], text: string[] = [];
      const add = (property: string, v: any, unit = "", target = rules) => { if (v !== undefined && v !== "") target.push(property + ':' + v + unit + ' !important;'); };
      add("padding", numeric(value("Padding"), 120), "px");
      for (const side of ["Top", "Right", "Bottom", "Left"]) {
        add("padding-" + side.toLowerCase(), numeric(value("Padding" + side), 120), "px");
        add("margin-" + side.toLowerCase(), numeric(value("Margin" + side), 240), "px");
      }
      add("gap", numeric(value("Gap"), 120), "px");
      add("border-radius", numeric(value("Radius"), 120), "px");
      add("max-width", numeric(value("Width"), 2400), "px");
      add("width", numeric(value("ElementWidth"), 2400), "px");
      add("height", numeric(value("Height"), 2400), "px");
      add("background-color", safe(value("Background")));
      add("border-color", safe(value("Border")));
      if (safe(value("Border")) || value("BorderWidth") != null) {
        add("border-style", "solid");
        add("border-width", numeric(regionValue(values, region.id, "BorderWidth", device), 20) ?? 1, "px");
      }
      if (region.grid && numeric(value("Columns"), 6)) add("grid-template-columns", 'repeat(' + Math.round(numeric(value("Columns"), 6)!) + ', minmax(0, 1fr))');
      const size = numeric(value("Size"), 180);
      if (size != null && size > 0) add("font-size", size, "px", text);
      add("line-height", numeric(value("LineHeight"), 3, 0.5), "", text);
      add("letter-spacing", numeric(value("LetterSpacing"), 20, -5), "px", text);
      add("color", safe(value("Color")), "", text);
      if (safe(value("Font"))) add("font-family", "'" + safe(value("Font")).replace(/'/g, "") + "',sans-serif", "", text);
      if (["300", "400", "500", "600", "700", "800", "900"].includes(String(value("Weight")))) add("font-weight", value("Weight"), "", text);
      if (["inherit", "none", "uppercase", "lowercase", "capitalize"].includes(value("Case"))) add("text-transform", value("Case"), "", text);
      if (["left", "center", "right"].includes(value("Align"))) add("text-align", value("Align"), "", text);
      let imageCss = "";
      if (region.image) {
        const imageRules: string[] = [];
        if (["cover", "contain", "fill", "none", "scale-down"].includes(value("ImageFit"))) add("object-fit", value("ImageFit"), "", imageRules);
        if (value("ImagePositionX") != null || value("ImagePositionY") != null) {
          const x = numeric(regionValue(values, region.id, "ImagePositionX", device), 100) ?? 50;
          const y = numeric(regionValue(values, region.id, "ImagePositionY", device), 100) ?? 50;
          add("object-position", x + '% ' + y + '%', "", imageRules);
        }
        if (imageRules.length) imageCss = '[data-fm-store] [data-store-region="' + region.id + '"] img{' + imageRules.join("") + '}';
      }
      const body = imageCss + (rules.length ? selector + '{' + rules.join("") + '}' : "") + (text.length ? textSelector + '{' + text.join("") + '}' : "");
      if (body) css += device === "desktop" ? body : '@media' + UP_TO[device] + '{' + body + '}';
    }
    return css;
  })).join("\n").trim();
}

export function regionFontNames(design: any): string[] {
  return [...new Set(REGION_GROUPS.flatMap(g => g.regions.flatMap(r => REGION_DEVICES.map(device => safe(design?.regions?.[regionKey(r.id, "Font", device)])))).filter(Boolean))];
}
