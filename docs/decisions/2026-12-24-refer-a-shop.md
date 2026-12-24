# Refer a shop (24 December 2026)

**Asked.** Julian picked it from the big list of ideas, saw the designs and said "just do the refer a shop feature".

**What it is.** Each shop has a link, `/from/<shop id>`, on Settings › Refer a shop. A new shop that signs up from it and
pays its first bill gets a month's fee free, and so does the shop that invited it. Running costs are still billed. The
control room (Marketing › Refer a shop) sets how many months or how much, and the most free months a shop can earn in a year (12).

**Choices.**
- **A line on the bill, not a Stripe coupon.** A one-time coupon is used up by the $0 bill a free trial starts with. A
  negative line sits on the next real bill, names the friend, and is capped at the shop's own fee.
- **The inviter's month comes with the friend's first bill that takes real money.** The friend's own free month can make their
  first bill $0 when there is no running cost yet; then it's the second. Otherwise a shop that never pays would earn months.
- **The offer is fixed for each friend when they join.** Changing it later changes only later invites. Only the yearly most is today's.
- **Only a shop new to Colophon counts.** Someone who already has a shop here earns nobody a month with another one.
- **What each side sees.** The sign-up page names the shop that sent them and says that shop will see their shop's name,
  their trial dates and whether they stay. Nothing else is shared: no email, no card, no sales. The invite is remembered on the visitor's device for 60 days.
- **Test shops** show made-up friends, and their links earn nothing.
- **Colophon pays for it** by billing less. No shop's running cost goes up and no money is held.

**Not checked against live Stripe:** a paused plan that opens again. If its first bill doesn't pick up a waiting free month,
the month lands on the bill after.
