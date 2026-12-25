/* Blisspoint Holidays: shared behaviour for every public page.
   Each block runs only if the page contains the element it needs. */
(() => {
  "use strict";

  const WHATSAPP = "917639968597";
  // Publishable key: safe in the browser because the database's row-level
  // security rules decide what it can read. Never put a secret key here.
  const SUPABASE_URL = "https://zqpqdlaeifktfdwajaou.supabase.co";
  const SUPABASE_KEY = "sb_publishable_jKd0t6fRhdHPgzYM_C2BQg_1Ij39Gph";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* Menu ------------------------------------------------------------- */
  const menuBtn = $(".menu-btn");
  const nav = $("#site-nav");
  if (menuBtn && nav) {
    const setOpen = open => {
      nav.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.textContent = open ? "Close" : "Menu";
    };
    menuBtn.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
    nav.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); menuBtn.focus(); }
    });
  }

  $$("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });

  /* WhatsApp forms ---------------------------------------------------- */
  // Opens WhatsApp with the message ready. The link stays on the page in
  // case the browser blocks the new window.
  function sendToWhatsApp(form, message) {
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener");
    const link = document.createElement("a");
    link.className = "link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open WhatsApp";
    $(".form-status", form).replaceChildren(
      "Your message is ready. Press Send in WhatsApp to reach us. If WhatsApp did not open: ", link);
  }

  const value = (form, name) => (form.elements[name]?.value || "").trim();

  const enquiry = $("#enquiry-form");
  enquiry?.addEventListener("submit", e => {
    e.preventDefault();
    const lines = [
      `Hi BLISSPOINT Holidays! I'm ${value(enquiry, "name")}.`,
      `I'd like to plan: ${value(enquiry, "place") || "A South India trip"}`,
      `Trip type: ${value(enquiry, "type")}`,
      `Group size: ${value(enquiry, "group")}`,
      value(enquiry, "dates") && `Travel dates: ${value(enquiry, "dates")}`,
      "Please share details."
    ];
    sendToWhatsApp(enquiry, lines.filter(Boolean).join("\n"));
  });

  const feedback = $("#feedback-form");
  feedback?.addEventListener("submit", e => {
    e.preventDefault();
    sendToWhatsApp(feedback, [
      "Hi BLISSPOINT Holidays! I'd like to share my trip feedback.", "",
      `Name: ${value(feedback, "name")}`,
      `Destination: ${value(feedback, "place") || "Not specified"}`,
      `Rating: ${value(feedback, "rating")}`,
      `Feedback: ${value(feedback, "text")}`
    ].join("\n"));
  });

  // Links such as <a href="#contact" data-place="Ooty"> fill in the form.
  document.addEventListener("click", e => {
    const link = e.target.closest("[data-place],[data-type]");
    if (!link || !enquiry) return;
    if (link.dataset.place) enquiry.elements.place.value = link.dataset.place;
    if (link.dataset.type) enquiry.elements.type.value = link.dataset.type;
  });

  // The same fill-in from another page: contact.html?place=Ooty&type=School+trip
  if (enquiry) {
    const params = new URLSearchParams(location.search);
    for (const name of ["place", "type"]) {
      const wanted = (params.get(name) || "").slice(0, 120);
      const field = enquiry.elements[name];
      const allowed = field.options ? [...field.options].some(o => o.value === wanted) : true;
      if (wanted && allowed) field.value = wanted;
    }
  }

  /* Destination directory: filter by state and search by name ---------- */
  const directory = $("[data-directory]");
  if (directory) {
    const search = $("#place-search");
    const buttons = $$("[data-state-filter]");
    const empty = $("[data-directory-empty]");
    let state = "";
    const update = () => {
      const words = search.value.trim().toLowerCase();
      let shown = 0;
      $$("[data-state]", directory).forEach(group => {
        let inGroup = 0;
        $$("li", group).forEach(row => {
          const match = (!state || group.dataset.state === state) && row.textContent.toLowerCase().includes(words);
          row.hidden = !match;
          if (match) inGroup++;
        });
        group.hidden = !inGroup;
        shown += inGroup;
      });
      empty.hidden = shown > 0;
    };
    buttons.forEach(button => button.addEventListener("click", () => {
      state = button.dataset.stateFilter;
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
      update();
    }));
    search.addEventListener("input", update);
    $("[data-directory-tools]").hidden = false;
  }

  /* Packages published from admin.html --------------------------------- */
  // Admin accepts free text for price, so handle both 6999 and "₹ 6,999 / person".
  function formatPrice(price) {
    const text = String(price ?? "").trim();
    if (!text) return "";
    if (/^\d+(\.\d+)?$/.test(text)) return "₹" + Number(text).toLocaleString("en-IN");
    return /₹|rs|inr/i.test(text) || !/^\d/.test(text) ? text : "₹" + text;
  }

  const key = text => String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

  function packageRow(pkg, root) {
    const link = document.createElement("a");
    link.href = `${root}package-details.html?slug=${encodeURIComponent(pkg.slug)}`;

    const shot = document.createElement("div");
    shot.className = "shot";
    if (/^https?:\/\//i.test(pkg.image_url || "")) {
      const img = new Image(280, 210);
      img.loading = "lazy";
      img.alt = "";
      img.onerror = () => img.remove();
      img.src = pkg.image_url;
      shot.append(img);
    }

    const text = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = pkg.title || pkg.destination || "Tour package";
    const facts = document.createElement("p");
    facts.className = "note";
    facts.textContent = [pkg.destination, pkg.duration].filter(Boolean).join(", ");
    text.append(title, facts);

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = formatPrice(pkg.price) || "Ask for price";

    link.append(shot, text, price);
    const item = document.createElement("li");
    item.append(link);
    return item;
  }

  // The packages written into the page always stay. Published packages are
  // added below them, so a database outage never empties the section.
  async function loadPackages(section) {
    const query = "select=id,title,slug,destination,duration,price,image_url&is_published=eq.true&order=created_at.desc";
    const response = await fetch(`${SUPABASE_URL}/rest/v1/packages?${query}`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined
    });
    if (!response.ok) throw new Error(`Packages request failed: ${response.status}`);

    const seen = new Set();
    $$("[data-package]").forEach(el => {
      seen.add(key(el.dataset.package));
      seen.add(key($("h3, .shot ~ a", el)?.textContent));
    });
    const rows = [];
    for (const pkg of await response.json()) {
      if (!pkg.slug || seen.has(key(pkg.slug)) || seen.has(key(pkg.title))) continue;
      seen.add(key(pkg.slug));
      rows.push(packageRow(pkg, section.dataset.root || ""));
    }
    if (!rows.length) return;
    $("ul", section).replaceChildren(...rows);
    section.hidden = false;
  }

  const published = $("[data-published-packages]");
  if (published) loadPackages(published).catch(error => console.warn(error.message));
})();
