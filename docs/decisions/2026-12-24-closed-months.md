# A closed month is locked where it is saved (24 December 2026)

**Decision.** Closing a month in Tax & Bookkeeping refuses any save that would change that month's money, in the one place
every screen saves through (`apps/shop/src/app/admin/stockroom/stockroomWrite.ts`), not by hiding buttons.

**Exceptions.** A paid website order, a missing exchange rate and a restored backup still go in: dropping a real sale or half a
backup would be worse than a changed month. The month then says what changed since it was closed.

**Limits.** It guards against mistakes, not against the owner: they can open a month again, and the note of who did what
stays with it. The security rules do not enforce it. Agreeing a month with the bank comes with bank files (step 3).
