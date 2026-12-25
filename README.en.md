# Motion Director Studio

A local-first motion editor for layered mobile prototypes. The interface is in Chinese. The sample artwork is generated with Canvas at runtime.

With Node.js 22 or newer, run `npm ci` and `npm run build`. Open `dist/index.html` in desktop Chrome. The built editor runs offline.

1. Click 新建 to start a project. Import PNG, JPEG, WebP or GIF layers with 导入图层. Number files from back to front. Full-canvas transparent images preserve placement on the 750 × 1624 stage. Remove the placeholder text when ready.
2. Choose a layer, move the playhead and use ＋ 关键帧 to add keyframes. Edit translation, scale, rotation, opacity and cubic Bézier easing. Each page has a four-second timeline.
3. Use 导出 GIF for a single layer or 开发标注 for JSON with placement and timing. GIF transparency is binary. Re-encoding animated inputs requires ImageDecoder.
4. 保存方案 saves an editable project. 导出 H5 creates a standalone HTML playback file. Tap or swipe up to advance and swipe down to return. Both formats may embed original assets and replacements. Review them before sharing and open only trusted projects.

Run `npx playwright install chromium` and `npm test` to check the editing and export workflow. See [MIT](LICENSE) and [third-party notices](THIRD_PARTY.txt).
