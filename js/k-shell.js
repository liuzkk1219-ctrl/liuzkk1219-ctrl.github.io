/**
 * KShell — Shared ChatGPT-inspired Mobile/Desktop Navigation Drawer,
 * Unified Light/Dark Soft-Graphite Theme Sync, and iOS Bottom Sheet Gesture Engine.
 * Works identically across:
 *   - K Portfolio Hub & A1 Gallery (liuzkk1219-ctrl.github.io)
 *   - Linjianyi / Digital Oasis (shuziyuan-boundary-archive)
 *   - Xiangshan Park for One (xiangshan-park-for-one)
 */
(function () {
  "use strict";

  const THEME_KEY = "k_gallery_theme";
  const HUB_ORIGIN = "https://liuzkk1219-ctrl.github.io";

  const ECOSYSTEM = [
    { id: "portfolio", title: "K · 作品集主站", meta: "HUB", href: HUB_ORIGIN + "/" },
    { id: "shuziyuan", title: "01 林间驿 · 数字园", meta: "社会调研", href: HUB_ORIGIN + "/shuziyuan-boundary-archive/" },
    { id: "xiangshan", title: "02 一席之地 · 香山湿地", meta: "景观设计", href: HUB_ORIGIN + "/xiangshan-park-for-one/" },
    { id: "gallery", title: "A1 设计图纸画廊", meta: "高清展板", href: HUB_ORIGIN + "/gallery.html?project=shuziyuan-01" }
  ];

  function isReducedMotion() {
    return (
      document.documentElement.dataset.motion === "reduce" ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    );
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#0f0f11" : "#f5f5f7");
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch (_) {}
    syncDrawerThemeIcon();
    document.dispatchEvent(new CustomEvent("k:themechange", { detail: { theme: isDark ? "dark" : "light" } }));
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    applyTheme(isDark ? "light" : "dark");
  }

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    } catch (_) {
      return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    }
  }

  let drawerRoot = null;
  let drawerPanel = null;
  let drawerScrim = null;
  let drawerSectionList = null;
  let drawerThemeBtn = null;
  let drawerOpen = false;
  let lastTrigger = null;
  let currentConfig = null;

  function moonIconSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.4A8.2 8.2 0 1 1 9.6 3.8a6.4 6.4 0 0 0 10.6 10.6Z"/></svg>';
  }

  function sunIconSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>';
  }

  function syncDrawerThemeIcon() {
    if (!drawerThemeBtn) return;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    drawerThemeBtn.innerHTML = isDark ? sunIconSvg() : moonIconSvg();
    drawerThemeBtn.setAttribute("aria-pressed", String(isDark));
    drawerThemeBtn.setAttribute("aria-label", isDark ? "切换亮色画廊" : "切换暗房模式");
    drawerThemeBtn.title = isDark ? "亮色画廊" : "暗房模式";
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderSections() {
    if (!drawerSectionList || !currentConfig) return;
    const items = typeof currentConfig.getSections === "function" ? currentConfig.getSections() : (currentConfig.sections || []);
    const activeId = typeof currentConfig.getActiveSection === "function" ? currentConfig.getActiveSection() : "";
    if (!items.length) {
      drawerSectionList.parentElement.hidden = true;
      return;
    }
    drawerSectionList.parentElement.hidden = false;
    drawerSectionList.innerHTML = items
      .map((item) => {
        const active = item.id === activeId;
        return `<button type="button" class="k-drawer-item ${active ? "is-active" : ""}" data-k-drawer-section="${esc(item.id)}" aria-current="${active ? "page" : "false"}">
          <span class="k-drawer-item-left">
            ${active ? '<span class="k-drawer-dot" aria-hidden="true"></span>' : ""}
            <span class="k-drawer-item-title">${esc(item.label)}</span>
          </span>
          ${item.meta ? `<span class="k-drawer-item-meta">${esc(item.meta)}</span>` : ""}
        </button>`;
      })
      .join("");
  }

  function openDrawer(triggerEl) {
    if (!drawerRoot) return;
    lastTrigger = triggerEl || document.activeElement;
    renderSections();
    syncDrawerThemeIcon();
    drawerOpen = true;
    drawerRoot.classList.add("is-open");
    drawerRoot.setAttribute("aria-hidden", "false");
    document.body.classList.add("k-drawer-open");
    document.body.style.overflow = "hidden";
    const closeBtn = drawerRoot.querySelector(".k-drawer-close");
    if (closeBtn) {
      setTimeout(() => {
        try { closeBtn.focus({ preventScroll: true }); } catch (_) {}
      }, 40);
    }
  }

  function closeDrawer(restoreFocus) {
    if (!drawerRoot || !drawerOpen) return;
    drawerOpen = false;
    drawerPanel.classList.remove("is-dragging");
    drawerPanel.style.transform = "";
    drawerScrim.style.opacity = "";
    drawerRoot.classList.remove("is-open");
    drawerRoot.setAttribute("aria-hidden", "true");
    document.body.classList.remove("k-drawer-open");
    if (!document.body.classList.contains("is-modal-open")) {
      document.body.style.overflow = "";
    }
    if (restoreFocus !== false && lastTrigger && typeof lastTrigger.focus === "function") {
      try { lastTrigger.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  function buildDrawer(cfg) {
    if (document.getElementById("kShellDrawer")) return;
    const logoSrc = cfg.logoSrc || "./assets/logo-k.svg";
    const siteId = cfg.siteId || "portfolio";

    const root = document.createElement("div");
    root.id = "kShellDrawer";
    root.className = "k-drawer-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "全站导航抽屉");
    root.setAttribute("aria-hidden", "true");

    const ecoHtml = ECOSYSTEM.map((site) => {
      const isHere = site.id === siteId;
      return `<a class="k-drawer-item ${isHere ? "is-active" : ""}" href="${esc(site.href)}" data-k-eco-link="${esc(site.id)}" ${isHere ? 'aria-current="page"' : ""}>
        <span class="k-drawer-item-left">
          ${isHere ? '<span class="k-drawer-dot" aria-hidden="true"></span>' : ""}
          <span class="k-drawer-item-title">${esc(site.title)}</span>
        </span>
        <span class="k-drawer-item-meta">${esc(site.meta)}</span>
      </a>`;
    }).join("");

    root.innerHTML = `
      <div class="k-drawer-scrim" data-k-drawer-close="1"></div>
      <aside class="k-drawer-panel" aria-label="导航菜单">
        <div class="k-drawer-top">
          <button type="button" class="k-drawer-search" data-k-drawer-search="1">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>
            <span>${esc(cfg.searchPlaceholder || "搜索内容…")}</span>
          </button>
          <button type="button" class="k-drawer-close" data-k-drawer-close="1" aria-label="关闭菜单">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="k-drawer-scroll">
          <div>
            <div class="k-drawer-group-label">${esc(cfg.sectionGroupTitle || "当前页面")}</div>
            <div class="k-drawer-list" id="kDrawerSectionList"></div>
          </div>
          <div>
            <div class="k-drawer-group-label">K · 作品集生态</div>
            <div class="k-drawer-list">${ecoHtml}</div>
          </div>
        </div>
        <div class="k-drawer-foot">
          <a class="k-drawer-author" href="${HUB_ORIGIN}/#me">
            <img src="${esc(logoSrc)}" alt="K" width="32" height="32" />
            <div style="min-width:0;">
              <div class="k-drawer-author-name">柳志锟</div>
              <div class="k-drawer-author-sub">眼里有人 · 脚下有土地</div>
            </div>
          </a>
          <div class="k-drawer-foot-actions">
            <button type="button" class="k-drawer-icon-btn" id="kDrawerThemeBtn" aria-label="切换明暗主题"></button>
            ${cfg.onShare ? `<button type="button" class="k-drawer-icon-btn" id="kDrawerShareBtn" aria-label="分享邀请卡" title="分享">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
            </button>` : ""}
          </div>
        </div>
      </aside>
    `;

    document.body.appendChild(root);
    drawerRoot = root;
    drawerPanel = root.querySelector(".k-drawer-panel");
    drawerScrim = root.querySelector(".k-drawer-scrim");
    drawerSectionList = root.querySelector("#kDrawerSectionList");
    drawerThemeBtn = root.querySelector("#kDrawerThemeBtn");

    syncDrawerThemeIcon();

    // Hide search pill if current page has no search handler (e.g. gallery)
    if (!cfg.onSearch) {
      const searchBtn = root.querySelector("[data-k-drawer-search]");
      if (searchBtn) searchBtn.style.visibility = "hidden";
    }

    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-k-drawer-close]")) {
        closeDrawer();
        return;
      }
      const searchBtn = e.target.closest("[data-k-drawer-search]");
      if (searchBtn && cfg.onSearch) {
        closeDrawer(false);
        setTimeout(() => cfg.onSearch(), 60);
        return;
      }
      const secBtn = e.target.closest("[data-k-drawer-section]");
      if (secBtn && cfg.onSelectSection) {
        const id = secBtn.dataset.kDrawerSection;
        closeDrawer(false);
        cfg.onSelectSection(id);
        return;
      }
      const ecoLink = e.target.closest("[data-k-eco-link]");
      if (ecoLink) {
        if (ecoLink.dataset.kEcoLink === siteId) {
          e.preventDefault();
          closeDrawer();
          return;
        }
        if (!isReducedMotion() && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          document.body.classList.add("is-leaving");
          setTimeout(() => { window.location.href = ecoLink.href; }, 130);
        }
      }
    });

    if (drawerThemeBtn) {
      drawerThemeBtn.addEventListener("click", () => {
        if (typeof cfg.onToggleTheme === "function") {
          cfg.onToggleTheme();
          syncDrawerThemeIcon();
        } else {
          toggleTheme();
        }
      });
    }

    const shareBtn = root.querySelector("#kDrawerShareBtn");
    if (shareBtn && cfg.onShare) {
      shareBtn.addEventListener("click", () => {
        closeDrawer(false);
        setTimeout(() => cfg.onShare(), 60);
      });
    }

    // Bind Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawerOpen) {
        e.preventDefault();
        closeDrawer();
      }
    });

    // Touch gesture: Drag-to-close on open drawer
    let dragStartX = 0;
    let dragStartY = 0;
    let dragging = false;
    let lastDx = 0;
    drawerPanel.addEventListener("touchstart", (e) => {
      if (!drawerOpen || e.touches.length !== 1) return;
      dragStartX = e.touches[0].clientX;
      dragStartY = e.touches[0].clientY;
      dragging = false;
      lastDx = 0;
    }, { passive: true });

    drawerPanel.addEventListener("touchmove", (e) => {
      if (!drawerOpen || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - dragStartX;
      const dy = e.touches[0].clientY - dragStartY;
      if (!dragging && dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        dragging = true;
        drawerPanel.classList.add("is-dragging");
      }
      if (dragging) {
        lastDx = Math.min(0, dx);
        drawerPanel.style.transform = `translate3d(${lastDx}px, 0, 0)`;
        const ratio = Math.max(0, 1 + lastDx / (drawerPanel.offsetWidth || 280));
        drawerScrim.style.opacity = String(ratio.toFixed(3));
      }
    }, { passive: true });

    drawerPanel.addEventListener("touchend", () => {
      if (!dragging) return;
      dragging = false;
      drawerPanel.classList.remove("is-dragging");
      if (lastDx < -72) {
        closeDrawer();
      } else {
        drawerPanel.style.transform = "";
        drawerScrim.style.opacity = "";
      }
    }, { passive: true });

    // Touch gesture: Left-edge swipe (x <= 24px) to open drawer smoothly without conflicting with maps/decks
    let edgeStartX = 0;
    let edgeStartY = 0;
    let edgeCandidate = false;
    document.addEventListener("touchstart", (e) => {
      if (drawerOpen || e.touches.length !== 1) return;
      if (document.body.classList.contains("is-modal-open") || document.body.classList.contains("explore-open")) return;
      const t = e.touches[0];
      if (t.clientX <= 24 && t.clientY > 56) {
        edgeStartX = t.clientX;
        edgeStartY = t.clientY;
        edgeCandidate = true;
      } else {
        edgeCandidate = false;
      }
    }, { passive: true });

    document.addEventListener("touchend", (e) => {
      if (!edgeCandidate || !e.changedTouches.length) return;
      edgeCandidate = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - edgeStartX;
      const dy = Math.abs(t.clientY - edgeStartY);
      if (dx > 54 && dx > dy * 1.4) {
        openDrawer();
      }
    }, { passive: true });
  }

  // ==================== IOS / CHATGPT BOTTOM SHEET ENHANCER ====================
  function enhanceBottomSheets(sheets) {
    if (!Array.isArray(sheets) || !sheets.length) return;
    const isMobile = () => window.matchMedia && window.matchMedia("(max-width: 767px)").matches;

    function syncSheetBodyClass() {
      if (!isMobile()) {
        document.body.classList.remove("k-sheet-open");
        return;
      }
      const anyOpen = sheets.some((item) => {
        const bd = document.querySelector(item.backdrop);
        if (!bd) return false;
        return !bd.classList.contains("is-closed") && bd.getAttribute("aria-hidden") !== "true";
      });
      document.body.classList.toggle("k-sheet-open", anyOpen);
    }

    sheets.forEach((item) => {
      const backdrop = document.querySelector(item.backdrop);
      const box = backdrop ? backdrop.querySelector(item.box || ".modal-box") : null;
      if (!backdrop || !box) return;

      backdrop.classList.add("k-bottom-sheet-backdrop");

      if (!box.querySelector(".k-sheet-handle")) {
        const handle = document.createElement("div");
        handle.className = "k-sheet-handle";
        handle.setAttribute("aria-hidden", "true");
        box.prepend(handle);
      }

      const obs = new MutationObserver(syncSheetBodyClass);
      obs.observe(backdrop, { attributes: true, attributeFilter: ["class", "aria-hidden"] });

      // Swipe-down gesture on handle or top of sheet to dismiss cleanly
      let startY = 0;
      let startTime = 0;
      let pulling = false;
      let dy = 0;

      box.addEventListener("touchstart", (e) => {
        if (!isMobile() || e.touches.length !== 1) return;
        const onHandle = Boolean(e.target.closest(".k-sheet-handle, .modal-head, .search-input-wrap"));
        const scrollArea = box.querySelector(".modal-body, .search-results, #quickSearchResults");
        const atTop = !scrollArea || scrollArea.scrollTop <= 0;
        if (!onHandle && !atTop) return;
        startY = e.touches[0].clientY;
        startTime = performance.now();
        pulling = false;
        dy = 0;
      }, { passive: true });

      box.addEventListener("touchmove", (e) => {
        if (!isMobile() || !startY || e.touches.length !== 1) return;
        const delta = e.touches[0].clientY - startY;
        if (!pulling && delta > 10) {
          const scrollArea = box.querySelector(".modal-body, .search-results, #quickSearchResults");
          if (scrollArea && scrollArea.contains(e.target) && scrollArea.scrollTop > 0) {
            startY = 0;
            return;
          }
          pulling = true;
          box.classList.add("is-sheet-dragging");
        }
        if (pulling) {
          dy = Math.max(0, delta);
          box.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
        }
      }, { passive: true });

      box.addEventListener("touchend", () => {
        if (!pulling) {
          startY = 0;
          return;
        }
        pulling = false;
        startY = 0;
        box.classList.remove("is-sheet-dragging");
        const velocity = dy / Math.max(1, performance.now() - startTime);
        if (dy > 82 || (dy > 36 && velocity > 0.45)) {
          box.style.transform = "";
          if (typeof item.onClose === "function") {
            item.onClose();
          } else {
            backdrop.click();
          }
        } else {
          box.style.transform = "";
        }
      }, { passive: true });
    });

    window.addEventListener("resize", syncSheetBodyClass, { passive: true });
    syncSheetBodyClass();
  }

  function init(cfg) {
    currentConfig = cfg || {};
    const triggers = document.querySelectorAll("[data-k-drawer-open]");
    if (currentConfig.drawer === true && triggers.length > 0) {
      buildDrawer(currentConfig);
      triggers.forEach((btn) => {
        if (btn.dataset.kDrawerBound === "1") return;
        btn.dataset.kDrawerBound = "1";
        btn.addEventListener("click", () => openDrawer(btn));
      });
    }
    if (currentConfig.sheets) {
      enhanceBottomSheets(currentConfig.sheets);
    }
    // Keep theme icon synced if external site toggles data-theme
    new MutationObserver(syncDrawerThemeIcon).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
  }

  window.KShell = {
    init,
    openDrawer,
    closeDrawer,
    renderSections,
    applyTheme,
    toggleTheme,
    getSavedTheme,
    enhanceBottomSheets
  };
})();
