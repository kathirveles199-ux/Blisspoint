/* Blisspoint Holidays: shared behaviour for every public page.
   Each block runs only if the page contains the element it needs. */
(() => {
  "use strict";

  const WHATSAPP = "917639968597";
  // Publishable key: safe in the browser because the database's row-level
  // security rules decide what it can read. Never put a secret key here.
  const SUPABASE_URL = "https://zqpqdlaeifktfdwajaou.supabase.co";
  const SUPABASE_KEY = "sb_publishable_jKd0t6fRhdHPgzYM_C2BQg_1Ij39Gph";

  // Resolved now, because document.currentScript is empty once the page has loaded.
  const PLACES_URL = new URL("../data/places.json", document.currentScript.src);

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
    // The menu stays open while another page loads, and closes for links on this page.
    nav.addEventListener("click", e => { if (e.target.closest('a[href^="#"]')) setOpen(false); });
    addEventListener("pageshow", e => { if (e.persisted) setOpen(false); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); menuBtn.focus(); }
    });
  }

  /* Clicks and page openings ------------------------------------------ */
  // The effects themselves are in site.css. This marks what was pressed and where.
  const PRESSABLE = ".btn, .link, .nav a, .quick a, .states button, .trip-row, .place";
  const press = (el, x, y) => {
    const box = el.getBoundingClientRect();
    el.style.setProperty("--x", `${x ? x - box.left : box.width / 2}px`);
    el.style.setProperty("--y", `${y ? y - box.top : box.height / 2}px`);
    el.classList.remove("pressed");
    void el.offsetWidth; // restart the effect on a quick second press
    el.classList.add("pressed");
    clearTimeout(el.pressTimer);
    el.pressTimer = setTimeout(() => el.classList.remove("pressed"), 700);
  };
  document.addEventListener("click", e => {
    const el = e.target.closest(PRESSABLE);
    if (el) press(el, e.clientX, e.clientY);

    const link = e.target.closest("a[href]");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || link.target) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;

    // From a photo card to its own page, the photo grows into the new page.
    document.documentElement.classList.remove("from-photo");
    let from = "link";
    if (/\/(destinations|packages)\/[^/]+$/.test(url.pathname)) {
      const photo = $(".shot", link) || $(".shot", link.closest(".pack, .spot, th") || link);
      if (photo) { photo.style.viewTransitionName = "photo"; from = "photo"; }
    }
    try { sessionStorage.setItem("arrive", from); } catch {}
  });
  addEventListener("pageshow", e => {
    if (!e.persisted) return;
    $$(".shot").forEach(shot => { shot.style.viewTransitionName = ""; });
    try { sessionStorage.removeItem("arrive"); } catch {}
  });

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
      `I'd like to plan: ${value(enquiry, "place") || (value(enquiry, "type").startsWith("Industrial") ? "Not decided yet" : "A South India trip")}`,
      value(enquiry, "from") && `Starting from: ${value(enquiry, "from")}`,
      `Trip type: ${value(enquiry, "type")}`,
      value(enquiry, "college") && `College and department: ${value(enquiry, "college")}`,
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

  // Trip pages link to experiences?trip=Vagamon#feedback: open the form and name the trip.
  if (feedback && location.hash === "#feedback") {
    const box = feedback.closest("details");
    box.open = true;
    box.scrollIntoView();
    const trip = new URLSearchParams(location.search).get("trip");
    if (trip) feedback.elements.place.value = trip.slice(0, 100);
  }

  // Links such as <a href="#contact" data-place="Ooty"> fill in the form.
  document.addEventListener("click", e => {
    const link = e.target.closest("[data-place],[data-type]");
    if (!link || !enquiry) return;
    for (const name of ["place", "type"]) {
      if (!link.dataset[name]) continue;
      const field = enquiry.elements[name];
      field.value = link.dataset[name];
      field.classList.remove("filled");
      void field.offsetWidth;
      field.classList.add("filled"); // shows what the link filled in
    }
  });

  // The same fill-in from another page: contact?place=Ooty&type=School+trip&from=Madurai
  if (enquiry) {
    const params = new URLSearchParams(location.search);
    for (const name of ["place", "type", "from", "group", "dates"]) {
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

  /* Destination guides: mark the season we are in ---------------------- */
  const month = String(new Date().getMonth() + 1);
  const season = $$("[data-seasons] [data-months]").find(el => el.dataset.months.split(" ").includes(month));
  if (season) {
    const now = document.createElement("b");
    now.className = "now";
    now.textContent = "The season now";
    season.classList.add("is-now");
    season.prepend(now);
  }

  /* Packages published from admin.html --------------------------------- */
  // Admin accepts free text for price, so handle both 6999 and "₹ 6,999 / person".
  function formatPrice(price) {
    const text = String(price ?? "").trim();
    if (!text) return "";
    if (/^\d+(\.\d+)?$/.test(text)) return "₹" + Number(text).toLocaleString("en-IN");
    return /₹|rs|inr/i.test(text) || !/^\d/.test(text) ? text : "₹" + text;
  }

  // Packages with a hand-written page in packages/.
  const OWN_PAGE = new Set(["vagamon", "vagamon-varkala", "munnar-kochi-wonderla"]);

  const key = text => String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

  function packageRow(pkg, root) {
    const link = document.createElement("a");
    link.href = OWN_PAGE.has(pkg.slug)
      ? `${root}packages/${pkg.slug}`
      : `${root}package-details?slug=${encodeURIComponent(pkg.slug)}`;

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

  /* Trip search: packages?from=Madurai&to=Munnar&date=2027-03-12&group=12+to+25 */
  const tripSearch = $(".trip-search");
  if (tripSearch) {
    const now = new Date();
    const pad = number => String(number).padStart(2, "0");
    tripSearch.elements.date.min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  let placesRequest;
  const loadPlaces = () => placesRequest ||= fetch(PLACES_URL)
    .then(response => {
      if (!response.ok) throw new Error(`Places request failed: ${response.status}`);
      return response.json();
    })
    .catch(error => { placesRequest = null; throw error; });

  // "From" takes any town. The larger ones are offered while typing.
  $$('input[name="from"]').forEach(input => input.addEventListener("focus", () => {
    loadPlaces().then(places => {
      if (!$("#towns")) {
        const list = document.createElement("datalist");
        list.id = "towns";
        const names = [...places.towns.map(town => town[0]), ...Object.keys(places.otherNames)];
        list.append(...names.sort().map(name => new Option(name, name)));
        document.body.append(list);
      }
      input.setAttribute("list", "towns");
    }).catch(error => console.warn(error.message));
  }, { once: true }));

  // Town names have many English spellings: Virudhunagar and Virudunagar,
  // Aruppukottai and Aruppukkottai. This makes them the same.
  const sound = text => key(text).replace(/h/g, "").replace(/ee/g, "i").replace(/oo/g, "u").replace(/(.)\1+/g, "$1");

  function findTown(places, text) {
    const towns = [...places.towns, ...places.smaller];
    const names = [text, text.split(",")[0]];
    for (const spell of [key, sound]) {
      for (const name of names) {
        const wanted = spell(name);
        if (!wanted) continue;
        const other = Object.keys(places.otherNames).find(o => spell(o) === wanted);
        const town = towns.find(([n]) => spell(n) === wanted) || (other && towns.find(([n]) => n === places.otherNames[other]));
        if (town) return { name: town[0], at: town.slice(2) };
      }
    }
  }

  // Straight-line distance in km between two [latitude, longitude] points.
  function distance([lat1, lon1], [lat2, lon2]) {
    const rad = Math.PI / 180;
    const h = Math.sin((lat2 - lat1) * rad / 2) ** 2
      + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  // Practical places to start from: Madurai or Coimbatore when they are not
  // too far off the way, then larger cities near the customer.
  function startingPlaces(places, home, place) {
    const to = places.destinations[place];
    const HERE = 12;
    const direct = to ? distance(home, to) : 0;
    const measure = base => name => {
      const at = places.towns.find(town => town[0] === name).slice(2);
      const near = distance(home, at);
      return { name, base, near, onward: to ? distance(at, to) : Infinity, detour: to ? near + distance(at, to) - direct : 0 };
    };
    const byEffort = (a, b) => a.near + a.detour - b.near - b.detour;
    const bases = places.bases.map(measure(true)).sort(byEffort);
    const cities = places.cities.map(measure(false)).sort(byEffort);
    const atHome = [...bases, ...cities].find(start => start.near < HERE);
    const useful = start => start.near >= HERE && start.onward > 25;
    return {
      atHome,
      arrived: to && direct < 20,
      starts: atHome?.base ? [] : [
        ...bases.filter(start => useful(start) && (to ? start.detour <= Math.max(100, direct * 0.4) : start.near <= 300)),
        ...(atHome || !to ? [] : cities.filter(start => useful(start) && start.near <= 120 && start.detour <= start.near * 0.6 + 10))
      ].slice(0, 3)
    };
  }

  // Fills "Where to start" on the results page.
  async function showStarts(results, from, place, enquire) {
    const part = name => $(`[data-trip="${name}"]`, results);
    const places = await loadPlaces();
    const town = findTown(places, from);
    let text;
    let starts = [];
    if (!town) {
      text = `We could not find ${from} on our map, but you can still ask about this trip. We operate from Madurai and Coimbatore, and the pick-up point can be customised to suit your group.`;
      starts = places.bases.map(name => ({ name, base: true }));
    } else {
      const found = startingPlaces(places, town.at, place);
      starts = found.starts;
      if (found.arrived) {
        text = `You are already close to ${place}. The pick-up point can be customised, so tell us where to meet your group.`;
        starts = [];
      } else if (found.atHome?.base) {
        text = `We operate from ${found.atHome.name}, so your trip can start there. The pick-up point can be customised to suit your group.`;
      } else if (starts.length) {
        text = `Your pick-up point can be customised. Choose a practical place below, or ask for pick-up in ${from} or anywhere that suits your group.`;
      } else {
        text = `Your pick-up point can be customised. Ask for pick-up in ${from} or anywhere that suits your group.`;
      }
    }
    part("starts-text").textContent = text;
    part("starts-note").hidden = !starts.some(start => start.near);
    $("ul", part("starts")).replaceChildren(...starts.map(start => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.className = "link";
      link.textContent = `Start from ${start.name}`;
      link.href = enquire(`${start.name}, coming from ${from}`);
      const about = document.createElement("span");
      about.textContent = [
        start.near && `About ${Math.round(start.near / 5) * 5} km from ${from}.`,
        start.base ? "We operate from here." : "Ask us for pick-up here."
      ].filter(Boolean).join(" ");
      item.append(link, about);
      return item;
    }));
    part("starts").hidden = false;
  }

  // Shows the itineraries that go to the chosen place, and passes the
  // choice on to the enquiry form.
  function showTrip(results, published = []) {
    const params = new URLSearchParams(location.search);
    const fields = tripSearch.elements;
    for (const name of ["from", "to", "date", "group"]) {
      const wanted = params.get(name) || "";
      const known = fields[name].options ? [...fields[name].options].some(o => o.value === wanted) : true;
      if (wanted && known) fields[name].value = wanted;
    }
    const typed = fields.from.value.trim().slice(0, 60);
    const from = typed === typed.toLowerCase() ? typed.replace(/(^|\s)\S/g, letter => letter.toUpperCase()) : typed;
    if (!params.get("to") || !fields.to.value || !from) return;

    const undecided = fields.to.value === "Not decided yet";
    const place = undecided ? "" : fields.to.value;
    const group = fields.group.selectedIndex ? fields.group.value : "";
    const date = fields.date.value && new Date(`${fields.date.value}T00:00`)
      .toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const part = name => $(`[data-trip="${name}"]`, results);

    const written = $$("th[data-package]")
      .filter(el => undecided || el.dataset.covers.split(", ").includes(place))
      .map(el => {
        const { package: slug, covers, length } = el.dataset;
        const row = packageRow({ slug, title: $("a", el).textContent, destination: covers, duration: length }, "");
        $(".shot", row).append($("img", el).cloneNode());
        $(".price", row).dataset.priceFor = slug;
        return row;
      });
    const shown = new Set($$("th[data-package]").flatMap(el => [key(el.dataset.package), key($("a", el).textContent)]));
    const others = published
      .filter(pkg => pkg.slug && !shown.has(key(pkg.slug)) && !shown.has(key(pkg.title)))
      .filter(pkg => undecided || `${pkg.title} ${pkg.destination}`.toLowerCase().includes(place.toLowerCase()))
      .map(pkg => packageRow(pkg, ""));
    const rows = [...written, ...others];

    const promoteToH1 = (el, className) => {
      if (!el || el.tagName === "H1") return el;
      const h1 = document.createElement("h1");
      for (const attr of el.attributes) h1.setAttribute(attr.name, attr.value);
      if (className) h1.classList.add(className);
      h1.append(...el.childNodes);
      el.replaceWith(h1);
      return h1;
    };
    const demoteToH2 = el => {
      if (!el || el.tagName === "H2") return el;
      const h2 = document.createElement("h2");
      for (const attr of el.attributes) h2.setAttribute(attr.name, attr.value);
      h2.append(...el.childNodes);
      el.replaceWith(h2);
      return h2;
    };
    demoteToH2($(".page-title"));
    const tripTitle = promoteToH1(part("title"), "trip-results-title");
    tripTitle.textContent = undecided ? `Trips from ${from}` : `${from} to ${place}`;
    part("facts").textContent = [date, group && `${group} people`].filter(Boolean).join(", ");
    part("facts").hidden = !part("facts").textContent;
    part("text").textContent = !rows.length
      ? `We plan ${place} trips around your group. Send us your details and we will work out the starting place, route, stay and price with you.`
      : `You can change ${rows.length === 1 ? "this itinerary" : "these itineraries"} to suit your group. We confirm the starting place, timings and final price with you.`;
    const form = part("enquire").getAttribute("href").split("?")[0];
    const enquire = start => {
      const enquiryParams = new URLSearchParams({ from: start });
      if (place) enquiryParams.set("place", place);
      if (group) enquiryParams.set("group", group);
      if (date) enquiryParams.set("dates", date);
      return `${form}?${enquiryParams}`;
    };
    part("enquire").href = enquire(from);
    showStarts(results, from, place, enquire).catch(error => console.warn(error.message));
    const guide = fields.to.selectedOptions[0].dataset.guide;
    part("guide").hidden = !guide;
    if (guide) {
      part("guide").href = guide;
      part("guide").textContent = `Read about ${place}`;
    }
    $(".new-packs ul", results).replaceChildren(...rows);
    $(".new-packs", results).hidden = !rows.length;
    results.hidden = false;
  }

  const tripResults = $("[data-trip-results]");
  if (tripResults) showTrip(tripResults);

  async function fetchPackages(filter = "", columns = "") {
    const query = `select=id,title,slug,destination,duration,price,image_url,brochure_url${columns}&is_published=eq.true${filter}&order=created_at.desc`;
    const response = await fetch(`${SUPABASE_URL}/rest/v1/packages?${query}`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined
    });
    if (!response.ok) throw new Error(`Packages request failed: ${response.status}`);
    return response.json();
  }

  // The packages written into the page always stay. Published packages are
  // added below them, so a database outage never empties the section.
  function listPackages(section, packages) {
    // A destination page lists only the packages that go there.
    const about = (section.dataset.about || "").toLowerCase();
    if (about) packages = packages.filter(pkg => `${pkg.title} ${pkg.destination}`.toLowerCase().includes(about));
    const seen = new Set();
    $$("[data-package]").forEach(el => {
      seen.add(key(el.dataset.package));
      seen.add(key($("h3, .shot ~ a", el)?.textContent));
    });
    const rows = [];
    for (const pkg of packages) {
      if (!pkg.slug || seen.has(key(pkg.slug)) || seen.has(key(pkg.title))) continue;
      seen.add(key(pkg.slug));
      rows.push(packageRow(pkg, section.dataset.root || ""));
    }
    if (!rows.length) return;
    $("ul", section).replaceChildren(...rows);
    section.hidden = false;
  }

  function brochureLink(url) {
    const link = document.createElement("a");
    link.className = "link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open the brochure (PDF)";
    return link;
  }

  // A price or brochure saved in admin appears on the matching package page.
  function fillPackageDetails(packages) {
    for (const pkg of packages) {
      const price = formatPrice(pkg.price);
      if (price) $$(`[data-price-for="${CSS.escape(pkg.slug || "")}"]`).forEach(el => { el.textContent = price; });
      if (/^https?:\/\//i.test(pkg.brochure_url || "")) {
        $$(`[data-brochure-for="${CSS.escape(pkg.slug || "")}"]`).forEach(el => { el.replaceChildren(brochureLink(pkg.brochure_url)); el.hidden = false; });
      }
    }
  }

  const published = $("[data-published-packages]");
  if (published || $("[data-price-for]")) {
    fetchPackages().then(packages => {
      if (tripResults) showTrip(tripResults, packages);
      fillPackageDetails(packages);
      if (published) listPackages(published, packages);
    }).catch(error => console.warn(error.message));
  }

  /* One published package: package-details?slug=... --------------- */
  // Admin saves the itinerary as text, a list or an object.
  function itineraryText(itinerary) {
    if (!itinerary) return "";
    if (typeof itinerary !== "object") return String(itinerary);
    const line = ([name, detail]) => `${name}: ${typeof detail === "object" ? JSON.stringify(detail) : detail}`;
    if (Array.isArray(itinerary)) {
      return itinerary.map(item => item && typeof item === "object" ? Object.entries(item).map(line).join("\n") : String(item)).join("\n\n");
    }
    return Object.entries(itinerary).map(line).join("\n\n");
  }

  function showPackage(view, pkg) {
    const part = name => $(`[data-view="${name}"]`, view);
    const title = pkg.title || pkg.destination || "Tour package";
    document.title = `${title} | Blisspoint Holidays`;
    part("title").textContent = title;

    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = OWN_PAGE.has(pkg.slug)
      ? `https://blisspointholidays.co.in/packages/${pkg.slug}`
      : `https://blisspointholidays.co.in/package-details?slug=${encodeURIComponent(pkg.slug)}`;
    document.head.append(canonical);

    if (pkg.description) {
      part("description").textContent = pkg.description;
      part("description").hidden = false;
    }
    if (/^https?:\/\//i.test(pkg.image_url || "")) {
      const image = $("img", part("image"));
      image.onerror = () => { part("image").hidden = true; };
      image.alt = `${title} itinerary brochure`;
      image.src = pkg.image_url;
      part("image").hidden = false;
    }
    const itinerary = itineraryText(pkg.itinerary);
    part("itinerary").textContent = itinerary;
    part("itinerary-section").hidden = !itinerary;
    part("no-itinerary").hidden = Boolean(itinerary);

    const facts = [["Destination", pkg.destination], ["Length", pkg.duration], ["Price", formatPrice(pkg.price) || "Ask for your dates"]];
    part("facts").replaceChildren(...facts.filter(([, fact]) => fact).map(([name, fact]) => {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = name;
      detail.textContent = fact;
      row.append(term, detail);
      return row;
    }));

    const message = `Hi BLISSPOINT Holidays! I'm interested in the ${title} package. Please share more details.`;
    part("whatsapp").href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;
    part("contact").href = `contact?place=${encodeURIComponent(title)}`;
    if (/^https?:\/\//i.test(pkg.brochure_url || "")) {
      part("brochure").replaceChildren(brochureLink(pkg.brochure_url));
      part("brochure").hidden = false;
    }
  }

  // Trip clips: nothing downloads until someone presses play.
  document.querySelectorAll("[data-play]").forEach(button => {
    const video = button.previousElementSibling;
    video.controls = false;
    button.hidden = false;
    button.addEventListener("click", () => {
      button.hidden = true;
      video.controls = true;
      video.focus();
      video.play().catch(error => console.warn(error.message));
    });
  });

  const packageView = $("[data-package-view]");
  if (packageView) {
    const status = $("[data-package-status]");
    const say = (title, text, gone = false) => {
      if (gone) { // keep empty package addresses out of search results
        const robots = document.createElement("meta");
        robots.name = "robots";
        robots.content = "noindex";
        document.head.append(robots);
      }
      $("[data-status-title]", status).textContent = title;
      $("[data-status-text]", status).textContent = text;
    };
    const slug = new URLSearchParams(location.search).get("slug");
    if (!slug) {
      say("No package was selected", "Choose one from the packages page.", true);
    } else {
      fetchPackages(`&slug=eq.${encodeURIComponent(slug)}`, ",description,itinerary").then(async ([pkg]) => {
        if (!pkg) {
          say("This package is not available", "It may have been changed or taken down. Our current packages are one tap away.", true);
          return;
        }
        showPackage(packageView, pkg);
        status.hidden = true;
        packageView.hidden = false;
        const others = (await fetchPackages()).filter(other => other.slug && other.slug !== pkg.slug).slice(0, 3);
        const related = $('[data-view="related"]', packageView);
        $("ul", related).replaceChildren(...others.map(other => packageRow(other, "")));
        related.hidden = !others.length;
      }).catch(error => {
        console.warn(error.message);
        if (!status.hidden) say("We could not load this package", "Please try again, or message us on WhatsApp for the details.");
      });
    }
  }
})();
