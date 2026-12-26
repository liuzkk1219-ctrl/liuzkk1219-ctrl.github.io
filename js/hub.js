/**
 * 全屏横屏交互式作品集展陈引擎（K · 柳志锟）
 * 功能：全屏展陈双栏舞台、交互式视觉预览切换（航拍/A1图版）、3D 鼠标视差与磁性光标、
 *      瑞士索引悬浮预览、关于抽屉、⌘K 快捷检索、K 标志黑白分享卡片生成
 */
(function () {
  const cfg = window.HUB_CONFIG || {};
  const author = cfg.author || {};
  const projects = Array.isArray(cfg.projects) ? cfg.projects : [];

  const state = {
    view: "gallery",     // "gallery" (全屏展陈) | "index" (瑞士索引)
    activeProjectIdx: 0,
    activeSlideIdx: 0    // 0 = cover aerial, 1..N = A1 boards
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
    try { document.execCommand("copy"); showToast(successMsg); } catch (e) { showToast("请手动复制链接"); }
    ta.remove();
  }

  function hydrateAuthor() {
    const set = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
    set("hdrName", author.name);
    set("footerAuthor", `K · ${author.name || "柳志锟"}`);
    set("aboutDiscipline", author.discipline);
    set("aboutName", author.name);
    set("aboutStatement", author.statement);
    set("aboutSchool", author.school);
    set("aboutId", author.id);
    set("aboutCount", `${projects.length} 项`);
  }

  function getProjectSlides(p) {
    const slides = [];
    if (p.cover) {
      slides.push({
        label: "实景航拍",
        src: p.cover,
        isAerial: true,
        href: `./gallery.html?project=${encodeURIComponent(p.id)}`,
        cursorText: "进入图纸画廊 ↗"
      });
    }
    (p.drawings || []).forEach((d, i) => {
      slides.push({
        label: `A1 图版 0${i + 1}`,
        src: d.preview,
        isAerial: false,
        href: `./gallery.html?project=${encodeURIComponent(p.id)}#${encodeURIComponent(d.id)}`,
        cursorText: `高清放大图版 0${i + 1} ↗`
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

  function updateSegSlider() {
    const wrap = document.getElementById("viewSegWrap");
    const slider = document.getElementById("viewSegSlider");
    if (!wrap || !slider) return;
    const actBtn = wrap.querySelector(".seg-btn.active");
    if (!actBtn) return;
    slider.style.width = actBtn.offsetWidth + "px";
    slider.style.transform = `translate3d(${actBtn.offsetLeft - 3}px, 0, 0)`;
  }

  let slideSwapTimer = null;
  function setActiveSlide(nextIdx) {
    const p = projects[state.activeProjectIdx] || projects[0];
    const slides = getProjectSlides(p);
    if (!slides.length) return;
    const normalized = (nextIdx + slides.length) % slides.length;
    if (normalized === state.activeSlideIdx) return;
    state.activeSlideIdx = normalized;
    const slide = slides[normalized];

    // Update preview pills & indicator dots in-place
    document.querySelectorAll("[data-slide-idx]").forEach(btn => {
      const act = Number(btn.dataset.slideIdx) === normalized;
      btn.classList.toggle("active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });
    document.querySelectorAll("[data-slide-dot]").forEach(dot => {
      const act = Number(dot.dataset.slideDot) === normalized;
      dot.className = `h-1.5 rounded-full transition-all duration-300 ${act ? "w-6 bg-white" : "w-1.5 bg-white/45"}`;
    });

    const stage = document.getElementById("exhibitionStage");
    const img = document.getElementById("stageVisualImg");
    const labelEl = document.getElementById("stageSlideLabel");
    const cursorEl = document.getElementById("stageCursorPill");
    if (stage) {
      stage.href = slide.href;
      stage.setAttribute("aria-label", slide.cursorText);
    }
    if (labelEl) labelEl.textContent = slide.label;
    if (cursorEl) cursorEl.innerHTML = `<span>${esc(slide.cursorText)}</span>`;

    if (img) {
      if (slideSwapTimer) clearTimeout(slideSwapTimer);
      img.classList.add("is-fading");
      slideSwapTimer = setTimeout(() => {
        const nextImg = new Image();
        nextImg.decoding = "async";
        nextImg.src = slide.src;
        const commit = () => {
          img.src = slide.src;
          img.alt = `${p.title} - ${slide.label}`;
          img.className = `stage-img ${slide.isAerial ? "is-aerial" : "object-top"}`;
        };
        if (typeof nextImg.decode === "function") {
          nextImg.decode().then(commit).catch(commit);
        } else {
          nextImg.onload = commit;
          nextImg.onerror = commit;
        }
      }, 120);
    }
  }

  function bindStageInteractions(frameEl, cursorPill) {
    if (!frameEl) return;
    frameEl.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = frameEl.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 5.5;
      const ry = (px - 0.5) * 6.5;
      frameEl.classList.add("is-tilting");
      frameEl.style.transform = `perspective(1400px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      if (cursorPill) {
        cursorPill.classList.add("visible");
        cursorPill.style.transform = `translate3d(${(e.clientX - r.left).toFixed(1)}px, ${(e.clientY - r.top).toFixed(1)}px, 0) translate(-50%, -50%) scale(1)`;
      }
    });
    frameEl.addEventListener("pointerleave", () => {
      frameEl.classList.remove("is-tilting");
      frameEl.style.transform = "perspective(1400px) rotateX(0deg) rotateY(0deg)";
      if (cursorPill) cursorPill.classList.remove("visible");
    });

    // Touch horizontal swipe on mobile/tablet to flip slides smoothly
    let touchStartX = 0, touchStartY = 0, swiped = false;
    frameEl.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      swiped = false;
    }, { passive: true });
    frameEl.addEventListener("touchend", (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        swiped = true;
        setActiveSlide(state.activeSlideIdx + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
    frameEl.addEventListener("click", (e) => {
      if (swiped) { e.preventDefault(); swiped = false; }
    });
  }

  function renderProjects() {
    const container = document.getElementById("projectList");
    if (!container || !projects.length) return;

    if (state.view === "gallery") {
      const p = projects[state.activeProjectIdx] || projects[0];
      const slides = getProjectSlides(p);
      const slide = slides[state.activeSlideIdx] || slides[0];
      const drawingCount = (p.drawings || []).length;
      const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;

      const projectSwitcher = projects.length > 1 ? `
        <div class="mt-8 pt-5 border-t border-black/[0.07] flex items-center gap-2 overflow-x-auto">
          ${projects.map((item, i) => `
            <button type="button" data-proj-idx="${i}" class="pressable px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              i === state.activeProjectIdx ? "bg-[#111111] text-white" : "bg-white/80 border border-black/10 text-[#6e6e73] hover:text-[#111111]"
            }">${esc(item.folio)} · ${esc(item.title)}</button>
          `).join("")}
        </div>
      ` : "";

      container.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-14 items-center reveal">
          <!-- Left 5 Cols: Monumental Minimal Typography + Interactive Preview Switcher -->
          <div class="lg:col-span-5 flex flex-col justify-center space-y-6 lg:pr-4">
            <div class="flex items-center gap-3 text-xs font-mono-num text-[#6e6e73]">
              <span class="px-2.5 py-1 rounded-full bg-white border border-black/[0.08] text-[#111111] font-semibold">${esc(p.folio || "01")}</span>
              <span>${esc(p.year)}</span>
              <span class="opacity-35">/</span>
              <span>${esc(p.location || "")}</span>
            </div>

            <div class="space-y-3.5">
              <h1 class="font-display text-4xl sm:text-5xl xl:text-[54px] font-bold text-[#111111] leading-[1.12]">${esc(p.title)}</h1>
              <p class="text-[15px] sm:text-base xl:text-[17px] text-[#515154] leading-[1.7] max-w-md">${esc(p.subtitle)}</p>
            </div>

            <!-- Interactive Live Stage Preview Switcher -->
            ${slides.length > 1 ? `
              <div class="space-y-2.5 pt-1">
                <div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="切换预览视图">
                  ${slides.map((s, si) => `
                    <button type="button" data-slide-idx="${si}" class="preview-pill pressable ${si === state.activeSlideIdx ? "active" : ""}" role="tab" aria-selected="${si === state.activeSlideIdx ? "true" : "false"}">${esc(s.label)}</button>
                  `).join("")}
                </div>
              </div>
            ` : ""}

            <!-- Primary Actions (Only 2 Clean Pills) -->
            <div class="pt-2 flex flex-wrap items-center gap-3">
              ${drawingCount > 0 ? `
                <a href="${galleryUrl}" class="pressable inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-neutral-800 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]">
                  <span>设计图纸画廊</span>
                  <span class="font-mono-num text-xs opacity-65">${drawingCount}</span>
                </a>
              ` : ""}
              <a href="${esc(p.url)}" class="pressable inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-black/12 text-[#111111] text-sm font-medium hover:border-black/30">
                <span>专题网站</span>
                <span>↗</span>
              </a>
            </div>
          </div>

          <!-- Right 7 Cols: Full-Scale Widescreen Interactive Visual Stage -->
          <div class="lg:col-span-7">
            <a id="exhibitionStage" href="${esc(slide.href)}" class="stage-frame block w-full aspect-[4/3] sm:aspect-[16/11] lg:h-[64vh] lg:min-h-[440px] lg:max-h-[660px] lg:aspect-auto cursor-pointer" aria-label="${esc(slide.cursorText)}">
              <img id="stageVisualImg" src="${esc(slide.src)}" alt="${esc(p.title)} - ${esc(slide.label)}" class="stage-img ${slide.isAerial ? "is-aerial" : "object-top"}" />
              <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none"></div>

              <!-- Magnetic Hover Cursor Pill (Desktop) -->
              <span id="stageCursorPill" class="hidden lg:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111]/90 backdrop-blur text-white text-xs font-medium shadow-2xl">
                <span>${esc(slide.cursorText)}</span>
              </span>

              <!-- Minimal Bottom Caption Inside Frame -->
              <div class="absolute inset-x-5 bottom-4 flex items-center justify-between gap-3 pointer-events-none">
                <span id="stageSlideLabel" class="px-3 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-medium text-[#111111]">${esc(slide.label)}</span>
                <div class="flex items-center gap-1.5">
                  ${slides.map((_, si) => `<span data-slide-dot="${si}" class="h-1.5 rounded-full transition-all duration-300 ${si === state.activeSlideIdx ? "w-6 bg-white" : "w-1.5 bg-white/45"}"></span>`).join("")}
                </div>
              </div>
            </a>
          </div>
        </div>
        ${projectSwitcher}
      `;

      bindStageInteractions(
        document.getElementById("exhibitionStage"),
        document.getElementById("stageCursorPill")
      );
    } else {
      // Ultra-clean Swiss Widescreen Index View with Floating Hover Preview
      container.innerHTML = `
        <div class="w-full space-y-3 reveal">
          ${projects.map((p, idx) => {
            const drawingCount = (p.drawings || []).length;
            const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;
            return `
              <div class="index-row p-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4" data-hover-cover="${esc(p.cover || "")}">
                <a href="${esc(p.url)}" class="flex items-baseline sm:items-center gap-5 min-w-0 flex-1 group">
                  <span class="font-mono-num text-sm font-semibold text-[#6e6e73] shrink-0">${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-3">
                      <h2 class="font-display text-xl sm:text-2xl font-bold text-[#111111] group-hover:underline underline-offset-4">${esc(p.title)}</h2>
                      <span class="font-mono-num text-xs text-[#6e6e73]">${esc(p.year)}</span>
                    </div>
                    <p class="text-sm text-[#6e6e73] mt-1">${esc(p.subtitle)}</p>
                  </div>
                </a>
                <div class="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                  ${drawingCount > 0 ? `<a href="${galleryUrl}" class="pressable px-4 py-2 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-semibold hover:bg-[#e5e5ea]">设计图纸 (${drawingCount})</a>` : ""}
                  <a href="${esc(p.url)}" class="card-arrow pressable shrink-0" aria-label="进入 ${esc(p.title)}">↗</a>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;

      // Bind Awwwards-style floating hover thumbnail on desktop
      const hoverBox = document.getElementById("indexHoverPreview");
      const hoverImg = document.getElementById("indexHoverImg");
      if (hoverBox && hoverImg) {
        container.querySelectorAll(".index-row[data-hover-cover]").forEach(row => {
          const src = row.dataset.hoverCover;
          if (!src) return;
          row.addEventListener("pointerenter", (e) => {
            if (e.pointerType !== "mouse") return;
            hoverImg.src = src;
            hoverBox.classList.add("visible");
          });
          row.addEventListener("pointermove", (e) => {
            if (e.pointerType !== "mouse") return;
            hoverBox.style.left = Math.min(window.innerWidth - 260, e.clientX + 22) + "px";
            hoverBox.style.top = Math.max(80, e.clientY - 72) + "px";
          });
          row.addEventListener("pointerleave", () => {
            hoverBox.classList.remove("visible");
          });
        });
      }
    }
  }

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

    function open() {
      backdrop.classList.remove("is-closed");
      input.value = "";
      activeIdx = 0;
      items = build("");
      render();
      setTimeout(() => input.focus(), 40);
    }
    function close() { backdrop.classList.add("is-closed"); }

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

  function initAboutDrawer() {
    const backdrop = document.getElementById("aboutBackdrop");
    const openBtn = document.getElementById("openAboutBtn");
    const closeBtn = document.getElementById("closeAboutBtn");
    const aboutShareBtn = document.getElementById("aboutShareBtn");
    if (!backdrop || !openBtn) return;

    const open = () => backdrop.classList.remove("is-closed");
    const close = () => backdrop.classList.add("is-closed");
    openBtn.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !backdrop.classList.contains("is-closed")) close(); });
    if (aboutShareBtn) {
      aboutShareBtn.addEventListener("click", () => {
        close();
        const shareBtn = document.getElementById("shareHubBtn");
        if (shareBtn) shareBtn.click();
      });
    }
  }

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
      wechatHint.textContent = "微信内长按上方卡片即可直接「发送给朋友」或保存相册";
    }

    function loadImage(src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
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

    function wrapChineseText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
      const chars = Array.from(String(text || ""));
      let line = "";
      let curY = y;
      let count = 0;
      for (let i = 0; i < chars.length; i++) {
        const test = line + chars[i];
        if (ctx.measureText(test).width > maxWidth && line) {
          count++;
          if (maxLines && count >= maxLines) {
            ctx.fillText(line.slice(0, -1) + "…", x, curY);
            return curY + lineHeight;
          }
          ctx.fillText(line, x, curY);
          line = chars[i];
          curY += lineHeight;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, curY);
      return curY + lineHeight;
    }

    async function renderShareCard(theme) {
      const W = 780, H = 1080;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");

      const isDark = theme === "dark";
      const bg = isDark ? "#111111" : "#ffffff";
      const fg = isDark ? "#f5f5f7" : "#111111";
      const sub = isDark ? "#a1a1a6" : "#515154";
      const muted = isDark ? "#6e6e73" : "#86868b";
      const hairline = isDark ? "rgba(255,255,255,0.14)" : "rgba(17,17,17,0.12)";
      const pad = 56;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      // 4 corner ticks
      const tick = 14;
      ctx.strokeStyle = fg;
      ctx.lineWidth = 2;
      [[24, 24, 1, 1], [W - 24, 24, -1, 1], [24, H - 24, 1, -1], [W - 24, H - 24, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * tick);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * tick, cy);
        ctx.stroke();
      });

      // Header: Bespoke K App-Icon Logo
      const logoImg = await loadImage("./assets/logo-k.svg");
      if (logoImg) {
        ctx.drawImage(logoImg, pad, 54, 50, 50);
      } else {
        drawRoundedRect(ctx, pad, 54, 50, 50, 12);
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("K", pad + 25, 80);
      }

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = fg;
      ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans SC", sans-serif';
      ctx.fillText("K · " + (author.name || "柳志锟"), pad + 66, 76);
      ctx.fillStyle = muted;
      ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("PORTFOLIO ARCHIVE · 2026", pad + 66, 98);

      // Cover visual strip
      const coverImg = await loadImage((projects[0] && projects[0].cover) || "./assets/cover-01.jpg");
      const imgX = pad, imgY = 136, imgW = W - pad * 2, imgH = 300;
      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 20);
      ctx.clip();
      ctx.fillStyle = isDark ? "#1c1c1e" : "#ececef";
      ctx.fillRect(imgX, imgY, imgW, imgH);
      if (coverImg) {
        const scale = Math.max(imgW / coverImg.width, imgH / coverImg.height);
        const dw = coverImg.width * scale;
        const dh = coverImg.height * scale;
        ctx.filter = isDark ? "grayscale(100%) contrast(1.18) brightness(0.78)" : "grayscale(100%) contrast(1.08) brightness(0.97)";
        ctx.drawImage(coverImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
        ctx.filter = "none";
      }
      ctx.restore();

      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 20);
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Title & Statement
      ctx.fillStyle = muted;
      ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(author.discipline || "LANDSCAPE & SPATIAL RESEARCH", pad, 488);

      ctx.fillStyle = fg;
      ctx.font = '700 46px -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans SC", sans-serif';
      ctx.fillText((author.name || "柳志锟") + " · 设计作品集", pad, 550);

      ctx.fillStyle = sub;
      ctx.font = '400 23px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      wrapChineseText(ctx, author.statement || "", pad, 604, W - pad * 2, 38, 3);

      // Featured Project
      const p0 = projects[0];
      if (p0) {
        const pillY = 718;
        drawRoundedRect(ctx, pad, pillY, W - pad * 2, 66, 16);
        ctx.fillStyle = isDark ? "rgba(255,255,255,0.06)" : "#f5f5f7";
        ctx.fill();
        ctx.strokeStyle = hairline;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = muted;
        ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText("01 · FEATURED", pad + 22, pillY + 27);

        ctx.fillStyle = fg;
        ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
        ctx.fillText(p0.title || "林间驿 · 数字园", pad + 22, pillY + 52);
      }

      // Bottom Footer + QR
      const footY = 826;
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad, footY);
      ctx.lineTo(W - pad, footY);
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText(author.school || "厦门大学嘉庚学院 · 风景园林", pad, footY + 58);

      ctx.fillStyle = muted;
      ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText("https://liuzkk1219-ctrl.github.io/", pad, footY + 94);

      ctx.fillStyle = sub;
      ctx.font = '400 16px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
      ctx.fillText("长按识别二维码 · 在线浏览作品集与高清图纸", pad, footY + 136);

      const qrImg = await loadImage("./assets/hub-qr.png");
      const qrBox = 166;
      const qrX = W - pad - qrBox;
      const qrY = footY + 28;
      drawRoundedRect(ctx, qrX, qrY, qrBox, qrBox, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.22)" : "rgba(17,17,17,0.12)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (qrImg) ctx.drawImage(qrImg, qrX + 10, qrY + 10, qrBox - 20, qrBox - 20);

      latestDataUrl = canvas.toDataURL("image/png");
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
        if (isWechat) { showToast("请长按上方卡片直接保存或转发微信好友"); return; }
        const a = document.createElement("a");
        a.href = latestDataUrl;
        a.download = `K_柳志锟作品集分享卡_${cardTheme === "dark" ? "黑卡" : "白卡"}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast("已保存高清黑白分享卡片");
      });
    }

    if (copyTextBtn) {
      copyTextBtn.addEventListener("click", () => {
        const p0 = projects[0];
        const text = [
          `K · ${author.name || "柳志锟"}设计作品集`,
          author.statement || "",
          p0 ? `收录专题：${p0.folio} ${p0.title}（含完整 A1 图纸）` : "",
          `在线浏览：https://liuzkk1219-ctrl.github.io/`
        ].filter(Boolean).join("\n");
        copyText(text, "已复制微信推荐文案");
      });
    }

    if (copyUrlBtn) {
      copyUrlBtn.addEventListener("click", () => copyText("https://liuzkk1219-ctrl.github.io/", "已复制主页链接"));
    }
  }

  function initEvents() {
    document.querySelectorAll("header .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll("header .seg-btn").forEach(b => {
          const act = b.dataset.view === state.view;
          b.classList.toggle("active", act);
          b.setAttribute("aria-selected", act ? "true" : "false");
        });
        updateSegSlider();
        renderProjects();
      });
    });

    document.getElementById("projectList").addEventListener("click", (e) => {
      const slideBtn = e.target.closest("[data-slide-idx]");
      if (slideBtn) {
        setActiveSlide(Number(slideBtn.dataset.slideIdx));
        return;
      }
      const projBtn = e.target.closest("[data-proj-idx]");
      if (projBtn) {
        state.activeProjectIdx = Number(projBtn.dataset.projIdx);
        state.activeSlideIdx = 0;
        renderProjects();
      }
    });

    // Keyboard Left/Right to flip stage preview slides effortlessly on desktop
    document.addEventListener("keydown", (e) => {
      if (state.view !== "gallery") return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (!document.getElementById("searchBackdrop").classList.contains("is-closed")) return;
      if (!document.getElementById("shareBackdrop").classList.contains("is-closed")) return;
      const p = projects[state.activeProjectIdx] || projects[0];
      const slides = getProjectSlides(p);
      if (slides.length < 2) return;
      if (e.key === "ArrowRight") setActiveSlide(state.activeSlideIdx + 1);
      else if (e.key === "ArrowLeft") setActiveSlide(state.activeSlideIdx - 1);
    });

    // Smooth cross-page fade on internal gallery links
    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="./gallery.html"]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
      e.preventDefault();
      document.body.classList.add("is-leaving");
      setTimeout(() => { window.location.href = link.href; }, 170);
    });

    document.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".pressable");
      if (!el) return;
      el.classList.add("is-pressed");
      const clear = () => el.classList.remove("is-pressed");
      window.addEventListener("pointerup", clear, { once: true });
      window.addEventListener("pointercancel", clear, { once: true });
    }, { passive: true });

    window.addEventListener("resize", updateSegSlider);
  }

  function boot() {
    hydrateAuthor();
    renderProjects();
    initSpotlightSearch();
    initAboutDrawer();
    initShareCardSheet();
    initEvents();
    requestAnimationFrame(updateSegSlider);
    setTimeout(preloadSlides, 300);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
