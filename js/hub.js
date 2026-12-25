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
        const drawingCount = Array.isArray(p.drawings) ? p.drawings.length : 0;
        const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;
        const tagsHtml = (p.tags || []).map(t => `<span class="px-2.5 py-0.5 rounded-full bg-[#f2f2f5] text-[#424245] text-[11px] font-mono-num">${esc(t)}</span>`).join("");
        const coverInner = `
          <img src="${esc(p.cover)}" alt="${esc(p.title)}" class="cover-img w-full h-full object-cover" loading="lazy" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent"></div>
          <span class="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur text-[10px] font-mono-num font-semibold text-[#111111]">FOLIO ${esc(p.folio || String(idx + 1).padStart(2, "0"))} · ${esc(p.year)}</span>
          ${drawingCount > 0 ? `<span class="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[#111111]/85 backdrop-blur text-[10px] font-medium text-white flex items-center gap-1.5"><span>完整设计图纸 · ${drawingCount} 张 A1</span><span class="opacity-70">↗</span></span>` : ""}
        `;
        const coverBlock = p.cover
          ? (drawingCount > 0
              ? `<a href="${galleryUrl}" class="block relative ${isSingle ? "md:w-[44%] min-h-[220px] md:min-h-full" : "h-52"} bg-[#ececef] overflow-hidden shrink-0" aria-label="打开 ${esc(p.title)} 设计图纸画廊">${coverInner}</a>`
              : `<div class="relative ${isSingle ? "md:w-[44%] min-h-[220px] md:min-h-full" : "h-52"} bg-[#ececef] overflow-hidden shrink-0">${coverInner}</div>`)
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

              <div class="pt-4 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                <button type="button" data-copy-url="${esc(p.url)}" class="pressable text-xs text-[#86868b] hover:text-[#111111] transition cursor-pointer">复制链接</button>
                <div class="flex flex-wrap items-center gap-2">
                  ${drawingCount > 0 ? `
                    <a href="${galleryUrl}" class="pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f2f2f5] text-[#111111] text-xs font-semibold hover:bg-[#e5e5ea]">
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15l5-5 4 4 3-3 6 6"/></svg>
                      <span>设计图纸画廊</span>
                      <span class="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-white text-[#424245]">${drawingCount}</span>
                    </a>
                  ` : ""}
                  <a href="${esc(p.url)}" class="pressable inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-neutral-800">
                    <span>进入专题网站</span>
                    <span>↗</span>
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");
    } else {
      container.className = "space-y-2.5";
      container.innerHTML = list.map((p, idx) => {
        const drawingCount = Array.isArray(p.drawings) ? p.drawings.length : 0;
        const galleryUrl = `./gallery.html?project=${encodeURIComponent(p.id)}`;
        return `
          <div class="index-row p-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 reveal" style="animation-delay:${idx * 0.04}s">
            <a href="${esc(p.url)}" class="flex items-start sm:items-center gap-4 min-w-0 flex-1 group">
              <span class="font-mono-num text-xs font-semibold text-[#86868b] pt-1 sm:pt-0 shrink-0">${esc(p.folio || String(idx + 1).padStart(2, "0"))}</span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="font-editorial text-base sm:text-lg font-bold text-[#111111] group-hover:underline underline-offset-4 truncate">${esc(p.title)}</h3>
                  <span class="px-2 py-0.5 rounded-full bg-[#f2f2f5] text-[10px] font-mono-num text-[#424245]">${esc(p.year)}</span>
                </div>
                <p class="text-xs text-[#86868b] mt-1 line-clamp-1">${esc(p.subtitle)}</p>
              </div>
            </a>
            <div class="flex items-center gap-2 shrink-0 self-end sm:self-center">
              ${drawingCount > 0 ? `<a href="${galleryUrl}" class="pressable px-3 py-1.5 rounded-full bg-[#f2f2f5] text-[#111111] text-[11px] font-semibold hover:bg-[#e5e5ea]">图纸画廊 (${drawingCount})</a>` : ""}
              <a href="${esc(p.url)}" class="card-arrow pressable shrink-0" aria-label="进入 ${esc(p.title)}">↗</a>
            </div>
          </div>
        `;
      }).join("");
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

        // Card background
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Subtle Swiss registration frame
        ctx.strokeStyle = hairline;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(24, 24, W - 48, H - 48);

        // 4 Corner precision ticks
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

        // Header: Monogram + Archive label
        drawRoundedRect(ctx, pad, 56, 46, 46, 11);
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.font = '700 22px "Noto Serif SC", "Songti SC", Georgia, serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(author.monogram || "柳", pad + 23, 80);

        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = fg;
        ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans SC", sans-serif';
        ctx.fillText((author.enName || "LIU ZHIKUN") + " · PORTFOLIO", pad + 62, 76);
        ctx.fillStyle = muted;
        ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText("ARCHIVE COLLECTION · 2026", pad + 62, 97);

        ctx.textAlign = "right";
        ctx.fillStyle = muted;
        ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText("NO. 0" + Math.max(1, projects.length), W - pad, 86);
        ctx.textAlign = "left";

        // Cover visual strip (monochrome aerial map)
        const coverImg = await loadImage((projects[0] && projects[0].cover) || "./assets/cover-01.jpg");
        const imgX = pad, imgY = 136, imgW = W - pad * 2, imgH = 290;
        ctx.save();
        drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 18);
        ctx.clip();
        ctx.fillStyle = isDark ? "#1c1c1e" : "#ececef";
        ctx.fillRect(imgX, imgY, imgW, imgH);
        if (coverImg) {
          const scale = Math.max(imgW / coverImg.width, imgH / coverImg.height);
          const dw = coverImg.width * scale;
          const dh = coverImg.height * scale;
          const dx = imgX + (imgW - dw) / 2;
          const dy = imgY + (imgH - dh) / 2;
          ctx.filter = isDark ? "grayscale(100%) contrast(1.18) brightness(0.78)" : "grayscale(100%) contrast(1.08) brightness(0.97)";
          ctx.drawImage(coverImg, dx, dy, dw, dh);
          ctx.filter = "none";
        }
        // Subtle editorial vignette
        const grad = ctx.createLinearGradient(0, imgY + imgH * 0.55, 0, imgY + imgH);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.42)");
        ctx.fillStyle = grad;
        ctx.fillRect(imgX, imgY, imgW, imgH);

        // Badge inside cover
        drawRoundedRect(ctx, imgX + 18, imgY + imgH - 46, 178, 28, 14);
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.fill();
        ctx.fillStyle = "#111111";
        ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText("FOLIO 01 · 实景航拍", imgX + 32, imgY + imgH - 28);
        ctx.restore();

        // Hairline border around cover
        drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 18);
        ctx.strokeStyle = hairline;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Editorial Title & Statement
        ctx.fillStyle = muted;
        ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(author.discipline || "LANDSCAPE ARCHITECTURE & URBAN SOCIOLOGY", pad, 474);

        ctx.fillStyle = fg;
        ctx.font = '700 44px "Noto Serif SC", "Songti SC", Georgia, serif';
        ctx.fillText((author.name || "柳志锟") + " · 空间与社会研究", pad, 534);

        ctx.fillStyle = sub;
        ctx.font = '400 22px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
        const afterStmtY = wrapChineseText(ctx, author.statement || "", pad, 586, W - pad * 2, 36, 3);

        // Featured Project Pill
        const p0 = projects[0];
        if (p0) {
          const pillY = Math.max(708, afterStmtY + 14);
          drawRoundedRect(ctx, pad, pillY, W - pad * 2, 64, 16);
          ctx.fillStyle = isDark ? "rgba(255,255,255,0.06)" : "#f5f5f7";
          ctx.fill();
          ctx.strokeStyle = hairline;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = muted;
          ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText("FEATURED · 0" + (p0.folio || "1").replace(/^0/, ""), pad + 20, pillY + 26);

          ctx.fillStyle = fg;
          ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
          ctx.fillText(p0.title || "数字园 · 隐形边界", pad + 20, pillY + 51);

          ctx.textAlign = "right";
          ctx.fillStyle = muted;
          ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText("↗", W - pad - 20, pillY + 40);
          ctx.textAlign = "left";
        }

        // Bottom Divider
        const footY = 824;
        ctx.strokeStyle = hairline;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pad, footY);
        ctx.lineTo(W - pad, footY);
        ctx.stroke();

        // Bottom Left Metadata
        ctx.fillStyle = fg;
        ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
        ctx.fillText(author.school || "厦门大学嘉庚学院 · 风景园林", pad, footY + 58);

        ctx.fillStyle = muted;
        ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText("https://liuzkk1219-ctrl.github.io/", pad, footY + 94);

        ctx.fillStyle = sub;
        ctx.font = '400 16px -apple-system, BlinkMacSystemFont, "Noto Sans SC", sans-serif';
        ctx.fillText("长按识别右侧二维码 · 在线浏览完整作品集", pad, footY + 136);

        // Bottom Right QR Code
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
        if (qrImg) {
          ctx.drawImage(qrImg, qrX + 10, qrY + 10, qrBox - 20, qrBox - 20);
        }

        latestDataUrl = canvas.toDataURL("image/png");
        cardImg.src = latestDataUrl;
      }

      function openShare() {
        backdrop.classList.remove("is-closed");
        renderShareCard(cardTheme);
      }

      function closeShare() {
        backdrop.classList.add("is-closed");
      }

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
          if (isWechat) {
            showToast("请长按上方卡片直接保存或转发微信好友");
            return;
          }
          const a = document.createElement("a");
          a.href = latestDataUrl;
          a.download = `柳志锟_设计作品集分享卡_${cardTheme === "dark" ? "黑卡" : "白卡"}.png`;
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
            `${author.name || "柳志锟"} · 空间与社会研究作品集`,
            author.statement || "",
            p0 ? `已收录专题：${p0.folio} ${p0.title}` : "",
            `在线浏览：https://liuzkk1219-ctrl.github.io/`
          ].filter(Boolean).join("\n");
          copyText(text, "已复制微信推荐文案，可直接粘贴发送");
        });
      }

      if (copyUrlBtn) {
        copyUrlBtn.addEventListener("click", () => {
          copyText("https://liuzkk1219-ctrl.github.io/", "已复制主页链接");
        });
      }
    }

    initShareCardSheet();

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
