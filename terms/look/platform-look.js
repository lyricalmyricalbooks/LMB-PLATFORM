// GENERATED from shared/admin-look/platform-look.js by shared/admin-look/sync.mjs. Edit the source, never this copy.
// The platform pages always wear the light (day) look, as in the Colophon mockup (owner's choice, 10 November 2026).
// Loaded in <head> so the page never flashes the wrong one.
(() => {
  document.documentElement.setAttribute("data-rp-appearance", "light");

  // The top bar's button goes to the front door, as on the public website (site/pages/layout.js). Only a clear "sign-up
  // is closed" from /api/plans (the control room's "Anyone can sign up") turns it into the waitlist.
  const closeTrialButtons = () => {
    const buttons = document.querySelectorAll("a[data-signup-cta]");
    if (!buttons.length || typeof fetch !== "function") return;
    fetch("/api/plans")
      .then((response) => (response.ok ? response.json() : null))
      .then((answer) => {
        if (!answer || answer.signupOpen !== false) return;
        const french = document.documentElement.lang.startsWith("fr");
        for (const button of buttons) {
          button.textContent = french ? "Liste d’attente" : "Join the waitlist";
          button.setAttribute("href", french ? "/fr/#start" : "/#start");
        }
      })
      .catch(() => { /* stays as it is */ });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", closeTrialButtons);
  else closeTrialButtons();
})();
