(() => {
  "use strict";

  // Safe to use in a browser only when Supabase RLS is correctly configured.
  const SUPABASE_URL = "https://zqpqdlaeifktfdwajaou.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_jKd0t6fRhdHPgzYM_C2BQg_1Ij39Gph";
  const TABLE = "packages";
  const STORAGE_BUCKET = "package-images";
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const MAX_PDF_BYTES = 15 * 1024 * 1024;

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const $ = id => document.getElementById(id);
  let packages = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function showNotice(message, error = false, login = false) {
    const box = $(login ? "loginNotice" : "notice");
    box.textContent = message;
    box.className = "notice " + (error ? "error" : "ok");
    box.style.display = "block";
  }

  function hideNotice(login = false) {
    $(login ? "loginNotice" : "notice").style.display = "none";
  }

  function slugify(s) {
    return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function isSafeUrl(url) {
    if (!url) return true;
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function setSignedIn(on) {
    $("login").style.display = on ? "none" : "block";
    $("app").style.display = on ? "block" : "none";
  }

  async function loadPackages() {
    $("packageList").replaceChildren(el("p", "muted", "Loading packages…"));
    const { data, error } = await client.from(TABLE).select("*").order("created_at", { ascending: false });
    if (error) {
      showNotice(error.message, true);
      $("packageList").replaceChildren();
      return;
    }
    packages = data || [];
    render();
  }

  function makeRow(p) {
    const article = el("article", "item");
    const info = el("div");
    info.append(
      el("h3", "", p.title || "Untitled"),
      el("p", "", `${p.destination || "No destination"} · ${p.duration || "Duration not set"} · ${p.price || "Price not set"}`),
      el("span", p.is_published ? "tag" : "tag draft", p.is_published ? "Published" : "Draft")
    );

    const actions = el("div", "actions");
    const editBtn = el("button", "secondary", "Edit");
    editBtn.type = "button";
    editBtn.addEventListener("click", () => editPackage(p.id));

    const toggleBtn = el("button", "secondary", p.is_published ? "Unpublish" : "Publish");
    toggleBtn.type = "button";
    toggleBtn.addEventListener("click", () => togglePublish(p.id));

    const deleteBtn = el("button", "danger", "Delete");
    deleteBtn.type = "button";
    deleteBtn.addEventListener("click", () => deletePackage(p.id));

    actions.append(editBtn, toggleBtn, deleteBtn);
    article.append(info, actions);
    return article;
  }

  function render() {
    const published = packages.filter(p => Boolean(p.is_published)).length;
    $("totalCount").textContent = packages.length;
    $("publishedCount").textContent = published;
    $("draftCount").textContent = packages.length - published;

    const q = $("search").value.toLowerCase().trim();
    const f = $("filter").value;
    const rows = packages.filter(p =>
      (f === "all" || (f === "published" && p.is_published) || (f === "draft" && !p.is_published)) &&
      [p.title, p.destination, p.description].some(v => String(v || "").toLowerCase().includes(q))
    );

    if (!rows.length) {
      $("packageList").replaceChildren(el("p", "muted", "No packages match."));
      return;
    }
    $("packageList").replaceChildren(...rows.map(makeRow));
  }

  function resetForm() {
    $("packageForm").reset();
    $("packageId").value = "";
    $("formTitle").textContent = "Add a package";
    $("saveBtn").textContent = "Save package";
  }

  async function uploadAsset(kind) {
    hideNotice();
    const isImage = kind === "image";
    const fileInput = $(isImage ? "imageFile" : "brochureFile");
    const target = $(isImage ? "image_url" : "brochure_url");
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      showNotice("Choose a " + (isImage ? "image" : "PDF brochure") + " first.", true);
      return;
    }
    if (isImage && !file.type.startsWith("image/")) {
      showNotice("Please choose an image file.", true);
      return;
    }
    if (!isImage && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      showNotice("Please choose a PDF brochure.", true);
      return;
    }
    const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_PDF_BYTES;
    if (file.size > maxBytes) {
      showNotice(`${isImage ? "Image" : "PDF brochure"} is too large (max ${Math.round(maxBytes / (1024 * 1024))} MB).`, true);
      return;
    }

    const button = $(isImage ? "uploadImageBtn" : "uploadBrochureBtn");
    button.disabled = true;
    const cleanName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
    const objectPath = `packages/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${cleanName}`;
    const { data, error } = await client.storage.from(STORAGE_BUCKET).upload(objectPath, file, {
      upsert: false,
      contentType: file.type || undefined
    });
    button.disabled = false;
    if (error) {
      showNotice(error.message, true);
      return;
    }
    const { data: publicData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
    if (!publicData || !publicData.publicUrl) {
      showNotice("Upload completed, but a public URL could not be created. Check the bucket's public access settings.", true);
      return;
    }
    target.value = publicData.publicUrl;
    showNotice((isImage ? "Image" : "Brochure") + " uploaded. Save the package to store its URL.");
  }

  function editPackage(id) {
    const p = packages.find(x => String(x.id) === String(id));
    if (!p) return;
    $("packageId").value = p.id;
    ["title", "slug", "destination", "duration", "price", "image_url", "brochure_url", "description", "itinerary"]
      .forEach(k => { $(k).value = p[k] ?? ""; });
    $("formTitle").textContent = "Edit package";
    $("saveBtn").textContent = "Update package";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function savePackage(e) {
    e.preventDefault();
    hideNotice();
    const id = $("packageId").value;
    const title = $("title").value.trim();
    const imageUrl = $("image_url").value.trim();
    const brochureUrl = $("brochure_url").value.trim();
    if (!isSafeUrl(imageUrl) || !isSafeUrl(brochureUrl)) {
      showNotice("Image and brochure URLs must start with http:// or https://.", true);
      return;
    }
    const payload = {
      title,
      slug: $("slug").value.trim() || slugify(title),
      destination: $("destination").value.trim(),
      duration: $("duration").value.trim(),
      price: $("price").value.trim(),
      image_url: imageUrl,
      brochure_url: brochureUrl,
      description: $("description").value.trim(),
      itinerary: $("itinerary").value.trim()
    };
    if (!id) payload.is_published = false;
    $("saveBtn").disabled = true;
    const result = id
      ? await client.from(TABLE).update(payload).eq("id", id)
      : await client.from(TABLE).insert(payload);
    $("saveBtn").disabled = false;
    if (result.error) {
      showNotice(result.error.message, true);
      return;
    }
    showNotice(id ? "Package updated." : "Package added as draft.");
    resetForm();
    await loadPackages();
  }

  async function togglePublish(id) {
    const p = packages.find(x => String(x.id) === String(id));
    if (!p) return;
    const { error } = await client.from(TABLE).update({ is_published: !p.is_published }).eq("id", id);
    if (error) {
      showNotice(error.message, true);
      return;
    }
    showNotice(p.is_published ? "Package unpublished." : "Package published.");
    await loadPackages();
  }

  async function deletePackage(id) {
    const p = packages.find(x => String(x.id) === String(id));
    if (!p) return;
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    const { error } = await client.from(TABLE).delete().eq("id", id);
    if (error) {
      showNotice(error.message, true);
      return;
    }
    showNotice("Package deleted.");
    await loadPackages();
  }

  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    hideNotice(true);
    $("loginBtn").disabled = true;
    const { error } = await client.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });
    $("loginBtn").disabled = false;
    if (error) {
      showNotice(error.message, true, true);
      return;
    }
    setSignedIn(true);
    await loadPackages();
  });

  $("logoutBtn").addEventListener("click", async () => {
    await client.auth.signOut({ scope: "local" });
    setSignedIn(false);
  });
  $("packageForm").addEventListener("submit", savePackage);
  $("uploadImageBtn").addEventListener("click", () => uploadAsset("image"));
  $("uploadBrochureBtn").addEventListener("click", () => uploadAsset("brochure"));
  $("resetBtn").addEventListener("click", resetForm);
  $("refreshBtn").addEventListener("click", loadPackages);
  $("search").addEventListener("input", render);
  $("filter").addEventListener("change", render);

  client.auth.getSession().then(({ data }) => {
    if (data.session) {
      setSignedIn(true);
      loadPackages();
    }
  });
})();
