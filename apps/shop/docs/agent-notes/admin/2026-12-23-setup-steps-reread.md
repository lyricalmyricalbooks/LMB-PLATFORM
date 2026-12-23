# Setup steps read the shop again after saving

Home reads the shop once and hands it to the setup wizard. A step that saves must call `reread()` in `SetupStart.tsx`
before it moves on, or the next step shows the old copy (Shipping asked for the address typed one page earlier).
`HomePage.setupSaved` waits only for the settings and delivery prices; the slower facts and products follow on their own.
A failed reread never blocks or blanks the wizard, because the step is already saved.
