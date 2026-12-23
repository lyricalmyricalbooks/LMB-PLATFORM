# Switching on "Connect with GoDaddy"

One press at the company that runs an owner's address, in place of adding lines by hand. It is built and tested, and stays
off until these steps are done. **Steps 3 and 4 are public: show Julian exactly what goes out, and wait for his yes.**
Checked on 23 December 2026 against the Templates repository's README and Cloudflare's page.

1. **Colophon's own address is picked and ours.** It becomes the template's name, for good. In the examples: `colophon.example`.
2. **Make the key and the settings.** `openssl genrsa 2048` makes the private key. It goes straight into the platform's
   secret store, never into a file here. Set `DOMAIN_CONNECT_PROVIDER_ID`, `DOMAIN_CONNECT_PRIVATE_KEY` and
   `DOMAIN_CONNECT_REDIRECT_URL` (`https://<platform>/api/domains/allowed`), then run
   `node services/domains/oneStepSetup.js <logo address> > colophon.example.shop.json`. It prints the text lines to
   publish at `_dck1.colophon.example`.
3. **List the template.** A pull request to `Domain-Connect/Templates` with that one file, their form filled in, and a test
   link from their online editor. Run `dc-template-linter -merge-or-fail` first: ours passes, and those are merged fast.
   GoDaddy and IONOS read the list by themselves.
4. **Write to Cloudflare** (the address is on their "Domain Connect" page for providers): the link to the file, `_dck1.colophon.example`, an SVG
   logo, and "DNS only" for the address lines, so the padlock can be added.
5. **Try it on a test shop** with a real address at each company before real shops see it. Nothing else to switch on: the
   button shows by itself once a company has the template.

To change the template later, raise its `version`. Never remove a group a link may still ask for.
