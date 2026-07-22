/* =========================================================================
   SCRIPT.JS — My Scrapbook
   -------------------------------------------------------------------------
   The gallery is built from these sources, merged into one working list
   called `allPhotos`:
     - PHOTOS       (photos-data.js) — the "built-in" set you edit by hand
     - shared uploads — ONLY if backend-config.js has enabled:true, photos
                      anyone adds through "Add a memory" are stored in a
                      small hosted database/bucket (Supabase) so every
                      visitor to the live site sees them.
     - local uploads — the fallback used when there's no backend configured:
                      photos are stored in this browser's own localStorage,
                      visible only here, on this device.

   Sections:
     1. Loader
     1.5. Backend (optional shared/public uploads via Supabase)
     2. Gallery building (Memories + Favorites)
     2.5. Add a memory online (upload modal — shared or local, see 1.5)
     3. Search + year/month filters
     4. Scroll fade-in (IntersectionObserver)
     5. Lightbox
     6. Dark mode toggle
     7. Ambient rain (canvas + optional audio)
     8. Background music toggle
     9. Back-to-top + mobile nav
   ========================================================================= */

document.addEventListener("DOMContentLoaded", () => {

  /* ----------------------------------------------------------------
     1. LOADER — hide once the page (and images) are ready
  ---------------------------------------------------------------- */
  const loader = document.getElementById("loader");
  const hideLoader = () => loader.classList.add("hidden");
  // Give the little page-flip animation a moment to actually be seen,
  // even on a fast connection, so it doesn't just flash by.
  window.addEventListener("load", () => setTimeout(hideLoader, 900));
  // Safety net in case "load" never fires for some reason
  setTimeout(hideLoader, 4000);


  /* ----------------------------------------------------------------
     1.5. BACKEND — optional shared/public uploads via Supabase.
          If backend-config.js has enabled:true (and the Supabase library
          loaded OK), we talk to that project so uploads are visible to
          every visitor. Otherwise everything falls back to the private,
          per-browser localStorage behavior lower down.
  ---------------------------------------------------------------- */
  const backendReady =
    typeof BACKEND !== "undefined" &&
    BACKEND.enabled &&
    typeof supabase !== "undefined";

  const sb = backendReady ? supabase.createClient(BACKEND.supabaseUrl, BACKEND.supabaseAnonKey) : null;

  async function fetchSharedPhotos() {
    if (!backendReady) return;
    try {
      const { data, error } = await sb
        .from(BACKEND.table)
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;

      const shared = (data || []).map(row => ({
        id: row.id,
        src: row.image_url,
        caption: row.caption || "",
        year: row.year || "",
        month: row.month || "",
        favorite: !!row.favorite,
        isShared: true
      }));

      allPhotos = [...PHOTOS, ...shared];
      refreshGalleries();
    } catch (err) {
      console.warn("Couldn't load shared photos from the backend:", err.message);
    }
  }


  /* ----------------------------------------------------------------
     2. BUILD GALLERIES from allPhotos (built-in PHOTOS + uploads)
  ---------------------------------------------------------------- */
  const memoriesGrid = document.getElementById("memoriesGrid");
  const favoritesGrid = document.getElementById("favoritesGrid");
  const memoriesEmpty = document.getElementById("memoriesEmpty");

  const USER_PHOTOS_KEY = "scrapbook-user-photos";

  function loadUserPhotos() {
    try {
      const raw = localStorage.getItem(USER_PHOTOS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveUserPhotos(list) {
    localStorage.setItem(USER_PHOTOS_KEY, JSON.stringify(list));
  }

  // Local (private, per-browser) uploads only matter when there's no shared
  // backend — if the backend is on, everyone's uploads live there instead.
  let userPhotos = backendReady ? [] : loadUserPhotos();
  // The working list every part of the page reads from. PHOTOS comes from
  // photos-data.js; userPhotos are local-only uploads added through "Add a
  // memory" when no backend is configured.
  let allPhotos = [...PHOTOS, ...userPhotos];

  // A small deterministic "random" rotation so reloading the page
  // doesn't reshuffle every tilt — same photo, same charming tilt.
  function seededTilt(index) {
    const seq = [-5, 4, -3, 6, -6, 3, -4, 5, -2, 2];
    return seq[index % seq.length];
  }

  function buildCard(photo, index) {
    const card = document.createElement("article");
    card.className = "polaroid fade-in";
    card.style.setProperty("--rot", `${seededTilt(index)}deg`);
    card.dataset.year = photo.year;
    card.dataset.month = photo.month;
    card.dataset.caption = (photo.caption || "").toLowerCase();
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Open photo: ${photo.caption || "untitled memory"}`);

    card.innerHTML = `
      <div class="polaroid-frame">
        <img src="${photo.src}" alt="${photo.caption || "A scrapbook memory"}" loading="lazy">
      </div>
      ${photo.caption ? `<p class="polaroid-caption">${photo.caption}</p>` : ""}
      <span class="polaroid-meta">${photo.month} ${photo.year}</span>
      ${photo.isUserAdded ? `<button type="button" class="polaroid-remove" aria-label="Remove this photo" title="Remove this photo">&times;</button>` : ""}
    `;

    card.addEventListener("click", () => openLightbox(photo));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(photo); }
    });

    if (photo.isUserAdded) {
      const removeBtn = card.querySelector(".polaroid-remove");
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeUserPhoto(photo.id);
      });
    }

    return card;
  }

  function renderMemories(list) {
    memoriesGrid.innerHTML = "";
    list.forEach((photo, i) => memoriesGrid.appendChild(buildCard(photo, i)));
    memoriesEmpty.hidden = list.length !== 0;
    observeFadeEls(memoriesGrid.querySelectorAll(".fade-in"));
  }

  function renderFavorites() {
    favoritesGrid.innerHTML = "";
    allPhotos.filter(p => p.favorite).forEach((photo, i) => favoritesGrid.appendChild(buildCard(photo, i)));
    observeFadeEls(favoritesGrid.querySelectorAll(".fade-in"));
  }

  renderMemories(allPhotos);
  renderFavorites();

  // If a shared backend is configured, go fetch what everyone else has
  // already added and merge it in once it arrives.
  fetchSharedPhotos();


  /* ----------------------------------------------------------------
     2.5. ADD A MEMORY ONLINE — upload a photo right from the browser.
          - If backend-config.js is enabled, this uploads the photo to
            your shared Supabase bucket/table, so every visitor to the
            live site sees it (see backend-config.js for setup).
          - Otherwise, it falls back to saving a resized copy in this
            browser's own localStorage — private to this device only.
  ---------------------------------------------------------------- */
  const addBtn = document.getElementById("addMemoryBtn");
  const fabAdd = document.getElementById("fabAdd");
  const addModal = document.getElementById("addModal");
  const addForm = document.getElementById("addForm");
  const addFile = document.getElementById("addFile");
  const addPreview = document.getElementById("addPreview");
  const addCaption = document.getElementById("addCaption");
  const addMonth = document.getElementById("addMonth");
  const addYear = document.getElementById("addYear");
  const addFavorite = document.getElementById("addFavorite");
  const addCancel = document.getElementById("addCancel");
  const addModalCloseX = document.getElementById("addModalCloseX");
  const addModalNote = document.getElementById("addModalNote");
  const addMsg = document.getElementById("addMsg");
  const addSubmitBtn = addForm.querySelector(".btn-solid");

  let pendingImageData = null; // resized data URL waiting to be saved

  // Pre-fill the year field with the current year, purely as a convenience
  addYear.value = new Date().getFullYear();

  // Be upfront about where the photo actually goes
  addModalNote.textContent = backendReady
    ? "This uploads for everyone who visits the site — please keep it kind."
    : "Pick a photo from this device. It's saved right in this browser — no account, no upload to anywhere else.";

  function openAddModal() {
    addModal.classList.add("open");
    addModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeAddModal() {
    addModal.classList.remove("open");
    addModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    addForm.reset();
    addYear.value = new Date().getFullYear();
    addPreview.hidden = true;
    addPreview.src = "";
    pendingImageData = null;
    addMsg.textContent = "";
    addMsg.className = "add-msg";
  }

  // Shrink the photo with a canvas before it ever touches localStorage —
  // keeps things fast and avoids hitting storage limits after a few photos.
  function resizeImage(file, maxDim = 1400, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
            else { width = Math.round(width * (maxDim / height)); height = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => reject(new Error("That file doesn't look like an image."));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("Couldn't read that file."));
      reader.readAsDataURL(file);
    });
  }

  addBtn.addEventListener("click", openAddModal);
  fabAdd.addEventListener("click", openAddModal);
  addCancel.addEventListener("click", closeAddModal);
  addModalCloseX.addEventListener("click", closeAddModal);
  addModal.addEventListener("click", (e) => { if (e.target === addModal) closeAddModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && addModal.classList.contains("open")) closeAddModal();
  });

  addFile.addEventListener("change", async () => {
    const file = addFile.files[0];
    if (!file) return;
    addMsg.textContent = "Getting your photo ready…";
    addMsg.className = "add-msg";
    try {
      pendingImageData = await resizeImage(file);
      addPreview.src = pendingImageData;
      addPreview.hidden = false;
      addMsg.textContent = "";
    } catch (err) {
      addMsg.textContent = err.message;
      addMsg.className = "add-msg error";
    }
  });

  addForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!pendingImageData) {
      addMsg.textContent = "Choose a photo first.";
      addMsg.className = "add-msg error";
      return;
    }

    const meta = {
      caption: addCaption.value.trim(),
      year: (addYear.value || String(new Date().getFullYear())).trim(),
      month: addMonth.value,
      favorite: addFavorite.checked
    };

    if (backendReady) {
      await submitSharedPhoto(meta);
    } else {
      submitLocalPhoto(meta);
    }
  });

  // ---- Path A: no backend configured — private, per-browser save ----
  function submitLocalPhoto(meta) {
    const photo = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      src: pendingImageData,
      isUserAdded: true,
      ...meta
    };

    userPhotos.push(photo);
    allPhotos.push(photo);

    try {
      saveUserPhotos(userPhotos);
    } catch (err) {
      // Most likely a quota error — the photo still shows for this session,
      // but let the person know it won't be there after a reload.
      addMsg.textContent = "Added for now, but your browser's storage is full so it won't be saved after you reload. Try removing an older photo first.";
      addMsg.className = "add-msg error";
      refreshGalleries();
      return;
    }

    refreshGalleries();
    closeAddModal();
  }

  // ---- Path B: backend configured — upload for every visitor to see ----
  async function submitSharedPhoto(meta) {
    addSubmitBtn.disabled = true;
    addMsg.textContent = "Uploading…";
    addMsg.className = "add-msg";

    try {
      const blob = await (await fetch(pendingImageData)).blob();
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

      const { error: uploadError } = await sb.storage
        .from(BACKEND.bucket)
        .upload(path, blob, { contentType: "image/jpeg" });
      if (uploadError) throw uploadError;

      const { data: urlData } = sb.storage.from(BACKEND.bucket).getPublicUrl(path);

      const { error: insertError } = await sb.from(BACKEND.table).insert({
        image_url: urlData.publicUrl,
        caption: meta.caption,
        year: meta.year,
        month: meta.month,
        favorite: meta.favorite
      });
      if (insertError) throw insertError;

      await fetchSharedPhotos();
      closeAddModal();
    } catch (err) {
      addMsg.textContent = `Couldn't upload — ${err.message}`;
      addMsg.className = "add-msg error";
    } finally {
      addSubmitBtn.disabled = false;
    }
  }

  function removeUserPhoto(id) {
    userPhotos = userPhotos.filter(p => p.id !== id);
    allPhotos = allPhotos.filter(p => p.id !== id);
    saveUserPhotos(userPhotos);
    refreshGalleries();
  }

  // Rebuilds filter options, re-applies whatever search/filter is active,
  // and redraws Favorites — called any time allPhotos changes.
  function refreshGalleries() {
    rebuildFilterOptions();
    applyFilters();
    renderFavorites();
  }


  /* ----------------------------------------------------------------
     3. SEARCH + FILTERS
  ---------------------------------------------------------------- */
  const searchInput = document.getElementById("searchInput");
  const yearFilter = document.getElementById("yearFilter");
  const monthFilter = document.getElementById("monthFilter");

  // Populate filter dropdowns from whatever years/months exist right now.
  // Called on load, and again any time a photo is added or removed.
  function rebuildFilterOptions() {
    const prevYear = yearFilter.value;
    const prevMonth = monthFilter.value;

    const years = [...new Set(allPhotos.map(p => p.year))].sort();
    const months = [...new Set(allPhotos.map(p => p.month))];

    yearFilter.innerHTML = `<option value="all">All years</option>` +
      years.map(y => `<option value="${y}">${y}</option>`).join("");
    monthFilter.innerHTML = `<option value="all">All months</option>` +
      months.map(m => `<option value="${m}">${m}</option>`).join("");

    yearFilter.value = years.includes(prevYear) ? prevYear : "all";
    monthFilter.value = months.includes(prevMonth) ? prevMonth : "all";
  }

  rebuildFilterOptions();

  function applyFilters() {
    const term = searchInput.value.trim().toLowerCase();
    const year = yearFilter.value;
    const month = monthFilter.value;

    const filtered = allPhotos.filter(p => {
      const matchesTerm = !term || (p.caption || "").toLowerCase().includes(term);
      const matchesYear = year === "all" || p.year === year;
      const matchesMonth = month === "all" || p.month === month;
      return matchesTerm && matchesYear && matchesMonth;
    });

    renderMemories(filtered);
  }

  searchInput.addEventListener("input", applyFilters);
  yearFilter.addEventListener("change", applyFilters);
  monthFilter.addEventListener("change", applyFilters);


  /* ----------------------------------------------------------------
     4. SCROLL FADE-IN
  ---------------------------------------------------------------- */
  const fadeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        fadeObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

  function observeFadeEls(nodeList) {
    nodeList.forEach(el => fadeObserver.observe(el));
  }

  // Static fade-in elements already in the HTML (hero text, section titles, etc.)
  observeFadeEls(document.querySelectorAll(".fade-in:not(.polaroid)"));


  /* ----------------------------------------------------------------
     5. LIGHTBOX
  ---------------------------------------------------------------- */
  const lightbox = document.getElementById("lightbox");
  const lbImage = document.getElementById("lbImage");
  const lbCaption = document.getElementById("lbCaption");
  const lbClose = document.getElementById("lbClose");
  const lbPrev = document.getElementById("lbPrev");
  const lbNext = document.getElementById("lbNext");

  let currentList = allPhotos;
  let currentIndex = 0;

  function openLightbox(photo) {
    currentList = allPhotos; // always allow navigating the full set from any card
    currentIndex = currentList.findIndex(p => p.src === photo.src);
    showLightboxPhoto();
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function showLightboxPhoto() {
    const photo = currentList[currentIndex];
    lbImage.src = photo.src;
    lbImage.alt = photo.caption || "A scrapbook memory";
    lbCaption.textContent = photo.caption ? `${photo.caption} — ${photo.month} ${photo.year}` : `${photo.month} ${photo.year}`;
  }

  function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function stepLightbox(dir) {
    currentIndex = (currentIndex + dir + currentList.length) % currentList.length;
    showLightboxPhoto();
  }

  lbClose.addEventListener("click", closeLightbox);
  lbPrev.addEventListener("click", () => stepLightbox(-1));
  lbNext.addEventListener("click", () => stepLightbox(1));
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });

  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });


  /* ----------------------------------------------------------------
     6. DARK MODE
  ---------------------------------------------------------------- */
  const darkToggle = document.getElementById("darkToggle");
  const iconMoon = darkToggle.querySelector(".icon-moon");
  const iconSun = darkToggle.querySelector(".icon-sun");
  const root = document.documentElement;

  function setDarkMode(on) {
    root.classList.toggle("dark", on);
    iconMoon.style.display = on ? "none" : "block";
    iconSun.style.display = on ? "block" : "none";
    darkToggle.classList.toggle("active", on);
    localStorage.setItem("scrapbook-dark", on ? "1" : "0");
  }

  const savedDark = localStorage.getItem("scrapbook-dark");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  setDarkMode(savedDark === "1" || (savedDark === null && prefersDark));

  darkToggle.addEventListener("click", () => setDarkMode(!root.classList.contains("dark")));


  /* ----------------------------------------------------------------
     7. AMBIENT RAIN — gentle canvas rain + optional audio bed.
        If assets/music/rain.mp3 doesn't exist, the visual rain still
        works fine on its own (audio failure is caught silently).
  ---------------------------------------------------------------- */
  const rainToggle = document.getElementById("rainToggle");
  const rainCanvas = document.getElementById("rainCanvas");
  const rainAudio = document.getElementById("rainAudio");
  const ctx = rainCanvas.getContext("2d");
  let rainOn = false;
  let raindrops = [];
  let rainAnimId = null;

  function sizeCanvas() {
    rainCanvas.width = window.innerWidth;
    rainCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();

  function makeDrops(count) {
    raindrops = Array.from({ length: count }, () => ({
      x: Math.random() * rainCanvas.width,
      y: Math.random() * rainCanvas.height,
      len: 10 + Math.random() * 16,
      speed: 3 + Math.random() * 4,
      opacity: 0.12 + Math.random() * 0.18
    }));
  }

  function drawRain() {
    ctx.clearRect(0, 0, rainCanvas.width, rainCanvas.height);
    ctx.strokeStyle = "rgba(180, 190, 200, 0.5)";
    ctx.lineWidth = 1;
    raindrops.forEach(drop => {
      ctx.globalAlpha = drop.opacity;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 2, drop.y + drop.len);
      ctx.stroke();
      drop.y += drop.speed;
      drop.x -= 0.6;
      if (drop.y > rainCanvas.height) {
        drop.y = -drop.len;
        drop.x = Math.random() * rainCanvas.width;
      }
    });
    ctx.globalAlpha = 1;
    rainAnimId = requestAnimationFrame(drawRain);
  }

  function toggleRain() {
    rainOn = !rainOn;
    rainToggle.classList.toggle("active", rainOn);
    if (rainOn) {
      makeDrops(90);
      rainCanvas.classList.add("on");
      drawRain();
      rainAudio.volume = 0.35;
      rainAudio.play().catch(() => { /* no rain.mp3 provided — that's fine, visual only */ });
    } else {
      rainCanvas.classList.remove("on");
      cancelAnimationFrame(rainAnimId);
      rainAudio.pause();
    }
  }
  rainToggle.addEventListener("click", toggleRain);


  /* ----------------------------------------------------------------
     8. BACKGROUND MUSIC — optional, add assets/music/ambient.mp3
  ---------------------------------------------------------------- */
  const musicToggle = document.getElementById("musicToggle");
  const bgAudio = document.getElementById("bgAudio");
  let musicOn = false;

  musicToggle.addEventListener("click", () => {
    musicOn = !musicOn;
    musicToggle.classList.toggle("active", musicOn);
    if (musicOn) {
      bgAudio.volume = 0.3;
      bgAudio.play().catch(() => {
        // No ambient.mp3 provided yet — let the person know gently instead of failing silently forever.
        musicToggle.classList.remove("active");
        musicOn = false;
        musicToggle.title = "Add a file at assets/music/ambient.mp3 to enable this";
      });
    } else {
      bgAudio.pause();
    }
  });


  /* ----------------------------------------------------------------
     9. BACK TO TOP + MOBILE NAV
  ---------------------------------------------------------------- */
  const backToTop = document.getElementById("backToTop");
  window.addEventListener("scroll", () => {
    backToTop.classList.toggle("show", window.scrollY > 500);
  });
  backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("nav-links");
  hamburger.addEventListener("click", () => {
    navLinks.classList.toggle("open");
  });
  navLinks.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", () => navLinks.classList.remove("open"));
  });

});
