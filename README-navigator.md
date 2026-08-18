# Airolam Figma Navigator

A local UI to browse everything under this `Figma_Result` folder: frames →
modules → content fields, layout skeletons, and extracted image assets —
with one-click copy on every cell and image.

## Run it

```bash
cd "C:\Users\Samir\OneDrive\Desktop\Figma_Result"
npm install
npm start
```

Then open **http://localhost:4545**.

## How it works

- `server.js` scans the folder tree **live from disk** on every request —
  nothing is cached or pre-built. Edit a `content.json`, drop a new asset,
  or add a whole new frame folder (e.g. `09-Footer/`, `10-Contact-Form/` —
  anything starting with digits + a hyphen), and it just shows up next
  refresh. No GitHub connection needed since the data already lives on
  disk; if you later move this into a repo and want remote sync, a GitHub
  MCP connector can be wired in separately.
- The grid view auto-refreshes every 5s; an open frame's module list
  auto-refreshes every 4s (see the pulsing "Live" indicator).
- Left rail = every module/page found, in folder order, grouped by
  breadcrumb. Click one to load its Content, Skeleton, and Assets.
- Every field in Content/Page-data is flattened into its own copyable row
  (like a spreadsheet cell). Hex colors get a swatch preview.
- Assets appear as a horizontal strip at the bottom of a module — hover a
  thumbnail to copy the image itself or just its file path.

## Notes

- Only folders matching `NN-Name` (e.g. `01-Home`) at the root are treated
  as frames — matches the existing extraction convention.
- Nothing here modifies your extraction output; it's read-only.
