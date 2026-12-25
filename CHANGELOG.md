## 0.2.0 - 2026-12-25

### Features

- Preview staggered entrances across layers, adjust strength and timing, and apply editable keyframes in one undoable step.
- Import or export motion parameters by layer ID without bundling images or copy.
- Link a local Vibe Motion checkout for compatible curves, stagger timing and presets. The editor falls back to cached or built-in rules when an update fails.

### Getting started

Unzip Motion-Director-Studio-v0.2.0.zip and open `dist/index.html` in Chrome for offline editing. For the optional local link, place the Vibe Motion checkout in a sibling folder named `vibe motion`, run `node link.cjs` from the extracted folder with Node.js 22+, and open the address it prints. The link reads local files only. It does not pull GitHub changes.

## 0.1.0

Initial public source for the browser editor, including multi-page playback, per-layer keyframes, Bézier easing, GIF export, handoff JSON and standalone HTML export.
