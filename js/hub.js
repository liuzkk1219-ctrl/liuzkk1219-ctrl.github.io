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
    el.className = "pointer-events-auto px-4 py-2 rounded-full bg-[#111111] text-white text-xs shadow-xl reveal";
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
        label: "实景航拍",
        src: p.cover,
        isAerial: true,
        href: `./gallery.html?project=${encodeURIComponent(p.id)}`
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
    projects.forEach(p => {
      getProjectSlides(p).forEach(s => {
        const img = new Image();
        img.decoding = "async";
        img.src = s.src;
      });
    });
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
    });

    updateStackPositions(slides);

    const counterEl = document.getElementById("stagePlateCounter");
    const nextCounter = `${String(normalized + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    if (counterEl) {
      if (window.MotionBits && window.MotionBits.runDecrypt) {
        window.MotionBits.runDecrypt(counterEl, nextCounter);
      } else {
        counterEl.textContent = nextCounter;
      }
    }
  }

  function bindExhibitionInteractions() {
    const stackEl = document.getElementById("plateStack");
    const loupe = document.getElementById("stageLoupe");
    if (!stackEl || !loupe) return;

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
    const drawingCount = (p.drawings || []).length;
    const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 xl:gap-14 items-center ${animClass}">
        <div class="lg:col-span-5 flex flex-col justify-center space-y-5 lg:pr-4">
          <div class="flex items-center gap-2.5 text-xs font-mono-num text-[#6e6e73]">
            <span class="px-2.5 py-1 rounded-full bg-white border border-black/[0.08] text-[#111111] font-semibold" data-decrypt data-decrypt-hover>${esc(p.folio || "01")}</span>
            <span data-decrypt>${esc(p.year)}</span>
            <span class="opacity-35">/</span>
            <span>${esc(p.location || "")}</span>
          </div>

          <div class="space-y-3">
            <h1 class="font-display text-3xl sm:text-5xl xl:text-[54px] font-bold text-[#111111] leading-[1.12]" data-split>${esc(p.title)}</h1>
            <p class="text-[15px] sm:text-base text-[#515154] leading-[1.7] max-w-md">${esc(p.subtitle)}</p>
            ${(p.tags && p.tags.length) ? `
              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                ${p.tags.map(t => `<span class="px-2.5 py-0.5 rounded-full border border-black/[0.09] bg-white/65 text-[11px] text-[#515154]">${esc(t)}</span>`).join("")}
              </div>
            ` : ""}
          </div>

          ${slides.length > 1 ? `
            <div class="flex flex-wrap items-center gap-2 pt-1" role="tablist" aria-label="切换预览图版">
              ${slides.map((s, si) => `
                <button type="button" data-slide-idx="${si}" class="preview-pill pressable ${si === state.activeSlideIdx ? "active" : ""}" role="tab" aria-selected="${si === state.activeSlideIdx ? "true" : "false"}">${esc(s.label)}</button>
              `).join("")}
            </div>
          ` : ""}

          <div class="pt-1 flex flex-wrap items-center gap-3">
            ${drawingCount > 0 ? `
              <a href="${galleryUrl}" data-magnet class="pressable inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-neutral-800 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]">
                <span>设计图纸画廊</span>
                <span class="font-mono-num text-xs opacity-65">${drawingCount}</span>
              </a>
            ` : ""}
            <a href="${esc(p.url)}" data-magnet class="pressable inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-black/12 text-[#111111] text-sm font-medium hover:border-black/30">
              <span>专题网站</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        <div class="lg:col-span-7">
          <div class="plate-stack-wrap">
            <div id="plateStack" class="plate-stack" aria-label="${esc(p.title)} 图版牌堆">
              ${slides.map((s, si) => {
                const rel = (si - state.activeSlideIdx + total) % total;
                const pos = rel <= 2 ? String(rel) : "hidden";
                return `
                  <a href="${esc(s.href)}" class="plate-card block" data-plate-idx="${si}" data-stack-pos="${pos}" aria-label="${esc(p.title)} - ${esc(s.label)}">
                    <img src="${esc(s.src)}" alt="${esc(p.title)} - ${esc(s.label)}" class="stage-img ${s.isAerial ? "is-aerial" : "object-top"}" />
                    <div class="absolute inset-0 bg-gradient-to-t from-black/36 via-transparent to-transparent pointer-events-none"></div>
                    <div class="absolute inset-x-4 sm:inset-x-5 bottom-4 flex items-center justify-between gap-3 pointer-events-none">
                      <span class="px-3 py-1 rounded-full bg-white/92 backdrop-blur text-xs font-medium text-[#111111]">${esc(s.label)}</span>
                      <span class="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur text-[11px] font-mono-num text-white/90">${String(si + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span>
                    </div>
                  </a>
                `;
              }).join("")}
              <div id="stageLoupe" aria-hidden="true"></div>
            </div>
            <div class="sr-only" id="stagePlateCounter">${String(state.activeSlideIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== VIEW 2: PHYSICAL ARCHIVE DOSSIER DRAWER ====================
  function renderIndexView(animClass) {
    return `
      <div class="w-full max-w-4xl mx-auto space-y-3.5 ${animClass}">
        ${projects.map((p, idx) => {
          const isOpen = state.openDossierId === p.id;
          const drawingCount = (p.drawings || []).length;
          const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;
          return `
            <div class="dossier-row ${isOpen ? "is-open" : ""}" data-dossier-id="${esc(p.id)}">
              <button type="button" data-dossier-toggle="${esc(p.id)}" class="w-full p-5 sm:px-7 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer">
                <div class="flex items-baseline sm:items-center gap-4 sm:gap-6 min-w-0">
                  <span class="font-mono-num text-sm font-semibold text-[#6e6e73] shrink-0" data-decrypt>${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2.5">
                      <h2 class="font-display text-lg sm:text-2xl font-bold text-[#111111]" data-split>${esc(p.title)}</h2>
                      <span class="font-mono-num text-xs text-[#6e6e73]" data-decrypt>${esc(p.year)}</span>
                    </div>
                    <p class="text-xs sm:text-sm text-[#6e6e73] mt-0.5 truncate">${esc(p.subtitle)}</p>
                  </div>
                </div>
                <span class="dossier-plus w-8 h-8 rounded-full bg-[#f2f2f5] text-[#111111] flex items-center justify-center text-base font-light shrink-0">+</span>
              </button>

              <div class="dossier-drawer">
                <div class="dossier-drawer-inner">
                  <div class="px-5 sm:px-7 pb-6 pt-1 border-t border-black/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <a href="${galleryUrl}" class="sm:col-span-5 block rounded-2xl overflow-hidden bg-[#ececef] aspect-[16/10] group">
                      <img src="${esc(p.cover)}" alt="${esc(p.title)}" class="w-full h-full object-cover grayscale contrast-105 group-hover:scale-105 transition duration-500" />
                    </a>
                    <div class="sm:col-span-7 flex flex-col justify-between gap-4">
                      <div class="space-y-2">
                        <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-[#6e6e73]">
                          <span>${esc(p.location || "")}</span>
                          <span>·</span>
                          <span>${drawingCount} 张 A1 图纸</span>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                          ${(p.tags || []).map(t => `<span class="px-2.5 py-0.5 rounded-full bg-[#f2f2f5] text-[#424245] text-[11px]">${esc(t)}</span>`).join("")}
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-2.5">
                        ${drawingCount > 0 ? `<a href="${galleryUrl}" data-magnet class="pressable px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800">设计图纸画廊 (${drawingCount})</a>` : ""}
                        <a href="${esc(p.url)}" data-magnet class="pressable px-4 py-2 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-medium hover:bg-[#e5e5ea]">专题网站 ↗</a>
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

  // ==================== VIEW 3: 3D FLIPPABLE PHYSICAL MONOCHROME CARD ====================
  function renderMeView(animClass) {
    const keywords = Array.isArray(author.keywords) ? author.keywords : ["画图", "调研", "做网页"];
    const schoolParts = String(author.school || "厦门大学嘉庚学院 · 风景园林").split("·").map(s => s.trim()).filter(Boolean);
    return `
      <div class="w-full flex flex-col items-center justify-center ${animClass}">
        <div class="id-card-scene">
          <div id="idCardTilt" class="id-card-tilt">
            <div id="idCardFlipper" class="id-card-flipper ${state.cardFlipped ? "is-flipped" : ""}" role="button" tabindex="0" aria-label="翻转名片">
              <!-- FRONT FACE (Obsidian Swiss Architectural Stock) -->
              <div class="id-card-face id-card-front">
                <div class="id-card-frame" aria-hidden="true"></div>
                <div class="id-card-glare" aria-hidden="true"></div>

                <div class="relative z-10 flex items-start justify-between gap-3">
                  <div id="cardKXray" class="k-xray-box" aria-label="K 标志">
                    <img src="./assets/logo-k.svg" alt="K Logo" class="w-full h-full object-cover" />
                    <svg class="k-xray-overlay" viewBox="0 0 84 84" fill="none">
                      <path d="M21 0V84M42 0V84M63 0V84M0 21H84M0 42H84M0 63H84" stroke="rgba(255,255,255,0.34)" stroke-width="0.8" stroke-dasharray="2 2"/>
                      <path d="M28 42L64 6M28 42L64 78" stroke="#ffffff" stroke-width="1.1" stroke-dasharray="3 2"/>
                    </svg>
                  </div>
                  <div class="text-right font-mono-num leading-snug">
                    <div class="text-[11px] tracking-[0.2em] text-white/75" data-decrypt>2026</div>
                    <div class="text-[10px] tracking-[0.16em] text-white/38 mt-0.5" data-decrypt data-decrypt-hover>${esc(author.id || "LSA23007")}</div>
                  </div>
                </div>

                <div class="relative z-10 space-y-2.5 my-3">
                  <div class="flex items-baseline gap-2.5">
                    <h1 class="font-display text-[28px] sm:text-[34px] font-bold tracking-[-0.02em] text-white leading-none" data-split>${esc(author.name || "柳志锟")}</h1>
                    <span class="font-mono-num text-sm tracking-[0.14em] text-white/38">/ K</span>
                  </div>
                  <p class="text-[13px] sm:text-[14px] text-white/74 leading-[1.75] max-w-[330px]">${esc(author.statement || "风景园林在读，用画图与网页记录真实的空间边界。")}</p>
                </div>

                <div class="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.1]">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    ${keywords.map(k => `<span class="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/[0.04] text-[11px] tracking-[0.04em] text-white/82">${esc(k)}</span>`).join("")}
                  </div>
                  <span class="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center text-[11px] text-white/55 font-mono-num shrink-0" aria-hidden="true">⇄</span>
                </div>
              </div>

              <!-- BACK FACE (Architectural Cotton Stock) -->
              <div class="id-card-face id-card-back">
                <div class="id-card-frame" aria-hidden="true"></div>
                <div class="id-card-glare" aria-hidden="true"></div>

                <div class="relative z-10 flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[11px] tracking-[0.16em] font-semibold text-[#111111]" data-decrypt>${esc(author.enName || "K · LIU ZHIKUN")}</span>
                  <div class="flex items-center gap-2 font-mono-num text-[10px] tracking-[0.12em] text-[#86868b]">
                    <span data-decrypt data-decrypt-hover>24.37°N 118.04°E</span>
                    <span class="w-6 h-6 rounded-full border border-black/12 flex items-center justify-center text-[#515154]" aria-hidden="true">⇄</span>
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-4 sm:gap-5 my-3">
                  <div class="p-1.5 rounded-2xl bg-white border border-black/10 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.22)] shrink-0">
                    <img src="./assets/hub-qr.png" alt="作品集二维码" class="w-20 h-20 sm:w-24 sm:h-24 rounded-lg block" />
                  </div>
                  <div class="w-px h-16 bg-black/[0.08] shrink-0" aria-hidden="true"></div>
                  <div class="space-y-1.5 min-w-0">
                    <div class="text-[14px] sm:text-[15px] font-bold tracking-tight text-[#111111] truncate">${esc(schoolParts[0] || "厦门大学嘉庚学院")}</div>
                    ${schoolParts[1] ? `<div class="text-xs text-[#515154]">${esc(schoolParts[1])}</div>` : ""}
                    <div class="text-[11px] font-mono-num text-[#86868b] truncate pt-0.5">liuzkk1219-ctrl.github.io</div>
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-2 pt-3 border-t border-black/[0.08]">
                  <button id="cardCopyBioBtn" type="button" data-magnet class="pressable flex-1 py-2 px-3 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer">复制简介</button>
                  <button id="cardOpenShareBtn" type="button" data-magnet class="pressable py-2 px-4 rounded-full bg-white border border-black/12 text-[#111111] text-xs font-medium hover:border-black/30 cursor-pointer">保存名片</button>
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
        copyText(`${author.name || "柳志锟"} / K — ${author.statement || ""}\nhttps://liuzkk1219-ctrl.github.io/`, "已复制个人简介");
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
    function applyTilt(clientX, clientY) {
      const r = tiltEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (clientX - r.left) / r.width;
      const py = (clientY - r.top) / r.height;
      tiltEl.classList.add("is-tilting");
      tiltEl.style.transform = `rotateX(${((0.5 - py) * 10).toFixed(2)}deg) rotateY(${((px - 0.5) * 12).toFixed(2)}deg)`;
      tiltEl.querySelectorAll(".id-card-glare").forEach(g => {
        g.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
        g.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
      });
    }
    function resetTilt() {
      tiltEl.classList.remove("is-tilting");
      tiltEl.style.transform = "rotateX(0deg) rotateY(0deg)";
    }

    flipper.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" || e.buttons > 0) applyTilt(e.clientX, e.clientY);
    });
    flipper.addEventListener("pointerleave", resetTilt);
    flipper.addEventListener("pointerdown", (e) => {
      startX = e.clientX;
      startY = e.clientY;
      swiped = false;
    });
    function toggleFlip() {
      state.cardFlipped = !state.cardFlipped;
      flipper.classList.toggle("is-flipped", state.cardFlipped);
      if (state.cardFlipped && window.MotionBits && window.MotionBits.decryptText) {
        const back = flipper.querySelector(".id-card-back");
        if (back) setTimeout(() => window.MotionBits.decryptText(back), 180);
      }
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

  // ==================== MASTER VIEW ROUTER ====================
  function renderView() {
    const stage = document.getElementById("viewStage");
    if (!stage) return;

    const prevIdx = VIEWS.indexOf(state.prevView);
    const nextIdx = VIEWS.indexOf(state.view);
    const animClass = state.prevView === state.view
      ? "view-enter-depth"
      : (nextIdx > prevIdx ? "view-enter-right" : "view-enter-left");

    if (state.view === "gallery") {
      stage.innerHTML = renderGalleryView(animClass);
      bindExhibitionInteractions();
    } else if (state.view === "index") {
      stage.innerHTML = renderIndexView(animClass);
    } else {
      stage.innerHTML = renderMeView(animClass);
      bindMeCardInteractions();
    }
    if (window.MotionBits && window.MotionBits.hydrate) {
      window.MotionBits.hydrate(stage);
    }
    syncAllNavs();
  }

  function switchView(nextView) {
    if (!VIEWS.includes(nextView) || nextView === state.view) return;
    state.prevView = state.view;
    state.view = nextView;
    renderView();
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
        const hay = [p.title, p.subtitle, p.year, p.location, (p.tags || []).join(" ")].join(" ").toLowerCase();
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
        resultsEl.innerHTML = `<div class="py-8 text-center text-xs text-[#6e6e73]">没有找到匹配内容</div>`;
        return;
      }
      resultsEl.innerHTML = items.map((it, i) => `
        <a href="${esc(it.url)}" class="block px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 transition ${
          i === activeIdx ? "bg-[#111111] text-white" : "hover:bg-[#f5f5f7] text-[#111111]"
        }">
          <div class="min-w-0">
            <div class="text-sm font-semibold truncate">${esc(it.title)}</div>
            <div class="text-xs truncate ${i === activeIdx ? "text-white/65" : "text-[#6e6e73]"}">${esc(it.sub)}</div>
          </div>
          <span class="shrink-0 text-[11px] font-mono-num px-2.5 py-0.5 rounded-full ${
            i === activeIdx ? "bg-white/15 text-white" : "bg-[#f2f2f5] text-[#515154]"
          }">${esc(it.badge)}</span>
        </a>
      `).join("");
    }

    const open = () => { backdrop.classList.remove("is-closed"); input.value = ""; activeIdx = 0; items = build(""); render(); setTimeout(() => input.focus(), 40); };
    const close = () => backdrop.classList.add("is-closed");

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
      else if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = (activeIdx + 1) % Math.max(1, items.length); render(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = (activeIdx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); render(); }
      else if (e.key === "Enter" && items[activeIdx]) { e.preventDefault(); window.location.href = items[activeIdx].url; }
    });
  }

  // ==================== SHARE CARD SHEET (LIGHT/DARK PNG) ====================
  function initShareCardSheet() {
    const backdrop = document.getElementById("shareBackdrop");
    const openBtn = document.getElementById("shareHubBtn");
    const closeBtn = document.getElementById("closeShareBtn");
    const cardImg = document.getElementById("shareCardImg");
    const downloadBtn = document.getElementById("downloadCardBtn");
    const copyTextBtn = document.getElementById("copyWechatTextBtn");
    const copyUrlBtn = document.getElementById("copyHubUrlBtn");
    const wechatHint = document.getElementById("shareWechatHint");
    if (!backdrop || !openBtn || !cardImg) return;

    let cardTheme = "light";
    let latestDataUrl = "";
    const isWechat = /MicroMessenger/i.test(navigator.userAgent || "");
    if (wechatHint && isWechat) {
      wechatHint.textContent = "长按卡片转发或保存";
      wechatHint.classList.remove("hidden");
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

    function wrapText(ctx, text, x, y, maxW, lh, maxL) {
      const chars = Array.from(String(text || ""));
      let line = "", cy = y, cnt = 0;
      for (let i = 0; i < chars.length; i++) {
        const test = line + chars[i];
        if (ctx.measureText(test).width > maxW && line) {
          cnt++;
          if (maxL && cnt >= maxL) { ctx.fillText(line.slice(0, -1) + "…", x, cy); return; }
          ctx.fillText(line, x, cy);
          line = chars[i];
          cy += lh;
        } else line = test;
      }
      if (line) ctx.fillText(line, x, cy);
    }

    async function renderShareCard(theme) {
      const W = 780, H = 1080;
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      const isDark = theme === "dark";
      const bg = isDark ? "#111111" : "#ffffff";
      const fg = isDark ? "#f5f5f7" : "#111111";
      const sub = isDark ? "#a1a1a6" : "#515154";
      const muted = isDark ? "#6e6e73" : "#86868b";
      const hairline = isDark ? "rgba(255,255,255,0.14)" : "rgba(17,17,17,0.12)";
      const pad = 56;

      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = hairline; ctx.lineWidth = 1.5; ctx.strokeRect(24, 24, W - 48, H - 48);

      const logoImg = await loadImage("./assets/logo-k.svg");
      if (logoImg) ctx.drawImage(logoImg, pad, 54, 50, 50);

      ctx.fillStyle = fg; ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText("K · " + (author.name || "柳志锟"), pad + 66, 76);
      ctx.fillStyle = muted; ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("PORTFOLIO · 2026", pad + 66, 98);

      const coverImg = await loadImage((projects[0] && projects[0].cover) || "./assets/cover-01.jpg");
      const imgX = pad, imgY = 140, imgW = W - pad * 2, imgH = 320;
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 20);
      ctx.clip();
      ctx.fillStyle = isDark ? "#1c1c1e" : "#ececef"; ctx.fillRect(imgX, imgY, imgW, imgH);
      if (coverImg) {
        const sc = Math.max(imgW / coverImg.width, imgH / coverImg.height);
        const dw = coverImg.width * sc, dh = coverImg.height * sc;
        ctx.filter = isDark ? "grayscale(100%) contrast(1.16) brightness(0.8)" : "grayscale(100%) contrast(1.08) brightness(0.97)";
        ctx.drawImage(coverImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
        ctx.filter = "none";
      }
      ctx.restore();

      ctx.fillStyle = fg; ctx.font = '700 44px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText((author.name || "柳志锟") + " / K", pad, 540);
      ctx.fillStyle = sub; ctx.font = '400 24px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      wrapText(ctx, author.statement || "", pad, 598, W - pad * 2, 40, 3);

      const footY = 826;
      ctx.strokeStyle = hairline; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad, footY); ctx.lineTo(W - pad, footY); ctx.stroke();

      ctx.fillStyle = fg; ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText(author.school || "厦门大学嘉庚学院 · 风景园林", pad, footY + 60);
      ctx.fillStyle = muted; ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("https://liuzkk1219-ctrl.github.io/", pad, footY + 96);
      ctx.fillStyle = sub; ctx.font = '400 16px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText("长按识别二维码 · 浏览作品与高清图纸", pad, footY + 136);

      const qrImg = await loadImage("./assets/hub-qr.png");
      const qrBox = 166, qrX = W - pad - qrBox, qrY = footY + 28;
      drawRoundedRect(ctx, qrX, qrY, qrBox, qrBox, 16);
      ctx.fillStyle = "#ffffff"; ctx.fill();
      ctx.strokeStyle = hairline; ctx.lineWidth = 1.5; ctx.stroke();
      if (qrImg) ctx.drawImage(qrImg, qrX + 10, qrY + 10, qrBox - 20, qrBox - 20);

      latestDataUrl = cv.toDataURL("image/png");
      cardImg.src = latestDataUrl;
    }

    const openShare = () => { backdrop.classList.remove("is-closed"); renderShareCard(cardTheme); };
    const closeShare = () => backdrop.classList.add("is-closed");

    openBtn.addEventListener("click", openShare);
    if (closeBtn) closeBtn.addEventListener("click", closeShare);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeShare(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !backdrop.classList.contains("is-closed")) closeShare(); });

    document.querySelectorAll(".share-theme-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        cardTheme = btn.dataset.cardTheme || "light";
        document.querySelectorAll(".share-theme-btn").forEach(b => {
          const act = b.dataset.cardTheme === cardTheme;
          b.classList.toggle("active", act);
          b.setAttribute("aria-selected", act ? "true" : "false");
        });
        renderShareCard(cardTheme);
      });
    });

    if (downloadBtn) {
      downloadBtn.addEventListener("click", () => {
        if (!latestDataUrl) return;
        if (isWechat) { showToast("请长按上方卡片直接保存或转发"); return; }
        const a = document.createElement("a");
        a.href = latestDataUrl;
        a.download = `K_柳志锟作品集_${cardTheme === "dark" ? "黑卡" : "白卡"}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        showToast("已保存黑白分享卡片");
      });
    }
    if (copyTextBtn) {
      copyTextBtn.addEventListener("click", () => {
        copyText(`${author.name || "柳志锟"} / K — ${author.statement || ""}\nhttps://liuzkk1219-ctrl.github.io/`, "已复制微信文案");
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

    document.getElementById("viewStage").addEventListener("click", (e) => {
      const slideBtn = e.target.closest("[data-slide-idx]");
      if (slideBtn) { setActiveSlide(Number(slideBtn.dataset.slideIdx)); return; }

      const dossierToggle = e.target.closest("[data-dossier-toggle]");
      if (dossierToggle) {
        const id = dossierToggle.dataset.dossierToggle;
        state.openDossierId = state.openDossierId === id ? null : id;
        document.querySelectorAll(".dossier-row").forEach(row => {
          row.classList.toggle("is-open", row.dataset.dossierId === state.openDossierId);
        });
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (!document.getElementById("searchBackdrop").classList.contains("is-closed")) return;
      if (!document.getElementById("shareBackdrop").classList.contains("is-closed")) return;
      if (state.view === "gallery") {
        if (e.key === "ArrowRight") setActiveSlide(state.activeSlideIdx + 1);
        else if (e.key === "ArrowLeft") setActiveSlide(state.activeSlideIdx - 1);
      }
    });

    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="./gallery.html"]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
      e.preventDefault();
      document.body.classList.add("is-leaving");
      setTimeout(() => { window.location.href = link.href; }, 160);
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
    });
  }

  function boot() {
    const hdrName = document.getElementById("hdrName");
    const footerAuthor = document.getElementById("footerAuthor");
    if (hdrName && author.name) hdrName.textContent = author.name;
    if (footerAuthor && author.name) footerAuthor.textContent = `K · ${author.name}`;
    renderView();
    initSpotlightSearch();
    initShareCardSheet();
    initEvents();
    if (window.MotionBits) {
      window.MotionBits.initClickSpark();
      window.MotionBits.hydrate(document);
    }
    setTimeout(preloadSlides, 300);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
