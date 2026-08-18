/* Airolam Figma Navigator — client */

const state = {
  frames: [],
  currentFrame: null, // full frame payload from /api/frame/:dirName
  currentSlideId: null,
  activeTab: "content",
  pollTimer: null,
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const viewGrid = $("#view-grid");
const viewDetail = $("#view-detail");
const frameGridEl = $("#frame-grid");
const emptyState = $("#empty-state");
const liveTime = $("#live-time");

// ---------------- icons ----------------
const ICONS = {
  copy: `<svg viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="M5 15V5a2 2 0 0 1 2-2h10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  image: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="1.7"/><circle cx="8.5" cy="8.5" r="1.6" fill="currentColor"/><path d="M21 15l-5-5-9 9" stroke="currentColor" stroke-width="1.7"/></svg>`,
  external: `<svg viewBox="0 0 24 24" fill="none"><path d="M14 5h5v5M19 5l-9 9M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" fill="none"><path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

// ---------------- toast ----------------
let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}

// ---------------- lightbox ----------------
const lightboxEl = $("#lightbox");
const lightboxImgEl = $("#lightbox-img");
function openLightbox(src, alt) {
  if (!src) return;
  lightboxImgEl.src = src;
  lightboxImgEl.alt = alt || "";
  lightboxEl.hidden = false;
}
function closeLightbox() {
  lightboxEl.hidden = true;
  lightboxImgEl.src = "";
}
$("#lightbox-close").addEventListener("click", closeLightbox);
lightboxEl.addEventListener("click", (e) => {
  if (e.target === lightboxEl) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !lightboxEl.hidden) closeLightbox();
});
function wireExpand(root) {
  $$("[data-expand]", root).forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      openLightbox(el.dataset.expand, el.dataset.expandAlt || "");
    });
  });
}

// ---------------- clipboard ----------------
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flashCopied(btn);
    toast("Copied to clipboard");
  } catch {
    toast("Copy failed — clipboard blocked by browser");
  }
}

async function copyImage(url, btn) {
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    flashCopied(btn);
    toast("Image copied to clipboard");
  } catch (e) {
    toast("Image copy not supported in this browser");
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function flashCopied(btn) {
  if (!btn) return;
  const original = btn.innerHTML;
  btn.innerHTML = ICONS.check;
  btn.classList.add("copied");
  setTimeout(() => {
    btn.innerHTML = original;
    btn.classList.remove("copied");
  }, 1000);
}

// ---------------- fetch helpers ----------------
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Request failed: " + url);
  return res.json();
}

// ---------------- GRID VIEW ----------------
function frameCardTemplate(frame) {
  const thumb = frame.preview
    ? `<img src="${frame.preview}" alt="${frame.name} preview" loading="lazy" />`
    : `<div class="no-preview">${ICONS.image}</div>`;
  return `
    <button class="frame-card" data-dir="${frame.dirName}">
      <div class="thumb">
        ${thumb}
        <span class="corner-mark tl"></span>
        <span class="corner-mark br"></span>
        ${frame.preview ? `<span class="thumb-expand" data-expand="${escapeAttr(frame.preview)}" data-expand-alt="${escapeAttr(frame.name)}" title="View full size">${ICONS.expand}</span>` : ""}
      </div>
      <div class="card-body">
        <span class="card-title">${frame.name}</span>
        <span class="card-count">${frame.slideCount} slide${frame.slideCount === 1 ? "" : "s"}</span>
      </div>
    </button>
  `;
}

function renderGrid(frames) {
  emptyState.hidden = frames.length !== 0;
  frameGridEl.innerHTML = frames.map(frameCardTemplate).join("");
  $$(".frame-card", frameGridEl).forEach((card) => {
    card.addEventListener("click", () => openFrame(card.dataset.dir));
  });
  wireExpand(frameGridEl);
}

async function refreshGrid() {
  try {
    const { frames, generatedAt } = await fetchJSON("/api/frames");
    const changed = JSON.stringify(frames) !== JSON.stringify(state.frames);
    state.frames = frames;
    if (changed) renderGrid(frames);
    liveTime.textContent = new Date(generatedAt).toLocaleTimeString();
  } catch (e) {
    console.error(e);
  }
}

// ---------------- DETAIL VIEW ----------------
function showView(name) {
  viewGrid.hidden = name !== "grid";
  viewDetail.hidden = name !== "detail";
}

async function openFrame(dirName) {
  showView("detail");
  await loadFrame(dirName, true);
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(() => loadFrame(dirName, false), 4000);
}

function closeFrame() {
  clearInterval(state.pollTimer);
  state.currentFrame = null;
  state.currentSlideId = null;
  showView("grid");
  refreshGrid();
}

async function loadFrame(dirName, isInitial) {
  try {
    const { frame } = await fetchJSON("/api/frame/" + encodeURIComponent(dirName));
    const changed = JSON.stringify(frame) !== JSON.stringify(state.currentFrame);
    state.currentFrame = frame;

    $("#detail-frame-name").textContent = frame.name;
    $("#detail-slide-count").textContent = `${frame.slideCount} slide${frame.slideCount === 1 ? "" : "s"}`;

    if (isInitial) {
      state.currentSlideId = frame.slides[0] ? frame.slides[0].id : null;
    } else if (!frame.slides.find((s) => s.id === state.currentSlideId)) {
      // current slide vanished (e.g. renamed/removed) — fall back to first
      state.currentSlideId = frame.slides[0] ? frame.slides[0].id : null;
    }

    if (changed) {
      renderRail(frame);
      renderCanvas();
    }
  } catch (e) {
    console.error(e);
  }
}

function renderRail(frame) {
  const rail = $("#slide-rail");
  let lastGroupKey = null;
  const parts = [];

  frame.slides.forEach((slide) => {
    const groupKey = slide.breadcrumbs.slice(0, -1).join(" / ") || frame.name;
    if (groupKey !== lastGroupKey) {
      parts.push(`<div class="rail-group-label">${escapeHtml(groupKey)}</div>`);
      lastGroupKey = groupKey;
    }
    const active = slide.id === state.currentSlideId;
    const thumbInner = slide.preview
      ? `<img src="${slide.preview}" alt="" loading="lazy" />`
      : `<div class="thumb-mark">${slide.kind === "module" ? "MOD" : "PG"}</div>`;
    parts.push(`
      <button class="slide-thumb ${active ? "active" : ""}" data-id="${escapeAttr(slide.id)}">
        <span class="thumb-img-wrap">${thumbInner}</span>
        <span class="thumb-meta">
          <span class="thumb-title">${escapeHtml(slide.title)}</span>
          <span class="thumb-crumb">${escapeHtml(slide.breadcrumbs.join(" / "))}</span>
        </span>
        <span class="thumb-kind">${slide.kind}</span>
      </button>
    `);
  });

  rail.innerHTML = parts.join("");
  $$(".slide-thumb", rail).forEach((btn) => {
    btn.addEventListener("click", () => {
      state.currentSlideId = btn.dataset.id;
      state.activeTab = "content";
      $$(".slide-thumb", rail).forEach((b) => b.classList.toggle("active", b === btn));
      renderCanvas();
    });
  });
}

function getCurrentSlide() {
  if (!state.currentFrame) return null;
  return state.currentFrame.slides.find((s) => s.id === state.currentSlideId) || null;
}

function renderCanvas() {
  const canvas = $("#canvas");
  const slide = getCurrentSlide();
  if (!slide) {
    canvas.innerHTML = `<div class="tab-panel">No module selected.</div>`;
    return;
  }

  const figmaLink =
    slide.kind === "module"
      ? slide.contentJson && slide.contentJson.figmaLink
      : slide.pageJson && slide.pageJson.figmaLink;

  canvas.innerHTML = `
    <div class="canvas-preview">
      ${
        slide.preview
          ? `<img src="${slide.preview}" alt="${escapeAttr(slide.title)} preview" data-expand="${escapeAttr(slide.preview)}" data-expand-alt="${escapeAttr(slide.title)}" />`
          : `<div class="no-preview-msg">No preview image extracted for this module</div>`
      }
      ${
        slide.preview
          ? `<div class="preview-actions">
               <button class="copy-btn" data-copy-image="${slide.preview}" title="Copy preview image">${ICONS.image}</button>
             </div>`
          : ""
      }
    </div>

    <div class="canvas-meta">
      <div class="crumb-trail">${slide.breadcrumbs.map((c, i, arr) => i === arr.length - 1 ? `<b>${escapeHtml(c)}</b>` : escapeHtml(c)).join(" / ")}</div>
      ${figmaLink ? `<a class="figma-link" href="${escapeAttr(figmaLink)}" target="_blank" rel="noopener">${ICONS.external} Open in Figma</a>` : ""}
    </div>

    <div class="tabs">
      <button class="tab-btn" data-tab="content">${slide.kind === "module" ? "Content" : "Page data"}</button>
      ${slide.kind === "module" ? `<button class="tab-btn" data-tab="skeleton">Skeleton</button>` : ""}
    </div>

    <div class="canvas-toolbar">
      <button class="copy-all-btn" data-copy-all title="Copy everything in this panel">${ICONS.copy}<span>Copy all</span></button>
    </div>

    <div class="tab-panel" data-panel="content"></div>
    ${slide.kind === "module" ? `<div class="tab-panel" data-panel="skeleton" hidden></div>` : ""}

    ${
      slide.kind === "module" && slide.assets && slide.assets.length
        ? `<div class="asset-strip">
             <div class="asset-strip-label">Assets (${slide.assets.length})</div>
             <div class="asset-strip-row">
               ${slide.assets.map(assetTemplate).join("")}
             </div>
           </div>`
        : ""
    }
  `;

  // content tab
  const contentPanel = $('[data-panel="content"]', canvas);
  const dataObj = slide.kind === "module" ? slide.contentJson : slide.pageJson;
  contentPanel.innerHTML = `<div class="panel-inner">${renderCellTable(dataObj)}</div>`;

  // skeleton tab
  if (slide.kind === "module") {
    const skeletonPanel = $('[data-panel="skeleton"]', canvas);
    skeletonPanel.innerHTML = slide.skeletonText
      ? `<div class="panel-inner">
           <div class="skeleton-block">
             <button class="copy-btn" data-copy-text-id="skeleton-raw" title="Copy skeleton">${ICONS.copy}</button>
             <pre id="skeleton-raw">${escapeHtml(slide.skeletonText)}</pre>
           </div>
         </div>`
      : `<div class="skeleton-empty">No layout-skeleton.txt found for this module.</div>`;
  }

  wireTabs(canvas);
  wireCopyButtons(canvas);
  wireCopyAll(canvas, slide);
  wireExpand(canvas);
}

function assetTemplate(asset) {
  return `
    <div class="asset-item">
      <div class="asset-thumb">
        <img src="${asset.url}" alt="${escapeAttr(asset.name)}" loading="lazy" />
        <div class="asset-actions">
          <button data-copy-image="${escapeAttr(asset.url)}" title="Copy image">${ICONS.image}</button>
          <button data-copy-text="${escapeAttr(asset.url)}" title="Copy path">${ICONS.copy}</button>
        </div>
      </div>
      <div class="asset-name">${escapeHtml(asset.name)}</div>
    </div>
  `;
}

function wireTabs(root) {
  const buttons = $$(".tab-btn", root);
  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
  });
  $$(`[data-panel]`, root).forEach((p) => {
    p.hidden = p.dataset.panel !== state.activeTab;
  });
  // fallback if active tab doesn't exist on this slide (e.g. page has no skeleton)
  if (!buttons.find((b) => b.dataset.tab === state.activeTab)) {
    state.activeTab = "content";
    buttons.forEach((b) => b.classList.toggle("active", b.dataset.tab === "content"));
    $$(`[data-panel]`, root).forEach((p) => (p.hidden = p.dataset.panel !== "content"));
  }
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      buttons.forEach((b) => b.classList.toggle("active", b === btn));
      $$(`[data-panel]`, root).forEach((p) => (p.hidden = p.dataset.panel !== state.activeTab));
    });
  });
}

function wireCopyButtons(root) {
  $$("[data-copy-text]", root).forEach((btn) => {
    btn.addEventListener("click", () => copyText(btn.dataset.copyText, btn));
  });
  $$("[data-copy-text-id]", root).forEach((btn) => {
    btn.addEventListener("click", () => {
      const el = document.getElementById(btn.dataset.copyTextId);
      if (el) copyText(el.textContent, btn);
    });
  });
  $$("[data-copy-image]", root).forEach((btn) => {
    btn.addEventListener("click", () => copyImage(btn.dataset.copyImage, btn));
  });
}

// single "copy everything visible in the active panel" action, separate from
// the per-row / per-block copy-btn instances
function flattenToLines(value, keyPath, lines) {
  if (value === null || value === undefined) {
    lines.push(`${keyPath}: —`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) { lines.push(`${keyPath}: []`); return; }
    value.forEach((item, i) => flattenToLines(item, `${keyPath}[${i}]`, lines));
    return;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) { lines.push(`${keyPath}: {}`); return; }
    entries.forEach(([k, v]) => flattenToLines(v, `${keyPath}.${k}`, lines));
    return;
  }
  lines.push(`${keyPath}: ${value}`);
}

function contentToText(obj) {
  if (!obj || typeof obj !== "object") return "";
  const lines = [];
  for (const [key, value] of Object.entries(obj)) {
    flattenToLines(value, key, lines);
  }
  return lines.join("\n");
}

function wireCopyAll(root, slide) {
  const btn = $("[data-copy-all]", root);
  if (!btn) return;
  btn.addEventListener("click", () => {
    const text =
      state.activeTab === "skeleton"
        ? slide.skeletonText || ""
        : contentToText(slide.kind === "module" ? slide.contentJson : slide.pageJson);
    if (!text) {
      toast("Nothing to copy");
      return;
    }
    copyText(text, btn);
  });
}

// ---------------- content.json -> cell table ----------------
const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const URL_RE = /^https?:\/\//i;

function renderCellTable(obj) {
  if (!obj || typeof obj !== "object") {
    return `<div class="skeleton-empty">No data available.</div>`;
  }
  const sections = [];
  for (const [key, value] of Object.entries(obj)) {
    const rows = [];
    flattenInto(value, key, rows);
    sections.push(`
      <div class="cell-section">
        <div class="cell-section-title">${escapeHtml(prettyKey(key))}</div>
        <div class="cell-table">${rows.join("")}</div>
      </div>
    `);
  }
  return sections.join("") || `<div class="skeleton-empty">No fields found.</div>`;
}

function flattenInto(value, keyPath, rows) {
  if (value === null || value === undefined) {
    rows.push(cellRow(keyPath, "—"));
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      rows.push(cellRow(keyPath, "[]"));
      return;
    }
    value.forEach((item, i) => flattenInto(item, `${keyPath}[${i}]`, rows));
    return;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      rows.push(cellRow(keyPath, "{}"));
      return;
    }
    entries.forEach(([k, v]) => flattenInto(v, `${keyPath}.${k}`, rows));
    return;
  }
  rows.push(cellRow(keyPath, String(value)));
}

function cellRow(keyPath, rawValue) {
  const isColor = COLOR_RE.test(rawValue.trim());
  const isUrl = URL_RE.test(rawValue.trim());
  let valueHtml;
  if (isColor) {
    valueHtml = `<span class="cell-value is-color"><span class="swatch" style="background:${escapeAttr(rawValue.trim())}"></span>${escapeHtml(rawValue)}</span>`;
  } else if (isUrl) {
    valueHtml = `<span class="cell-value"><a href="${escapeAttr(rawValue)}" target="_blank" rel="noopener">${escapeHtml(rawValue)}</a></span>`;
  } else {
    valueHtml = `<span class="cell-value">${escapeHtml(rawValue)}</span>`;
  }
  return `
    <div class="cell-row">
      <span class="cell-key">${escapeHtml(keyPath)}</span>
      ${valueHtml}
      <button class="copy-btn" data-copy-text="${escapeAttr(rawValue)}" title="Copy value">${ICONS.copy}</button>
    </div>
  `;
}

function prettyKey(key) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

// ---------------- utils ----------------
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

// ---------------- init ----------------
$("#back-btn").addEventListener("click", closeFrame);

// delegate copy buttons that live in the canvas preview area (rendered dynamically)
document.addEventListener("click", (e) => {
  const imgBtn = e.target.closest("[data-copy-image]");
  if (imgBtn && !imgBtn.closest(".asset-item")) {
    // preview-actions copy handled by wireCopyButtons already via delegation above too;
    // this guard avoids double-binding issues, no-op here.
  }
});

refreshGrid();
setInterval(refreshGrid, 5000);
