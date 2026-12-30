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
    const captionEl = document.getElementById("stagePlateCaption");
    const nextCounter = `${String(normalized + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    if (captionEl && slides[normalized]) captionEl.textContent = slides[normalized].label;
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
    const activeSlide = slides[state.activeSlideIdx] || slides[0] || { label: "" };
    const drawingCount = (p.drawings || []).length;
    const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 xl:gap-14 items-center ${animClass}">
        <!-- Editorial Column (Second on Mobile so Artwork Leads Visually, First on Desktop) -->
        <div class="order-2 lg:order-1 lg:col-span-5 xl:col-span-4 flex flex-col justify-center space-y-5 lg:pr-2">
          <div class="flex items-center gap-2.5 text-[11px] font-mono-num tracking-[0.08em] ink-muted">
            <span class="ink-primary font-semibold" data-decrypt data-decrypt-hover>${esc(p.folio || "01")}</span>
            <span class="opacity-35">·</span>
            <span data-decrypt>${esc(p.year)}</span>
            <span class="opacity-35">/</span>
            <span>${esc(p.location || "")}</span>
          </div>

          <div class="space-y-3">
            <h1 class="font-serif-display text-[30px] sm:text-[42px] xl:text-[48px] font-semibold ink-primary leading-[1.16]" data-split>${esc(p.title)}</h1>
            <p class="text-[14px] sm:text-[15px] ink-secondary leading-[1.78] max-w-sm">${esc(p.subtitle)}</p>
          </div>

          ${slides.length > 1 ? `
            <div class="flex flex-wrap items-center gap-5 pt-1 hairline-b" role="tablist" aria-label="切换预览图版">
              ${slides.map((s, si) => `
                <button type="button" data-slide-idx="${si}" class="plate-tab ${si === state.activeSlideIdx ? "active" : ""}" role="tab" aria-selected="${si === state.activeSlideIdx ? "true" : "false"}">
                  <span class="font-mono-num text-[10px] opacity-55">0${si + 1}</span>
                  <span>${esc(s.label)}</span>
                </button>
              `).join("")}
            </div>
          ` : ""}

          <div class="pt-1 flex flex-wrap items-center gap-3">
            ${drawingCount > 0 ? `
              <a href="${galleryUrl}" data-magnet class="pressable btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium">
                <span>设计图纸画廊</span>
                <span class="font-mono-num text-xs opacity-65">${drawingCount}</span>
              </a>
            ` : ""}
            <a href="${esc(p.url)}" data-magnet class="pressable btn-ghost inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13px] font-medium">
              <span>专题网站</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        <!-- Artwork-First Pure Plate Stack (Zero Overlaid Badges) -->
        <div class="order-1 lg:order-2 lg:col-span-7 xl:col-span-8">
          <div class="plate-stack-wrap">
            <div id="plateStack" class="plate-stack" aria-label="${esc(p.title)} 图版牌堆">
              ${slides.map((s, si) => {
                const rel = (si - state.activeSlideIdx + total) % total;
                const pos = rel <= 2 ? String(rel) : "hidden";
                return `
                  <a href="${esc(s.href)}" class="plate-card block" data-plate-idx="${si}" data-stack-pos="${pos}" aria-label="${esc(p.title)} - ${esc(s.label)}">
                    <img src="${esc(s.src)}" alt="${esc(p.title)} - ${esc(s.label)}" class="stage-img ${s.isAerial ? "is-aerial" : "object-top"}" />
                  </a>
                `;
              }).join("")}
              <div id="stageLoupe" aria-hidden="true"></div>
            </div>
          </div>

          <div class="mt-2.5 pr-4 flex items-center justify-between text-[11px] font-mono-num ink-muted">
            <span id="stagePlateCaption" class="tracking-[0.04em]">${esc(activeSlide.label)}</span>
            <span id="stagePlateCounter" data-decrypt>${String(state.activeSlideIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span>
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
                  <span class="font-mono-num text-sm font-semibold ink-muted shrink-0" data-decrypt>${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-baseline gap-2.5">
                      <h2 class="font-serif-display text-lg sm:text-2xl font-semibold ink-primary" data-split>${esc(p.title)}</h2>
                      <span class="font-mono-num text-xs ink-muted" data-decrypt>${esc(p.year)}</span>
                    </div>
                    <p class="text-xs sm:text-sm ink-muted mt-1 truncate">${esc(p.subtitle)}</p>
                  </div>
                </div>
                <span class="dossier-plus w-8 h-8 rounded-full flex items-center justify-center text-base font-light shrink-0">+</span>
              </button>

              <div class="dossier-drawer">
                <div class="dossier-drawer-inner">
                  <div class="px-5 sm:px-7 pb-6 pt-4 hairline-t grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <a href="${galleryUrl}" class="sm:col-span-5 block rounded-[14px] overflow-hidden aspect-[16/10] group" style="background: var(--surface-muted);">
                      <img src="${esc(p.cover)}" alt="${esc(p.title)}" class="w-full h-full object-cover grayscale contrast-105 group-hover:scale-105 transition duration-500" />
                    </a>
                    <div class="sm:col-span-7 flex flex-col justify-between gap-4">
                      <div class="space-y-2.5">
                        <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono-num ink-muted">
                          <span>${esc(p.location || "")}</span>
                          <span>·</span>
                          <span>${drawingCount} 张 A1 图纸</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-3 text-[11px] ink-secondary">
                          ${(p.tags || []).map((t, ti) => `${ti > 0 ? '<span class="opacity-30">/</span>' : ""}<span>${esc(t)}</span>`).join("")}
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center gap-2.5">
                        ${drawingCount > 0 ? `<a href="${galleryUrl}" data-magnet class="pressable btn-primary px-4 py-2 rounded-full text-xs font-medium">设计图纸画廊 (${drawingCount})</a>` : ""}
                        <a href="${esc(p.url)}" data-magnet class="pressable btn-muted px-4 py-2 rounded-full text-xs font-medium">专题网站 ↗</a>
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

  // ==================== VIEW 3: SCULPTURAL DEBROSSED MONOCHROME CARD ====================
  function renderMeView(animClass) {
    const keywords = Array.isArray(author.keywords) ? author.keywords : ["画图", "调研", "做网页"];
    const ethos = Array.isArray(author.ethos) ? author.ethos : ["眼里有人", "脚下有土地", "心中有社会"];
    const schoolParts = String(author.school || "厦门大学嘉庚学院 · 风景园林").split("·").map(s => s.trim()).filter(Boolean);
    const wechatName = author.wechat || "柳kk";
    return `
      <div class="w-full flex flex-col items-center justify-center ${animClass}">
        <div class="id-card-scene">
          <div id="idCardTilt" class="id-card-tilt">
            <div id="idCardFlipper" class="id-card-flipper ${state.cardFlipped ? "is-flipped" : ""}" role="button" tabindex="0" aria-label="翻转名片">
              <!-- FRONT FACE (Sculptural Obsidian Architectural Stock) -->
              <div class="id-card-face id-card-front">
                <div class="id-card-frame" aria-hidden="true"></div>
                <div class="id-card-glare" aria-hidden="true"></div>
                <!-- Large Cropped 7px Origami K Blind-Debossed Relief Watermark -->
                <svg class="id-card-watermark" viewBox="0 0 84 84" fill="none" aria-hidden="true">
                  <path d="M18 10V74" stroke="#ffffff" stroke-width="7" stroke-linecap="square"/>
                  <path d="M62 12L26 42L62 72" stroke="#ffffff" stroke-width="7" stroke-linecap="square" stroke-linejoin="miter"/>
                  <path d="M26 42L62 12" stroke="rgba(255,255,255,0.45)" stroke-width="1" stroke-dasharray="3 3"/>
                </svg>

                <div class="relative z-10 flex items-start justify-between gap-3">
                  <div id="cardKXray" class="k-xray-box" aria-label="K 标志">
                    <img src="./assets/logo-k.svg" alt="K Logo" class="w-full h-full object-cover" />
                    <svg class="k-xray-overlay" viewBox="0 0 84 84" fill="none">
                      <path d="M21 0V84M42 0V84M63 0V84M0 21H84M0 42H84M0 63H84" stroke="rgba(255,255,255,0.34)" stroke-width="0.8" stroke-dasharray="2 2"/>
                      <path d="M28 42L64 6M28 42L64 78" stroke="#ffffff" stroke-width="1.1" stroke-dasharray="3 2"/>
                    </svg>
                  </div>

                  <div class="flex items-start gap-3">
                    <div class="text-right font-mono-num leading-snug">
                      <div class="text-[11px] tracking-[0.2em] text-white/78" data-decrypt>2026</div>
                      <div class="text-[10px] tracking-[0.16em] text-white/38 mt-0.5" data-decrypt data-decrypt-hover>${esc(author.id || "LSA23007")}</div>
                    </div>
                    <div class="id-card-vertical font-serif-display text-[10px] text-white/38 border-l border-white/12 pl-2 py-0.5 hidden sm:block">风景园林</div>
                  </div>
                </div>

                <div class="relative z-10 space-y-3 my-3">
                  <div class="flex items-baseline gap-2.5">
                    <h1 class="font-serif-display deboss-on-dark text-[30px] sm:text-[36px] font-semibold text-white leading-none" data-split>${esc(author.name || "柳志锟")}</h1>
                    <span class="font-mono-num text-xs sm:text-sm tracking-[0.14em] text-white/38">/ K</span>
                  </div>

                  <div class="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] font-serif-display tracking-[0.08em] text-white/92 pl-2.5 border-l border-white/25">
                    ${ethos.map((e, ei) => `${ei > 0 ? '<span class="opacity-35 font-sans">·</span>' : ""}<span>${esc(e)}</span>`).join("")}
                  </div>

                  <p class="text-[12.5px] sm:text-[13.5px] text-white/64 leading-[1.76] max-w-[350px]">${esc(author.statement || "风景园林在读，以场地调研为起点，用空间图纸与数字界面记录公共生活。")}</p>
                </div>

                <div class="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.1]">
                  <div class="flex items-center gap-2.5 text-[11px] tracking-[0.06em] text-white/70">
                    ${keywords.map((k, ki) => `${ki > 0 ? '<span class="opacity-30">·</span>' : ""}<span>${esc(k)}</span>`).join("")}
                  </div>
                  <span class="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center text-[11px] text-white/55 font-mono-num shrink-0" aria-hidden="true">⇄</span>
                </div>
              </div>

              <!-- BACK FACE (Warm Archival Cotton Stock + Real WeChat QR) -->
              <div class="id-card-face id-card-back">
                <div class="id-card-frame" aria-hidden="true"></div>
                <div class="id-card-glare" aria-hidden="true"></div>

                <div class="relative z-10 flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[11px] tracking-[0.16em] font-semibold text-[#111111]" data-decrypt>${esc(author.enName || "K · LIU ZHIKUN")}</span>
                  <div class="flex items-center gap-2 font-mono-num text-[10px] tracking-[0.12em] text-[#86868b]">
                    <span data-decrypt data-decrypt-hover>${esc(author.coords || "24.37°N 118.04°E")}</span>
                    <span class="w-6 h-6 rounded-full border border-black/12 flex items-center justify-center text-[#515154]" aria-hidden="true">⇄</span>
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-4 sm:gap-5 my-3">
                  <div class="p-1.5 rounded-2xl bg-white border border-black/10 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.22)] shrink-0">
                    <img src="./assets/wechat-qr.png" alt="柳kk 微信二维码" class="w-24 h-24 sm:w-28 sm:h-28 rounded-lg block select-auto" />
                  </div>
                  <div class="w-px h-20 bg-black/[0.08] shrink-0" aria-hidden="true"></div>
                  <div class="space-y-1.5 min-w-0">
                    <div class="font-serif-display text-[15px] sm:text-[16px] font-semibold text-[#111111] truncate">微信 · ${esc(wechatName)}</div>
                    <div class="text-xs text-[#48484c] truncate">${esc(schoolParts[0] || "厦门大学嘉庚学院")}${schoolParts[1] ? ` · ${esc(schoolParts[1])}` : ""}</div>
                    <div class="text-[11px] font-mono-num text-[#86868b] truncate pt-0.5">liuzkk1219-ctrl.github.io</div>
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-2 pt-3 border-t border-black/[0.08]">
                  <button id="cardCopyBioBtn" type="button" data-magnet class="pressable flex-1 py-2 px-3 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer">复制简介</button>
                  <button id="cardOpenShareBtn" type="button" data-magnet class="pressable py-2 px-4 rounded-full bg-white border border-black/12 text-[#111111] text-xs font-medium hover:border-black/30 cursor-pointer">折纸贺卡</button>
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

  // ==================== 3D GATEFOLD ORIGAMI GREETING CARD SHEET ====================
  function initShareCardSheet() {
    const backdrop = document.getElementById("shareBackdrop");
    const openBtn = document.getElementById("shareHubBtn");
    const closeBtn = document.getElementById("closeShareBtn");
    const origamiCard = document.getElementById("origamiCard");
    const toggleOrigamiBtn = document.getElementById("toggleOrigamiBtn");
    const pngPreviewWrap = document.getElementById("sharePngPreviewWrap");
    const cardImg = document.getElementById("shareCardImg");
    const downloadBtn = document.getElementById("downloadCardBtn");
    const copyTextBtn = document.getElementById("copyWechatTextBtn");
    const copyUrlBtn = document.getElementById("copyHubUrlBtn");
    const wechatHint = document.getElementById("shareWechatHint");
    if (!backdrop || !openBtn || !origamiCard) return;

    let cardTheme = "light";
    let isOrigamiOpen = false;
    let latestDataUrl = "";
    const isWechat = /MicroMessenger/i.test(navigator.userAgent || "");

    function syncOrigamiState() {
      origamiCard.classList.toggle("is-open", isOrigamiOpen);
      origamiCard.classList.toggle("paper-dark", cardTheme === "dark");
      origamiCard.classList.toggle("paper-light", cardTheme !== "dark");
      if (toggleOrigamiBtn) toggleOrigamiBtn.textContent = isOrigamiOpen ? "合上" : "展开";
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

    async function renderOrigamiPng(theme) {
      const W = 1200, H = 820;
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      const isDark = theme === "dark";
      const paper = isDark ? "#141417" : "#f6f5f1";
      const fg = isDark ? "#f5f5f7" : "#141416";
      const sub = isDark ? "#b0b0b6" : "#48484c";
      const muted = isDark ? "#7c7c84" : "#86868b";
      const line = isDark ? "rgba(255,255,255,0.12)" : "rgba(17,17,17,0.1)";
      const ethos = Array.isArray(author.ethos) ? author.ethos : ["眼里有人", "脚下有土地", "心中有社会"];

      // Specialty archival paper fill
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, W, H);

      // Center vertical origami valley-fold shading
      const foldGrad = ctx.createLinearGradient(W * 0.45, 0, W * 0.55, 0);
      foldGrad.addColorStop(0, "rgba(0,0,0,0)");
      foldGrad.addColorStop(0.49, isDark ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.06)");
      foldGrad.addColorStop(0.51, isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.6)");
      foldGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = foldGrad;
      ctx.fillRect(W * 0.45, 0, W * 0.1, H);

      // Subtle diagonal 45° origami fold creases + outer architectural frame
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(32, 32, W - 64, H - 64);

      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(W / 2, 32); ctx.lineTo(W / 2, H - 32);
      ctx.moveTo(32, 32); ctx.lineTo(W / 2, H / 2);
      ctx.moveTo(32, H - 32); ctx.lineTo(W / 2, H / 2);
      ctx.stroke();
      ctx.restore();

      // LEFT SPREAD: Blind-debossed engraved name + K mark + 3-pillar ethos + bio
      const lx = 86;
      const logoImg = await loadImage("./assets/logo-k.svg");
      if (logoImg) ctx.drawImage(logoImg, lx, 82, 54, 54);

      ctx.fillStyle = muted;
      ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("LIU ZHIKUN · 2026", lx + 72, 115);

      // Sculptural Blind-Debossed Engraved Name ("柳 志 锟")
      const serifFont = '600 58px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
      ctx.font = serifFont;
      const nameStr = (author.name || "柳志锟").split("").join(" ");
      // Engraved bevel highlight & recessed shadow
      ctx.fillStyle = isDark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.95)";
      ctx.fillText(nameStr, lx, 250);
      ctx.fillStyle = isDark ? "rgba(0,0,0,0.88)" : "rgba(0,0,0,0.16)";
      ctx.fillText(nameStr, lx, 246);
      ctx.fillStyle = isDark ? "rgba(245,245,247,0.9)" : "rgba(20,20,22,0.82)";
      ctx.fillText(nameStr, lx, 248);

      // 3-Pillar Design Ethos
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, 314); ctx.lineTo(lx, 444); ctx.stroke();

      ctx.fillStyle = fg;
      ctx.font = '600 28px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
      ethos.forEach((p, idx) => {
        ctx.fillText(p, lx + 24, 344 + idx * 46);
      });

      ctx.fillStyle = sub;
      ctx.font = '400 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      wrapText(ctx, author.statement || "", lx, 518, 420, 34, 3);

      ctx.fillStyle = muted;
      ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(author.school || "厦门大学嘉庚学院 · 风景园林", lx, 700);
      ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(author.coords || "24.37°N 118.04°E", lx, 732);

      // RIGHT SPREAD: Framed Real WeChat QR Code
      const qrImg = await loadImage("./assets/wechat-qr.png");
      const rxCenter = W * 0.75;
      const qrBox = 340;
      const qrX = rxCenter - qrBox / 2;
      const qrY = 176;

      drawRoundedRect(ctx, qrX, qrY, qrBox, qrBox, 26);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (qrImg) ctx.drawImage(qrImg, qrX + 20, qrY + 20, qrBox - 40, qrBox - 40);

      ctx.textAlign = "center";
      ctx.fillStyle = fg;
      ctx.font = '600 24px "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
      ctx.fillText("微信 · " + (author.wechat || "柳kk"), rxCenter, 578);

      ctx.fillStyle = muted;
      ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("https://liuzkk1219-ctrl.github.io/", rxCenter, 616);

      ctx.textAlign = "left";
      latestDataUrl = cv.toDataURL("image/png");
      if (cardImg) cardImg.src = latestDataUrl;
      return latestDataUrl;
    }

    const toggleOrigami = () => {
      isOrigamiOpen = !isOrigamiOpen;
      syncOrigamiState();
    };

    const openShare = () => {
      isOrigamiOpen = false;
      if (pngPreviewWrap) { pngPreviewWrap.classList.add("hidden"); pngPreviewWrap.classList.remove("flex"); }
      syncOrigamiState();
      backdrop.classList.remove("is-closed");
      renderOrigamiPng(cardTheme);
    };
    const closeShare = () => backdrop.classList.add("is-closed");

    openBtn.addEventListener("click", openShare);
    if (closeBtn) closeBtn.addEventListener("click", closeShare);
    if (toggleOrigamiBtn) toggleOrigamiBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleOrigami(); });
    origamiCard.addEventListener("click", (e) => {
      if (isOrigamiOpen && e.target.closest("img")) return;
      toggleOrigami();
    });
    origamiCard.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleOrigami(); }
    });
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
        syncOrigamiState();
        renderOrigamiPng(cardTheme);
      });
    });

    if (downloadBtn) {
      downloadBtn.addEventListener("click", async () => {
        const url = latestDataUrl || await renderOrigamiPng(cardTheme);
        if (!url) return;
        if (isWechat && pngPreviewWrap) {
          pngPreviewWrap.classList.remove("hidden");
          pngPreviewWrap.classList.add("flex");
          if (wechatHint) {
            wechatHint.textContent = "长按上方折纸贺卡即可发送给微信好友或保存相册";
            wechatHint.classList.remove("hidden");
          }
          showToast("请长按上方贺卡图片保存或转发");
          return;
        }
        const a = document.createElement("a");
        a.href = url;
        a.download = `柳志锟_折纸贺卡_${cardTheme === "dark" ? "墨纸" : "白纸"}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        showToast("已保存折纸贺卡 PNG");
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
      window.MotionBits.initThemeToggle("themeToggleBtn");
      window.MotionBits.initClickSpark();
      window.MotionBits.hydrate(document);
    }
    setTimeout(preloadSlides, 300);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
