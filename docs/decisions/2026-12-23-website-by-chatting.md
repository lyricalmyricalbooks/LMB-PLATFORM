# Changing the website by chatting happens in Studio, not through the helper's server actions

23 December 2026. Julian approved the plan (https://claude.ai/artifact/AWgSmde25y7g1iZ2pMcmLN), steps 1 and 2, for the test shops.

**Decided.** The Helper beside the page in Studio returns choices, and the owner's own Studio applies them, first as a preview and then, on "Keep it", as a normal edit in the draft. The rule that the helper changes a shop only through `shopActions.js` stays for everything else.

**Why.** The design has thousands of settings that only Studio's code can apply safely. A server copy of that code would drift. The owner may also have unsaved edits open, which a server change would clash with. And the point is to see the page before saying yes.

**What keeps it safe.** The server part writes nothing. The AI can name only ids and values from the list it was given, and Studio checks each one. Nothing is saved before Keep it, and nothing is live before a separate yes to publish, by a person whose role may already do both.

**Left out.** Photos, whole new pages from one sentence (step 3, waits for Julian), and real shops.
