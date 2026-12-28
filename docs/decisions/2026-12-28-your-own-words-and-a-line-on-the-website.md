# Your own words in Colophon's emails, a line on its website, and a longer trial for a campaign

28 December 2026. Asked for: "more controls to send platform wide emails, communications, etc" and "continue adding more
features to the control". Built after the Messages place, from what the platform's owner still needed code for.

- **A line, not the whole email.** Colophon's automatic emails carry dates, amounts and buttons a shop relies on. An editor
  for all of it could drop one of those without anybody noticing, in one of two languages. So the owner's words are added:
  one plain line after the button, and a subject only where the email says the same thing to everybody. No web addresses in
  them: the email already has its button, and a typed address is how a mistake becomes a bad link in every email.
- **Never on sign-in, safety, notices.** Those say one exact thing, some because a rule asks for it. News and offers go
  through Messages, to people who asked for them.
- **Words that can't be read never hold an email up.** It goes in its usual words.
- **The website's line leads only to our own pages.** It is seen by everybody, so it can't be turned into a link elsewhere.
  It is drawn by the page's script, so putting it up needs no new version of the website, and a failed read shows the page as
  built. No "close" button: remembering that somebody closed it would mean keeping something on their device, and the website
  keeps nothing there.
- **A longer trial belongs to a campaign, not to everybody.** The usual days are in Money, Prices. A promise on a flyer has to
  hold, so a campaign keeps what it gave and from when (`trialLog`), and a person gets what it gave the day they came: at
  sign-up, when they were here before, by a shop's invite, or through the waiting list (the invite email says those days).
  Never from what the page sends, and never fewer than the usual days. After a campaign ends its link still opens (flyers
  can't be called back) and any words about free days on its page say the usual ones.
- **The setup tips count from the day the trial really started** (`trialStart`, from Stripe). They used to count back from its
  end, so a longer trial would have kept them quiet for weeks.
