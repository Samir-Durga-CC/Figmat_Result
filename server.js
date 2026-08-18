/**
 * Airolam Figma Navigator — local server
 * Reads the extraction folder tree live from disk on every request,
 * so any manual edit (new frame, new module, replaced asset) shows up
 * on the next poll/refresh with zero rebuild step.
 */
const express = require("express");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const IMAGE_EXT = new Set([".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg"]);
const FRAME_DIR_RE = /^\d+-/; // 01-Home, 02-About-Us, 09-Footer, ...
const SKIP_DIR_NAMES = new Set(["node_modules", "public", ".git", "assets"]);

const app = express();

// ---------- fs helpers ----------

function listDir(dirPath) {
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

function isImage(name) {
  return IMAGE_EXT.has(path.extname(name).toLowerCase());
}

function toMediaUrl(relPath) {
  return "/media/" + relPath.split(path.sep).map(encodeURIComponent).join("/");
}

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    return { __error: "Could not parse JSON: " + e.message };
  }
}

function readTextSafe(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

function findPreviewInDir(dirPath, entries, matchName) {
  // matchName: if provided, look for preview_<matchName>.<ext>; else any preview_*.ext
  for (const e of entries) {
    if (!e.isFile() || !isImage(e.name)) continue;
    if (!e.name.startsWith("preview_")) continue;
    if (matchName) {
      const base = e.name.slice("preview_".length).replace(path.extname(e.name), "");
      if (base !== matchName) continue;
    }
    return toMediaUrl(path.relative(ROOT, path.join(dirPath, e.name)));
  }
  return null;
}

function getAssets(moduleDir) {
  const assetsDir = path.join(moduleDir, "assets");
  if (!fs.existsSync(assetsDir)) return [];
  return listDir(assetsDir)
    .filter((e) => e.isFile() && isImage(e.name))
    .map((e) => ({
      name: e.name,
      url: toMediaUrl(path.relative(ROOT, path.join(assetsDir, e.name))),
    }));
}

// Recursively find *any* preview image under a node, for the grid card thumbnail.
function findAnyPreview(dirPath, depth = 0) {
  if (depth > 6) return null;
  const entries = listDir(dirPath);
  const direct = findPreviewInDir(dirPath, entries, null);
  if (direct) return direct;
  for (const e of entries) {
    if (e.isDirectory() && !SKIP_DIR_NAMES.has(e.name)) {
      const found = findAnyPreview(path.join(dirPath, e.name), depth + 1);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Build a node for dirPath.
 * - If dir itself contains content.json -> it's a MODULE leaf.
 * - Else it's a GROUP node; if it has page.json it also carries page data
 *   (and becomes a leaf 'page' unless it also has children, in which case
 *   it surfaces as an overview slide followed by its children).
 */
function buildNode(dirPath, name) {
  const entries = listDir(dirPath);
  const fileNames = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
  const dirs = entries.filter((e) => e.isDirectory() && e.name !== "assets");

  if (fileNames.has("content.json")) {
    const contentJson = readJsonSafe(path.join(dirPath, "content.json"));
    const skeletonText = readTextSafe(path.join(dirPath, "layout-skeleton.txt"));
    const parentEntries = listDir(path.dirname(dirPath));
    const preview = findPreviewInDir(path.dirname(dirPath), parentEntries, name);
    return {
      type: "module",
      name,
      relPath: path.relative(ROOT, dirPath),
      preview,
      contentJson,
      skeletonText,
      assets: getAssets(dirPath),
    };
  }

  const node = {
    type: "group",
    name,
    relPath: path.relative(ROOT, dirPath),
    pageJson: null,
    preview: null,
    children: [],
  };

  if (fileNames.has("page.json")) {
    node.pageJson = readJsonSafe(path.join(dirPath, "page.json"));
    node.preview = findPreviewInDir(dirPath, entries, null);
  }

  for (const d of dirs) {
    node.children.push(buildNode(path.join(dirPath, d.name), d.name));
  }

  return node;
}

// Flatten a tree into an ordered list of "slides" (module leaves + page leaves,
// including an overview slide for group nodes that also carry page.json).
function flatten(node, crumbs, out) {
  const trail = crumbs.concat(node.name);
  if (node.type === "module") {
    out.push({
      id: node.relPath,
      kind: "module",
      title: node.name,
      breadcrumbs: trail,
      preview: node.preview,
      contentJson: node.contentJson,
      skeletonText: node.skeletonText,
      assets: node.assets,
    });
    return;
  }
  if (node.pageJson) {
    out.push({
      id: node.relPath + "::overview",
      kind: "page",
      title: node.name,
      breadcrumbs: trail,
      preview: node.preview,
      pageJson: node.pageJson,
    });
  }
  for (const child of node.children || []) {
    flatten(child, trail, out);
  }
}

function prettyName(dirName) {
  return dirName.replace(/^\d+-/, "").replace(/[-_]/g, " ").trim();
}

function buildFrame(frameDirName) {
  const dirPath = path.join(ROOT, frameDirName);
  const tree = buildNode(dirPath, frameDirName);
  const slides = [];
  flatten(tree, [], slides);
  return {
    name: prettyName(frameDirName),
    dirName: frameDirName,
    preview: findAnyPreview(dirPath),
    slideCount: slides.length,
    slides,
  };
}

function listFrameDirs() {
  return listDir(ROOT)
    .filter((e) => e.isDirectory() && FRAME_DIR_RE.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// ---------- routes ----------

app.get("/api/frames", (req, res) => {
  const frames = listFrameDirs().map((dirName) => {
    const dirPath = path.join(ROOT, dirName);
    const tree = buildNode(dirPath, dirName);
    const slides = [];
    flatten(tree, [], slides);
    return {
      name: prettyName(dirName),
      dirName,
      preview: findAnyPreview(dirPath),
      slideCount: slides.length,
    };
  });
  res.json({ frames, generatedAt: Date.now() });
});

app.get("/api/frame/:dirName", (req, res) => {
  const frameDirs = new Set(listFrameDirs());
  const dirName = req.params.dirName;
  if (!frameDirs.has(dirName)) {
    return res.status(404).json({ error: "Frame not found" });
  }
  res.json({ frame: buildFrame(dirName), generatedAt: Date.now() });
});

app.use("/media", express.static(ROOT, { maxAge: 0, etag: true }));
app.use(express.static(path.join(ROOT, "public")));

const PORT = process.env.PORT || 4545;
app.listen(PORT, () => {
  console.log(`\n  Airolam Figma Navigator running:`);
  console.log(`  -> http://localhost:${PORT}\n`);
});
