/* Enquiry list (crm.html). Who can read or change enquiries is decided by
   the database rules in docs/crm-setup.sql, not by this file. */
(() => {
  "use strict";

  // Publishable key, safe in the browser. Never put a secret key here.
  const SUPABASE_URL = "https://zqpqdlaeifktfdwajaou.supabase.co";
  const SUPABASE_KEY = "sb_publishable_jKd0t6fRhdHPgzYM_C2BQg_1Ij39Gph";
  const PAGE_SIZE = 500;
  const FIELDS = ["name", "phone", "organisation", "trip_type", "destination", "group_size",
    "travel_date", "status", "source", "next_follow_up", "notes"];

  const $ = id => document.getElementById(id);
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const form = $("lead-form");
  const views = [...document.querySelectorAll("[data-view]")];

  let leads = [];
  let view = "open"; // the filter on the List page
  let month = new Date(); // any date in the month the calendar shows
  let picked = null; // the calendar day whose entries are listed, YYYY-MM-DD
  let editing = null; // the enquiry open in the editor, or null for a new one

  /* Small helpers ---------------------------------------------------- */
  const show = id => ["login", "blocked", "app"].forEach(x => { $(x).hidden = x !== id; });

  // The bar at the bottom. "undo" is an optional function that reverses the change.
  let toastTimer;
  function toast(text, { isError = false, undo = null } = {}) {
    clearTimeout(toastTimer);
    $("message").textContent = text;
    $("toast").hidden = !text;
    $("toast").classList.toggle("error", isError);
    $("undo").hidden = !undo;
    $("undo").onclick = undo;
    if (text && !isError) toastTimer = setTimeout(() => toast(""), 8000);
  }
  $("toast-close").addEventListener("click", () => toast(""));

  function say(id, text, isError = false) {
    $(id).textContent = text;
    $(id).hidden = !text;
    $(id).classList.toggle("error", isError);
  }

  // Dates are kept as YYYY-MM-DD in local time, so they compare as text.
  function day(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return iso(d);
  }

  function iso(d) {
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  }

  function toDate(value) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  // The year is left out when it is this year.
  function niceDate(value, options = { day: "numeric", month: "short" }) {
    const d = toDate(value);
    const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" };
    return d.toLocaleDateString("en-IN", { ...options, ...year });
  }

  // wa.me needs the country code. A plain 10-digit number is Indian.
  function whatsappNumber(phone) {
    const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
    return digits.length === 10 ? `91${digits}` : digits;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function explain(error) {
    if (!navigator.onLine || /fetch|network/i.test(error.message || "")) {
      return "Could not reach the database. Check your internet connection and try again.";
    }
    return error.message || "Something went wrong. Please try again.";
  }

  /* Sign in and access ----------------------------------------------- */
  function block(title, text) {
    $("blocked-title").textContent = title;
    $("blocked-text").textContent = text;
    show("blocked");
  }

  async function open() {
    const { data, error } = await db.rpc("is_crm_member");
    if (error) {
      if (error.code === "PGRST202") {
        block("Setup is not finished", "The database part of this page has not been run yet. See docs/CRM.md in the website repository.");
      } else {
        block("Could not open the enquiries", explain(error));
      }
      return;
    }
    if (!data) {
      block("No access yet", "This account is not on the enquiry team. Ask the person who manages the website to add it.");
      return;
    }
    show("app");
    await load();
  }

  $("login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const button = e.submitter || e.target.querySelector("button");
    say("login-message", "");
    button.disabled = true;
    const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    button.disabled = false;
    if (error) { say("login-message", explain(error), true); return; }
    $("password").value = "";
    await open();
  });

  document.querySelectorAll("[data-sign-out]").forEach(b => b.addEventListener("click", async () => {
    await db.auth.signOut({ scope: "local" }); // this device only
  }));

  db.auth.onAuthStateChange(event => {
    if (event !== "SIGNED_OUT") return;
    leads = [];
    toast("");
    ["list", "today-due", "today-trips", "board", "month", "day-list", "editor-contact"].forEach(id => $(id).replaceChildren());
    form.reset();
    $("send-list").replaceChildren();
    resetImport();
    ["editor", "send", "import"].forEach(id => { if ($(id).open) $(id).close(); });
    show("login");
  });

  $("retry").addEventListener("click", open);

  /* Enquiries -------------------------------------------------------- */
  async function load() {
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await db.from("crm_leads").select("*")
        .order("created_at", { ascending: false }).order("id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) { toast(explain(error), { isError: true }); return false; }
      rows.push(...data);
      if (data.length < PAGE_SIZE) break;
    }
    leads = rows;
    render();
    return true;
  }

  const STAGES = ["New", "Contacted", "Quote sent", "Confirmed", "Travelled", "Lost"];
  const CARDS_PER_STAGE = 40; // finished trips build up, so long columns are cut

  // Past customers count too: they may travel again next year.
  const isDue = l => l.status !== "Lost" && !!l.next_follow_up && l.next_follow_up <= day();
  const isNew = l => l.status === "New" && !l.messaged_on;

  const inView = {
    open: l => !["Travelled", "Lost"].includes(l.status),
    replied: l => l.status !== "Lost" && !!l.replied_on,
    waiting: l => l.status !== "Lost" && !!l.messaged_on && !l.replied_on,
    past: l => l.status === "Travelled",
    all: () => true,
  };

  const emptyText = {
    open: "No open enquiries. Add one when someone calls or messages.",
    replied: "Nobody is marked as replied. When someone answers on WhatsApp, press Replied beside their name.",
    waiting: "Nobody is waiting to reply.",
    past: "No past customers yet. Add colleges and companies you have already taken on a trip.",
    all: "No enquiries yet.",
  };

  // Earliest follow-up first; enquiries without one come last.
  const byFollowUp = (a, b) => (a.next_follow_up || "9999").localeCompare(b.next_follow_up || "9999");
  const byTravel = (a, b) => a.travel_date.localeCompare(b.travel_date);

  function matches(lead, query) {
    const text = [lead.name, lead.organisation, lead.phone, lead.destination, lead.trip_type, lead.notes].join(" ").toLowerCase();
    const digits = query.replace(/\D/g, "");
    return text.includes(query) || (digits.length > 3 && lead.phone.replace(/\D/g, "").includes(digits));
  }

  // Saves a small change to one enquiry. Returns an error text, or "".
  async function patch(lead, values) {
    const { data, error } = await db.from("crm_leads").update(values).eq("id", lead.id).select();
    if (error) return explain(error);
    if (!data.length) return "This enquiry was removed on another device.";
    Object.assign(lead, data[0]);
    return "";
  }

  // Saves a change made without opening the enquiry, and offers to undo it.
  async function change(lead, values, done) {
    const before = Object.fromEntries(Object.keys(values).map(k => [k, lead[k]]));
    const problem = await patch(lead, values);
    render();
    if (problem) { toast(problem, { isError: true }); return; }
    toast(done, { undo: async () => {
      const failed = await patch(lead, before);
      render();
      toast(failed || "Change undone.", { isError: !!failed });
    } });
  }

  function setReplied(lead, yes) {
    const values = { replied_on: yes ? day() : null };
    // Someone who answered should come up for follow-up today.
    if (yes && (!lead.next_follow_up || lead.next_follow_up > day())) values.next_follow_up = day();
    return change(lead, values, yes ? `${lead.name} replied. Added to today's follow-ups.` : `${lead.name} is back under No reply.`);
  }

  /* Pieces shared by the pages --------------------------------------- */
  function nameButton(lead) {
    const button = el("button", "name", lead.name);
    button.type = "button";
    button.addEventListener("click", () => openEditor(lead));
    return button;
  }

  const stageClass = status => `s-${status.toLowerCase().replace(" ", "-")}`;

  const tripText = l => [l.destination || "Destination not set", l.group_size && `${l.group_size} people`].filter(Boolean).join(", ");

  function followText(lead) {
    if (!lead.next_follow_up || lead.status === "Lost") return null;
    const today = day();
    const text = lead.next_follow_up === today ? "Follow up today"
      : `${lead.next_follow_up < today ? "Was due" : "Follow up"} ${niceDate(lead.next_follow_up)}`;
    return el("p", lead.next_follow_up <= today ? "late" : "soft", text);
  }

  function contactLinks(lead, onReplied) {
    const call = el("a", "", "Call");
    call.href = `tel:${lead.phone.replace(/[^\d+]/g, "")}`;
    call.setAttribute("aria-label", `Call ${lead.name}`);
    const chat = el("a", "", "WhatsApp");
    chat.href = `https://wa.me/${whatsappNumber(lead.phone)}`;
    chat.target = "_blank";
    chat.rel = "noopener noreferrer";
    chat.setAttribute("aria-label", `WhatsApp ${lead.name}`);
    const nodes = [call, chat];
    if (lead.messaged_on) {
      const replied = el("button", "", "Replied");
      replied.type = "button";
      replied.setAttribute("aria-pressed", String(!!lead.replied_on));
      replied.setAttribute("aria-label", `${lead.name} replied`);
      replied.addEventListener("click", async () => {
        await setReplied(lead, !lead.replied_on);
        onReplied?.();
      });
      nodes.push(replied);
    }
    return nodes;
  }

  function row(lead) {
    const item = el("li", "lead");
    const who = el("div");
    const heading = el("h3");
    heading.append(nameButton(lead));
    who.append(heading, el("p", "soft", [lead.organisation, lead.phone].filter(Boolean).join(", ")));
    const trip = el("div", "trip");
    trip.append(
      el("p", "", tripText(lead)),
      el("p", "soft", [lead.trip_type, lead.source && `from ${lead.source}`, lead.travel_date && `travels ${niceDate(lead.travel_date)}`].filter(Boolean).join(", ")),
    );
    const progress = el("div", "progress");
    progress.append(el("p", `stage ${stageClass(lead.status)}`, lead.status));
    const follow = followText(lead);
    if (follow) progress.append(follow);
    const contact = el("div", "contact");
    contact.append(...contactLinks(lead));
    item.append(who, trip, progress, contact);
    return item;
  }

  function agendaItem(lead, kind, label) {
    const item = el("li", kind);
    item.append(el("p", "when", label), nameButton(lead),
      el("p", "soft", [lead.organisation, tripText(lead)].filter(Boolean).join(", ")));
    return item;
  }

  function fill(id, nodes) {
    $(id).replaceChildren(...nodes);
    $(id).hidden = !nodes.length;
    $(`${id}-empty`).hidden = !!nodes.length;
  }

  /* Today ------------------------------------------------------------ */
  function renderToday() {
    $("today-title").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
    fill("today-due", leads.filter(isDue).sort(byFollowUp).map(row));

    const fresh = leads.filter(isNew).length;
    $("today-new").textContent = fresh
      ? `${fresh} ${fresh === 1 ? "lead has" : "leads have"} not been messaged. Press Send WhatsApp to write to ${fresh === 1 ? "them" : "them all"}.`
      : "Every new lead has been messaged.";

    fill("today-trips", leads.filter(l => l.status === "Confirmed" && l.travel_date >= day())
      .sort(byTravel).slice(0, 6).map(l => agendaItem(l, "trip", niceDate(l.travel_date, { weekday: "short", day: "numeric", month: "short" }))));
  }

  /* Pipeline --------------------------------------------------------- */
  const DRAG = "text/plain";

  // Lets a box accept a dragged enquiry.
  function dropTarget(box, onDrop) {
    box.addEventListener("dragover", e => { e.preventDefault(); box.classList.add("over"); });
    box.addEventListener("dragleave", e => { if (!box.contains(e.relatedTarget)) box.classList.remove("over"); });
    box.addEventListener("drop", e => {
      e.preventDefault();
      box.classList.remove("over");
      const lead = leads.find(l => l.id === e.dataTransfer.getData(DRAG));
      if (lead) onDrop(lead);
    });
  }

  function makeDraggable(node, lead) {
    node.draggable = true;
    node.addEventListener("dragstart", e => {
      e.dataTransfer.setData(DRAG, lead.id);
      e.dataTransfer.effectAllowed = "move";
      node.classList.add("dragging");
    });
    node.addEventListener("dragend", () => node.classList.remove("dragging"));
  }

  function card(lead) {
    const item = el("li", "card");
    makeDraggable(item, lead);
    item.append(nameButton(lead));
    if (lead.organisation) item.append(el("p", "", lead.organisation));
    item.append(el("p", "soft", tripText(lead)));
    const travels = lead.travel_date && el("p", "soft", `Travels ${niceDate(lead.travel_date)}`);
    if (travels) item.append(travels);
    const follow = followText(lead);
    if (follow) item.append(follow);
    if (lead.messaged_on && inView.open(lead)) item.append(el("p", lead.replied_on ? "answered" : "soft", lead.replied_on ? "Replied" : "No reply yet"));
    return item;
  }

  function renderPipeline() {
    const scrolled = $("board").scrollLeft;
    $("board").replaceChildren(...STAGES.map(status => {
      const here = leads.filter(l => l.status === status).sort(byFollowUp);
      const people = here.reduce((sum, l) => sum + (l.group_size || 0), 0);
      const column = el("section", `column ${stageClass(status)}`);
      const head = el("h2", "", `${status} `);
      head.append(el("span", "", String(here.length)));
      const cards = el("ul");
      cards.append(...here.slice(0, CARDS_PER_STAGE).map(card));
      column.append(head, el("p", "soft people", people ? `${people.toLocaleString("en-IN")} people` : "\u00a0"), cards);
      if (here.length > CARDS_PER_STAGE) column.append(el("p", "soft", `${here.length - CARDS_PER_STAGE} more under List`));
      dropTarget(column, lead => {
        if (lead.status !== status) change(lead, { status }, `${lead.name} moved to ${status}.`);
      });
      return column;
    }));
    $("board").scrollLeft = scrolled;
  }

  /* Calendar --------------------------------------------------------- */
  function entriesByDay() {
    const days = new Map();
    const add = (date, lead, kind) => {
      if (!date) return;
      if (!days.has(date)) days.set(date, []);
      days.get(date).push({ lead, kind });
    };
    for (const lead of leads) {
      if (lead.status === "Lost") continue;
      if ($("show-trip").checked) add(lead.travel_date, lead, "trip");
      if ($("show-follow").checked) add(lead.next_follow_up, lead, "follow");
    }
    return days;
  }

  function dayCell(date, entries) {
    const value = iso(date);
    const cell = el("li");
    cell.classList.toggle("outside", date.getMonth() !== month.getMonth());
    cell.classList.toggle("now", value === day());
    cell.classList.toggle("picked", value === picked);

    const count = kind => entries.filter(e => e.kind === kind).length;
    const number = el("button", "number", String(date.getDate()));
    number.type = "button";
    number.setAttribute("aria-pressed", String(value === picked));
    number.setAttribute("aria-label", [date.toLocaleDateString("en-IN", { day: "numeric", month: "long" }),
      count("trip") && `${count("trip")} trips`, count("follow") && `${count("follow")} follow-ups`].filter(Boolean).join(", "));
    const pick = () => { picked = value; renderCalendar(); $("month").querySelector(".picked .number")?.focus(); };
    number.addEventListener("click", pick);
    cell.append(number);

    // Phones show dots, and list the names below the month.
    const dots = el("span", "dots");
    dots.append(...entries.slice(0, 4).map(e => el("i", `dot ${e.kind}`)));
    cell.append(dots);

    for (const { lead, kind } of entries.length > 3 ? entries.slice(0, 2) : entries) {
      const chip = el("button", `chip ${kind}`, lead.name);
      chip.type = "button";
      chip.setAttribute("aria-label", `${kind === "trip" ? "Trip" : "Follow-up"}: ${lead.name}`);
      chip.addEventListener("click", () => openEditor(lead));
      if (kind === "follow") makeDraggable(chip, lead);
      cell.append(chip);
    }
    if (entries.length > 3) {
      const more = el("button", "more", `${entries.length - 2} more`);
      more.type = "button";
      more.addEventListener("click", pick);
      cell.append(more);
    }
    // Only follow-ups can be dragged. A travel date is agreed with the customer.
    dropTarget(cell, lead => {
      if (lead.next_follow_up !== value) change(lead, { next_follow_up: value }, `${lead.name}: follow up ${niceDate(value)}.`);
    });
    return cell;
  }

  function renderCalendar() {
    picked ??= day();
    $("cal-title").textContent = month.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const days = entriesByDay();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < Math.ceil((lead + length) / 7) * 7; i++) {
      const date = new Date(first.getFullYear(), first.getMonth(), 1 - lead + i);
      cells.push(dayCell(date, days.get(iso(date)) || []));
    }
    $("month").replaceChildren(...cells);

    $("day-title").textContent = niceDate(picked, { weekday: "long", day: "numeric", month: "long" });
    const entries = days.get(picked) || [];
    $("day-list").replaceChildren(...entries.map(e => agendaItem(e.lead, e.kind, e.kind === "trip" ? "Trip" : "Follow-up")));
    $("day-empty").hidden = !!entries.length;
  }

  function showMonth(date, pick) {
    month = date;
    picked = pick;
    renderCalendar();
  }
  const firstOf = step => new Date(month.getFullYear(), month.getMonth() + step, 1);
  $("cal-prev").addEventListener("click", () => showMonth(firstOf(-1), iso(firstOf(-1))));
  $("cal-next").addEventListener("click", () => showMonth(firstOf(1), iso(firstOf(1))));
  $("cal-today").addEventListener("click", () => showMonth(new Date(), day()));
  ["show-follow", "show-trip"].forEach(id => $(id).addEventListener("change", renderCalendar));

  /* List and search -------------------------------------------------- */
  function renderList(query) {
    for (const button of views) {
      button.setAttribute("aria-pressed", String(!query && button.dataset.view === view));
      button.querySelector("span").textContent = leads.filter(inView[button.dataset.view]).length;
    }
    $("list-title").textContent = query ? "Search results" : "Enquiries";
    const shown = leads.filter(l => (query ? matches(l, query) : inView[view](l))).sort(byFollowUp);
    $("list").replaceChildren(...shown.map(row));
    $("list").hidden = !shown.length;
    $("empty").hidden = !!shown.length;
    $("empty").textContent = query ? "Nothing matches that search." : emptyText[view];
  }

  views.forEach(b => b.addEventListener("click", () => {
    view = b.dataset.view;
    $("search").value = "";
    render();
  }));

  /* Pages ------------------------------------------------------------ */
  const pages = { today: renderToday, pipeline: renderPipeline, calendar: renderCalendar, list: renderList };

  function render() {
    // A search looks through everything, so it shows its results on any page.
    const query = $("search").value.trim().toLowerCase();
    const chosen = location.hash.slice(1);
    const page = query ? "list" : chosen in pages ? chosen : "today";
    for (const name of Object.keys(pages)) $(`page-${name}`).hidden = name !== page;
    document.querySelectorAll(".side nav a").forEach(a => {
      if (!query && a.hash === `#${page}`) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("due-count").textContent = leads.filter(isDue).length || "";
    pages[page](query);
  }

  $("search").addEventListener("input", render);
  window.addEventListener("hashchange", () => {
    $("search").value = "";
    render();
    window.scrollTo(0, 0);
  });

  /* Editor ----------------------------------------------------------- */
  function showContact() {
    $("editor-contact").replaceChildren(...(editing ? contactLinks(editing, () => {
      // Marking a reply can bring the follow-up forward; keep the form in step.
      form.elements.next_follow_up.value = editing.next_follow_up ?? "";
      showContact();
    }) : []));
  }

  function openEditor(lead) {
    editing = lead;
    form.reset();
    say("editor-message", "");
    toast("");
    $("editor-title").textContent = lead ? lead.name : "Add enquiry";
    $("editor-meta").textContent = lead ? [
      `Added ${niceDate(iso(new Date(lead.created_at)))}`,
      lead.messaged_on && `messaged ${niceDate(lead.messaged_on)}`,
      lead.replied_on && `replied ${niceDate(lead.replied_on)}`,
    ].filter(Boolean).join(", ") : "";
    $("delete").hidden = !lead;
    if (lead) {
      for (const f of FIELDS) form.elements[f].value = lead[f] ?? "";
      form.elements.offers_ok.checked = lead.offers_ok;
    } else {
      form.elements.next_follow_up.value = day(1);
    }
    showContact();
    $("editor").showModal();
    $("editor").scrollTop = 0;
  }

  $("add").addEventListener("click", () => openEditor(null));
  $("cancel").addEventListener("click", () => $("editor").close());
  form.querySelectorAll("[data-in]").forEach(b => b.addEventListener("click", () => {
    form.elements.next_follow_up.value = day(Number(b.dataset.in));
  }));

  function busy(on) {
    form.querySelectorAll("button").forEach(b => { b.disabled = on; });
  }

  // Closes the editor and shows the result, or explains why it did not work.
  async function finish({ data, error }, done) {
    busy(false);
    if (error) { say("editor-message", explain(error), true); return; }
    if (!data.length) {
      say("editor-message", "This enquiry was changed or removed on another device. Copy anything you need, close this, and open it again.", true);
      await load();
      return;
    }
    $("editor").close();
    if (await load()) toast(done);
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    say("editor-message", "");
    const values = {};
    for (const f of FIELDS) values[f] = form.elements[f].value.trim() || null;
    values.offers_ok = form.elements.offers_ok.checked;
    if (values.group_size) values.group_size = Number(values.group_size);
    busy(true);
    const table = db.from("crm_leads");
    // Matching updated_at stops one person from overwriting another's change.
    await finish(editing
      ? await table.update(values).eq("id", editing.id).eq("updated_at", editing.updated_at).select("id")
      : await table.insert(values).select("id"), `${values.name || "Enquiry"} saved.`);
  });

  $("delete").addEventListener("click", async () => {
    if (!window.confirm(`Delete the enquiry from ${editing.name}? This cannot be undone.`)) return;
    busy(true);
    await finish(await db.from("crm_leads").delete().eq("id", editing.id).eq("updated_at", editing.updated_at).select("id"), "Enquiry deleted.");
  });

  /* WhatsApp messages ------------------------------------------------ */
  // WhatsApp opens with the message filled in and a person presses Send.
  // Sending without a person needs Meta's WhatsApp Business Platform.
  const audiences = {
    leads: {
      includes: isNew,
      empty: "Every new lead has been messaged.",
      text: "Hi {name}, this is Blisspoint Holidays. Thank you for your travel enquiry. Where would you like to go, how many people are travelling, and on which dates? We will send you a plan and a quote here. Reply STOP if you do not want messages from us.",
    },
    offers: {
      includes: l => l.offers_ok && l.status !== "Lost",
      empty: "Nobody to send to yet. Open a customer and tick \"Agreed to receive offers\".",
      text: "",
    },
  };

  // The wording is remembered on this device. It holds no customer details.
  const textKey = () => `crm-message-${$("audience").value}`;

  function sendRow(lead) {
    const item = el("li");
    const who = el("div");
    const last = el("p", "soft", lead.messaged_on ? `Last messaged ${niceDate(lead.messaged_on)}` : "Not messaged yet");
    who.append(el("p", "status", [lead.name, lead.organisation].filter(Boolean).join(", ")), last);
    const button = el("button", "btn quiet", "Open chat");
    button.type = "button";
    button.setAttribute("aria-label", `Open chat with ${lead.name}`);
    button.addEventListener("click", async () => {
      const text = $("send-text").value.trim();
      if (!text) { say("send-message", "Write the message first.", true); $("send-text").focus(); return; }
      say("send-message", "");
      const message = text.replaceAll("{name}", () => lead.name);
      // Opened before any waiting, or phones would block the new window.
      window.open(`https://wa.me/${whatsappNumber(lead.phone)}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
      const values = { messaged_on: day(), replied_on: null };
      if (lead.status === "New") values.status = "Contacted";
      const problem = await patch(lead, values);
      if (problem) { say("send-message", problem, true); return; }
      last.textContent = `Last messaged ${niceDate(lead.messaged_on)}`;
      render();
    });
    item.append(who, button);
    return item;
  }

  function showAudience() {
    const audience = audiences[$("audience").value];
    const people = leads.filter(audience.includes);
    say("send-message", "");
    $("send-text").value = localStorage.getItem(textKey()) ?? audience.text;
    $("send-list").replaceChildren(...people.map(sendRow));
    $("send-empty").textContent = people.length ? "" : audience.empty;
    $("send-empty").hidden = !!people.length;
  }

  $("send-open").addEventListener("click", async () => {
    // Read the list again, so that someone who has just opted out is left out.
    if (!await load()) return;
    showAudience();
    $("send").showModal();
  });
  $("audience").addEventListener("change", showAudience);
  $("send-text").addEventListener("input", () => localStorage.setItem(textKey(), $("send-text").value));
  $("send-close").addEventListener("click", () => $("send").close());

  /* Paste in leads --------------------------------------------------- */
  // Indian mobile numbers, with or without +91 or 0 and one space or dash.
  const MOBILE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;
  const NAME_LABEL = /^\s*(?:(?:customer|caller|user|lead|contact)\s+)?name\s*[:=-]\s*/i;

  // Splits pasted text into one piece per lead. Justdial has no single
  // layout, so this tries labels, then blank lines, then one lead per number.
  function splitLeads(text) {
    const lines = text.split(/\r?\n/).filter(l => !(/name/i.test(l) && /phone|mobile|number/i.test(l) && !/\d/.test(l)));
    if (lines.some(l => NAME_LABEL.test(l))) {
      const parts = [];
      for (const line of lines) {
        if (NAME_LABEL.test(line) || !parts.length) parts.push([]);
        parts[parts.length - 1].push(line);
      }
      return parts.map(p => p.join("\n"));
    }
    const blocks = lines.join("\n").split(/\n\s*\n/).filter(b => b.trim());
    const numbers = b => b.match(new RegExp(MOBILE, "g"))?.length || 0;
    if (blocks.length > 1 && blocks.every(b => numbers(b) <= 1)) return blocks;
    const parts = [];
    let current = [];
    for (const line of lines) {
      current.push(line);
      if (MOBILE.test(line)) { parts.push(current.join("\n")); current = []; }
    }
    if (parts.length) parts[parts.length - 1] += `\n${current.join("\n")}`;
    return parts;
  }

  function readLead(part) {
    const phone = part.match(MOBILE)?.[0].trim();
    if (!phone) return null;
    const cells = part.replace(phone, "\n").split(/[\n\t,|;]+/).map(c => c.trim()).filter(Boolean);
    const labelled = cells.find(c => NAME_LABEL.test(c));
    const name = labelled ? labelled.replace(NAME_LABEL, "")
      : cells.find(c => /\p{L}{2}/u.test(c) && !/[@\d:]/.test(c)) || "";
    const notes = cells.filter(c => c !== labelled && c !== name && /[\p{L}\d]/u.test(c) && !/^(phone|mobile|contact|number|mob)[\s\w]*[:=-]*$/i.test(c)).join(", ");
    return { name: name.slice(0, 120), phone, notes: notes.slice(0, 4000) };
  }

  let found = []; // [{ use, name, phone, notes }] with use, name and phone as inputs

  function resetImport() {
    $("import-text").value = "";
    $("import-found").textContent = "";
    $("import-list").replaceChildren();
    $("import-save").disabled = true;
    say("import-message", "");
    found = [];
  }

  function importRow(lead, known) {
    const item = el("li");
    const field = (type, label, value) => {
      const input = el("input");
      input.type = type;
      input.setAttribute("aria-label", label);
      if (type === "checkbox") input.checked = value; else input.value = value;
      return input;
    };
    const use = field("checkbox", `Save ${lead.name || lead.phone}`, !known);
    const name = field("text", "Name", lead.name);
    name.maxLength = 120;
    name.placeholder = "Name";
    const phone = field("tel", "Phone", lead.phone);
    phone.maxLength = 30;
    const box = el("label", "check");
    box.append(use);
    item.append(box, name, phone);
    if (known) item.append(el("p", "late", "This number is already in the list."));
    if (lead.notes) item.append(el("p", "soft", lead.notes));
    found.push({ use, name, phone, notes: lead.notes });
    return item;
  }

  $("import-text").addEventListener("input", () => {
    const seen = new Set(leads.map(l => whatsappNumber(l.phone)));
    const parts = splitLeads($("import-text").value).filter(p => p.trim());
    const read = parts.map(readLead).filter(Boolean);
    found = [];
    say("import-message", "");
    $("import-list").replaceChildren(...read.map(lead => {
      const number = whatsappNumber(lead.phone);
      const known = seen.has(number);
      seen.add(number);
      return importRow(lead, known);
    }));
    const missed = parts.length - read.length;
    $("import-found").textContent = parts.length || $("import-text").value.trim()
      ? `${read.length} ${read.length === 1 ? "lead" : "leads"} found.${missed ? ` ${missed} left out because they have no mobile number.` : ""}` : "";
    $("import-save").disabled = !read.length;
  });

  $("import-open").addEventListener("click", () => { resetImport(); $("import").showModal(); });
  $("import-close").addEventListener("click", () => $("import").close());

  $("import-save").addEventListener("click", async () => {
    const chosen = found.filter(f => f.use.checked);
    if (!chosen.length) { say("import-message", "Tick at least one lead.", true); return; }
    const bad = chosen.find(f => !f.name.value.trim() || f.phone.value.trim().length < 5);
    if (bad) {
      say("import-message", "Each ticked lead needs a name and a phone number.", true);
      (bad.name.value.trim() ? bad.phone : bad.name).focus();
      return;
    }
    $("import-save").disabled = true;
    const { error } = await db.from("crm_leads").insert(chosen.map(f => ({
      name: f.name.value.trim(), phone: f.phone.value.trim(), notes: f.notes || null, source: "Justdial",
    })));
    $("import-save").disabled = false;
    if (error) { say("import-message", explain(error), true); return; }
    $("import").close();
    if (await load()) toast(`${chosen.length} ${chosen.length === 1 ? "lead" : "leads"} saved. Press Send WhatsApp to write to them.`);
  });

  /* Start ------------------------------------------------------------ */
  db.auth.getSession().then(({ data }) => (data.session ? open() : show("login")));
})();
