/**
 * 多站点设计作品集集合入口交互引擎
 * 功能：画廊/目录双视图切换、动态标签筛选、⌘K 快捷搜索、链接一键复制、极简建筑网格背景
 */
(function () {
  const cfg = window.HUB_CONFIG || {};
  const author = cfg.author || {};
  const projects = Array.isArray(cfg.projects) ? cfg.projects : [];

  const state = {
    view: "gallery", // "gallery" | "index"
    activeTag: "all"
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
    set("hdrMonogram", author.monogram);
    set("hdrName", author.name);
    set("heroDiscipline", author.discipline);
    set("heroTitle", author.name ? `${author.name} · 空间与社会研究` : "设计作品集");
    set("heroStatement", author.statement);
    set("heroSchool", author.school);
    set("heroId", author.id);
    set("heroCountLabel", `已收录 ${projects.length} 项独立专题网站`);
    set("footerAuthor", [author.name, author.school].filter(Boolean).join(" · "));
  }

  function getFilteredProjects() {
    if (state.activeTag === "all") return projects;
    return projects.filter(p => Array.isArray(p.tags) && p.tags.includes(state.activeTag));
  }

  function renderTagFilters() {
    const bar = document.getElementById("tagFilterBar");
    if (!bar) return;
    const tagSet = new Set();
    projects.forEach(p => (p.tags || []).forEach(t => tagSet.add(t)));
    const allTags = ["all", ...Array.from(tagSet)];
    bar.innerHTML = allTags.map(tag => {
      const act = state.activeTag === tag;
      const label = tag === "all" ? `全部 (${projects.length})` : tag;
      return `<button type="button" data-tag="${esc(tag)}" class="pressable px-3.5 py-1.5 rounded-full text-xs transition cursor-pointer ${
        act ? "bg-[#111111] text-white font-semibold shadow-sm" : "bg-white/85 border border-black/10 text-[#424245] hover:border-black/25 hover:text-[#111111]"
      }">${esc(label)}</button>`;
    }).join("");
  }

  function renderProjects() {
    const container = document.getElementById("projectList");
    const countEl = document.getElementById("visibleCountText");
    if (!container) return;

    const list = getFilteredProjects();
    if (countEl) countEl.textContent = `${list.length} / ${projects.length} 项`;

    if (!list.length) {
      container.innerHTML = `<div class="hub-card p-10 text-center text-xs text-[#86868b]">当前筛选下暂无收录站点。</div>`;
      return;
    }

    if (state.view === "gallery") {
      const isSingle = list.length === 1;
      container.className = isSingle ? "grid grid-cols-1 gap-5" : "grid grid-cols-1 md:grid-cols-2 gap-5";
      container.innerHTML = list.map((p, idx) => {
        const tagsHtml = (p.tags || []).map(t => `<span class="px-2.5 py-0.5 rounded-full bg-[#f2f2f5] text-[#424245] text-[11px] font-mono-num">${esc(t)}</span>`).join("");
        const coverBlock = p.cover
          ? `<div class="relative ${isSingle ? "md:w-[44%] min-h-[210px] md:min-h-full" : "h-48"} bg-[#ececef] overflow-hidden shrink-0">
              <img src="${esc(p.cover)}" alt="${esc(p.title)}" class="cover-img w-full h-full object-cover" loading="lazy" />
              <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"></div>
              <span class="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur text-[10px] font-mono-num font-semibold text-[#111111]">FOLIO ${esc(p.folio || String(idx + 1).padStart(2, "0"))} · ${esc(p.year)}</span>
            </div>`
          : "";
        return `
          <article class="project-card ${isSingle ? "md:flex md:items-stretch" : "flex flex-col"} reveal" style="animation-delay:${idx * 0.05}s">
            ${coverBlock}
            <div class="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
              <div>
                <div class="flex items-center justify-between gap-2 text-[11px] font-mono-num text-[#86868b]">
                  <span>${esc(p.category || "专题网站")}</span>
                  <span>${esc(p.location || p.year || "")}</span>
                </div>
                <h3 class="mt-2.5 font-editorial text-xl sm:text-2xl font-bold text-[#111111] leading-snug">
                  <a href="${esc(p.url)}" class="hover:underline underline-offset-4">${esc(p.title)}</a>
                </h3>
                <p class="mt-2.5 text-xs sm:text-[13px] text-[#424245] leading-relaxed">${esc(p.subtitle)}</p>
                <div class="mt-4 flex flex-wrap gap-1.5">${tagsHtml}</div>
              </div>

              <div class="pt-4 border-t border-black/[0.06] flex items-center justify-between gap-3">
                <button type="button" data-copy-url="${esc(p.url)}" class="pressable text-xs text-[#86868b] hover:text-[#111111] transition cursor-pointer">复制链接</button>
                <a href="${esc(p.url)}" class="pressable inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800">
                  <span>进入专题网站</span>
                  <span>↗</span>
                </a>
              </div>
            </div>
          </article>
        `;
      }).join("");
    } else {
      container.className = "space-y-2.5";
      container.innerHTML = list.map((p, idx) => `
        <a href="${esc(p.url)}" class="index-row pressable p-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4 reveal" style="animation-delay:${idx * 0.04}s">
          <div class="flex items-start sm:items-center gap-4 min-w-0">
            <span class="font-mono-num text-xs font-semibold text-[#86868b] pt-1 sm:pt-0 shrink-0">${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-editorial text-base sm:text-lg font-bold text-[#111111] truncate">${esc(p.title)}</h3>
                <span class="px-2 py-0.5 rounded-full bg-[#f2f2f5] text-[10px] font-mono-num text-[#424245]">${esc(p.year)}</span>
              </div>
              <p class="text-xs text-[#86868b] mt-1 line-clamp-1">${esc(p.subtitle)}</p>
            </div>
          </div>
          <span class="card-arrow shrink-0">↗</span>
        </a>
      `).join("");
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
      return projects.filter(p => {
        if (!kw) return true;
        const hay = [p.title, p.subtitle, p.year, p.category, p.location, (p.tags || []).join(" ")].join(" ").toLowerCase();
        return hay.includes(kw);
      });
    }

    function render() {
      if (!items.length) {
        resultsEl.innerHTML = `<div class="py-8 text-center text-xs text-[#86868b]">没有找到匹配的作品站点</div>`;
        return;
      }
      resultsEl.innerHTML = items.map((p, i) => `
        <a href="${esc(p.url)}" data-sidx="${i}" class="block px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 transition ${
          i === activeIdx ? "bg-[#111111] text-white" : "hover:bg-[#f5f5f7] text-[#111111]"
        }">
          <div class="min-w-0">
            <div class="text-xs sm:text-[13px] font-semibold truncate">${esc(p.title)}</div>
            <div class="text-[11px] truncate ${i === activeIdx ? "text-white/65" : "text-[#86868b]"}">${esc(p.subtitle)}</div>
          </div>
          <span class="shrink-0 text-[10px] font-mono-num px-2 py-0.5 rounded-full ${
            i === activeIdx ? "bg-white/15 text-white" : "bg-[#f2f2f5] text-[#424245]"
          }">FOLIO ${esc(p.folio)}</span>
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

    function close() {
      backdrop.classList.add("is-closed");
    }

    if (openBtn) openBtn.addEventListener("click", open);
    if (closeBtn) closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });

    input.addEventListener("input", () => {
      activeIdx = 0;
      items = build(input.value);
      render();
    });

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

  function initHeroGrid() {
    const canvas = document.getElementById("heroGridCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pointer = { x: -999, y: -999 };
    const card = canvas.parentElement;

    function draw() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);

      const step = 32;
      for (let x = step; x < r.width; x += step) {
        for (let y = step; y < r.height; y += step) {
          const dist = Math.hypot(x - pointer.x, y - pointer.y);
          const boost = dist < 140 ? (1 - dist / 140) : 0;
          ctx.fillStyle = `rgba(17, 17, 17, ${(0.07 + boost * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, 1 + boost * 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (card) {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
        card.style.setProperty("--mx", pointer.x + "px");
        card.style.setProperty("--my", pointer.y + "px");
        requestAnimationFrame(draw);
      });
      card.addEventListener("pointerleave", () => {
        pointer.x = -999;
        pointer.y = -999;
        requestAnimationFrame(draw);
      });
    }
    window.addEventListener("resize", draw);
    draw();
  }

  function initEvents() {
    document.getElementById("tagFilterBar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tag]");
      if (!btn) return;
      state.activeTag = btn.dataset.tag;
      renderTagFilters();
      renderProjects();
    });

    document.querySelectorAll(".seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        document.querySelectorAll(".seg-btn").forEach(b => {
          const act = b.dataset.view === state.view;
          b.classList.toggle("active", act);
          b.setAttribute("aria-selected", act ? "true" : "false");
        });
        renderProjects();
      });
    });

    document.getElementById("projectList").addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-copy-url]");
      if (!copyBtn) return;
      e.preventDefault();
      copyText(copyBtn.dataset.copyUrl, "已复制专题网站链接");
    });

    const shareBtn = document.getElementById("shareHubBtn");
    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        const url = window.location.href;
        if (navigator.share) {
          navigator.share({ title: document.title, url }).catch(() => copyText(url, "已复制作品集主页链接"));
        } else {
          copyText(url, "已复制作品集主页链接");
        }
      });
    }

    const guideBackdrop = document.getElementById("guideBackdrop");
    const openGuideBtn = document.getElementById("openGuideBtn");
    const closeGuideBtn = document.getElementById("closeGuideBtn");
    const copySnippetBtn = document.getElementById("copySnippetBtn");
    if (openGuideBtn && guideBackdrop) {
      openGuideBtn.addEventListener("click", () => guideBackdrop.classList.remove("is-closed"));
      closeGuideBtn.addEventListener("click", () => guideBackdrop.classList.add("is-closed"));
      guideBackdrop.addEventListener("click", (e) => { if (e.target === guideBackdrop) guideBackdrop.classList.add("is-closed"); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !guideBackdrop.classList.contains("is-closed")) guideBackdrop.classList.add("is-closed"); });
    }
    if (copySnippetBtn) {
      copySnippetBtn.addEventListener("click", () => {
        const snippet = `{\n  id: "project-02",\n  folio: "02",\n  year: "2026",\n  category: "空间研究",\n  title: "你的新专题标题",\n  subtitle: "一句话说明核心议题与研究方法。",\n  location: "研究地点",\n  cover: "./assets/cover-02.jpg",\n  tags: ["标签一", "标签二"],\n  url: "https://liuzkk1219-ctrl.github.io/your-new-repo/"\n}`;
        copyText(snippet, "已复制作品配置模板");
      });
    }

    document.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".pressable");
      if (!el) return;
      el.classList.add("is-pressed");
      const clear = () => el.classList.remove("is-pressed");
      window.addEventListener("pointerup", clear, { once: true });
      window.addEventListener("pointercancel", clear, { once: true });
    }, { passive: true });
  }

  function boot() {
    hydrateAuthor();
    renderTagFilters();
    renderProjects();
    initSpotlightSearch();
    initHeroGrid();
    initEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
