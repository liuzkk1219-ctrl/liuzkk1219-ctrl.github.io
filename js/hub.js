/**
 * K · 柳志锟 独立设计师作品集引擎（3 个独立全屏页：作品 · 索引 · 我）
 * - 作品页：左右轻滑切图版 + 按住触发光学放大镜局部窥视
 * - 索引页：实体建筑档案袋抽拉目录（悬停/轻点展开缩略卡与图纸入口）
 * - 我页：3D 可翻转实体黑白立体名片（K 折纸模数透视 + 3D 倾斜扫光 + 背面二维码与分享）
 */
(function () {
  const cfg = window.HUB_CONFIG || {};
  const author = cfg.author || {};
  const projects = Array.isArray(cfg.projects) ? cfg.projects : [];
  const VIEWS = ["gallery", "index", "me"];

  const state = {
    view: "gallery",
    prevView: "gallery",
    activeProjectIdx: 0,
    activeSlideIdx: 0,
    openDossierId: (projects[0] && projects[0].id) || null,
    cardFlipped: false
  };

  // R204: stable shareable project selection; bare-home returns can restore this tab's project.
  function readLocation() {
    const u = new URL(window.location.href);
    const explicit = u.searchParams.get("project");
    let remembered = null;
    try { remembered = sessionStorage.getItem("k_gallery_project"); } catch (_) {}
    const project = explicit || remembered;
    const projectIdx = projects.findIndex(p => p.id === project);
    const view = u.hash.slice(1);
    return { projectIdx: projectIdx < 0 ? 0 : projectIdx, view: VIEWS.includes(view) ? view : "gallery" };
  }
  function storeLocation(push) {
    const p = projects[state.activeProjectIdx];
    if (!p) return;
    try { sessionStorage.setItem("k_gallery_project", p.id); } catch (_) {}
    const u = new URL(window.location.href);
    u.searchParams.set("project", p.id);
    u.hash = state.view;
    if (u.href !== window.location.href) history[push ? "pushState" : "replaceState"](null, "", u.href);
  }
  function activateProject(next, focus, push) {
    if (!projects[next] || state.activeProjectIdx === next) return;
    state.activeProjectIdx = next;
    state.activeSlideIdx = 0;
    const pane = document.getElementById("pane-gallery");
    if (pane) {
      pane.innerHTML = renderGalleryView("");
      bindExhibitionInteractions();
      if (focus) pane.querySelector('[data-project-idx="' + next + '"]')?.focus({ preventScroll: true });
    }
    if (push) storeLocation(true);
  }
  function syncDossier() {
    document.querySelectorAll(".dossier-row").forEach(row => {
      const on = row.dataset.dossierId === state.openDossierId;
      row.classList.toggle("is-open", on);
      const btn = row.querySelector("[data-dossier-toggle]");
      const drawer = row.querySelector(".dossier-drawer");
      if (btn) btn.setAttribute("aria-expanded", String(on));
      if (drawer) { drawer.inert = !on; drawer.setAttribute("aria-hidden", String(!on)); }
    });
  }
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const wrap = document.getElementById("toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "pointer-events-auto px-4 py-2 rounded-full btn-primary text-xs shadow-xl reveal";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.22s ease";
      setTimeout(() => el.remove(), 240);
    }, 2000);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast(successMsg); } catch (e) { showToast("请手动复制"); }
    ta.remove();
  }

  function getProjectSlides(p) {
    const slides = [];
    if (p.cover) {
      slides.push({
        label: p.coverLabel || "实景航拍",
        src: p.cover,
        isAerial: (p.coverLabel || "实景航拍") === "实景航拍",
        href: (p.drawings || []).length ? `./gallery.html?project=${encodeURIComponent(p.id)}` : p.url
      });
    }
    (p.drawings || []).forEach((d, i) => {
      slides.push({
        label: `A1 图版 0${i + 1}`,
        src: d.preview,
        isAerial: false,
        href: `./gallery.html?project=${encodeURIComponent(p.id)}#${encodeURIComponent(d.id)}`
      });
    });
    return slides;
  }

  function preloadSlides() {
    const p = projects[state.activeProjectIdx];
    if (p) {
      getProjectSlides(p).slice(0,2).forEach(s => {
        const img = new Image();
        img.decoding = "async";
        img.src = s.src;
      });
    }
  }

  function syncSegSlider(wrapId, sliderId) {
    const wrap = document.getElementById(wrapId);
    const slider = document.getElementById(sliderId);
    if (!wrap || !slider) return;
    const actBtn = wrap.querySelector(".seg-btn.active");
    if (!actBtn || !actBtn.offsetWidth) return;
    slider.style.width = actBtn.offsetWidth + "px";
    slider.style.transform = `translate3d(${actBtn.offsetLeft - 3}px, 0, 0)`;
  }

  function syncAllNavs() {
    document.querySelectorAll("[data-view]").forEach(btn => {
      const act = btn.dataset.view === state.view;
      btn.classList.toggle("active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
      btn.tabIndex = act ? 0 : -1;
    });
    requestAnimationFrame(() => {
      syncSegSlider("desktopSegWrap", "desktopSegSlider");
      syncSegSlider("mobileSegWrap", "mobileSegSlider");
    });
  }

  // ==================== VIEW 1: REACT BITS STACK PLATE DECK + OPTICAL LOUPE ====================
  function updateStackPositions(slides) {
    const stackEl = document.getElementById("plateStack");
    if (!stackEl) return;
    const total = slides.length;
    stackEl.querySelectorAll(".plate-card").forEach((card) => {
      const idx = Number(card.dataset.plateIdx);
      const rel = (idx - state.activeSlideIdx + total) % total;
      card.classList.remove("is-dragging", "is-flinging-left", "is-flinging-right");
      card.style.transform = "";
      card.tabIndex = rel === 0 ? 0 : -1;
      card.setAttribute("aria-hidden", String(rel > 0));
      if (rel === 0) card.dataset.stackPos = "0";
      else if (rel === 1) card.dataset.stackPos = "1";
      else if (rel === 2) card.dataset.stackPos = "2";
      else card.dataset.stackPos = "hidden";
    });
  }

  function setActiveSlide(nextIdx) {
    const p = projects[state.activeProjectIdx] || projects[0];
    const slides = getProjectSlides(p);
    if (!slides.length) return;
    const normalized = (nextIdx + slides.length) % slides.length;
    if (normalized === state.activeSlideIdx) return;
    state.activeSlideIdx = normalized;

    document.querySelectorAll("[data-slide-idx]").forEach(btn => {
      const act = Number(btn.dataset.slideIdx) === normalized;
      btn.classList.toggle("active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
      btn.tabIndex = act ? 0 : -1;
    });

    updateStackPositions(slides);

    const counterEl = document.getElementById("stagePlateCounter");
    const captionEl = document.getElementById("stagePlateCaption");
    const nextCounter = `${String(normalized + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    if (captionEl && slides[normalized]) captionEl.textContent = slides[normalized].label;
    if (counterEl) {
      counterEl.textContent = nextCounter;
    }
  }

  function bindExhibitionInteractions() {
    const stackEl = document.getElementById("plateStack");
    const loupe = document.getElementById("stageLoupe");
    if (!stackEl || !loupe || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const p = projects[state.activeProjectIdx] || projects[0];
    const slides = getProjectSlides(p);

    let activeCard = null;
    let holdTimer = null;
    let loupeActive = false;
    let dragging = false;
    let flung = false;
    let suppressClick = false;
    let downX = 0, downY = 0;

    function positionLoupe(card, clientX, clientY) {
      const r = stackEl.getBoundingClientRect();
      const img = card.querySelector("img");
      if (!r.width || !r.height || !img) return;
      const x = Math.max(0, Math.min(r.width, clientX - r.left));
      const y = Math.max(0, Math.min(r.height, clientY - r.top));
      const zoom = 2.6;
      loupe.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      loupe.style.backgroundSize = `${(r.width * zoom).toFixed(0)}px ${(r.height * zoom).toFixed(0)}px`;
      loupe.style.backgroundPosition = `${(-(x * zoom - 68)).toFixed(1)}px ${(-(y * zoom - 68)).toFixed(1)}px`;
      loupe.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(1)`;
    }

    function openLoupe(card, clientX, clientY) {
      loupeActive = true;
      suppressClick = true;
      loupe.classList.add("is-open");
      positionLoupe(card, clientX, clientY);
    }

    function closeLoupe() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (loupeActive) {
        loupeActive = false;
        loupe.classList.remove("is-open");
      }
    }

    stackEl.addEventListener("pointerdown", (e) => {
      const card = e.target.closest(".plate-card");
      if (!card) return;
      if (card.dataset.stackPos === "1") {
        e.preventDefault();
        setActiveSlide(state.activeSlideIdx + 1);
        return;
      }
      if (card.dataset.stackPos !== "0") return;
      if (slides.length < 2 || e.pointerType === "touch") return;

      activeCard = card;
      downX = e.clientX;
      downY = e.clientY;
      dragging = false;
      flung = false;
      suppressClick = false;
      if (card.setPointerCapture) {
        try { card.setPointerCapture(e.pointerId); } catch (_) {}
      }
      holdTimer = setTimeout(() => openLoupe(card, e.clientX, e.clientY), 210);
    });

    stackEl.addEventListener("pointermove", (e) => {
      if (!activeCard) return;
      if (loupeActive) {
        positionLoupe(activeCard, e.clientX, e.clientY);
        return;
      }
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (!dragging && Math.hypot(dx, dy) > 10) {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (Math.abs(dx) > Math.abs(dy) * 0.9 && slides.length > 1) {
          dragging = true;
          suppressClick = true;
          activeCard.classList.add("is-dragging");
        }
      }
      if (dragging) {
        const rot = Math.max(-12, Math.min(12, dx * 0.045));
        const liftY = Math.max(-28, Math.min(28, dy * 0.14));
        activeCard.style.transform = `translate3d(${dx.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }
    });

    function finishGesture(e) {
      const card = activeCard;
      activeCard = null;
      const wasLoupe = loupeActive;
      closeLoupe();
      if (!card) return;

      if (dragging && !wasLoupe) {
        const dx = e.clientX - downX;
        card.classList.remove("is-dragging");
        if (Math.abs(dx) > 52 && slides.length > 1) {
          flung = true;
          card.style.transform = "";
          card.classList.add(dx < 0 ? "is-flinging-left" : "is-flinging-right");
          const dir = dx < 0 ? 1 : -1;
          setTimeout(() => {
            setActiveSlide(state.activeSlideIdx + dir);
          }, 190);
        } else {
          card.style.transform = "";
        }
      }
      dragging = false;
    }

    stackEl.addEventListener("pointerup", finishGesture);
    stackEl.addEventListener("pointercancel", finishGesture);
    stackEl.addEventListener("contextmenu", (e) => e.preventDefault());
    stackEl.addEventListener("click", (e) => {
      const card = e.target.closest(".plate-card");
      if (!card) return;
      if (card.dataset.stackPos !== "0" || suppressClick || flung) {
        e.preventDefault();
        suppressClick = false;
        flung = false;
      }
    });
  }

  function renderGalleryView(animClass) {
    const p = projects[state.activeProjectIdx] || projects[0];
    const slides = getProjectSlides(p);
    const total = slides.length;
    const activeSlide = slides[state.activeSlideIdx] || slides[0] || { label: "" };
    const drawingCount = (p.drawings || []).length;
    const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;

    return `
      <div class="k-project-gallery">
        ${projects.length > 1 ? `
          <nav class="k-project-select" role="tablist" aria-label="切换作品">
            ${projects.map((project, pi) => `
              <button type="button" data-project-idx="${pi}" class="k-project-tab ${pi === state.activeProjectIdx ? "active" : ""}" id="k-project-tab-${pi}" role="tab" aria-selected="${pi === state.activeProjectIdx}" tabindex="${pi === state.activeProjectIdx ? 0 : -1}" aria-controls="k-selected-work">
                <span class="font-mono-num k-project-num">${esc(project.folio)}</span>
                <span>${esc(project.title.split(" · ")[0])}</span>
              </button>
            `).join("")}
          </nav>
        ` : ""}
      <div id="k-selected-work" role="tabpanel" aria-labelledby="k-project-tab-${state.activeProjectIdx}" class="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 xl:gap-14 items-center ${animClass}">
        <!-- Editorial Column (Second on Mobile so Artwork Leads Visually, First on Desktop) -->
        <div class="k-work-copy order-2 lg:order-1 lg:col-span-5 xl:col-span-4 flex flex-col justify-center space-y-5 lg:pr-2">
          <div class="k-work-meta flex items-center gap-2.5 text-[11px] font-mono-num tracking-[0.08em] ink-muted">
            <span class="ink-primary font-semibold">${esc(p.folio || "01")}</span>
            <span class="opacity-35">·</span>
            <span>${esc(p.year)}</span>
            <span class="opacity-35">/</span>
            <span>${esc(p.location || "")}</span>
          </div>

          <div class="k-work-title space-y-3">
            <h1 aria-label="${esc(p.title)}" class="font-display font-bold ink-primary leading-[1.12]">${esc(p.title.split(" · ")[0])}${p.title.includes(" · ") ? `<span class="k-work-title-detail">${esc(p.title.split(" · ").slice(1).join(" · "))}</span>` : ""}</h1>
            <p class="text-[14px] sm:text-[15px] ink-secondary leading-[1.72] max-w-sm">${esc(p.subtitle)}</p>
          </div>

          ${slides.length > 1 ? `
            <div class="k-work-slides flex flex-wrap items-center gap-5 pt-1 hairline-b" role="tablist" aria-label="切换预览图版">
              ${slides.map((s, si) => `
                <button type="button" data-slide-idx="${si}" class="plate-tab ${si === state.activeSlideIdx ? "active" : ""}" role="tab" aria-selected="${si === state.activeSlideIdx ? "true" : "false"}" tabindex="${si === state.activeSlideIdx ? 0 : -1}">
                  <span class="font-mono-num text-[10px] opacity-55">0${si + 1}</span>
                  <span>${esc(s.label)}</span>
                </button>
              `).join("")}
            </div>
          ` : ""}

          <div class="k-work-actions pt-1 flex flex-wrap items-center gap-3">
            ${drawingCount > 0 ? `
              <a href="${galleryUrl}" data-magnet class="pressable btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium">
                <span>设计图纸画廊</span>
                <span class="font-mono-num text-xs opacity-65">${drawingCount}</span>
              </a>
            ` : ""}
            <a href="${esc(p.url)}" data-magnet class="pressable ${drawingCount > 0 ? "btn-ghost" : "btn-primary"} inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium">
              <span>进入专题作品</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        <!-- Artwork-First Pure Plate Stack (Zero Overlaid Badges) -->
        <div class="k-work-art order-1 lg:order-2 lg:col-span-7 xl:col-span-8">
          <div class="plate-stack-wrap">
            <div id="plateStack" class="plate-stack" aria-label="${esc(p.title)} 图版牌堆">
              ${slides.map((s, si) => {
                const rel = (si - state.activeSlideIdx + total) % total;
                const pos = rel <= 2 ? String(rel) : "hidden";
                return `
                  <a href="${esc(s.href)}" class="plate-card block" data-plate-idx="${si}" data-stack-pos="${pos}" tabindex="${rel === 0 ? 0 : -1}" aria-hidden="${rel > 0}" aria-label="${esc(p.title)} - ${esc(s.label)}">
                    <img src="${esc(s.src)}" alt="${esc(p.title)} - ${esc(s.label)}" class="stage-img ${s.isAerial ? "is-aerial" : "object-top"}" loading="${rel === 0 ? "eager" : "lazy"}" decoding="async" />
                  </a>
                `;
              }).join("")}
              <div id="stageLoupe" aria-hidden="true"></div>
            </div>
          </div>

          <div class="mt-2.5 pr-4 flex items-center justify-between text-[11px] font-mono-num ink-muted">
            <span id="stagePlateCaption" class="tracking-[0.04em]">${esc(activeSlide.label)}</span>
            ${total > 1 ? `<span id="stagePlateCounter">${String(state.activeSlideIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span>` : ""}
          </div>
        </div>
      </div>
      </div>
    `;
  }

  // ==================== VIEW 2: MINIMAL ARCHIVE DOSSIER ====================
  function renderIndexView(animClass) {
    return `
      <div class="w-full max-w-4xl mx-auto space-y-3.5 ${animClass}">
        ${projects.map((p, idx) => {
          const isOpen = state.openDossierId === p.id;
          const drawingCount = (p.drawings || []).length;
          const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;
          return `
            <div class="dossier-row ${isOpen ? "is-open" : ""}" data-dossier-id="${esc(p.id)}">
              <button type="button" data-dossier-toggle="${esc(p.id)}" aria-expanded="${isOpen}" aria-controls="dossier-${esc(p.id)}" class="w-full p-5 sm:px-7 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer">
                <div class="flex items-baseline sm:items-center gap-4 sm:gap-6 min-w-0">
                  <span class="font-mono-num text-sm font-semibold ink-muted shrink-0">${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-baseline gap-2.5">
                      <h2 class="font-display text-lg sm:text-2xl font-semibold ink-primary">${esc(p.title)}</h2>
                      <span class="font-mono-num text-xs ink-muted">${esc(p.year)}</span>
                    </div>
                    <p class="text-xs sm:text-sm ink-muted mt-1 truncate">${esc(p.subtitle)}</p>
                  </div>
                </div>
                <span class="dossier-plus w-8 h-8 rounded-full flex items-center justify-center text-base font-light shrink-0">+</span>
              </button>

              <div class="dossier-drawer" id="dossier-${esc(p.id)}" aria-hidden="${!isOpen}" ${isOpen ? "" : "inert"}>
                <div class="dossier-drawer-inner">
                  <div class="px-5 sm:px-7 pb-6 pt-4 hairline-t grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <a href="${esc(drawingCount > 0 ? galleryUrl : p.url)}" class="sm:col-span-5 block rounded-[14px] overflow-hidden aspect-[16/10] group" style="background: var(--surface-muted);">
                      <img src="${esc(p.cover)}" alt="${esc(p.title)}" class="w-full h-full object-cover ${p.coverLabel === "设计鸟瞰" ? "" : "grayscale contrast-105"}" loading="lazy" decoding="async" />
                    </a>
                    <div class="sm:col-span-7 flex flex-col justify-between gap-4">
                      <div class="space-y-2.5">
                        <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono-num ink-muted">
                          <span>${esc(p.location || "")}</span>
                          <span>·</span>
                          <span>${drawingCount > 0 ? `${drawingCount} 张 A1 图纸` : "专题网站"}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-3 text-[11px] ink-secondary">
                          ${(p.tags || []).map((t, ti) => `${ti > 0 ? '<span class="opacity-30">/</span>' : ""}<span>${esc(t)}</span>`).join("")}
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-2.5">
                        ${drawingCount > 0 ? `<a href="${galleryUrl}" data-magnet class="pressable btn-primary px-4 py-2 rounded-full text-xs font-medium">设计图纸画廊 (${drawingCount})</a>` : ""}
                        <a href="${esc(p.url)}" data-magnet class="pressable ${drawingCount > 0 ? "btn-muted" : "btn-primary"} px-4 py-2 rounded-full text-xs font-medium">进入专题作品 ↗</a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // ==================== VIEW 3: APPLE CARD TITANIUM PERSONAL CARD ====================
  function renderMeView(animClass) {
    const ethos = Array.isArray(author.ethos) ? author.ethos : ["眼里有人", "脚下有土地", "心中有社会"];
    const wechatName = author.wechat || "柳kk";
    return `
      <div class="w-full flex flex-col items-center justify-center ${animClass}">
        <div class="id-card-scene">
          <div id="idCardTilt" class="id-card-tilt">
            <div id="idCardFlipper" class="id-card-flipper ${state.cardFlipped ? "is-flipped" : ""}" role="button" tabindex="0" aria-label="翻转名片">
              <!-- FRONT FACE (Space Black Titanium — Pure Apple Minimalism) -->
              <div class="id-card-face id-card-front">
                <div class="id-card-glare" aria-hidden="true"></div>

                <div class="relative z-10 flex items-center justify-between gap-3">
                  <div id="cardKXray" class="k-xray-box" aria-label="K 标志">
                    <img src="./assets/logo-k.svg" alt="K Logo" class="w-full h-full object-cover" />
                    <svg class="k-xray-overlay" viewBox="0 0 84 84" fill="none">
                      <path d="M21 0V84M42 0V84M63 0V84M0 21H84M0 42H84M0 63H84" stroke="rgba(255,255,255,0.34)" stroke-width="0.8" stroke-dasharray="2 2"/>
                      <path d="M28 42L64 6M28 42L64 78" stroke="#ffffff" stroke-width="1.1" stroke-dasharray="3 2"/>
                    </svg>
                  </div>
                  <span class="font-mono-num text-[11px] tracking-[0.16em] text-white/40">2026</span>
                </div>

                <div class="relative z-10 space-y-2.5 my-2">
                  <div class="flex items-baseline gap-2.5">
                    <h1 class="font-display text-[28px] sm:text-[32px] font-semibold text-white leading-none">${esc(author.name || "柳志锟")}</h1>
                    <span class="font-mono-num text-xs tracking-[0.12em] text-white/35">K</span>
                  </div>
                  <div class="text-[13px] sm:text-[14px] font-medium tracking-[0.02em] text-white/90">
                    ${esc(ethos.join(" · "))}
                  </div>
                  <p class="text-[12.5px] sm:text-[13px] text-white/50 leading-[1.68] max-w-[330px]">${esc(author.statement || "风景园林在读，以场地调研为起点，用空间图纸与数字界面记录公共生活。")}</p>
                </div>

                <div class="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                  <span class="text-[11px] text-white/45 truncate">${esc(author.school || "厦门大学嘉庚学院 · 风景园林")}</span>
                  <span class="text-[11px] text-white/40 font-mono-num shrink-0" aria-hidden="true">⇄</span>
                </div>
              </div>

              <!-- BACK FACE (Ceramic White Titanium + Centered Clean WeChat QR) -->
              <div class="id-card-face id-card-back">
                <div class="id-card-glare" aria-hidden="true"></div>

                <div class="relative z-10 flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[11px] tracking-[0.14em] text-[#86868b]">${esc(author.enName || "K · LIU ZHIKUN")}</span>
                  <span class="text-[11px] text-[#86868b] font-mono-num shrink-0" aria-hidden="true">⇄</span>
                </div>

                <div class="relative z-10 flex items-center justify-center gap-5 my-2">
                  <div class="p-1.5 rounded-2xl bg-white border border-black/[0.07] shadow-[0_8px_22px_-12px_rgba(0,0,0,0.18)] shrink-0">
                    <img src="./assets/wechat-qr.png" alt="柳kk 微信二维码" class="w-28 h-28 rounded-xl block select-auto" />
                  </div>
                  <div class="space-y-1 min-w-0">
                    <div class="font-display text-[15px] font-semibold text-[#1d1d1f] truncate">微信 · ${esc(wechatName)}</div>
                    <div class="text-xs text-[#515154] truncate">${esc(author.location || "福建 · 厦门")}</div>
                    <div class="text-[11px] font-mono-num text-[#86868b] truncate pt-0.5">liuzkk1219-ctrl.github.io</div>
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-2 pt-3 border-t border-black/[0.06]">
                  <button id="cardCopyBioBtn" type="button" data-magnet class="pressable flex-1 py-2 px-3 rounded-full bg-[#1d1d1f] text-white text-xs font-medium hover:bg-black cursor-pointer">复制简介</button>
                  <button id="cardOpenShareBtn" type="button" data-magnet class="pressable py-2 px-4 rounded-full bg-[#f2f2f7] text-[#1d1d1f] text-xs font-medium hover:bg-[#e5e5ea] cursor-pointer">个人贺卡</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindMeCardInteractions() {
    const tiltEl = document.getElementById("idCardTilt");
    const flipper = document.getElementById("idCardFlipper");
    const xray = document.getElementById("cardKXray");
    const copyBtn = document.getElementById("cardCopyBioBtn");
    const shareBtn = document.getElementById("cardOpenShareBtn");
    if (!tiltEl || !flipper) return;

    if (xray) {
      xray.addEventListener("click", (e) => {
        e.stopPropagation();
        const on = xray.classList.toggle("is-xray");
        showToast(on ? "7px 瑞士等宽模数 · 45° 折纸构成" : "已还原 K 标志");
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const ethosLine = Array.isArray(author.ethos) ? author.ethos.join(" · ") : "眼里有人 · 脚下有土地 · 心中有社会";
        copyText(`${author.name || "柳志锟"} / K\n${ethosLine}\n${author.statement || ""}\nhttps://liuzkk1219-ctrl.github.io/`, "已复制个人简介");
      });
    }
    if (shareBtn) {
      shareBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const openShare = document.getElementById("shareHubBtn");
        if (openShare) openShare.click();
      });
    }

    let startX = 0, startY = 0, swiped = false;
    let tiltRect = null, tiltRaf = null, tiltPx = 0.5, tiltPy = 0.5;
    const glares = tiltEl.querySelectorAll(".id-card-glare");

    function applyTilt(clientX, clientY) {
      if (!tiltRect) tiltRect = tiltEl.getBoundingClientRect();
      if (!tiltRect.width || !tiltRect.height) return;
      tiltPx = Math.max(0, Math.min(1, (clientX - tiltRect.left) / tiltRect.width));
      tiltPy = Math.max(0, Math.min(1, (clientY - tiltRect.top) / tiltRect.height));
      if (!tiltRaf) {
        tiltRaf = requestAnimationFrame(() => {
          tiltRaf = null;
          tiltEl.classList.add("is-tilting");
          tiltEl.style.transform = `rotateX(${((0.5 - tiltPy) * 9).toFixed(2)}deg) rotateY(${((tiltPx - 0.5) * 11).toFixed(2)}deg)`;
          const gx = (tiltPx * 100).toFixed(1) + "%";
          const gy = (tiltPy * 100).toFixed(1) + "%";
          glares.forEach(g => {
            g.style.setProperty("--gx", gx);
            g.style.setProperty("--gy", gy);
          });
        });
      }
    }
    function resetTilt() {
      tiltRect = null;
      if (tiltRaf) { cancelAnimationFrame(tiltRaf); tiltRaf = null; }
      tiltEl.classList.remove("is-tilting");
      tiltEl.style.transform = "rotateX(0deg) rotateY(0deg)";
    }

    flipper.addEventListener("pointerenter", () => { tiltRect = tiltEl.getBoundingClientRect(); });
    flipper.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" || e.buttons > 0) applyTilt(e.clientX, e.clientY);
    }, { passive: true });
    flipper.addEventListener("pointerleave", resetTilt);
    flipper.addEventListener("pointerdown", (e) => {
      tiltRect = tiltEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      swiped = false;
    });
    function toggleFlip() {
      state.cardFlipped = !state.cardFlipped;
      flipper.classList.toggle("is-flipped", state.cardFlipped);
    }

    flipper.addEventListener("pointerup", (e) => {
      resetTilt();
      if (e.target.closest("button, #cardKXray")) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true;
        toggleFlip();
      }
    });
    flipper.addEventListener("click", (e) => {
      if (e.target.closest("button, #cardKXray")) return;
      if (swiped) { swiped = false; return; }
      toggleFlip();
    });
    flipper.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleFlip();
      }
    });
  }

  // ==================== PERSISTENT 3-PANE GPU VIEW ROUTER (ZERO DOM REBUILD) ====================
  function syncPanePositions(instant) {
    const activeIdx = VIEWS.indexOf(state.view);
    VIEWS.forEach((v, idx) => {
      const pane = document.getElementById(`pane-${v}`);
      if (!pane) return;
      if (instant) pane.classList.add("is-no-transition");
      pane.classList.toggle("is-active", idx === activeIdx);
      pane.classList.toggle("is-left", idx < activeIdx);
      pane.classList.toggle("is-right", idx > activeIdx);
      pane.setAttribute("aria-hidden", idx === activeIdx ? "false" : "true");
      pane.inert = idx !== activeIdx;
      if (instant) {
        void pane.offsetWidth;
        pane.classList.remove("is-no-transition");
      }
    });
    syncAllNavs();
  }

  function mountAllViews() {
    const stage = document.getElementById("viewStage");
    if (!stage) return;
    stage.innerHTML = `
      <div id="pane-gallery" class="view-pane is-active">${renderGalleryView("")}</div>
      <div id="pane-index" class="view-pane is-right" aria-hidden="true">${renderIndexView("")}</div>
      <div id="pane-me" class="view-pane is-right" aria-hidden="true">${renderMeView("")}</div>
    `;
    bindExhibitionInteractions();
    bindMeCardInteractions();
    syncPanePositions(true);
    syncDossier();
    if (window.MotionBits && window.MotionBits.hydrate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.MotionBits.hydrate(stage);
    }
  }

  function switchView(nextView) {
    if (!VIEWS.includes(nextView) || nextView === state.view) return;
    state.prevView = state.view;
    state.view = nextView;
    syncPanePositions(false);
    storeLocation(true);
  }

  // ==================== SPOTLIGHT SEARCH (Cmd+K) ====================
  function initSpotlightSearch() {
    const backdrop = document.getElementById("searchBackdrop");
    const input = document.getElementById("searchInput");
    const resultsEl = document.getElementById("searchResults");
    const openBtn = document.getElementById("openSearchBtn");
    const closeBtn = document.getElementById("closeSearchBtn");
    if (!backdrop || !input || !resultsEl) return;

    let items = [];
    let activeIdx = 0;

    function build(q) {
      const kw = (q || "").trim().toLowerCase();
      const out = [];
      projects.forEach(p => {
        const hay = [p.title, p.subtitle, p.year, p.location, p.folio, p.category, (p.tags || []).join(" ")].join(" ").toLowerCase();
        if (!kw || hay.includes(kw)) {
          out.push({ title: p.title, sub: "专题网站", badge: `0${(p.folio || "1").replace(/^0/, "")}`, url: p.url });
        }
        (p.drawings || []).forEach(d => {
          const dh = (d.title + " " + (d.caption || "")).toLowerCase();
          if (!kw || dh.includes(kw)) {
            out.push({ title: d.title, sub: "A1 设计图纸", badge: "图纸", url: `./gallery.html?project=${encodeURIComponent(p.id)}#${encodeURIComponent(d.id)}` });
          }
        });
      });
      return out.slice(0, 8);
    }

    function render() {
      if (!items.length) {
        resultsEl.innerHTML = `<div class="py-8 text-center text-xs ink-muted">没有找到匹配内容</div>`;
        return;
      }
      resultsEl.innerHTML = items.map((it, i) => `
        <a href="${esc(it.url)}" class="block px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 transition ${
          i === activeIdx ? "btn-primary" : "ink-primary hover:opacity-80"
        }">
          <div class="min-w-0">
            <div class="text-sm font-semibold truncate">${esc(it.title)}</div>
            <div class="text-xs truncate ${i === activeIdx ? "opacity-70" : "ink-muted"}">${esc(it.sub)}</div>
          </div>
          <span class="shrink-0 text-[11px] font-mono-num px-2.5 py-0.5 rounded-full ${
            i === activeIdx ? "bg-current/15" : "btn-muted"
          }">${esc(it.badge)}</span>
        </a>
      `).join("");
    }

    const open = () => { backdrop.inert = false; backdrop.setAttribute("aria-hidden","false"); backdrop.classList.remove("is-closed"); input.value = ""; activeIdx = 0; items = build(""); render(); setTimeout(() => input.focus(), 40); };
    const close = () => { backdrop.classList.add("is-closed"); openBtn?.focus({preventScroll:true}); backdrop.inert = true; backdrop.setAttribute("aria-hidden","true"); };
    backdrop.inert = true; backdrop.setAttribute("aria-hidden","true");

    if (openBtn) openBtn.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    input.addEventListener("input", () => { activeIdx = 0; items = build(input.value); render(); });
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (backdrop.classList.contains("is-closed")) open(); else close();
        return;
      }
      if (backdrop.classList.contains("is-closed")) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "Tab") {
        const focusable = Array.from(backdrop.querySelectorAll("input,button,a[href]")).filter(el => !el.disabled);
        if (focusable.length && ((e.shiftKey && document.activeElement === focusable[0]) || (!e.shiftKey && document.activeElement === focusable[focusable.length-1]))) {
          e.preventDefault(); focusable[e.shiftKey ? focusable.length-1 : 0].focus();
        }
      }
      else if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = (activeIdx + 1) % Math.max(1, items.length); render(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = (activeIdx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); render(); }
      else if (e.key === "Enter" && e.target === input && items[activeIdx]) {
        e.preventDefault(); const destination=items[activeIdx].url;
        const p=projects.find(p=>p.url===destination);
        if(p) try { sessionStorage.setItem("k_gallery_project",p.id); } catch(_) {}
        window.location.href = destination;
      }
    });
  }

  // ==================== APPLE INVITATION VERTICAL FOLD-OPEN FOLIO ====================
  function initShareCardSheet() {
    const backdrop = document.getElementById("shareBackdrop");
    const openBtn = document.getElementById("shareHubBtn");
    const closeBtn = document.getElementById("closeShareBtn");
    const folioEl = document.getElementById("appleFolio");
    const pngPreviewWrap = document.getElementById("sharePngPreviewWrap");
    const cardImg = document.getElementById("shareCardImg");
    const downloadBtn = document.getElementById("downloadCardBtn");
    const copyTextBtn = document.getElementById("copyWechatTextBtn");
    const copyUrlBtn = document.getElementById("copyHubUrlBtn");
    const wechatHint = document.getElementById("shareWechatHint");
    if (!backdrop || !openBtn || !folioEl) return;

    let cardTheme = "light";
    let isFolioOpen = false;
    let latestDataUrl = "";
    const isWechat = /MicroMessenger/i.test(navigator.userAgent || "");

    function syncFolioState() {
      folioEl.classList.toggle("is-open", isFolioOpen);
      folioEl.setAttribute("aria-expanded", isFolioOpen ? "true" : "false");
      folioEl.classList.toggle("stock-dark", cardTheme === "dark");
      folioEl.classList.toggle("stock-light", cardTheme !== "dark");
    }

    function loadImage(src) {
      return new Promise(resolve => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
      });
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function wrapCenteredText(ctx, text, cx, y, maxW, lh) {
      const chars = Array.from(String(text || ""));
      let line = "", cy = y;
      for (let i = 0; i < chars.length; i++) {
        const test = line + chars[i];
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, cx, cy);
          line = chars[i];
          cy += lh;
        } else line = test;
      }
      if (line) ctx.fillText(line, cx, cy);
    }

    async function renderAppleCardPng(theme) {
      const W = 900, H = 1260;
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      const isDark = theme === "dark";
      const bg = isDark ? "#121214" : "#ffffff";
      const fg = isDark ? "#f5f5f7" : "#1d1d1f";
      const sub = isDark ? "#a1a1a6" : "#515154";
      const muted = isDark ? "#76767c" : "#86868b";
      const line = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
      const ethos = Array.isArray(author.ethos) ? author.ethos.join(" · ") : "眼里有人 · 脚下有土地 · 心中有社会";
      const cx = W / 2;

      // Pure Apple matte titanium/ceramic fill
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (isDark) {
        grad.addColorStop(0, "#1b1b1e");
        grad.addColorStop(0.42, "#111113");
        grad.addColorStop(1, "#0d0d0f");
      } else {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.42, "#f8f8fa");
        grad.addColorStop(1, "#ffffff");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Centered K Emblem
      const logoImg = await loadImage("./assets/logo-k.svg");
      if (logoImg) {
        ctx.save();
        drawRoundedRect(ctx, cx - 44, 112, 88, 88, 22);
        ctx.clip();
        ctx.drawImage(logoImg, cx - 44, 112, 88, 88);
        ctx.restore();
      }

      ctx.textAlign = "center";

      // Laser-etched Apple Sans Name
      const sansFont = '600 58px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
      ctx.font = sansFont;
      const spacedName = (author.name || "柳志锟").split("").join("  ");
      ctx.fillStyle = isDark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,1)";
      ctx.fillText(spacedName, cx, 294);
      ctx.fillStyle = fg;
      ctx.fillText(spacedName, cx, 292);

      ctx.fillStyle = muted;
      ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("LIU ZHIKUN · 2026", cx, 344);

      // Ultra-clean 1px Apple Hinge Hairline
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(96, 424);
      ctx.lineTo(W - 96, 424);
      ctx.stroke();

      // Ethos & Bio
      ctx.fillStyle = fg;
      ctx.font = '600 30px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
      ctx.fillText(ethos, cx, 520);

      ctx.fillStyle = sub;
      ctx.font = '400 24px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif';
      wrapCenteredText(ctx, author.statement || "", cx, 584, 620, 40);

      // Generous Centered WeChat QR Code
      const qrImg = await loadImage("./assets/wechat-qr.png");
      const qrBox = 344;
      const qrX = cx - qrBox / 2;
      const qrY = 700;
      drawRoundedRect(ctx, qrX, qrY, qrBox, qrBox, 32);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (qrImg) ctx.drawImage(qrImg, qrX + 22, qrY + 22, qrBox - 44, qrBox - 44);

      ctx.fillStyle = fg;
      ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
      ctx.fillText("微信 · " + (author.wechat || "柳kk"), cx, 1118);

      ctx.fillStyle = muted;
      ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("liuzkk1219-ctrl.github.io", cx, 1162);

      ctx.textAlign = "left";
      latestDataUrl = cv.toDataURL("image/png");
      if (cardImg) cardImg.src = latestDataUrl;
      return latestDataUrl;
    }

    const toggleFolio = () => {
      isFolioOpen = !isFolioOpen;
      syncFolioState();
    };

    let shareReturnFocus = null;
    backdrop.inert = true;
    backdrop.setAttribute("aria-hidden", "true");
    const openShare = () => {
      shareReturnFocus = document.activeElement instanceof HTMLElement && document.activeElement.tabIndex >= 0 && !backdrop.contains(document.activeElement)
        ? document.activeElement : openBtn;
      isFolioOpen = false;
      if (pngPreviewWrap) { pngPreviewWrap.classList.add("hidden"); pngPreviewWrap.classList.remove("flex"); }
      syncFolioState();
      backdrop.inert = false;
      backdrop.setAttribute("aria-hidden", "false");
      backdrop.classList.remove("is-closed");
      closeBtn?.focus({preventScroll:true});
      renderAppleCardPng(cardTheme);
    };
    const closeShare = () => {
      backdrop.classList.add("is-closed");
      const target = shareReturnFocus?.isConnected && shareReturnFocus.getClientRects().length ? shareReturnFocus : openBtn;
      target?.focus({preventScroll:true});
      backdrop.inert = true;
      backdrop.setAttribute("aria-hidden", "true");
      shareReturnFocus = null;
    };

    openBtn.addEventListener("click", openShare);
    if (closeBtn) closeBtn.addEventListener("click", closeShare);
    folioEl.addEventListener("click", (e) => {
      if (isFolioOpen && e.target.closest('img[src*="wechat-qr"]')) return;
      toggleFolio();
    });
    folioEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleFolio(); }
    });
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeShare(); });
    document.addEventListener("keydown", (e) => {
      if (backdrop.classList.contains("is-closed")) return;
      if (e.key === "Escape") { e.preventDefault(); closeShare(); return; }
      if (e.key !== "Tab") return;
      const controls = [...backdrop.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(el => el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
      if (!controls.length) { e.preventDefault(); return; }
      const first = controls[0], last = controls[controls.length - 1];
      if (e.shiftKey && (document.activeElement === first || !backdrop.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !backdrop.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    });

    document.querySelectorAll(".share-theme-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        cardTheme = btn.dataset.cardTheme || "light";
        document.querySelectorAll(".share-theme-btn").forEach(b => {
          const act = b.dataset.cardTheme === cardTheme;
          b.classList.toggle("active", act);
          b.setAttribute("aria-selected", act ? "true" : "false");
        });
        syncFolioState();
        renderAppleCardPng(cardTheme);
      });
    });

    if (downloadBtn) {
      downloadBtn.addEventListener("click", async () => {
        const url = latestDataUrl || await renderAppleCardPng(cardTheme);
        if (!url) return;
        if (isWechat && pngPreviewWrap) {
          pngPreviewWrap.classList.remove("hidden");
          pngPreviewWrap.classList.add("flex");
          if (wechatHint) {
            wechatHint.textContent = "长按上方贺卡可直接转发微信好友或保存相册";
            wechatHint.classList.remove("hidden");
          }
          showToast("请长按上方贺卡保存或转发");
          return;
        }
        const a = document.createElement("a");
        a.href = url;
        a.download = `柳志锟_个人贺卡_${cardTheme === "dark" ? "深空黑" : "陶瓷白"}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        showToast("已保存个人贺卡 PNG");
      });
    }
    if (copyTextBtn) {
      copyTextBtn.addEventListener("click", () => {
        const ethosLine = Array.isArray(author.ethos) ? author.ethos.join(" · ") : "眼里有人 · 脚下有土地 · 心中有社会";
        copyText(`${author.name || "柳志锟"} / K\n${ethosLine}\n${author.statement || ""}\nhttps://liuzkk1219-ctrl.github.io/`, "已复制个人简介");
      });
    }
    if (copyUrlBtn) {
      copyUrlBtn.addEventListener("click", () => copyText("https://liuzkk1219-ctrl.github.io/", "已复制主页链接"));
    }
  }

  // ==================== EVENTS & BOOT ====================
  function initEvents() {
    document.querySelectorAll("[data-view]").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    ["desktopSegWrap","mobileSegWrap"].forEach(id => {
      const group = document.getElementById(id);
      group?.addEventListener("keydown", e => {
        if (!e.target.closest("[data-view]") || !["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        const current = VIEWS.indexOf(state.view);
        const next = e.key === "Home" ? 0 : e.key === "End" ? VIEWS.length-1 :
          (current + (e.key === "ArrowRight" ? 1 : -1) + VIEWS.length)%VIEWS.length;
        switchView(VIEWS[next]);
        group.querySelector('[data-view="'+VIEWS[next]+'"]')?.focus({preventScroll:true});
      });
    });

    document.getElementById("viewStage").addEventListener("click", (e) => {
      const projectBtn = e.target.closest("[data-project-idx]");
      if (projectBtn) {
        const next = Number(projectBtn.dataset.projectIdx);
        activateProject(next, true, true);
        return;
      }
      const slideBtn = e.target.closest("[data-slide-idx]");
      if (slideBtn) { setActiveSlide(Number(slideBtn.dataset.slideIdx)); return; }

      const dossierToggle = e.target.closest("[data-dossier-toggle]");
      if (dossierToggle) {
        const id = dossierToggle.dataset.dossierToggle;
        state.openDossierId = state.openDossierId === id ? null : id;
        syncDossier();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (!document.getElementById("searchBackdrop").classList.contains("is-closed")) return;
      if (!document.getElementById("shareBackdrop").classList.contains("is-closed")) return;
      if (state.view === "gallery" && ["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) {
        const projectBtn = e.target.closest?.("[data-project-idx]");
        if (projectBtn) {
          e.preventDefault();
          const n = projects.length;
          const pos = e.key === "Home" ? 0 : e.key === "End" ? n-1 : (state.activeProjectIdx + (e.key === "ArrowRight" ? 1 : -1) + n)%n;
          activateProject(pos,true,true);
          return;
        }
        if (!e.target.closest?.("[data-slide-idx], [data-plate-idx]")) return;
        const n = getProjectSlides(projects[state.activeProjectIdx]).length;
        if (n < 2) return;
        e.preventDefault();
        setActiveSlide(e.key === "Home" ? 0 : e.key === "End" ? n-1 : state.activeSlideIdx + (e.key === "ArrowRight" ? 1 : -1));
        document.querySelector('[data-slide-idx="'+state.activeSlideIdx+'"]')?.focus({preventScroll:true});
      }
    });

    document.addEventListener("click", (e) => {
      const projectLink = e.target.closest("a[href]");
      const p = projectLink && projects.find(p => p.url === projectLink.href);
      if(p) try { sessionStorage.setItem("k_gallery_project",p.id); } catch(_) {}
      const link = e.target.closest('a[href^="./gallery.html"]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
      if (window.CSS && CSS.supports && CSS.supports("view-transition-name: root")) return;
      e.preventDefault();
      document.body.classList.add("is-leaving");
      setTimeout(() => { window.location.href = link.href; }, 130);
    });

    window.addEventListener("popstate", () => {
      const loc = readLocation(); activateProject(loc.projectIdx,false,false);
      state.view = loc.view; syncPanePositions(true);
    });
    window.addEventListener("pageshow", () => {
      document.body.classList.remove("is-leaving");
      syncAllNavs();
    });

    document.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".pressable");
      if (!el) return;
      el.classList.add("is-pressed");
      const clear = () => el.classList.remove("is-pressed");
      window.addEventListener("pointerup", clear, { once: true });
      window.addEventListener("pointercancel", clear, { once: true });
    }, { passive: true });

    window.addEventListener("resize", () => {
      syncSegSlider("desktopSegWrap", "desktopSegSlider");
      syncSegSlider("mobileSegWrap", "mobileSegSlider");
    }, { passive: true });
  }

  function boot() {
    const hdrName = document.getElementById("hdrName");
    const footerAuthor = document.getElementById("footerAuthor");
    if (hdrName && author.name) hdrName.textContent = `${author.name} · 作品集`;
    if (footerAuthor && author.name) footerAuthor.textContent = `K · ${author.name}`;
    const loc = readLocation();
    state.activeProjectIdx = loc.projectIdx; state.view = loc.view;
    state.openDossierId = projects[loc.projectIdx]?.id || null;
    mountAllViews();
    initSpotlightSearch();
    initShareCardSheet();
    initEvents();
    if (window.MotionBits) {
      window.MotionBits.initThemeToggle("themeToggleBtn");
      /* Artwork and navigation remain static; tactile buttons still support native presses. */
      window.MotionBits.hydrate(document);
    }
    if (window.KShell) {
      window.KShell.init({
        siteId: "portfolio",
        logoSrc: "./assets/logo-k.svg",
        searchPlaceholder: "搜索作品或图纸…",
        sectionGroupTitle: "作品集视图",
        getSections: () => [
          { id: "gallery", label: "作品展示", meta: "01" },
          { id: "index", label: "项目索引", meta: "02" },
          { id: "me", label: "关于 · 名片", meta: "03" }
        ],
        getActiveSection: () => state.view,
        onSelectSection: (id) => switchView(id),
        onSearch: () => document.getElementById("openSearchBtn")?.click(),
        onShare: () => document.getElementById("shareHubBtn")?.click(),
        onToggleTheme: () => document.getElementById("themeToggleBtn")?.click(),
        sheets: [
          { backdrop: "#searchBackdrop", box: ".modal-box", onClose: () => document.getElementById("closeSearchBtn")?.click() },
          { backdrop: "#shareBackdrop", box: ".modal-box", onClose: () => document.getElementById("closeShareBtn")?.click() }
        ]
      });
    }
    setTimeout(preloadSlides, 300);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
