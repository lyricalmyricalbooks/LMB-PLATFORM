// "See your own shop on Colophon" (item 30, 22 December 2026): the front page's box hands the address to see-your-shop/,
// after the # so it never reaches a server log. Used by the English front page and the French one (site/home.fr-CA.html).
import { typedAddress } from "../see-your-shop/look.js";

const form = document.getElementById("see");
if (form) {
  const french = document.documentElement.lang.startsWith("fr");
  const input = form.elements.a;
  const error = document.getElementById("see-error");
  input.addEventListener("input", () => { error.hidden = true; input.removeAttribute("aria-invalid"); });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const address = typedAddress(input.value);
    if (address) return void location.assign(`/see-your-shop/?lang=${french ? "fr" : "en"}#a=${encodeURIComponent(address)}`);
    error.textContent = french ? "Entrez une adresse comme votreboutique.com." : "Type an address like yourshop.com.";
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.focus();
  });
}
