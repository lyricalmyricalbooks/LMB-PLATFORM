# Helpers come in by one door (30 December 2026)

Part of running all of Colophon from the control room (Julian, 29 December). The page listed four kinds of people, but only
the owners could get in: the others were read from server settings nobody had set, and most desks ask only "may they come
in?", not "may they do this?". Turning those settings on as they were would have let a helper move money.

- **Refused unless listed.** `control-room/helpers.js` names, for each job, the routes it may use. A helper's call is
  turned away before any desk sees it. A new route is the owner's until somebody adds it there, so nothing opens by accident.
- **Looking means looking.** Every route on the "look" list was read by hand, and a test calls each as somebody who can
  only look and checks that nothing is written or sent. Four that sounded like reading turned out to change things.
- **The desks keep their own checks,** the sign-in rules (Google, under 12 hours) with them. The job rides on a mark no
  sign-in can carry, because a sign-in is text.
- **Everybody sees every page.** Hiding figures from some would need each page to know who is looking, and a half-hidden
  page misleads. Somebody who shouldn't see the money isn't added.
- **The owners in the server's settings can't be changed here,** nobody changes themselves, and making somebody an owner
  asks first. A list that can't be read lets no helper in and never locks an owner out.
- **Nothing is sent** when somebody is added: Julian tells them himself.
- Not for helpers: opening a shop's admin, writing to every shop, updates, prices, switches, closing a shop, the team.
