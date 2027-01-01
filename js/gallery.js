/**
 * 独立项目设计图纸画廊引擎（Progressive Preview -> 3400px HD Deep-Zoom Viewer）
 * 支持：多项目自动路由 (?project=<id>)、渐进式秒开升级高清原图、滚轮/双指缩放、
 *      拖拽漫游、双击细节放大、桌面端缩略导航小地图、暗房/浅灰展墙切换
 */
(function () {
  const cfg = window.HUB_CONFIG || {};
  const author = cfg.author || {};
  const projects = Array.isArray(cfg.projects) ? cfg.projects : [];

  const params = new URLSearchParams(window.location.search);
  const reqId = params.get("project");
  const project = projects.find(p => p.id === reqId) || projects[0] || null;
  const drawings = (project && Array.isArray(project.drawings)) ? project.drawings : [];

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

  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => fallbackCopy(text, msg));
    } else {
      fallbackCopy(text, msg);
    }
  }

  function fallbackCopy(text, msg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast(msg); } catch (e) { showToast("请手动复制"); }
    ta.remove();
  }

  // Hydrate page metadata
  if (project) {
    document.title = `${project.title} · 设计图纸画廊`;
    const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    set("galHeaderTitle", `${project.title} · 图纸画廊`);
    set("galMetaFolio", `${project.folio || "01"} · ${project.year || ""}`);
    set("galMetaCount", drawings.length ? `共 ${drawings.length} 张 A1 图纸` : "图纸整理中");
    set("galTitle", `${project.title}`);
    set("galSubtitle", project.subtitle || "");
    set("galFooterAuthor", [author.name, author.school].filter(Boolean).join(" · "));
    const home = document.getElementById("galHomeLink");
    if (home) home.href = "./?project="+encodeURIComponent(project.id)+"#gallery";
    try { sessionStorage.setItem("k_gallery_project", project.id); } catch (_) {}

    ["galSiteLink", "galSiteLinkMobile"].forEach(id => {
      const a = document.getElementById(id);
      if (a && project.url) a.href = project.url;
    });
  }

  // Render pure unobstructed exhibition boards grid
  const grid = document.getElementById("boardsGrid");
  if (grid) {
    if (!drawings.length) {
      grid.innerHTML = `<div class="md:col-span-2 p-12 text-center text-sm ink-muted">该项目设计图纸正在整理上传中。</div>`;
    } else {
      grid.innerHTML = drawings.map((d, i) => `
        <article class="board-card flex flex-col gap-3.5 cursor-pointer group" data-board-idx="${i}" tabindex="0" role="button" aria-label="高清查看 ${esc(d.title)}">
          <div class="board-frame shimmer-bg" style="--board-aspect:${Number(d.width)>0&&Number(d.height)>0?Number(d.width)+'/'+Number(d.height):'1/1.414'}">
            <img src="${esc(d.preview)}" alt="${esc(d.title)}" loading="${i===0 ? 'eager' : 'lazy'}" decoding="async" class="w-full h-full object-contain transition-opacity duration-300 opacity-0" onload="this.classList.remove('opacity-0'); this.parentElement.classList.remove('shimmer-bg');" />
          </div>
          <div class="px-0.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num ink-muted">
              <span>${esc(d.spec || ("图版 " + d.index))}</span>
              <div class="flex items-center gap-2 shrink-0">
                <span>${d.width && d.height ? `${d.width}×${d.height}` : "HD"}</span>
                <span class="board-arrow ink-primary">↗</span>
              </div>
            </div>
            <h2 class="font-display text-base sm:text-lg font-semibold ink-primary leading-snug">${esc(d.title)}</h2>
            <p class="text-xs ink-muted leading-relaxed">${esc(d.caption || "")}</p>
          </div>
        </article>
      `).join("");
    }
  }

  if (window.MotionBits) {
    window.MotionBits.initThemeToggle("themeToggleBtn");
    window.MotionBits.hydrate(document);
  }

  // ==================== PRECISION DEEP-ZOOM LIGHTBOX ENGINE ====================
  const lightbox = document.getElementById("dzLightbox");
  const stage = document.getElementById("dzStage");
  const transformEl = document.getElementById("dzTransform");
  const dzImg = document.getElementById("dzImg");
  const miniBox = document.getElementById("dzMinimap");
  const miniImg = document.getElementById("dzMiniImg");
  const miniVp = document.getElementById("dzMiniViewport");
  const idxEl = document.getElementById("dzBoardIndex");
  const titleEl = document.getElementById("dzBoardTitle");
  const hdBadge = document.getElementById("dzHdBadge");
  const zoomResetBtn = document.getElementById("dzZoomResetBtn");
  const wallToggleBtn = document.getElementById("dzWallToggleBtn");

  let returnFocus = null;
  let activeIdx = 0;
  let hdLoadToken = 0;
  const hdCache = new Map();

  const cam = {
    scale: 1,
    tx: 0,
    ty: 0,
    dragging: false,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0
  };
  const pointers = new Map();
  let pinchDist = 0, pinchScale = 1;

  function clampCam() {
    cam.scale = Math.max(1, Math.min(5.5, cam.scale));
    if (cam.scale <= 1.01) {
      cam.tx = 0;
      cam.ty = 0;
      return;
    }
    const sr = stage.getBoundingClientRect();
    const baseW = dzImg.offsetWidth || sr.width * 0.7;
    const baseH = dzImg.offsetHeight || sr.height * 0.8;
    const maxX = Math.max(0, (baseW * cam.scale - sr.width) / 2 + 80);
    const maxY = Math.max(0, (baseH * cam.scale - sr.height) / 2 + 80);
    cam.tx = Math.max(-maxX, Math.min(maxX, cam.tx));
    cam.ty = Math.max(-maxY, Math.min(maxY, cam.ty));
  }

  function updateMinimap() {
    if (!miniBox || !miniVp) return;
    if (cam.scale <= 1.2) {
      miniBox.classList.remove("visible");
      return;
    }
    miniBox.classList.add("visible");
    const sr = stage.getBoundingClientRect();
    const bw = dzImg.offsetWidth || 1;
    const bh = dzImg.offsetHeight || 1;
    const sw = bw * cam.scale;
    const sh = bh * cam.scale;

    const visW = Math.min(1, sr.width / sw);
    const visH = Math.min(1, sr.height / sh);
    const centerX = 0.5 - cam.tx / sw;
    const centerY = 0.5 - cam.ty / sh;
    const left = Math.max(0, Math.min(1 - visW, centerX - visW / 2));
    const top = Math.max(0, Math.min(1 - visH, centerY - visH / 2));

    miniVp.style.left = (left * 100).toFixed(1) + "%";
    miniVp.style.top = (top * 100).toFixed(1) + "%";
    miniVp.style.width = (visW * 100).toFixed(1) + "%";
    miniVp.style.height = (visH * 100).toFixed(1) + "%";
  }

  function applyCam(smooth) {
    clampCam();
    transformEl.classList.toggle("smooth-cam", !!smooth);
    transformEl.style.transform = `translate3d(${cam.tx.toFixed(1)}px, ${cam.ty.toFixed(1)}px, 0) scale(${cam.scale.toFixed(3)})`;
    if (zoomResetBtn) zoomResetBtn.textContent = Math.round(cam.scale * 100) + "%";
    updateMinimap();
  }

  function resetCam(smooth) {
    cam.scale = 1; cam.tx = 0; cam.ty = 0;
    applyCam(smooth);
  }

  function zoomBy(factor, clientX, clientY, smooth) {
    const oldScale = cam.scale;
    const nextScale = Math.max(1, Math.min(5.5, oldScale * factor));
    if (clientX != null && clientY != null) {
      const r = stage.getBoundingClientRect();
      const cx = clientX - (r.left + r.width / 2);
      const cy = clientY - (r.top + r.height / 2);
      const ratio = nextScale / oldScale;
      cam.tx = cx - (cx - cam.tx) * ratio;
      cam.ty = cy - (cy - cam.ty) * ratio;
    }
    cam.scale = nextScale;
    applyCam(smooth);
  }

  function loadBoard(index) {
    if (!drawings.length) return;
    activeIdx = (index + drawings.length) % drawings.length;
    const d = drawings[activeIdx];
    const token = ++hdLoadToken;

    const idxStr = `${String(activeIdx + 1).padStart(2, "0")} / ${String(drawings.length).padStart(2, "0")}`;
    idxEl.textContent = idxStr;
    try {
      const url = new URL(window.location.href);
      url.hash = encodeURIComponent(d.id);
      if (url.href !== window.location.href) history.replaceState(history.state, "", url);
    } catch (_) {}
    titleEl.textContent = d.title || "";
    miniImg.src = d.preview;
    resetCam(false);

    if (hdCache.has(d.hd)) {
      dzImg.src = d.hd;
      hdBadge.textContent = `${d.width || 3400}×${d.height || 4814} HD`;
      return;
    }

    // Show fast preview immediately (0ms wait), then seamlessly upgrade to 3400px HD
    dzImg.src = d.preview;
    hdBadge.textContent = "高清加载中…";

    const hi = new Image();
    hi.decoding = "async";
    const applyHd = () => {
      hdCache.set(d.hd, true);
      if (token !== hdLoadToken) return;
      dzImg.src = d.hd;
      hdBadge.textContent = `${d.width || hi.naturalWidth}×${d.height || hi.naturalHeight} HD`;
    };
    hi.onload = () => {
      if (typeof hi.decode === "function") hi.decode().then(applyHd).catch(applyHd);
      else applyHd();
    };
    hi.onerror = () => {
      if (token !== hdLoadToken) return;
      hdBadge.textContent = "预览图";
    };
    hi.src = d.hd;
  }

  function openLightbox(index) {
    if (!drawings.length) return;
    if (lightbox.classList.contains("is-closed")) {
      const card = grid?.querySelector('[data-board-idx="'+index+'"]');
      returnFocus = card || document.getElementById("galHomeLink");
    }
    lightbox.inert = false;
    lightbox.setAttribute("aria-hidden","false");
    lightbox.classList.remove("is-closed");
    document.body.style.overflow = "hidden";
    loadBoard(index);
    document.getElementById("dzCloseBtn")?.focus({preventScroll:true});
  }

  function closeLightbox() {
    lightbox.classList.add("is-closed");
    document.body.style.overflow = "";
    (returnFocus?.isConnected ? returnFocus : document.getElementById("galHomeLink"))?.focus({preventScroll:true});
    lightbox.inert = true;
    lightbox.setAttribute("aria-hidden","true");
    returnFocus = null;
    try {
      const url = new URL(window.location.href);
      if (drawings.some(d => d.id === decodeURIComponent(url.hash.slice(1)))) {
        url.hash = ""; history.replaceState(history.state, "", url);
      }
    } catch (_) {}
  }

  if (grid) {
    grid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-board-idx]");
      if (card) openLightbox(Number(card.dataset.boardIdx));
    });
    grid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest("[data-board-idx]");
      if (card) { e.preventDefault(); openLightbox(Number(card.dataset.boardIdx)); }
    });
  }

  // Stage pointer/wheel/double-click/swipe interactions
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    zoomBy(factor, e.clientX, e.clientY, false);
  }, { passive: false });

  stage.addEventListener("dblclick", (e) => {
    if (cam.scale > 1.35) resetCam(true);
    else zoomBy(2.6, e.clientX, e.clientY, true);
  });

  let downX = 0, downY = 0, downTime = 0;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#dzMinimap")) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture(e.pointerId);
    if (pointers.size === 1) {
      downX = e.clientX; downY = e.clientY; downTime = Date.now();
      cam.dragging = true;
      cam.startX = e.clientX; cam.startY = e.clientY;
      cam.startTx = cam.tx; cam.startTy = cam.ty;
      stage.classList.add("is-dragging");
    } else if (pointers.size === 2) {
      cam.dragging = false;
      const pts = Array.from(pointers.values());
      pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchScale = cam.scale;
    }
  });

  stage.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchDist > 10) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      cam.scale = Math.max(1, Math.min(5.5, pinchScale * (dist / pinchDist)));
      applyCam(false);
      return;
    }
    if (!cam.dragging || cam.scale <= 1.01) return;
    cam.tx = cam.startTx + (e.clientX - cam.startX);
    cam.ty = cam.startTy + (e.clientY - cam.startY);
    applyCam(false);
  });

  function endPtr(e) {
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      cam.dragging = false;
      stage.classList.remove("is-dragging");
      if (wasSingle && cam.scale <= 1.02) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        const dt = Date.now() - downTime;
        // Swipe left/right to flip between A1 boards at 100% scale
        if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 550 && drawings.length > 1) {
          loadBoard(activeIdx + (dx < 0 ? 1 : -1));
          return;
        }
        // Gentle tap on empty dark backdrop outside the board closes lightbox
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && dt < 280) {
          const ir = dzImg.getBoundingClientRect();
          const outside = e.clientX < ir.left || e.clientX > ir.right || e.clientY < ir.top || e.clientY > ir.bottom;
          if (outside) closeLightbox();
        }
      }
    }
  }
  stage.addEventListener("pointerup", endPtr);
  stage.addEventListener("pointercancel", endPtr);

  // Minimap click-to-jump
  if (miniBox) {
    miniBox.addEventListener("click", (e) => {
      const r = miniImg.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const rx = (e.clientX - r.left) / r.width;
      const ry = (e.clientY - r.top) / r.height;
      const sw = (dzImg.offsetWidth || 1) * cam.scale;
      const sh = (dzImg.offsetHeight || 1) * cam.scale;
      cam.tx = (0.5 - rx) * sw;
      cam.ty = (0.5 - ry) * sh;
      applyCam(true);
    });
  }

  // Controls
  document.getElementById("dzCloseBtn").addEventListener("click", closeLightbox);
  document.getElementById("dzPrevBtn").addEventListener("click", () => loadBoard(activeIdx - 1));
  document.getElementById("dzNextBtn").addEventListener("click", () => loadBoard(activeIdx + 1));
  document.getElementById("dzZoomInBtn").addEventListener("click", () => zoomBy(1.38, null, null, true));
  document.getElementById("dzZoomOutBtn").addEventListener("click", () => zoomBy(1 / 1.38, null, null, true));
  zoomResetBtn.addEventListener("click", () => resetCam(true));
  document.getElementById("dzDetailBtn").addEventListener("click", () => {
    if (cam.scale > 2.2) resetCam(true);
    else { cam.scale = 2.8; cam.tx = 0; cam.ty = 0; applyCam(true); }
  });

  wallToggleBtn.addEventListener("click", () => {
    const isLight = lightbox.classList.toggle("wall-light");
    wallToggleBtn.textContent = isLight ? "深黑暗房" : "浅灰展墙";
  });

  document.addEventListener("keydown", (e) => {
    if (lightbox.classList.contains("is-closed")) return;
    if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
    else if (e.key === "Tab") {
      const controls = [...lightbox.querySelectorAll("button:not([disabled])")].filter(el=>el.getClientRects().length);
      if (controls.length && (e.shiftKey ? document.activeElement===controls[0] || !lightbox.contains(document.activeElement) : document.activeElement===controls[controls.length-1] || !lightbox.contains(document.activeElement))) {
        e.preventDefault(); controls[e.shiftKey?controls.length-1:0].focus();
      }
    }
    else if (e.key === "ArrowLeft") loadBoard(activeIdx - 1);
    else if (e.key === "ArrowRight") loadBoard(activeIdx + 1);
    else if (e.key === "+" || e.key === "=") zoomBy(1.3, null, null, true);
    else if (e.key === "-") zoomBy(1 / 1.3, null, null, true);
    else if (e.key === "0") resetCam(true);
  });

  const shareGalleryBtn = document.getElementById("shareGalleryBtn");
  if (shareGalleryBtn) {
    shareGalleryBtn.addEventListener("click", () => {
      copyText(window.location.href, "已复制设计图纸画廊链接");
    });
  }

  // Symmetric smooth return to hub on browsers without MPA View Transitions + bfcache restore
  document.addEventListener("click", (e) => {
    const link = e.target.closest('#galHomeLink');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
    if (window.CSS && CSS.supports && CSS.supports("view-transition-name: root")) return;
    e.preventDefault();
    document.body.classList.add("is-leaving");
    setTimeout(() => { window.location.href = link.href; }, 130);
  });

  window.addEventListener("pageshow", () => {
    document.body.classList.remove("is-leaving");
  });

  // Deep links are also navigable within an already-open gallery.
  function syncBoardHash() {
    let hashId; try { hashId = decodeURIComponent(window.location.hash.slice(1)); } catch (_) { return; }
    if (!hashId) { if (!lightbox.classList.contains("is-closed")) closeLightbox(); return; }
    const idx = drawings.findIndex(d => d.id === hashId);
    if (idx < 0) return;
    if (lightbox.classList.contains("is-closed")) openLightbox(idx);
    else if (idx !== activeIdx) loadBoard(idx);
  }
  window.addEventListener("hashchange", syncBoardHash);
  syncBoardHash();
})();
