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
  let view = "due";
  let editing = null; // the enquiry open in the editor, or null for a new one

  /* Small helpers ---------------------------------------------------- */
  const show = id => ["login", "blocked", "app"].forEach(x => { $(x).hidden = x !== id; });

  function say(id, text, isError = false) {
    $(id).textContent = text;
    $(id).hidden = !text;
    $(id).classList.toggle("error", isError);
  }

  // Dates are kept as YYYY-MM-DD in local time, so they compare as text.
  function day(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  }

  function niceDate(value) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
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
    $("list").replaceChildren();
    form.reset();
    $("send-list").replaceChildren();
    resetImport();
    ["editor", "send", "import"].forEach(id => { if ($(id).open) $(id).close(); });
    show("login");
  });

  $("retry").addEventListener("click", open);

  /* List ------------------------------------------------------------- */
  async function load() {
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await db.from("crm_leads").select("*")
        .order("created_at", { ascending: false }).order("id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) { say("message", explain(error), true); return false; }
      rows.push(...data);
      if (data.length < PAGE_SIZE) break;
    }
    leads = rows;
    render();
    return true;
  }

  const inView = {
    // Past customers count too: they may travel again next year.
    due: l => l.status !== "Lost" && !!l.next_follow_up && l.next_follow_up <= day(),
    replied: l => l.status !== "Lost" && !!l.replied_on,
    waiting: l => l.status !== "Lost" && !!l.messaged_on && !l.replied_on,
    open: l => !["Travelled", "Lost"].includes(l.status),
    past: l => l.status === "Travelled",
    all: () => true,
  };

  const emptyText = {
    due: "No follow-ups due today.",
    replied: "Nobody is marked as replied. When someone answers on WhatsApp, press Replied beside their name.",
    waiting: "Nobody is waiting to reply.",
    open: "No open enquiries. Add one when someone calls or messages.",
    past: "No past customers yet. Add colleges and companies you have already taken on a trip.",
    all: "No enquiries yet.",
  };

  function matches(lead, query) {
    if (!query) return true;
    const text = [lead.name, lead.organisation, lead.phone, lead.destination, lead.trip_type, lead.notes].join(" ").toLowerCase();
    const digits = query.replace(/\D/g, "");
    return text.includes(query) || (digits.length > 3 && lead.phone.replace(/\D/g, "").includes(digits));
  }

  function row(lead) {
    const item = el("li", "lead");

    const who = el("div");
    const heading = el("h3");
    const edit = el("button", "", lead.name);
    edit.type = "button";
    edit.addEventListener("click", () => openEditor(lead));
    heading.append(edit);
    who.append(heading, el("p", "soft", [lead.organisation, lead.phone].filter(Boolean).join(", ")));

    const trip = el("div", "trip");
    trip.append(
      el("p", "", [lead.destination || "Destination not set", lead.group_size && `${lead.group_size} people`].filter(Boolean).join(", ")),
      el("p", "soft", [lead.trip_type, lead.source && `from ${lead.source}`, lead.travel_date && `travels ${niceDate(lead.travel_date)}`].filter(Boolean).join(", ")),
    );

    const progress = el("div", "progress");
    progress.append(el("p", "status", lead.status));
    if (lead.next_follow_up && lead.status !== "Lost") {
      const today = day();
      const late = lead.next_follow_up < today;
      const text = lead.next_follow_up === today ? "Follow up today" : `${late ? "Was due" : "Follow up"} ${niceDate(lead.next_follow_up)}`;
      progress.append(el("p", lead.next_follow_up <= today ? "late" : "soft", text));
    }

    const contact = el("div", "contact");
    const call = el("a", "", "Call");
    call.href = `tel:${lead.phone.replace(/[^\d+]/g, "")}`;
    call.setAttribute("aria-label", `Call ${lead.name}`);
    const chat = el("a", "", "WhatsApp");
    chat.href = `https://wa.me/${whatsappNumber(lead.phone)}`;
    chat.target = "_blank";
    chat.rel = "noopener noreferrer";
    chat.setAttribute("aria-label", `WhatsApp ${lead.name}`);
    contact.append(call, chat);
    if (lead.messaged_on) {
      const replied = el("button", "", "Replied");
      replied.type = "button";
      replied.setAttribute("aria-pressed", String(!!lead.replied_on));
      replied.setAttribute("aria-label", `${lead.name} replied`);
      replied.addEventListener("click", () => setReplied(lead, !lead.replied_on));
      contact.append(replied);
    }

    item.append(who, trip, progress, contact);
    return item;
  }

  // Saves a small change to one enquiry. Returns an error text, or "".
  async function patch(lead, values) {
    const { data, error } = await db.from("crm_leads").update(values).eq("id", lead.id).select();
    if (error) return explain(error);
    if (!data.length) return "This enquiry was removed on another device.";
    Object.assign(lead, data[0]);
    return "";
  }

  async function setReplied(lead, yes) {
    const values = { replied_on: yes ? day() : null };
    // Someone who answered should come up for follow-up today.
    if (yes && (!lead.next_follow_up || lead.next_follow_up > day())) values.next_follow_up = day();
    const problem = await patch(lead, values);
    render();
    say("message", problem || (yes ? `${lead.name} replied. Added to today's follow-ups.` : `${lead.name} is back under No reply.`), !!problem);
  }

  function render() {
    for (const button of views) {
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
      button.querySelector("span").textContent = leads.filter(inView[button.dataset.view]).length;
    }
    const query = $("search").value.trim().toLowerCase();
    // A search looks through everything, so nobody is missed in another view.
    const shown = leads.filter(l => (query ? matches(l, query) : inView[view](l)));
    // Earliest follow-up first; enquiries without one come last, newest first.
    shown.sort((a, b) => (a.next_follow_up || "9999").localeCompare(b.next_follow_up || "9999"));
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
  $("search").addEventListener("input", render);

  /* Editor ----------------------------------------------------------- */
  function openEditor(lead) {
    editing = lead;
    form.reset();
    say("editor-message", "");
    say("message", "");
    $("editor-title").textContent = lead ? "Edit enquiry" : "Add enquiry";
    $("delete").hidden = !lead;
    if (lead) {
      for (const f of FIELDS) form.elements[f].value = lead[f] ?? "";
      form.elements.offers_ok.checked = lead.offers_ok;
    } else {
      form.elements.next_follow_up.value = day(1);
    }
    $("editor").showModal();
  }

  $("add").addEventListener("click", () => openEditor(null));
  $("cancel").addEventListener("click", () => $("editor").close());

  function busy(on) {
    form.querySelectorAll("button").forEach(b => { b.disabled = on; });
  }

  // Closes the editor and shows the result, or explains why it did not work.
  async function finish({ data, error }, done) {
    busy(false);
    if (error) { say("editor-message", explain(error), true); return; }
    if (!data.length) {
      say("editor-message", "This enquiry was changed or removed on another device. Copy anything you need, cancel, and open it again.", true);
      await load();
      return;
    }
    $("editor").close();
    if (await load()) say("message", done);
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
      includes: l => l.status === "New" && !l.messaged_on,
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
    view = "open";
    if (await load()) say("message", `${chosen.length} ${chosen.length === 1 ? "lead" : "leads"} saved. Press "Send WhatsApp messages" to write to them.`);
  });

  /* Start ------------------------------------------------------------ */
  db.auth.getSession().then(({ data }) => (data.session ? open() : show("login")));
})();
