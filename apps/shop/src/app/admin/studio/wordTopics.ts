// Text & labels, sorted by the thing the words belong to (24 December 2026, after "settings by thing"). Every group of words
// is a short list of things on the page (Stock line, Gift cards, Tax receipt); a thing opens on its own page. Inside it,
// words that share a part ("Early access · heading") sit under that part's name with the short rest as their own name, and
// words only screen readers say wait at the bottom. A word nothing matches lands in "More words", so none can disappear.
import type { TopicIcon } from "./settingTopics";

/** `first`: tried before the others (a "couldn't load" message beside words that share its start). */
export type WordTopic = { title: string; icon: TopicIcon; match: RegExp; first?: boolean; /** Heading over a run of topics, for groups with many. */ band?: string };

type Line = [title: string, icon: TopicIcon, match: RegExp, first?: "first"];
const all = (...lines: Line[]): WordTopic[] => lines.map(([title, icon, match, first]) => ({ title, icon, match, first: Boolean(first) }));
const banded = (bands: Record<string, Line[]>): WordTopic[] => Object.entries(bands).flatMap(([band, lines]) => all(...lines).map(t => ({ ...t, band })));

export const TEXT_SUBSECTIONS: Record<string, WordTopic[]> = {
  "Site & sharing": all(
    ["Shop name & languages", "logo", /^site(Name|Lang)/],
    ["Your shop on Google", "search", /^(siteDefault|seoTopics|seoProfiles)/],
    ["Products on Google", "tag", /^seo(Return|Shipping|Handling|Book)/],
    ["Other pages on Google", "list", /^(siteTitleFormat|seo)/],
    ["Preview links", "link", /^themePreview/],
    ["Draft preview banner", "eye", /^draftPreview/],
    ["Security & site checks", "code", /^(appVerification|googleSiteVerification)/],
  ),
  Header: all(
    ["Menu links", "menu", /^(navShopLabel|navSearch|navAdmin|\w+NavLink)$/],
    ["Phone menu", "phone", /^navMenu/],
    ["Drop-down menus", "list", /^navDropdown/],
    ["Announcement bar", "tag", /^announce/],
    ["Button, bag & currency", "button", /^(headerButtonLabel|headerLine|headerMoreHeading|cartLabel|currencyLabel|poweredBy)$/],
    ["Icons, read aloud", "eye", /^(aria\w+|logoAlt|secondaryNavigationAria)$/],
    ["When the shop can’t load", "clock", /^catalog/],
  ),
  Footer: all(
    ["About & headings", "lines", /^footer(About|ExploreHeading|ConnectHeading|NavHeading|Wordmark|LegalHeading)$/],
    ["Address & opening hours", "clock", /^footer(Location|Hours)/],
    ["Picture beside and Moving line", "lines", /^footer(Invite|Moving)/],
    ["Links", "link", /^(footer(Link|\w+Aria|Admin)|\w+FooterLink$)/],
    ["Policy links", "list", /^policyTitle/],
    ["Prices drop-down", "price", /^footerCurrency/],
    ["Bottom row", "layout", /^(footer(SoldBy|Copyright|CookieSettings)|backToTop)/],
  ),
  "Catalog & empty states": all(
    ["Shop page", "layout", /^catalog/],
    ["Product cards", "card", /^card/],
    ["Quick view", "eye", /^quickView/],
  ),
  "Collection & wishlist pages": all(
    ["Category pages", "layout", /^collection/],
    ["Breadcrumbs", "link", /^breadcrumb/],
    ["Shared wishlist", "inside", /^wishlist(Shared|SaveShared|AddAll)/, "first"],
    ["Wishlist", "star", /^wishlist/],
    ["Recently viewed", "clock", /^recentlyViewed/],
  ),
  "Search & filters": banded({
    "Search": [
      ["Search window", "search", /^(filterSearch|search(Dialog|Placeholder|Close|Prompt|SeeAll))/],
      ["Before typing", "clock", /^search(NewIn|Browse|Recent|Suggestions)/],
      ["What it finds", "list", /^search(Books|Artists|Categories|Artist|Stock)/],
      ["Nothing found", "soldOut", /^search(No|Try)/],
      ["Keyboard hints", "code", /^searchKey/],
    ],
    "Filters & sorting": [
      ["Sorting", "order", /^(sort_|filterSortAria)/],
      ["Filters button & panel", "button", /^filter(Clear|Toggle|Hide|Drawer|Active|BarAria|Results|ShowAll)/],
      ["Stock, sale, author & brand", "tag", /^filter(InStock|OnSale|Author|Brand)/],
      ["Price filter", "price", /^filterPrice/],
      ["Format filter", "list", /^filterFormat/],
      ["Colour names", "colour", /^filterColour_/],
    ],
  }),
  "Product page": banded({
    "Buying": [
      ["Add to bag & Buy it now", "button", /^(addToBag|pdpBuyNow|bookAdded|quickAdd|ariaQty|pdpInBag|pdpOrderLimit|pdpPaymentIcons)/],
      ["Price & sale", "price", /^(pdpSale|pdpTaxNote|saveAmount|saleBadge|priceOnRequest)/],
      ["Sizes, formats & options", "list", /^(bookFormat|pdpEdition|pdpOption)/],
      ["Stock line", "soldOut", /^(pdp(InStock|Backorder|MadeToOrder|Preorder|ComingSoon)|onlyLeft)/],
      ["Shipping & pickup lines", "clock", /^(pdp(FreeShip|ShipBy|Pickup)|specDelivery)/],
      ["Repeat deliveries", "reuse", /^(pdpRepeat|repeat)/],
      ["Pay what you want", "price", /^pdpPwyw/],
      ["Extras", "inside", /^pdpAddOn/],
      ["Gift cards", "card", /^pdpGift/],
      ["Box sets", "box", /^pdpBoxSet/],
      ["Free for members", "star", /^pdpMember/],
    ],
    "Before & after it’s on sale": [
      ["Pre-orders", "clock", /^(preorder|pdpRelease)/],
      ["Coming soon", "clock", /^(comingSoon|pdpLaunch)/],
      ["Join the list", "mail", /^pdpList/],
      ["Early access", "star", /^pdp(Early|Wait)/],
      ["Back in stock", "mail", /^alert/],
    ],
    "The rest of the page": [
      ["Photos & breadcrumb", "photo", /^(pdpCrumb|pdpBreadcrumb|pdpCaption|pdpPhotos|aria\w*(Photo|Video)|bookPhotoAlt|bookVideoLabel|backToCatalog|categoryFallback)/],
      ["Description & tabs", "lines", /^(tab|productDescriptionLabel|pdpDescription|noDescription|pdpDetailsAria|pdpPolicy)/],
      ["Details list", "list", /^(spec|field(Yes|No|OpenFile)$)/],
      ["Ask a question", "words", /^pdpAsk/],
      ["Bulk quote", "mail", /^pdpQuote/],
      ["Free samples", "eye", /^pdpSample/],
      ["See it on your wall", "photo", /^pdpWall(Button|RoomTab|OwnTab|Edition|Room|Paint|Sofa|Desk|Bed|Hall|Close)/],
      ["On their own wall", "phone", /^pdpWall(Ask|Camera|PhotoWay|Take|Choose|Private|Bad|Hang|Note|Move|Check|Another)/],
      ["The size of their wall", "edges", /^pdpWall(Scale|Door|Paper|Other|Top|Bottom)/],
      ["Heart & sharing", "link", /^(wishlist|bookShare|bookLinkCopied)/],
      ["Related & bundles", "card", /^(related|bundle)/],
      ["Loading & not found", "search", /^(book(Loading|NotFound|Return)|exampleNotForSale)/],
    ],
  }),
  Reviews: banded({
    "Reading reviews": [
      ["Heading & stars", "star", /^reviews(Heading|None|Count|Verified|Featured|Helpful|Author|Reply|Star)/],
      ["Sort & filter", "order", /^reviews(Filter|Sort)/],
      ["Loading & empty", "clock", /^reviews(Loading|Empty|LoadError|Retry|More)/],
      ["Photos from customers", "photo", /^reviewPhotos/],
      ["Questions & answers", "words", /^qa/],
    ],
    "Writing one": [
      ["Write a review", "words", /^reviews/],
      ["Review with photos", "photo", /^reviewForm/],
    ],
    "Beside the Add to bag button": [
      ["Stock & returns summary", "tag", /^buyBox/],
    ],
  }),
  Cart: banded({
    "The bag": [
      ["Heading", "lines", /^cart(Title|Count|Close|PagePicksHeading)/],
      ["Empty bag", "soldOut", /^cart(Empty|Continue)/],
      ["Products in the bag", "list", /^cart(Each|Remove|OnlyAvailable|Qty|Decrease|Increase|Preorder|AddOn|GiftCard|BoxSet|ShipBy)/],
      ["Total & Checkout button", "button", /^(cart(Subtotal|Shipping|Total|Checkout|Delivery)|expressCheckout)/],
    ],
    "Extras in the bag": [
      ["Free-shipping bar", "tag", /^cartFreeShip/],
      ["Suggestion", "card", /^cartUpsell/],
      ["Shipping cost", "price", /^cartEstimate/],
      ["Discount code", "price", /^cartCode/],
      ["Order note", "words", /^cartNote/],
      ["Terms tick box", "list", /^cartTerms/],
      ["Save for later", "star", /^cartSave/],
      ["Sale savings", "price", /^cartYouSave/],
      ["Trust badges", "tag", /^trust/],
    ],
    "Messages": [
      ["“Added to your bag”", "button", /^cartAdded/],
      ["When the bag changed", "clock", /^cartReview/],
      ["Browser tab reminder", "layout", /^cartTabReminder/],
    ],
  }),
  Checkout: banded({
    "The page": [
      ["Top of the page", "layout", /^co(Brand|Return|Secure|Progress|Step|PageTitle)/],
      ["Section headings", "letters", /^co(Contact$|YourLocation|Delivery$|DeliveryTag|DeliveryReviewEstimate|Payment$|ShipTo$|ShipMethod)/],
      ["Order summary", "list", /^co(Summary|ShowSummary|HideSummary|ItemCount|LineQty|Slip|OnlyLeft|LineIncludes|LineGiftCard|PreorderNotice|MemberPrice|FreeGift)/],
      ["Empty bag", "soldOut", /^coEmpty/],
    ],
    "Who & where": [
      ["Contact & sign in", "mail", /^co(SignIn$|SignedIn|Email|Name$|Phone$)/],
      ["Address boxes", "words", /^co(SavedAddress|Address$|AddressUnit|Country|City|State|Zip)/],
      ["Address finder", "search", /^co(Address|EnterAddress)/],
      ["Billing address for pickup", "words", /^coBill/],
      ["This is a gift", "star", /^coGift(Tick|Message|Note)$/],
    ],
    "Shipping & pickup": [
      ["Shipping prices & dates", "price", /^co(Rates|ArrivesBy|FreeShip|TaxLater|Carrier|Estimated|Free$|ShipChoose|NoShipping|Duties|Packed)/],
      ["Pickup or delivery choice", "layout", /^co(Fulfillment|Pickup$|Perishable)/],
      ["Pickup time", "clock", /^coPickupTime/],
    ],
    "Paying": [
      ["Pay button", "button", /^co(Pay$|PayWithTotal|PayBarLabel|PayPal$|PlaceOrder|PayInvoice|Processing|Guarantee|Trust|SoldBy|PaymentTotalPending)/],
      ["Ways to pay", "card", /^co(ExpressCheckout|PaymentNote|Card$|Cards|CardBrands|PaypalOption|NoPayment|SquareNote|PrivacyNote|Stripe(Retry|Note|Loading))/],
      ["Tick boxes & policy lines", "list", /^co(Policy|TermsAgree|DigitalConsent|NewsletterTick)/],
      ["Order note", "words", /^coOrderNote/],
      ["Discount codes", "price", /^co(HaveCode|Discount|Apply)/],
      ["Automatic offers", "tag", /^coAuto/],
      ["Gift cards", "card", /^coGiftCard/],
      ["Tip", "star", /^coTip/],
      ["Repeat deliveries", "reuse", /^coRepeat/],
      ["Trade account", "price", /^coTrade/],
      ["Your own questions", "words", /^coAsk/],
      ["Practice & test notices", "eye", /^co(TestMode|PracticeMode|PreviewNoPay)/],
    ],
    "After the order": [
      ["Thank-you page", "star", /^co(Thanks|Continue|OrderNumber|Success|TrackOrder|OrderConfirmed|ConfirmationSent|PreviousPaid)/],
      ["Payment still processing", "clock", /^co(Finalizing|PaymentProcessing|Confirming)/],
      ["Paying later", "mail", /^co(OrderPlaced|PaymentInstructions|CheckEmail|Pending)/],
      ["One more thing", "tag", /^coOffer/],
      ["Make an account", "mail", /^coAccount/],
    ],
    "When something goes wrong": [
      ["A box left empty", "words", /^coErr(Field|Shipping|Terms|DigitalConsent|EmailFormat|PickupBilling)/, "first"],
      ["Discount code refused", "price", /^co(Err(Min|Need|Vip|EmailDomains|Categories|Products|Bogo|Tiered)|Discount(Invalid|Expired|Unavailable|Rejected))/, "first"],
      ["Payment didn’t work", "card", /^co(Err(Paypal|NoCheckout)|(Stripe|Paypal|Card|FreeOrder|ManualOrder)\w*Error$|PaymentCanceled|PaymentNotFinished|CheckoutFailed|BelowMinimum)/, "first"],
      ["The order can’t go through", "soldOut", /^co(ServerRefused|TotalChanged|BagUpdated|Catalog|DigitalCountry|Early|HoldLimit|HoldWarning|StoreClosed|ErrAddressService)/, "first"],
    ],
  }),
  "Order tracking": banded({
    "Finding an order": [
      ["Find your order", "search", /^track(Eyebrow|Title|Subtitle|OrderLabel|OrderPlaceholder|EmailLabel|EmailPlaceholder|Submit|Loading|Found|Back|Another|Created|Help)/],
      ["Private tracking link", "mail", /^trackLink/],
      ["Order not found", "soldOut", /^track(Err|Error$)/],
    ],
    "The order": [
      ["Order progress", "order", /^track(Timeline|Step|InTransit|Shipment|Preorder)/],
      ["Payment status", "price", /^track(Recheck|AwaitingWebhook|StillUnpaid|AwaitingPayment|CancelledBanner|RefundedBanner|Paid|Unpaid)/],
      ["Check for updates", "reuse", /^trackRefresh/],
      ["Shipping", "clock", /^track(Logistics|Carrier|Shipping|ShipTo|Expected)/],
      ["Pickup & local delivery", "layout", /^track(Fulfillment|Pickup|LocalDelivery|Collected|ReadyFor|OutFor)/],
      ["Items", "list", /^(track(Items|AddOn|GiftCard|FreeGift|BoxSet|TotalPayable)|qtyLine|summary)/],
      ["Downloads & licence codes", "box", /^track(Digital|Download|Keys)/],
      ["Several parcels", "box", /^track(Parcel|Part)/],
      ["Add to this order", "button", /^trackAdd(?!On)/, "first"],
    ],
    "Cancel, return & privacy": [
      ["Ask to cancel or return", "button", /^trackReq(Heading|Cancel$|Return$|MessageLabel|SendCancel|CancelNote|Back|Receipt|Label|PaperError)/],
      ["Return form", "words", /^trackReq(ChooseItems|Quantity|InvalidItems|ReviewNote|ReturnUntil|SendReturn|Each|Of|PickOne|Why$|WhyPick|TellUs|Want)/],
      ["Reasons for a return", "list", /^trackReqWhy_/],
      ["What happened to a request", "clock", /^trackReq/],
      ["Return progress", "order", /^trackReturn/],
      ["Privacy requests", "eye", /^trackPrivacy/],
    ],
    "Pages opened from an email": [
      ["Payment link", "price", /^track(Pay(Text|Until|Now|Opening|Expired|Error)$|Invoice)/, "first"],
      ["Newsletter confirmation", "mail", /^trackNews/],
      ["Unsubscribe", "mail", /^trackUnsub/],
      ["A maker’s private page", "star", /^maker[A-Z]/],
      ["A stockist’s page", "box", /^shelf(Title|Had|Sold|NoneSold|Total|Sales|Keep|For|Nothing|Empty|Again)/],
      ["A stockist pays or sends", "price", /^shelf(Pay|Paid|Send|Unpriced|Thanks|Changed|CantPay|NotSent)/],
      ["A stockist asks for more", "button", /^shelf(More|HowMany|Cancel|Asked|Low)/],
    ],
  }),
  "Customer account": banded({
    "Signing in": [
      ["Sign in", "mail", /^account(Title|SignIn|Subtitle|EmailPlaceholder|MagicLink|Google$|SignedIn)/],
      ["The code by email", "code", /^account(Code|UseDifferent)/],
      ["Confirm your email", "mail", /^accountConfirmEmail/],
      ["Accounts turned off", "soldOut", /^accountOff/],
      ["Sign-in problems", "clock", /^account(SignIn|Google|Code\w*)Error$/, "first"],
    ],
    "The account": [
      ["Menu & first page", "menu", /^account(Greeting|SignOut|Wishlist|Saved|OrdersMenu|BookingsMenu|Details|SeeAll|BackToStore|Part(Loading|Error)|Waiting|Suggest)/],
      ["Name & phone", "words", /^account(Name|FieldName|FieldPhone|Phone)/],
      ["Addresses", "words", /^account(Address|Abort|Field|Street|SaveAddress)/],
      ["Your data", "eye", /^yourData/],
      ["Shop card", "card", /^accountShopCard/],
      ["Gift cards", "card", /^accountCards/],
      ["Birthday", "star", /^accountBirthday/],
      ["Points & rewards", "star", /^account(Points|Reward)/],
      ["Leave a review", "star", /^accountAskReview/],
      ["Tell a friend", "link", /^referral/],
      ["Asking for trade prices", "mail", /^accountTradeAsk/],
      ["Trade order", "price", /^accountTrade(Title|Shops|Step|Each|SoldOut|Qty|Find|Nothing|Pieces|Saved|Smallest|More|Reached|Number|OrderNumber|Total|Go)$/],
      ["Trade account", "price", /^accountTrade/],
    ],
    "Orders": [
      ["Order list", "list", /^account(Earlier|History)/],
      ["One order", "layout", /^account(Ordered|DeliveredOn|CollectedOn|Expected|Order(Number|More|Missing|Page)|SeeOrder|Dispatch|ShipTo|Logistics|Track)/],
      ["Items in an order", "list", /^account(Quantity|Items|AddOn|GiftCard|FreeGift|BoxSet)/],
      ["Order status", "order", /^account(Step|Delivered$|Cancelled$|Awaiting|Unfulfilled|Shipped|Processing|Refunded|PartiallyRefunded)/],
      ["Buy again", "reuse", /^accountBuyAgain/],
      ["Change an order’s address", "words", /^accountFix/],
      ["Downloads & library", "box", /^account(Digital|Ebook|Download|Library)/],
      ["Listen & watch", "eye", /^account(Listen|Watch|Player)/],
    ],
    "Repeat deliveries": [
      ["Your deliveries", "reuse", /^accountRepeat(s$|Line|Last|Next$|NextOn|Skip|Change$|Sent|Empty|Shop|Busy|NoStock|TooMany|Failed)/],
      ["Sooner, pause or stop", "clock", /^accountRepeat(Sooner|Pause|Resume|Stop)/],
      ["Change a delivery", "words", /^accountRepeat(ChangeTitle|How|NextDay|Save|PaysWith|Bad)/],
      ["Delivery card", "card", /^accountRepeat(NewCard|Card)/],
    ],
    "Bookings": [
      ["What happened to a booking", "tag", /^accountBookings(Requested|Cancelled|Declined|Missed|With|Online)/],
      ["Your bookings", "clock", /^accountBookings(?!Menu)/],
    ],
    "Membership": [
      ["Membership", "star", /^accountMember(Heading|LoadProblem|None|SeePlans|FinishJoin|Continue|Welcome|Settling|Plan|Status|Price|When|Test|TrialEnds|NextPayment|Ends|Ended)$/],
      ["Membership status", "tag", /^accountMemberState_/],
      ["Payment card", "card", /^accountMember(Card|NewCard|PastDue)/],
      ["Pause, skip or cancel", "clock", /^accountMember(Cancel|Resume|Pause|Unpause|Skip|Unskip|ErrorState)/],
      ["Gift membership", "star", /^accountMemberGift/],
      ["Posts for members", "lines", /^accountMemberPosts/],
      ["Where boxes go", "box", /^accountMember/],
    ],
  }),
  "Bookings page": banded({
    "Choosing": [
      ["Top of the page & steps", "layout", /^bookTime(Eyebrow|Title|Subtitle|Closed|Loading|LoadError|Retry|Step|Continue|Back)/],
      ["Services & prices", "list", /^bookTime(Free$|PayAtShop|Select|Change|FromPrice|PriceVaries|GroupOther|LengthHeading|LengthProblem|TileButton|Intro|PayIntro)/],
      ["A service’s own page", "lines", /^bookTime(AllServices|ChooseTime|GoodToKnow|NextFree|LengthsPrices|WhoYouCanBook|DayRange|EveryDay|OtherServices|ServiceGone|SearchLine)$/],
      ["Days & times", "clock", /^bookTime(NextAvailable|Earlier|Later|NoTimes|ShowLater|Morning|Afternoon|Evening|Zone)/],
      ["Team & locations", "star", /^bookTime(With|Anyone|StaffProblem|BrowseBy|ByService|ByStaff|FirstAvailable|ShowingStaff|ShowAll|TeamAll|ChooseLocation|LocationLabel)/],
      ["How many people", "order", /^bookTime(Party|FewerPeople|MorePeople)/],
      ["Add-ons", "inside", /^bookTimeExtra/],
      ["Several services in one visit", "list", /^bookTimeAlso/],
      ["Standing appointments", "reuse", /^bookTime(Repeat|Run)/],
      ["Classes", "card", /^bookTime(ClassSize|ClassMinimum|PlacesLeft|LastPlace|Full$|DayFull)/],
      ["Waiting list", "mail", /^bookTimeWait/],
      ["Courses", "order", /^bookTimeCourse/],
      ["Visits at your place", "link", /^bookTime(Address|Street|City|Postcode|NeedAddress|OutsideArea|AtYourPlace)/, "first"],
    ],
    "Booking & paying": [
      ["Your details", "words", /^bookTime(Name|Email|Phone|Note$|Need|Optional|Birthday)/],
      ["Text messages", "phone", /^bookTime(TextOk|PromoOk)/],
      ["Book button", "button", /^bookTime(Book$|Pay$|Booking|PayNote|CancelRule|Taken|Error|Points)/],
      ["Ask before confirming", "mail", /^bookTime(Request|Declined)/],
      ["Deposits", "price", /^bookTime(Deposit|PayDeposit|PayRest|RestPaid)/],
      ["Card on file", "card", /^bookTime(Card|SaveCard|FeeCharged)/],
      ["Tips", "star", /^bookTimeTip/],
      ["Discount codes & members", "tag", /^bookTime(Code|Discount|Member)/],
      ["Gift cards", "card", /^bookTimeGift/],
      ["Sales tax", "price", /^bookTime(Tax|PlusTax)/],
    ],
    "Packs of visits": [
      ["Buying a pack", "price", /^bookTimePack(AnyClass|Offer|Title|Text|Save|Days|Buy|BuyNote|Error)$/],
      ["Paying with a pack", "card", /^bookTimePack(Open|Label|Applied|Problem|Book|LabelRow|Visit|Paid|CancelBack)$/],
      ["Your pack page", "list", /^bookTimePack/],
    ],
    "After booking": [
      ["Your booking", "layout", /^bookTime(Confirmed|Missing|What|When|Where|Paid|AddCalendar|Google|Another|Refunded)/],
      ["Waiting for payment", "clock", /^bookTime(Held|CheckAgain)/],
      ["Changing the time", "clock", /^bookTime(Move|Keep|CancelMoveDeadline|TooLate)/, "first"],
      ["Cancelling", "soldOut", /^bookTimeCancel/],
      ["“Will you be there?”", "mail", /^bookTimeConfirm(Ask|Button|Done|Error)/],
      ["Earlier times", "clock", /^bookTimeSooner/],
      ["Forms to sign", "words", /^bookTimeForm/],
      ["Check-in code", "code", /^bookTimeCheck(In|edIn)/],
      ["Video calls", "eye", /^bookTime(Video|Join)/],
      ["Reviews of visits", "star", /^bookTimeReview/],
    ],
    "In other places": [
      ["Opening hours", "clock", /^bookTimeHours/],
      ["Sample bookings", "eye", /^bookTimeDemo/],
      ["On another website", "layout", /^bookTimeEmbed/],
    ],
  }),
  "Events page": banded({
    "What’s on": [
      ["The page", "layout", /^events(Eyebrow|Title|Subtitle|Back|AllEvents|Loading|LoadError|Retry|None|NotFound)/],
      ["On an event", "tag", /^events(From|Free|SoldOut|SalesClosed|Cancelled$|CancelledText|Online$|OnlineNote)/],
      ["Members first", "star", /^eventsMembers/],
    ],
    "Buying tickets": [
      ["Choosing tickets", "order", /^events(TicketsHeading|Left|Fewer|More|PlusTax|Fee|Extras)/],
      ["Discount code", "price", /^events(Code(?!Qr)|Discount)/],
      ["Details & Pay button", "button", /^events(YourDetails|Name$|Email|Need|Total|Pay$|PayTax|PayNote|GetFree|Working)/],
      ["When something goes wrong", "clock", /^events(Error|TicketsChanged|NotAvailable|TooMany)/],
    ],
    "After buying": [
      ["Your tickets", "list", /^events(Going|When|Where|NameRow|Tax$|Paid|YourTickets|Ticket|ShowCode|CodeQr|OnlineRow|JoinOnline|AddCalendar|GoogleCalendar)/],
      ["Unpaid, cancelled or refunded", "soldOut", /^events(Held|Ended|OrderNotFound|Refunded|TicketsCancelled|Cancelled(Order|Refunded)|TryAgain)/, "first"],
    ],
  }),
  "Classes page": all(
    ["The page", "layout", /^classes(Eyebrow|Title|Subtitle|Back|Loading|LoadError|Retry|Closed)/],
    ["Weeks & days", "clock", /^classes(NoneWeek|NextWeek|Earlier|Later|Today|Zone)/],
    ["Prices & places", "price", /^classes(Free|PlusTax|PlacesLeft|LastPlace|Full|Course)/],
    ["Sign up & waiting list", "button", /^classes(SignUp|Waitlist)/],
  ),
  "Support page": banded({
    "Giving": [
      ["The page", "layout", /^support(Eyebrow|Title|Subtitle|Back$|Loading|LoadError|Retry|Closed|NotReady)/],
      ["Choosing an amount", "price", /^support(AmountHeading|Other|PickAmount|TooSmall|TooBig|CoverFee)/],
      ["Once or every month", "reuse", /^support(Often|Once|Monthly|GiveMonthly|PerMonth)/],
      ["In someone’s honour", "star", /^support(Honour|InHonour|InMemory|NeedHonourName)/],
      ["Details & Give button", "button", /^support(NoTax|YourDetails|Name|NeedName|Email|NeedEmail|Note|Anonymous$|GiftRow|FeeRow|Total|Give$|GiveNoAmount|Working|PayNote|Error)/],
    ],
    "Fundraisers": [
      ["Fundraiser", "tag", /^supportFund/],
      ["Supporters wall", "list", /^supportWall/],
      ["Rewards", "star", /^supportReward/],
      ["Address for a reward", "words", /^support(Ship|NeedAddress)/],
    ],
    "After giving": [
      ["Thank-you", "star", /^support(GiftNotFound|Confirming|NotPaid|TryAgain|Thanks|Refunded|PaidRow|AnonymousNote|BackToShop)/, "first"],
      ["A monthly gift", "reuse", /^supportPledge/],
      ["Asking for a tax receipt", "list", /^supportReceipt(Ask|Address|Country|Need|NoReward)/],
      ["The tax receipt", "lines", /^supportReceipt/],
    ],
  }),
  "Rentals page": all(
    ["The page", "layout", /^rentals(Eyebrow|Title|Subtitle|Back|Loading|LoadError|Retry|Closed|FooterLink)/],
    ["Prices & Rent button", "price", /^rentals(PerHour|DayCap|PerDay|PerWeek|PlusTax|Rent$|Close$)/],
    ["Choosing when", "clock", /^rentals(PickHeading|Day$|DayOne|Days$|Pickup|HowLong|Hour|Return|StartTimes|FreeDays|NoTimes|PickTime|PickDays)/],
    ["Details & Pay button", "button", /^rentals(Name|Email|TaxNote|Pay$|PayNoAmount|Working|Cancel$|HoldNote|PriceChanged|Need|Taken|NotReady|Error)/],
    ["Deposits", "price", /^rentalsDeposit/],
    ["Fees & payment links", "link", /^rentals(Fee|ExtraPaid|PayLink)/],
    ["Your rental", "list", /^rentals(Done|CancelledEyebrow|PayingEyebrow|NotFound)/],
  ),
  "Pick a set page": all(
    ["The shelf", "layout", /^sets(Title|Blurb|Empty|LoadError|Retry|Loading|Back|Sample|FooterLink)/],
    ["Picking", "button", /^sets(OwnPrice|Add|In$|Again|TakeOut|Choice|Yours|OneMore|More|Apart|Pick|Save|Short)/],
    ["On a product & in the bag", "link", /^sets(Product|Bag)/],
  ),
  "Membership page": all(
    ["The page", "layout", /^membership(Eyebrow|Title|Subtitle|Back|Loading|LoadError|Retry|Closed|NotReady)/],
    ["Plans & Join button", "price", /^membership(Every|MemberPrice|Trial|PerksLabel|BoxLine|Join|StartTrial|FinePrint|PlusTax)/],
    ["Gift memberships", "star", /^membership(Gift|ErrorGift)/, "first"],
    ["When joining doesn’t work", "clock", /^membership(Error|SeeAccount)/],
  ),
  "Before your first products": all(
    ["The opening", "words", /^opening(Title|Line|LineOnly|Button|Names|Bands)$/],
    ["Once you have a product", "star", /^openingStarted/],
    ["Rows & wrapped things", "layout", /^opening(Row|Picture|Shop|Cards|Steps)/],
    ["“Booking opens soon” sign", "clock", /^openingSign/],
    ["“Tell me when” window", "mail", /^openingBox/],
  ),
  "Custom pages & 404": all(
    ["Blog", "lines", /^blog(ReadMore|Empty|AllTags)$/],
    ["Blog comments", "words", /^blogComment/],
    ["Members-only pages", "star", /^membersOnly/],
    ["Password pages", "code", /^passwordPage/],
    ["Missing page (404)", "search", /^notFound/],
    ["Loading & errors", "clock", /^(error|page(Loading|Eyebrow|HomeLink))/],
    ["About the press", "lines", /^history/],
  ),
  "Under construction": all(
    ["Message", "lines", /^uc(Tag|Heading|Body|Soon|Footnote|Opens|Aria)/],
    ["Buttons & email", "button", /^uc(Email|Button|Admin)/],
    ["“Tell me when you open”", "mail", /^ucSignup/],
  ),
  "Cookie banner": all(
    ["Message", "lines", /^cookie(Aria|Tag|Heading|Body|BarText)/],
    ["Kinds of cookies", "list", /^cookie(Necessary|Analytics|Marketing)/],
    ["Buttons", "button", /^cookie(Accept|Reject|Save|Customize)/],
  ),
};

export const MORE_WORDS = "More words";
/** The most words one topic may hold; `wordTopics.test.ts` fails on a longer one, so a list never grows into a wall again. */
export const MOST_WORDS = 20;

export type WordList<T> = { title: string; icon: TopicIcon; band?: string; fields: T[] };

/** A text group's fields split into its topics (unmatched → "More words"); one untitled list when it has none. */
export function textSubsectionsFor<T extends { key: string }>(group: { group: string; fields: T[] }): WordList<T>[] {
  const topics = TEXT_SUBSECTIONS[group.group];
  if (!topics) return [{ title: "", icon: "words", fields: group.fields }];
  const tried = [...topics.filter(t => t.first), ...topics.filter(t => !t.first)];
  const home = new Map(group.fields.map(f => [f.key, tried.find(t => t.match.test(f.key))]));
  const out: WordList<T>[] = topics.map(t => ({ title: t.title, icon: t.icon, band: t.band, fields: group.fields.filter(f => home.get(f.key) === t) })).filter(t => t.fields.length);
  const rest = group.fields.filter(f => !home.get(f.key));
  if (rest.length) out.push({ title: MORE_WORDS, icon: "words", band: topics[0].band && "Other", fields: rest });
  return out;
}

/** The topic a word is in (null when its group has no topics). */
export const topicOfWord = (group: { group: string; fields: { key: string }[] }, key: string): string | null =>
  textSubsectionsFor(group).find(t => t.fields.some(f => f.key === key))?.title || null;

// ── Names inside a topic ──────────────────────────────────────────────────────────────────────

const ALOUD = /read aloud|screen[- ]readers?|\balt text\b|accessible (name|label)/i;
/** Said by screen readers and never drawn on the page. */
export const isReadAloud = (label: string) => ALOUD.test(label);

const upperFirst = (s: string) => s.replace(/^[“"]?./, c => c.toUpperCase());
/** "Early access · heading", "Extras: total", "Field error — city empty" and "Stock line (few left)" all say: part, then its word. */
function cut(label: string): { part: string; rest: string; note?: string } | null {
  const plain = label.replace(/\s*\(([^()]*)\)/g, (all, inside) => ALOUD.test(inside) ? "" : all).replace(/,\s*read aloud$/i, "").trim();
  const mark = plain.match(/^(.+?)(?: · | — |: )(.+)$/);
  if (mark) return { part: mark[1], rest: mark[2] };
  const note = plain.match(/^(.+?)\s*\(([^()]+)\)$/);
  return note ? { part: note[1], rest: note[2], note: note[2] } : { part: plain, rest: "" };
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type NamedWord<T> = { field: T; /** Its short name in this set (none = the label's own short name does). */ name?: string };
export type WordSet<T> = { title?: string; aloud?: boolean; words: NamedWord<T>[] };

/**
 * A topic's words as they are drawn: the ones on their own first, then each part with two words or more under its name, then
 * what is only read aloud. A part named like the topic needs no second heading.
 */
export function wordSets<T extends { label: string }>(fields: T[], title: string): WordSet<T>[] {
  const quiet = fields.filter(f => isReadAloud(f.label)), shown = fields.filter(f => !quiet.includes(f));
  const cuts = new Map(fields.map(f => [f, cut(f.label)!]));
  const sets = (list: T[], aloud: boolean): WordSet<T>[] => {
    const count = (part: string) => list.filter(f => same(cuts.get(f)!.part, part)).length;
    const loose: WordSet<T> = { words: [], ...(aloud ? { aloud } : {}) }, parts = new Map<string, WordSet<T>>();
    for (const f of list) {
      const { part, rest, note } = cuts.get(f)!;
      if (aloud || count(part) < 2) { loose.words.push({ field: f, name: !rest ? upperFirst(part) : note && !aloud ? undefined : same(part, title) ? upperFirst(rest) : `${upperFirst(part)}: ${rest}` }); continue; }
      const own = { field: f, name: upperFirst(rest || part) };
      if (same(part, title)) { loose.words.push(own); continue; }
      const id = part.toLowerCase();
      if (!parts.has(id)) parts.set(id, { title: upperFirst(part), words: [] });
      parts.get(id)!.words.push(own);
    }
    return [loose, ...parts.values()].filter(s => s.words.length);
  };
  const drawn = sets(shown, false);
  // One heading over everything only repeats the page's own title.
  if (drawn.length === 1) delete drawn[0].title;
  return [...drawn, ...sets(quiet, true)];
}

/** What a topic says, in the shop's own words, so it is found by what is on the page: “Add to bag”, “Buy it now”. */
export function wordsHint(said: string[]): string {
  const good = [...new Set(said.map(s => s.trim()))].filter(s => /\p{L}/u.test(s) && s.length <= 24 && !/[{}]/.test(s));
  let out = "";
  for (const s of good) { const next = out ? `${out}, “${s}”` : `“${s}”`; if (next.length > 40) break; out = next; }
  return out;
}
