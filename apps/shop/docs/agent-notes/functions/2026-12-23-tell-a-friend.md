# Tell a friend (23 December 2026)

Marketing › Tell a friend (`admin/TellFriend.tsx`), off by default. Choices live in `settings/website` › `referrals`,
written only by `adminApi.setReferrals`; both sides read them through `shared/referrals.ts` `referralProgram`.

- A link is `/?ref=REF-XXXXXX`. The code comes from the sharer's email (`referralCodeFor`) and counts only once it is on
  file in `referralCodes/{code}` (server only): put there when an order is paid, or when a signed-in customer opens their
  account (`myReferralCode`). `lib/friendLink.ts` keeps it 30 days on the friend's device; checkout sends it as `referralCode`.
- The saving is one more automatic offer (`friendOffer`, id `referral`), so it competes with the shop's own offers and never
  stacks with a code. Refused for the sharer's own address and for anyone who has paid before. Checkout shows it before it
  knows the email, and says the total changed before payment when it doesn't apply.
- The sharer's reward is a gift card (`rewardSharer`, `source: "referral"`), once per order (`order.referralReward`), only
  when the friend's goods come to twice the reward. It waits for "It looks fine" like bought gift cards, a full refund
  switches it off (`cardsMadeBy`), and a test-card payment makes a test card emailed to the shop only.
- Erasing a customer deletes their code.
